"""
Catalog Retriever for Motor v4.0.
Recupera listas cerradas de equipos, materiales y mano de obra reales desde PostgreSQL
para que el LLM elija códigos oficiales en lugar de inventar nombres y precios.
"""

import math
import re
import time
import unicodedata
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Set, Tuple
from sqlalchemy.orm import Session

from app.core.logging import logger
from app.db.models.costbase import CostEquipment, CostLabor, CostMaterial

_STEM_LEN = 5
_STOPWORDS: Set[str] = {
    "DE", "LA", "EL", "LOS", "LAS", "EN", "CON", "PARA", "POR", "UNA", "UNO", "DEL",
    "QUE", "HASTA", "INCLUYE", "UNIDAD", "APROX", "PISOS", "EMPRESA", "PARTE",
    "MEDIDAS", "ESPECIALES", "TRABAJADORES", "EQUIPOS", "SEGURIDAD", "OBRA", "TIPO",
}

# Cache simple en memoria de catálogos + IDF (se invalida cada 10 minutos)
_CACHE_TTL_SEC = 600.0
_CATALOG_CACHE: Dict[str, Any] = {
    "ts": 0.0,
    "equipments": [],
    "materials": [],
    "labors": [],
    "idf_eq": {},
    "idf_mat": {},
    "idf_lab": {},
}


@dataclass
class CatalogShortlists:
    """Listas cerradas de catálogo oficial devueltas para un requerimiento."""
    equipments: List[Dict[str, Any]] = field(default_factory=list)
    materials: List[Dict[str, Any]] = field(default_factory=list)
    labors: List[Dict[str, Any]] = field(default_factory=list)
    eq_by_code: Dict[str, Dict[str, Any]] = field(default_factory=dict)
    mat_by_code: Dict[str, Dict[str, Any]] = field(default_factory=dict)
    lab_by_code: Dict[str, Dict[str, Any]] = field(default_factory=dict)
    retrieval_ms: float = 0.0


def _norm(text: str) -> str:
    s = unicodedata.normalize("NFD", text or "")
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return s.upper()


def _tokenize(text: str) -> List[str]:
    return [t for t in re.findall(r"[A-Z0-9]{3,}", _norm(text)) if t not in _STOPWORDS]


def _stems(text: str) -> Set[str]:
    return {t[:_STEM_LEN] for t in _tokenize(text)}


def _build_idf(items: List[Dict[str, Any]]) -> Dict[str, float]:
    df: Dict[str, int] = {}
    for item in items:
        toks = _stems(item["descripcion"])
        item["_stems"] = toks
        for tok in toks:
            df[tok] = df.get(tok, 0) + 1
    n = max(len(items), 1)
    return {t: math.log((n + 1) / (c + 0.5)) for t, c in df.items()}


def invalidate_v4_catalog_cache() -> None:
    """Fuerza recarga del caché de catálogos en la próxima consulta."""
    _CATALOG_CACHE["ts"] = 0.0


def _ensure_catalog_loaded(db: Session) -> None:
    if db is None:
        raise ValueError("db Session es obligatoria para cargar el catálogo v4")
    now = time.time()
    if _CATALOG_CACHE["ts"] > 0 and (now - _CATALOG_CACHE["ts"]) < _CACHE_TTL_SEC and _CATALOG_CACHE["equipments"]:
        return

    eq_rows = db.query(
        CostEquipment.CodEqu,
        CostEquipment.ref_code,
        CostEquipment.Descri,
        CostEquipment.CosDia,
        CostEquipment.precio,
        CostEquipment.deprec_factor,
    ).all()
    equipments: List[Dict[str, Any]] = []
    for r in eq_rows:
        cod = str(r.CodEqu or "").strip()
        if not cod:
            continue
        precio = float(r.precio) if r.precio is not None else float(r.CosDia or 0.0)
        deprec = float(r.deprec_factor) if r.deprec_factor is not None else 1.0
        if r.precio is None and r.CosDia is not None:
            deprec = 1.0
        equipments.append({
            "codigo": cod,
            "ref_code": str(r.ref_code or "").strip(),
            "descripcion": str(r.Descri or "").strip(),
            "precio_unitario": round(precio, 4),
            "depreciacion": round(deprec, 6),
        })

    mat_rows = db.query(
        CostMaterial.CodMat,
        CostMaterial.ref_code,
        CostMaterial.Descri,
        CostMaterial.UniMat,
        CostMaterial.CosMat,
    ).all()
    materials: List[Dict[str, Any]] = []
    for r in mat_rows:
        cod = str(r.CodMat or "").strip()
        if not cod:
            continue
        materials.append({
            "codigo": cod,
            "ref_code": str(r.ref_code or "").strip(),
            "descripcion": str(r.Descri or "").strip(),
            "unidad": str(r.UniMat or "und").strip(),
            "precio_unitario": round(float(r.CosMat or 0.0), 4),
        })

    lab_rows = db.query(
        CostLabor.CodMan,
        CostLabor.ref_code,
        CostLabor.Descri,
        CostLabor.Jornal,
        CostLabor.Bono,
    ).all()
    labors: List[Dict[str, Any]] = []
    for r in lab_rows:
        cod = str(r.CodMan or "").strip()
        if not cod:
            continue
        labors.append({
            "codigo": cod,
            "ref_code": str(r.ref_code or "").strip(),
            "descripcion": str(r.Descri or "").strip(),
            "jornal": round(float(r.Jornal or 0.0), 4),
            "bono": round(float(r.Bono or 0.0), 4),
        })

    _CATALOG_CACHE["equipments"] = equipments
    _CATALOG_CACHE["materials"] = materials
    _CATALOG_CACHE["labors"] = labors
    _CATALOG_CACHE["idf_eq"] = _build_idf(equipments)
    _CATALOG_CACHE["idf_mat"] = _build_idf(materials)
    _CATALOG_CACHE["idf_lab"] = _build_idf(labors)
    _CATALOG_CACHE["ts"] = now
    logger.info(
        "[V4 Catalog] Catálogo cargado en memoria: %d equipos, %d materiales, %d mano de obra",
        len(equipments), len(materials), len(labors),
    )


def _rank_items(
    query_stems: Set[str],
    items: List[Dict[str, Any]],
    idf: Dict[str, float],
    top_k: int,
) -> List[Dict[str, Any]]:
    scored: List[Tuple[float, Dict[str, Any]]] = []
    for item in items:
        common = query_stems & item.get("_stems", set())
        if not common:
            continue
        score = sum(idf.get(t, 0.0) for t in common)
        scored.append((score, item))
    scored.sort(key=lambda x: -x[0])
    out: List[Dict[str, Any]] = []
    for _, item in scored[:top_k]:
        clean = {k: v for k, v in item.items() if k != "_stems"}
        out.append(clean)
    return out


def retrieve_catalog_shortlists(
    db: Session,
    user_description: str,
    context: Optional[str] = None,
    top_k: int = 20,
) -> CatalogShortlists:
    """
    Recupera las listas cerradas Top-K de equipos, materiales y mano de obra
    afines a la solicitud del usuario.
    """
    if db is None:
        raise ValueError("db Session es obligatoria")
    if not user_description or not isinstance(user_description, str):
        raise ValueError("user_description es obligatorio")

    t0 = time.time()
    _ensure_catalog_loaded(db)

    combined_query = f"{user_description} {context or ''}".strip()
    q_stems = _stems(combined_query)

    eq_top = _rank_items(q_stems, _CATALOG_CACHE["equipments"], _CATALOG_CACHE["idf_eq"], top_k)
    mat_top = _rank_items(q_stems, _CATALOG_CACHE["materials"], _CATALOG_CACHE["idf_mat"], top_k)
    lab_top = _rank_items(q_stems, _CATALOG_CACHE["labors"], _CATALOG_CACHE["idf_lab"], top_k)

    # Mapas completos por código y ref_code para resolución O(1) en applier
    eq_by_code: Dict[str, Dict[str, Any]] = {}
    for it in _CATALOG_CACHE["equipments"]:
        clean = {k: v for k, v in it.items() if k != "_stems"}
        eq_by_code[clean["codigo"].upper()] = clean
        if clean["ref_code"]:
            eq_by_code[clean["ref_code"].upper()] = clean

    mat_by_code: Dict[str, Dict[str, Any]] = {}
    for it in _CATALOG_CACHE["materials"]:
        clean = {k: v for k, v in it.items() if k != "_stems"}
        mat_by_code[clean["codigo"].upper()] = clean
        if clean["ref_code"]:
            mat_by_code[clean["ref_code"].upper()] = clean

    lab_by_code: Dict[str, Dict[str, Any]] = {}
    for it in _CATALOG_CACHE["labors"]:
        clean = {k: v for k, v in it.items() if k != "_stems"}
        lab_by_code[clean["codigo"].upper()] = clean
        if clean["ref_code"]:
            lab_by_code[clean["ref_code"].upper()] = clean

    elapsed = (time.time() - t0) * 1000.0
    return CatalogShortlists(
        equipments=eq_top,
        materials=mat_top,
        labors=lab_top,
        eq_by_code=eq_by_code,
        mat_by_code=mat_by_code,
        lab_by_code=lab_by_code,
        retrieval_ms=round(elapsed, 2),
    )
