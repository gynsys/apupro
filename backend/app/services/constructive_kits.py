"""
Catálogo maestro de 70 Elementos Constructivos ("Kits COVENIN") administrables en BD.

Combina definiciones declarativas semilla (70 kits calibrados contra Base Maestra)
con persistencia en PostgreSQL (`constructive_kits`) para que el Superadministrador
pueda activar, desactivar, editar fórmulas/códigos o agregar nuevos kits en vivo.
"""

import threading
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy.orm import Session

from app.core.logging import logger
from app.db.models.constructive_kit import ConstructiveKit
from app.services.kit_evaluator import evaluate_declarative_kit, resolve_formula_value

_kits_cache_lock = threading.Lock()
_kits_cache: Optional[List[Dict[str, Any]]] = None
_seeded_once = False


def _rule(
    chapter_code: str,
    chapter_title: str,
    description: str,
    unit: str,
    qty_formula: str,
    calc_template: str,
    reason: str,
    codes: Optional[List[str]] = None,
    cond: str = "always",
    comp: bool = False,
    est_if_default: bool = True,
) -> Dict[str, Any]:
    """Helper compacto para definir una regla declarativa de partida dentro de un kit."""
    return {
        "chapter_code": chapter_code,
        "chapter_title": chapter_title,
        "description": description.upper().strip(),
        "unit": unit,
        "qty_formula": qty_formula,
        "calc_template": calc_template,
        "reason": reason,
        "preferred_codes": list(codes or []),
        "condition": cond,
        "is_complementary": comp,
        "quantity_estimated_if_default": est_if_default,
    }


def _kit(
    kit_id: str,
    sheet_name: str,
    name: str,
    category: str,
    sort_order: int,
    default_params: Dict[str, Any],
    items_template: List[Dict[str, Any]],
    description: str = "",
) -> Dict[str, Any]:
    """Construye una definición completa de kit constructivo."""
    return {
        "kit_id": kit_id,
        "sheet_name": sheet_name[:31],
        "name": name,
        "category": category,
        "sort_order": sort_order,
        "is_active": True,
        "description": description or name,
        "default_params": default_params,
        "items_template": items_template,
    }


_E1 = ("E1", "OBRAS PRELIMINARES")
_E2 = ("E2", "MOVIMIENTO DE TIERRA")
_E3 = ("E3", "ESTRUCTURAS")
_E4 = ("E4", "OBRAS ARQUITECTONICAS")
_E5 = ("E5", "INSTALACIONES ELECTRICAS")
_E6 = ("E6", "INSTALACIONES SANITARIAS")
_E8 = ("E8", "VIALIDAD Y OBRAS EXTERIORES")
_E9 = ("E9", "TRANSPORTES")


DEFAULT_KITS_DEFINITIONS: List[Dict[str, Any]] = [
    # --- 1..5 ESTRUCTURA PRINCIPAL ---
    _kit("losa_maciza", "01_Losa_Maciza", "Losa Maciza de Concreto Armado", "Estructura", 1,
         {"area_m2": 50.0, "thickness_m": 0.15, "steel_ratio_kg_m2": 15.0, "fc_kg_cm2": 250},
         [
             _rule(*_E3, "ENCOFRADO DE MADERA TIPO RECTO, ACABADO CORRIENTE EN LOSAS, INCLUYENDO MACIZADOS", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Encofrado inferior y bordes de losa maciza", ["M342010113", "CP0002"]),
             _rule(*_E3, "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2", "kgf", "net_area * steel_ratio_kg_m2", "{net_area:.2f} m² × {steel_ratio_kg_m2:g} kgf/m² = {qty:.2f} kgf", "Acero estructural acoplado a losa maciza", ["M802111210", "U723110210", "CAR004", "M351110210"]),
             _rule(*_E3, "LOSA MACIZA, E={snap_maciza_cm}CM CON CONCRETO FC {fc_num} KGF/CM2 A LOS 28 DIAS, ACABADO CORRIENTE", "m2", "net_area", "{area_src} (e={snap_maciza_cm}cm, vol≈{net_area * thickness_m:.2f} m³) = {qty:.2f} m²", "Losa maciza normativa COVENIN en m² según espesor", ["M3333{snap_maciza_2d}1{fc_tag}", "M333315125", "M333312125"], cond="thickness_cm <= 15"),
             _rule(*_E3, "CONCRETO DE FC {fc_num} KGF/CM2 A LOS 28 DIAS PARA LA CONSTRUCCION DE LOSA", "m3", "net_area * thickness_m", "{net_area:.2f} m² × e={thickness_m:g}m = {qty:.2f} m³", "Concreto en losa maciza de espesor especial (>15cm)", ["M326000125", "B02005"], cond="thickness_cm > 15"),
         ]),
    _kit("losa_nervada", "02_Losa_Nervada", "Losa Nervada (1 o 2 Direcciones)", "Estructura", 2,
         {"area_m2": 50.0, "thickness_cm": 25, "directions": 1, "steel_ratio_kg_m2": 12.0, "fc_kg_cm2": 250},
         [
             _rule(*_E3, "ENCOFRADO DE MADERA TIPO RECTO, ACABADO CORRIENTE EN LOSAS, INCLUYENDO MACIZADOS", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Encofrado y apuntalamiento para losa nervada", ["M342010113", "CP0002"]),
             _rule(*_E3, "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2", "kgf", "net_area * steel_ratio_kg_m2", "{net_area:.2f} m² × {steel_ratio_kg_m2:g} kgf/m² = {qty:.2f} kgf", "Acero en nervios y loseta superior", ["M802111210", "U723110210", "CAR004"]),
             _rule(*_E3, "LOSA NERVADA EN {dir_txt}, E={snap_nerv_cm} CM CON CONCRETO F'C {fc_num} KGF/CM2 A LOS 28 DIAS", "m2", "net_area", "{area_src} (e={snap_nerv_cm}cm) = {qty:.2f} m²", "Concreto y relleno de bloques/piñatas COVENIN E333", ["M333{dir_flag}{snap_nerv_cm}{fc_tag}", "M333125125", "M333120125"]),
         ]),
    _kit("fundaciones", "03_Fundaciones", "Zapatas / Fundaciones Aisladas", "Estructura", 3,
         {"count": 4, "length_m": 1.5, "width_m": 1.5, "height_m": 0.45, "excavation_depth_m": 1.2, "steel_ratio_kg_m3": 90.0},
         [
             _rule(*_E2, "EXCAVACION EN TIERRA A MANO PARA ASIENTO DE FUNDACIONES, ZANJAS, ETC.", "m3", "count * length_m * width_m * excavation_depth_m", "{count:g}×{length_m:g}×{width_m:g}×{excavation_depth_m:g}m = {qty:.2f} m³", "Excavación de fosas para fundaciones", ["M311110150", "M311110300", "0283F67C"]),
             _rule(*_E3, "PREPARACION Y VACIADO DE CONCRETO POBRE PARA ASIENTO Y/O NIVELACION DE FUNDACIONES", "m3", "count * length_m * width_m * 0.05", "{count:g}×{length_m:g}×{width_m:g}×0.05m = {qty:.2f} m³", "Sello de nivelación bajo zapata", ["V27E27", "ECS200"]),
             _rule(*_E3, "ENCOFRADO DE MADERA, TIPO RECTO, ACABADO CORRIENTE, EN VIGAS DE RIOSTRA, TIRANTES Y FUNDACIONES", "m2", "count * 2 * (length_m + width_m) * height_m", "{count:g}×perím×{height_m:g}m = {qty:.2f} m²", "Encofrado perimetral de zapatas", ["EEN047", "EEN006", "M341010113"]),
             _rule(*_E3, "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2", "kgf", "count * length_m * width_m * height_m * steel_ratio_kg_m3", "Vol × {steel_ratio_kg_m3:g} kgf/m³ = {qty:.2f} kgf", "Parrilla y arranques en fundaciones", ["M802111210", "U723110210", "CAR004"]),
             _rule(*_E3, "CONCRETO DE Fc 250 kgf/cm2 A LOS 28 DIAS, ACABADO CORRIENTE, PARA FUNDACIONES Y VIGAS DE RIOSTRA", "m3", "count * length_m * width_m * height_m", "{count:g}×{length_m:g}×{width_m:g}×{height_m:g}m = {qty:.2f} m³", "Concreto estructural en zapatas", ["M325000125", "ECS120"]),
             _rule(*_E2, "COMPACTACION DE RELLENO CON MATERIAL PROVENIENTE DE EXCAVACION", "m3", "max(0.5, count * length_m * width_m * (excavation_depth_m - height_m - 0.05))", "Excavación - Concreto = {qty:.2f} m³", "Relleno compactado alrededor del pedestal", ["V02002", "HCO061"], cond="include_comp", comp=True),
             _rule(*_E9, "CARGA Y BOTE DE MATERIAL PROVENIENTE DE EXCAVACIONES PARA ASIENTO DE FUNDACIONES", "m3", "count * length_m * width_m * (height_m + 0.05) * 1.30", "Vol desplazado × 1.30 = {qty:.2f} m³", "Bote de tierra excedente", ["EMT022", "CMT073", "V27E22"], cond="include_comp", comp=True),
         ]),
    _kit("vigas_columnas", "04_Vigas_Columnas", "Vigas de Carga y Columnas", "Estructura", 4,
         {"element_kind": "viga", "count": 4, "length_m": 4.0, "section_b_m": 0.30, "section_h_m": 0.40, "steel_ratio_kg_m3": 130.0},
         [
             _rule(*_E3, "ENCOFRADO DE MADERA TIPO RECTO, ACABADO CORRIENTE EN VIGAS DE CARGA", "m2", "count * length_m * (section_b_m + 2 * section_h_m)", "{count:g}×{length_m:g}m × perím = {qty:.2f} m²", "Encofrado lateral e inferior de vigas", ["M342010112", "EEN023"], cond="element_kind == 'viga' or element_kind == 'ambos'"),
             _rule(*_E3, "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2 EN VIGAS DE CARGA", "kgf", "count * length_m * section_b_m * section_h_m * steel_ratio_kg_m3", "Vol × {steel_ratio_kg_m3:g} kgf/m³ = {qty:.2f} kgf", "Acero longitudinal y estribos en vigas", ["M802111210", "U723110210", "CAR004"], cond="element_kind == 'viga' or element_kind == 'ambos'"),
             _rule(*_E3, "CONCRETO DE Fc 250 kgf/cm2 A LOS 28 DIAS, ACABADO CORRIENTE, PARA VIGAS DE CARGA", "m3", "count * length_m * section_b_m * section_h_m", "{count:g}×{length_m:g}×{section_b_m:g}×{section_h_m:g} = {qty:.2f} m³", "Concreto en vigas", ["M332000125", "M332000225"], cond="element_kind == 'viga' or element_kind == 'ambos'"),
             _rule(*_E3, "ENCOFRADO DE MADERA, TIPO RECTO, ACABADO CORRIENTE, EN COLUMNAS", "m2", "count * length_m * 2 * (section_b_m + section_h_m)", "{count:g}×{length_m:g}m × perím = {qty:.2f} m²", "Encofrado 4 caras de columnas", ["EEN002", "INS170"], cond="element_kind == 'columna' or element_kind == 'ambos'"),
             _rule(*_E3, "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2 EN COLUMNAS", "kgf", "count * length_m * section_b_m * section_h_m * steel_ratio_kg_m3", "Vol × {steel_ratio_kg_m3:g} kgf/m³ = {qty:.2f} kgf", "Acero longitudinal y estribos en columnas", ["M802111210", "U723110210", "CAR004"], cond="element_kind == 'columna' or element_kind == 'ambos'"),
             _rule(*_E3, "CONCRETO DE Fc 250 kgf/cm2 A LOS 28 DIAS, ACABADO CORRIENTE, PARA COLUMNAS", "m3", "count * length_m * section_b_m * section_h_m", "{count:g}×{length_m:g}×{section_b_m:g}×{section_h_m:g} = {qty:.2f} m³", "Concreto en columnas", ["M331100125", "M331200125"], cond="element_kind == 'columna' or element_kind == 'ambos'"),
         ],
         description="Vigas y/o columnas de concreto armado (element_kind: 'viga' | 'columna' | 'ambos')"),
    _kit("escalera", "05_Escalera", "Escalera de Concreto Armado", "Estructura", 5,
         {"width_m": 1.20, "inclined_length_m": 4.20, "thickness_m": 0.15, "steel_ratio_kg_m3": 110.0},
         [
             _rule(*_E3, "ENCOFRADO DE MADERA TIPO RECTO, ACABADO CORRIENTE EN ESCALERAS", "m2", "width_m * inclined_length_m * 1.25", "{width_m:g}×{inclined_length_m:g}m × 1.25 = {qty:.2f} m²", "Encofrado inclinado y contrahuellas", ["M342010115", "EEN016"]),
             _rule(*_E3, "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2", "kgf", "width_m * inclined_length_m * thickness_m * 1.25 * steel_ratio_kg_m3", "Vol × {steel_ratio_kg_m3:g} kgf/m³ = {qty:.2f} kgf", "Armadura superior e inferior en rampa", ["M802111210", "U723110210", "CAR004"]),
             _rule(*_E3, "CONCRETO DE Fc 250 kgf/cm2 A LOS 28 DIAS, ACABADO CORRIENTE, PARA ESCALERAS", "m3", "width_m * inclined_length_m * thickness_m * 1.25", "{width_m:g}×{inclined_length_m:g}×{thickness_m:g}m × 1.25 = {qty:.2f} m³", "Concreto en rampa y peldaños", ["M335100125", "M335200125"]),
         ]),

    # --- 6..15 ALBAÑILERÍA, ACABADOS, INSTALACIONES BASE ---
    _kit("pared_bloque", "06_Pared_Bloque", "Pared de Bloques Completa", "Albañilería y Acabados", 6,
         {"length_m": 5.0, "height_m": 2.6, "openings_area_m2": 0.0, "thickness_cm": 15, "block_type": "arcilla", "plaster_faces": 2, "include_paint": True, "include_structural_frame": True},
         [
             _rule(*_E4, "CONSTRUCCION DE PAREDES DE BLOQUES HUECOS DE ARCILLA, ACABADO CORRIENTE", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Mampostería neta de arcilla descontando vanos", ["EA7FE1F6", "F02102EF"], cond="block_type != 'concreto'"),
             _rule(*_E4, "CONSTRUCCION DE PAREDES DE BLOQUES DE CONCRETO, ACABADO CORRIENTE, E=15CM", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Mampostería neta de bloques de concreto", ["M411041015", "M411041010", "B05014"], cond="block_type == 'concreto'"),
             _rule(*_E3, "CONCRETO DE Fc 250 kgf/cm2 PARA LA CONSTRUCCION DE MACHONES, DINTELES Y VIGAS DE CORONA", "m3", "max(0.08, net_area * 0.03)", "{net_area:.2f} m² × 0.03 m³/m² = {qty:.2f} m³", "Confinamiento sísmico de mampostería", ["M334000125", "M334000120"], cond="include_structural_frame", comp=True),
             _rule(*_E4, "S/C DE FRISO LISO EN PAREDES, INCLUYE FRISO BASE", "m2", "net_area * plaster_faces", "{net_area:.2f} m² × {plaster_faces:g} caras = {qty:.2f} m²", "Revestimiento de mortero en caras de pared", ["M412103003", "M412102003", "B05009"], cond="plaster_faces > 0"),
             _rule(*_E4, "SELLADOR ANTIALCALINO EN PAREDES FRISADAS APLICADO CON RODILLO", "m2", "net_area * plaster_faces", "{net_area:.2f} m² × {plaster_faces:g} caras = {qty:.2f} m²", "Imprimación antialcalina sobre friso", ["EAP168", "EAP169"], cond="plaster_faces > 0 and include_paint and include_comp", comp=True),
             _rule(*_E4, "PINTURA DE CAUCHO INTERIOR EN PAREDES", "m2", "net_area * plaster_faces", "{net_area:.2f} m² × {plaster_faces:g} caras = {qty:.2f} m²", "Pintura final en caras frisadas", ["63283667", "EAP005"], cond="plaster_faces > 0 and include_paint"),
         ]),
    _kit("tabique_drywall", "07_Drywall", "Tabique Divisorio en Dry Wall", "Albañilería y Acabados", 7,
         {"length_m": 3.0, "height_m": 2.5, "openings_area_m2": 1.68, "paint_faces": 2, "door_count": 1},
         [
             _rule(*_E4, 'S/C DE TABIQUERIA DE YESO (DRY WALL) CON LAMINAS E=1/2". ACABADO SIN PINTURA', "m2", "net_area", "{area_src} = {qty:.2f} m²", "Estructura metálica + láminas + junta invisible", ["EAY017", "V05005", "EAY005"]),
             _rule(*_E4, "MASTICADO Y LIJADO EN PAREDES INTERIORES Y TABIQUES", "m2", "net_area * paint_faces", "{net_area:.2f} m² × {paint_faces:g} caras = {qty:.2f} m²", "Sellado y masticado de junta invisible", ["326717FC", "EAP168"], cond="include_comp", comp=True),
             _rule(*_E4, "PINTURA DE CAUCHO INTERIOR EN TABIQUES DE YESO (DRY WALL)", "m2", "net_area * paint_faces", "{net_area:.2f} m² × {paint_faces:g} caras = {qty:.2f} m²", "Pintura en ambas caras del tabique", ["5E8FCECE", "EAP005"]),
             _rule(*_E4, "S/T/I DE PUERTA BATIENTE DE MADERA ENTAMBORADA CON CERRADURA", "pza", "door_count", "{door_count:g} pza en vano de tabique", "Puerta asociada al vano descontado", ["V10006"], cond="door_count > 0", est_if_default=False),
         ]),
    _kit("piso_clasico", "08_Piso_Clasico", "Piso Porcelanato / Cerámica", "Albañilería y Acabados", 8,
         {"area_m2": 40.0, "material": "porcelanato", "has_demolition": True},
         [
             _rule(*_E1, "DEMOLICION A MANO DE CERAMICA EN PISO", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Remoción de piso existente", ["9353853F", "B01008", "EOP008"], cond="has_demolition"),
             _rule(*_E9, "CARGA A MANO DE MATERIAL PROVENIENTE DE LAS DEMOLICIONES", "m3", "net_area * 0.04 * 1.30", "{net_area:.2f} m² × 0.04m × 1.30 = {qty:.2f} m³", "Carga y acarreo de escombros", ["M136010000", "EOP001"], cond="has_demolition and include_comp", comp=True),
             _rule(*_E4, "CONSTRUCCION DE REVESTIMIENTO DE PISOS CON PORCELANATO", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Instalación de piso de porcelanato", ["EAZ016", "V08005"], cond="material != 'ceramica'"),
             _rule(*_E4, "CONSTRUCCION DE REVESTIMIENTO DE PISOS CON BALDOSAS DE CERAMICA NACIONAL", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Instalación de piso cerámico", ["M414094050", "EAZ001"], cond="material == 'ceramica'"),
             _rule(*_E4, "RODAPIE DE CERAMICA / PORCELANATO", "m", "perimeter", "Perímetro = {qty:.2f} ml", "Remate perimetral de rodapié", ["EAA159", "EAA095", "EAA226"], cond="include_comp", comp=True),
         ]),
    _kit("pintura_rehab", "09_Pintura_Rehab", "Pintura de Paredes y Techos", "Albañilería y Acabados", 9,
         {"wall_area_m2": 80.0, "ceiling_area_m2": 40.0, "openings_area_m2": 0.0, "exterior": False, "needs_repair": True, "needs_primer": True},
         [
             _rule(*_E4, "MASTICADO Y LIJADO EN PAREDES INTERIORES", "m2", "max(1.0, (wall_area_m2 - openings_area_m2) * 0.30)", "30% reparación s/ paredes = {qty:.2f} m²", "Saneamiento de fisuras en pintura", ["326717FC"], cond="needs_repair and include_comp", comp=True),
             _rule(*_E4, "SELLADOR ANTIALCALINO EN PAREDES FRISADAS APLICADO CON RODILLO", "m2", "max(1.0, wall_area_m2 - openings_area_m2 + ceiling_area_m2)", "Paredes + techo = {qty:.2f} m²", "Base selladora previa", ["EAP168", "EAP169"], cond="needs_primer", comp=True),
             _rule(*_E4, "PINTURA DE CAUCHO INTERIOR EN PAREDES", "m2", "max(1.0, wall_area_m2 - openings_area_m2)", "Paredes - vanos = {qty:.2f} m²", "Pintura de caucho en paredes", ["63283667", "EAP005"], cond="not exterior"),
             _rule(*_E4, "PINTURA DE CAUCHO EXTERIOR EN PAREDES", "m2", "max(1.0, wall_area_m2 - openings_area_m2)", "Fachada - vanos = {qty:.2f} m²", "Pintura de caucho exterior", ["EAP003"], cond="exterior"),
             _rule(*_E4, "PINTURA DE CAUCHO INTERIOR EN TECHOS Y LOSAS", "m2", "ceiling_area_m2", "Techo = {qty:.2f} m²", "Pintura en techos y losas", ["F2FD820D", "B10005"], cond="ceiling_area_m2 > 0"),
             _rule(*_E1, "LIMPIEZA FINAL DE LA OBRA (AREAS DE EDIFICACIONES MEDIANAS)", "m2", "max(wall_area_m2, ceiling_area_m2)", "{qty:.2f} m²", "Limpieza general post-pintura", ["EP1051"], cond="include_comp", comp=True),
         ]),
    _kit("impermeabilizacion", "10_Impermeab_Techo", "Impermeabilización de Losa (c/ Remoción)", "Albañilería y Acabados", 10,
         {"area_m2": 75.0, "has_old_membrane": True, "membrane_thickness_mm": 4},
         [
             _rule(*_E1, "REMOCION Y DEMOLICION A MANO DE MANTO ASFALTICO EN IMPERMEABILIZACION DE TECHOS", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Retiro de manto asfáltico deteriorado", ["EOP150", "B01090"], cond="has_old_membrane"),
             _rule(*_E9, "TRANSPORTE Y BOTE DE ESCOMBROS EN CAMION TIPO 350", "vje", "max(1.0, round(net_area / 45.0))", "{net_area:.2f} m² / 45 = {qty:.0f} vje", "Retiro de manto demolido", ["EOP245", "V02607"], cond="has_old_membrane and include_comp", comp=True),
             _rule(*_E4, "IMPRIMACION ASFALTICA EMPLEANDO MATERIAL TIPO RC-250", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Puente asfáltico previo al manto", ["M803300000", "CPA003", "CPA019"]),
             _rule(*_E4, "CAPA IMPERMEABILIZANTE EN LOSAS O PLACAS HORIZONTALES CON MANTO ASFALTICO", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Membrana asfáltica impermeable", ["EAI014", "EAI078", "B04006"]),
             _rule(*_E4, "PINTURA ALUMINIZADA PROTECTORA EN IMPERMEABILIZACION DE TECHOS", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Acabado reflectivo UV (Motor V4)", [], cond="include_comp", comp=True),
             _rule(*_E4, "REMATE Y FLASHING PERIMETRAL CON MANTO ASFALTICO EN ANTEPECHOS", "m", "perimeter", "Perímetro = {qty:.2f} ml", "Sellado en antepechos/parapetos (Motor V4)", [], cond="include_comp and perimeter > 0", comp=True),
         ]),
    _kit("techo_metalico", "11_Techo_Metalico", "Techo Metálico Liviano", "Estructura", 11,
         {"area_m2": 60.0, "purlin_ratio_kg_m2": 16.0, "roof_type": "acerolit"},
         [
             _rule(*_E3, "SUMINISTRO, CONFECCION Y COLOCACION EN ESTRUCTURAS METALICAS DE CORREAS SIMPLES", "kgf", "net_area * purlin_ratio_kg_m2", "{net_area:.2f} m² × {purlin_ratio_kg_m2:g} kgf/m² = {qty:.2f} kgf", "Correas metálicas de cubierta", ["EAR050", "EEM006"]),
             _rule(*_E4, "FONDO ANTICORROSIVO PARA ELEMENTOS Y ESTRUCTURAS METALICAS", "m2", "net_area * 0.40", "Área desarrollada ≈ {qty:.2f} m²", "Protección anticorrosiva", ["59FDD55D", "M464000001"], cond="include_comp", comp=True),
             _rule(*_E4, "SUMINISTRO, TRANSPORTE Y COLOCACION DE LAMINAS DE ACEROLIT PARA TECHOS", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Cubierta de techo en Acerolit", ["EEM714", "EEM114"], cond="roof_type == 'acerolit'"),
             _rule(*_E4, "SUMINISTRO, TRANSPORTE Y COLOCACION DE LAMINAS DE ACERO GALVANIZADO PARA TECHOS", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Cubierta de techo galvanizada", ["EAV015"], cond="roof_type != 'acerolit'"),
             _rule(*_E4, "SUMINISTRO, TRANSPORTE Y COLOCACION DE CANAL DE AGUA DE LLUVIA", "m", "max(4.0, sqrt(net_area))", "Long. canal est. = {qty:.2f} ml", "Canales y remate de lluvia", ["EST077", "B03016"], cond="include_comp", comp=True),
         ]),
    _kit("herreria_rejas", "12_Herreria_Rejas", "Herrería / Rejas y Portones", "Albañilería y Acabados", 12,
         {"area_m2": 8.0, "element": "reja"},
         [
             _rule(*_E4, 'S/I DE REJA METALICA DE SEGURIDAD CON CABILLAS DE 1/2"', "m2", "net_area", "{area_src} = {qty:.2f} m²", "Reja metálica fabricada e instalada", ["B03025"], cond="element != 'porton'"),
             _rule(*_E4, "SUMINISTRO, TRANSPORTE Y COLOCACION DE PORTONES DE PERFILES DE HIERRO", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Portón metálico de perfiles", ["M437013214"], cond="element == 'porton'"),
             _rule(*_E4, "FONDO ANTICORROSIVO PARA ELEMENTOS Y ESTRUCTURAS METALICAS", "m2", "net_area * 2.0", "{net_area:.2f} m² × 2 caras = {qty:.2f} m²", "Fondo anticorrosivo", ["59FDD55D", "M464000001"], cond="include_comp", comp=True),
             _rule(*_E4, "PINTURA DE ESMALTE EN BARANDAS Y REJAS METALICAS", "m2", "net_area * 2.0", "{net_area:.2f} m² × 2 caras = {qty:.2f} m²", "Acabado final en esmalte", ["EAP063", "EAP041"]),
         ]),
    _kit("bano_completo", "13_Bano_Completo", "Baño Completo (Remodelación)", "Hidrosanitaria", 13,
         {"floor_area_m2": 4.5, "wall_tile_area_m2": 18.0, "water_points": 4, "drain_points": 4, "wc_count": 1, "sink_count": 1, "has_demolition": True},
         [
             _rule(*_E1, "DEMOLICION A MANO DE CERAMICA EN PISO Y PAREDES", "m2", "floor_area_m2 + wall_tile_area_m2", "Piso + paredes = {qty:.2f} m²", "Demolición de revestimiento viejo", ["9353853F", "B01008"], cond="has_demolition"),
             _rule(*_E1, "REMOCION DE POCETAS / W.C. INCLUYE TAPON HG", "pza", "max(1, wc_count + sink_count)", "{qty:.0f} pza", "Desmontaje de piezas existentes", ["EOP212"], cond="has_demolition"),
             _rule(*_E9, "TRANSPORTE Y BOTE DE ESCOMBROS EN CAMION TIPO 350", "vje", "1.0", "1 vje estimado baño", "Retiro de escombros", ["EOP245", "V02607"], cond="has_demolition and include_comp", comp=True),
             _rule(*_E6, 'PUNTOS DE AGUAS BLANCAS DE PVC DIAMETRO 1/2" AMBIENTE INTERIOR', "pto", "water_points", "{qty:.0f} pto", "Alimentación de agua blanca", ["LIG058", "ESP043"]),
             _rule(*_E6, 'PUNTOS DE AGUAS RESIDUALES/NEGRAS DE PVC DIAMETRO 2"', "pto", "drain_points", "{qty:.0f} pto", "Desagües y ventilación", ["B12029", "B12033"]),
             _rule(*_E4, "IMPERMEABILIZACION DE PISO DE DUCHA Y AREA HUMEDA DE BAÑO", "m2", "floor_area_m2", "{floor_area_m2:.2f} m²", "Impermeabilización de área húmeda (Motor V4)", [], cond="include_comp", comp=True),
             _rule(*_E4, "CONSTRUCCION DE REVESTIMIENTO DE PISOS CON BALDOSAS DE CERAMICA NACIONAL", "m2", "floor_area_m2", "{floor_area_m2:.2f} m²", "Cerámica de piso en baño", ["M414094050", "EAZ001"]),
             _rule(*_E4, "CONSTRUCCION DE REVESTIMIENTO INTERIOR EN PAREDES CON BALDOSAS DE CERAMICA NACIONAL", "m2", "wall_tile_area_m2", "{wall_tile_area_m2:.2f} m²", "Cerámica en paredes de baño", ["M412110007", "EAZ010"]),
             _rule(*_E6, "SUMINISTRO E INSTALACION DE WC (POCETA) INCLUYE GRIFERIA", "pza", "wc_count", "{qty:.0f} pza", "Inodoro", ["ESA082", "ESA083"], cond="wc_count > 0", est_if_default=False),
             _rule(*_E6, "COLOCACION DE LAVAMANOS CON PEDESTAL Y GRIFERIA", "pza", "sink_count", "{qty:.0f} pza", "Lavamanos", ["708357CB", "M661224111"], cond="sink_count > 0", est_if_default=False),
         ]),
    _kit("circuito_electrico", "14_Circuito_Elect", "Acometida y Puntos Eléctricos", "Eléctrica y Clima", 14,
         {"light_points": 6, "outlet_points": 6, "panel_count": 1},
         [
             _rule(*_E5, "I.E. CONSTRUCCION DE PUNTO PARA ILUMINACION CON TUBERIA PVC", "pto", "light_points", "{qty:.0f} pto", "Puntos de iluminación y suiches", ["EIL039", "EIL040"]),
             _rule(*_E5, "PUNTO EN PARED DE BLOQUE PARA TOMACORRIENTE DOBLE", "pto", "outlet_points", "{qty:.0f} pto", "Puntos de tomacorriente", ["EIP036", "EIP037"]),
             _rule(*_E5, "S/I DE TABLERO ELECTRICO T-P1 CON BREAKERS", "und", "panel_count", "{qty:.0f} und", "Subtablero con protecciones", ["B11123"], cond="panel_count > 0", est_if_default=False),
             _rule(*_E4, "RANURADO A MANO EN PARED DE BLOQUES O FRISO INTERIOR", "m", "(light_points + outlet_points) * 3.0", "({light_points:g}+{outlet_points:g})×3m = {qty:.2f} ml", "Regateo para tubería empotrada", ["FE717D99", "C395A2CD"], cond="include_comp", comp=True),
         ]),
    _kit("demolicion_excavacion_bote", "15_Demol_Bote", "Demolición / Carga y Bote", "Preliminares", 15,
         {"action": "demolicion", "area_m2": 30.0, "thickness_m": 0.10, "bulking_factor": 1.30},
         [
             _rule(*_E1, "DEMOLICION DE SOBRE PISOS DE CONCRETO HASTA 10 CM", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Demolición superficial de piso/placa", ["EOP295", "9353853F"], cond="action != 'excavacion' and action != 'estructural'"),
             _rule(*_E1, "DEMOLICION DE MIEMBROS DE CONCRETO ARMADO CON EQUIPO LIVIANO", "m3", "volume", "Vol estructura = {qty:.2f} m³", "Demolición localizada de vigas/columnas de concreto", ["M132112000", "M132122000", "B01009"], cond="action == 'estructural'"),
             _rule(*_E2, "EXCAVACION EN TIERRA A MANO PARA ASIENTO DE FUNDACIONES, ZANJAS, ETC.", "m3", "volume", "Vol banco = {qty:.2f} m³", "Excavación en volumen", ["M311110150"], cond="action == 'excavacion'"),
             _rule(*_E2, "CARGA A MANO DE MATERIAL PROVENIENTE DE LAS DEMOLICIONES", "m3", "volume * bulking_factor", "{volume:.2f} m³ × {bulking_factor:g} = {qty:.2f} m³", "Carga de escombros sueltos", ["M136010000", "EOP001"]),
             _rule(*_E9, "TRANSPORTE Y BOTE DE ESCOMBROS HASTA 50 KMS", "m3", "volume * bulking_factor", "{qty:.2f} m³ sueltos", "Transporte y descarga en botadero", ["V27E22", "V02003", "TOR322"]),
         ],
         description="Demolición (action: 'demolicion' pisos | 'estructural' vigas/columnas | 'excavacion' tierra), carga y bote"),

    # --- 16..22 ESPECIALIZADOS E INFRAESTRUCTURA INICIAL ---
    _kit("pisos_modernos", "16_Pisos_Modernos", "Pisos Modernos (Microcemento / Epóxico / SPC)", "Albañilería y Acabados", 16,
         {"area_m2": 35.0, "system": "microcemento", "has_demolition": True},
         [
             _rule(*_E1, "DEMOLICION A MANO DE CERAMICA EN PISO", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Retiro de piso existente", ["9353853F", "B01008"], cond="has_demolition"),
             _rule(*_E9, "CARGA A MANO DE MATERIAL PROVENIENTE DE LAS DEMOLICIONES", "m3", "net_area * 0.04 * 1.30", "{net_area:.2f} m² × 0.04 × 1.3 = {qty:.2f} m³", "Carga y retiro de escombros", ["M136010000", "EOP001"], cond="has_demolition and include_comp", comp=True),
             _rule(*_E4, "PREPARACION DE PISO BASE CON NIVELACION Y MORTERO AUTONIVELANTE", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Planimetría con autonivelante", ["V08003"]),
             _rule(*_E4, "S/A DE PINTURA EPOXICA EN PISOS", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Sistema epóxico en piso", ["B10011"], cond="system == 'epoxico'"),
             _rule(*_E4, "REVESTIMIENTO DE PISOS CON LAMINADO FLOTANTE MDF ACABADO DE MADERA", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Piso laminado flotante", ["EAM016"], cond="system == 'flotante'"),
             _rule(*_E4, "REVESTIMIENTO DECORATIVO DE PISOS EN MICROCEMENTO / GRAN FORMATO INCLUYE SELLADOR POLIURETANICO", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Revestimiento contemporáneo continuo (Motor V4)", [], cond="system != 'epoxico' and system != 'flotante'"),
         ]),
    _kit("sanitarias_ppr", "17_Sanitarias_PPR", "Instalaciones Sanitarias PPR (Termofusión)", "Hidrosanitaria", 17,
         {"length_m": 25.0, "diameter_mm": 20, "valves_count": 2, "embedded_masonry": True},
         [
             _rule(*_E4, "RANURADO A MANO EN FRISO INTERIOR EN PARED PARA TUBERIA", "m", "length_m", "Long. = {qty:.2f} ml", "Regateo para empotrar PPR", ["FE717D99", "C395A2CD"], cond="embedded_masonry and is_rehab and include_comp", comp=True),
             _rule(*_E6, "TUBERIA DE AGUAS CLARAS DE PLASTICO POLIPROPILENO, DIAMETRO {diameter_mm:g} MM, SOLDADA MEDIANTE TERMOFUSION", "m", "length_m", "Long. = {qty:.2f} ml", "Tubería PPR termofusionada", ["EST253", "EST252"]),
             _rule(*_E6, "S/I DE LLAVE ESFERICA TERMOFUSION DOBLE UNION", "pza", "valves_count", "{qty:.0f} pza", "Válvulas de control termofusión", ["EST110", "EST111"], cond="valves_count > 0", est_if_default=False),
             _rule(*_E6, "PRUEBA HIDROSTATICA PARA TUBERIA DE AGUAS CLARAS EN EDIFICACIONES", "m", "length_m", "Long. = {qty:.2f} ml", "Prueba de estanqueidad en m", ["EST485"], cond="include_comp", comp=True),
         ]),
    _kit("muro_contencion", "18_Muros_Gavion", "Muros de Contención (Gaviones / Gravedad)", "Estructura", 18,
         {"wall_kind": "gavion", "length_m": 10.0, "height_m": 2.5, "avg_width_m": 1.0},
         [
             _rule(*_E2, "EXCAVACION PARA ESTRUCTURAS Y ASIENTO DE MURO DE CONTENCION", "m3", "length_m * (avg_width_m + 0.4) * 0.60", "{length_m:g}×({avg_width_m:g}+0.4)×0.6m = {qty:.2f} m³", "Caja de cimentación del muro", ["M311110300", "025BA28F"]),
             _rule(*_E2, "SUMINISTRO, TRANSPORTE Y COLOCACION A MANO DE MEMBRANA SINTETICA PERMEABLE (GEOTEXTIL)", "m2", "length_m * (height_m + avg_width_m + 0.5)", "{length_m:g}×(h+b+0.5) = {qty:.2f} m²", "Geotextil filtrante base/trasdós", ["CBA048", "CBA046"]),
             _rule(*_E3, "CONSTRUCCION DE ENGAVIONADO RECTANGULAR (200x100x100), CON MALLA GALVANIZADA DOBLE TORSION", "m3", "length_m * height_m * avg_width_m", "{length_m:g}×{height_m:g}×{avg_width_m:g}m = {qty:.2f} m³", "Cestas de gavión con piedra bruta", ["31F073EE", "58693840", "4D5FCF19"], cond="wall_kind == 'gavion'"),
             _rule(*_E3, "CONSTRUCCION DE MUROS DE SOSTENIMIENTO DE CONCRETO CICLOPEO DE RCC 100 KG/CM2", "m3", "length_m * height_m * avg_width_m", "{length_m:g}×{height_m:g}×{avg_width_m:g}m = {qty:.2f} m³", "Muro de gravedad en concreto ciclópeo", ["CCS084", "INI009"], cond="wall_kind != 'gavion'"),
             _rule(*_E2, "COMPACTACION DE RELLENO CON MATERIAL PROVENIENTE DE EXCAVACION EN ZANJAS", "m3", "max(0.5, length_m * height_m * 0.50)", "Relleno trasdós = {qty:.2f} m³", "Relleno drenante en trasdós", ["V02002", "HCO061"], cond="include_comp", comp=True),
         ]),
    _kit("vialidad_repavimentacion", "19_Vialidad_Asfalto", "Vialidad y Repavimentación Asfáltica", "Vialidad y Drenajes", 19,
         {"area_m2": 500.0, "thickness_cm": 5.0, "milling_cm": 5.0, "has_milling": True, "has_striping": True},
         [
             _rule(*_E8, "ESCARIFICACION Y CARGA DE CARPETA ASFALTICA CON PERFILADORA DE ASFALTO", "cmxm2", "net_area * milling_cm", "{net_area:.2f} m² × {milling_cm:g} cm = {qty:.2f} cmxm2", "Fresado asfáltico en unidad COVENIN cmxm2", ["COP045", "COP046"], cond="has_milling"),
             _rule(*_E9, "TRANSPORTE Y BOTE DE ESCOMBROS HASTA 50 KMS", "m3", "net_area * (milling_cm / 100.0) * 1.30", "Vol fresado × 1.30 = {qty:.2f} m³", "Bote de material fresado", ["V27E22", "V02003"], cond="has_milling and include_comp", comp=True),
             _rule(*_E8, "RIEGO DE ADHERENCIA EMPLEANDO MATERIAL ASFALTICO TIPO, INCLUYENDO LOS MATERIALES", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Riego de liga asfáltica", ["U732000000", "CPA021", "M803200000"]),
             _rule(*_E8, "PAVIMENTO DE CONCRETO ASFALTICO EN CALIENTE TIPO III", "tonf", "net_area * (thickness_cm / 100.0) * 2.38", "{net_area:.2f} m² × {thickness_cm/100:g}m × 2.38 = {qty:.2f} tonf", "Carpeta asfáltica en caliente", ["CPA002", "CPA076"]),
             _rule(*_E8, "DEMARCACION DE BROCALES / LINEAS CON PINTURA DE TRAFICO", "m", "max(10.0, net_area / 6.0)", "Estimado longitudinal = {qty:.2f} ml", "Demarcación vial", ["CP1826", "CDE014", "CDE017"], cond="has_striping and include_comp", comp=True),
         ]),
    _kit("alcantarilla_cabezales", "20_Alcantarilla_Cab", "Alcantarilla Tubular con Cabezales", "Vialidad y Drenajes", 20,
         {"length_m": 10.0, "diameter_m": 0.90, "headwall_count": 2},
         [
             _rule(*_E2, "EXCAVACION EN TIERRA A MANO PARA ASIENTO DE FUNDACIONES, ZANJAS, ETC.", "m3", "length_m * (diameter_m + 0.8) * (diameter_m + 0.8) + headwall_count * 2.5", "Zanja + cabezales = {qty:.2f} m³", "Excavación para cruce y cabezales", ["M311110300", "0283F67C"]),
             _rule(*_E3, "PREPARACION Y VACIADO DE CONCRETO POBRE PARA ASIENTO Y/O NIVELACION DE FUNDACIONES", "m3", "length_m * (diameter_m + 0.8) * 0.15", "{length_m:g}×({diameter_m:g}+0.8)×0.15 = {qty:.2f} m³", "Lecho de apoyo para alcantarilla", ["V27E27", "ECS200"]),
             _rule(*_E8, "SUMINISTRO Y COLOCACION DE ALCANTARILLAS TUBULARES DE CONCRETO 0,90M", "m", "length_m", "Long. = {qty:.2f} ml", "Tubería de drenaje transversal", ["869E5435", "56DFC53B", "00AE2CB8"]),
             _rule(*_E3, "ENCOFRADO DE MADERA TIPO RECTO EN CABEZALES DE ALCANTARILLAS", "m2", "headwall_count * max(4.0, (diameter_m * 2.4 + 0.8) * (diameter_m + 0.7) * 2.0)", "{headwall_count:g} cabezales = {qty:.2f} m²", "Encofrado de cabezales entrada/salida", ["21EB9CF9", "CEN003"]),
             _rule(*_E3, "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2", "kgf", "headwall_count * max(1.2, (diameter_m * 2.4 + 0.8) * (diameter_m + 0.7) * 0.30) * 85.0", "Concreto cabezales × 85 kgf/m³ = {qty:.2f} kgf", "Acero de refuerzo en cabezales", ["M802111210", "U723110210", "CAR004"]),
             _rule(*_E3, "CONCRETO DE RCC-210 KGF/CM2 A LOS 28 DIAS PARA CABEZALES DE ALCANTARILLAS", "m3", "headwall_count * max(1.2, (diameter_m * 2.4 + 0.8) * (diameter_m + 0.7) * 0.30)", "{headwall_count:g} cabezales = {qty:.2f} m³", "Muros cabezales de entrada y salida", ["2801CAEA", "CP1476"]),
             _rule(*_E2, "COMPACTACION DE RELLENO CON MATERIAL PROVENIENTE DE EXCAVACION EN ZANJAS", "m3", "max(1.0, (length_m * (diameter_m + 0.8) * (diameter_m + 0.8)) * 0.65)", "Relleno por capas = {qty:.2f} m³", "Relleno compactado sobre conducto", ["V02002", "HCO061"], cond="include_comp", comp=True),
             _rule(*_E9, "CARGA A MANO Y BOTE DE MATERIAL PROVENIENTE DE LAS EXCAVACIONES", "m3", "max(1.0, (length_m * pi * ((diameter_m / 2.0) ** 2) + 2.0) * 1.30)", "Vol tubo desplazado × 1.30 = {qty:.2f} m³", "Bote de material sobrante", ["EMT022", "CMT073", "V27E22"], cond="include_comp", comp=True),
         ]),
    _kit("aceras_brocales", "21_Aceras_Brocales", "Aceras, Brocales y Cunetas", "Vialidad y Drenajes", 21,
         {"length_m": 20.0, "sidewalk_width_m": 1.20, "sidewalk_thickness_m": 0.10, "include_curb": True, "include_sidewalk": True},
         [
             _rule(*_E2, "EXCAVACION EN TIERRA A MANO PARA CONFORMACION DE ACERAS Y BROCALES", "m3", "length_m * sidewalk_width_m * 0.20", "{length_m:g}ml × {sidewalk_width_m:g}m × 0.20m = {qty:.2f} m³", "Corte de caja y base", ["M311110150", "77F2063D"]),
             _rule(*_E8, "ENCOFRADO DE MADERA TIPO RECTO, ACABADO CORRIENTE, EN BROCALES, CUNETAS Y ACERAS", "m2", "length_m * (0.45 + sidewalk_thickness_m)", "{length_m:g}ml × caras = {qty:.2f} m²", "Encofrado de brocal y bordes", ["CEN008", "44AF764B"]),
             _rule(*_E8, "CONCRETO DE F'C 210 KGF/CM2 A LOS 28 DIAS, PARA LA CONSTRUCCION DE ACERAS Y CUNETAS", "m3", "(length_m * sidewalk_width_m * sidewalk_thickness_m) + (length_m * 0.065)", "Acera + brocal = {qty:.2f} m³", "Vaciado y acabado de acera y brocal", ["EBR002", "ECS133"]),
             _rule(*_E3, "SUMINISTRO, PREPARACION Y COLOCACION DE MALLA SOLDADA DE ACERO DE REFUERZO", "kgf", "length_m * sidewalk_width_m * 2.2", "Área × 2.2 kgf/m² = {qty:.2f} kgf", "Malla electrosoldada antirretracción", ["U723200210", "EAR009", "EAR025"], cond="include_comp", comp=True),
         ]),
    _kit("reparacion_estructural", "22_Reparac_Estruct", "Reparaciones Estructurales y Reforzamiento", "Patología Estructural", 22,
         {"element_kind": "general", "area_m2": 15.0, "thickness_cm": 4.0, "shoring": True, "extra_steel_kgf": 0.0, "include_steel": True, "include_frp": False},
         [
             _rule(*_E3, "APUNTALAMIENTO Y SOSTENIMIENTO DE ELEMENTOS ESTRUCTURALES DURANTE SU REPARACION", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Sostenimiento temporal estructural", ["GEL001", "EEN001"], cond="shoring"),
             _rule(*_E1, "REPICADO EN COLUMNAS DE CONCRETO DETERIORADAS", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Saneamiento hasta concreto sano en columnas", ["B05003"], cond="element_kind == 'columna'"),
             _rule(*_E1, "REPICADO Y DEMOLICION DE CONCRETO DETERIORADO EN VIGAS DE CONCRETO ARMADO", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Saneamiento hasta concreto sano en vigas", [], cond="element_kind == 'viga'"),
             _rule(*_E1, "REPICADO Y DEMOLICION DE CONCRETO DETERIORADO EN LOSAS / BORDES DE CONCRETO ARMADO", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Saneamiento hasta concreto sano en losas", [], cond="element_kind == 'losa'"),
             _rule(*_E1, "REPICADO Y DEMOLICION DE CONCRETO DETERIORADO EN ELEMENTOS ESTRUCTURALES", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Saneamiento hasta concreto sano", [], cond="element_kind != 'columna' and element_kind != 'viga' and element_kind != 'losa'"),
             _rule(*_E4, "TRATAMIENTO ANTICORROSIVO CON CONVERTIDOR DE OXIDO EN ELEMENTOS METALICOS", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Pasivación de acero expuesto", ["EAP049"]),
             _rule(*_E3, "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2", "kgf", "extra_steel_kgf", "Dato directo = {qty:.2f} kgf", "Reposición de sección de cabilla", ["M802111210", "U723110210", "CAR004"], cond="extra_steel_kgf > 0", est_if_default=False),
             _rule(*_E3, "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2", "kgf", "0.0", "Reposición de acero/estribos (por computar en kgf)", "Reposición de sección de cabilla", ["M802111210", "U723110210", "CAR004"], cond="include_steel and extra_steel_kgf <= 0", est_if_default=True),
             _rule(*_E3, "APLICACION DE PUENTE DE ADHERENCIA EPOXICO EN CONCRETO ESTRUCTURAL", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Puente epóxico (Motor V4)", []),
             _rule(*_E3, "REPOSICION DE RECUBRIMIENTO CON MORTERO ESTRUCTURAL DE ALTA RESISTENCIA", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Mortero tixotrópico estructural (Motor V4)", []),
             _rule(*_E3, "REFORZAMIENTO ESTRUCTURAL CON LAMINAS DE FIBRA DE CARBONO (FRP) Y RESINA EPOXICA", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Refuerzo externo con FRP (Motor V4)", [], cond="include_frp"),
             _rule(*_E9, "TRANSPORTE Y BOTE DE ESCOMBROS HASTA 50 KMS", "m3", "net_area * (thickness_cm / 100.0) * 1.30", "{net_area:.2f} m² × {thickness_cm:g}cm × 1.3 = {qty:.2f} m³", "Bote de concreto repicado", ["V27E22", "V02003"], cond="include_comp", comp=True),
         ],
         description="Reparación de elementos estructurales (element_kind: 'viga' | 'columna' | 'losa' | 'general')"),

    # --- 23..26 PRELIMINARES Y URBANISMO ---
    _kit("obras_provisionales", "23_Obras_Provisionales", "Obras Provisionales y Caseta de Obra", "Preliminares", 23,
         {"caseta_area_m2": 20.0, "months": 3.0, "include_portable_wc": True},
         [
             _rule(*_E1, "CONSTRUCCION PROVISIONAL CONVENCIONAL DE VESTUARIOS Y CASETAS", "m2", "caseta_area_m2", "{caseta_area_m2:g} m²", "Caseta de inspección/depósito provisional", ["CMT051", "EOP143"]),
             _rule(*_E1, "CONSTRUCCION DE PEDESTAL PARA COLOCACION DE AVISO DE IDENTIFICACION DE LA OBRA", "pza", "1.0", "1 valla de obra", "Valla identificativa reglamentaria", ["EOR005", "EOR007"], cond="include_comp", comp=True),
             _rule(*_E1, "ALQUILER DE BAÑO (SANITARIO) PORTATIL PARA EXTERIORES", "día", "months * 30.0", "{months:g} mes(es) × 30 días = {qty:.0f} días", "Sanitario portátil de obra", ["ESP102"], cond="include_portable_wc and include_comp", comp=True),
         ]),
    _kit("limpieza_deforestacion", "24_Deforest_Replanteo", "Limpieza, Deforestación y Replanteo", "Preliminares", 24,
         {"area_m2": 400.0},
         [
             _rule(*_E1, "DEFORESTACION LIVIANA Y LIMPIEZA DEL TERRENO (RASTROJOS, VEGETACION BAJA)", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Limpieza inicial de capa vegetal", ["V0111A", "M121500000"]),
             _rule(*_E1, "REPLANTEO DE OBRA Y TRAZADO TOPOGRAFICO", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Trazado de ejes y niveles", ["B01101"]),
             _rule(*_E9, "TRANSPORTE Y BOTE DE ESCOMBROS Y DESECHOS VEGETALES HASTA 50 KMS", "m3", "net_area * 0.12", "{net_area:.2f} m² × 0.12m = {qty:.2f} m³", "Retiro de desecho vegetal", ["V27E22", "V02003"], cond="include_comp", comp=True),
         ]),
    _kit("cerca_ciclon", "25_Cerca_Ciclon", "Cerca Perimetral en Malla Ciclón", "Preliminares", 25,
         {"length_m": 60.0, "gate_area_m2": 6.0},
         [
             _rule(*_E1, "CONSTRUCCION DE CERCAS DE MALLA CICLON CALIBRE NRO. 9 CON 3 HILOS DE ALAMBRE", "m", "length_m", "Long. = {qty:.2f} ml", "Cerramiento completo en malla ciclón", ["CCR031", "CCR032"]),
             _rule(*_E8, "BROCALES DE CONCRETO H=15 CM, ANCHO=20 CM, INCLUYE ENCOFRADO DE MADERA", "m", "length_m", "Long. = {qty:.2f} ml", "Brocal inferior de asiento para cerca", ["B02011"], cond="include_comp", comp=True),
             _rule(*_E4, "CONSTRUCCION DE PORTONES DE MALLA CICLON, CALIBRE # 9", "m2", "gate_area_m2", "Portón = {qty:.2f} m²", "Portón de acceso peatonal/vehicular", ["M113124009", "M113124011"], cond="gate_area_m2 > 0"),
         ]),
    _kit("terraplen_nivelacion", "26_Terraplen_Corte", "Terraplén y Nivelación de Terreno", "Preliminares", 26,
         {"area_m2": 500.0, "cut_depth_m": 0.30, "fill_depth_m": 0.40},
         [
             _rule(*_E2, "EXCAVACION DE ZANJA Y CORTE EN TERRENO A MAQUINA", "m3", "net_area * cut_depth_m", "{net_area:.2f} m² × corte {cut_depth_m:g}m = {qty:.2f} m³", "Corte y banqueo mecanizado", ["INS093", "INS092"]),
             _rule(*_E2, "RELLENO COMPACTADO CON MATERIAL DE PRESTAMO EN TERRAPLEN", "m3", "net_area * fill_depth_m", "{net_area:.2f} m² × relleno {fill_depth_m:g}m = {qty:.2f} m³", "Conformación y compactación de terraplén", ["EMT061", "V02002"]),
             _rule(*_E9, "TRANSPORTE Y BOTE DE MATERIAL EXCEDENTE HASTA 50 KMS", "m3", "max(1.0, net_area * cut_depth_m * 0.30 * 1.25)", "Excedente est. = {qty:.2f} m³", "Retiro de material no apto", ["V27E22", "V02003"], cond="include_comp", comp=True),
         ]),

    # --- 27..32 ESTRUCTURAS Y CUBIERTAS AMPLIADAS ---
    _kit("losa_fundacion", "27_Losa_Fundacion", "Losa de Fundación (Platea)", "Estructura", 27,
         {"area_m2": 80.0, "thickness_m": 0.25, "steel_ratio_kg_m3": 95.0},
         [
             _rule(*_E2, "EXCAVACION EN TIERRA A MANO PARA ASIENTO DE FUNDACIONES, ZANJAS, ETC.", "m3", "net_area * 0.40", "{net_area:.2f} m² × 0.40m = {qty:.2f} m³", "Excavación de caja para platea", ["M311110150", "M311110300"]),
             _rule(*_E3, "PREPARACION Y VACIADO DE CONCRETO POBRE PARA ASIENTO Y/O NIVELACION DE FUNDACIONES", "m3", "net_area * 0.05", "{net_area:.2f} m² × 0.05m = {qty:.2f} m³", "Sello de nivelación bajo platea", ["V27E27", "ECS200"]),
             _rule(*_E3, "ENCOFRADO DE MADERA TIPO RECTO EN BASES DE PAVIMENTO Y LOSAS DE FUNDACION", "m2", "perimeter * thickness_m", "Perím({perimeter:g}m) × {thickness_m:g}m = {qty:.2f} m²", "Encofrado de borde de losa de fundación", ["M341010114", "EEN048"]),
             _rule(*_E3, "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2", "kgf", "net_area * thickness_m * steel_ratio_kg_m3", "Vol × {steel_ratio_kg_m3:g} kgf/m³ = {qty:.2f} kgf", "Doble malla/emparrillado en platea", ["M802111210", "CAR004"]),
             _rule(*_E3, "CONCRETO DE Fc 250 kgf/cm2 A LOS 28 DIAS, ACABADO CORRIENTE, PARA LOSA DE FUNDACION", "m3", "net_area * thickness_m", "{net_area:.2f} m² × {thickness_m:g}m = {qty:.2f} m³", "Concreto estructural de platea", ["M326000125", "ECS099"]),
         ]),
    _kit("losacero_entrepiso", "28_Losacero_Deck", "Entrepiso en Losacero (Deck Metálico)", "Estructura", 28,
         {"area_m2": 70.0, "steel_beams_ratio_kg_m2": 22.0, "slab_thickness_m": 0.10},
         [
             _rule(*_E3, "SUMINISTRO, FABRICACION Y MONTAJE DE CORREAS Y VIGAS METALICAS PARA ENTREPISO", "kgf", "net_area * steel_beams_ratio_kg_m2", "{net_area:.2f} m² × {steel_beams_ratio_kg_m2:g} kgf/m² = {qty:.2f} kgf", "Vigas secundarias metálicas soporte losacero", ["EAR050", "M361611100"]),
             _rule(*_E3, "ENCOFRADO COLABORANTE TIPO LOSACERO CAL. 22 EN ENTREPISO", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Lámina colaborante calibre 22", ["EEM022", "B03042"]),
             _rule(*_E3, "SUMINISTRO, PREPARACION Y COLOCACION DE MALLA SOLDADA DE ACERO DE REFUERZO", "kgf", "net_area * 2.5", "{net_area:.2f} m² × 2.5 kgf/m² = {qty:.2f} kgf", "Malla electrosoldada de retracción", ["U723200210", "EAR009"]),
             _rule(*_E3, "S/C DE CONCRETO EN LOSA MACIZA TIPO LOSACERO RESISTENCIA F'C=250 KGF/CM2", "m3", "net_area * slab_thickness_m", "{net_area:.2f} m² × {slab_thickness_m:g}m = {qty:.2f} m³", "Concreto sobre placa colaborante", ["B02006", "B02005"]),
         ]),
    _kit("galpon_industrial", "29_Galpon_Metalico", "Galpón / Nave Industrial Metálica", "Estructura", 29,
         {"area_m2": 300.0, "steel_ratio_kg_m2": 32.0, "pedestal_count": 10},
         [
             _rule(*_E3, "CONCRETO DE Fc 250 kgf/cm2 PARA FUNDACIONES Y PEDESTALES", "m3", "pedestal_count * 0.85", "{pedestal_count:g} apoyos × 0.85 m³ = {qty:.2f} m³", "Bases y pedestales de pórticos", ["M325000125", "ECS120"]),
             _rule(*_E3, "SUMINISTRO DE PERNOS DE ANCLAJE PARA ESTRUCTURA METALICA", "kgf", "pedestal_count * 14.0", "{pedestal_count:g} apoyos × 14 kgf = {qty:.2f} kgf", "Pernos de anclaje en pedestales", ["M361151100", "M361152100"]),
             _rule(*_E3, "SUMINISTRO, FABRICACION, LIMPIEZA Y PROTECCION DE ESTRUCTURA METALICA CON PERFILES", "kgf", "net_area * steel_ratio_kg_m2", "{net_area:.2f} m² × {steel_ratio_kg_m2:g} kgf/m² = {qty:.2f} kgf", "Columnas, cerchas y correas de nave", ["M361611100", "M361611200"]),
             _rule(*_E4, "FONDO ANTICORROSIVO PARA ELEMENTOS Y ESTRUCTURAS METALICAS", "m2", "net_area * 0.60", "Área desarrollada ≈ {qty:.2f} m²", "Pintura anticorrosiva estructural", ["59FDD55D", "M464000001"], cond="include_comp", comp=True),
             _rule(*_E4, "SUMINISTRO, TRANSPORTE Y COLOCACION DE LAMINAS DE ACEROLIT PARA TECHOS", "m2", "net_area * 1.08", "{net_area:.2f} m² × 1.08 pendiente = {qty:.2f} m²", "Cubierta de techo del galpón", ["EEM714", "EAV015"]),
         ]),
    _kit("pilotes_cabezales", "30_Pilotes_Cabezal", "Pilotes y Cabezales de Pilotes", "Estructura", 30,
         {"pile_count": 8, "pile_length_m": 12.0, "cap_count": 4, "cap_vol_m3": 1.8},
         [
             _rule(*_E3, "PILOTES PERFORADOS CON EXTRACCION DE TIERRA DIAMETRO 50CM", "m", "pile_count * pile_length_m", "{pile_count:g} pilotes × {pile_length_m:g}m = {qty:.2f} ml", "Perforación y vaciado de pilotes", ["M321190050", "EP094"]),
             _rule(*_E3, "ENCOFRADO DE MADERA, TIPO RECTO, EN CABEZALES DE PILOTES Y BASES", "m2", "cap_count * 6.0", "{cap_count:g} cabezales × 6 m² = {qty:.2f} m²", "Encofrado lateral de cabezales", ["EEN006", "CEN003"]),
             _rule(*_E3, "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2", "kgf", "(pile_count * pile_length_m * 32.0) + (cap_count * cap_vol_m3 * 100.0)", "Jaulas + cabezales = {qty:.2f} kgf", "Acero longitudinal y espiral en pilotes y cabezales", ["CAR004", "M802111210"]),
             _rule(*_E3, "CONCRETO DE Fc 250 kgf/cm2 A LOS 28 DIAS PARA CABEZALES DE PILOTES", "m3", "cap_count * cap_vol_m3", "{cap_count:g}×{cap_vol_m3:g}m³ = {qty:.2f} m³", "Concreto en cabezales de pilotes", ["M325000125", "ECS120"]),
         ]),
    _kit("techo_machimbrado", "31_Machimbrado_Teja", "Techo Machihembrado con Teja Criolla", "Estructura", 31,
         {"area_m2": 65.0},
         [
             _rule(*_E4, "CONSTRUCCION DE TECHO DE MADERA MACHIHEMBRADA CON VIGAS Y PARES", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Entablado machihembrado y correas de madera (Motor V4)", []),
             _rule(*_E4, "PINTURA DE ESMALTE / BARNIZ EN TECHO MACHIHEMBRADO DE MADERA", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Sellado y acabado de madera", ["EAP184", "EAP185"], cond="include_comp", comp=True),
             _rule(*_E4, "IMPERMEABILIZACION EN TECHOS INCLINADOS DE MADERA CON MEMBRANA ASFALTICA", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Manto impermeabilizante bajo teja", ["M420810164", "EAI094"]),
             _rule(*_E4, "RECUBRIMIENTO EXTERIOR EN TECHOS CON TEJAS CRIOLLAS INCLUYENDO MORTERO", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Colocación de teja criolla", ["M413218007", "B05019"]),
         ]),
    _kit("cielo_raso", "32_Cielo_Raso", "Cielo Raso Suspendido", "Albañilería y Acabados", 32,
         {"area_m2": 50.0},
         [
             _rule(*_E4, "S/T/C DE CIELO RASO CON LAMINAS CON SUSPENSION DE ALUMINIO", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Cielo raso suspendido modulado", ["EAY023", "EAY024"]),
             _rule(*_E4, "PINTURA DE CAUCHO INTERIOR EN TECHOS Y LOSAS", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Pintura de acabado si aplica cielo liso", ["F2FD820D", "B10005"], cond="include_comp", comp=True),
         ]),

    # --- 33..36 FACHADA, CARPINTERÍA Y DEPORTES ---
    _kit("fachada_revestimiento", "33_Fachada_Exterior", "Fachada y Revestimiento Exterior", "Albañilería y Acabados", 33,
         {"area_m2": 90.0, "has_scaffolding": True},
         [
             _rule(*_E1, "PROTECCION DE FACHADA EN BASE A TABLEROS Y ANDAMIOS TUBULARES", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Andamios y protección en altura", ["832B2403"], cond="has_scaffolding"),
             _rule(*_E4, "REPICADO DE FRISO EXTERIOR EN PARED PARA ACONDICIONAMIENTO DE SUPERFICIE", "m2", "net_area * 0.40", "40% saneamiento = {qty:.2f} m²", "Saneamiento de friso dañado", ["72A82549"], cond="is_rehab"),
             _rule(*_E4, "CONSTRUCCION DE REVESTIMIENTO EXTERIOR EN PAREDES CON MORTERO A BASE DE CAL", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Friso exterior resistente a intemperie", ["M412202003", "6431E664"]),
             _rule(*_E4, "PINTURA DE CAUCHO EXTERIOR EN PAREDES INCLUYENDO FONDO ANTIALCALINO", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Pintura exterior elastomérica/caucho", ["EAP003"]),
         ]),
    _kit("ventanas_aluminio", "34_Ventanas_Aluminio", "Ventanas Panorámicas Aluminio y Vidrio", "Albañilería y Acabados", 34,
         {"area_m2": 12.0},
         [
             _rule(*_E4, "SUMINISTRO, TRANSPORTE Y COLOCACION DE VENTANAS CORREDERAS DE PERFILES DE ALUMINIO Y VIDRIO", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Ventanas panorámicas de aluminio y vidrio", ["M437023231", "EAH007"]),
         ]),
    _kit("puertas_carpinteria", "35_Puertas", "Puertas Batientes (Madera / Metálicas)", "Albañilería y Acabados", 35,
         {"count": 3, "material": "madera", "area_per_door_m2": 1.89},
         [
             _rule(*_E4, "S/T/I DE PUERTA BATIENTE DE MADERA ENTAMBORADA CON CERRADURA", "pza", "count", "{count:g} pza", "Puertas entamboradas de madera", ["V10006"], cond="material != 'metalica'"),
             _rule(*_E4, "S/T/C DE PUERTAS METALICAS ENTAMBORADAS CON LAMINA CAL 16 EN MARCO DE HIERRO", "m2", "count * area_per_door_m2", "{count:g} × {area_per_door_m2:g}m² = {qty:.2f} m²", "Puertas metálicas de seguridad", ["EAH039", "EAH037"], cond="material == 'metalica'"),
             _rule(*_E4, "CERRADURA PARA EMBUTIR EN PUERTAS ENTAMBORADAS CON CILINDRO Y PESTILLO", "pza", "count", "{count:g} pza", "Cerraduras adicionales de puerta metálica", ["GEL243"], cond="material == 'metalica' and include_comp", comp=True),
             _rule(*_E4, "PINTURA DE ESMALTE EN PUERTAS METALICAS", "m2", "count * area_per_door_m2 * 2.0", "{count:g}×{area_per_door_m2:g}×2 caras = {qty:.2f} m²", "Esmalte 2 caras en puertas metálicas", ["B10016", "EAP063"], cond="material == 'metalica' and include_comp", comp=True),
         ]),
    _kit("cancha_deportiva", "36_Cancha_Deportiva", "Cancha Deportiva Multiuso", "Vialidad y Drenajes", 36,
         {"area_m2": 420.0, "thickness_m": 0.12, "post_count": 4},
         [
             _rule(*_E8, "CONSTRUCCION DE BASES Y SUB-BASES DE GRANZON NATURAL", "m3", "net_area * 0.15", "{net_area:.2f} m² × 0.15m = {qty:.2f} m³", "Base granular nivelada", ["CBA024", "B02016"]),
             _rule(*_E3, "SUMINISTRO, PREPARACION Y COLOCACION DE MALLA SOLDADA DE ACERO DE REFUERZO", "kgf", "net_area * 2.5", "{net_area:.2f} m² × 2.5 kgf/m² = {qty:.2f} kgf", "Malla contra agrietamiento", ["U723200210", "EAR009"]),
             _rule(*_E8, "CONCRETO DE F'C 210 KGF/CM2 A LOS 28 DIAS PARA PAVIMENTOS Y LOSAS", "m3", "net_area * thickness_m", "{net_area:.2f} m² × {thickness_m:g}m = {qty:.2f} m³", "Losa deportiva de concreto", ["EP1061", "ECS162"]),
             _rule(*_E8, "DEMARCACION DE CANCHA DEPORTIVA CON PINTURA TRANSICAPA", "m", "perimeter * 1.5", "Líneas de cancha ≈ {qty:.2f} ml", "Pintura y demarcación reglamentaria", ["M800311000", "CDE017"]),
             _rule(*_E1, "CONSTRUCCION DE CERCAS DE MALLA CICLON CALIBRE NRO. 9", "m", "perimeter", "Perímetro = {qty:.2f} ml", "Cerca perimetral de cancha", ["CCR031"], cond="include_comp", comp=True),
             _rule(*_E5, "POSTE METALICO HEXAGONAL H=8M PARA CANCHAS DEPORTIVAS", "pza", "post_count", "{post_count:g} pza", "Postes de iluminación de cancha", ["M807213004"], cond="include_comp", comp=True),
         ]),

    # --- 37..42 HIDROSANITARIAS ---
    _kit("tanque_subterraneo", "37_Tanque_Subterr", "Tanque Subterráneo de Concreto Armado", "Hidrosanitaria", 37,
         {"length_m": 4.0, "width_m": 3.0, "height_m": 2.5, "wall_thickness_m": 0.25},
         [
             _rule(*_E2, "EXCAVACION PARA ESTRUCTURAS DE CUALQUIER PROFUNDIDAD", "m3", "(length_m + 0.8) * (width_m + 0.8) * (height_m + 0.4)", "Fosa tanque = {qty:.2f} m³", "Excavación para tanque subterráneo", ["M311110300", "025BA28F"]),
             _rule(*_E3, "PREPARACION Y VACIADO DE CONCRETO POBRE PARA ASIENTO DE FUNDACIONES", "m3", "(length_m + 0.6) * (width_m + 0.6) * 0.05", "Losa pobre = {qty:.2f} m³", "Sello de limpieza bajo tanque", ["V27E27", "ECS200"]),
             _rule(*_E3, "ENCOFRADO DE MADERA TIPO RECTO EN MUROS Y TANQUES", "m2", "2 * (length_m + width_m) * height_m * 2 + (length_m * width_m)", "Paredes 2 caras + tapa = {qty:.2f} m²", "Encofrado de paredes y losa tapa", ["CEN007"]),
             _rule(*_E3, "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2", "kgf", "(2 * (length_m + width_m) * height_m * wall_thickness_m + 2 * length_m * width_m * 0.22) * 115.0", "Vol concreto × 115 kgf/m³ = {qty:.2f} kgf", "Doble malla estructural impermeable", ["M802111210", "CAR004"]),
             _rule(*_E3, "CONCRETO DE F'C 210 KG/CM2 PARA LA CONSTRUCCION DE PAREDES Y TAPA DE TANQUE SUBTERRANEO", "m3", "2 * (length_m + width_m) * height_m * wall_thickness_m + 2 * length_m * width_m * 0.22", "Paredes + fondo + tapa = {qty:.2f} m³", "Concreto estructural de cisterna", ["LAI673", "LAI674"]),
             _rule(*_E4, "CONSTRUCCION DE REVESTIMIENTO DE PAREDES CON MORTERO UTILIZANDO ADITIVO HIDROFUGO", "m2", "2 * (length_m + width_m) * height_m + length_m * width_m", "Cara interna paredes + piso = {qty:.2f} m²", "Friso impermeable interior", ["EAA016", "EAA191"]),
         ]),
    _kit("sistema_hidroneumatico", "38_Hidroneumatico", "Sistema Hidroneumático y Bombeo", "Hidrosanitaria", 38,
         {"unit_count": 1, "pipe_length_m": 15.0, "valves_count": 3},
         [
             _rule(*_E6, "SUMINISTRO E INSTALACION DE SISTEMA HIDRONEUMATICO CON TANQUE DE PRESION Y BOMBA", "und", "unit_count", "{unit_count:g} sistema", "Equipo hidroneumático + tanque pulmón + presostato", ["EMI040", "EMI172", "EMI042", "GEL169", "LAI652"]),
             _rule(*_E6, "TUBERIA DE AGUAS CLARAS DE PLASTICO POLIPROPILENO SOLDADA MEDIANTE TERMOFUSION", "m", "pipe_length_m", "Manifold/succión {pipe_length_m:g} ml", "Tubería de interconexión y manifold", ["EST253", "EST252"]),
             _rule(*_E6, "S/I DE LLAVE ESFERICA TERMOFUSION DOBLE UNION", "pza", "valves_count", "{valves_count:g} pza", "Válvulas de corte y mantenimiento", ["EST110", "EST111"]),
             _rule(*_E5, "INSTALACION ELECTRICA TABLERO DE CONTROL PARA ARRANQUE DE BOMBA", "und", "unit_count", "{unit_count:g} und", "Protección y arranque automático hidroneumático", ["EII105", "GEL181"], cond="include_comp", comp=True),
         ]),
    _kit("colector_aguas_servidas", "39_Colector_Cloacas", "Colector Externo de Cloacas y Bocas de Visita", "Hidrosanitaria", 39,
         {"length_m": 50.0, "manhole_count": 2, "trench_depth_m": 1.60},
         [
             _rule(*_E2, "EXCAVACION EN TIERRA PARA ASIENTO DE FUNDACIONES Y ZANJAS DE TUBERIAS", "m3", "length_m * 0.85 * trench_depth_m", "{length_m:g}×0.85×{trench_depth_m:g}m = {qty:.2f} m³", "Excavación de zanja de colector", ["M311110300", "0283F67C"]),
             _rule(*_E6, 'TUBERIA DE PVC D=6" PARA AGUAS SERVIDAS CON FIJACION', "m", "length_m", "Long. = {qty:.2f} ml", "Tendido de tubería colectora sanitaria", ["EST105"]),
             _rule(*_E8, "CONSTRUCCION DE BASES DE CONCRETO PARA BOCAS DE VISITA PREFABRICADAS", "m3", "manhole_count * 1.2", "{manhole_count:g} bocas de visita = {qty:.2f} m³", "Bocas de visita de registro e inspección", ["CDC036", "CDC028"], cond="manhole_count > 0"),
             _rule(*_E2, "COMPACTACION DE RELLENO CON MATERIAL PROVENIENTE DE EXCAVACION EN ZANJAS", "m3", "length_m * 0.85 * trench_depth_m * 0.80", "80% de zanja = {qty:.2f} m³", "Relleno compactado sobre colector", ["V02002", "HCO061"], cond="include_comp", comp=True),
         ]),
    _kit("red_acueducto", "40_Red_Acueducto", "Red Externa de Acueducto (PEAD)", "Hidrosanitaria", 40,
         {"length_m": 60.0, "trench_depth_m": 1.10},
         [
             _rule(*_E2, "EXCAVACION EN TIERRA A MANO PARA ZANJAS DE TUBERIAS", "m3", "length_m * 0.65 * trench_depth_m", "{length_m:g}×0.65×{trench_depth_m:g}m = {qty:.2f} m³", "Excavación de zanja acueducto", ["M311110150", "0283F67C"]),
             _rule(*_E6, "TUBERIA DE PEAD NORMA 5 PARA LINEA PRINCIPAL DE ACUEDUCTO", "m", "length_m", "Long. = {qty:.2f} ml", "Tubería PEAD de agua potable", ["EST013", "EST012"]),
             _rule(*_E6, "PRUEBA HIDROSTATICA PARA TUBERIA DE AGUAS CLARAS", "m", "length_m", "Long. = {qty:.2f} ml", "Prueba hidrostática de presión", ["EST485"], cond="include_comp", comp=True),
             _rule(*_E2, "COMPACTACION DE RELLENO CON MATERIAL PROVENIENTE DE EXCAVACION EN ZANJAS", "m3", "length_m * 0.65 * trench_depth_m * 0.85", "Relleno zanja = {qty:.2f} m³", "Relleno compactado", ["V02002", "HCO061"], cond="include_comp", comp=True),
         ]),
    _kit("pozo_septico", "41_Pozo_Septico", "Pozo Séptico / Sumidero", "Hidrosanitaria", 41,
         {"unit_count": 1, "capacity_m3": 7.5},
         [
             _rule(*_E2, "EXCAVACION EN TIERRA PARA ASIENTO DE FUNDACIONES Y FOSAS", "m3", "unit_count * capacity_m3 * 1.45", "{unit_count:g}×{capacity_m3:g}×1.45 = {qty:.2f} m³", "Excavación de fosa séptica", ["M311110300", "0283F67C"]),
             _rule(*_E6, "CONSTRUCCION DE TANQUE SEPTICO DE UNA CAMARA CAPACIDAD UTIL 7.5 M3", "und", "unit_count", "{unit_count:g} und", "Cámara séptica completa con tapa", ["LAI647"]),
             _rule(*_E9, "CARGA A MANO Y BOTE DE MATERIAL PROVENIENTE DE LAS EXCAVACIONES", "m3", "unit_count * capacity_m3 * 1.30", "Vol desalojado = {qty:.2f} m³", "Retiro de tierra excavada", ["EMT022", "V27E22"], cond="include_comp", comp=True),
         ]),
    _kit("sistema_contra_incendio", "42_Contra_Incendio", "Sistema Contra Incendios (Extinción)", "Hidrosanitaria", 42,
         {"pipe_length_m": 45.0, "sprinkler_count": 12, "cabinet_count": 2, "has_siamese": True},
         [
             _rule(*_E6, 'TUBERIA DE ACERO AL CARBONO SCH 40 SOLDADA PINTADA DE ROJO CONTRA INCENDIO', "m", "pipe_length_m", "Long. = {qty:.2f} ml", "Red de tubería Sch40 contra incendio", ["GEL184", "V20F44"]),
             _rule(*_E6, "ROCIADOR DE SISTEMA DE INCENDIO PARA TUBERIA HG", "pto", "sprinkler_count", "{sprinkler_count:g} pto", "Rociadores automáticos", ["EIN026"], cond="sprinkler_count > 0"),
             _rule(*_E6, "SUMINISTRO E INSTALACION DE GABINETE METALICO CON MANGUERA CONTRA INCENDIO", "und", "cabinet_count", "{cabinet_count:g} und", "Cajetines equipados con manguera", ["EIN084", "EIN027", "EIN028"], cond="cabinet_count > 0"),
             _rule(*_E6, 'SUMINISTRO E INSTALACION DE CONEXION SIAMESA BRONCE 2 1/2" X 4"', "pza", "1.0", "1 siamesa fachada", "Toma siamesa de bomberos", ["EP1048", "GEL189"], cond="has_siamese and include_comp", comp=True),
         ]),

    # --- 43..47 ELÉCTRICAS, TELECOMUNICACIONES Y CLIMA ---
    _kit("acometida_electrica", "43_Acometida_Elect", "Acometida Eléctrica y Tablero Principal", "Eléctrica y Clima", 43,
         {"feeder_length_m": 30.0, "conductor_runs": 4, "panel_count": 1},
         [
             _rule(*_E5, "INSTALACION ELECTRICA DE CABLE DE COBRE TRENZADO REVESTIDO THW", "m", "feeder_length_m * conductor_runs", "{feeder_length_m:g}m × {conductor_runs:g} hilos = {qty:.2f} ml", "Conductores alimentadores principales", ["M521223023", "M521223018"]),
             _rule(*_E5, "S/I DE TABLERO ELECTRICO T-P1 CON BREAKERS DE PROTECCION", "und", "panel_count", "{panel_count:g} und", "Tablero de distribución principal", ["B11123"]),
             _rule(*_E4, "RANURADO A MANO EN PARED PARA TUBERIA ELECTRICA", "m", "feeder_length_m * 0.40", "Tramo empotrado = {qty:.2f} ml", "Regateo para ducto alimentador", ["FE717D99", "C395A2CD"], cond="include_comp", comp=True),
         ]),
    _kit("puesta_tierra", "44_Puesta_Tierra", "Sistema de Puesta a Tierra", "Eléctrica y Clima", 44,
         {"rod_count": 3, "ground_cable_m": 20.0},
         [
             _rule(*_E2, "EXCAVACION EN TIERRA A MANO PARA ZANJAS Y TANQUILLAS", "m3", "max(0.5, rod_count * 0.40)", "{rod_count:g} hoyos/zanjas = {qty:.2f} m³", "Excavación para malla de tierra", ["M311110150"], cond="include_comp", comp=True),
             _rule(*_E5, 'SOLDADURA EXOTERMICA ENTRE BARRA COPPERWELD 5/8" Y CONDUCTOR AWG 2/0', "pto", "rod_count", "{rod_count:g} pto", "Electrodos Copperweld con soldadura exotérmica", ["V28E02", "V30E01"]),
             _rule(*_E5, "CONDUCTOR DE COBRE PARA ENLACE DE PUESTA A TIERRA", "m", "ground_cable_m", "Long. = {qty:.2f} ml", "Cableado de malla y bajante a tablero", ["M521223023"]),
         ]),
    _kit("alumbrado_exterior", "45_Alumbrado_Ext", "Alumbrado Exterior / Vial con Postes", "Eléctrica y Clima", 45,
         {"pole_count": 4, "circuit_length_m": 80.0},
         [
             _rule(*_E3, "CONCRETO DE Fc 250 kgf/cm2 PARA FUNDACIONES DE POSTES", "m3", "pole_count * 0.35", "{pole_count:g} bases × 0.35 m³ = {qty:.2f} m³", "Fundaciones de concreto para postes", ["M325000125"]),
             _rule(*_E5, "POSTE METALICO HEXAGONAL H=8M PARA ALUMBRADO EXTERIOR", "pza", "pole_count", "{pole_count:g} pza", "Postes metálicos de iluminación", ["M807213004"]),
             _rule(*_E5, "SUMINISTRO Y COLOCACION DE LUMINARIA TIPO LED PARA ALUMBRADO PUBLICO 200W", "pza", "pole_count", "{pole_count:g} pza", "Luminarias LED de alta eficiencia", ["EIL082"]),
             _rule(*_E5, "INSTALACION ELECTRICA DE CABLE DE COBRE THW SUBTERRANEO", "m", "circuit_length_m * 2.0", "{circuit_length_m:g}m × 2 hilos = {qty:.2f} ml", "Alimentación eléctrica a postes", ["M521223023"]),
         ]),
    _kit("aire_acondicionado", "46_Aire_Acond", "Aire Acondicionado (Split + Punto Eléctrico)", "Eléctrica y Clima", 46,
         {"unit_count": 2, "btu": 12000},
         [
             _rule(*_E5, "SUMINISTRO E INSTALACION DE AIRE ACONDICIONADO SPLIT DE 12000 BTU", "und", "unit_count", "{unit_count:g} und", "Equipo Split 12000 BTU instalado", ["DOM001"], cond="btu <= 15000"),
             _rule(*_E5, "SUMINISTRO E INSTALACION DE AIRE ACONDICIONADO SPLIT DE 18000 BTU", "und", "unit_count", "{unit_count:g} und", "Equipo Split 18000+ BTU instalado", ["DOM002"], cond="btu > 15000"),
             _rule(*_E5, "PUNTO PARA TOMACORRIENTE DEDICADO 220V EN PARED", "pto", "unit_count", "{unit_count:g} pto", "Punto eléctrico dedicado por equipo", ["EIP036"], cond="include_comp", comp=True),
         ]),
    _kit("redes_voz_data", "47_Voz_Data_CCTV", "Redes Voz/Data y CCTV", "Eléctrica y Clima", 47,
         {"data_points": 6, "cable_runs_m": 120.0},
         [
             _rule(*_E5, "I.E. CONSTRUCCION DE PUNTO CON TUBERIA EMT EN PAREDES Y TECHOS", "pto", "data_points", "{data_points:g} pto", "Canalización metálica EMT para datos/cámaras", ["EIP006"]),
             _rule(*_E5, "SUMINISTRO DE CONECTORES RJ-45 PARA CABLE UTP VOZ Y DATA", "und", "data_points * 2", "{data_points:g} ptos × 2 extremos = {qty:.0f} und", "Conectorización RJ-45 certificada", ["EIA083"]),
             _rule(*_E5, "CABLEADO UTP CATEGORIA 6 PARA PUNTOS DE VOZ, DATA Y CCTV", "m", "cable_runs_m", "Long. = {qty:.2f} ml", "Tendido y etiquetado cable UTP (Motor V4)", [], cond="include_comp", comp=True),
         ]),

    # --- 48..50 VIALIDAD Y DRENAJES COMPLEMENTARIOS ---
    _kit("pavimento_rigido", "48_Pavimento_Rigido", "Pavimento Rígido de Concreto", "Vialidad y Drenajes", 48,
         {"area_m2": 300.0, "thickness_m": 0.18, "base_thickness_m": 0.15, "transport_km": 15.0},
         [
             _rule(*_E2, "EXCAVACION EN PRESTAMO Y SUMINISTRO DE MATERIAL DE PRESTAMO PARA SUB-BASE", "m3", "net_area * base_thickness_m", "{net_area:.2f} m² × {base_thickness_m:g}m = {qty:.2f} m³", "Material de préstamo seleccionado para sub-base", ["M312100000", "M212100000", "CMT075"], cond="include_comp", comp=True),
             _rule(*_E2, "COMPACTACION DE RELLENOS Y SUB-BASE CON EQUIPO COMPACTADOR", "m3", "net_area * base_thickness_m", "{net_area:.2f} m² × {base_thickness_m:g}m = {qty:.2f} m³", "Compactación mecánica de base y préstamo", ["M317000000", "CMT049", "CF278269"], cond="include_comp", comp=True),
             _rule(*_E8, "CONSTRUCCION DE BASE DE PIEDRA PICADA", "m3", "net_area * base_thickness_m", "{net_area:.2f} m² × {base_thickness_m:g}m = {qty:.2f} m³", "Base granular de piedra picada compactada", ["M319100000", "CBA004", "CBA003"]),
             _rule(*_E8, "ENCOFRADO DE MADERA TIPO RECTO EN BASES DE PAVIMENTO Y LOSAS", "m2", "perimeter * thickness_m", "Perím({perimeter:g}m) × {thickness_m:g}m = {qty:.2f} m²", "Formaleta lateral de losa vial", ["CEN008", "M341010114"]),
             _rule(*_E3, "SUMINISTRO, PREPARACION Y COLOCACION DE MALLA SOLDADA DE ACERO DE REFUERZO", "kgf", "net_area * 3.0", "{net_area:.2f} m² × 3.0 kgf/m² = {qty:.2f} kgf", "Refuerzo contra fisuración térmica", ["U723200210", "EAR009"]),
             _rule(*_E8, "CONCRETO DE F'C 250 KGF/CM2 A LOS 28 DIAS PARA LA CONSTRUCCION DE PAVIMENTOS", "m3", "net_area * thickness_m", "{net_area:.2f} m² × {thickness_m:g}m = {qty:.2f} m³", "Losa de pavimento rígido", ["EP1062", "EP1061"]),
             _rule(*_E8, "CORTE DE PAVIMENTO DE CONCRETO CON USO DE SIERRA CON DISCO DE DIAMANTE", "m", "max(10.0, net_area / 4.0)", "Juntas transversales/longitudinales = {qty:.2f} ml", "Corte aserrado de juntas de dilatación", ["HCO019", "INS036"], cond="include_comp", comp=True),
             _rule(*_E9, "TRANSPORTE NO URBANO EN CAMIONES DE TIERRA, AGREGADOS Y ESCOMBROS EN ESTADO SUELTO", "m3xkm", "net_area * base_thickness_m * 1.30 * transport_km", "Vol suelto × {transport_km:g} km = {qty:.2f} m3xkm", "Acarreo de material granular / préstamo", ["CPT377", "CPT375"], cond="include_comp", comp=True),
         ]),
    _kit("canales_torrenteras", "49_Canales_Drenaje", "Canales y Torrenteras de Concreto", "Vialidad y Drenajes", 49,
         {"length_m": 30.0, "channel_width_m": 1.20, "channel_height_m": 0.80, "wall_thickness_m": 0.15},
         [
             _rule(*_E2, "EXCAVACION EN TIERRA A MANO PARA ZANJAS Y CANALES", "m3", "length_m * channel_width_m * channel_height_m", "{length_m:g}×{channel_width_m:g}×{channel_height_m:g}m = {qty:.2f} m³", "Excavación de caja hidráulica", ["M311110300", "0283F67C"]),
             _rule(*_E8, "ENCOFRADO DE MADERA TIPO RECTO EN ALCANTARILLA DE CAJON Y CANALES RECTANGULARES", "m2", "length_m * (2 * channel_height_m + 0.3)", "{length_m:g}m × caras = {qty:.2f} m²", "Encofrado lateral de muros de canal", ["CCA100", "CEN008"]),
             _rule(*_E3, "SUMINISTRO, PREPARACION Y COLOCACION DE MALLA SOLDADA DE ACERO DE REFUERZO", "kgf", "length_m * (channel_width_m + 2 * channel_height_m) * 2.5", "Perím mojado × 2.5 kgf/m² = {qty:.2f} kgf", "Malla de refuerzo del canal", ["U723200210", "EAR009"]),
             _rule(*_E8, "REVESTIMIENTO DE CUNETAS Y CANALES CON CONCRETO DE RCC-210 KGF/CM2", "m3", "length_m * (channel_width_m + 2 * channel_height_m) * wall_thickness_m", "Sección revestida = {qty:.2f} m³", "Concreto hidráulico del canal", ["D6165F37", "01C35CDA"]),
         ]),
    _kit("senalizacion_defensas", "50_Senal_Defensas", "Señalización Vertical y Defensas Viales", "Vialidad y Drenajes", 50,
         {"guardrail_length_m": 40.0, "sign_count": 4},
         [
             _rule(*_E8, "COLOCACION DE LAMINAS DE DEFENSAS METALICAS TIPO FLEX BEAM", "m", "guardrail_length_m", "Long. = {qty:.2f} ml", "Defensa vial metálica instalada", ["CDF010", "CDF008"], cond="guardrail_length_m > 0"),
             _rule(*_E8, "SUMINISTRO DE SEÑALES DE TRANSITO REFLECTIVAS TIPO INFORMATIVAS O PREVENTIVAS", "m2", "sign_count * 0.60", "{sign_count:g} señales × 0.60 m² = {qty:.2f} m²", "Señalización vertical reflectiva", ["LAI204", "CDE001"], cond="sign_count > 0"),
         ]),

    # --- 51..53 ESPECIALIZADOS PULIDOS (POZOS PROFUNDOS, FACHADAS RAPEL/GUÍNDOLAS, BOMBAS CENTRÍFUGAS) ---
    _kit("pozo_profundo", "51_Pozo_Profundo", "Pozo Profundo de Agua (Perforación y Bombeo)", "Hidrosanitaria", 51,
         {"depth_m": 80.0, "hp": 10.0, "include_drilling": True, "include_pump": True},
         [
             _rule(*_E2, "PERFORACION DE POZO PROFUNDO DE AGUA CON EQUIPO PESADO", "m", "depth_m", "Prof. = {depth_m:g} m", "Perforación rotativa de pozo profundo", ["U114091102", "LIG078"], cond="include_drilling"),
             _rule(*_E6, "SUMINISTRO Y COLOCACION DE ENCAMISADO Y REJILLA FILTRO RANURADA PARA POZO PROFUNDO", "m", "depth_m", "Prof. = {depth_m:g} m", "Entubado ciego y filtro ranurado de captación (Motor V4)", [], cond="include_drilling"),
             _rule(*_E6, "EMPAQUE DE GRAVA CALIBRADA Y SELLO SANITARIO PARA POZO PROFUNDO", "m", "depth_m", "Columna = {depth_m:g} m", "Pre-filtro de grava y sello sanitario superior (Motor V4)", [], cond="include_drilling and include_comp", comp=True),
             _rule(*_E6, "LIMPIEZA Y DESARROLLO DEL POZO CON COMPRESOR 600 CFM O AIRE COMPRIMIDO", "día", "max(1.0, round(depth_m / 40.0))", "Desarrollo ≈ {qty:.0f} día(s)", "Pistoneo y desarrollo neumático del pozo", ["INS210"]),
             _rule(*_E6, "PRUEBA DE AFORO Y BOMBEO ESCALONADO EN POZO PROFUNDO", "hr", "24.0", "24 horas continuas", "Aforo y curva de abatimiento del pozo (Motor V4)", [], cond="include_comp", comp=True),
             _rule(*_E6, "SUMINISTRO, TRANSPORTE E INSTALACION DE BOMBA SUMERGIBLE PARA POZO PROFUNDO INCLUYE COLUMNA Y CABLE SUMERGIBLE", "sg", "1.0", "1 equipo sumergible ({hp:g} HP, {depth_m:g}m)", "Bomba sumergible, columna impulsión, cable y guaya", ["LIG087", "XXX101"], cond="include_pump"),
             _rule(*_E5, "INSTALACION ELECTRICA TABLERO DE CONTROL PARA ARRANQUE DE BOMBA SUMERGIBLE", "und", "1.0", "1 tablero arranque", "Tablero arrancador y protección eléctrica", ["EII105", "GEL181"], cond="include_pump and include_comp", comp=True),
         ]),
    _kit("fachada_rapel_guindolas", "52_Fachada_Rapel_Guind", "Rehabilitación de Fachadas Altas (Rapel o Guíndolas)", "Albañilería y Acabados", 52,
         {"area_m2": 180.0, "access_method": "rapel", "include_waterproofing": False},
         [
             _rule(*_E1, "RESANEO Y ACONDICIONAMIENTO DE LA SUPERFICIE A PINTAR EN FACHADAS ALTAS CON RAPEL", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Saneamiento de fachada alta a rapel (sin andamios)", ["EAA034"], cond="access_method != 'guindola'"),
             _rule(*_E4, "SELLADOR ANTIALCALINO EN FACHADAS ALTAS APLICADO A RAPEL", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Base antialcalina previa a pintura", ["EAP168"], cond="access_method != 'guindola' and include_comp", comp=True),
             _rule(*_E4, "PINTURA DE CAUCHO EXTERIOR EN FACHADAS ALTAS CON RAPEL. INCLUYE EQUIPOS Y MEDIDAS DE SEGURIDAD", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Pintura exterior suspendida a rapel", ["EAP210", "EAP209"], cond="access_method != 'guindola'"),
             _rule(*_E1, "RESANEO Y REPARACION DE FRISO EN FACHADAS ALTAS CON USO DE GUINDOLAS Y LINEAS DE VIDA", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Saneamiento de fachada alta con guíndola (Motor V4)", [], cond="access_method == 'guindola'"),
             _rule(*_E4, "SELLADOR ANTIALCALINO EN FACHADAS ALTAS CON USO DE GUINDOLAS", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Imprimación selladora desde guíndola (Motor V4)", [], cond="access_method == 'guindola' and include_comp", comp=True),
             _rule(*_E4, "PINTURA DE CAUCHO EXTERIOR EN FACHADAS ALTAS CON USO DE GUINDOLAS Y MEDIDAS DE SEGURIDAD", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Pintura de fachada con equipo guíndola (Motor V4)", [], cond="access_method == 'guindola'"),
             _rule(*_E4, "IMPERMEABILIZACION Y SELLADO ELASTOMERICO DE GRIETAS EN FACHADAS ALTAS", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Sellado hidrofugante/elastomérico de fachada (Motor V4)", [], cond="include_waterproofing"),
         ]),
    _kit("bomba_centrifuga", "53_Bomba_Centrifuga", "Instalación de Bomba Centrífuga / Electrobomba", "Hidrosanitaria", 53,
         {"unit_count": 1, "hp": 5.0, "pipe_length_m": 12.0, "valves_count": 3},
         [
             _rule(*_E3, "CONCRETO DE Fc 250 kgf/cm2 PARA BANCADA Y BASE DE EQUIPO DE BOMBEO", "m3", "unit_count * 0.25", "{unit_count:g} bancada(s) × 0.25 m³ = {qty:.2f} m³", "Base de concreto antivibratoria para bomba", ["M325000125"], cond="include_comp", comp=True),
             _rule(*_E6, "SUMINISTRO, TRANSPORTE E INSTALACION DE BOMBA CENTRIFUGA CON MOTOR ELECTRICO", "und", "unit_count", "{unit_count:g} bomba ({hp:g} HP)", "Electrobomba centrífuga instalada y alineada", ["XXX048", "GEL180", "XXX117"]),
             _rule(*_E6, "TUBERIA DE AGUAS CLARAS DE PLASTICO POLIPROPILENO SOLDADA MEDIANTE TERMOFUSION", "m", "pipe_length_m", "Succión + impulsión = {pipe_length_m:g} ml", "Tren de succión y descarga", ["EST253", "EST252"]),
             _rule(*_E6, "S/I DE LLAVE ESFERICA TERMOFUSION Y VALVULA CHECK", "pza", "valves_count", "{valves_count:g} pza", "Válvulas de seccionamiento y retención", ["EST110", "EST111"]),
             _rule(*_E5, "INSTALACION ELECTRICA TABLERO DE CONTROL PARA ARRANQUE DE BOMBA", "und", "unit_count", "{unit_count:g} tablero", "Tablero arrancador y protección térmica", ["EII105", "GEL181"], cond="include_comp", comp=True),
         ]),

    # --- 54..57 ESTRUCTURA AVANZADA, ETABS Y PATOLOGÍA ---
    _kit("muros_estructurales", "54_Muros_Estruct", "Muros Estructurales y Pantallas de Concreto (Corte / Sótano)", "Estructura", 54,
         {"length_m": 6.0, "height_m": 3.0, "thickness_m": 0.25, "steel_ratio_kg_m3": 145.0, "two_faces": True, "obra_limpia": False},
         [
             _rule(*_E3, "ENCOFRADO DE MADERA TIPO RECTO EN MUROS ESTRUCTURALES Y PANTALLAS (2 CARAS)", "m2", "length_m * height_m * 2.0", "{length_m:g}×{height_m:g}m × 2 caras = {qty:.2f} m²", "Encofrado vertical a dos caras de pantalla o núcleo", ["CEN007", "B02012"], cond="two_faces"),
             _rule(*_E3, "ENCOFRADO DE MADERA TIPO RECTO EN MUROS CONTRA TERRENO (1 CARA)", "m2", "length_m * height_m", "{length_m:g}×{height_m:g}m × 1 cara = {qty:.2f} m²", "Encofrado en una cara para muro de sótano", ["CEN007", "B02012"], cond="not two_faces"),
             _rule(*_E3, "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2 EN MUROS Y PANTALLAS", "kgf", "length_m * height_m * thickness_m * steel_ratio_kg_m3", "{length_m:g}×{height_m:g}×{thickness_m:g}m × {steel_ratio_kg_m3:g} kgf/m³ = {qty:.2f} kgf", "Doble malla vertical/horizontal y elementos de borde", ["M802111210", "U723110210", "CAR004"]),
             _rule(*_E3, "CONCRETO DE Fc 250 kgf/cm2 A LOS 28 DIAS, ACABADO CORRIENTE, PARA LA CONSTRUCCION DE MUROS Y PANTALLAS", "m3", "length_m * height_m * thickness_m", "{length_m:g}×{height_m:g}×{thickness_m:g}m = {qty:.2f} m³", "Concreto estructural en muros de corte / sótano", ["M339000125", "M339000120"], cond="not obra_limpia"),
             _rule(*_E3, "CONCRETO DE Fc 250 kgf/cm2 A LOS 28 DIAS, ACABADO OBRA LIMPIA, PARA LA CONSTRUCCION DE MUROS Y PANTALLAS", "m3", "length_m * height_m * thickness_m", "{length_m:g}×{height_m:g}×{thickness_m:g}m = {qty:.2f} m³", "Concreto en pantallas acabado obra limpia", ["M339000225", "M339000220"], cond="obra_limpia"),
             _rule(*_E4, "IMPERMEABILIZACION DE MUROS DE CONCRETO, UNA CARA, CON ASFALTO EN CALIENTE Y VELO", "m2", "length_m * height_m", "{length_m:g}×{height_m:g}m = {qty:.2f} m²", "Impermeabilización trasdós en muro de sótano", ["EAI067"], cond="not two_faces and include_comp", comp=True),
         ]),
    _kit("riostras_pedestales", "55_Riostras_Pedest", "Vigas de Riostra y Pedestales de Concreto Armado", "Estructura", 55,
         {"riostra_length_m": 24.0, "riostra_b_m": 0.30, "riostra_h_m": 0.40, "pedestal_count": 6, "pedestal_b_m": 0.45, "pedestal_h_m": 0.45, "pedestal_len_m": 1.20, "steel_ratio_kg_m3": 120.0},
         [
             _rule(*_E2, "EXCAVACION EN FUNDACIONES Y VIGAS DE RIOSTRAS", "m3", "riostra_length_m * (riostra_b_m + 0.20) * (riostra_h_m + 0.10)", "Zanja riostras = {qty:.2f} m³", "Excavación para vigas de arriostramiento", ["B02015", "M311110150"]),
             _rule(*_E3, "PREPARACION Y VACIADO DE CONCRETO POBRE PARA ASIENTO DE RIOSTRAS", "m3", "riostra_length_m * (riostra_b_m + 0.20) * 0.05", "Sello e=5cm = {qty:.2f} m³", "Solera de concreto pobre de nivelación", ["V27E27", "ECS200"], cond="include_comp", comp=True),
             _rule(*_E3, "ENCOFRADO DE MADERA TIPO RECTO EN VIGAS DE RIOSTRA, TIRANTES Y PEDESTALES", "m2", "riostra_length_m * 2.0 * riostra_h_m + pedestal_count * 2.0 * (pedestal_b_m + pedestal_h_m) * pedestal_len_m", "Caras riostras + pedestales = {qty:.2f} m²", "Encofrado de riostras y pedestales", ["EEN047", "CEN003"]),
             _rule(*_E3, "ACERO DE REFUERZO Fy 4200 kgf/cm2 PARA VIGAS DE RIOSTRA Y PEDESTALES", "kgf", "(riostra_length_m * riostra_b_m * riostra_h_m + pedestal_count * pedestal_b_m * pedestal_h_m * pedestal_len_m) * steel_ratio_kg_m3", "Vol × {steel_ratio_kg_m3:g} kgf/m³ = {qty:.2f} kgf", "Armadura longitudinal y estribos", ["B02004", "M802111210", "CAR004"]),
             _rule(*_E3, "CONCRETO DE Fc 250 kgf/cm2 PARA LA CONSTRUCCION DE VIGAS DE RIOSTRA Y TIRANTES", "m3", "riostra_length_m * riostra_b_m * riostra_h_m", "{riostra_length_m:g}×{riostra_b_m:g}×{riostra_h_m:g} = {qty:.2f} m³", "Concreto en vigas de riostra sísmicas", ["M325000125", "M325000120"]),
             _rule(*_E3, "CONCRETO DE Fc 250 kgf/cm2 A LOS 28 DIAS PARA LA CONSTRUCCION DE PEDESTALES", "m3", "pedestal_count * pedestal_b_m * pedestal_h_m * pedestal_len_m", "{pedestal_count:g} pedestales = {qty:.2f} m³", "Concreto en pedestales de columnas", ["M324000125", "ECI016", "ECI006"], cond="pedestal_count > 0"),
         ]),
    _kit("tablestacado_anclados", "56_Tablest_Anclado", "Tablestacado y Muros Anclados (Excavación Profunda)", "Estructura", 56,
         {"length_m": 20.0, "height_m": 6.0, "sheet_weight_kg_m2": 65.0, "anchor_levels": 2, "anchor_spacing_m": 2.5},
         [
             _rule(*_E3, "SUMINISTRO DE TABLESTACAS METALICAS PARA CORTINAS DE CONTENCION", "kgf", "length_m * height_m * sheet_weight_kg_m2", "{length_m:g}×{height_m:g}m × {sheet_weight_kg_m2:g} kgf/m² = {qty:.2f} kgf", "Acero de tablestacas hincadas", ["ECS143"]),
             _rule(*_E3, "HINCA DE TABLESTACAS METALICAS EN CORTINAS DE CONTENCION", "m2", "length_m * height_m", "{length_m:g}×{height_m:g}m = {qty:.2f} m²", "Hinca de tablestacado metálico", ["EES013", "EES014"]),
             _rule(*_E3, "PERFORACION, INYECCION Y TENSADO DE ANCLAJES ACTIVOS EN MUROS ANCLADOS", "m", "max(1.0, (length_m / max(0.5, anchor_spacing_m)) * anchor_levels) * 12.0", "Bulbos + longitud libre anclajes = {qty:.2f} ml", "Anclajes postensados de estabilización (Motor V4)", [], cond="anchor_levels > 0"),
             _rule(*_E3, "CONCRETO PROYECTADO (SHOTCRETE) CON MALLA ELECTROSOLDADA EN PANTALLAS ANCLADAS", "m2", "length_m * height_m", "{length_m:g}×{height_m:g}m = {qty:.2f} m²", "Revestimiento estructural proyectado (Motor V4)", [], cond="include_comp", comp=True),
         ]),
    _kit("refuerzo_cfrp", "57_Refuerzo_CFRP", "Reforzamiento Estructural con Fibra de Carbono (CFRP)", "Patología Estructural", 57,
         {"area_m2": 18.0, "shoring": True, "layers": 1},
         [
             _rule(*_E3, "APUNTALAMIENTO Y SOSTENIMIENTO DE ELEMENTOS ESTRUCTURALES", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Descarga temporal antes de reforzar", ["GEL001", "EEN001"], cond="shoring"),
             _rule(*_E1, "DESBASTE, LIMPIEZA MECANICA Y PREPARACION DE SUSTRATO DE CONCRETO PARA CFRP", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Desbaste de lechada y redondeo de aristas (Motor V4)", []),
             _rule(*_E3, "NIVELACION Y RESANEO CON MORTERO EPOXICO DE ALTA RESISTENCIA", "m3", "max(0.05, net_area * 0.015)", "{net_area:.2f} m² × 1.5cm = {qty:.2f} m³", "Nivelación de oquedades con mortero epóxico", ["GEL051", "GEL034"], cond="include_comp", comp=True),
             _rule(*_E3, "REFORZAMIENTO ESTRUCTURAL CON TEJIDO / LAMINAS DE FIBRA DE CARBONO (CFRP) Y RESINA EPOXICA", "m2", "net_area * layers", "{net_area:.2f} m² × {layers:g} capa(s) = {qty:.2f} m²", "Laminado unidireccional CFRP saturado en epóxico (Motor V4)", []),
         ]),

    # --- 58..62 ENERGÍA, ELECTROMECÁNICA Y GAS ---
    _kit("planta_electrica_ats", "58_Planta_ATS", "Planta Eléctrica + Transfer Switch Automático (ATS)", "Eléctrica y Clima", 58,
         {"kva": 60.0, "feeder_length_m": 25.0, "conductor_runs": 4},
         [
             _rule(*_E3, "CONCRETO DE Fc 250 kgf/cm2 PARA BANCADA ANTIVIBRATORIA DE PLANTA ELECTRICA", "m3", "1.80", "Bancada armada ≈ 1.80 m³", "Losa base y anclajes antivibratorios", ["M325000125"], cond="include_comp", comp=True),
             _rule(*_E5, "SUMINISTRO, TRANSPORTE E INSTALACION DE PLANTA ELECTRICA CON CABINA INSONORIZADA", "und", "1.0", "1 planta ({kva:g} kVA)", "Grupo electrógeno diésel/gas + puesta en marcha (Motor V4)", []),
             _rule(*_E5, "SUMINISTRO E INSTALACION DE TABLERO DE TRANSFERENCIA AUTOMATICA (ATS)", "und", "1.0", "1 ATS ({kva:g} kVA)", "Conmutador automático red / planta (Motor V4)", []),
             _rule(*_E5, "INSTALACION ELECTRICA DE CABLE DE COBRE TRENZADO THW PARA ACOMETIDA DE PLANTA", "m", "feeder_length_m * conductor_runs", "{feeder_length_m:g}m × {conductor_runs:g} hilos = {qty:.2f} ml", "Acometida entre grupo, ATS y tablero", ["M521223023", "M521223018"]),
             _rule(*_E5, 'SOLDADURA EXOTERMICA Y PUESTA A TIERRA PARA GRUPO ELECTROGENO', "pto", "2.0", "2 pto tierra", "Puesta a tierra de carcasa y neutro", ["V28E02", "V30E01"], cond="include_comp", comp=True),
         ]),
    _kit("solar_fotovoltaico", "59_Solar_FV", "Sistema Solar Fotovoltaico Híbrido", "Eléctrica y Clima", 59,
         {"panel_count": 10, "kwp": 5.5, "cable_runs_m": 60.0},
         [
             _rule(*_E3, "SUMINISTRO E INSTALACION DE ESTRUCTURA METALICA DE ALUMINIO PARA PANELES SOLARES", "und", "panel_count", "{panel_count:g} soportes", "Rieles y anclajes coplanares o inclinados (Motor V4)", []),
             _rule(*_E5, "SUMINISTRO E INSTALACION DE PANELES SOLARES FOTOVOLTAICOS MONOCRISTALINOS", "und", "panel_count", "{panel_count:g} paneles ({kwp:g} kWp)", "Módulos fotovoltaicos instalados (Motor V4)", []),
             _rule(*_E5, "SUMINISTRO E INSTALACION DE INVERSOR HIBRIDO SOLAR Y BANCO DE BATERIAS LIFEPO4", "und", "1.0", "1 sistema inversor/baterías ({kwp:g} kWp)", "Inversor híbrido, BMS y almacenamiento (Motor V4)", []),
             _rule(*_E5, "CABLEADO SOLAR DC Y ACOMETIDA AC CON PROTECCIONES SPD/BREAKERS", "m", "cable_runs_m", "Long. = {qty:.2f} ml", "Canalización, protecciones DC/AC y cableado", ["M521223023", "V20D99"], cond="include_comp", comp=True),
             _rule(*_E5, "PUESTA A TIERRA DE ARREGLO FOTOVOLTAICO CON BARRA COPPERWELD", "pto", "2.0", "2 pto tierra", "Puesta a tierra de bastidores e inversor", ["V28E02"], cond="include_comp", comp=True),
         ]),
    _kit("subestacion_pararrayos", "60_Subest_Pararr", "Subestación Eléctrica y Pararrayos", "Eléctrica y Clima", 60,
         {"transformer_count": 1, "kva": 30.0, "arresters_count": 1, "ground_rods": 3},
         [
             _rule(*_E5, "S/I DE TRANSFORMADOR DE DISTRIBUCION / BANCO DE TRANSFORMACION", "und", "transformer_count", "{transformer_count:g} und ({kva:g} kVA)", "Transformador de potencia MT/BT", ["B11151", "B11152"]),
             _rule(*_E5, "SUMINISTRO Y COLOCACION DE CRUCETA DOBLE CON CORTACORRIENTES PARA DERIVACION 13.8 KV", "Jgo", "transformer_count", "{transformer_count:g} jgo", "Herrajes y cortacorrientes MT", ["B00AB811", "2A665931"], cond="include_comp", comp=True),
             _rule(*_E5, "INSTALACION ELECTRICA DE PARARRAYOS DE PROTECCION ATMOSFERICA 15 KV", "pza", "arresters_count", "{arresters_count:g} pza", "Pararrayos y descargadores", ["EII036"], cond="arresters_count > 0"),
             _rule(*_E5, 'SISTEMA DE PUESTA A TIERRA CON BARRA COPPERWELD Y SOLDADURA EXOTERMICA', "pto", "ground_rods", "{ground_rods:g} pto", "Malla de tierra de subestación/pararrayos", ["V28E02", "V30E01"]),
         ]),
    _kit("climatizacion_central", "61_Clima_Central", "Climatización Central (Chiller, UMA y Ductería)", "Eléctrica y Clima", 61,
         {"uma_count": 1, "duct_length_m": 40.0, "diffuser_count": 8, "has_chiller_maint": False},
         [
             _rule(*_E5, "SUMINISTRO E INSTALACION DE UNIDAD MANEJADORA DE AIRE (UMA - FAN COIL) HASTA 15 TR", "und", "uma_count", "{uma_count:g} UMA", "Unidad manejadora de aire instalada", ["EMI049", "B13223", "B13224"]),
             _rule(*_E5, "FABRICACION E INSTALACION DE DUCTERIA EN LAMINA GALVANIZADA CON AISLAMIENTO TERMICO", "m", "duct_length_m", "Long. ductos = {qty:.2f} ml", "Red de ductos de suministro y retorno (Motor V4)", []),
             _rule(*_E5, 'S/I DE DIFUSOR DE AIRE CON CONTROL DE VOLUMEN Y CAJA GALVANIZADA', "pza", "diffuser_count", "{diffuser_count:g} difusores", "Difusores de inyección y rejillas de retorno", ["B13071", "B13072", "B13073"]),
             _rule(*_E4, "IMPERMEABILIZACION EN DUCTOS DE AIRE ACONDICIONADO EXTERIORES CON MEMBRANA", "m2", "duct_length_m * 1.40", "Área externa ductos ≈ {qty:.2f} m²", "Protección intemperie en ductos externos", ["EAI104", "EAI037"], cond="include_comp", comp=True),
             _rule(*_E5, "MANTENIMIENTO PREVENTIVO DE CHILLER DE AGUA HELADA", "und", "1.0", "1 chiller", "Puesta a punto de chiller existente", ["EMI035"], cond="has_chiller_maint"),
         ]),
    _kit("red_gas_glp", "62_Red_Gas_GLP", "Red de Gas Directo / GLP (Cobre, Válvulas y Prueba)", "Hidrosanitaria", 62,
         {"pipe_length_m": 30.0, "valves_count": 3, "tank_count": 1},
         [
             _rule(*_E6, 'S/I DE TUBERIA DE COBRE RIGIDA TIPO K D=1/2" A 1" PARA CONDUCCION DE GAS', "m", "pipe_length_m", "Long. = {qty:.2f} ml", "Red de distribución de gas en cobre tipo K", ["B13163", "B13165"]),
             _rule(*_E6, "S/I DE REGULADOR DE PRESION, VALVULAS DE CORTE Y CASETA PARA CILINDROS / TANQUE GLP", "und", "tank_count", "{tank_count:g} estación GLP", "Regulación de alta/baja presión y manifold (Motor V4)", []),
             _rule(*_E6, "LIMPIEZA Y PRESURIZACION DE TUBERIAS DE COBRE CON NITROGENO/HIDROGENO (PRUEBA HERMETICIDAD)", "bom", "max(1.0, round(pipe_length_m / 30.0))", "Prueba hermeticidad = {qty:.0f} bom", "Prueba certificada de fugas en red de gas", ["B13050"], cond="include_comp", comp=True),
             _rule(*_E4, "FONDO ANTICORROSIVO Y PINTURA DE ESMALTE AMARILLO IDENTIFICATIVO EN TUBERIAS DE GAS", "m2", "pipe_length_m * 0.15", "Sup. tubería ≈ {qty:.2f} m²", "Pintura normativa amarilla en tubería vista", ["EAP063"], cond="include_comp", comp=True),
         ]),

    # --- 63..65 HIDROSANITARIO Y RECREACIÓN ---
    _kit("tanque_elevado", "63_Tanque_Elevado", "Tanque Elevado (Torre Metálica o Concreto)", "Hidrosanitaria", 63,
         {"tower_weight_kgf": 1800.0, "tank_area_m2": 32.0, "foundation_m3": 3.5},
         [
             _rule(*_E2, "EXCAVACION EN TIERRA A MANO PARA FUNDACIONES DE TORRE ELEVADA", "m3", "foundation_m3 * 2.2", "Fosas zapatas = {qty:.2f} m³", "Excavación para bases de torre", ["M311110150", "M311110300"]),
             _rule(*_E3, "CONCRETO DE Fc 250 kgf/cm2 PARA FUNDACIONES Y PEDESTALES DE TORRE", "m3", "foundation_m3", "Vol = {qty:.2f} m³", "Zapatas y pedestales de apoyo", ["M325000125", "M324000125"]),
             _rule(*_E3, "SUMINISTRO, FABRICACION Y MONTAJE DE ESTRUCTURA METALICA SOLDADA PARA TORRE DE TANQUE", "kgf", "tower_weight_kgf", "Peso torre = {qty:.2f} kgf", "Torre metálica estructural elevada", ["M361511000"]),
             _rule(*_E4, "ACONDICIONAMIENTO E IMPERMEABILIZACION DE SUPERFICIE DE TANQUE ELEVADO", "m2", "tank_area_m2", "{tank_area_m2:g} m²", "Protección impermeable exterior de cuba", ["EAI101"], cond="include_comp", comp=True),
             _rule(*_E4, "FONDO ANTICORROSIVO PARA ESTRUCTURA METALICA DE TORRE", "m2", "tower_weight_kgf * 0.035", "Sup. perfiles ≈ {qty:.2f} m²", "Protección anticorrosiva de torre", ["59FDD55D", "M464000001"], cond="include_comp", comp=True),
         ]),
    _kit("planta_tratamiento_agua", "64_Planta_Tratam", "Trampa de Grasa, Biodigestor y Planta de Tratamiento", "Hidrosanitaria", 64,
         {"unit_count": 1, "excavation_m3": 14.0, "pipe_length_m": 20.0},
         [
             _rule(*_E2, "EXCAVACION EN TIERRA PARA FOSA DE PLANTA DE TRATAMIENTO / BIODIGESTOR", "m3", "excavation_m3", "Fosa = {qty:.2f} m³", "Excavación para tanque reactor/trampa", ["M311110300", "0283F67C"]),
             _rule(*_E3, "LOSA DE ASIENTO DE CONCRETO Fc 250 kgf/cm2 PARA PLANTA DE TRATAMIENTO", "m3", "max(1.0, excavation_m3 * 0.14)", "Losa base = {qty:.2f} m³", "Placa de apoyo y anclaje anti-flotación", ["M325000125"]),
             _rule(*_E6, "SUMINISTRO E INSTALACION DE PLANTA DE TRATAMIENTO MODULAR / BIODIGESTOR / TRAMPA DE GRASA", "und", "unit_count", "{unit_count:g} unidad", "Equipo de tratamiento biológico o separación (Motor V4)", []),
             _rule(*_E6, 'TUBERIA DE PVC D=6" PARA INTERCONEXION DE AGUAS SERVIDAS', "m", "pipe_length_m", "Long. = {qty:.2f} ml", "Líneas afluente y efluente", ["EST105"], cond="include_comp", comp=True),
             _rule(*_E6, "LIMPIEZA Y SUCCION INICIAL DE TRAMPA DE GRASA / CAMARA CON CAMION VACUUM", "und", "1.0", "1 servicio", "Mantenimiento/evacuación con equipo vactor", ["LIG134"], cond="is_rehab and include_comp", comp=True),
         ]),
    _kit("piscina_construccion", "65_Piscina", "Piscina y Cuarto de Bombas", "Vialidad y Drenajes", 65,
         {"length_m": 8.0, "width_m": 4.0, "depth_m": 1.40, "new_pool": True},
         [
             _rule(*_E2, "EXCAVACION EN TIERRA PARA VASO DE PISCINA", "m3", "(length_m + 0.6) * (width_m + 0.6) * (depth_m + 0.25)", "Vaso excavado = {qty:.2f} m³", "Excavación del vaso de piscina", ["M311110300", "0283F67C"], cond="new_pool"),
             _rule(*_E3, "ACERO DE REFUERZO Fy 4200 kgf/cm2 PARA VASO DE PISCINA", "kgf", "(length_m * width_m + 2 * (length_m + width_m) * depth_m) * 0.20 * 115.0", "Doble malla vaso = {qty:.2f} kgf", "Armadura de losa de fondo y paredes", ["M802111210", "CAR004"], cond="new_pool"),
             _rule(*_E3, "CONCRETO DE Fc 250 kgf/cm2 CON ADITIVO HIDROFUGO PARA MUROS Y FONDO DE PISCINA", "m3", "(length_m * width_m + 2 * (length_m + width_m) * depth_m) * 0.20", "Losa + muros = {qty:.2f} m³", "Vaso monolítico estructural impermeable", ["M339000125", "LAI673"], cond="new_pool"),
             _rule(*_E4, "IMPERMEABILIZACION EN PISCINAS CON MEMBRANA ASFALTICA / ELASTOMERICA", "m2", "length_m * width_m + 2 * (length_m + width_m) * depth_m", "Fondo + paredes = {qty:.2f} m²", "Membrana impermeabilizante de vaso", ["EAI041", "EAI107"]),
             _rule(*_E4, "PINTURA ESPECIAL / REVESTIMIENTO DE ACABADO EN PAREDES Y FONDO DE PISCINA", "m2", "length_m * width_m + 2 * (length_m + width_m) * depth_m", "Sup. húmeda = {qty:.2f} m²", "Acabado protector para agua tratada", ["EAP199"]),
             _rule(*_E6, "EQUIPO DE FILTRACION, BOMBA RECIRCULADORA, DESNATADOR Y BOQUILLAS DE PISCINA", "sg", "1.0", "1 sistema filtración", "Cuarto de bombas y accesorios hidráulicos (Motor V4)", [], cond="include_comp", comp=True),
         ]),

    # --- 66..68 ACABADOS MODERNOS Y SEGURIDAD ELECTRÓNICA ---
    _kit("cocina_granito", "66_Cocina_Granito", "Cocina Integral / Mesón y Tope de Granito", "Albañilería y Acabados", 66,
         {"counter_length_m": 3.5, "backsplash_area_m2": 3.0, "has_demolition": True},
         [
             _rule(*_E1, "DEMOLICION DE REVESTIMIENTO CERAMICO EN PARED Y MESON EXISTENTE", "m2", "backsplash_area_m2 + counter_length_m * 0.65", "Desmontaje área cocina = {qty:.2f} m²", "Demolición previa en remodelación", ["B01007", "V01007"], cond="has_demolition"),
             _rule(*_E4, "CONSTRUCCION DE REVESTIMIENTO EN PAREDES CON BALDOSAS DE CERAMICA/PORCELANATO (SALPICADERO)", "m2", "backsplash_area_m2", "{backsplash_area_m2:g} m²", "Salpicadero sobre mesón", ["M412110007", "EAZ010"], cond="include_comp", comp=True),
             _rule(*_E4, "S/I DE TOPE DE GRANITO SOBRE MUEBLE DE COCINA (INCLUYE ZOCALO Y PERFORACIONES)", "m", "counter_length_m", "Long. = {qty:.2f} ml", "Mesón/tope de granito pulido", ["B07052"]),
             _rule(*_E4, "SUMINISTRO E INSTALACION DE MUEBLE MODULAR DE COCINA INFERIOR Y AEREO", "m", "counter_length_m", "Long. = {qty:.2f} ml", "Gabinetes modulares hidrófugos (Motor V4)", []),
             _rule(*_E6, "S/I DE FREGADERO DE ACERO INOXIDABLE DE DOS PONCHERAS INCLUYE GRIFERIA Y LLAVES DE ARRESTO", "pza", "1.0", "1 fregadero", "Fregadero empotrado y grifería", ["M667420032", "B12016", "ESA004"]),
             _rule(*_E6, 'PUNTOS DE AGUAS BLANCAS Y NEGRAS PARA FREGADERO Y LAVAPLATOS', "pto", "3.0", "2 agua blanca + 1 desagüe", "Puntos hidrosanitarios de cocina", ["LIG058", "B12029"], cond="include_comp", comp=True),
         ]),
    _kit("vidrio_templado", "67_Vidrio_Templado", "Divisiones en Vidrio Templado y Fachada Ligera", "Albañilería y Acabados", 67,
         {"area_m2": 15.0, "door_count": 1, "has_demolition": False},
         [
             _rule(*_E1, "DESMONTAJE DE TABIQUE O PUERTA DE VIDRIO TEMPLADO EXISTENTE CON RECUPERACION", "und", "max(1.0, door_count)", "{door_count:g} und", "Retiro cuidadoso de hoja existente", ["B01061"], cond="has_demolition"),
             _rule(*_E4, "SUMINISTRO E INSTALACION DE TABIQUE DIVISORIO EN VIDRIO TEMPLADO 10MM CON PERFILES DE ALUMINIO", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Paños fijos de vidrio templado de seguridad (Motor V4)", []),
             _rule(*_E4, "S/I DE PUERTA DE VIDRIO TEMPLADO TIPO TEMPLEX 0.90X2.10M INCLUYE CERRADURA Y FRENO", "und", "door_count", "{door_count:g} puerta(s)", "Hoja abatible templada con freno hidráulico", ["B09024", "B09023"], cond="door_count > 0"),
             _rule(*_E4, "S/I DE TIRADORES Y HERRAJES DE ACERO INOXIDABLE EN PUERTA TEMPLEX", "und", "door_count", "{door_count:g} juego", "Manillas y herrajes complementarios", ["B09004"], cond="door_count > 0 and include_comp", comp=True),
         ]),
    _kit("control_acceso_cerco", "68_Acceso_Cerco", "Control de Acceso, Cerco Eléctrico y Portón Automatizado", "Eléctrica y Clima", 68,
         {"fence_length_m": 60.0, "reader_count": 2, "gate_motor_count": 1, "conduit_length_m": 45.0},
         [
             _rule(*_E5, "T/I DE TUBERIA DE HIERRO GALVANIZADO TIPO EMT D=3/4 PLG PARA SEGURIDAD ELECTRONICA", "m", "conduit_length_m", "Long. = {qty:.2f} ml", "Canalización EMT protegida", ["V20D99", "B11167"]),
             _rule(*_E5, "SUMINISTRO E INSTALACION DE LECTORA BIOMETRICA/TARJETA Y CERRADURA ELECTROMAGNETICA", "pza", "reader_count", "{reader_count:g} acceso(s)", "Control de acceso y soporte de cerradura", ["V20A80", "V20C70"], cond="reader_count > 0"),
             _rule(*_E5, "SUMINISTRO E INSTALACION DE MOTOR CORREDIZO/BATIENTE PARA PORTON AUTOMATIZADO", "und", "gate_motor_count", "{gate_motor_count:g} motor", "Automatización de portón vehicular con controles (Motor V4)", [], cond="gate_motor_count > 0"),
             _rule(*_E5, "INSTALACION DE CERCO ELECTRICO PERIMETRAL CON ENERGIZADOR, POSTES Y SIRENA", "m", "fence_length_m", "Perímetro = {qty:.2f} ml", "Cerco electrificado de 4 a 6 hilos + respaldo (Motor V4)", [], cond="fence_length_m > 0"),
         ]),

    # --- 69..70 URBANISMO, PAISAJISMO Y PUENTES ---
    _kit("paisajismo_riego", "69_Paisajismo_Riego", "Paisajismo, Arborización, Poda Técnica y Riego", "Preliminares", 69,
         {"area_m2": 200.0, "tree_count": 8, "prune_count": 0, "include_irrigation": True},
         [
             _rule(*_E1, "PODA Y TRATAMIENTO FITOSANITARIO DE ARBOLES HASTA 12M INCLUYE RETIRO", "und", "prune_count", "{prune_count:g} árboles", "Poda técnica preventiva", ["ARB003", "ARB004"], cond="prune_count > 0"),
             _rule(*_E1, "SUMINISTRO Y SIEMBRA DE ARBOLES ORNAMENTALES EN AREAS VERDES", "und", "tree_count", "{tree_count:g} árboles", "Plantación de especies ornamentales", ["ARB002"], cond="tree_count > 0"),
             _rule(*_E8, "ACONDICIONAMIENTO DE TERRENO VEGETAL Y SIEMBRA DE GRAMA NATURAL/ORNAMENTAL", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Cobertura vegetal y mantenimiento de grama", ["ARB033"]),
             _rule(*_E6, "SISTEMA DE RIEGO POR ASPERSION/GOTEO CON ELECTROVALVULAS Y PROGRAMADOR", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Red de riego automatizado de áreas verdes (Motor V4)", [], cond="include_irrigation and include_comp", comp=True),
         ]),
    _kit("puentes_pontones", "70_Puentes_Pontones", "Puentes / Pontones Menores y Pasarelas", "Vialidad y Drenajes", 70,
         {"span_length_m": 12.0, "deck_width_m": 7.5, "slab_thickness_m": 0.25, "abutment_vol_m3": 24.0},
         [
             _rule(*_E8, "ENCOFRADO DE MADERA TIPO RECTO EN PILAS, ESTRIBOS Y VIGAS DE PUENTES", "m2", "abutment_vol_m3 * 2.40", "Estribos/pilas = {qty:.2f} m²", "Encofrado estructural de estribos", ["CEN005", "CEN007"]),
             _rule(*_E8, "ENCOFRADO DE MADERA TIPO RECTO EN LOSA DE TABLERO SOBRE VIGAS DE PUENTES", "m2", "span_length_m * deck_width_m", "{span_length_m:g}×{deck_width_m:g}m = {qty:.2f} m²", "Encofrado de tablero de puente", ["CEN004", "CEN006"]),
             _rule(*_E3, "SUMINISTRO, PREPARACION Y COLOCACION DE ACERO DE REFUERZO Fy 4200 kgf/cm2 PARA PUENTES", "kgf", "(abutment_vol_m3 + span_length_m * deck_width_m * slab_thickness_m) * 135.0", "Vol total × 135 kgf/m³ = {qty:.2f} kgf", "Armadura pesada en estribos, vigas y losa", ["M802111210", "U723110210", "CAR004"]),
             _rule(*_E8, "CONCRETO DE Fc 250 A 300 KGF/CM2 PARA ESTRIBOS, VIGAS Y TABLERO DE PUENTE", "m3", "abutment_vol_m3 + span_length_m * deck_width_m * slab_thickness_m", "Estribos + tablero = {qty:.2f} m³", "Concreto estructural de puente", ["CF5411A1", "M339000125"]),
             _rule(*_E8, "SUMINISTRO Y COLOCACION DE APOYOS ELASTOMERICOS DE NEOPRENO Y JUNTAS DE DILATACION", "m", "deck_width_m * 2.0", "2 juntas × {deck_width_m:g}m = {qty:.2f} ml", "Neoprenos y juntas metálicas de tablero (Motor V4)", [], cond="include_comp", comp=True),
             _rule(*_E8, "SUMINISTRO E INSTALACION DE BARANDAS METALICAS VIALES Y PEATONALES EN PUENTE", "m", "span_length_m * 2.0", "2 bordes × {span_length_m:g}m = {qty:.2f} ml", "Barandas de protección lateral en tablero", ["CDF010"], cond="include_comp", comp=True),
         ]),
    _kit("reparacion_friso", "71_Reparac_Friso", "Reparación / Rehabilitación de Frisos (Pared o Techo)", "Albañilería y Acabados", 71,
         {"area_m2": 10.0, "surface": "pared_interior", "include_repicado": True, "include_masonry_patch": False, "masonry_patch_pct": 0.15, "include_paint": True},
         [
             _rule(*_E4, "REPICADO DE FRISO INTERIOR EN PARED PARA ACONDICIONAMIENTO DE SUPERFICIE", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Desprendimiento de friso flojo existente en pared interior", ["8F059BAA", "B01099"], cond="include_repicado and surface == 'pared_interior'"),
             _rule(*_E4, "REPICADO DE FRISO EXTERIOR EN PARED PARA ACONDICIONAMIENTO DE SUPERFICIE", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Desprendimiento de friso flojo existente en pared exterior", ["72A82549", "LAI059"], cond="include_repicado and surface == 'pared_exterior'"),
             _rule(*_E4, "REPICADO DE FRISO INTERIOR EN TECHO PARA ACONDICIONAMIENTO DE SUPERFICIE", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Desprendimiento de friso flojo existente en techo", ["4F60C128", "B01099"], cond="include_repicado and surface == 'techo'"),
             _rule(*_E4, "RESANEO PUNTUAL DE PARED DE BLOQUES DE ARCILLA DETERIORADOS", "m2", "max(0.25, net_area * masonry_patch_pct)", "{net_area:.2f} m² × {masonry_patch_pct:g} = {qty:.2f} m²", "Sustitución puntual de bloques rotos previo al friso", [], cond="include_masonry_patch"),
             _rule(*_E4, "CONSTRUCCION DE REVESTIMIENTO INTERIOR EN PAREDES CON MORTERO A BASE DE CAL, ACABADO LISO. INCLUYE FRISO BASE", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Friso nuevo interior hasta acabado liso", ["M412102003", "M412103003", "B05009"], cond="surface != 'pared_exterior'"),
             _rule(*_E4, "CONSTRUCCION DE REVESTIMIENTO EXTERIOR EN PAREDES CON MORTERO A BASE DE CAL, ACABADO LISO. INCLUYE FRISO BASE", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Friso nuevo exterior hasta acabado liso", ["M412202003"], cond="surface == 'pared_exterior'"),
             _rule(*_E4, "SELLADOR ANTIALCALINO EN PAREDES FRISADAS APLICADO CON RODILLO", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Imprimación antialcalina previa a pintura", ["EAP168"], cond="include_paint and include_comp", comp=True),
             _rule(*_E4, "PINTURA DE CAUCHO INTERIOR EN PAREDES", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Acabado final con pintura de caucho interior", ["63283667", "EAP005"], cond="include_paint and surface != 'pared_exterior' and surface != 'techo'"),
             _rule(*_E4, "PINTURA DE CAUCHO INTERIOR EN TECHOS Y LOSAS", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Acabado final con pintura de caucho en techo", ["F2FD820D", "B10005"], cond="include_paint and surface == 'techo'"),
             _rule(*_E4, "PINTURA DE CAUCHO EXTERIOR EN PAREDES", "m2", "net_area", "{area_src} = {qty:.2f} m²", "Acabado final con pintura de caucho exterior", ["EAP003"], cond="include_paint and surface == 'pared_exterior'"),
             _rule(*_E9, "TRANSPORTE Y BOTE DE ESCOMBROS HASTA 50 KMS", "m3", "net_area * 0.025 * 1.30", "{net_area:.2f} m² × 2.5cm × 1.30 = {qty:.2f} m³", "Bote de escombros de friso picado", ["V27E22", "V02003"], cond="include_repicado and include_comp", comp=True),
         ],
         description="Reparación de friso desprendido en pared existente sin construir pared nueva (surface: 'pared_interior' | 'pared_exterior' | 'techo')"),
]


def invalidate_kits_cache() -> None:
    """Invalida la caché en memoria de los kits constructivos tras cambios CRUD."""
    global _kits_cache
    with _kits_cache_lock:
        _kits_cache = None


def ensure_default_kits_seeded(db: Session) -> int:
    """Inserta los 70 kits predeterminados si faltan en BD sin sobreescribir ediciones del admin."""
    global _seeded_once
    if db is None:
        return 0
    existing_ids = {row[0] for row in db.query(ConstructiveKit.kit_id).all()}
    added = 0
    for kdef in DEFAULT_KITS_DEFINITIONS:
        if kdef["kit_id"] in existing_ids:
            continue
        db.add(ConstructiveKit(
            kit_id=kdef["kit_id"],
            name=kdef["name"],
            category=kdef["category"],
            sheet_name=kdef["sheet_name"],
            description=kdef["description"],
            is_active=True,
            sort_order=kdef["sort_order"],
            default_params=kdef["default_params"],
            items_template=kdef["items_template"],
        ))
        added += 1
    if added > 0:
        db.commit()
        invalidate_kits_cache()
        logger.info("[Kits] Sembrados %d kits constructivos en BD.", added)
    _seeded_once = True
    return added


def _row_to_dict(row: ConstructiveKit) -> Dict[str, Any]:
    return {
        "id": row.id,
        "kit_id": row.kit_id,
        "name": row.name,
        "category": row.category,
        "sheet_name": row.sheet_name,
        "description": row.description or "",
        "is_active": bool(row.is_active),
        "sort_order": int(row.sort_order or 100),
        "default_params": dict(row.default_params or {}),
        "items_template": list(row.items_template or []),
    }


def get_all_kits(db: Optional[Session] = None, active_only: bool = False) -> List[Dict[str, Any]]:
    """Obtiene los kits constructivos desde BD (con fallback a DEFAULT_KITS_DEFINITIONS)."""
    global _kits_cache
    if db is None:
        return [dict(k) for k in DEFAULT_KITS_DEFINITIONS if not active_only or k.get("is_active", True)]

    if _kits_cache is None or not _seeded_once:
        try:
            ensure_default_kits_seeded(db)
            rows = db.query(ConstructiveKit).order_by(ConstructiveKit.sort_order.asc(), ConstructiveKit.id.asc()).all()
            loaded = [_row_to_dict(r) for r in rows] if rows else [dict(k) for k in DEFAULT_KITS_DEFINITIONS]
            with _kits_cache_lock:
                _kits_cache = loaded
        except Exception as exc:
            logger.warning("[Kits] No se pudieron leer kits desde BD, usando defaults: %s", exc)
            db.rollback()
            return [dict(k) for k in DEFAULT_KITS_DEFINITIONS]

    with _kits_cache_lock:
        snapshot = list(_kits_cache or DEFAULT_KITS_DEFINITIONS)
    return [k for k in snapshot if not active_only or k.get("is_active", True)]


def build_kit_prompt_guide(db: Optional[Session] = None) -> str:
    """Genera una guía compacta de los kits activos para inyectar al LLM extractor."""
    kits = get_all_kits(db=db, active_only=True)
    lines: List[str] = []
    for k in kits:
        params_str = ", ".join(k.get("default_params", {}).keys())
        lines.append(f'- "{k["kit_id"]}" [{k["category"]} - {k["name"]}]: {{{params_str}}}')
    return "\n".join(lines)


def build_compact_recipe_index(db: Optional[Session] = None) -> str:
    """
    Índice liviano por especialidad (sin volcar parámetros) para Step 1 sin sesgo de kits.
    """
    kits = get_all_kits(db=db, active_only=True)
    by_cat: Dict[str, List[str]] = {}
    for k in kits:
        by_cat.setdefault(str(k.get("category") or "General"), []).append(str(k["kit_id"]))
    return "\n".join(f"- {cat}: {', '.join(ids)}" for cat, ids in by_cat.items())


# Compatibilidad directa con constantes/interfaces previas
KIT_BUILDERS: Dict[str, Any] = {k["kit_id"]: k for k in DEFAULT_KITS_DEFINITIONS}
KIT_METADATA: List[Dict[str, Any]] = [
    {"id": k["kit_id"], "sheet": k["sheet_name"], "title": k["name"], "params": k["default_params"]}
    for k in DEFAULT_KITS_DEFINITIONS
]
KIT_CATALOG_PROMPT_GUIDE: str = build_kit_prompt_guide(db=None)


_SHARED_LOGISTICS_CODES = {
    "V27E22", "V02003", "EOP245", "V02607", "M136010000", "EOP001", "EP1051", "EMT022", "CMT073",
}


def expand_detected_kits(
    detected_kits: List[Dict[str, Any]],
    work_type: str = "rehab",
    include_complementary: bool = True,
    db: Optional[Session] = None,
    require_explicit_dimensions: bool = False,
    takeoff_env: Optional[Dict[str, float]] = None,
) -> List[Dict[str, Any]]:
    """
    Expande los kits constructivos detectados (incluyendo múltiples instancias con distinto `label`)
    en capítulos COVENIN y partidas con cómputo calculado vía variables/fórmulas AST,
    consolidando partidas compartidas entre múltiples elementos.
    """
    if not detected_kits:
        return []

    kits_by_id = {k["kit_id"]: k for k in get_all_kits(db=db, active_only=True)}
    chapters_map: Dict[Tuple[str, str], List[Dict[str, Any]]] = {}
    _STRING_ENUM_PARAMS = {
        "element_kind", "access_method", "action", "block_type",
        "material", "roof_type", "system", "element", "surface",
    }

    for idx, entry in enumerate(detected_kits):
        if not isinstance(entry, dict):
            continue
        kit_id = str(entry.get("kit_id") or "").strip().lower()
        kdef = kits_by_id.get(kit_id)
        if kdef is None:
            continue
        instance_key = f"{kit_id}#{idx}"
        label = str(entry.get("label") or "").strip()[:60]
        raw_params = entry.get("params") if isinstance(entry.get("params"), dict) else {}
        resolved_params: Dict[str, Any] = {}
        unresolved_vars: List[str] = []

        for pk, pv in raw_params.items():
            if isinstance(pv, str) and pk not in _STRING_ENUM_PARAMS and pv.strip().lower() not in {"true", "false", "si", "sí", "no"}:
                val, missing = resolve_formula_value(pv, takeoff_env or {})
                if val is not None:
                    resolved_params[pk] = val
                else:
                    for m in (missing or [pv.strip()[:30]]):
                        if m not in unresolved_vars:
                            unresolved_vars.append(m)
            else:
                resolved_params[pk] = pv

        expanded_items = evaluate_declarative_kit(
            kit_id=kit_id,
            default_params=kdef.get("default_params") or {},
            items_template=kdef.get("items_template") or [],
            user_params=resolved_params,
            work_type=work_type,
            include_complementary=include_complementary,
            require_explicit_dimensions=require_explicit_dimensions,
        )
        for it in expanded_items:
            if unresolved_vars:
                it["quantity"] = 0.0
                it["quantity_estimated"] = True
                it["calculation"] = f"Por computar (requiere definir: {', '.join(unresolved_vars[:3])})"[:240]
            if label and float(it.get("quantity") or 0.0) > 0:
                it["calculation"] = f"[{label}] {it['calculation']}"[:240]

            key = (it["chapter_code"], it["chapter_title"])
            bucket = chapters_map.setdefault(key, [])
            norm_desc = " ".join(str(it["description"] or "").upper().split())
            norm_unit = str(it["unit"] or "").strip().lower()
            pref_0 = (it["preferred_codes"] or [""])[0]

            duplicate = None
            for prev in bucket:
                prev_desc = " ".join(str(prev["description"] or "").upper().split())
                prev_unit = str(prev["unit"] or "").strip().lower()
                prev_pref_0 = (prev.get("preferred_codes") or [""])[0]
                same_desc = (prev_desc == norm_desc and prev_unit == norm_unit)
                same_shared_logistics = (
                    pref_0 in _SHARED_LOGISTICS_CODES
                    and prev_pref_0 == pref_0
                    and prev_unit == norm_unit
                )
                if same_desc or same_shared_logistics:
                    duplicate = prev
                    break

            if duplicate is not None:
                same_instance = duplicate.get("_instance_key") == instance_key
                same_qty = abs(float(duplicate["quantity"] or 0.0) - float(it["quantity"] or 0.0)) < 0.02
                if same_instance or (pref_0 in _SHARED_LOGISTICS_CODES and same_qty):
                    duplicate["quantity"] = round(max(float(duplicate["quantity"] or 0.0), float(it["quantity"] or 0.0)), 4)
                else:
                    duplicate["quantity"] = round(float(duplicate["quantity"] or 0.0) + float(it["quantity"] or 0.0), 4)
                    duplicate["quantity_estimated"] = bool(duplicate.get("quantity_estimated") and it.get("quantity_estimated"))
                    if float(it.get("quantity") or 0.0) > 0:
                        duplicate["calculation"] = f"{duplicate['calculation']} + {it['calculation']}"[:240]
                continue

            bucket.append({
                "description": it["description"],
                "unit": it["unit"],
                "quantity": it["quantity"],
                "quantity_estimated": it["quantity_estimated"],
                "calculation": it["calculation"],
                "is_complementary": it["is_complementary"],
                "reason": (f"{label}: {it['reason']}"[:240] if label else it["reason"]),
                "preferred_codes": it["preferred_codes"],
                "kit_id": kit_id,
                "_instance_key": instance_key,
            })

    for b_items in chapters_map.values():
        for b_it in b_items:
            b_it.pop("_instance_key", None)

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
