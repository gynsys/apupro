"""
Catálogo determinista de 22 Elementos Constructivos ("Kits COVENIN").

Cada kit acopla las partidas normativas obligatorias de un elemento constructivo
(ej. losa maciza = encofrado + acero + losa/concreto; alcantarilla = excavación +
lecho + tubo + cabezales [encofrado + acero + concreto] + relleno + bote), asigna
códigos verificados del catálogo (`preferred_codes`) para resolución determinista
sin consumo de LLM, y calcula sus cantidades en unidades reales dejando visibles
las fórmulas y supuestos técnicos.
"""

import math
from typing import Any, Callable, Dict, List, Optional, Tuple


def _pos(val: Any, default: float, min_val: float = 0.0001) -> Tuple[float, bool]:
    """Convierte un parámetro numérico a positivo o retorna (default, is_assumed=True)."""
    if val is None or val == "":
        return float(default), True
    try:
        parsed = float(val)
        if parsed <= 0:
            return float(default), True
        return max(min_val, parsed), False
    except (TypeError, ValueError):
        return float(default), True


def _nonneg(val: Any, default: float = 0.0) -> float:
    """Convierte un parámetro numérico a >= 0 o retorna default."""
    if val is None or val == "":
        return float(default)
    try:
        return max(0.0, float(val))
    except (TypeError, ValueError):
        return float(default)


def _bool_param(val: Any, default: bool = False) -> bool:
    """Convierte un parámetro booleano tolerando strings y valores nulos."""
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


def _rect_area_and_perim(
    params: Dict[str, Any],
    default_area: float = 25.0,
) -> Tuple[float, float, str, bool]:
    """Calcula área neta y perímetro desde area o length_m * width_m, descontando openings_area_m2."""
    length_raw = params.get("length_m")
    width_raw = params.get("width_m") or params.get("height_m")
    openings = _nonneg(params.get("openings_area_m2"), 0.0)

    if length_raw and width_raw:
        l_val, _ = _pos(length_raw, 5.0)
        w_val, _ = _pos(width_raw, 5.0)
        gross = l_val * w_val
        net = max(0.1, gross - openings)
        perim = _nonneg(params.get("perimeter_m"), 0.0) or (2.0 * (l_val + w_val))
        calc = f"{l_val:g}×{w_val:g}"
        if openings > 0:
            calc += f" - vanos({openings:g})"
        return net, perim, calc, False

    area_val, area_assumed = _pos(params.get("area_m2") or params.get("area"), default_area)
    net = max(0.1, area_val - openings)
    perim_raw = _nonneg(params.get("perimeter_m"), 0.0)
    perim = perim_raw if perim_raw > 0 else round(4.0 * math.sqrt(net), 2)
    tag = " [supuesto]" if area_assumed else ""
    calc = f"A={area_val:g} m²{tag}"
    if openings > 0:
        calc += f" - vanos({openings:g})"
    return net, perim, calc, area_assumed


def _item(
    chapter_code: str,
    chapter_title: str,
    description: str,
    unit: str,
    quantity: float,
    calculation: str,
    reason: str,
    *,
    preferred_codes: Optional[List[str]] = None,
    quantity_estimated: bool = False,
    is_complementary: bool = False,
) -> Dict[str, Any]:
    """Construye una partida normalizada compatible con preview_ai_scope_budget."""
    return {
        "chapter_code": chapter_code,
        "chapter_title": chapter_title,
        "description": description.upper().strip(),
        "unit": unit,
        "quantity": round(max(0.01, float(quantity)), 2),
        "quantity_estimated": bool(quantity_estimated),
        "calculation": calculation[:240],
        "is_complementary": bool(is_complementary),
        "reason": reason[:240],
        "preferred_codes": [str(c).strip() for c in (preferred_codes or []) if str(c).strip()],
    }


def _expand_losa_maciza(params: Dict[str, Any], _wt: str, _comp: bool) -> List[Dict[str, Any]]:
    area, _, area_src, area_est = _rect_area_and_perim(params, default_area=20.0)
    thick, t_est = _pos(params.get("thickness_m"), 0.15)
    steel_ratio, s_est = _pos(params.get("steel_ratio_kg_m2"), 15.0)
    fc_raw, _ = _pos(params.get("fc_kg_cm2"), 250.0)
    fc_tag = "20" if fc_raw <= 215 else ("30" if fc_raw >= 285 else "25")
    fc_num = 200 if fc_tag == "20" else (300 if fc_tag == "30" else 250)
    steel = area * steel_ratio

    t_note = " [supuesto]" if t_est else ""
    s_note = " [supuesto]" if s_est else ""
    thick_cm = round(thick * 100.0)

    items = [
        _item(
            "E3", "ESTRUCTURAS",
            "ENCOFRADO DE MADERA TIPO RECTO, ACABADO CORRIENTE EN LOSAS, INCLUYENDO MACIZADOS",
            "m2", area, f"{area_src} = {area:.2f} m²",
            "Encofrado inferior y bordes de losa maciza (Kit Losa Maciza)",
            preferred_codes=["M342010113", "CP0002"],
            quantity_estimated=area_est,
        ),
        _item(
            "E3", "ESTRUCTURAS",
            "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2",
            "kgf", steel, f"{area:.2f} m² × {steel_ratio:g} kgf/m²{s_note} = {steel:.2f} kgf",
            "Acero de refuerzo estructural acoplado a losa maciza",
            preferred_codes=["M802111210", "U723110210", "CAR004", "M351110210"],
            quantity_estimated=(area_est or s_est),
        ),
    ]

    # En Base Maestra, las losas macizas e=8, 10, 12, 15 cm existen codificadas por m2 (M3333xx1yy)
    if thick_cm in {8, 10, 12, 15}:
        cm_str = f"{thick_cm:02d}"
        pref_code = f"M3333{cm_str}1{fc_tag}"
        items.append(
            _item(
                "E3", "ESTRUCTURAS",
                f"LOSA MACIZA, E={thick_cm}CM CON CONCRETO FC {fc_num} KGF/CM2 A LOS 28 DIAS, ACABADO CORRIENTE",
                "m2", area, f"{area_src} (e={thick_cm} cm{t_note}, vol≈{area * thick:.2f} m³) = {area:.2f} m²",
                "Concreto estructural en losa maciza (unidad normativa COVENIN por m² según espesor)",
                preferred_codes=[pref_code, "M333315125", "M333312125", "M333310125"],
                quantity_estimated=(area_est or t_est),
            )
        )
    else:
        vol = area * thick
        items.append(
            _item(
                "E3", "ESTRUCTURAS",
                f"CONCRETO DE FC {fc_num} KGF/CM2 A LOS 28 DIAS, ACABADO CORRIENTE, PARA LA CONSTRUCCION DE LOSA",
                "m3", vol, f"{area:.2f} m² × e={thick:g} m{t_note} = {vol:.2f} m³",
                "Volumen de concreto en losa maciza de espesor especial",
                preferred_codes=["M326000125", "B02005"],
                quantity_estimated=(area_est or t_est),
            )
        )
    return items


def _expand_losa_nervada(params: Dict[str, Any], _wt: str, _comp: bool) -> List[Dict[str, Any]]:
    area, _, area_src, area_est = _rect_area_and_perim(params, default_area=40.0)
    thick_cm, t_est = _pos(params.get("thickness_cm"), 25.0)
    dirs = int(_nonneg(params.get("directions"), 1.0) or 1)
    dir_flag = "2" if dirs >= 2 else "1"
    dir_txt = "DOS DIRECCIONES" if dirs >= 2 else "UNA DIRECCION"
    steel_ratio, s_est = _pos(params.get("steel_ratio_kg_m2"), 12.0)
    fc_raw, _ = _pos(params.get("fc_kg_cm2"), 250.0)
    fc_tag = "20" if fc_raw <= 215 else ("30" if fc_raw >= 285 else "25")
    fc_num = 200 if fc_tag == "20" else (300 if fc_tag == "30" else 250)

    snap_cm = min([20, 25, 30, 35], key=lambda c: abs(c - thick_cm))
    pref_losa = f"M333{dir_flag}{snap_cm}{fc_tag}"
    t_note = " [supuesto]" if t_est else ""
    s_note = " [supuesto]" if s_est else ""
    return [
        _item(
            "E3", "ESTRUCTURAS",
            "ENCOFRADO DE MADERA TIPO RECTO, ACABADO CORRIENTE EN LOSAS, INCLUYENDO MACIZADOS",
            "m2", area, f"{area_src} = {area:.2f} m²",
            "Encofrado y apuntalamiento para losa nervada (Kit Losa Nervada)",
            preferred_codes=["M342010113", "CP0002"],
            quantity_estimated=area_est,
        ),
        _item(
            "E3", "ESTRUCTURAS",
            "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2",
            "kgf", area * steel_ratio, f"{area:.2f} m² × {steel_ratio:g} kgf/m²{s_note} = {area * steel_ratio:.2f} kgf",
            "Acero en nervios y malla de loseta superior",
            preferred_codes=["M802111210", "U723110210", "CAR004"],
            quantity_estimated=(area_est or s_est),
        ),
        _item(
            "E3", "ESTRUCTURAS",
            f"LOSA NERVADA EN {dir_txt}, E={snap_cm} CM CON CONCRETO F'C {fc_num} KGF/CM2 A LOS 28 DIAS",
            "m2", area, f"{area_src} (e={snap_cm} cm{t_note}) = {area:.2f} m²",
            "Concreto y bloques/piñatas de relleno según norma COVENIN E333",
            preferred_codes=[pref_losa, "M333125125", "M333120125", "M333130125"],
            quantity_estimated=area_est,
        ),
    ]


def _expand_fundaciones(params: Dict[str, Any], _wt: str, include_comp: bool) -> List[Dict[str, Any]]:
    cnt, c_est = _pos(params.get("count"), 4.0)
    l_val, l_est = _pos(params.get("length_m"), 1.5)
    b_val, b_est = _pos(params.get("width_m"), l_val)
    h_val, h_est = _pos(params.get("height_m"), 0.45)
    depth, d_est = _pos(params.get("excavation_depth_m"), 1.20)
    steel_ratio, s_est = _pos(params.get("steel_ratio_kg_m3"), 90.0)

    foot_area = cnt * l_val * b_val
    exc_vol = foot_area * depth
    lean_vol = foot_area * 0.05
    form_area = cnt * (2.0 * (l_val + b_val) * h_val)
    conc_vol = foot_area * h_val
    steel_kg = conc_vol * steel_ratio
    backfill_vol = max(0.1, exc_vol - conc_vol - lean_vol)
    waste_vol = (conc_vol + lean_vol) * 1.30

    assumed = any([c_est, l_est, b_est, h_est, d_est])
    items = [
        _item("E2", "MOVIMIENTO DE TIERRA", "EXCAVACION EN TIERRA A MANO PARA ASIENTO DE FUNDACIONES, ZANJAS, ETC.", "m3", exc_vol, f"{cnt:g}×{l_val:g}×{b_val:g}×prof {depth:g}m = {exc_vol:.2f} m³", "Excavación de fosas para fundaciones aisladas", preferred_codes=["M311110150", "M311110300", "0283F67C"], quantity_estimated=assumed),
        _item("E3", "ESTRUCTURAS", "PREPARACION Y VACIADO DE CONCRETO POBRE PARA ASIENTO Y/O NIVELACION DE FUNDACIONES", "m3", lean_vol, f"{foot_area:.2f} m² × e=0.05m = {lean_vol:.2f} m³", "Sello de nivelación bajo zapata", preferred_codes=["V27E27", "ECS200"], quantity_estimated=assumed),
        _item("E3", "ESTRUCTURAS", "ENCOFRADO DE MADERA, TIPO RECTO, ACABADO CORRIENTE, EN VIGAS DE RIOSTRA, TIRANTES Y FUNDACIONES", "m2", form_area, f"{cnt:g}×perím({2*(l_val+b_val):g})×h={h_val:g}m = {form_area:.2f} m²", "Encofrado perimetral de zapatas/fundaciones", preferred_codes=["EEN047", "EEN006", "M341010113"], quantity_estimated=assumed),
        _item("E3", "ESTRUCTURAS", "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2", "kgf", steel_kg, f"{conc_vol:.2f} m³ × {steel_ratio:g} kgf/m³{' [supuesto]' if s_est else ''} = {steel_kg:.2f} kgf", "Parrilla y arranques de acero en fundaciones", preferred_codes=["M802111210", "U723110210", "CAR004"], quantity_estimated=(assumed or s_est)),
        _item("E3", "ESTRUCTURAS", "CONCRETO DE Fc 250 kgf/cm2 A LOS 28 DIAS, ACABADO CORRIENTE, PARA FUNDACIONES Y VIGAS DE RIOSTRA", "m3", conc_vol, f"{cnt:g}×{l_val:g}×{b_val:g}×{h_val:g}m = {conc_vol:.2f} m³", "Concreto estructural en zapatas y pedestales", preferred_codes=["M325000125", "ECS120"], quantity_estimated=assumed),
        _item("E2", "MOVIMIENTO DE TIERRA", "COMPACTACION DE RELLENO CON MATERIAL PROVENIENTE DE EXCAVACION", "m3", backfill_vol, f"Exc({exc_vol:.2f}) - Concreto({conc_vol+lean_vol:.2f}) = {backfill_vol:.2f} m³", "Relleno compactado posterior al desencofrado", preferred_codes=["V02002", "HCO061"], quantity_estimated=assumed, is_complementary=True),
    ]
    if include_comp:
        items.append(_item("E9", "TRANSPORTES", "CARGA Y BOTE DE MATERIAL PROVENIENTE DE EXCAVACIONES PARA ASIENTO DE FUNDACIONES", "m3", waste_vol, f"Vol desplazado × 1.30 esponjamiento = {waste_vol:.2f} m³", "Retiro de tierra sobrante de excavación", preferred_codes=["EMT022", "CMT073", "V27E22"], quantity_estimated=assumed, is_complementary=True))
    return items


def _expand_vigas_columnas(params: Dict[str, Any], _wt: str, _comp: bool) -> List[Dict[str, Any]]:
    kind = str(params.get("element_kind") or "viga").strip().lower()
    cnt, c_est = _pos(params.get("count"), 4.0)
    length, l_est = _pos(params.get("length_m"), 3.2)
    b_val, b_est = _pos(params.get("section_b_m"), 0.30)
    h_val, h_est = _pos(params.get("section_h_m"), 0.35)
    steel_ratio, s_est = _pos(params.get("steel_ratio_kg_m3"), 130.0)

    total_len = cnt * length
    vol = total_len * b_val * h_val
    is_col = "col" in kind
    perim_enc = (2.0 * (b_val + h_val)) if is_col else (b_val + 2.0 * h_val)
    form_area = total_len * perim_enc
    steel = vol * steel_ratio
    assumed = any([c_est, l_est, b_est, h_est])
    elem_txt = "COLUMNAS" if is_col else "VIGAS DE CARGA"
    pref_enc = ["EEN002", "INS170"] if is_col else ["M342010112", "EEN023"]
    pref_con = ["M331100125", "M331200125"] if is_col else ["M332000125", "M332000225"]

    return [
        _item("E3", "ESTRUCTURAS", f"ENCOFRADO DE MADERA TIPO RECTO, ACABADO CORRIENTE EN {elem_txt}", "m2", form_area, f"{total_len:g} ml × {perim_enc:g} m = {form_area:.2f} m²", f"Encofrado de {elem_txt.lower()}", preferred_codes=pref_enc, quantity_estimated=assumed),
        _item("E3", "ESTRUCTURAS", f"SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2 PARA {elem_txt}", "kgf", steel, f"{vol:.2f} m³ × {steel_ratio:g} kgf/m³ = {steel:.2f} kgf", "Acero longitudinal y estribos", preferred_codes=["M802111210", "U723110210", "CAR004"], quantity_estimated=(assumed or s_est)),
        _item("E3", "ESTRUCTURAS", f"CONCRETO DE Fc 250 kgf/cm2 A LOS 28 DIAS, ACABADO CORRIENTE, PARA LA CONSTRUCCION DE {elem_txt}", "m3", vol, f"{cnt:g}×{length:g}m × ({b_val:g}×{h_val:g}m) = {vol:.2f} m³", f"Concreto estructural en {elem_txt.lower()}", preferred_codes=pref_con, quantity_estimated=assumed),
    ]


def _expand_escalera(params: Dict[str, Any], _wt: str, _comp: bool) -> List[Dict[str, Any]]:
    width, w_est = _pos(params.get("width_m"), 1.20)
    inclined_len, l_est = _pos(params.get("inclined_length_m") or params.get("length_m"), 4.20)
    thick, t_est = _pos(params.get("thickness_m"), 0.15)
    steel_ratio, s_est = _pos(params.get("steel_ratio_kg_m3"), 110.0)

    area = width * inclined_len
    vol = area * thick * 1.25
    steel = vol * steel_ratio
    assumed = any([w_est, l_est, t_est])
    return [
        _item("E3", "ESTRUCTURAS", "ENCOFRADO DE MADERA TIPO RECTO, ACABADO CORRIENTE EN ESCALERAS", "m2", area * 1.25, f"{width:g}×{inclined_len:g}m × 1.25 (rampa+contrahuellas) = {area * 1.25:.2f} m²", "Encofrado inferior, lateral y contrahuellas", preferred_codes=["M342010115", "EEN016"], quantity_estimated=assumed),
        _item("E3", "ESTRUCTURAS", "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2 EN ESCALERAS", "kgf", steel, f"{vol:.2f} m³ × {steel_ratio:g} kgf/m³ = {steel:.2f} kgf", "Armadura superior e inferior en rampa", preferred_codes=["M802111210", "U723110210", "CAR004"], quantity_estimated=(assumed or s_est)),
        _item("E3", "ESTRUCTURAS", "CONCRETO DE Fc 250 kgf/cm2 A LOS 28 DIAS, ACABADO CORRIENTE, PARA LA CONSTRUCCION DE ESCALERAS", "m3", vol, f"{area:.2f} m² × e={thick:g}m × 1.25 (peldaños) = {vol:.2f} m³", "Concreto en rampa y peldaños de escalera", preferred_codes=["M335100125", "M335200125"], quantity_estimated=assumed),
    ]


def _expand_pared_bloque(params: Dict[str, Any], wt: str, include_comp: bool) -> List[Dict[str, Any]]:
    net, _, src, assumed = _rect_area_and_perim(params, default_area=20.0)
    thick_cm = int(_pos(params.get("thickness_cm"), 15.0)[0])
    block_raw = str(params.get("block_type") or "arcilla").lower()
    is_conc = "conc" in block_raw
    block_txt = "CONCRETO" if is_conc else "ARCILLA"
    plaster_faces = int(_nonneg(params.get("plaster_faces"), 2.0))
    include_paint = _bool_param(params.get("include_paint"), True)
    include_frame = _bool_param(params.get("include_structural_frame"), False)
    repair_tag = " PARA LA REPARACION" if wt == "rehab" else ""

    if is_conc:
        pref_block = ["M411041010"] if thick_cm <= 12 else ["M411041015", "B05014"]
    else:
        pref_block = ["EA7FE1F6", "F02102EF"] if wt == "rehab" else ["EA7FE1F6", "M411041015"]

    items = [
        _item("E4", "OBRAS ARQUITECTONICAS", f"CONSTRUCCION DE PAREDES DE BLOQUES DE {block_txt}, ACABADO CORRIENTE, E={thick_cm} CM{repair_tag}", "m2", net, f"{src} = {net:.2f} m²", "Mampostería neta descontando vanos", preferred_codes=pref_block, quantity_estimated=assumed),
    ]
    if include_frame:
        frame_vol = max(0.08, net * 0.03)
        items.append(_item("E3", "ESTRUCTURAS", "CONCRETO DE Fc 250 kgf/cm2 PARA LA CONSTRUCCION DE MACHONES, DINTELES Y VIGAS DE CORONA", "m3", frame_vol, f"Estimado 0.03 m³/m² × {net:.2f} m² = {frame_vol:.2f} m³", "Confinamiento sísmico de pared de bloques", preferred_codes=["M334000125", "M334000120"], quantity_estimated=True, is_complementary=True))
    if plaster_faces > 0:
        friso_area = net * plaster_faces
        items.append(_item("E4", "OBRAS ARQUITECTONICAS", "S/C DE FRISO LISO EN PAREDES, INCLUYE FRISO BASE", "m2", friso_area, f"{net:.2f} m² × {plaster_faces} cara(s) = {friso_area:.2f} m²", "Revestimiento de mortero en caras de pared", preferred_codes=["M412103003", "M412102003", "B05009"], quantity_estimated=assumed))
        if include_paint:
            if include_comp:
                items.append(_item("E4", "OBRAS ARQUITECTONICAS", "SELLADOR ANTIALCALINO EN PAREDES FRISADAS APLICADO CON RODILLO", "m2", friso_area, f"{friso_area:.2f} m²", "Imprimación antialcalina sobre friso nuevo", preferred_codes=["EAP168", "EAP169"], quantity_estimated=assumed, is_complementary=True))
            items.append(_item("E4", "OBRAS ARQUITECTONICAS", "PINTURA DE CAUCHO INTERIOR EN PAREDES", "m2", friso_area, f"{friso_area:.2f} m²", "Acabado final en pintura de caucho", preferred_codes=["63283667", "EAP005"], quantity_estimated=assumed))
    return items


def _expand_drywall(params: Dict[str, Any], _wt: str, include_comp: bool) -> List[Dict[str, Any]]:
    net, _, src, assumed = _rect_area_and_perim(params, default_area=12.0)
    faces = int(_pos(params.get("paint_faces"), 2.0)[0])
    door_cnt = int(_nonneg(params.get("door_count"), 0.0))
    paint_area = net * faces

    items = [
        _item("E4", "OBRAS ARQUITECTONICAS", 'S/C DE TABIQUERIA DE YESO (DRY WALL) CON LAMINAS E=1/2". ACABADO SIN PINTURA', "m2", net, f"{src} = {net:.2f} m²", "Estructura metálica y láminas de yeso con junta invisible", preferred_codes=["EAY017", "V05005", "EAY005"], quantity_estimated=assumed),
    ]
    if include_comp:
        items.append(_item("E4", "OBRAS ARQUITECTONICAS", "MASTICADO Y LIJADO EN PAREDES INTERIORES Y TABIQUES", "m2", paint_area, f"{net:.2f} m² × {faces} caras = {paint_area:.2f} m²", "Preparación selladora sobre lámina de yeso", preferred_codes=["326717FC", "EAP168"], quantity_estimated=assumed, is_complementary=True))
    items.append(_item("E4", "OBRAS ARQUITECTONICAS", "PINTURA DE CAUCHO INTERIOR EN TABIQUES DE YESO (DRY WALL)", "m2", paint_area, f"{net:.2f} m² × {faces} caras = {paint_area:.2f} m²", "Pintura en ambas caras del tabique divisorio", preferred_codes=["5E8FCECE", "EAP005"], quantity_estimated=assumed))
    if door_cnt > 0:
        items.append(_item("E4", "OBRAS ARQUITECTONICAS", "S/T/I DE PUERTA BATIENTE DE MADERA ENTAMBORADA CON CERRADURA", "pza", door_cnt, f"{door_cnt} pza en vano de tabique", "Puerta asociada al vano descontado", preferred_codes=["V10006"], quantity_estimated=False))
    return items


def _expand_piso_clasico(params: Dict[str, Any], wt: str, include_comp: bool) -> List[Dict[str, Any]]:
    area, perim, src, assumed = _rect_area_and_perim(params, default_area=30.0)
    mat = str(params.get("material") or "porcelanato").strip().upper()
    has_demo = _bool_param(params.get("has_demolition"), wt == "rehab")
    items: List[Dict[str, Any]] = []
    if has_demo:
        debris = area * 0.04 * 1.30
        items.append(_item("E1", "OBRAS PRELIMINARES", "DEMOLICION A MANO DE CERAMICA EN PISO", "m2", area, f"{src} = {area:.2f} m²", "Remoción de revestimiento de piso existente", preferred_codes=["9353853F", "B01008", "EOP008"], quantity_estimated=assumed))
        if include_comp:
            items.append(_item("E9", "TRANSPORTES", "CARGA A MANO DE MATERIAL PROVENIENTE DE LAS DEMOLICIONES", "m3", debris, f"{area:.2f} m² × e=0.04m × 1.30 = {debris:.2f} m³", "Carga y acarreo de escombros de piso", preferred_codes=["M136010000", "EOP001"], quantity_estimated=assumed, is_complementary=True))
    if "CERAM" in mat:
        desc = "CONSTRUCCION DE REVESTIMIENTO DE PISOS CON BALDOSAS DE CERAMICA NACIONAL"
        pref_floor = ["M414094050", "EAZ001"]
        pref_rod = ["EAA159", "EAA095"]
    elif "GRANIT" in mat:
        desc = "CONSTRUCCION DE REVESTIMIENTO DE PISOS CON GRANITO"
        pref_floor = ["M414094050"]
        pref_rod = ["EAA226", "M412120009"]
    else:
        desc = "CONSTRUCCION DE REVESTIMIENTO DE PISOS CON PORCELANATO. INCLUYE MORTERO BASE Y PEGO BLANCO"
        pref_floor = ["EAZ016", "V08005"]
        pref_rod = ["EAA159", "EAA095"]
    items.append(_item("E4", "OBRAS ARQUITECTONICAS", desc, "m2", area, f"{src} = {area:.2f} m²", "Instalación de piso terminado", preferred_codes=pref_floor, quantity_estimated=assumed))
    items.append(_item("E4", "OBRAS ARQUITECTONICAS", f"RODAPIE DE {mat}", "m", perim, f"Perímetro = {perim:.2f} ml", "Remate perimetral de rodapié", preferred_codes=pref_rod, quantity_estimated=True, is_complementary=True))
    return items


def _expand_pintura_rehab(params: Dict[str, Any], wt: str, include_comp: bool) -> List[Dict[str, Any]]:
    wall_area, w_est = _pos(params.get("wall_area_m2") or params.get("area_m2") or params.get("area"), 60.0)
    openings = _nonneg(params.get("openings_area_m2"), 0.0)
    wall_net = max(0.1, wall_area - openings)
    ceil_area = _nonneg(params.get("ceiling_area_m2"), 0.0)
    ext = _bool_param(params.get("exterior"), False)
    repair = _bool_param(params.get("needs_repair"), wt == "rehab")
    primer = _bool_param(params.get("needs_primer"), include_comp)

    items: List[Dict[str, Any]] = []
    total_paint = wall_net + ceil_area
    if repair and include_comp:
        items.append(_item("E4", "OBRAS ARQUITECTONICAS", "MASTICADO Y LIJADO EN PAREDES INTERIORES", "m2", wall_net * 0.30, f"30% reparación puntual s/ {wall_net:.2f} m² = {wall_net * 0.30:.2f} m²", "Saneamiento y masticado de fisuras/superficie", preferred_codes=["326717FC"], quantity_estimated=True, is_complementary=True))
    if primer:
        items.append(_item("E4", "OBRAS ARQUITECTONICAS", "SELLADOR ANTIALCALINO EN PAREDES FRISADAS APLICADO CON RODILLO", "m2", total_paint, f"{total_paint:.2f} m²", "Base selladora previa a pintura", preferred_codes=["EAP168", "EAP169"], quantity_estimated=w_est, is_complementary=True))
    scope_txt = "EXTERIOR" if ext else "INTERIOR"
    pref_wall = ["EAP003", "M463200103C"] if ext else ["63283667", "EAP005"]
    items.append(_item("E4", "OBRAS ARQUITECTONICAS", f"PINTURA DE CAUCHO {scope_txt} EN PAREDES", "m2", wall_net, f"Paredes={wall_area:g} - vanos={openings:g} = {wall_net:.2f} m²", "Pintura de paredes", preferred_codes=pref_wall, quantity_estimated=w_est))
    if ceil_area > 0:
        items.append(_item("E4", "OBRAS ARQUITECTONICAS", "PINTURA DE CAUCHO INTERIOR EN TECHOS Y LOSAS", "m2", ceil_area, f"Techo={ceil_area:.2f} m²", "Pintura de cielo raso / losa de techo", preferred_codes=["F2FD820D", "B10005"], quantity_estimated=False))
    if include_comp:
        items.append(_item("E1", "OBRAS PRELIMINARES", "LIMPIEZA FINAL DE LA OBRA (AREAS DE EDIFICACIONES MEDIANAS)", "m2", max(wall_net, ceil_area), f"{max(wall_net, ceil_area):.2f} m²", "Limpieza general post-pintura", preferred_codes=["EP1051"], quantity_estimated=True, is_complementary=True))
    return items


def _expand_impermeabilizacion(params: Dict[str, Any], _wt: str, include_comp: bool) -> List[Dict[str, Any]]:
    area, perim, src, assumed = _rect_area_and_perim(params, default_area=75.0)
    old_manto = _bool_param(params.get("has_old_membrane"), False)
    thick_mm = int(_pos(params.get("membrane_thickness_mm"), 4.0)[0])

    items: List[Dict[str, Any]] = []
    if old_manto:
        items.append(_item("E1", "OBRAS PRELIMINARES", "REMOCION Y DEMOLICION A MANO DE MANTO ASFALTICO EN IMPERMEABILIZACION DE TECHOS", "m2", area, f"{src} = {area:.2f} m²", "Retiro de manto asfáltico deteriorado", preferred_codes=["EOP150", "B01090"], quantity_estimated=assumed))
        if include_comp:
            trips = max(1.0, round(area / 45.0, 0))
            items.append(_item("E9", "TRANSPORTES", "TRANSPORTE Y BOTE DE ESCOMBROS EN CAMION TIPO 350", "vje", trips, f"{area:.2f} m² / 45 m² por viaje = {trips:g} vje", "Retiro de manto demolido", preferred_codes=["EOP245", "V02607"], quantity_estimated=True, is_complementary=True))
    items.extend([
        _item("E4", "OBRAS ARQUITECTONICAS", "IMPRIMACION ASFALTICA EMPLEANDO MATERIAL TIPO RC-250", "m2", area, f"{src} = {area:.2f} m²", "Puente de adherencia asfáltico sobre losa limpia", preferred_codes=["M803300000", "CPA003", "CPA019"], quantity_estimated=assumed),
        _item("E4", "OBRAS ARQUITECTONICAS", f"CAPA IMPERMEABILIZANTE EN LOSAS O PLACAS HORIZONTALES CON MANTO ASFALTICO DE ESPESOR {thick_mm} MM", "m2", area, f"{src} = {area:.2f} m²", "Membrana impermeable termoadherida", preferred_codes=["EAI014", "EAI078", "B04006"], quantity_estimated=assumed),
        _item("E4", "OBRAS ARQUITECTONICAS", "PINTURA ALUMINIZADA PROTECTORA EN IMPERMEABILIZACION DE TECHOS", "m2", area, f"{src} = {area:.2f} m²", "Acabado reflectivo UV sobre manto asfáltico (S/C Motor V4 si no existe en catálogo)", preferred_codes=[], quantity_estimated=assumed, is_complementary=True),
    ])
    if perim > 0 and include_comp:
        items.append(_item("E4", "OBRAS ARQUITECTONICAS", "REMATE Y FLASHING PERIMETRAL CON MANTO ASFALTICO EN ANTEPECHOS", "m", perim, f"Perímetro = {perim:.2f} ml", "Sellado en encuentros verticales/parapetos (S/C Motor V4 si no existe en catálogo)", preferred_codes=[], quantity_estimated=True, is_complementary=True))
    return items


def _expand_techo_metalico(params: Dict[str, Any], _wt: str, include_comp: bool) -> List[Dict[str, Any]]:
    area, perim, src, assumed = _rect_area_and_perim(params, default_area=50.0)
    ratio, r_est = _pos(params.get("purlin_ratio_kg_m2"), 16.0)
    roof_raw = str(params.get("roof_type") or "acerolit").lower()
    is_acerolit = "acerolit" in roof_raw
    roof_desc = (
        "SUMINISTRO, TRANSPORTE Y COLOCACION DE LAMINAS DE ACEROLIT PARA TECHOS"
        if is_acerolit
        else "SUMINISTRO, TRANSPORTE Y COLOCACION DE LAMINAS DE ACERO GALVANIZADO PARA CUBIERTAS DE TECHOS"
    )
    pref_roof = ["EEM714", "EEM114"] if is_acerolit else ["EAV015"]
    steel_kg = area * ratio
    items = [
        _item("E3", "ESTRUCTURAS", "SUMINISTRO, CONFECCION Y COLOCACION EN ESTRUCTURAS METALICAS DE CORREAS SIMPLES", "kgf", steel_kg, f"{area:.2f} m² × {ratio:g} kgf/m²{' [supuesto]' if r_est else ''} = {steel_kg:.2f} kgf", "Estructura portante de cubierta metálica", preferred_codes=["EAR050", "EEM006"], quantity_estimated=(assumed or r_est)),
        _item("E4", "OBRAS ARQUITECTONICAS", "FONDO ANTICORROSIVO PARA ELEMENTOS Y ESTRUCTURAS METALICAS", "m2", area * 0.40, f"Superficie desarrollada est. = {area * 0.40:.2f} m²", "Protección anticorrosiva de correas", preferred_codes=["59FDD55D", "M464000001"], quantity_estimated=True, is_complementary=True),
        _item("E4", "OBRAS ARQUITECTONICAS", roof_desc, "m2", area, f"{src} = {area:.2f} m²", "Cubierta metálica de techo", preferred_codes=pref_roof, quantity_estimated=assumed),
    ]
    if include_comp:
        ridge_len = round(math.sqrt(area), 2)
        items.append(_item("E4", "OBRAS ARQUITECTONICAS", "SUMINISTRO, TRANSPORTE Y COLOCACION DE CANAL DE AGUA DE LLUVIA", "m", ridge_len, f"Long. est. = {ridge_len:.2f} ml (perím {perim:g})", "Canal/remate de drenaje de techo", preferred_codes=["EST077", "B03016"], quantity_estimated=True, is_complementary=True))
    return items


def _expand_herreria(params: Dict[str, Any], _wt: str, include_comp: bool) -> List[Dict[str, Any]]:
    area, _, src, assumed = _rect_area_and_perim(params, default_area=8.0)
    elem = str(params.get("element") or "reja").strip().upper()
    is_porton = "PORTON" in elem
    desc_base = (
        "SUMINISTRO, TRANSPORTE Y COLOCACION DE PORTONES DE PERFILES DE HIERRO"
        if is_porton
        else 'S/I DE REJA METALICA DE SEGURIDAD CON CABILLAS DE 1/2"'
    )
    pref_item = ["M437013214"] if is_porton else ["B03025"]
    items = [
        _item("E4", "OBRAS ARQUITECTONICAS", desc_base, "m2", area, f"{src} = {area:.2f} m²", "Herrería metálica soldada e instalada", preferred_codes=pref_item, quantity_estimated=assumed),
    ]
    if include_comp:
        items.append(_item("E4", "OBRAS ARQUITECTONICAS", "FONDO ANTICORROSIVO PARA ELEMENTOS Y ESTRUCTURAS METALICAS", "m2", area * 2.0, f"{area:.2f} m² × 2 caras = {area * 2:.2f} m²", "Protección anticorrosiva", preferred_codes=["59FDD55D", "M464000001"], quantity_estimated=assumed, is_complementary=True))
    items.append(_item("E4", "OBRAS ARQUITECTONICAS", "PINTURA DE ESMALTE EN BARANDAS Y REJAS METALICAS", "m2", area * 2.0, f"{area:.2f} m² × 2 caras = {area * 2:.2f} m²", "Acabado final en esmalte", preferred_codes=["EAP063", "EAP041"], quantity_estimated=assumed))
    return items


def _expand_bano_completo(params: Dict[str, Any], wt: str, include_comp: bool) -> List[Dict[str, Any]]:
    floor_a, f_est = _pos(params.get("floor_area_m2") or params.get("area_m2"), 4.5)
    wall_a, w_est = _pos(params.get("wall_tile_area_m2"), round(math.sqrt(floor_a) * 4.0 * 2.2, 2))
    wp = int(_pos(params.get("water_points"), 4.0)[0])
    dp = int(_pos(params.get("drain_points"), 4.0)[0])
    wc = int(_nonneg(params.get("wc_count"), 1.0))
    sink = int(_nonneg(params.get("sink_count"), 1.0))
    has_demo = _bool_param(params.get("has_demolition"), wt == "rehab")

    items: List[Dict[str, Any]] = []
    if has_demo:
        items.append(_item("E1", "OBRAS PRELIMINARES", "DEMOLICION A MANO DE CERAMICA EN PISO Y PAREDES", "m2", floor_a + wall_a, f"Piso({floor_a:g}) + Paredes({wall_a:g}) = {floor_a + wall_a:.2f} m²", "Demolición de revestimientos viejos", preferred_codes=["9353853F", "B01008"], quantity_estimated=(f_est or w_est)))
        items.append(_item("E1", "OBRAS PRELIMINARES", "REMOCION DE POCETAS / W.C. INCLUYE TAPON HG", "pza", max(1, wc + sink), f"{max(1, wc + sink)} pza", "Desmontaje de piezas sanitarias existentes", preferred_codes=["EOP212"], quantity_estimated=False))
        if include_comp:
            items.append(_item("E9", "TRANSPORTES", "TRANSPORTE Y BOTE DE ESCOMBROS EN CAMION TIPO 350", "vje", 1.0, "1 vje estimado de remodelación baño", "Retiro de escombros de baño", preferred_codes=["EOP245", "V02607"], quantity_estimated=True, is_complementary=True))
    items.extend([
        _item("E6", "INSTALACIONES SANITARIAS", 'PUNTOS DE AGUAS BLANCAS DE PVC DIAMETRO 1/2" AMBIENTE INTERIOR', "pto", wp, f"{wp} pto", "Alimentación agua fría/caliente para piezas", preferred_codes=["LIG058", "ESP043"], quantity_estimated=False),
        _item("E6", "INSTALACIONES SANITARIAS", 'PUNTOS DE AGUAS RESIDUALES/NEGRAS DE PVC DIAMETRO 2"', "pto", dp, f"{dp} pto", "Desagües y ventilación sanitaria", preferred_codes=["B12029", "B12033"], quantity_estimated=False),
        _item("E4", "OBRAS ARQUITECTONICAS", "IMPERMEABILIZACION DE PISO DE DUCHA Y AREA HUMEDA DE BAÑO", "m2", floor_a, f"{floor_a:.2f} m²", "Prevención de filtraciones en losa de baño (Motor V4 si no existe en catálogo)", preferred_codes=[], quantity_estimated=f_est, is_complementary=True),
        _item("E4", "OBRAS ARQUITECTONICAS", "CONSTRUCCION DE REVESTIMIENTO DE PISOS CON BALDOSAS DE CERAMICA NACIONAL", "m2", floor_a, f"Piso={floor_a:g} m²", "Cerámica en piso de baño", preferred_codes=["M414094050", "EAZ001"], quantity_estimated=f_est),
        _item("E4", "OBRAS ARQUITECTONICAS", "CONSTRUCCION DE REVESTIMIENTO INTERIOR EN PAREDES CON BALDOSAS DE CERAMICA NACIONAL", "m2", wall_a, f"Paredes={wall_a:g} m²", "Cerámica en paredes de baño", preferred_codes=["M412110007", "EAZ010"], quantity_estimated=w_est),
    ])
    if wc > 0:
        items.append(_item("E6", "INSTALACIONES SANITARIAS", "SUMINISTRO E INSTALACION DE WC (POCETA) INCLUYE GRIFERIA", "pza", wc, f"{wc} pza", "Instalación de inodoro", preferred_codes=["ESA082", "ESA083"], quantity_estimated=False))
    if sink > 0:
        items.append(_item("E6", "INSTALACIONES SANITARIAS", "COLOCACION DE LAVAMANOS CON PEDESTAL Y GRIFERIA", "pza", sink, f"{sink} pza", "Instalación de lavamanos", preferred_codes=["708357CB", "M661224111"], quantity_estimated=False))
    return items


def _expand_electrico(params: Dict[str, Any], _wt: str, include_comp: bool) -> List[Dict[str, Any]]:
    lights = int(_pos(params.get("light_points"), 4.0)[0])
    outlets = int(_pos(params.get("outlet_points"), 4.0)[0])
    panels = int(_nonneg(params.get("panel_count"), 1.0))
    items = [
        _item("E5", "INSTALACIONES ELECTRICAS", "I.E. CONSTRUCCION DE PUNTO PARA ILUMINACION CON TUBERIA PVC", "pto", lights, f"{lights} pto", "Canalización, cableado y punto de luminaria/interruptor", preferred_codes=["EIL039", "EIL040"], quantity_estimated=False),
        _item("E5", "INSTALACIONES ELECTRICAS", "PUNTO EN PARED DE BLOQUE PARA TOMACORRIENTE DOBLE", "pto", outlets, f"{outlets} pto", "Canalización, cableado y toma eléctrica", preferred_codes=["EIP036", "EIP037"], quantity_estimated=False),
    ]
    if panels > 0:
        items.append(_item("E5", "INSTALACIONES ELECTRICAS", "S/I DE TABLERO ELECTRICO T-P1 CON BREAKERS", "und", panels, f"{panels} und", "Centro de carga y protecciones termomagnéticas", preferred_codes=["B11123"], quantity_estimated=False))
    if include_comp:
        ml_est = (lights + outlets) * 3.0
        items.append(_item("E4", "OBRAS ARQUITECTONICAS", "RANURADO A MANO EN PARED DE BLOQUES O FRISO INTERIOR", "m", ml_est, f"({lights}+{outlets}) ptos × 3 m = {ml_est:.2f} ml", "Regateo en mampostería", preferred_codes=["FE717D99", "C395A2CD"], quantity_estimated=True, is_complementary=True))
    return items


def _expand_demol_excav_bote(params: Dict[str, Any], _wt: str, _comp: bool) -> List[Dict[str, Any]]:
    vol_raw = params.get("volume_m3") or params.get("volume_bank_m3")
    bulking = float(_pos(params.get("bulking_factor"), 1.30)[0])
    is_excav = "excav" in str(params.get("action") or "").lower()
    if vol_raw:
        vol_bank, v_est = _pos(vol_raw, 10.0)
        calc = f"V_banco={vol_bank:g} m³"
        first_item = _item(
            "E2" if is_excav else "E1",
            "MOVIMIENTO DE TIERRA" if is_excav else "OBRAS PRELIMINARES",
            "EXCAVACION EN TIERRA A MANO PARA ASIENTO DE FUNDACIONES, ZANJAS, ETC." if is_excav else "DEMOLICION DE ELEMENTOS DE CONCRETO A MANO",
            "m3", vol_bank, calc, "Corte/excavación o demolición en volumen",
            preferred_codes=["M311110150"] if is_excav else ["EOP033"],
            quantity_estimated=v_est,
        )
    else:
        area, _, src, a_est = _rect_area_and_perim(params, default_area=20.0)
        thick, t_est = _pos(params.get("thickness_m"), 0.10)
        vol_bank = area * thick
        first_item = _item(
            "E1", "OBRAS PRELIMINARES", "DEMOLICION DE SOBRE PISOS DE CONCRETO HASTA 10 CM",
            "m2", area, f"{src} = {area:.2f} m²", "Demolición superficial medida por área",
            preferred_codes=["EOP295", "9353853F"],
            quantity_estimated=a_est,
        )
        v_est = a_est or t_est
    vol_loose = vol_bank * bulking
    return [
        first_item,
        _item("E2", "MOVIMIENTO DE TIERRA", "CARGA A MANO DE MATERIAL PROVENIENTE DE LAS DEMOLICIONES O PREPARACION DEL SITIO", "m3", vol_loose, f"{vol_bank:.2f} m³ × {bulking:g} esponjamiento = {vol_loose:.2f} m³", "Carga del material suelto", preferred_codes=["M136010000", "EOP001"], quantity_estimated=v_est),
        _item("E9", "TRANSPORTES", "TRANSPORTE Y BOTE DE ESCOMBROS HASTA 50 KMS", "m3", vol_loose, f"{vol_loose:.2f} m³ sueltos", "Acarreo y bote en botadero autorizado", preferred_codes=["V27E22", "V02003", "TOR322"], quantity_estimated=v_est),
    ]


def _expand_pisos_modernos(params: Dict[str, Any], wt: str, include_comp: bool) -> List[Dict[str, Any]]:
    area, perim, src, assumed = _rect_area_and_perim(params, default_area=35.0)
    sys_name = str(params.get("system") or "microcemento").strip().upper()
    has_demo = _bool_param(params.get("has_demolition"), wt == "rehab")
    items: List[Dict[str, Any]] = []
    if has_demo:
        items.append(_item("E1", "OBRAS PRELIMINARES", "DEMOLICION A MANO DE CERAMICA EN PISO", "m2", area, f"{src} = {area:.2f} m²", "Retiro de piso existente", preferred_codes=["9353853F", "B01008"], quantity_estimated=assumed))
        if include_comp:
            items.append(_item("E9", "TRANSPORTES", "CARGA A MANO DE MATERIAL PROVENIENTE DE LAS DEMOLICIONES", "m3", area * 0.04 * 1.30, f"{area:.2f} m² × 0.04m × 1.30 = {area * 0.052:.2f} m³", "Carga y retiro de escombros", preferred_codes=["M136010000", "EOP001"], quantity_estimated=assumed, is_complementary=True))
    items.append(_item("E4", "OBRAS ARQUITECTONICAS", "PREPARACION DE PISO BASE CON NIVELACION Y MORTERO AUTONIVELANTE", "m2", area, f"{src} = {area:.2f} m²", "Regularización y planimetría exigida por revestimientos modernos", preferred_codes=["V08003"], quantity_estimated=assumed))
    if "EPOX" in sys_name:
        items.append(_item("E4", "OBRAS ARQUITECTONICAS", "S/A DE PINTURA EPOXICA EN PISOS", "m2", area, f"{src} = {area:.2f} m²", "Sistema epóxico continuo en piso", preferred_codes=["B10011"], quantity_estimated=assumed))
    elif any(k in sys_name for k in ("FLOT", "LAMIN")):
        items.append(_item("E4", "OBRAS ARQUITECTONICAS", "REVESTIMIENTO DE PISOS CON LAMINADO FLOTANTE MDF ACABADO DE MADERA", "m2", area, f"{src} = {area:.2f} m²", "Piso flotante MDF", preferred_codes=["EAM016"], quantity_estimated=assumed))
        items.append(_item("E4", "OBRAS ARQUITECTONICAS", "RODAPIE PARA LAMINADO FLOTANTE MDF ACABADO DE MADERA", "m2", round(perim * 0.10, 2), f"Perím({perim:.2f}m) × h=0.10m = {perim * 0.10:.2f} m²", "Remate perimetral piso laminado", preferred_codes=["EAM018"], quantity_estimated=True, is_complementary=True))
    elif any(k in sys_name for k in ("SPC", "VINIL")):
        items.append(_item("E4", "OBRAS ARQUITECTONICAS", "REVESTIMIENTO DE PISOS EN VINIL SPC CON MANTA ACUSTICA INCLUIDA", "m2", area, f"{src} = {area:.2f} m²", "Sistema moderno SPC (S/C Motor V4 si no existe en catálogo)", preferred_codes=[], quantity_estimated=assumed))
        items.append(_item("E4", "OBRAS ARQUITECTONICAS", "RODAPIE Y PERFILES DE TRANSICION PARA PISO SPC", "m", perim, f"Perímetro = {perim:.2f} ml", "Remate perimetral", preferred_codes=["B06033"], quantity_estimated=True, is_complementary=True))
    else:
        items.append(_item("E4", "OBRAS ARQUITECTONICAS", f"REVESTIMIENTO DECORATIVO DE PISOS EN {sys_name} INCLUYE PUENTE DE ADHERENCIA Y SELLADOR POLIURETANICO", "m2", area, f"{src} = {area:.2f} m²", "Sistema de piso moderno (S/C Motor V4 si no existe en catálogo)", preferred_codes=[], quantity_estimated=assumed))
    return items


def _expand_sanitarias_ppr(params: Dict[str, Any], wt: str, include_comp: bool) -> List[Dict[str, Any]]:
    length, l_est = _pos(params.get("length_m"), 20.0)
    diam_mm = int(_pos(params.get("diameter_mm"), 20.0)[0])
    valves = int(_nonneg(params.get("valves_count"), 2.0))
    embedded = _bool_param(params.get("embedded_masonry"), True)

    items: List[Dict[str, Any]] = []
    if embedded and wt == "rehab":
        items.append(_item("E4", "OBRAS ARQUITECTONICAS", "RANURADO A MANO EN FRISO INTERIOR EN PARED PARA TUBERIA", "m", length, f"Long.={length:.2f} ml", "Regateo para empotramiento de tubería PPR", preferred_codes=["FE717D99", "C395A2CD"], quantity_estimated=l_est, is_complementary=True))
    pref_pipe = ["EST252"] if diam_mm >= 63 else ["EST253"]
    pref_valve = ["EST111"] if diam_mm >= 32 else ["EST110"]
    items.append(_item("E6", "INSTALACIONES SANITARIAS", f"TUBERIA DE AGUAS CLARAS DE PLASTICO POLIPROPILENO, DIAMETRO {diam_mm} MM, SOLDADA MEDIANTE PROCESO DE TERMOFUSION", "m", length, f"Long.={length:.2f} ml", "Red de agua potable PPR por termofusión", preferred_codes=pref_pipe, quantity_estimated=l_est))
    if valves > 0:
        items.append(_item("E6", "INSTALACIONES SANITARIAS", f"S/I DE LLAVE ESFERICA TERMOFUSION DOBLE UNION D={max(25, diam_mm)} MM", "pza", valves, f"{valves} pza", "Válvulas de control por termofusión", preferred_codes=pref_valve, quantity_estimated=False))
    if include_comp:
        items.append(_item("E6", "INSTALACIONES SANITARIAS", "PRUEBA HIDROSTATICA PARA TUBERIA DE AGUAS CLARAS EN EDIFICACIONES", "m", length, f"Long.={length:.2f} ml", "Verificación de uniones termofusionadas (unidad normativa m)", preferred_codes=["EST485"], quantity_estimated=l_est, is_complementary=True))
    return items


def _expand_muro_contencion(params: Dict[str, Any], _wt: str, include_comp: bool) -> List[Dict[str, Any]]:
    length, l_est = _pos(params.get("length_m"), 10.0)
    height, h_est = _pos(params.get("height_m"), 2.5)
    width, w_est = _pos(params.get("avg_width_m") or params.get("width_m"), 1.0)
    kind = str(params.get("wall_kind") or "gavion").strip().lower()
    assumed = any([l_est, h_est, w_est])

    vol = length * height * width
    exc_vol = length * (width + 0.4) * 0.60
    geotextile_area = length * (height + width + 0.5)
    backfill_vol = max(0.5, length * height * 0.50)

    items = [
        _item("E2", "MOVIMIENTO DE TIERRA", "EXCAVACION PARA ESTRUCTURAS Y ASIENTO DE MURO DE CONTENCION", "m3", exc_vol, f"{length:g}×{width+0.4:g}×0.60m = {exc_vol:.2f} m³", "Caja de cimentación/desplante del muro", preferred_codes=["M311110300", "025BA28F"], quantity_estimated=assumed),
        _item("E2", "MOVIMIENTO DE TIERRA", "SUMINISTRO, TRANSPORTE Y COLOCACION A MANO DE MEMBRANA SINTETICA PERMEABLE (GEOTEXTIL)", "m2", geotextile_area, f"{length:g}×(h+b+0.5) = {geotextile_area:.2f} m²", "Filtro geotextil en base y trasdós contra finos", preferred_codes=["CBA048", "CBA046"], quantity_estimated=assumed),
    ]
    if "gavion" in kind or "gavión" in kind:
        items.append(_item("E3", "ESTRUCTURAS", "CONSTRUCCION DE ENGAVIONADO RECTANGULAR (200x100x100), CON MALLA GALVANIZADA DOBLE TORSION", "m3", vol, f"{length:g}×{height:g}×{width:g}m = {vol:.2f} m³", "Cestas de gavión armadas, rellenas con piedra bruta y cosidas", preferred_codes=["31F073EE", "58693840", "4D5FCF19"], quantity_estimated=assumed))
    else:
        form_area = length * height * 2.0
        items.append(_item("E3", "ESTRUCTURAS", "ENCOFRADO DE MADERA, TIPO RECTO, ACABADO CORRIENTE, EN MUROS DE CONTENCION Y ESTRIBOS", "m2", form_area, f"{length:g}×{height:g}×2 caras = {form_area:.2f} m²", "Encofrado de ambas caras del muro", preferred_codes=["CEN007", "E2839A65"], quantity_estimated=assumed))
        if "armad" in kind:
            steel_kg = vol * 95.0
            items.append(_item("E3", "ESTRUCTURAS", "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2", "kgf", steel_kg, f"{vol:.2f} m³ × 95 kgf/m³ = {steel_kg:.2f} kgf", "Armadura estructural del muro de contención", preferred_codes=["M802111210", "U723110210", "CAR004"], quantity_estimated=True))
            items.append(_item("E3", "ESTRUCTURAS", "CONCRETO DE Fc 250 kgf/cm2 PARA MUROS DE CONTENCION", "m3", vol, f"{length:g}×{height:g}×{width:g}m = {vol:.2f} m³", "Concreto estructural en pantalla/zapata", preferred_codes=["M325000125", "CCS084"], quantity_estimated=assumed))
        else:
            items.append(_item("E3", "ESTRUCTURAS", "CONSTRUCCION DE MUROS DE SOSTENIMIENTO DE CONCRETO CICLOPEO DE RCC 100 KG/CM2", "m3", vol, f"{length:g}×{height:g}×{width:g}m = {vol:.2f} m³", "Muro de gravedad en concreto ciclópeo + piedra", preferred_codes=["CCS084", "INI009"], quantity_estimated=assumed))
    if include_comp:
        items.append(_item("E2", "MOVIMIENTO DE TIERRA", "COMPACTACION DE RELLENO CON MATERIAL PROVENIENTE DE EXCAVACION EN ZANJAS", "m3", backfill_vol, f"Estimado trasdós = {backfill_vol:.2f} m³", "Relleno drenante detrás del muro", preferred_codes=["V02002", "HCO061"], quantity_estimated=True, is_complementary=True))
    return items


def _expand_vialidad(params: Dict[str, Any], _wt: str, include_comp: bool) -> List[Dict[str, Any]]:
    area, _, src, assumed = _rect_area_and_perim(params, default_area=500.0)
    thick_cm, t_est = _pos(params.get("thickness_cm"), 5.0)
    has_milling = _bool_param(params.get("has_milling"), True)
    milling_cm = float(_pos(params.get("milling_cm"), thick_cm)[0])
    has_striping = _bool_param(params.get("has_striping"), include_comp)

    tonf = area * (thick_cm / 100.0) * 2.38
    items: List[Dict[str, Any]] = []
    if has_milling:
        cmxm2 = area * milling_cm
        waste_m3 = area * (milling_cm / 100.0) * 1.30
        items.append(_item("E1", "OBRAS PRELIMINARES VIALES", "ESCARIFICACION Y CARGA DE CARPETA ASFALTICA, MEDIANTE EL USO DE PERFILADORA DE ASFALTO", "cmxm2", cmxm2, f"{area:.2f} m² × {milling_cm:g} cm = {cmxm2:.2f} cmxm2", "Fresado/escarificación de carpeta asfáltica deteriorada (unidad COVENIN cm×m²)", preferred_codes=["COP045", "COP046"], quantity_estimated=(assumed or t_est)))
        if include_comp:
            items.append(_item("E9", "TRANSPORTES", "TRANSPORTE Y BOTE DE ESCOMBROS HASTA 50 KMS", "m3", waste_m3, f"{area:.2f} m² × {milling_cm/100:.3f}m × 1.30 = {waste_m3:.2f} m³", "Bote de fresado asfáltico", preferred_codes=["V27E22", "V02003"], quantity_estimated=True, is_complementary=True))
    items.extend([
        _item("E8", "VIALIDAD Y PAVIMENTACION", "RIEGO DE ADHERENCIA EMPLEANDO MATERIAL ASFALTICO TIPO, INCLUYENDO LOS MATERIALES", "m2", area, f"{src} = {area:.2f} m²", "Liga asfáltica previa al tendido", preferred_codes=["U732000000", "CPA021", "M803200000"], quantity_estimated=assumed),
        _item("E8", "VIALIDAD Y PAVIMENTACION", "PAVIMENTO DE CONCRETO ASFALTICO EN CALIENTE TIPO III, CON AGREGADOS PROCEDENTES DE EXPLOTACION", "tonf", tonf, f"{area:.2f} m² × {thick_cm/100:g}m × 2.38 tonf/m³ = {tonf:.2f} tonf", "Tendido y compactación de mezcla asfáltica en caliente", preferred_codes=["CPA002", "CPA076"], quantity_estimated=(assumed or t_est)),
    ])
    if has_striping:
        strip_m = max(10.0, round(area / 6.0, 2))
        items.append(_item("E8", "VIALIDAD Y PAVIMENTACION", "DEMARCACION DE BROCALES / LINEAS CON PINTURA DE TRAFICO", "m", strip_m, f"Estimado longitudinal s/ {area:.2f} m² = {strip_m:.2f} ml", "Señalización vial post-repavimentación", preferred_codes=["CP1826", "CDE014", "CDE017"], quantity_estimated=True, is_complementary=True))
    return items


def _expand_alcantarilla(params: Dict[str, Any], _wt: str, include_comp: bool) -> List[Dict[str, Any]]:
    length, l_est = _pos(params.get("length_m"), 10.0)
    diam_m, d_est = _pos(params.get("diameter_m"), 0.90)
    headwalls = int(_pos(params.get("headwall_count"), 2.0)[0])
    assumed = l_est or d_est

    trench_w = diam_m + 0.80
    trench_d = diam_m + 0.80
    exc_vol = length * trench_w * trench_d + headwalls * 2.5
    bed_vol = length * trench_w * 0.15

    hw_h = diam_m + 0.70
    hw_w = diam_m * 2.4 + 0.80
    hw_conc = headwalls * max(1.2, hw_w * hw_h * 0.30)
    hw_form = headwalls * max(4.0, hw_w * hw_h * 2.0)
    hw_steel = hw_conc * 85.0
    backfill_vol = max(1.0, exc_vol - bed_vol - (length * math.pi * (diam_m / 2.0) ** 2))
    waste_vol = max(0.5, exc_vol - backfill_vol) * 1.30

    diam_txt = f"{diam_m:.2f}".replace(".", ",")
    pref_pipe = ["869E5435", "56DFC53B"] if diam_m < 1.05 else ["00AE2CB8"]
    items = [
        _item("E2", "MOVIMIENTO DE TIERRA", "EXCAVACION EN TIERRA A MANO PARA ASIENTO DE FUNDACIONES, ZANJAS, ETC.", "m3", exc_vol, f"{length:g}×{trench_w:g}×{trench_d:g}m + cabezales = {exc_vol:.2f} m³", "Excavación para cruce y fundaciones de cabezales", preferred_codes=["M311110300", "0283F67C"], quantity_estimated=assumed),
        _item("E3", "ESTRUCTURAS", "PREPARACION Y VACIADO DE CONCRETO POBRE PARA ASIENTO Y/O NIVELACION DE FUNDACIONES", "m3", bed_vol, f"{length:g}×{trench_w:g}×0.15m = {bed_vol:.2f} m³", "Cama de apoyo nivelada para tubería", preferred_codes=["V27E27", "ECS200"], quantity_estimated=assumed),
        _item("E8", "DRENAJES Y ALCANTARILLAS", f"SUMINISTRO Y COLOCACION DE ALCANTARILLAS TUBULARES DE CONCRETO {diam_txt}M DE DIAMETRO", "m", length, f"Long.={length:.2f} ml (Ø={diam_m:g} m)", "Tubería de drenaje transversal", preferred_codes=pref_pipe, quantity_estimated=l_est),
        _item("E3", "ESTRUCTURAS", "ENCOFRADO DE MADERA TIPO RECTO, ACABADO CORRIENTE EN CABEZALES DE ALCANTARILLAS", "m2", hw_form, f"{headwalls} cabezales × ({hw_w:g}×{hw_h:g}m×2) = {hw_form:.2f} m²", "Encofrado de cabezales y aletas", preferred_codes=["21EB9CF9", "CEN003"], quantity_estimated=assumed),
        _item("E3", "ESTRUCTURAS", "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2", "kgf", hw_steel, f"{hw_conc:.2f} m³ × 85 kgf/m³ = {hw_steel:.2f} kgf", "Acero estructural de cabezales y dentellón", preferred_codes=["M802111210", "U723110210", "CAR004"], quantity_estimated=True),
        _item("E3", "ESTRUCTURAS", "CONCRETO DE RCC-210 KGF/CM2 A LOS 28 DIAS PARA LA CONSTRUCCION DE CABEZALES DE ALCANTARILLAS", "m3", hw_conc, f"{headwalls} cabezales (aprox {hw_w:g}×{hw_h:g}×0.30m) = {hw_conc:.2f} m³", "Muros cabezales de entrada y salida", preferred_codes=["2801CAEA", "CP1476"], quantity_estimated=assumed),
        _item("E2", "MOVIMIENTO DE TIERRA", "COMPACTACION DE RELLENO CON MATERIAL PROVENIENTE DE EXCAVACION EN ZANJAS", "m3", backfill_vol, f"Exc({exc_vol:.2f}) - volumen tubo/lecho = {backfill_vol:.2f} m³", "Relleno compactado sobre el conducto", preferred_codes=["V02002", "HCO061"], quantity_estimated=assumed, is_complementary=True),
    ]
    if include_comp:
        items.append(_item("E9", "TRANSPORTES", "CARGA A MANO Y BOTE DE MATERIAL PROVENIENTE DE LAS EXCAVACIONES", "m3", waste_vol, f"Vol desalojado × 1.30 = {waste_vol:.2f} m³", "Retiro de material sobrante", preferred_codes=["EMT022", "CMT073", "V27E22"], quantity_estimated=True, is_complementary=True))
    return items


def _expand_aceras_brocales(params: Dict[str, Any], _wt: str, include_comp: bool) -> List[Dict[str, Any]]:
    length, l_est = _pos(params.get("length_m"), 20.0)
    width, w_est = _pos(params.get("sidewalk_width_m") or params.get("width_m"), 1.20)
    thick, t_est = _pos(params.get("sidewalk_thickness_m"), 0.10)
    inc_curb = _bool_param(params.get("include_curb"), True)
    inc_sw = _bool_param(params.get("include_sidewalk"), True)
    assumed = l_est or w_est or t_est

    sw_area = (length * width) if inc_sw else 0.0
    sw_vol = sw_area * thick
    curb_vol = (length * 0.065) if inc_curb else 0.0
    total_conc = sw_vol + curb_vol
    form_area = (length * 0.45 if inc_curb else 0.0) + (length * thick if inc_sw else 0.0)
    exc_vol = length * (width if inc_sw else 0.35) * 0.20

    items = [
        _item("E2", "MOVIMIENTO DE TIERRA", "EXCAVACION EN TIERRA A MANO PARA ASIENTO DE FUNDACIONES, ZANJAS, ETC.", "m3", exc_vol, f"{length:g} ml × {width if inc_sw else 0.35:g}m × 0.20m = {exc_vol:.2f} m³", "Corte de caja y preparación de base", preferred_codes=["M311110150", "77F2063D"], quantity_estimated=assumed),
        _item("E8", "ACERAS, BROCALES Y CUNETAS", "ENCOFRADO DE MADERA TIPO RECTO, ACABADO CORRIENTE, EN BROCALES, CUNETAS Y ACERAS", "m2", form_area, f"Caras de brocal y bordes en {length:g} ml = {form_area:.2f} m²", "Encofrado lateral de brocales y aceras", preferred_codes=["CEN008", "44AF764B"], quantity_estimated=assumed),
        _item("E8", "ACERAS, BROCALES Y CUNETAS", "CONCRETO DE F'C 210 KGF/CM2 A LOS 28 DIAS, PARA LA CONSTRUCCION DE ACERAS Y CUNETAS", "m3", total_conc, f"Acera({sw_vol:.2f}) + Brocal({curb_vol:.2f}) = {total_conc:.2f} m³", "Vaciado y acabado escobillado de aceras/brocales", preferred_codes=["EBR002", "ECS133"], quantity_estimated=assumed),
    ]
    if inc_sw and include_comp:
        mesh_kg = sw_area * 2.2
        items.append(_item("E3", "ESTRUCTURAS", "SUMINISTRO, PREPARACION Y COLOCACION DE MALLA SOLDADA DE ACERO DE REFUERZO", "kgf", mesh_kg, f"{sw_area:.2f} m² × 2.2 kgf/m² = {mesh_kg:.2f} kgf", "Refuerzo contra retracción en losa de acera", preferred_codes=["U723200210", "EAR009", "EAR025"], quantity_estimated=True, is_complementary=True))
    return items


def _expand_reparacion_estructural(params: Dict[str, Any], _wt: str, include_comp: bool) -> List[Dict[str, Any]]:
    area, _, src, assumed = _rect_area_and_perim(params, default_area=12.0)
    thick_cm, _ = _pos(params.get("thickness_cm"), 4.0)
    shoring = _bool_param(params.get("shoring"), True)
    extra_steel = _nonneg(params.get("extra_steel_kgf"), 0.0)
    include_frp = _bool_param(params.get("include_frp"), False)

    items: List[Dict[str, Any]] = []
    if shoring:
        items.append(_item("E3", "ESTRUCTURAS", "APUNTALAMIENTO Y SOSTENIMIENTO DE ELEMENTOS ESTRUCTURALES DURANTE SU REPARACION", "m2", area, f"{src} = {area:.2f} m²", "Sostenimiento temporal de seguridad antes de demoler concreto", preferred_codes=["GEL001", "EEN001"], quantity_estimated=assumed))
    items.extend([
        _item("E1", "OBRAS PRELIMINARES", "REPICADO Y DEMOLICION DE CONCRETO DETERIORADO EN ELEMENTOS ESTRUCTURALES", "m2", area, f"{src} (prof ~{thick_cm:g} cm) = {area:.2f} m²", "Saneamiento hasta concreto sano", preferred_codes=["B05003", "EOP085"], quantity_estimated=assumed),
        _item("E4", "OBRAS ARQUITECTONICAS", "TRATAMIENTO ANTICORROSIVO CON CONVERTIDOR DE OXIDO EN ELEMENTOS METALICOS", "m2", area, f"{src} = {area:.2f} m²", "Limpieza y pasivación de acero de refuerzo expuesto", preferred_codes=["EAP049"], quantity_estimated=assumed),
    ])
    if extra_steel > 0:
        items.append(_item("E3", "ESTRUCTURAS", "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2", "kgf", extra_steel, f"Dato directo = {extra_steel:.2f} kgf", "Reposición de sección de acero corroído", preferred_codes=["M802111210", "U723110210", "CAR004"], quantity_estimated=False))
    items.extend([
        _item("E3", "ESTRUCTURAS", "APLICACION DE PUENTE DE ADHERENCIA EPOXICO EN CONCRETO ESTRUCTURAL", "m2", area, f"{src} = {area:.2f} m²", "Adherencia monolítica epóxica (S/C Motor V4)", preferred_codes=[], quantity_estimated=assumed),
        _item("E3", "ESTRUCTURAS", f"REPOSICION DE RECUBRIMIENTO CON MORTERO ESTRUCTURAL DE ALTA RESISTENCIA (E={thick_cm:g} CM)", "m2", area, f"{src} (e={thick_cm:g} cm) = {area:.2f} m²", "Mortero tixotrópico de reparación estructural (S/C Motor V4)", preferred_codes=[], quantity_estimated=assumed),
    ])
    if include_frp:
        items.append(_item("E3", "ESTRUCTURAS", "REFORZAMIENTO ESTRUCTURAL CON LAMINAS DE FIBRA DE CARBONO (FRP) Y RESINA EPOXICA", "m2", area, f"{src} = {area:.2f} m²", "Refuerzo externo con fibra de carbono FRP (S/C Motor V4)", preferred_codes=[], quantity_estimated=assumed))
    if include_comp:
        debris = area * (thick_cm / 100.0) * 1.30
        items.append(_item("E9", "TRANSPORTES", "TRANSPORTE Y BOTE DE ESCOMBROS HASTA 50 KMS", "m3", debris, f"{area:.2f} m² × {thick_cm/100:g}m × 1.30 = {debris:.2f} m³", "Retiro de material picado", preferred_codes=["V27E22", "V02003"], quantity_estimated=True, is_complementary=True))
    return items


KIT_BUILDERS: Dict[str, Callable[[Dict[str, Any], str, bool], List[Dict[str, Any]]]] = {
    "losa_maciza": _expand_losa_maciza,
    "losa_nervada": _expand_losa_nervada,
    "fundaciones": _expand_fundaciones,
    "vigas_columnas": _expand_vigas_columnas,
    "escalera": _expand_escalera,
    "pared_bloque": _expand_pared_bloque,
    "tabique_drywall": _expand_drywall,
    "piso_clasico": _expand_piso_clasico,
    "pintura_rehab": _expand_pintura_rehab,
    "impermeabilizacion": _expand_impermeabilizacion,
    "techo_metalico": _expand_techo_metalico,
    "herreria_rejas": _expand_herreria,
    "bano_completo": _expand_bano_completo,
    "circuito_electrico": _expand_electrico,
    "demolicion_excavacion_bote": _expand_demol_excav_bote,
    "pisos_modernos": _expand_pisos_modernos,
    "sanitarias_ppr": _expand_sanitarias_ppr,
    "muro_contencion": _expand_muro_contencion,
    "vialidad_repavimentacion": _expand_vialidad,
    "alcantarilla_cabezales": _expand_alcantarilla,
    "aceras_brocales": _expand_aceras_brocales,
    "reparacion_estructural": _expand_reparacion_estructural,
}

KIT_METADATA: List[Dict[str, Any]] = [
    {"id": "losa_maciza", "sheet": "01_Losa_Maciza", "title": "Losa Maciza de Concreto Armado", "params": {"area_m2": 50.0, "thickness_m": 0.15}},
    {"id": "losa_nervada", "sheet": "02_Losa_Nervada", "title": "Losa Nervada (1 o 2 Direcciones)", "params": {"area_m2": 50.0, "thickness_cm": 25, "directions": 1}},
    {"id": "fundaciones", "sheet": "03_Fundaciones", "title": "Zapatas / Fundaciones Aisladas", "params": {"count": 4, "length_m": 1.5, "width_m": 1.5, "height_m": 0.45, "excavation_depth_m": 1.2}},
    {"id": "vigas_columnas", "sheet": "04_Vigas_Columnas", "title": "Vigas de Carga y Columnas", "params": {"element_kind": "viga", "count": 4, "length_m": 4.0, "section_b_m": 0.30, "section_h_m": 0.40}},
    {"id": "escalera", "sheet": "05_Escalera", "title": "Escalera de Concreto Armado", "params": {"width_m": 1.2, "inclined_length_m": 4.2, "thickness_m": 0.15}},
    {"id": "pared_bloque", "sheet": "06_Pared_Bloque", "title": "Pared de Bloques Completa", "params": {"length_m": 5.0, "height_m": 2.6, "openings_area_m2": 1.68, "block_type": "arcilla", "include_structural_frame": True}},
    {"id": "tabique_drywall", "sheet": "07_Drywall", "title": "Tabique Divisorio en Dry Wall", "params": {"length_m": 3.0, "height_m": 2.5, "openings_area_m2": 1.68, "door_count": 1}},
    {"id": "piso_clasico", "sheet": "08_Piso_Clasico", "title": "Piso Porcelanato / Cerámica", "params": {"area_m2": 40.0, "material": "porcelanato", "has_demolition": True}},
    {"id": "pintura_rehab", "sheet": "09_Pintura_Rehab", "title": "Pintura de Paredes y Techos", "params": {"wall_area_m2": 80.0, "ceiling_area_m2": 40.0, "needs_repair": True}},
    {"id": "impermeabilizacion", "sheet": "10_Impermeab_Techo", "title": "Impermeabilización de Losa (c/ Remoción)", "params": {"area_m2": 75.0, "has_old_membrane": True}},
    {"id": "techo_metalico", "sheet": "11_Techo_Metalico", "title": "Techo Metálico Liviano", "params": {"area_m2": 60.0, "roof_type": "acerolit"}},
    {"id": "herreria_rejas", "sheet": "12_Herreria_Rejas", "title": "Herrería / Rejas y Portones", "params": {"area_m2": 8.0, "element": "reja"}},
    {"id": "bano_completo", "sheet": "13_Bano_Completo", "title": "Baño Completo (Remodelación)", "params": {"floor_area_m2": 4.5, "wall_tile_area_m2": 18.0, "has_demolition": True}},
    {"id": "circuito_electrico", "sheet": "14_Circuito_Elect", "title": "Acometida y Puntos Eléctricos", "params": {"light_points": 6, "outlet_points": 6, "panel_count": 1}},
    {"id": "demolicion_excavacion_bote", "sheet": "15_Demol_Bote", "title": "Demolición / Carga y Bote", "params": {"area_m2": 30.0, "thickness_m": 0.10}},
    {"id": "pisos_modernos", "sheet": "16_Pisos_Modernos", "title": "Pisos Modernos (Microcemento / SPC / Epóxico)", "params": {"area_m2": 35.0, "system": "microcemento", "has_demolition": True}},
    {"id": "sanitarias_ppr", "sheet": "17_Sanitarias_PPR", "title": "Instalaciones Sanitarias PPR (Termofusión)", "params": {"length_m": 25.0, "diameter_mm": 20, "valves_count": 2}},
    {"id": "muro_contencion", "sheet": "18_Muros_Gavion", "title": "Muros de Contención (Gaviones)", "params": {"wall_kind": "gavion", "length_m": 10.0, "height_m": 2.5, "avg_width_m": 1.0}},
    {"id": "vialidad_repavimentacion", "sheet": "19_Vialidad_Asfalto", "title": "Vialidad y Repavimentación Asfáltica", "params": {"area_m2": 500.0, "thickness_cm": 5.0, "has_milling": True, "has_striping": True}},
    {"id": "alcantarilla_cabezales", "sheet": "20_Alcantarilla_Cab", "title": "Alcantarilla Tubular con Cabezales", "params": {"length_m": 10.0, "diameter_m": 0.90, "headwall_count": 2}},
    {"id": "aceras_brocales", "sheet": "21_Aceras_Brocales", "title": "Aceras, Brocales y Cunetas", "params": {"length_m": 20.0, "sidewalk_width_m": 1.2, "sidewalk_thickness_m": 0.10}},
    {"id": "reparacion_estructural", "sheet": "22_Reparac_Estruct", "title": "Reparaciones Estructurales y Reforzamiento", "params": {"area_m2": 15.0, "thickness_cm": 4.0, "shoring": True, "extra_steel_kgf": 120.0, "include_frp": True}},
]


KIT_CATALOG_PROMPT_GUIDE = """
- "losa_maciza": {area_m2, length_m, width_m, thickness_m, steel_ratio_kg_m2, fc_kg_cm2}
- "losa_nervada": {area_m2, length_m, width_m, thickness_cm, directions (1|2), steel_ratio_kg_m2, fc_kg_cm2}
- "fundaciones": {count, length_m, width_m, height_m, excavation_depth_m, steel_ratio_kg_m3} (zapatas, pedestales, fundaciones aisladas)
- "vigas_columnas": {element_kind ("viga"|"columna"), count, length_m, section_b_m, section_h_m, steel_ratio_kg_m3}
- "escalera": {width_m, inclined_length_m, thickness_m, steel_ratio_kg_m3}
- "pared_bloque": {area_m2, length_m, height_m, openings_area_m2, thickness_cm, block_type ("arcilla"|"concreto"), plaster_faces (0|1|2), include_paint (bool), include_structural_frame (bool)}
- "tabique_drywall": {area_m2, length_m, height_m, openings_area_m2, paint_faces (1|2), door_count}
- "piso_clasico": {area_m2, length_m, width_m, perimeter_m, material ("porcelanato"|"ceramica"|"granito"), has_demolition (bool)}
- "pintura_rehab": {wall_area_m2, ceiling_area_m2, openings_area_m2, exterior (bool), needs_repair (bool), needs_primer (bool)}
- "impermeabilizacion": {area_m2, length_m, width_m, perimeter_m, has_old_membrane (bool), membrane_thickness_mm}
- "techo_metalico": {area_m2, length_m, width_m, purlin_ratio_kg_m2, roof_type ("acerolit"|"galvanizado")}
- "herreria_rejas": {area_m2, length_m, height_m, element ("reja"|"porton")}
- "bano_completo": {floor_area_m2, wall_tile_area_m2, water_points, drain_points, wc_count, sink_count, has_demolition (bool)}
- "circuito_electrico": {light_points, outlet_points, panel_count}
- "demolicion_excavacion_bote": {action ("demolicion"|"excavacion"), area_m2, thickness_m, volume_bank_m3, bulking_factor}
- "pisos_modernos": {area_m2, length_m, width_m, perimeter_m, system ("microcemento"|"epoxico"|"spc"|"flotante"|"porcelanato_gran_formato"), has_demolition (bool)}
- "sanitarias_ppr": {length_m, diameter_mm, valves_count, embedded_masonry (bool)} (tuberías polipropileno / termofusión / PPR)
- "muro_contencion": {wall_kind ("gavion"|"gravedad_ciclopeo"|"concreto_armado"), length_m, height_m, avg_width_m}
- "vialidad_repavimentacion": {area_m2, length_m, width_m, thickness_cm, has_milling (bool), milling_cm, has_striping (bool)}
- "alcantarilla_cabezales": {length_m, diameter_m, headwall_count}
- "aceras_brocales": {length_m, sidewalk_width_m, sidewalk_thickness_m, include_curb (bool), include_sidewalk (bool)}
- "reparacion_estructural": {area_m2, length_m, width_m, thickness_cm, shoring (bool), extra_steel_kgf, include_frp (bool)}
""".strip()


def expand_detected_kits(
    detected_kits: List[Dict[str, Any]],
    work_type: str = "rehab",
    include_complementary: bool = True,
) -> List[Dict[str, Any]]:
    """
    Expande los kits constructivos detectados en capítulos COVENIN y partidas con cómputo calculado.
    """
    if not detected_kits:
        return []

    chapters_map: Dict[Tuple[str, str], List[Dict[str, Any]]] = {}
    for entry in detected_kits:
        if not isinstance(entry, dict):
            continue
        kit_id = str(entry.get("kit_id") or "").strip().lower()
        builder = KIT_BUILDERS.get(kit_id)
        if builder is None:
            continue
        params = entry.get("params") if isinstance(entry.get("params"), dict) else {}
        expanded_items = builder(params, work_type, include_complementary)
        for it in expanded_items:
            key = (it["chapter_code"], it["chapter_title"])
            chapters_map.setdefault(key, []).append({
                "description": it["description"],
                "unit": it["unit"],
                "quantity": it["quantity"],
                "quantity_estimated": it["quantity_estimated"],
                "calculation": it["calculation"],
                "is_complementary": it["is_complementary"],
                "reason": it["reason"],
                "preferred_codes": it["preferred_codes"],
                "kit_id": kit_id,
            })

    ordered_codes = ["E1", "E2", "E3", "E4", "E5", "E6", "E8", "E9"]
    sorted_keys = sorted(
        chapters_map.keys(),
        key=lambda k: (ordered_codes.index(k[0]) if k[0] in ordered_codes else 99, k[0], k[1]),
    )
    return [
        {
            "chapter_code": c_code,
            "chapter_title": c_title,
            "items": chapters_map[(c_code, c_title)],
        }
        for c_code, c_title in sorted_keys
    ]
