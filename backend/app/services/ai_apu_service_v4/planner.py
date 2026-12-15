"""
Planner for Motor v4.0 (Catalog-Grounded Selection + Closed-List Deltas).
"""

import json
import time
from typing import Any, Dict, List, Optional, Tuple

from app.core.logging import logger
from app.services.ai_apu_service_v3.selector_planner import _format_candidate_recipe_summary
from app.services.ai_apu_service_v4.catalog_retriever import CatalogShortlists
from app.services.ai_apu_service_v4.schemas import V4AdaptationPlan
from app.services.llm_router import call_llm_json

_V4_SYSTEM_PROMPT = """Eres un Ingeniero Civil y de Costos Senior venezolano experto en la Norma COVENIN 2000:1992.
Tu trabajo es seleccionar la mejor partida base real de la lista de candidatas y emitir ÚNICAMENTE las operaciones Delta necesarias para adaptarla exactamente a la solicitud del usuario.

PRINCIPIOS GENERALES DE INGENIERÍA (OBLIGATORIOS):
1. ANCLAJE A CATÁLOGO CERRADO (REGLA MÁS IMPORTANTE):
   - Recibirás tres listas cerradas del catálogo oficial de la empresa: EQUIPOS, MATERIALES y MANO DE OBRA.
   - Para CADA operación `add` o `replace`, DEBES escoger un `catalog_code` exacto de la lista cerrada correspondiente.
   - NUNCA inventes nombres ni precios de catálogo si existe un código equivalente en la lista cerrada.
   - Usa `"catalog_code": "UNLISTED"` ÚNICAMENTE cuando el insumo indispensable NO exista en absoluto en la lista cerrada.

2. COHERENCIA DE MÉTODO ÚNICO (SIN MEZCLAR MÉTODOS INCOMPATIBLES):
   - Si la solicitud especifica un método de ejecución o acceso (ej. rapel, trabajo vertical, manual, con maquinaria, andamios), verifica los equipos heredados de la partida base.
   - ELIMINA con `op: "remove"` cualquier equipo o insumo de la base que pertenezca a un método distinto o incompatible (por ejemplo, escaleras o andamios si el método pedido es rapel; herramientas manuales si es demolición mecánica), y agrega los del método solicitado usando su `catalog_code` del catálogo.

3. RESPETO ESTRICTO AL ALCANCE Y EXCLUSIONES:
   - Si el usuario pide explícitamente una actividad acotada (ej. "solo pintura", "sin preparación de superficie", "sin acondicionamiento", "sin suministro", "sin bote"), NO agregues fases ni insumos excluidos en `adapted_description` ni en los deltas, y elimina de la base los que correspondan a la fase excluida.
   - Profesionaliza `adapted_description` en MAYÚSCULAS estilo COVENIN, sin inventar alcances no pedidos.

4. CUADRILLA ENTERA Y CAUSAL:
   - Toda cantidad (`new_quantity`) en `labor_ops` DEBE ser un número entero positivo (`1, 2, 3...`).
   - Elimina de la base (`op: "remove"`) cualquier oficio ajeno a la actividad solicitada.

5. MODALIDAD DESDE CERO (`selected_codpar: "NONE"`):
   - Solo si NINGUNA candidata pertenece a la familia constructiva solicitada, usa `"selected_codpar": "NONE"`, `"keep_base_performance": false`, asigna `"new_performance"` realista en HH y construye la receta usando `op: "add"` con `catalog_code` del catálogo cerrado.

6. CAMBIO DE CONDICIÓN OPERATIVA O MÉTODO (RENDIMIENTO REAL):
   - Aunque la unidad sea la misma que la partida base, si la solicitud introduce un método de acceso, entorno o ejecución más lento o restringido que el de la base (ej. trabajo suspendido/en altura/fachadas altas, espacios confinados, acceso restringido, ejecución manual frente a base mecánica), PROHIBIDO usar `"keep_base_performance": true`. Debes poner `"keep_base_performance": false` y fijar `"new_performance"` acorde a la productividad real diaria de la cuadrilla bajo esa condición.

Responde SIEMPRE en JSON válido cumpliendo el esquema solicitado."""


def _format_shortlists_block(shortlists: CatalogShortlists) -> str:
    lines: List[str] = ["--- CATÁLOGO CERRADO OFICIAL (USA ESTOS `catalog_code` EN `add`/`replace`) ---"]

    lines.append("EQUIPOS DISPONIBLES EN CATÁLOGO:")
    if shortlists.equipments:
        for eq in shortlists.equipments:
            lines.append(
                f"  - {eq['codigo']} | {eq['descripcion']} | PU=${eq['precio_unitario']:g} | dep={eq['depreciacion']:g}"
            )
    else:
        lines.append("  (Sin coincidencias léxicas directas; usa 'UNLISTED' solo si es imprescindible)")

    lines.append("\nMATERIALES DISPONIBLES EN CATÁLOGO:")
    if shortlists.materials:
        for mat in shortlists.materials:
            lines.append(
                f"  - {mat['codigo']} | {mat['descripcion']} ({mat['unidad']}) | PU=${mat['precio_unitario']:g}"
            )
    else:
        lines.append("  (Sin coincidencias léxicas directas)")

    lines.append("\nMANO DE OBRA DISPONIBLE EN CATÁLOGO:")
    if shortlists.labors:
        for lab in shortlists.labors:
            lines.append(
                f"  - {lab['codigo']} | {lab['descripcion']} | jornal=${lab['jornal']:g}"
            )
    else:
        lines.append("  (Sin coincidencias léxicas directas)")

    return "\n".join(lines)


def _build_v4_prompt(
    user_description: str,
    enriched_candidates: List[Dict[str, Any]],
    shortlists: CatalogShortlists,
    requested_unit: Optional[str] = None,
    execution_days: Optional[float] = None,
    context: Optional[str] = None,
    quantity: Optional[float] = None,
) -> str:
    candidates_block = (
        "\n\n".join(
            _format_candidate_recipe_summary(i + 1, c["score"], c["apu"])
            for i, c in enumerate(enriched_candidates)
        )
        if enriched_candidates
        else "(No se encontraron candidatas en la base de datos)"
    )
    catalog_block = _format_shortlists_block(shortlists)
    unit_line = f"UNIDAD SOLICITADA POR EL USUARIO: {requested_unit}" if requested_unit else "UNIDAD SOLICITADA: (Inferir de la solicitud o base)"
    days_line = f"DURACIÓN ESTIMADA DE OBRA: {execution_days} días" if execution_days else ""
    qty_line = f"CANTIDAD DE OBRA A EJECUTAR: {quantity}" if quantity else ""
    ctx_line = f"CONTEXTO ADICIONAL: {context}" if context else ""

    return (
        f"SOLICITUD DEL USUARIO:\n\"{user_description}\"\n"
        f"{unit_line}\n"
        f"{days_line}\n"
        f"{qty_line}\n"
        f"{ctx_line}\n\n"
        f"PARTIDAS CANDIDATAS REALES EN BASE DE DATOS:\n"
        f"{candidates_block}\n\n"
        f"{catalog_block}\n\n"
        "INSTRUCCIONES DE SALIDA JSON:\n"
        "- En `add` o `replace`, incluye SIEMPRE `\"catalog_code\"` con el código exacto del catálogo cerrado mostrado arriba (o `\"UNLISTED\"` si no está en la lista).\n"
        "- No reescribas insumos de la base que ya son correctos; emite solo los deltas necesarios.\n"
        "- Devuelve ÚNICAMENTE un objeto JSON válido con esta estructura:\n"
        "{\n"
        '  "selected_codpar": "CODIGO_CANDIDATA_O_NONE",\n'
        '  "selection_reason": "Motivo técnico de la elección",\n'
        '  "adapted_description": "DESCRIPCIÓN COVENIN EN MAYÚSCULAS FIEL AL ALCANCE PEDIDO",\n'
        '  "target_unit": "m2",\n'
        '  "keep_base_performance": true,\n'
        '  "new_performance": null,\n'
        '  "performance_reason": null,\n'
        '  "material_ops": [\n'
        '    {"op": "add|replace|remove|modify_qty", "target_code": "cod_base_o_null", "catalog_code": "COD_CATALOGO_O_UNLISTED", "new_description": "...", "new_unit": "...", "new_quantity": 1.0, "new_waste_pct": 5.0, "estimated_price_usd": 10.0, "reason": "..."}\n'
        "  ],\n"
        '  "equipment_ops": [\n'
        '    {"op": "add|replace|remove|modify_qty", "target_code": "cod_base_o_null", "catalog_code": "COD_CATALOGO_O_UNLISTED", "new_description": "...", "new_quantity": 1.0, "estimated_price_usd": 10.0, "depreciation_factor": 1.0, "price_basis": "tarifa_diaria", "reason": "..."}\n'
        "  ],\n"
        '  "labor_ops": [\n'
        '    {"op": "add|replace|remove|modify_qty", "target_code": "cod_base_o_null", "catalog_code": "COD_CATALOGO_O_UNLISTED", "new_description": "...", "new_quantity": 1, "reason": "..."}\n'
        "  ],\n"
        '  "technical_assumptions": ["..."],\n'
        '  "clarification_needed": false,\n'
        '  "clarification_reason": null,\n'
        '  "clarification_options": []\n'
        "}"
    )


def plan_v4_selection_and_deltas(
    user_description: str,
    enriched_candidates: List[Dict[str, Any]],
    shortlists: CatalogShortlists,
    requested_unit: Optional[str] = None,
    execution_days: Optional[float] = None,
    context: Optional[str] = None,
    quantity: Optional[float] = None,
) -> Tuple[V4AdaptationPlan, Dict[str, Any], float, str]:
    """Ejecuta la llamada LLM v4.0 con listas cerradas del catálogo."""
    if not user_description or not isinstance(user_description, str):
        raise ValueError("user_description es obligatorio")

    t0 = time.time()
    prompt = _build_v4_prompt(
        user_description=user_description,
        enriched_candidates=enriched_candidates,
        shortlists=shortlists,
        requested_unit=requested_unit,
        execution_days=execution_days,
        context=context,
        quantity=quantity,
    )

    raw_response = call_llm_json(
        prompt=prompt,
        use_case="cost360",
        system_prompt=_V4_SYSTEM_PROMPT,
    )
    llm_ms = (time.time() - t0) * 1000.0

    if not isinstance(raw_response, dict):
        raise ValueError("El LLM no devolvió un objeto JSON válido en Motor v4.0")

    valid_ops = {"remove", "replace", "modify_qty", "add"}
    for op_list_key in ("material_ops", "equipment_ops", "labor_ops"):
        raw_ops = raw_response.get(op_list_key)
        if not isinstance(raw_ops, list):
            raw_response[op_list_key] = []
            continue
        cleaned_ops = []
        for item in raw_ops:
            if not isinstance(item, dict):
                continue
            op_val = str(item.get("op") or "").strip().lower()
            if op_val not in valid_ops:
                continue
            item["op"] = op_val
            if not item.get("reason"):
                item["reason"] = "Ajuste técnico según requerimiento del usuario"
            cleaned_ops.append(item)
        raw_response[op_list_key] = cleaned_ops

    plan = V4AdaptationPlan.model_validate(raw_response)

    selected_codpar = (plan.selected_codpar or "").strip()
    selected_apu: Optional[Dict[str, Any]] = None
    if selected_codpar.upper() == "NONE":
        selected_apu = {
            "codpar": "SC",
            "covenin": "S/C",
            "descripcion": plan.adapted_description or user_description.upper(),
            "unidad": plan.target_unit or requested_unit or "und",
            "rendimiento": float(plan.new_performance or 1.0),
            "materials": [],
            "equipments": [],
            "labors": [],
        }
    else:
        for cand in enriched_candidates:
            if str(cand["codpar"]).strip().upper() == selected_codpar.upper():
                selected_apu = cand["apu"]
                break
        if selected_apu is None and enriched_candidates:
            selected_apu = enriched_candidates[0]["apu"]
            plan.selected_codpar = enriched_candidates[0]["codpar"]
        elif selected_apu is None:
            selected_apu = {
                "codpar": "SC",
                "covenin": "S/C",
                "descripcion": plan.adapted_description or user_description.upper(),
                "unidad": plan.target_unit or requested_unit or "und",
                "rendimiento": float(plan.new_performance or 1.0),
                "materials": [],
                "equipments": [],
                "labors": [],
            }

    logger.info(
        "[V4 Planner] Selección=%s | Deltas(M=%d, E=%d, L=%d) | %.1fms",
        plan.selected_codpar,
        len(plan.material_ops),
        len(plan.equipment_ops),
        len(plan.labor_ops),
        llm_ms,
    )
    return plan, selected_apu, llm_ms, prompt
