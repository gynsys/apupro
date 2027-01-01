"""
Evaluador seguro de fórmulas y plantillas declarativas para Kits Constructivos.

Permite que cada kit en BD defina fórmulas geométricas (`qty_formula`) y condiciones
(`condition`) evaluadas mediante un subconjunto estricto del AST de Python sin usar eval().
"""

import ast
import math
import operator
import re
from typing import Any, Dict, List, Optional, Tuple


_BIN_OPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.FloorDiv: operator.floordiv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
}

_UNARY_OPS = {
    ast.UAdd: operator.pos,
    ast.USub: operator.neg,
    ast.Not: operator.not_,
}

_CMP_OPS = {
    ast.Eq: operator.eq,
    ast.NotEq: operator.ne,
    ast.Lt: operator.lt,
    ast.LtE: operator.le,
    ast.Gt: operator.gt,
    ast.GtE: operator.ge,
}

_SAFE_FUNCS = {
    "max": max,
    "min": min,
    "round": round,
    "abs": abs,
    "sqrt": math.sqrt,
    "ceil": math.ceil,
    "floor": math.floor,
    "pow": pow,
}

ENGINEERING_CONSTANTS: Dict[str, float] = {
    "pi": math.pi,
    "STEEL_DENSITY_KG_M3": 7850.0,
    "REBAR_2_KGM": 0.25,
    "REBAR_3_KGM": 0.56,
    "REBAR_4_KGM": 0.99,
    "REBAR_5_KGM": 1.55,
    "REBAR_6_KGM": 2.24,
    "REBAR_7_KGM": 3.04,
    "REBAR_8_KGM": 3.97,
    "TUBE_1X1_KGM": 1.38,
    "TUBE_2X1_KGM": 2.15,
    "TUBE_2X2_KGM": 2.95,
    "TUBE_3X1_5_KGM": 3.45,
    "TUBE_4X2_KGM": 5.35,
}

_SAFE_VAR_NAME_RE = re.compile(r"^[a-zA-Z_][a-zA-Z0-9_]{0,40}$")
_SECONDARY_COUNT_KEYS = {
    "extra_steel_kgf", "wc_count", "sink_count", "water_points", "drain_points",
    "valves_count", "post_count", "tree_count", "prune_count", "manhole_count",
    "sprinkler_count", "cabinet_count", "light_points", "outlet_points",
    "panel_count", "reader_count", "gate_motor_count",
}


def _extract_missing_vars(expr: str, env: Dict[str, Any]) -> List[str]:
    """Devuelve las variables referenciadas en `expr` que no existen en `env`."""
    try:
        tree = ast.parse(expr, mode="eval")
    except Exception:
        return []
    known = set(env.keys()) | set(_SAFE_FUNCS.keys()) | set(ENGINEERING_CONSTANTS.keys())
    missing: List[str] = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Name) and node.id not in known and node.id not in missing:
            missing.append(node.id)
    return missing


def resolve_formula_value(expr: Any, env: Dict[str, Any]) -> Tuple[Optional[float], List[str]]:
    """Evalúa un número o fórmula AST simbólica contra `env` + constantes de ingeniería."""
    if expr is None or expr == "":
        return None, []
    if isinstance(expr, (int, float)) and not isinstance(expr, bool):
        return round(max(0.0, float(expr)), 4), []
    clean = str(expr).strip()
    if not clean:
        return None, []
    full_env: Dict[str, Any] = {**ENGINEERING_CONSTANTS, **env}
    missing = _extract_missing_vars(clean, full_env)
    if missing:
        return None, missing
    try:
        tree = ast.parse(clean, mode="eval")
        val = float(_eval_ast_node(tree, full_env))
        if math.isnan(val) or math.isinf(val):
            return None, []
        return round(max(0.0, val), 4), []
    except Exception:
        return None, []


def evaluate_takeoff_variables(
    raw_vars: Any,
    user_has_digits: bool = True,
) -> Tuple[Dict[str, float], Dict[str, str], List[str]]:
    """
    Resuelve un grafo ordenado de variables y fórmulas compartidas del presupuesto.
    Devuelve (resolved_vars, traces, missing_vars).
    """
    entries: List[Tuple[str, Any, str]] = []
    if isinstance(raw_vars, dict):
        for k, v in raw_vars.items():
            name = str(k or "").strip()
            if _SAFE_VAR_NAME_RE.match(name):
                entries.append((name, v, ""))
    elif isinstance(raw_vars, list):
        for item in raw_vars:
            if not isinstance(item, dict):
                continue
            name = str(item.get("name") or "").strip()
            if not _SAFE_VAR_NAME_RE.match(name):
                continue
            val = item.get("expr") if "expr" in item else item.get("value")
            unit = str(item.get("unit") or "").strip()[:16]
            entries.append((name, val, unit))

    if not entries or not user_has_digits:
        missing_only = [name for name, _, _ in entries]
        return {}, {}, missing_only

    resolved: Dict[str, float] = {}
    traces: Dict[str, str] = {}
    pending = list(entries)
    missing_vars: List[str] = []

    for _ in range(4):
        next_pending: List[Tuple[str, Any, str]] = []
        progressed = False
        for name, raw_val, unit in pending:
            if name in ENGINEERING_CONSTANTS or name in _SAFE_FUNCS:
                continue
            val, missing = resolve_formula_value(raw_val, resolved)
            if val is not None:
                resolved[name] = val
                expr_txt = str(raw_val).strip()
                suffix = f" {unit}" if unit else ""
                if expr_txt and re.search(r"[a-zA-Z_+\-*/]", expr_txt) and not re.match(r"^-?\d+(\.\d+)?$", expr_txt):
                    traces[name] = f"{name} = {expr_txt} = {val:g}{suffix}"
                else:
                    traces[name] = f"{name} = {val:g}{suffix}"
                progressed = True
            else:
                next_pending.append((name, raw_val, unit))
                for m in missing:
                    if m not in missing_vars:
                        missing_vars.append(m)
        pending = next_pending
        if not pending or not progressed:
            break

    for name, _, _ in pending:
        if name not in resolved and name not in missing_vars:
            missing_vars.append(name)

    return resolved, traces, missing_vars


def evaluate_item_takeoff_formula(
    qty_formula: Any,
    env: Dict[str, Any],
    raw_qty: Any = 0.0,
    unit: str = "",
    user_has_digits: bool = True,
) -> Tuple[float, bool, str]:
    """
    Evalúa la fórmula de cómputo de una partida libre usando variables compartidas + constantes.
    Si falta una variable necesaria, devuelve 0.0 marcado como estimado (`Por medir`).
    """
    if not user_has_digits:
        return 0.0, True, "Sin medidas en el prompt (por computar)"

    clean_formula = str(qty_formula or "").strip()
    if clean_formula:
        val, missing = resolve_formula_value(clean_formula, env)
        if val is not None and val > 0:
            unit_lbl = f" {unit}" if unit else ""
            return round(val, 4), False, f"{clean_formula} = {val:.2f}{unit_lbl}"[:240]
        if missing:
            missing_str = ", ".join(missing[:3])
            return 0.0, True, f"Por computar (requiere definir: {missing_str})"[:240]
        return 0.0, True, "Por computar (fórmula incompleta)"

    try:
        num = max(0.0, float(raw_qty if raw_qty is not None else 0.0))
    except (TypeError, ValueError):
        num = 0.0
    if num > 0:
        return round(num, 4), False, ""
    return 0.0, True, "Sin medidas en el prompt (por computar)"


def _to_bool(val: Any, default: bool = False) -> bool:
    """Convierte cualquier representación común booleana de forma segura."""
    if val is None:
        return default
    if isinstance(val, bool):
        return val
    if isinstance(val, str):
        low = val.strip().lower()
        if low in {"true", "1", "si", "sí", "yes"}:
            return True
        if low in {"false", "0", "no"}:
            return False
    return bool(val)


def _to_float(val: Any, default: float = 0.0) -> Tuple[float, bool]:
    """Convierte a float y devuelve (valor, es_default)."""
    if val is None or val == "":
        return float(default), True
    try:
        num = float(val)
        return num, False
    except (TypeError, ValueError):
        return float(default), True


def _eval_ast_node(node: ast.AST, env: Dict[str, Any]) -> Any:
    """Evalúa recursivamente un nodo AST permitido sobre `env`."""
    if isinstance(node, ast.Expression):
        return _eval_ast_node(node.body, env)
    if isinstance(node, ast.Constant):
        if isinstance(node.value, (int, float, bool, str)):
            return node.value
        raise ValueError("Constante no permitida en fórmula de kit")
    if isinstance(node, ast.Name):
        if node.id not in env:
            raise ValueError(f"Variable desconocida en fórmula: {node.id}")
        return env[node.id]
    if isinstance(node, ast.BinOp) and type(node.op) in _BIN_OPS:
        left = float(_eval_ast_node(node.left, env))
        right = float(_eval_ast_node(node.right, env))
        if isinstance(node.op, (ast.Div, ast.FloorDiv, ast.Mod)) and right == 0.0:
            return 0.0
        return _BIN_OPS[type(node.op)](left, right)
    if isinstance(node, ast.UnaryOp) and type(node.op) in _UNARY_OPS:
        val = _eval_ast_node(node.operand, env)
        return _UNARY_OPS[type(node.op)](val)
    if isinstance(node, ast.BoolOp):
        vals = [_eval_ast_node(v, env) for v in node.values]
        return all(vals) if isinstance(node.op, ast.And) else any(vals)
    if isinstance(node, ast.Compare):
        left = _eval_ast_node(node.left, env)
        for op_node, comp_node in zip(node.ops, node.comparators):
            if type(op_node) not in _CMP_OPS:
                raise ValueError("Operador de comparación no permitido")
            right = _eval_ast_node(comp_node, env)
            if not _CMP_OPS[type(op_node)](left, right):
                return False
            left = right
        return True
    if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
        fn = _SAFE_FUNCS.get(node.func.id)
        if fn is None or node.keywords:
            raise ValueError(f"Función no permitida: {node.func.id}")
        args = [_eval_ast_node(a, env) for a in node.args]
        return fn(*args)
    raise ValueError(f"Expresión AST no soportada: {type(node).__name__}")


def safe_eval_numeric(expr: str, env: Dict[str, Any], default: float = 1.0, allow_zero: bool = False) -> float:
    """Evalúa una expresión matemática segura devolviendo float positivo (o 0.0 si allow_zero)."""
    clean = str(expr or "").strip()
    if not clean:
        return 0.0 if (allow_zero and default <= 0) else default
    try:
        tree = ast.parse(clean, mode="eval")
        res = float(_eval_ast_node(tree, env))
        if allow_zero and res <= 0:
            return 0.0
        return round(max(0.01, res), 2) if res > 0 else round(max(0.01, default), 2)
    except Exception:
        return 0.0 if (allow_zero and default <= 0) else round(max(0.01, default), 2)


def safe_eval_condition(condition: Optional[str], env: Dict[str, Any]) -> bool:
    """Evalúa una condición booleana declarativa sobre `env`."""
    clean = str(condition or "").strip()
    if not clean or clean.lower() in {"always", "true", "1"}:
        return True
    try:
        tree = ast.parse(clean, mode="eval")
        return bool(_eval_ast_node(tree, env))
    except Exception:
        return False


_ASSUMED_RATIO_KEYS = {
    "fc_kg_cm2",
    "bulking_factor",
    "steel_ratio_kg_m2",
    "steel_ratio_kg_m3",
    "purlin_ratio_kg_m2",
    "sheet_weight_kg_m2",
}


def build_kit_env(
    default_params: Dict[str, Any],
    user_params: Dict[str, Any],
    work_type: str,
    include_complementary: bool,
    require_explicit_dimensions: bool = False,
) -> Tuple[Dict[str, Any], str, bool]:
    """
    Construye el diccionario de variables geométricas derivadas para evaluar
    un kit declarativo (`area`, `net_area`, `perimeter`, `volume`, `wall_net`, etc.).
    """
    merged: Dict[str, Any] = dict(default_params or {})
    any_explicit_measure = False
    explicit_numeric_keys = set()
    for k, v in (user_params or {}).items():
        if v is not None and v != "":
            merged[k] = v
            if (
                not isinstance(v, bool)
                and k not in _ASSUMED_RATIO_KEYS
            ):
                num_val, is_nan = _to_float(v, 0.0)
                if not is_nan and num_val > 0:
                    any_explicit_measure = True
                    explicit_numeric_keys.add(k)

    env: Dict[str, Any] = {
        "pi": math.pi,
        "include_comp": bool(include_complementary),
        "is_rehab": (str(work_type or "rehab").lower() == "rehab"),
    }

    for k, v in merged.items():
        if isinstance(v, bool):
            env[k] = v
        elif isinstance(v, (int, float)):
            env[k] = float(v)
        elif isinstance(v, str) and v.strip().lower() in {"true", "false", "si", "sí", "no"}:
            env[k] = _to_bool(v)
        else:
            num, is_def = _to_float(v, 0.0)
            env[k] = v if (is_def and isinstance(v, str) and not re.match(r"^-?\d+(\.\d+)?$", v.strip())) else num

    # Derivación geométrica estándar compartida por todos los kits
    l_val = float(env.get("length_m") or 0.0)
    w_val = float(env.get("width_m") or env.get("height_m") or env.get("sidewalk_width_m") or 0.0)
    if require_explicit_dimensions and "openings_area_m2" not in (user_params or {}):
        env["openings_area_m2"] = 0.0
    if require_explicit_dimensions and "door_count" not in (user_params or {}):
        env["door_count"] = 0.0
    openings = max(0.0, float(env.get("openings_area_m2") or 0.0))

    raw_area = float(env.get("area_m2") or env.get("area") or 0.0)
    if l_val > 0 and w_val > 0 and not (user_params or {}).get("area_m2"):
        gross_area = l_val * w_val
        area_src = f"{l_val:g}×{w_val:g}"
    elif raw_area > 0:
        gross_area = raw_area
        area_src = f"A={gross_area:g} m²"
    else:
        gross_area = float(default_params.get("area_m2") or 20.0)
        area_src = f"A={gross_area:g} m² [supuesto]"

    net_area = max(0.1, gross_area - openings)
    if openings > 0:
        area_src += f" - vanos({openings:g})"

    perim_raw = float(env.get("perimeter_m") or 0.0)
    if perim_raw > 0:
        perim = perim_raw
    elif l_val > 0 and w_val > 0:
        perim = 2.0 * (l_val + w_val)
    else:
        perim = round(4.0 * math.sqrt(net_area), 2)

    thick_m = float(env.get("thickness_m") or 0.0)
    thick_cm = float(env.get("thickness_cm") or 0.0)
    if thick_m <= 0 and thick_cm > 0:
        thick_m = thick_cm / 100.0
    elif thick_cm <= 0 and thick_m > 0:
        thick_cm = thick_m * 100.0
    elif thick_m <= 0:
        thick_m = 0.15
        thick_cm = 15.0

    env["area"] = round(gross_area, 4)
    env["net_area"] = round(net_area, 4)
    env["perimeter"] = round(perim, 4)
    env["thickness_m"] = round(thick_m, 4)
    env["thickness_cm"] = round(thick_cm, 2)
    snap_maciza = min([8, 10, 12, 15], key=lambda c: abs(c - thick_cm))
    snap_nerv = min([20, 25, 30, 35], key=lambda c: abs(c - thick_cm))
    fc_raw = float(env.get("fc_kg_cm2") or 250.0)
    fc_tag = "20" if fc_raw <= 215 else ("30" if fc_raw >= 285 else "25")
    fc_num = 200 if fc_tag == "20" else (300 if fc_tag == "30" else 250)
    dirs = int(env.get("directions") or 1)
    env["snap_maciza_cm"] = snap_maciza
    env["snap_maciza_2d"] = f"{snap_maciza:02d}"
    env["snap_nerv_cm"] = snap_nerv
    env["fc_tag"] = fc_tag
    env["fc_num"] = fc_num
    env["dir_flag"] = "2" if dirs >= 2 else "1"
    env["dir_txt"] = "DOS DIRECCIONES" if dirs >= 2 else "UNA DIRECCION"
    env["volume"] = round(float(env.get("volume_m3") or env.get("volume_bank_m3") or (net_area * thick_m)), 4)
    env["length_m"] = float(env.get("length_m") or 10.0)
    env["width_m"] = float(env.get("width_m") or 1.2)
    env["height_m"] = float(env.get("height_m") or 2.5)
    env["count"] = max(1.0, float(env.get("count") or 1.0))

    # Asegurar defaults booleanos de contexto frecuentes
    env.setdefault("has_demolition", env["is_rehab"])
    env.setdefault("has_old_membrane", env["is_rehab"])
    env.setdefault("has_milling", True)
    env.setdefault("has_striping", include_complementary)
    env.setdefault("needs_primer", include_complementary)
    env.setdefault("needs_repair", env["is_rehab"])

    return env, area_src, (not any_explicit_measure)


def evaluate_declarative_kit(
    kit_id: str,
    default_params: Dict[str, Any],
    items_template: List[Dict[str, Any]],
    user_params: Dict[str, Any],
    work_type: str = "rehab",
    include_complementary: bool = True,
    require_explicit_dimensions: bool = False,
) -> List[Dict[str, Any]]:
    """Expande un kit almacenado en BD evaluando condiciones y fórmulas de cada partida."""
    if not items_template:
        return []
    env, area_src, all_assumed = build_kit_env(
        default_params=default_params or {},
        user_params=user_params or {},
        work_type=work_type,
        include_complementary=include_complementary,
        require_explicit_dimensions=require_explicit_dimensions,
    )

    out: List[Dict[str, Any]] = []
    for tpl in items_template:
        if not isinstance(tpl, dict):
            continue
        if not safe_eval_condition(tpl.get("condition"), env):
            continue
        is_comp = bool(tpl.get("is_complementary", False))
        if is_comp and not include_complementary and tpl.get("condition") == "include_comp":
            continue

        raw_formula = str(tpl.get("qty_formula") or "1.0").strip()
        explicit_zero_formula = raw_formula in {"0", "0.0"}
        missing_count_vars = [
            v for v in _extract_missing_vars(raw_formula, {})
            if v in _SECONDARY_COUNT_KEYS and v not in (user_params or {})
        ]
        if require_explicit_dimensions and all_assumed:
            qty = 0.0
            calc_txt = "Sin medidas en el prompt (por computar)"
        elif require_explicit_dimensions and missing_count_vars:
            qty = 0.0
            calc_txt = "Cantidad no indicada en alcance (por computar)"
        elif require_explicit_dimensions and raw_formula == "extra_steel_kgf" and (
            float(env.get("extra_steel_kgf") or 0.0) <= 0.0
            or "extra_steel_kgf" not in (user_params or {})
        ):
            qty = 0.0
            calc_txt = "Reposición de acero/estribos (por computar en kgf)"
        else:
            qty = safe_eval_numeric(raw_formula, env, default=(0.0 if explicit_zero_formula else 1.0), allow_zero=explicit_zero_formula)
            fmt_ctx = {**env, "qty": qty, "area_src": area_src}
            raw_calc = str(tpl.get("calc_template") or "{area_src} -> {qty:.2f}")
            try:
                calc_txt = raw_calc.format_map(fmt_ctx)
            except Exception:
                calc_txt = f"{qty:.2f} {tpl.get('unit') or 'und'}"

        fmt_ctx = {**env, "qty": qty, "area_src": area_src}

        raw_desc = str(tpl.get("description") or "").strip().upper()
        if not raw_desc:
            continue
        try:
            desc = raw_desc.format_map(fmt_ctx)
        except Exception:
            desc = raw_desc

        raw_codes = tpl.get("preferred_codes") or []
        pref_codes = []
        for raw_c in raw_codes:
            c_txt = str(raw_c).strip()
            if not c_txt:
                continue
            try:
                c_txt = c_txt.format_map(fmt_ctx)
            except Exception:
                pass
            if c_txt and c_txt not in pref_codes:
                pref_codes.append(c_txt)

        out.append({
            "chapter_code": str(tpl.get("chapter_code") or "E4").strip().upper()[:20],
            "chapter_title": str(tpl.get("chapter_title") or "OBRAS COMPLEMENTARIAS").strip().upper()[:200],
            "description": desc,
            "unit": str(tpl.get("unit") or "und").strip()[:20],
            "quantity": qty,
            "quantity_estimated": (
                True
                if ((require_explicit_dimensions and all_assumed) or qty <= 0.0)
                else (bool(tpl.get("quantity_estimated_if_default", all_assumed)) if all_assumed else bool(tpl.get("always_estimated", False)))
            ),
            "calculation": calc_txt[:240],
            "is_complementary": is_comp,
            "reason": str(tpl.get("reason") or f"Partida del kit {kit_id}").strip()[:240],
            "preferred_codes": pref_codes,
        })
    return out
