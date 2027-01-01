"""
Servicio de Generación de Presupuesto desde Alcance/Prompt con IA.

Flujo en 2 etapas:
1. preview_ai_scope_budget:
   - Una sola llamada LLM descompone el prompt en capítulos COVENIN y partidas.
   - Cruza cada partida contra la base de datos seleccionada priorizando R/M -> E.
   - Devuelve qué y cuántas partidas consumirán Motor V4 (LLM) vs Base de Datos.
   - NO descuenta cuota de APUs en esta etapa.
2. commit_ai_scope_budget:
   - Crea el presupuesto (o anexa a uno existente) con las partidas aprobadas.
   - Copia APUs reales de BD para los matches (0 consumo LLM).
   - Ejecuta Motor V4 en paralelo solo para las partidas sin match (S/C),
     contabilizando y descontando únicamente esos APUs generados.
"""

import base64
from collections import deque
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import io
import re
import threading
import time
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException
from PIL import Image, ImageOps
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.logging import logger
from app.crud.crud_costbase import sanitize_apu_labor_pairs
from app.db.arko_base import ArkoSessionLocal
from app.db.base import SessionLocal
from app.db.models.arko import ArkoAdmin
from app.db.models.budget import (
    Budget,
    BudgetAPUEquipment as DBEquipment,
    BudgetAPULabor as DBLabor,
    BudgetAPUMaterial as DBMaterial,
    BudgetItem,
)
from app.db.models.cost360 import CostItem
from app.middleware.plan_limits import FREE_AI_APU_LIMIT, check_ai_access
from app.services.ai_apu_service_v4 import generate_apu_v4
from app.services.budget_import.extractors import _normalize_unit
from app.services.budget_import.matching import find_candidates, refine_with_llm
from app.services.budget_postprocessor import is_labor_only_activity
from app.services.constructive_kits import (
    KIT_CATALOG_PROMPT_GUIDE,
    build_kit_prompt_guide,
    expand_detected_kits,
)
from app.services.kit_evaluator import (
    evaluate_item_takeoff_formula,
    evaluate_takeoff_variables,
)
from app.services.llm_router import call_llm_json, call_llm_vision_json

_SAFE_SCHEMA_RE = re.compile(r"^[a-zA-Z0-9_]+$")
_DEFAULT_MATCH_THRESHOLD = 0.55
_COUNTABLE_UNITS = {"und", "pza", "jgo", "sg"}
_VALID_ACCESS_METHODS = {"auto", "nivel_piso", "escalera", "andamios", "rapel", "guindola"}
_MAX_VISION_IMAGES = 3
_MAX_IMAGE_BYTES = 4 * 1024 * 1024
_DEBUG_BUFFER_LOCK = threading.Lock()
_RECENT_SCOPE_DEBUG_TRACES: deque = deque(maxlen=25)


def _record_scope_debug_trace(trace: Dict[str, Any]) -> None:
    """Almacena en memoria las últimas 25 trazas de diagnóstico de ai-scope."""
    with _DEBUG_BUFFER_LOCK:
        _RECENT_SCOPE_DEBUG_TRACES.appendleft(trace)


def get_recent_ai_scope_debug_traces(limit: int = 10) -> List[Dict[str, Any]]:
    """Devuelve las últimas trazas de diagnóstico capturadas en este worker."""
    safe_limit = max(1, min(25, int(limit or 10)))
    with _DEBUG_BUFFER_LOCK:
        return list(_RECENT_SCOPE_DEBUG_TRACES)[:safe_limit]


def _decode_vision_images(raw_images: Optional[List[str]]) -> List[Tuple[bytes, str]]:
    """Valida, decodifica y normaliza hasta 3 imágenes base64/data-URL a JPEG <= 1400px."""
    if not raw_images:
        return []
    if len(raw_images) > _MAX_VISION_IMAGES:
        raise ValueError(f"Puedes adjuntar máximo {_MAX_VISION_IMAGES} imágenes de obra.")

    decoded: List[Tuple[bytes, str]] = []
    for idx, entry in enumerate(raw_images, start=1):
        txt = str(entry or "").strip()
        if not txt:
            continue
        if txt.startswith("data:") and "," in txt:
            txt = txt.split(",", 1)[1]
        try:
            raw_bytes = base64.b64decode(txt, validate=True)
        except Exception as exc:
            raise ValueError(f"La imagen #{idx} no tiene un formato base64 válido.") from exc
        if len(raw_bytes) > _MAX_IMAGE_BYTES:
            raise ValueError(f"La imagen #{idx} supera el tamaño máximo permitido (4 MB).")
        try:
            img = Image.open(io.BytesIO(raw_bytes))
            img = ImageOps.exif_transpose(img).convert("RGB")
            img.thumbnail((1400, 1400))
            buf = io.BytesIO()
            img.save(buf, format="JPEG", quality=85)
            decoded.append((buf.getvalue(), "image/jpeg"))
        except Exception as exc:
            raise ValueError(f"No se pudo procesar la imagen #{idx}: {exc}") from exc
    return decoded


def _resolve_effective_access_method(
    access_method: str,
    clarifications: Optional[Dict[str, str]],
) -> str:
    """Resuelve el método de acceso en altura combinando selector explícito y aclaratorias."""
    norm = (access_method or "auto").strip().lower()
    if norm not in _VALID_ACCESS_METHODS:
        norm = "auto"
    if clarifications:
        acc_ans = str(clarifications.get("acceso_altura") or "").strip().lower()
        if "rapel" in acc_ans:
            return "rapel"
        if "guind" in acc_ans or "guínd" in acc_ans:
            return "guindola"
        if "andam" in acc_ans:
            return "andamios"
        if "piso" in acc_ans or "escaler" in acc_ans:
            return "nivel_piso"
    return norm


def _apply_access_constraints_to_chapters(
    chapters: List[Dict[str, Any]],
    effective_access: str,
) -> List[Dict[str, Any]]:
    """
    Asegura coherencia entre el método de acceso en altura (nivel_piso, andamios, rapel, guíndola)
    y los capítulos expandidos en E1/E4, purgando andamios cuando no aplican.
    """
    if effective_access in {"nivel_piso", "escalera"}:
        for ch in chapters:
            ch["items"] = [
                it for it in (ch.get("items") or [])
                if "ANDAMIO" not in str(it.get("description") or "").upper()
            ]
        return [ch for ch in chapters if ch.get("items")]

    if effective_access not in {"andamios", "rapel", "guindola"}:
        return chapters

    by_code: Dict[str, Dict[str, Any]] = {c["chapter_code"]: c for c in chapters}
    if effective_access in {"rapel", "guindola"}:
        for ch in chapters:
            ch["items"] = [
                it for it in (ch.get("items") or [])
                if "ANDAMIO" not in str(it.get("description") or "").upper()
            ]

    all_descs = " ".join(
        str(it.get("description") or "").upper()
        for ch in chapters
        for it in (ch.get("items") or [])
    )

    e1_bucket = by_code.setdefault("E1", {"chapter_code": "E1", "chapter_title": "OBRAS PRELIMINARES", "items": []})
    if effective_access == "andamios" and "ANDAMIO" not in all_descs:
        e1_bucket["items"].append({
            "description": "PROTECCION DE FACHADA Y TRABAJOS EN ALTURA EN BASE A TABLEROS Y ANDAMIOS TUBULARES",
            "unit": "m2",
            "quantity": 0.0,
            "quantity_estimated": True,
            "calculation": "Acceso en altura confirmado: Andamios (por computar)",
            "is_complementary": True,
            "reason": "Equipo auxiliar de acceso con andamios tubulares",
            "preferred_codes": ["832B2403", "SUB003"],
            "kit_id": "acceso_altura",
        })
    elif effective_access == "rapel" and "RAPEL" not in all_descs:
        e1_bucket["items"].append({
            "description": "EQUIPAMIENTO, LINEAS DE VIDA Y SEGURIDAD PARA TRABAJOS EN ALTURA A RAPEL",
            "unit": "sg",
            "quantity": 0.0,
            "quantity_estimated": True,
            "calculation": "Acceso en altura confirmado: Rapel (por computar)",
            "is_complementary": True,
            "reason": "Trabajo vertical suspendido con cuerdas sin andamios",
            "preferred_codes": ["EAP210", "SEG020"],
            "kit_id": "acceso_altura",
        })
    elif effective_access == "guindola" and "GUINDOLA" not in all_descs:
        e1_bucket["items"].append({
            "description": "SUMINISTRO, MONTAJE Y OPERACION DE GUINDOLAS COLGANTES Y LINEAS DE VIDA EN ALTURA",
            "unit": "sg",
            "quantity": 0.0,
            "quantity_estimated": True,
            "calculation": "Acceso en altura confirmado: Guíndolas (por computar)",
            "is_complementary": True,
            "reason": "Plataforma colgante motorizada/manual en fachada alta",
            "preferred_codes": [],
            "kit_id": "acceso_altura",
        })

    order = ["E1", "E2", "E3", "E4", "E5", "E6", "E8", "E9"]
    sorted_codes = sorted(by_code.keys(), key=lambda c: (order.index(c) if c in order else 99, c))
    return [by_code[c] for c in sorted_codes if by_code[c]["items"]]


_STRUCTURAL_ELEMENT_TOKENS: Dict[str, Tuple[str, ...]] = {
    "viga": ("VIGA", "VIGAS", "DINTEL", "DINTELES"),
    "columna": ("COLUMNA", "COLUMNAS", "PILAR", "PILARES"),
    "losa": ("LOSA", "LOSAS", "BALCON", "BALCÓN", "PLACA"),
    "pared": ("PARED", "PAREDES", "MURO", "MUROS", "TABIQUE"),
    "piso": ("PISO", "PISOS", "SOBREPISO"),
    "puente": ("PUENTE", "PUENTES"),
}


def _is_structural_element_compatible(target_desc: str, cand_desc: str) -> bool:
    """Impide cruzar elementos distintos (ej. partida en VIGAS contra BD en COLUMNAS/PAREDES)."""
    t_up = str(target_desc or "").upper()
    c_up = str(cand_desc or "").upper()
    target_groups = {
        grp for grp, kws in _STRUCTURAL_ELEMENT_TOKENS.items()
        if any(re.search(rf"\b{re.escape(k)}\b", t_up) for k in kws)
    }
    if not target_groups:
        return True
    cand_groups = {
        grp for grp, kws in _STRUCTURAL_ELEMENT_TOKENS.items()
        if any(re.search(rf"\b{re.escape(k)}\b", c_up) for k in kws)
    }
    if not cand_groups:
        return True
    if target_groups & cand_groups:
        return True
    return False


def _resolve_structural_element_kind(
    clean_prompt: str,
    visual_diagnosis: str,
    clean_clarifs: Dict[str, str],
    raw_kind: str = "",
) -> str:
    """Determina si la reparación estructural corresponde a viga, columna, losa o general."""
    combined = " ".join([clean_prompt, visual_diagnosis, " ".join(clean_clarifs.values())]).lower()
    has_viga = bool(re.search(r"\bvigas?\b|\bdintel(?:es)?\b", combined))
    has_col = bool(re.search(r"\bcolumnas?\b|\bpilar(?:es)?\b", combined))
    has_losa = bool(re.search(r"\blosas?\b|\bbalc[oó]n(?:es)?\b", combined))

    if has_viga and not has_col:
        return "viga"
    if has_col and not has_viga:
        return "columna"
    if has_losa and not has_col and not has_viga:
        return "losa"
    norm_raw = (raw_kind or "").strip().lower()
    if norm_raw in {"viga", "columna", "losa", "general"}:
        return norm_raw
    return "general"


def _apply_structural_repair_guards(
    chapters: List[Dict[str, Any]],
    element_kind: Optional[str],
    include_steel_pending: bool = False,
) -> List[Dict[str, Any]]:
    """
    Asegura coherencia del kit `reparacion_estructural` frente a reglas heredadas en BD:
    - Evita que B05003 ('REPICADO EN COLUMNAS') o EOP085 ('PAREDES') apliquen a vigas/losas.
    - Incorpora partida de acero de refuerzo en '0.0 (Por medir)' si aplica reposición sin kgf indicados.
    """
    if not element_kind and not include_steel_pending:
        return chapters

    by_code: Dict[str, Dict[str, Any]] = {c["chapter_code"]: c for c in chapters}
    has_steel_item = False

    for ch in chapters:
        for it in (ch.get("items") or []):
            desc_up = str(it.get("description") or "").upper()
            if "ACERO DE REFUERZO" in desc_up:
                has_steel_item = True
            if element_kind and ("REPICADO" in desc_up or "DEMOLICION DE CONCRETO DETERIORADO" in desc_up):
                prefs = [str(c).strip() for c in (it.get("preferred_codes") or []) if str(c).strip()]
                if element_kind == "columna":
                    it["description"] = "REPICADO EN COLUMNAS DE CONCRETO DETERIORADAS"
                    it["preferred_codes"] = ["B05003"]
                elif element_kind == "viga":
                    it["description"] = "REPICADO Y DEMOLICION DE CONCRETO DETERIORADO EN VIGAS DE CONCRETO ARMADO"
                    it["preferred_codes"] = [c for c in prefs if c not in {"B05003", "EOP085"}]
                elif element_kind == "losa":
                    it["description"] = "REPICADO Y DEMOLICION DE CONCRETO DETERIORADO EN LOSAS / BORDES DE CONCRETO ARMADO"
                    it["preferred_codes"] = [c for c in prefs if c not in {"B05003", "EOP085"}]
                else:
                    it["description"] = "REPICADO Y DEMOLICION DE CONCRETO DETERIORADO EN ELEMENTOS ESTRUCTURALES"
                    it["preferred_codes"] = [c for c in prefs if c not in {"B05003", "EOP085"}]

    if include_steel_pending and not has_steel_item:
        e3_bucket = by_code.setdefault("E3", {"chapter_code": "E3", "chapter_title": "ESTRUCTURAS", "items": []})
        e3_bucket["items"].append({
            "description": "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2",
            "unit": "kgf",
            "quantity": 0.0,
            "quantity_estimated": True,
            "calculation": "Reposición de estribos/acero corroído (por computar en kgf)",
            "is_complementary": False,
            "reason": "Reposición de sección de cabilla/estribos corroídos",
            "preferred_codes": ["M802111210", "U723110210", "CAR004"],
            "kit_id": "reparacion_estructural",
        })

    order = ["E1", "E2", "E3", "E4", "E5", "E6", "E8", "E9"]
    sorted_codes = sorted(by_code.keys(), key=lambda c: (order.index(c) if c in order else 99, c))
    return [by_code[c] for c in sorted_codes if by_code[c]["items"]]


def _are_units_compatible(unit_a: Optional[str], unit_b: Optional[str]) -> bool:
    """Valida compatibilidad de unidades para impedir reemplazos silenciosos m3<->m2 o m<->und."""
    na = _normalize_unit(unit_a)
    nb = _normalize_unit(unit_b)
    if not na or not nb:
        return True
    if na == nb:
        return True
    return na in _COUNTABLE_UNITS and nb in _COUNTABLE_UNITS


def resolve_catalog_schema(db: Session, database_id: str) -> str:
    """Resuelve el esquema PostgreSQL para database_id y ajusta search_path."""
    clean_id = (database_id or "master").strip()
    if not clean_id or clean_id in {"master", "personalizada"}:
        db.execute(text("SET search_path TO public"))
        return "public"
    if not _SAFE_SCHEMA_RE.match(clean_id):
        raise ValueError("Identificador de base de datos inválido.")
    row = db.execute(
        text("SELECT schema_name FROM information_schema.schemata WHERE schema_name = :sname"),
        {"sname": clean_id},
    ).fetchone()
    resolved = clean_id if row else "public"
    db.execute(text(f'SET search_path TO "{resolved}", public'))
    return resolved


def get_user_ai_quota_info(current_user: Any) -> Dict[str, Any]:
    """Devuelve estado de cuota de generación de APUs con IA sin mutar la BD."""
    if current_user is None:
        return {"is_unlimited": False, "used": 0, "limit": 0, "remaining": 0}

    is_super = (
        getattr(current_user, "email", "") in ["admin@arko360.net", settings.ADMIN_EMAIL or ""]
        or bool(getattr(current_user, "site_config", None) and current_user.site_config.get("is_superadmin"))
        or getattr(current_user, "plan", "") in ["enterprise", "admin", "unlimited"]
    )
    generated = int(getattr(current_user, "ai_apus_generated", 0) or 0)
    if is_super:
        return {"is_unlimited": True, "used": generated, "limit": None, "remaining": None}

    has_ai = bool(getattr(current_user, "has_ai_access", False))
    if not has_ai:
        limit = int(getattr(current_user, "max_ai_apus", 0) or FREE_AI_APU_LIMIT)
        return {
            "is_unlimited": False,
            "used": generated,
            "limit": limit,
            "remaining": max(0, limit - generated),
        }

    max_ai = int(getattr(current_user, "max_ai_apus", 0) or 0)
    if max_ai <= 0:
        return {"is_unlimited": True, "used": generated, "limit": None, "remaining": None}
    return {
        "is_unlimited": False,
        "used": generated,
        "limit": max_ai,
        "remaining": max(0, max_ai - generated),
    }


def _extract_code_prefix(code: Optional[str]) -> str:
    clean = str(code or "").strip().upper()
    if not clean:
        return ""
    if clean.startswith(("M.", "M0", "M1", "M2", "M3", "M4", "M5", "M6", "M7", "M8", "M9", "MS/C", "M ")) or (len(clean) > 1 and clean[0] == "M" and (clean[1].isdigit() or clean[1] in {".", "S"})):
        return "M"
    if clean.startswith(("R.", "R0", "R1", "R2", "R3", "R4", "R5", "R6", "R7", "R8", "R9", "RS/C", "R ")) or (len(clean) > 1 and clean[0] == "R" and (clean[1].isdigit() or clean[1] in {".", "S"})):
        return "R"
    if clean.startswith(("E.", "E0", "E1", "E2", "E3", "E4", "E5", "E6", "E7", "E8", "E9", "ES/C", "E ")) or (len(clean) > 1 and clean[0] == "E" and (clean[1].isdigit() or clean[1] in {".", "S"})):
        return "E"
    return clean[0]


def _apply_erm_priority(
    candidates: List[Dict[str, Any]],
    preferred_work_type: str,
) -> List[Dict[str, Any]]:
    """
    Aplica preferencia de tipo de partida según la naturaleza de la obra:
    - rehab: prioriza prefijo R o M, dejando E como fallback.
    - new: prioriza prefijo E, dejando R/M como respaldo.
    """
    if not candidates:
        return []

    enriched: List[Dict[str, Any]] = []
    for cand in candidates:
        c = dict(cand)
        cov = str(c.get("cov_par") or c.get("cod_par") or "").strip().upper()
        prefix = _extract_code_prefix(cov)
        base_score = float(c.get("score") or 0.0)
        tier_boost = 0.0
        tier_tag = "other"

        if preferred_work_type == "rehab":
            if prefix in {"R", "M"}:
                tier_boost = 0.18
                tier_tag = "rm"
            elif prefix == "E":
                tier_tag = "e_fallback"
        else:
            if prefix == "E":
                tier_boost = 0.10
                tier_tag = "e_primary"
            elif prefix in {"R", "M"}:
                tier_tag = "rm_fallback"

        c["prefix_type"] = prefix or "E"
        c["tier_tag"] = tier_tag
        c["_rank_score"] = base_score + tier_boost
        enriched.append(c)

    enriched.sort(key=lambda item: float(item.get("_rank_score") or 0.0), reverse=True)
    for c in enriched:
        c.pop("_rank_score", None)
    return enriched


def _merge_kit_and_free_chapters(
    kit_chapters: List[Dict[str, Any]],
    free_chapters: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """Combina capítulos expandidos desde kits y partidas libres evitando duplicados obvios."""
    by_code: Dict[str, Dict[str, Any]] = {}
    existing_tokens: List[Tuple[str, set]] = []

    def _toks(text_val: str) -> set:
        return {t for t in re.findall(r"[A-Z0-9]+", (text_val or "").upper()) if len(t) > 2}

    for chap in kit_chapters:
        c_code = str(chap.get("chapter_code") or "E1").strip().upper()[:20]
        c_title = str(chap.get("chapter_title") or "CAPÍTULO").strip().upper()[:200]
        bucket = by_code.setdefault(c_code, {"chapter_code": c_code, "chapter_title": c_title, "items": []})
        for it in (chap.get("items") or []):
            bucket["items"].append(it)
            existing_tokens.append((_normalize_unit(it.get("unit")), _toks(str(it.get("description") or ""))))

    for chap in free_chapters:
        if not isinstance(chap, dict):
            continue
        c_code = str(chap.get("chapter_code") or "E4").strip().upper()[:20]
        c_title = str(chap.get("chapter_title") or "OBRAS COMPLEMENTARIAS").strip().upper()[:200]
        for it in (chap.get("items") or []):
            if not isinstance(it, dict):
                continue
            desc = str(it.get("description") or "").strip().upper()
            if len(desc) < 3:
                continue
            u_norm = _normalize_unit(it.get("unit"))
            t_set = _toks(desc)
            is_dup = False
            if t_set:
                for ex_u, ex_t in existing_tokens:
                    if ex_u == u_norm and ex_t:
                        overlap = len(t_set & ex_t) / min(len(t_set), len(ex_t))
                        if overlap >= 0.72:
                            is_dup = True
                            break
            if is_dup:
                continue
            bucket = by_code.setdefault(c_code, {"chapter_code": c_code, "chapter_title": c_title, "items": []})
            bucket["items"].append(it)
            existing_tokens.append((u_norm, t_set))

    order = ["E1", "E2", "E3", "E4", "E5", "E6", "E8", "E9"]
    sorted_codes = sorted(by_code.keys(), key=lambda c: (order.index(c) if c in order else 99, c))
    return [by_code[c] for c in sorted_codes if by_code[c]["items"]]


_STRUCTURAL_ELEMENT_TOKENS: Dict[str, Tuple[str, ...]] = {
    "viga": ("VIGA", "VIGAS", "DINTEL", "DINTELES"),
    "columna": ("COLUMNA", "COLUMNAS", "PILAR", "PILARES"),
    "losa": ("LOSA", "LOSAS", "BALCON", "BALCÓN", "PLACA"),
    "pared": ("PARED", "PAREDES", "MURO", "MUROS", "TABIQUE"),
    "piso": ("PISO", "PISOS", "SOBREPISO"),
    "puente": ("PUENTE", "PUENTES"),
}


def _is_structural_element_compatible(target_desc: str, cand_desc: str) -> bool:
    """Impide cruzar elementos distintos (ej. partida en VIGAS contra BD en COLUMNAS/PAREDES)."""
    t_up = str(target_desc or "").upper()
    c_up = str(cand_desc or "").upper()
    target_groups = {
        grp for grp, kws in _STRUCTURAL_ELEMENT_TOKENS.items()
        if any(re.search(rf"\b{re.escape(k)}\b", t_up) for k in kws)
    }
    if not target_groups:
        return True
    cand_groups = {
        grp for grp, kws in _STRUCTURAL_ELEMENT_TOKENS.items()
        if any(re.search(rf"\b{re.escape(k)}\b", c_up) for k in kws)
    }
    if not cand_groups:
        return True
    if target_groups & cand_groups:
        return True
    return False


def _resolve_structural_element_kind(
    clean_prompt: str,
    visual_diagnosis: str,
    clean_clarifs: Dict[str, str],
    raw_kind: str = "",
) -> str:
    """Determina si la reparación estructural corresponde a viga, columna, losa o general."""
    combined = " ".join([clean_prompt, visual_diagnosis, " ".join(clean_clarifs.values())]).lower()
    has_viga = bool(re.search(r"\bvigas?\b|\bdintel(?:es)?\b", combined))
    has_col = bool(re.search(r"\bcolumnas?\b|\bpilar(?:es)?\b", combined))
    has_losa = bool(re.search(r"\blosas?\b|\bbalc[oó]n(?:es)?\b", combined))

    if has_viga and not has_col:
        return "viga"
    if has_col and not has_viga:
        return "columna"
    if has_losa and not has_col and not has_viga:
        return "losa"
    norm_raw = (raw_kind or "").strip().lower()
    if norm_raw in {"viga", "columna", "losa", "general"}:
        return norm_raw
    return "general"


def _apply_structural_repair_guards(
    chapters: List[Dict[str, Any]],
    element_kind: Optional[str],
    include_steel_pending: bool = False,
) -> List[Dict[str, Any]]:
    """
    Asegura coherencia del kit `reparacion_estructural` frente a reglas heredadas en BD:
    - Evita que B05003 ('REPICADO EN COLUMNAS') o EOP085 ('PAREDES') apliquen a vigas/losas.
    - Incorpora partida de acero de refuerzo en '0.0 (Por medir)' si aplica reposición sin kgf indicados.
    """
    if not element_kind and not include_steel_pending:
        return chapters

    by_code: Dict[str, Dict[str, Any]] = {c["chapter_code"]: c for c in chapters}
    has_steel_item = False

    for ch in chapters:
        for it in (ch.get("items") or []):
            desc_up = str(it.get("description") or "").upper()
            if "ACERO DE REFUERZO" in desc_up:
                has_steel_item = True
            if element_kind and ("REPICADO" in desc_up or "DEMOLICION DE CONCRETO DETERIORADO" in desc_up):
                prefs = [str(c).strip() for c in (it.get("preferred_codes") or []) if str(c).strip()]
                if element_kind == "columna":
                    it["description"] = "REPICADO EN COLUMNAS DE CONCRETO DETERIORADAS"
                    it["preferred_codes"] = ["B05003"]
                elif element_kind == "viga":
                    it["description"] = "REPICADO Y DEMOLICION DE CONCRETO DETERIORADO EN VIGAS DE CONCRETO ARMADO"
                    it["preferred_codes"] = [c for c in prefs if c not in {"B05003", "EOP085"}]
                elif element_kind == "losa":
                    it["description"] = "REPICADO Y DEMOLICION DE CONCRETO DETERIORADO EN LOSAS / BORDES DE CONCRETO ARMADO"
                    it["preferred_codes"] = [c for c in prefs if c not in {"B05003", "EOP085"}]
                else:
                    it["description"] = "REPICADO Y DEMOLICION DE CONCRETO DETERIORADO EN ELEMENTOS ESTRUCTURALES"
                    it["preferred_codes"] = [c for c in prefs if c not in {"B05003", "EOP085"}]

    if include_steel_pending and not has_steel_item:
        e3_bucket = by_code.setdefault("E3", {"chapter_code": "E3", "chapter_title": "ESTRUCTURAS", "items": []})
        e3_bucket["items"].append({
            "description": "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2",
            "unit": "kgf",
            "quantity": 0.0,
            "quantity_estimated": True,
            "calculation": "Reposición de estribos/acero corroído (por computar en kgf)",
            "is_complementary": False,
            "reason": "Reposición de sección de cabilla/estribos corroídos",
            "preferred_codes": ["M802111210", "U723110210", "CAR004"],
            "kit_id": "reparacion_estructural",
        })

    order = ["E1", "E2", "E3", "E4", "E5", "E6", "E8", "E9"]
    sorted_codes = sorted(by_code.keys(), key=lambda c: (order.index(c) if c in order else 99, c))
    return [by_code[c] for c in sorted_codes if by_code[c]["items"]]


def decompose_scope_with_llm(
    prompt: str,
    work_type: str = "auto",
    include_complementary: bool = True,
    db: Optional[Session] = None,
    images: Optional[List[Tuple[bytes, str]]] = None,
    access_method: str = "auto",
    clarifications: Optional[Dict[str, str]] = None,
) -> Dict[str, Any]:
    """Descompone una descripción de obra (y fotos opcionales) usando kits COVENIN + partidas libres."""
    clean_prompt = (prompt or "").strip()
    if len(clean_prompt) < 10 and not images:
        raise ValueError("Describe con un poco más de detalle la obra o adjunta una foto del trabajo.")

    norm_wt = (work_type or "auto").strip().lower()
    if norm_wt not in {"auto", "rehab", "new"}:
        norm_wt = "auto"

    effective_access = _resolve_effective_access_method(access_method, clarifications)
    clean_clarifs = {
        str(k).strip(): str(v).strip()
        for k, v in (clarifications or {}).items()
        if str(k).strip() and str(v).strip()
    }
    has_clarifications = bool(clean_clarifs)

    complementary_rule = (
        "Incluye también partidas complementarias indispensables aunque no hayan sido "
        "nombradas explícitamente (ej. bote/acarreo de escombros si hay demolición, "
        "fondo antialcalino si hay pintura de caucho nueva, limpieza final) marcándolas con is_complementary=true."
        if include_complementary
        else "Incluye únicamente las actividades solicitadas de forma explícita por el usuario (is_complementary=false)."
    )

    wt_hint = (
        "Detecta automáticamente si la obra es de rehabilitación/remodelación/mantenimiento ('rehab') "
        "u obra nueva ('new') según el texto."
        if norm_wt == "auto"
        else (
            "El usuario indicó que es obra de REHABILITACIÓN / MANTENIMIENTO ('rehab'). Redacta descripciones acordes a edificación existente."
            if norm_wt == "rehab"
            else "El usuario indicó que es OBRA NUEVA ('new'). Redacta descripciones acordes a construcción nueva."
        )
    )

    access_hint = (
        "No se especificó aún el método de acceso en altura ('auto'). Si las fotos o la descripción sugieren trabajo en fachada alta, exterior elevado, balcón o techo alto, pregunta el método de acceso."
        if effective_access == "auto"
        else f"MÉTODO DE ACCESO CONFIRMADO POR EL USUARIO: '{effective_access}' (respétalo estrictamente; si usas kit 'fachada_rapel_guindolas', pasa access_method='{effective_access}')."
    )
    clarif_block = ""
    if clean_clarifs:
        lines = [f"- {k}: {v}" for k, v in clean_clarifs.items()]
        clarif_block = "\nACLARATORIAS CONFIRMADAS POR EL USUARIO (OBLIGATORIO APLICARLAS):\n" + "\n".join(lines) + "\n"
    vision_note = (
        f"\nIMÁGENES ADJUNTAS ({len(images)} foto(s) de obra): Inspecciona visualmente patologías reales (ej. acero/estribos expuestos, oxidación, grietas, desconchado, frisos/pintura afectada alrededor, trabajo en altura/barandas). Úsalas SOLO para identificar qué actividades/partidas técnicas aplican; NUNCA inventes medidas a partir de la foto.\n"
        if images else ""
    )

    system_prompt = (
        "Eres un Ingeniero Civil de Costos venezolano experto en normas COVENIN-MINDUR 2000-2:1999. "
        "Identifica qué Elementos Constructivos del catálogo de Kits aplican y extrae únicamente las dimensiones explícitas. "
        "Solo agrega en `chapters` las actividades libres que NO estén cubiertas por un kit. "
        "NUNCA inventes códigos COVENIN, precios ni cantidades. Responde SIEMPRE en JSON válido."
    )

    kit_guide = build_kit_prompt_guide(db=db) if db is not None else KIT_CATALOG_PROMPT_GUIDE
    prompt_for_llm = clean_prompt or "Analizar según las imágenes adjuntas de la obra."
    clarifying_rule = (
        'YA SE RECIBIERON ACLARATORIAS DEL USUARIO: devuelve `"clarifying_questions": []`.'
        if has_clarifications
        else (
            'Si falta algún dato clave para delimitar bien el alcance (máximo 3-4 preguntas concretas, sin obviedades), '
            'inclúyelas en `"clarifying_questions"`. Ejemplos útiles: (a) si la foto/texto sugiere trabajo en altura y acceso '
            'está en \'auto\': preguntar si es con Andamios, Rapel, Guíndolas o Escalera (`id: "acceso_altura"`); '
            '(b) si en la foto se ven daños adicionales (pared, pintura, baranda) alrededor de la reparación principal: '
            'preguntar si se incluyen o solo el elemento estructural; (c) si hay estribos/cabillas corroídas sin aclarar '
            'sustitución: preguntar si se sustituye acero (`id: "reposicion_acero"`) o solo limpieza/pasivación; '
            '(d) si no se dieron medidas: ofrecer campo corto opcional (`allow_custom: true`). '
            'Si el alcance ya está completamente claro, devuelve `[]`.'
        )
    )

    llm_prompt = f"""DESCRIPCIÓN DE LA OBRA SOLICITADA POR EL USUARIO:
"{prompt_for_llm}"
{vision_note}{clarif_block}
CATÁLOGO OFICIAL DE KITS CONSTRUCTIVOS DISPONIBLES (ÚSALOS SIEMPRE QUE APLIQUEN):
{kit_guide}

REGLAS TÉCNICAS:
1. {wt_hint}
2. {complementary_rule}
3. ACCESO / TRABAJO EN ALTURA: {access_hint}
4. CÓMPUTO MÉTRICO MULTIPROPÓSITO (`"variables"` + `"kits"` MULTI-INSTANCIA + `"qty_formula"`):
   - Si la obra combina múltiples elementos, secciones, espaciamientos o despieces (muro + machones + vigas + reja tubular, estructuras de varios niveles, cercas, tanques, etc.), define un arreglo `"variables"` con cada medida dada por el usuario y cada fórmula derivada simbólica (ej. `{{"name": "n_machones", "expr": "ceil(L / sep_machon) + 1", "unit": "und"}}`).
   - **REGLA DE ORO DE VARIABLES:** NUNCA inventes el valor de una variable raíz (ej. longitud total `L` o separación) que no esté escrito en el prompt/aclaratorias; si falta, pon `"expr": null` y pregúntala en `"clarifying_questions"`.
   - Puedes instanciar el **mismo `kit_id` varias veces** con distinta `"label"` si hay secciones o tramos distintos (ej. un `vigas_columnas` con `"label": "Machones 0.25x0.25"` y otro `vigas_columnas` con `"label": "Viga intermedia 0.15x0.10"`). Los parámetros numéricos de `kits[*].params` aceptan fórmulas simbólicas que usen tus `"variables"` (ej. `"length_m": "L_neta"`, `"count": "n_machones"`).
   - Para carpintería metálica, perfiles o partidas libres con cómputo compuesto en `"chapters"`, pon `"qty_formula"` usando las variables y constantes estándar disponibles en Python AST (`TUBE_1X1_KGM`=1.38, `TUBE_2X1_KGM`=2.15, `TUBE_2X2_KGM`=2.95, `TUBE_3X1_5_KGM`=3.45, `TUBE_4X2_KGM`=5.35, `REBAR_2_KGM`..`REBAR_8_KGM`, `STEEL_DENSITY_KG_M3`=7850, `ceil`, `floor`, `sqrt`, `min`, `max`).
5. USO SELECTIVO DE KITS (NO FORZAR KITS QUE ARRASTREN PARTIDAS AJENAS):
   - Usa un kit **SOLO cuando el alcance completo de ese kit aplique** al trabajo descrito o mostrado en la foto. Si la foto muestra un trabajo puntual de mantenimiento (ej. friso caído en pared existente) y un kit genérico arrastraría obra nueva (bloques nuevos, machones, andamios, acero estructural), **NO** uses ese kit genérico: usa el kit específico (`reparacion_friso`) o pon únicamente las partidas exactas en `"chapters"`.
   - **PROHIBIDO INVENTAR CANTIDADES O MEDIDAS:** Si el usuario dio dimensiones/cantidades explícitas (en el texto o en aclaratorias), extráelas en `variables`/`params`. Si **NO** dio dimensiones ni cantidades, deja `params: {{}}` (o solo flags/tipos como `"element_kind": "viga"`, `"include_steel": true`, `"access_method": "rapel"`, NUNCA números estimados de una foto).
   - Para `reparacion_estructural`, especifica siempre `"element_kind": "viga" | "columna" | "losa" | "general"` según el elemento real observado/descrito, e `"include_steel": true/false`; NO incluyas `area_m2` ni `extra_steel_kgf` si el usuario no escribió esos valores numéricos.
   - IMPORTANTE: Si un muro/pared/tabique NO menciona puertas ni ventanas, deja `openings_area_m2: 0`; solo descuenta `openings_area_m2` y `door_count` si hay vanos indicados.
   - REGLA ANTI-SOLAPAMIENTO DE KITS:
     * Kits que YA incluyen su propia demolición/repicado y bote (`reparacion_estructural`, `reparacion_friso`, `piso_clasico`, `pisos_modernos`, `impermeabilizacion`, `bano_completo`, `cocina_granito`) NO deben duplicarse agregando también `demolicion_excavacion_bote`, salvo que exista otra demolición o excavación independiente.
     * Si la obra o foto trata de **reparación/rehabilitación de friso desprendido** en pared o techo existente (bloques de arcilla/concreto a la vista SIN armadura/estribos estructurales expuestos), usa **`reparacion_friso`** (`surface: "pared_interior" | "pared_exterior" | "techo"`, y `include_masonry_patch: true` SOLO si se ven bloques huecos partidos); **PROHIBIDO** usar `pared_bloque` (que construiría pared nueva con machones) o `reparacion_estructural` (que metería acero/epóxico/apuntalamiento).
     * Si instancias `vigas_columnas` para machones/vigas explícitos de un muro, pon `"include_structural_frame": false` en `pared_bloque` para no duplicar concreto de confinamiento.
     * En reparaciones/saneamientos de elementos existentes, usa `reparacion_estructural` y NO agregues `vigas_columnas` salvo construcción/vaciado completo de vigas o columnas nuevas.
     * En `demolicion_excavacion_bote`, usa `"action": "estructural"` para concreto armado estructural (`m3`), `"demolicion"` para pisos/sobrepisos (`m2`) y `"excavacion"` para tierra (`m3`).
   - NO repitas dentro de `"chapters"` las partidas que ya expandirá automáticamente ese kit.
6. PARTIDAS LIBRES EN `"chapters"` (SOLO LO QUE NO SEA KIT):
   - Únicamente si hay actividades que no encajen en ningún `kit_id` (o si necesitas despiezar un elemento específico como una reja tubular `2x1"` + `1x1"`), agrúpalas por Capítulo COVENIN (E1..E9), redactadas en MAYÚSCULAS estilo COVENIN con unidad estándar (`m2, m, m3, pza, und, kgf, pto, sg, vje`).
   - Si el usuario NO dio medidas suficientes para evaluar `qty_formula`, pon `"quantity": 0.0` y `"quantity_estimated": true`.
7. PREGUNTAS DE DELIMITACIÓN (`clarifying_questions`):
   - {clarifying_rule}

Devuelve ÚNICAMENTE un objeto JSON con este esquema exacto:
{{
  "suggested_budget_name": "Nombre breve del proyecto en Title Case",
  "detected_work_type": "rehab",
  "visual_diagnosis": "Resumen técnico breve (1-2 líneas) de lo observado en fotos/descripción",
  "variables": [
    {{"name": "L", "expr": 20.0, "unit": "m"}}
  ],
  "clarifying_questions": [
    {{
      "id": "acceso_altura",
      "question": "Pregunta concreta de delimitación técnica",
      "options": ["Opción 1", "Opción 2"],
      "allow_custom": false,
      "placeholder": ""
    }}
  ],
  "kits": [
    {{
      "kit_id": "losa_maciza",
      "label": "",
      "params": {{}}
    }}
  ],
  "chapters": [
    {{
      "chapter_code": "E4",
      "chapter_title": "OBRAS ARQUITECTONICAS",
      "items": [
        {{
          "description": "DESCRIPCION TECNICA EN MAYUSCULAS",
          "unit": "m2",
          "qty_formula": "L * 1.50",
          "quantity": 0.0,
          "quantity_estimated": true,
          "calculation": "Sin metrado en descripción",
          "is_complementary": false,
          "reason": "Breve justificación técnica (1 línea)"
        }}
      ]
    }}
  ]
}}
"""

    t_llm_start = time.perf_counter()
    raw = (
        call_llm_vision_json(prompt=llm_prompt, images=images, use_case="all", system_prompt=system_prompt)
        if images
        else call_llm_json(prompt=llm_prompt, use_case="all", system_prompt=system_prompt)
    )
    llm_ms = round((time.perf_counter() - t_llm_start) * 1000.0, 1)
    if not isinstance(raw, dict) or (
        not isinstance(raw.get("chapters"), list) and not isinstance(raw.get("kits"), list)
    ):
        raise ValueError("La IA no devolvió una estructura válida de kits, capítulos y partidas.")

    detected = str(raw.get("detected_work_type") or "rehab").strip().lower()
    if detected not in {"rehab", "new"}:
        detected = "rehab"

    effective_wt = detected if norm_wt == "auto" else norm_wt
    visual_diagnosis = str(raw.get("visual_diagnosis") or "").strip()[:500]
    user_text_only = f"{clean_prompt} {' '.join(clean_clarifs.values())}".strip()
    user_has_any_digits = bool(re.search(r"\d", user_text_only))
    user_has_steel_kg = bool(re.search(r"\b\d+(?:[.,]\d+)?\s*(?:kg|kgf|kilogramos?|kilos?)\b", user_text_only, re.IGNORECASE))

    resolved_vars, var_traces, _missing_vars = evaluate_takeoff_variables(
        raw.get("variables"),
        user_has_digits=user_has_any_digits,
    )

    raw_kits = raw.get("kits") if isinstance(raw.get("kits"), list) else []
    has_vigas_columnas = any(
        isinstance(rk, dict) and str(rk.get("kit_id") or "").strip().lower() == "vigas_columnas"
        for rk in raw_kits
    )
    repair_element_kind: Optional[str] = None
    include_steel_pending = False
    _KIT_FLAG_PARAMS = {
        "element_kind", "access_method", "action", "shoring", "include_steel",
        "include_frp", "has_demolition", "include_subbase", "include_finish",
        "block_type", "material", "roof_type", "system", "element",
        "surface", "include_repicado", "include_masonry_patch", "include_paint",
    }

    for rk in raw_kits:
        if not isinstance(rk, dict):
            continue
        k_id = str(rk.get("kit_id") or "").strip().lower()
        k_params = rk.setdefault("params", {}) if isinstance(rk.get("params"), dict) else {}
        if not user_has_any_digits:
            for pk in list(k_params.keys()):
                if pk not in _KIT_FLAG_PARAMS and not isinstance(k_params.get(pk), bool):
                    k_params.pop(pk, None)

        if k_id == "pared_bloque" and has_vigas_columnas:
            k_params["include_structural_frame"] = False
        if k_id == "fachada_rapel_guindolas" and effective_access in {"rapel", "guindola"}:
            k_params["access_method"] = effective_access
        if k_id == "reparacion_estructural":
            repair_element_kind = _resolve_structural_element_kind(
                clean_prompt,
                visual_diagnosis,
                clean_clarifs,
                str(k_params.get("element_kind") or ""),
            )
            k_params["element_kind"] = repair_element_kind
            steel_ans = str(clean_clarifs.get("reposicion_acero") or "").lower()
            no_steel = "sin sustituir" in steel_ans or steel_ans.strip() == "no"
            if no_steel:
                k_params["include_steel"] = False
                k_params["extra_steel_kgf"] = 0.0
            elif not user_has_steel_kg:
                k_params["extra_steel_kgf"] = 0.0
                wants_steel = k_params.get("include_steel")
                if wants_steel is None:
                    combined_steel_txt = f"{user_text_only} {visual_diagnosis}".lower()
                    wants_steel = bool(re.search(r"\b(estribos?|cabillas?|acero|armadura|refuerzo|corrosi[oó]n|oxid)\b", combined_steel_txt))
                include_steel_pending = bool(wants_steel)
                k_params["include_steel"] = include_steel_pending

    raw_chapters = raw.get("chapters") if isinstance(raw.get("chapters"), list) else []
    for ch in raw_chapters:
        if not isinstance(ch, dict):
            continue
        for it in (ch.get("items") or []):
            if not isinstance(it, dict):
                continue
            qty_val, qty_est, calc_note = evaluate_item_takeoff_formula(
                it.get("qty_formula"),
                resolved_vars,
                raw_qty=it.get("quantity"),
                unit=str(it.get("unit") or "").strip(),
                user_has_digits=user_has_any_digits,
            )
            it["quantity"] = qty_val
            if it.get("qty_formula") or not user_has_any_digits or qty_val <= 0:
                it["quantity_estimated"] = qty_est
            if calc_note:
                it["calculation"] = calc_note

    t_expand_start = time.perf_counter()
    kit_chapters = expand_detected_kits(
        raw_kits,
        work_type=effective_wt,
        include_complementary=include_complementary,
        db=db,
        require_explicit_dimensions=True,
        takeoff_env=resolved_vars,
    )
    merged_chapters = _merge_kit_and_free_chapters(kit_chapters, raw_chapters)
    merged_chapters = _apply_structural_repair_guards(
        merged_chapters,
        element_kind=repair_element_kind,
        include_steel_pending=include_steel_pending,
    )
    merged_chapters = _apply_access_constraints_to_chapters(merged_chapters, effective_access)
    kit_expand_ms = round((time.perf_counter() - t_expand_start) * 1000.0, 1)
    if not merged_chapters:
        raise ValueError("No se pudieron identificar partidas válidas en la descripción suministrada.")

    questions_out: List[Dict[str, Any]] = []
    if not has_clarifications and isinstance(raw.get("clarifying_questions"), list):
        for q in raw["clarifying_questions"][:4]:
            if not isinstance(q, dict):
                continue
            q_txt = str(q.get("question") or "").strip()
            if not q_txt:
                continue
            q_id = re.sub(r"[^a-z0-9_]", "_", str(q.get("id") or f"q_{len(questions_out)+1}").lower())[:40]
            if effective_access != "auto" and q_id == "acceso_altura":
                continue
            opts = [str(o).strip() for o in (q.get("options") or []) if str(o).strip()][:5]
            questions_out.append({
                "id": q_id,
                "question": q_txt[:240],
                "options": opts,
                "allow_custom": bool(q.get("allow_custom", True)),
                "placeholder": str(q.get("placeholder") or "Especifica aquí si aplica...").strip()[:120],
            })

    return {
        "suggested_budget_name": str(raw.get("suggested_budget_name") or "Presupuesto Generado con IA").strip()[:160],
        "detected_work_type": detected,
        "effective_work_type": effective_wt,
        "effective_access_method": effective_access,
        "visual_diagnosis": visual_diagnosis,
        "takeoff_variables": var_traces,
        "clarifying_questions": questions_out,
        "chapters": merged_chapters,
        "debug_decompose_trace": {
            "used_vision": bool(images),
            "images_count": len(images or []),
            "images_bytes": [len(b) for b, _ in (images or [])],
            "user_has_any_digits": user_has_any_digits,
            "repair_element_kind": repair_element_kind,
            "raw_llm_response": raw,
            "resolved_variables": resolved_vars,
            "variable_traces": var_traces,
            "missing_variables": _missing_vars,
            "llm_ms": llm_ms,
            "kit_expand_ms": kit_expand_ms,
        },
    }


def _fetch_catalog_items(db: Session, cod_pars: List[str]) -> Dict[str, Dict[str, Any]]:
    """Devuelve {CodPar: metadatos completos} para códigos existentes en el catálogo activo."""
    clean_codes = [str(c).strip() for c in set(cod_pars) if str(c).strip()]
    if not clean_codes:
        return {}
    rows = (
        db.query(
            CostItem.CodPar,
            CostItem.CovPar,
            CostItem.Descri,
            CostItem.UniPar,
            CostItem.PreUni,
            CostItem.RenPar,
        )
        .filter(CostItem.CodPar.in_(clean_codes))
        .all()
    )
    out: Dict[str, Dict[str, Any]] = {}
    for cod, cov, desc, unit, pre_uni, ren_par in rows:
        cod_str = str(cod).strip()
        out[cod_str] = {
            "cod_par": cod_str,
            "cov_par": str(cov or cod_str).strip(),
            "description": str(desc or "").strip(),
            "unit": str(unit or "").strip(),
            "unit_price": float(pre_uni or 0.0),
            "performance": float(ren_par or 1.0),
        }
    return out


def _fetch_catalog_prices(db: Session, cod_pars: List[str]) -> Dict[str, Tuple[float, float]]:
    """Devuelve {CodPar: (PreUni, RenPar)} para las partidas del catálogo activo."""
    items_map = _fetch_catalog_items(db, cod_pars)
    return {
        cod: (info["unit_price"], info["performance"])
        for cod, info in items_map.items()
    }


def preview_ai_scope_budget(
    db: Session,
    current_user: Any,
    prompt: str,
    work_type: str = "auto",
    database_id: str = "master",
    include_complementary: bool = True,
    images: Optional[List[str]] = None,
    access_method: str = "auto",
    clarifications: Optional[Dict[str, str]] = None,
) -> Dict[str, Any]:
    """
    Ejecuta Paso 1 (despiece texto/fotos + altura + preguntas) y cruce contra catálogo con jerarquía R/M -> E.
    No crea presupuesto ni descuenta cuota de APUs.
    """
    t_total_start = time.perf_counter()
    decoded_images = _decode_vision_images(images)
    decomposed = decompose_scope_with_llm(
        prompt=prompt,
        work_type=work_type,
        include_complementary=include_complementary,
        db=db,
        images=decoded_images,
        access_method=access_method,
        clarifications=clarifications,
    )
    effective_wt = decomposed["effective_work_type"]

    flat_items: List[Dict[str, Any]] = []
    match_probes: List[Dict[str, Any]] = []
    row_num = 1
    t_match_start = time.perf_counter()
    resolved_schema = "public"

    try:
        resolved_schema = resolve_catalog_schema(db, database_id)

        all_pref_codes = [
            str(c).strip()
            for chap in decomposed["chapters"]
            if isinstance(chap, dict)
            for it in (chap.get("items") or [])
            if isinstance(it, dict)
            for c in (it.get("preferred_codes") or [])
            if str(c).strip()
        ]
        pref_catalog_map = _fetch_catalog_items(db, all_pref_codes)

        for chap in decomposed["chapters"]:
            if not isinstance(chap, dict):
                continue
            c_code = str(chap.get("chapter_code") or "E1").strip().upper()[:20]
            c_title = str(chap.get("chapter_title") or "CAPÍTULO").strip().upper()[:200]
            chap_items = chap.get("items") or []
            if not chap_items:
                continue

            chap_label = f"{c_code} - {c_title}" if not c_title.startswith(c_code) else c_title
            flat_items.append({
                "row": row_num,
                "is_chapter": True,
                "included": True,
                "code": c_code,
                "cov_par": c_code,
                "description": chap_label,
                "unit": "",
                "quantity": 0.0,
                "quantity_estimated": False,
                "calculation": "",
                "is_complementary": False,
                "reason": "",
                "match_source": "chapter",
                "consumes_llm": False,
                "selected_cod_par": None,
                "unit_price": 0.0,
                "performance": 1.0,
                "candidates": [],
            })
            row_num += 1

            for raw_it in chap_items:
                if not isinstance(raw_it, dict):
                    continue
                desc = str(raw_it.get("description") or "").strip().upper()
                if len(desc) < 3:
                    continue
                unit = _normalize_unit(raw_it.get("unit")) or "und"
                try:
                    qty = max(0.0, float(raw_it.get("quantity") if raw_it.get("quantity") is not None else 0.0))
                except (TypeError, ValueError):
                    qty = 0.0

                pref_codes = [
                    str(c).strip()
                    for c in (raw_it.get("preferred_codes") or [])
                    if str(c).strip()
                ]
                pref_hit = next(
                    (
                        pref_catalog_map[c]
                        for c in pref_codes
                        if c in pref_catalog_map
                        and _is_structural_element_compatible(desc, pref_catalog_map[c].get("description") or "")
                    ),
                    None,
                )

                candidates = find_candidates(db, description=desc, unit=unit, limit=10)
                compat_candidates = [
                    c for c in candidates
                    if _is_structural_element_compatible(desc, c.get("description") or "")
                ]
                prioritized = _apply_erm_priority(compat_candidates, effective_wt)

                if pref_hit is not None:
                    direct_cand = {
                        "cod_par": pref_hit["cod_par"],
                        "cov_par": pref_hit["cov_par"],
                        "description": pref_hit["description"],
                        "unit": pref_hit["unit"] or unit,
                        "score": 0.99,
                        "match_type": "code",
                        "prefix_type": _extract_code_prefix(pref_hit["cov_par"] or pref_hit["cod_par"]) or "E",
                        "tier_tag": "kit_code",
                    }
                    alt_cands = [
                        c for c in prioritized
                        if c.get("cod_par") != pref_hit["cod_par"]
                    ][:4]
                    final_cands = [direct_cand] + alt_cands
                    selected_pref = pref_hit["cod_par"]
                else:
                    final_cands = prioritized[:5]
                    selected_pref = None

                item_entry = {
                    "row": row_num,
                    "is_chapter": False,
                    "included": True,
                    "code": "S/C",
                    "cov_par": "S/C",
                    "description": desc[:600],
                    "original_prompt_description": desc[:600],
                    "unit": unit,
                    "quantity": round(qty, 4),
                    "quantity_estimated": bool(raw_it.get("quantity_estimated", True)),
                    "calculation": str(raw_it.get("calculation") or "").strip()[:240],
                    "is_complementary": bool(raw_it.get("is_complementary", False)),
                    "reason": str(raw_it.get("reason") or "").strip()[:240],
                    "match_source": "ai_v4",
                    "consumes_llm": True,
                    "selected_cod_par": selected_pref,
                    "unit_price": 0.0,
                    "performance": 1.0,
                    "candidates": final_cands,
                }
                flat_items.append(item_entry)
                if pref_hit is None and final_cands:
                    match_probes.append(item_entry)
                row_num += 1

        if match_probes:
            try:
                refine_with_llm(match_probes)
            except Exception as exc_ref:
                logger.warning("Error en refine_with_llm para ai-scope preview: %s", exc_ref)

        matched_cod_pars: List[str] = []
        for entry in flat_items:
            if entry["is_chapter"]:
                continue
            cands = entry.get("candidates") or []
            if not cands:
                continue

            # refine_with_llm pone el elegido en selected_cod_par o rechaza con llm_rejected=True
            if entry.get("llm_rejected"):
                entry["selected_cod_par"] = None
                continue

            sel_code = entry.get("selected_cod_par")
            chosen = (
                next((c for c in cands if c.get("cod_par") == sel_code), None)
                if sel_code
                else next((c for c in cands if _are_units_compatible(entry["unit"], c.get("unit"))), None)
            )
            if (
                chosen
                and float(chosen.get("score") or 0.0) >= _DEFAULT_MATCH_THRESHOLD
                and (
                    chosen.get("match_type") == "code"
                    or _are_units_compatible(entry["unit"], chosen.get("unit"))
                )
            ):
                entry["selected_cod_par"] = chosen["cod_par"]
                matched_cod_pars.append(chosen["cod_par"])
            else:
                entry["selected_cod_par"] = None

        # Pre-cargar precios/rendimientos reales de todas las candidatas en el dropdown
        all_cand_codes = [
            c.get("cod_par")
            for entry in flat_items
            for c in (entry.get("candidates") or [])
            if c.get("cod_par")
        ]
        prices_map = _fetch_catalog_prices(db, all_cand_codes)

        rm_count = 0
        e_fallback_count = 0
        db_matched_count = 0
        llm_count = 0

        for entry in flat_items:
            if entry["is_chapter"]:
                continue
            for c in entry["candidates"]:
                p_val, r_val = prices_map.get(c["cod_par"], (0.0, 1.0))
                c["unit_price"] = round(p_val, 4)
                c["performance"] = r_val

            sel = entry.get("selected_cod_par")
            if sel:
                chosen = next((c for c in entry["candidates"] if c.get("cod_par") == sel), None)
                if chosen:
                    cov = str(chosen.get("cov_par") or chosen["cod_par"]).strip()
                    prefix = _extract_code_prefix(cov)
                    p_val, r_val = prices_map.get(chosen["cod_par"], (0.0, 1.0))

                    entry["code"] = chosen["cod_par"]
                    entry["cov_par"] = cov
                    entry["description"] = chosen["description"]
                    entry["unit"] = chosen.get("unit") or entry["unit"]
                    entry["unit_price"] = round(p_val, 4)
                    entry["performance"] = r_val
                    entry["consumes_llm"] = False
                    db_matched_count += 1

                    if prefix in {"R", "M"}:
                        entry["match_source"] = "db_rm" if effective_wt == "rehab" else "db_rm_fallback"
                        rm_count += 1
                    else:
                        entry["match_source"] = "db_e_fallback" if effective_wt == "rehab" else "db_e"
                        e_fallback_count += 1
                    continue

            entry["match_source"] = "ai_v4"
            entry["consumes_llm"] = True
            llm_count += 1

        quota = get_user_ai_quota_info(current_user)
        chapters_count = sum(1 for x in flat_items if x["is_chapter"])
        total_items_count = sum(1 for x in flat_items if not x["is_chapter"])
        matching_ms = round((time.perf_counter() - t_match_start) * 1000.0, 1)
        total_ms = round((time.perf_counter() - t_total_start) * 1000.0, 1)

        decompose_dbg = decomposed.get("debug_decompose_trace") or {}
        matching_trace = [
            {
                "row": it["row"],
                "prompt_description": it.get("original_prompt_description") or it.get("description"),
                "matched_description": it.get("description"),
                "unit": it.get("unit"),
                "quantity": it.get("quantity"),
                "quantity_estimated": it.get("quantity_estimated"),
                "calculation": it.get("calculation"),
                "selected_cod_par": it.get("selected_cod_par"),
                "cov_par": it.get("cov_par"),
                "match_source": it.get("match_source"),
                "consumes_llm": it.get("consumes_llm"),
                "top_candidates": [
                    {
                        "cod_par": c.get("cod_par"),
                        "cov_par": c.get("cov_par"),
                        "description": c.get("description"),
                        "score": c.get("score"),
                        "match_type": c.get("match_type"),
                    }
                    for c in (it.get("candidates") or [])[:3]
                ],
            }
            for it in flat_items
            if not it.get("is_chapter")
        ]
        debug_scope_trace = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "user_email": getattr(current_user, "email", None),
            "database_id": database_id or "master",
            "resolved_schema": resolved_schema,
            "input": {
                "prompt": prompt,
                "work_type": work_type,
                "access_method": access_method,
                "include_complementary": include_complementary,
                "clarifications": clarifications or {},
                "images_count": decompose_dbg.get("images_count", 0),
                "images_bytes": decompose_dbg.get("images_bytes", []),
            },
            "llm_stage": {
                "used_vision": decompose_dbg.get("used_vision", False),
                "raw_llm_response": decompose_dbg.get("raw_llm_response"),
                "clarifying_questions_emitted": decomposed.get("clarifying_questions", []),
            },
            "takeoff_stage": {
                "user_has_any_digits": decompose_dbg.get("user_has_any_digits"),
                "effective_work_type": effective_wt,
                "effective_access_method": decomposed.get("effective_access_method"),
                "repair_element_kind": decompose_dbg.get("repair_element_kind"),
                "resolved_variables": decompose_dbg.get("resolved_variables", {}),
                "variable_traces": decompose_dbg.get("variable_traces", {}),
                "missing_variables": decompose_dbg.get("missing_variables", []),
            },
            "matching_stage": matching_trace,
            "summary": {
                "chapters_count": chapters_count,
                "total_items_count": total_items_count,
                "db_matched_count": db_matched_count,
                "rm_matched_count": rm_count,
                "e_fallback_count": e_fallback_count,
                "llm_items_count": llm_count,
            },
            "timings_ms": {
                "llm_ms": decompose_dbg.get("llm_ms", 0.0),
                "kit_expand_ms": decompose_dbg.get("kit_expand_ms", 0.0),
                "matching_ms": matching_ms,
                "total_ms": total_ms,
            },
        }
        _record_scope_debug_trace(debug_scope_trace)

        return {
            "suggested_budget_name": decomposed["suggested_budget_name"],
            "detected_work_type": decomposed["detected_work_type"],
            "effective_work_type": effective_wt,
            "effective_access_method": decomposed["effective_access_method"],
            "visual_diagnosis": decomposed["visual_diagnosis"],
            "takeoff_variables": decomposed.get("takeoff_variables", {}),
            "clarifying_questions": decomposed["clarifying_questions"],
            "database_id": database_id or "master",
            "chapters_count": chapters_count,
            "total_items_count": total_items_count,
            "db_matched_count": db_matched_count,
            "rm_matched_count": rm_count,
            "e_fallback_count": e_fallback_count,
            "llm_items_count": llm_count,
            "quota": quota,
            "items": flat_items,
            "debug_scope_trace": debug_scope_trace,
        }
    finally:
        try:
            db.execute(text("SET search_path TO public"))
        except Exception:
            db.rollback()


def _generate_v4_for_item_worker(
    description: str,
    unit: str,
    quantity: float,
    work_type: str,
    database_id: str,
) -> Dict[str, Any]:
    """Ejecuta Motor V4 en una sesión independiente por hilo."""
    worker_db = SessionLocal()
    try:
        resolve_catalog_schema(worker_db, database_id)
        prefix = "R" if work_type == "rehab" else "E"
        ctx = (
            "Obra de rehabilitación, remodelación o mantenimiento en edificación existente."
            if work_type == "rehab"
            else "Obra nueva de edificación."
        )
        return generate_apu_v4(
            user_description=description,
            db=worker_db,
            requested_unit=unit,
            covenin_prefix=prefix,
            context=ctx,
            use_embeddings=False,
            quantity=quantity,
            allow_llm_revision=False,
        )
    finally:
        try:
            worker_db.execute(text("SET search_path TO public"))
        except Exception:
            worker_db.rollback()
        worker_db.close()


def _copy_cost_item_apu(db: Session, db_item: BudgetItem, cost_item: CostItem) -> None:
    """Copia componentes APU de CostItem al BudgetItem recién creado."""
    is_labor_only, _ = is_labor_only_activity(db_item.description)
    if not is_labor_only:
        for mat in cost_item.apu_materials:
            db.add(DBMaterial(
                budget_item_id=db_item.id,
                codigo=mat.CodIns,
                descripcion=mat.material.Descri if mat.material else "",
                unidad=mat.material.UniMat if mat.material else "",
                precio_unitario=(mat.material.CosMat if (mat.material and mat.material.CosMat is not None) else 0.0),
                cantidad=mat.CanIns or 0.0,
                desperdicio=mat.Desper or 0.0,
            ))

    for eq in cost_item.apu_equipments:
        precio_diario = eq.equipment.CosDia if (eq.equipment and eq.equipment.CosDia is not None) else 0.0
        depreciacion = eq.Deprec if (eq.Deprec is not None and eq.Deprec > 0) else 1.0
        precio_adquisicion = precio_diario / depreciacion if depreciacion > 0 else precio_diario
        db.add(DBEquipment(
            budget_item_id=db_item.id,
            codigo=eq.CodIns,
            descripcion=eq.equipment.Descri if eq.equipment else "",
            unidad="Día",
            precio_unitario=precio_adquisicion,
            cantidad=eq.CanIns or 0.0,
            depreciacion=eq.Deprec or 1.0,
        ))

    clean_labor_pairs = sanitize_apu_labor_pairs(
        [(lab, lab.labor) for lab in cost_item.apu_labors]
    )
    for lab, labor_catalog in clean_labor_pairs:
        db.add(DBLabor(
            budget_item_id=db_item.id,
            codigo=lab.CodIns,
            descripcion=labor_catalog.Descri if labor_catalog else "",
            jornal=(labor_catalog.Jornal if (labor_catalog and labor_catalog.Jornal is not None) else 0.0),
            bono=(labor_catalog.Bono if (labor_catalog and labor_catalog.Bono is not None) else 0.0),
            cantidad=lab.CanIns or 0.0,
        ))

    if cost_item.RenPar and cost_item.RenPar > 0:
        db_item.performance = float(cost_item.RenPar)


def commit_ai_scope_budget(
    db: Session,
    current_user: Any,
    items: List[Dict[str, Any]],
    budget_name: str,
    project_name: Optional[str] = None,
    client_name: Optional[str] = None,
    company_name: Optional[str] = None,
    company_rif: Optional[str] = None,
    currency: str = "USD",
    exchange_rate: float = 1.0,
    fcas_percent: float = 417.0,
    labor_bonus: float = 0.0,
    admin_percent: float = 15.0,
    profit_percent: float = 10.0,
    iva_percent: float = 16.0,
    work_type: str = "rehab",
    database_id: str = "master",
    mode: str = "create",
    budget_id: Optional[str] = None,
    prompt: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Crea el presupuesto (o agrega partidas a uno existente) desde la previsualización aprobada.
    Solo ejecuta Motor V4 y descuenta cuota por las partidas sin match en catálogo.
    """
    active_items = [it for it in items if it.get("included", True) and str(it.get("description") or "").strip()]
    if not any(not it.get("is_chapter") for it in active_items):
        raise ValueError("Debes seleccionar al menos una partida para crear el presupuesto.")

    # Determinar exactamente cuántas partidas requieren Motor V4 (LLM)
    llm_indices = [
        idx
        for idx, it in enumerate(active_items)
        if not it.get("is_chapter") and not (it.get("selected_cod_par") or "").strip()
    ]
    llm_needed = len(llm_indices)

    if llm_needed > 0:
        check_ai_access(current_user)
        quota = get_user_ai_quota_info(current_user)
        if not quota["is_unlimited"] and quota["remaining"] is not None and llm_needed > quota["remaining"]:
            raise HTTPException(
                status_code=403,
                detail=(
                    f"Esta selección requiere generar {llm_needed} APUs con IA (Motor V4), "
                    f"pero tu plan dispone de {quota['remaining']} restantes. "
                    "Desmarca algunas partidas sin match o selecciona partidas del catálogo."
                ),
            )

    # Generar APUs V4 en paralelo fuera de la sesión principal
    v4_results: Dict[int, Dict[str, Any]] = {}
    if llm_indices:
        workers = max(1, min(4, len(llm_indices)))
        with ThreadPoolExecutor(max_workers=workers) as executor:
            future_map = {
                executor.submit(
                    _generate_v4_for_item_worker,
                    str(active_items[idx].get("description") or ""),
                    str(active_items[idx].get("unit") or "und"),
                    max(1.0, float(active_items[idx].get("quantity") or 1.0)),
                    work_type,
                    database_id,
                ): idx
                for idx in llm_indices
            }
            for fut in as_completed(future_map):
                idx = future_map[fut]
                try:
                    v4_results[idx] = fut.result()
                except Exception as exc:
                    logger.error(
                        "Error generando APU V4 para partida '%s': %s",
                        str(active_items[idx].get("description") or "")[:60],
                        exc,
                        exc_info=True,
                    )
                    v4_results[idx] = {"materials": [], "equipments": [], "labors": [], "partida": {}}

    user_id = str(getattr(current_user, "id", None) or getattr(current_user, "email", ""))

    try:
        resolve_catalog_schema(db, database_id)

        if mode == "append" and budget_id:
            budget = db.query(Budget).filter(Budget.id == budget_id).first()
            if not budget:
                raise HTTPException(status_code=404, detail="Presupuesto destino no encontrado.")
            existing_orders = [int(x.order or 0) for x in (budget.items or [])]
            start_order = max(existing_orders) + 1 if existing_orders else 1
        else:
            clean_curr = "VES" if str(currency or "").strip().upper() in {"VES", "BS", "BS."} else "USD"
            budget = Budget(
                user_id=user_id,
                name=(budget_name or "Presupuesto Generado con IA").strip()[:200],
                description=(prompt or "").strip()[:2000] or None,
                project_name=(project_name or budget_name or "").strip()[:200] or None,
                client_name=(client_name or "").strip()[:200] or None,
                company_name=(company_name or "").strip()[:200] or None,
                company_rif=(company_rif or "").strip()[:80] or None,
                currency=clean_curr,
                exchange_rate=float(exchange_rate or 1.0),
                fcas_percent=float(fcas_percent if fcas_percent is not None else 417.0),
                labor_bonus=float(labor_bonus or 0.0),
                admin_percent=float(admin_percent if admin_percent is not None else 15.0),
                profit_percent=float(profit_percent if profit_percent is not None else 10.0),
                iva_percent=float(iva_percent if iva_percent is not None else 16.0),
            )
            db.add(budget)
            db.flush()
            start_order = 1

        matched_count = 0
        generated_count = 0
        created_count = 0

        for idx, raw in enumerate(active_items):
            is_chap = bool(raw.get("is_chapter"))
            desc = str(raw.get("description") or "").strip().upper()
            sel_code = str(raw.get("selected_cod_par") or "").strip()

            if is_chap:
                chap_code = str(raw.get("code") or f"CAP-{start_order + idx:03d}").strip()[:80]
                db_item = BudgetItem(
                    budget_id=budget.id,
                    cod_par=chap_code,
                    cov_par=chap_code,
                    description=desc,
                    unit="",
                    quantity=0.0,
                    performance=1.0,
                    order=start_order + idx,
                    is_chapter=True,
                )
                db.add(db_item)
                created_count += 1
                continue

            cost_item: Optional[CostItem] = None
            if sel_code:
                cost_item = db.query(CostItem).filter(CostItem.CodPar == sel_code).first()

            if cost_item:
                cov = (cost_item.CovPar or cost_item.CodPar or "").strip()
                perf = float(cost_item.RenPar) if (cost_item.RenPar and float(cost_item.RenPar) > 0) else 1.0
                db_item = BudgetItem(
                    budget_id=budget.id,
                    cod_par=cost_item.CodPar[:80],
                    cov_par=cov[:80] if cov else None,
                    description=(cost_item.Descri or desc).strip(),
                    unit=(cost_item.UniPar or raw.get("unit") or "und")[:20],
                    quantity=float(raw.get("quantity")) if raw.get("quantity") is not None else 0.0,
                    performance=perf,
                    order=start_order + idx,
                    is_chapter=False,
                )
                db.add(db_item)
                db.flush()
                _copy_cost_item_apu(db, db_item, cost_item)
                matched_count += 1
                created_count += 1
                continue

            v4_res = v4_results.get(idx) or {}
            v4_partida = v4_res.get("partida") or {}
            v4_perf = float(v4_partida.get("rendimiento") or raw.get("performance") or 1.0)
            if v4_perf <= 0:
                v4_perf = 1.0

            sc_code = f"S/C-{idx + 1:02d}"
            db_item = BudgetItem(
                budget_id=budget.id,
                cod_par=sc_code,
                cov_par="S/C",
                description=desc,
                unit=str(raw.get("unit") or v4_partida.get("unidad") or "und")[:20],
                quantity=float(raw.get("quantity")) if raw.get("quantity") is not None else 0.0,
                performance=v4_perf,
                order=start_order + idx,
                is_chapter=False,
            )
            db.add(db_item)
            db.flush()

            is_labor_only, _ = is_labor_only_activity(desc)
            if not is_labor_only:
                for mat in (v4_res.get("materials") or []):
                    db.add(DBMaterial(
                        budget_item_id=db_item.id,
                        codigo=str(mat.get("codigo") or "")[:80],
                        descripcion=str(mat.get("descripcion") or ""),
                        unidad=str(mat.get("unidad") or "und")[:20],
                        precio_unitario=float(mat.get("precio_unitario") or 0.0),
                        cantidad=float(mat.get("cantidad") or 0.0),
                        desperdicio=float(mat.get("desperdicio") or 0.0),
                    ))
            for eq in (v4_res.get("equipments") or []):
                db.add(DBEquipment(
                    budget_item_id=db_item.id,
                    codigo=str(eq.get("codigo") or "")[:80],
                    descripcion=str(eq.get("descripcion") or ""),
                    unidad=str(eq.get("unidad") or "día")[:20],
                    precio_unitario=float(eq.get("precio_unitario") or 0.0),
                    cantidad=float(eq.get("cantidad") or 0.0),
                    depreciacion=float(eq.get("depreciacion") or 1.0),
                ))
            for lab in (v4_res.get("labors") or []):
                db.add(DBLabor(
                    budget_item_id=db_item.id,
                    codigo=str(lab.get("codigo") or "")[:80],
                    descripcion=str(lab.get("descripcion") or ""),
                    cantidad=float(lab.get("cantidad") or 0.0),
                    jornal=float(lab.get("jornal") or 0.0),
                    bono=float(lab.get("bono") or 0.0),
                ))

            generated_count += 1
            created_count += 1

        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        logger.error("Error confirmando presupuesto IA desde alcance: %s", exc, exc_info=True)
        raise HTTPException(status_code=500, detail=f"Error guardando presupuesto generado: {exc}") from exc
    finally:
        try:
            db.execute(text("SET search_path TO public"))
        except Exception:
            db.rollback()

    # Descontar cuota ÚNICAMENTE por las partidas generadas con Motor V4
    if generated_count > 0:
        try:
            with ArkoSessionLocal() as adb:
                db_user = adb.query(ArkoAdmin).filter(ArkoAdmin.id == current_user.id).first()
                if db_user:
                    db_user.ai_apus_generated = int(getattr(db_user, "ai_apus_generated", 0) or 0) + generated_count
                    adb.commit()
        except Exception as exc_q:
            logger.warning("No se pudo actualizar cuota ai_apus_generated (+%d): %s", generated_count, exc_q)

    return {
        "budget_id": budget.id,
        "budget_name": budget.name,
        "items_created": created_count,
        "matched_items": matched_count,
        "generated_items": generated_count,
        "quota_consumed": generated_count,
        "message": (
            f"Presupuesto creado con {matched_count} partidas de catálogo y "
            f"{generated_count} APUs generados con IA V4."
        ),
    }
