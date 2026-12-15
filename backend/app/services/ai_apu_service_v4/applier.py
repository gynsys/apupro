"""
Deterministic Catalog-Grounded Delta Applier for Motor v4.0.
"""

import copy
import re
import time
from typing import Any, Dict, List, Optional, Tuple
from sqlalchemy.orm import Session

from app.core.logging import logger
from app.services.ai_apu_service.domain_rules.deep_well import _enforce_deep_well_dimensions
from app.services.ai_apu_service.domain_rules.discordant_pruning import enforce_discordant_inputs_purging
from app.services.ai_apu_service.domain_rules.safety_height import _enforce_rapel_and_height_equipment
from app.services.ai_apu_service.domain_rules.sanitize_partida import (
    _sanitize_partida_description,
    infer_covenin_prefix,
)
from app.services.ai_apu_service.domain_rules.scope_exclusions import _enforce_scope_exclusions
from app.services.ai_apu_service.domain_rules.structural_requirements import (
    enforce_fine_mix_plausibility,
    enforce_frp_structural_safeguards,
    enforce_reinforcement_for_structural_elements,
)
from app.services.ai_apu_service.helpers import _safe_float
from app.services.ai_apu_service.reconciliation.equipment import (
    enforce_minor_tools_amortization,
    reconcile_equipment_with_database,
)
from app.services.ai_apu_service.reconciliation.labor import reconcile_labor_with_database
from app.services.ai_apu_service.reconciliation.materials import (
    _enforce_base_apu_material_heritage,
    reconcile_materials_with_database,
)
from app.services.ai_apu_service_v3.delta_applier import (
    _calculate_apu_subtotals,
    _find_target_index,
)
from app.services.ai_apu_service_v4.catalog_retriever import CatalogShortlists
from app.services.ai_apu_service_v4.schemas import (
    V4AdaptationPlan,
    V4EquipmentDeltaOp,
    V4LaborDeltaOp,
    V4MaterialDeltaOp,
)
from app.services.apu_labor_calibrator import calibrate_apu_crew_and_equipment

_RAPEL_RE = re.compile(
    r"\b(rapel|r[aá]pel|cuerdas?|silletas?|gu[ií]ndolas?|trabajos?\s+vertical(es)?|trabajo\s+suspendido)\b",
    re.IGNORECASE,
)
_NO_PREP_RE = re.compile(
    r"\b(solo\s+pintura|sin\s+preparaci[oó]n|sin\s+acondicionamiento|sin\s+lijado|sin\s+cepillado)\b",
    re.IGNORECASE,
)


def _lookup_catalog(code: Optional[str], by_code: Dict[str, Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not code:
        return None
    norm_code = str(code).strip().upper()
    if not norm_code or norm_code in ("UNLISTED", "NONE", "N/A"):
        return None
    return by_code.get(norm_code)


def _apply_v4_material_deltas(
    materials: List[Dict[str, Any]],
    ops: List[V4MaterialDeltaOp],
    shortlists: CatalogShortlists,
    applied_log: List[str],
    warnings: List[str],
) -> List[Dict[str, Any]]:
    result_mats = copy.deepcopy(materials)
    ia_counter = 1

    for op_item in ops:
        action = op_item.op
        idx = _find_target_index(result_mats, op_item.target_code)

        if action == "remove":
            if idx >= 0:
                removed = result_mats.pop(idx)
                applied_log.append(
                    f"[Material Eliminado] {removed.get('codigo')} - {removed.get('descripcion')} ({op_item.reason})"
                )
        elif action == "modify_qty":
            if idx >= 0 and op_item.new_quantity is not None and op_item.new_quantity > 0:
                target = result_mats[idx]
                old_qty = float(target.get("cantidad") or 0.0)
                target["cantidad"] = round(float(op_item.new_quantity), 4)
                target["nota_calculo"] = op_item.reason
                applied_log.append(
                    f"[Material Cantidad Ajustada] {target.get('codigo')} - {target.get('descripcion')}: "
                    f"{old_qty:g} -> {target['cantidad']:g} ({op_item.reason})"
                )
        elif action in ("replace", "add"):
            cat_item = _lookup_catalog(op_item.catalog_code, shortlists.mat_by_code)
            old_ref = result_mats[idx] if (action == "replace" and idx >= 0) else {}
            new_qty = (
                float(op_item.new_quantity)
                if (op_item.new_quantity is not None and op_item.new_quantity > 0)
                else float(old_ref.get("cantidad") or 1.0)
            )
            new_waste = (
                float(op_item.new_waste_pct)
                if op_item.new_waste_pct is not None
                else float(old_ref.get("desperdicio") or 0.0)
            )

            if cat_item is not None:
                new_mat: Dict[str, Any] = {
                    "codigo": cat_item["codigo"],
                    "descripcion": cat_item["descripcion"],
                    "unidad": cat_item["unidad"],
                    "cantidad": round(new_qty, 4),
                    "desperdicio": round(new_waste, 2),
                    "precio_unitario": round(float(cat_item["precio_unitario"]), 4),
                    "origen": "catalogo_v4",
                    "nota_calculo": op_item.reason,
                }
                tag = f"Catálogo {cat_item['codigo']}"
            else:
                new_desc = (op_item.new_description or "").strip().upper()
                if not new_desc:
                    continue
                est_price = (
                    float(op_item.estimated_price_usd)
                    if (op_item.estimated_price_usd is not None and op_item.estimated_price_usd > 0)
                    else float(old_ref.get("precio_unitario") or 10.0)
                )
                new_mat = {
                    "codigo": f"MAT-IA-{ia_counter:03d}",
                    "descripcion": new_desc,
                    "unidad": (op_item.new_unit or old_ref.get("unidad") or "und").strip(),
                    "cantidad": round(new_qty, 4),
                    "desperdicio": round(new_waste, 2),
                    "precio_unitario": round(est_price, 4),
                    "origen": "ia_sin_catalogo",
                    "nota_calculo": op_item.reason,
                }
                ia_counter += 1
                tag = "Sin catálogo (UNLISTED)"
                warnings.append(
                    f"[SIN_CATALOGO_V4] Material '{new_desc}' no existe en el catálogo oficial; precio referencial (${est_price:.2f}) requiere validación."
                )

            if action == "replace" and idx >= 0:
                old_desc = f"{old_ref.get('codigo')} ({old_ref.get('descripcion')})"
                result_mats[idx] = new_mat
                applied_log.append(
                    f"[Material Reemplazado | {tag}] {old_desc} -> {new_mat['descripcion']} (cant={new_qty:g})"
                )
            else:
                result_mats.append(new_mat)
                applied_log.append(
                    f"[Material Agregado | {tag}] {new_mat['descripcion']} (cant={new_qty:g})"
                )

    return result_mats


def _apply_v4_equipment_deltas(
    equipments: List[Dict[str, Any]],
    ops: List[V4EquipmentDeltaOp],
    shortlists: CatalogShortlists,
    applied_log: List[str],
    warnings: List[str],
) -> List[Dict[str, Any]]:
    result_eqs = copy.deepcopy(equipments)
    ia_counter = 1

    for op_item in ops:
        action = op_item.op
        idx = _find_target_index(result_eqs, op_item.target_code)

        if action == "remove":
            if idx >= 0:
                removed = result_eqs.pop(idx)
                applied_log.append(
                    f"[Equipo Eliminado] {removed.get('codigo')} - {removed.get('descripcion')} ({op_item.reason})"
                )
        elif action == "modify_qty":
            if idx >= 0 and op_item.new_quantity is not None and op_item.new_quantity > 0:
                target = result_eqs[idx]
                old_qty = float(target.get("cantidad") or 0.0)
                target["cantidad"] = round(float(op_item.new_quantity), 4)
                target["nota_calculo"] = op_item.reason
                applied_log.append(
                    f"[Equipo Cantidad Ajustada] {target.get('codigo')} - {target.get('descripcion')}: "
                    f"{old_qty:g} -> {target['cantidad']:g} ({op_item.reason})"
                )
        elif action in ("replace", "add"):
            cat_item = _lookup_catalog(op_item.catalog_code, shortlists.eq_by_code)
            old_ref = result_eqs[idx] if (action == "replace" and idx >= 0) else {}
            new_qty = (
                float(op_item.new_quantity)
                if (op_item.new_quantity is not None and op_item.new_quantity > 0)
                else float(old_ref.get("cantidad") or 1.0)
            )

            if cat_item is not None:
                # Evitar duplicados si el equipo de catálogo ya existe en la partida
                existing_codes = {str(e.get("codigo") or "").strip().upper() for e in result_eqs}
                if action == "add" and cat_item["codigo"].upper() in existing_codes:
                    continue
                new_eq: Dict[str, Any] = {
                    "codigo": cat_item["codigo"],
                    "descripcion": cat_item["descripcion"],
                    "unidad": "día",
                    "cantidad": round(new_qty, 4),
                    "depreciacion": round(float(cat_item["depreciacion"]), 5),
                    "precio_unitario": round(float(cat_item["precio_unitario"]), 2),
                    "origen": "catalogo_v4",
                    "nota_calculo": op_item.reason,
                }
                tag = f"Catálogo {cat_item['codigo']}"
            else:
                new_desc = (op_item.new_description or "").strip().upper()
                if not new_desc:
                    continue
                est_price = (
                    float(op_item.estimated_price_usd)
                    if (op_item.estimated_price_usd is not None and op_item.estimated_price_usd > 0)
                    else float(old_ref.get("precio_unitario") or 100.0)
                )
                if op_item.depreciation_factor is not None and op_item.depreciation_factor > 0:
                    dep_factor = float(op_item.depreciation_factor)
                else:
                    basis = getattr(op_item, "price_basis", "tarifa_diaria") or "tarifa_diaria"
                    dep_factor = 1.0 if (basis == "tarifa_diaria" or est_price <= 400.0) else 0.01

                new_eq = {
                    "codigo": f"EQ-IA-{ia_counter:03d}",
                    "descripcion": new_desc,
                    "unidad": "día",
                    "cantidad": round(new_qty, 4),
                    "depreciacion": round(dep_factor, 5),
                    "precio_unitario": round(est_price, 2),
                    "origen": "ia_sin_catalogo",
                    "nota_calculo": op_item.reason,
                }
                ia_counter += 1
                tag = "Sin catálogo (UNLISTED)"
                warnings.append(
                    f"[SIN_CATALOGO_V4] Equipo '{new_desc}' no existe en el catálogo oficial; tarifa/costo referencial (${est_price:.2f}) requiere validación."
                )

            if action == "replace" and idx >= 0:
                old_desc = f"{old_ref.get('codigo')} ({old_ref.get('descripcion')})"
                result_eqs[idx] = new_eq
                applied_log.append(
                    f"[Equipo Reemplazado | {tag}] {old_desc} -> {new_eq['descripcion']} (cant={new_qty:g})"
                )
            else:
                result_eqs.append(new_eq)
                applied_log.append(
                    f"[Equipo Agregado | {tag}] {new_eq['descripcion']} (cant={new_qty:g})"
                )

    return result_eqs


def _apply_v4_labor_deltas(
    labors: List[Dict[str, Any]],
    ops: List[V4LaborDeltaOp],
    shortlists: CatalogShortlists,
    applied_log: List[str],
    warnings: List[str],
) -> List[Dict[str, Any]]:
    result_labs = copy.deepcopy(labors)
    ia_counter = 1

    for op_item in ops:
        action = op_item.op
        idx = _find_target_index(result_labs, op_item.target_code)

        if action == "remove":
            if idx >= 0:
                removed = result_labs.pop(idx)
                applied_log.append(
                    f"[Mano de Obra Eliminada] {removed.get('codigo')} - {removed.get('descripcion')} ({op_item.reason})"
                )
        elif action == "modify_qty":
            if idx >= 0 and op_item.new_quantity is not None and op_item.new_quantity > 0:
                target = result_labs[idx]
                old_qty = float(target.get("cantidad") or 0.0)
                target["cantidad"] = round(float(op_item.new_quantity), 4)
                target["nota_calculo"] = op_item.reason
                applied_log.append(
                    f"[Mano de Obra Cantidad Ajustada] {target.get('codigo')} - {target.get('descripcion')}: "
                    f"{old_qty:g} -> {target['cantidad']:g} ({op_item.reason})"
                )
        elif action in ("replace", "add"):
            cat_item = _lookup_catalog(op_item.catalog_code, shortlists.lab_by_code)
            old_ref = result_labs[idx] if (action == "replace" and idx >= 0) else {}
            new_qty = (
                float(op_item.new_quantity)
                if (op_item.new_quantity is not None and op_item.new_quantity > 0)
                else float(old_ref.get("cantidad") or 1.0)
            )

            if cat_item is not None:
                new_lab: Dict[str, Any] = {
                    "codigo": cat_item["codigo"],
                    "descripcion": cat_item["descripcion"],
                    "cantidad": round(new_qty, 4),
                    "jornal": round(float(cat_item["jornal"]), 4),
                    "bono": round(float(cat_item["bono"]), 4),
                    "origen": "catalogo_v4",
                    "nota_calculo": op_item.reason,
                }
                tag = f"Catálogo {cat_item['codigo']}"
            else:
                new_desc = (op_item.new_description or "").strip().upper()
                if not new_desc:
                    continue
                new_lab = {
                    "codigo": f"MO-IA-{ia_counter:03d}",
                    "descripcion": new_desc,
                    "cantidad": round(new_qty, 4),
                    "jornal": float(old_ref.get("jornal") or 3.50),
                    "bono": float(old_ref.get("bono") or 3.22),
                    "origen": "ia_sin_catalogo",
                    "nota_calculo": op_item.reason,
                }
                ia_counter += 1
                tag = "Sin catálogo (UNLISTED)"
                warnings.append(
                    f"[SIN_CATALOGO_V4] Cargo '{new_desc}' no existe en el catálogo oficial; jornal referencial requiere validación."
                )

            if action == "replace" and idx >= 0:
                old_desc = f"{old_ref.get('codigo')} ({old_ref.get('descripcion')})"
                result_labs[idx] = new_lab
                applied_log.append(
                    f"[Mano de Obra Reemplazada | {tag}] {old_desc} -> {new_lab['descripcion']} (cant={new_qty:g})"
                )
            else:
                result_labs.append(new_lab)
                applied_log.append(
                    f"[Mano de Obra Agregada | {tag}] {new_lab['descripcion']} (cant={new_qty:g})"
                )

    return result_labs


def _purge_ladders_when_rapel(result: Dict[str, Any], user_description: str) -> None:
    """En trabajos a rapel, escaleras y andamios son métodos de acceso incompatibles."""
    if not _RAPEL_RE.search(user_description or ""):
        return
    eqs = result.get("equipments") or []
    filtered: List[Dict[str, Any]] = []
    for eq in eqs:
        desc = str(eq.get("descripcion") or "").upper()
        if any(k in desc for k in ("ESCALERA", "ANDAMIO")):
            result.setdefault("notas_adaptacion", []).append(
                f"MÉTODO ÚNICO DE ACCESO: Se retiró '{eq.get('descripcion')}' por ser incompatible con trabajo suspendido a rapel."
            )
            continue
        filtered.append(eq)
    result["equipments"] = filtered


def apply_v4_deltas_to_base_apu(
    plan: V4AdaptationPlan,
    base_apu: Dict[str, Any],
    shortlists: CatalogShortlists,
    user_description: str,
    db: Session,
    requested_unit: Optional[str] = None,
    execution_days: Optional[float] = None,
    covenin_prefix: Optional[str] = None,
    deep_well_depth: Optional[float] = None,
) -> Tuple[Dict[str, Any], float]:
    """Clona la partida base y ejecuta deltas v4 anclados al catálogo oficial."""
    if db is None:
        raise ValueError("db Session es obligatoria")

    t0 = time.time()
    applied_log: List[str] = []
    v4_warnings: List[str] = []

    raw_desc = (plan.adapted_description or base_apu.get("descripcion") or user_description).strip()
    clean_desc = raw_desc.upper()

    final_unit = (requested_unit or plan.target_unit or base_apu.get("unidad") or "und").strip()
    if final_unit.lower() in ("sg", "s.g.", "suma global", "global"):
        final_unit = "Gl"

    base_perf = _safe_float(base_apu.get("rendimiento"), 1.0)
    if base_perf <= 0:
        base_perf = 1.0

    if final_unit == "Gl" and execution_days and execution_days > 0:
        final_perf = round(1.0 / float(execution_days), 4)
    elif plan.keep_base_performance:
        final_perf = base_perf
    else:
        cand_perf = _safe_float(plan.new_performance, base_perf)
        final_perf = cand_perf if cand_perf > 0 else base_perf

    covenin_code = base_apu.get("covenin") or "S/C"
    if covenin_prefix:
        inferred = covenin_prefix
    else:
        inferred = infer_covenin_prefix(clean_desc, covenin_code)

    orig_mats: List[Dict[str, Any]] = []
    for m in base_apu.get("materiales") or base_apu.get("materials") or []:
        if isinstance(m, dict):
            m_copy = copy.deepcopy(m)
            m_copy["origen"] = "historico"
            orig_mats.append(m_copy)

    orig_eqs: List[Dict[str, Any]] = []
    for e in base_apu.get("equipos") or base_apu.get("equipments") or []:
        if isinstance(e, dict):
            e_copy = copy.deepcopy(e)
            e_copy["origen"] = "historico"
            e_copy.setdefault("unidad", "día")
            orig_eqs.append(e_copy)

    orig_labs: List[Dict[str, Any]] = []
    for l in base_apu.get("mano_obra") or base_apu.get("labors") or []:
        if isinstance(l, dict):
            l_copy = copy.deepcopy(l)
            l_copy["origen"] = "historico"
            l_copy.setdefault("unidad", "día")
            orig_labs.append(l_copy)

    materials = _apply_v4_material_deltas(
        orig_mats, plan.material_ops, shortlists, applied_log, v4_warnings
    )
    equipments = _apply_v4_equipment_deltas(
        orig_eqs, plan.equipment_ops, shortlists, applied_log, v4_warnings
    )
    labors = _apply_v4_labor_deltas(
        orig_labs, plan.labor_ops, shortlists, applied_log, v4_warnings
    )

    result: Dict[str, Any] = {
        "status": "completed",
        "generation_engine": "v4_catalog_grounded",
        "partida": {
            "codigo": f"{inferred}SC001" if inferred and not str(inferred).endswith("SC001") else (inferred or "E000SC001"),
            "cod_par": f"{inferred}SC001" if inferred and not str(inferred).endswith("SC001") else (inferred or "E000SC001"),
            "cov_par": f"{inferred}SC001" if inferred and not str(inferred).endswith("SC001") else (inferred or "E000SC001"),
            "description": clean_desc,
            "unit": final_unit,
            "performance": round(final_perf, 4),
            "rendimiento": round(final_perf, 4),
            "cantidad": 1.0,
            "base_codpar": base_apu.get("codpar"),
            "base_covenin": base_apu.get("covenin"),
            "base_description": base_apu.get("descripcion"),
        },
        "materials": materials,
        "equipments": equipments,
        "labors": labors,
        "advertencias": list(v4_warnings),
        "notas_adaptacion": [
            f"Motor v4.0 (Catálogo Cerrado): Base {base_apu.get('codpar')} ({base_apu.get('descripcion')})",
            f"Criterio de Selección: {plan.selection_reason}",
            *applied_log,
            *(plan.technical_assumptions or []),
        ],
        "v4_delta_plan": plan.model_dump(),
        "v4_applied_deltas": applied_log,
    }

    _sanitize_partida_description(result, user_description)
    _enforce_scope_exclusions(result, user_description)
    enforce_discordant_inputs_purging(result, user_description, base_apu)
    enforce_reinforcement_for_structural_elements(result, user_description)
    enforce_fine_mix_plausibility(result, user_description)
    enforce_frp_structural_safeguards(result, user_description)
    _enforce_rapel_and_height_equipment(result, user_description)
    _purge_ladders_when_rapel(result, user_description)
    if deep_well_depth is not None:
        _enforce_deep_well_dimensions(result, user_description, deep_well_depth)

    _enforce_base_apu_material_heritage(result, base_apu, [])
    reconcile_materials_with_database(result, db)
    reconcile_equipment_with_database(result, db)
    reconcile_labor_with_database(result, db)
    enforce_minor_tools_amortization(result)

    if base_apu:
        calibrate_apu_crew_and_equipment(result, base_apu)

    # Si el usuario pidió explícitamente solo pintura / sin preparación, retirar amoladora de preparación
    if _NO_PREP_RE.search(user_description or ""):
        result["equipments"] = [
            eq for eq in (result.get("equipments") or [])
            if "AMOLADORA" not in str(eq.get("descripcion") or "").upper()
            and str(eq.get("codigo") or "").upper() != "EQU-IA-AMOLADORA"
        ]

    enforce_discordant_inputs_purging(result, user_description, base_apu)
    _purge_ladders_when_rapel(result, user_description)
    _calculate_apu_subtotals(result)

    apply_ms = (time.time() - t0) * 1000.0
    logger.info("[V4 Applier] Deltas aplicados en %.1fms | CD=$%.2f", apply_ms, result.get("costo_directo", 0.0))
    return result, apply_ms
