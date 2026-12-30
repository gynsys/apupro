"""
AI APU Service v4.0 - Unified Orchestration Entry Point (Catalog-Grounded).
"""

import time
from typing import Any, Dict, Optional
from sqlalchemy.orm import Session

from app.core.logging import logger
from app.services.ai_apu_service_v3.reviewer import review_and_correct_apu_closed_loop
from app.services.ai_apu_service_v3.selector_planner import fetch_enriched_candidates_for_v3
from app.services.ai_apu_service_v4.applier import apply_v4_deltas_to_base_apu
from app.services.ai_apu_service_v4.catalog_retriever import retrieve_catalog_shortlists
from app.services.ai_apu_service_v4.planner import plan_v4_selection_and_deltas


def generate_apu_v4(
    user_description: str,
    db: Session,
    requested_unit: Optional[str] = None,
    covenin_prefix: Optional[str] = None,
    context: Optional[str] = None,
    manual_base_code: Optional[str] = None,
    execution_days: Optional[float] = None,
    deep_well_depth: Optional[float] = None,
    use_embeddings: bool = False,
    quantity: Optional[float] = None,
    allow_llm_revision: bool = True,
) -> Dict[str, Any]:
    """
    Punto de entrada principal para el Motor v4.0 (Selección Base + Catálogo Cerrado).
    """
    if not user_description or not isinstance(user_description, str) or not user_description.strip():
        raise ValueError("user_description es obligatorio y debe ser una cadena no vacía")
    if db is None:
        raise ValueError("db Session es obligatoria para el Motor v4.0")

    t_start = time.time()
    logger.info("[V4 Engine] Iniciando generación v4.0 para: %.80s", user_description)

    # ETAPA 1: Recuperar candidatas de partidas reales + listas cerradas del catálogo
    enriched_candidates, all_candidates_trace, retrieval_ms = fetch_enriched_candidates_for_v3(
        db=db,
        user_description=user_description,
        covenin_prefix=covenin_prefix or "",
        manual_base_code=manual_base_code,
        top_k=6,
        use_embeddings=use_embeddings,
    )
    shortlists = retrieve_catalog_shortlists(
        db=db,
        user_description=user_description,
        context=context,
        top_k=20,
    )

    # ETAPA 2: Selección IA + Deltas sobre listas cerradas
    plan, selected_base_apu, llm_ms, prompt_sent = plan_v4_selection_and_deltas(
        user_description=user_description,
        enriched_candidates=enriched_candidates,
        shortlists=shortlists,
        requested_unit=requested_unit,
        execution_days=execution_days,
        context=context,
        quantity=quantity,
    )

    if plan.clarification_needed:
        total_ms = (time.time() - t_start) * 1000.0
        return {
            "status": "clarification_needed",
            "clarification_message": plan.clarification_reason or "Se requiere información adicional para ajustar el APU.",
            "options": plan.clarification_options or [],
            "questions": [plan.clarification_reason] if plan.clarification_reason else [],
            "generation_engine": "v4_catalog_grounded",
            "v4_delta_plan": plan.model_dump(),
            "telemetria_v4": {
                "candidate_retrieval_ms": round(retrieval_ms, 1),
                "catalog_retrieval_ms": round(shortlists.retrieval_ms, 1),
                "llm_selection_delta_ms": round(llm_ms, 1),
                "delta_apply_reconcile_ms": 0.0,
                "total_ms": round(total_ms, 1),
                "engine": "v4_catalog_grounded",
            },
        }

    # ETAPA 3: Aplicar deltas anclados al catálogo oficial
    result, apply_ms = apply_v4_deltas_to_base_apu(
        plan=plan,
        base_apu=selected_base_apu,
        shortlists=shortlists,
        user_description=user_description,
        db=db,
        requested_unit=requested_unit,
        execution_days=execution_days,
        covenin_prefix=covenin_prefix,
        deep_well_depth=deep_well_depth,
    )

    # ETAPA 4: Lazo cerrado de diagnóstico
    result, diagnostics, closed_loop_audit = review_and_correct_apu_closed_loop(
        apu=result,
        user_description=user_description,
        quantity=quantity,
        allow_llm_revision=allow_llm_revision,
    )

    total_ms = (time.time() - t_start) * 1000.0
    result["generation_engine"] = "v4_catalog_grounded"
    result["closed_loop_diagnostics"] = {
        "hh_per_unit": diagnostics.hh_per_unit,
        "implicit_execution_days": diagnostics.implicit_execution_days,
        "equipment_cost_day": diagnostics.equipment_cost_day,
        "labor_cost_day": diagnostics.labor_cost_day,
        "alerts_count": len(diagnostics.alerts),
        "alerts": diagnostics.alert_summary_lines,
        "actions_taken": closed_loop_audit,
    }
    result["telemetria_v4"] = {
        "engine": "v4_catalog_grounded",
        "candidate_retrieval_ms": round(retrieval_ms, 1),
        "catalog_retrieval_ms": round(shortlists.retrieval_ms, 1),
        "llm_selection_delta_ms": round(llm_ms, 1),
        "delta_apply_reconcile_ms": round(apply_ms, 1),
        "total_ms": round(total_ms, 1),
        "selected_codpar": plan.selected_codpar,
        "candidates_inspected": len(enriched_candidates),
        "total_deltas_applied": len(result.get("v4_applied_deltas", [])),
        "closed_loop_corrections": len(closed_loop_audit),
    }
    result["debug_meta"] = result["telemetria_v4"]
    result["catalogo_cerrado_v4"] = {
        "equipos_mostrados": shortlists.equipments,
        "materiales_mostrados": shortlists.materials,
        "mano_obra_mostrada": shortlists.labors,
    }
    result["debug_base_selection"] = {
        "modo_seleccion": "v4_catalog_grounded_selector",
        "partida_elegida_codpar": plan.selected_codpar,
        "partida_elegida_covenin": selected_base_apu.get("covenin") or plan.selected_codpar,
        "partida_elegida_descripcion": selected_base_apu.get("descripcion"),
        "motivo_eleccion_ia": plan.selection_reason,
        "operaciones_delta_planificadas": {
            "material_ops": [op.model_dump() for op in plan.material_ops],
            "equipment_ops": [op.model_dump() for op in plan.equipment_ops],
            "labor_ops": [op.model_dump() for op in plan.labor_ops],
        },
        "ajustes_ejecutados": result.get("v4_applied_deltas", []),
    }
    result["debug_rag_trace"] = all_candidates_trace
    result["debug_base_apu"] = selected_base_apu
    result["prompt_enviado_al_llm"] = prompt_sent

    logger.info(
        "[V4 Engine] APU generado en %.1fms | Base: %s | CD: $%.2f",
        total_ms,
        plan.selected_codpar,
        result.get("costo_directo", 0.0),
    )
    return result
