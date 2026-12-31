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

from concurrent.futures import ThreadPoolExecutor, as_completed
import re
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException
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
from app.services.llm_router import call_llm_json

_SAFE_SCHEMA_RE = re.compile(r"^[a-zA-Z0-9_]+$")
_DEFAULT_MATCH_THRESHOLD = 0.55
_COUNTABLE_UNITS = {"und", "pza", "jgo", "sg"}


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


def decompose_scope_with_llm(
    prompt: str,
    work_type: str = "auto",
    include_complementary: bool = True,
    db: Optional[Session] = None,
) -> Dict[str, Any]:
    """Descompone una descripción de obra usando kits constructivos COVENIN + partidas libres."""
    clean_prompt = (prompt or "").strip()
    if len(clean_prompt) < 10:
        raise ValueError("Describe con un poco más de detalle la obra o actividades a presupuestar.")

    norm_wt = (work_type or "auto").strip().lower()
    if norm_wt not in {"auto", "rehab", "new"}:
        norm_wt = "auto"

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

    system_prompt = (
        "Eres un Ingeniero Civil de Costos venezolano experto en normas COVENIN-MINDUR 2000-2:1999. "
        "Identifica qué Elementos Constructivos del catálogo de Kits aplican y extrae todas sus dimensiones/parámetros con precisión matemática. "
        "Solo agrega en `chapters` las actividades libres que NO estén cubiertas por un kit. "
        "NUNCA inventes códigos COVENIN ni precios. Responde SIEMPRE en JSON válido."
    )

    kit_guide = build_kit_prompt_guide(db=db) if db is not None else KIT_CATALOG_PROMPT_GUIDE

    llm_prompt = f"""DESCRIPCIÓN DE LA OBRA SOLICITADA POR EL USUARIO:
"{clean_prompt}"

CATÁLOGO OFICIAL DE KITS CONSTRUCTIVOS DISPONIBLES (ÚSALOS SIEMPRE QUE APLIQUEN):
{kit_guide}

REGLAS TÉCNICAS:
1. {wt_hint}
2. {complementary_rule}
3. USO OBLIGATORIO DE KITS:
   - Si el usuario describe un elemento constructivo del catálogo (ej. losa maciza, losa nervada, zapata/fundación, vigas/columnas, escalera, pared de bloques, tabique drywall, piso, pintura, impermeabilización, techo metálico, reja/portón, baño, circuito eléctrico, demolición/bote, pisos modernos, tubería PPR/polipropileno/termofusión, muro de gaviones/gravedad, repavimentación asfáltica, alcantarilla con cabezales, aceras/brocales o reparación estructural):
     * Ponlo en `"kits"` con su `"kit_id"` exacto.
     * **PROHIBIDO INVENTAR CANTIDADES O MEDIDAS:** Si el usuario dio dimensiones/cantidades explícitas, extráelas en `params` (`area_m2`, `length_m`, `width_m`, `height_m`, `thickness_m`, `thickness_cm`, `diameter_m`, `diameter_mm`, `openings_area_m2`, etc.). Si el usuario **NO** dio dimensiones ni cantidades, deja `params: {{}}` (o solo los flags/tipos como `"element_kind": "ambos"`, `"material"`, sin inventar números).
     * IMPORTANTE: Si un muro/pared/tabique tiene puerta o ventana con medidas (ej. puerta 2.10×0.80 m), calcula `openings_area_m2` (ej. `1.68`) y pon `door_count: 1` si corresponde; si da largo y ancho, pásalos en `length_m` y `width_m`/`height_m`.
     * REGLA ANTI-SOLAPAMIENTO DE KITS:
       - Kits que YA incluyen su propia demolición/repicado y bote (`reparacion_estructural`, `piso_clasico`, `pisos_modernos`, `impermeabilizacion`, `bano_completo`, `cocina_granito`) NO deben duplicarse agregando también `demolicion_excavacion_bote`, salvo que exista otra demolición o excavación independiente.
       - En reparaciones/saneamientos de elementos existentes (ej. reparación estructural de vigas/columnas), usa `reparacion_estructural` y NO agregues `vigas_columnas` salvo construcción/vaciado completo de vigas o columnas nuevas.
       - Cuando `vigas_columnas` aplique a vigas Y columnas nuevas a la vez, usa `"element_kind": "ambos"` (o dos entradas separadas si sus dimensiones difieren).
       - En `demolicion_excavacion_bote`, usa `"action": "estructural"` para concreto armado estructural (`m3`), `"demolicion"` para pisos/sobrepisos (`m2`) y `"excavacion"` para excavación en tierra (`m3`).
     * NO repitas dentro de `"chapters"` las partidas que ya expandirá automáticamente ese kit (encofrado, acero, concreto, friso, cabezales, riego, pasivador, etc.).
4. PARTIDAS LIBRES EN `"chapters"` (SOLO LO QUE NO SEA KIT):
   - Únicamente si hay actividades que no encajen en ningún `kit_id`, agrúpalas por Capítulo COVENIN (E1..E9), redactadas en MAYÚSCULAS estilo COVENIN con unidad estándar (`m2, m, m3, pza, und, kgf, pto, sg, vje`).
   - Si el usuario NO dio medidas ni cantidades para una partida libre, pon `"quantity": 0.0` y `"quantity_estimated": true` (NUNCA inventes áreas ni cantidades). Si sí dio dimensiones, calcula el metrado y documéntalo en `calculation`.

Devuelve ÚNICAMENTE un objeto JSON con este esquema exacto:
{{
  "suggested_budget_name": "Nombre breve del proyecto en Title Case",
  "detected_work_type": "rehab",
  "kits": [
    {{
      "kit_id": "losa_maciza",
      "params": {{
        "area_m2": 50.0,
        "thickness_m": 0.15
      }}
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
          "quantity": 1.0,
          "quantity_estimated": true,
          "calculation": "Fórmula o base del cómputo",
          "is_complementary": false,
          "reason": "Breve justificación técnica (1 línea)"
        }}
      ]
    }}
  ]
}}
"""

    raw = call_llm_json(prompt=llm_prompt, use_case="all", system_prompt=system_prompt)
    if not isinstance(raw, dict) or (
        not isinstance(raw.get("chapters"), list) and not isinstance(raw.get("kits"), list)
    ):
        raise ValueError("La IA no devolvió una estructura válida de kits, capítulos y partidas.")

    detected = str(raw.get("detected_work_type") or "rehab").strip().lower()
    if detected not in {"rehab", "new"}:
        detected = "rehab"

    effective_wt = detected if norm_wt == "auto" else norm_wt
    raw_kits = raw.get("kits") if isinstance(raw.get("kits"), list) else []
    raw_chapters = raw.get("chapters") if isinstance(raw.get("chapters"), list) else []
    kit_chapters = expand_detected_kits(
        raw_kits,
        work_type=effective_wt,
        include_complementary=include_complementary,
        db=db,
        require_explicit_dimensions=True,
    )
    merged_chapters = _merge_kit_and_free_chapters(kit_chapters, raw_chapters)
    if not merged_chapters:
        raise ValueError("No se pudieron identificar partidas válidas en la descripción suministrada.")

    return {
        "suggested_budget_name": str(raw.get("suggested_budget_name") or "Presupuesto Generado con IA").strip()[:160],
        "detected_work_type": detected,
        "effective_work_type": effective_wt,
        "chapters": merged_chapters,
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
) -> Dict[str, Any]:
    """
    Ejecuta Paso 1 (despiece) + cruce contra catálogo con jerarquía R/M -> E.
    No crea presupuesto ni descuenta cuota de APUs.
    """
    decomposed = decompose_scope_with_llm(
        prompt=prompt,
        work_type=work_type,
        include_complementary=include_complementary,
        db=db,
    )
    effective_wt = decomposed["effective_work_type"]

    flat_items: List[Dict[str, Any]] = []
    match_probes: List[Dict[str, Any]] = []
    row_num = 1

    try:
        resolve_catalog_schema(db, database_id)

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
                    (pref_catalog_map[c] for c in pref_codes if c in pref_catalog_map),
                    None,
                )

                candidates = find_candidates(db, description=desc, unit=unit, limit=10)
                prioritized = _apply_erm_priority(candidates, effective_wt)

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

        return {
            "suggested_budget_name": decomposed["suggested_budget_name"],
            "detected_work_type": decomposed["detected_work_type"],
            "effective_work_type": effective_wt,
            "database_id": database_id or "master",
            "chapters_count": chapters_count,
            "total_items_count": total_items_count,
            "db_matched_count": db_matched_count,
            "rm_matched_count": rm_count,
            "e_fallback_count": e_fallback_count,
            "llm_items_count": llm_count,
            "quota": quota,
            "items": flat_items,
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
