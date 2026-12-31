from sqlalchemy.orm import Session, aliased
from sqlalchemy import func, or_, and_, text, case, literal, MetaData, exists
from types import SimpleNamespace
from typing import Any, Dict, List, Optional, Set, Tuple
import time
from app.db.models.costbase import (
    CostItem, CostMaterial, CostEquipment, CostLabor,
    CostAPUMaterial, CostAPUEquipment, CostAPULabor, CustomCostItem
)
from app.db.models.costbase_database import Cost360Database
from app.schemas.costbase import (
    CostMaterialUpdate, CostEquipmentUpdate, CostLaborUpdate,
    Cost360DatabaseCreate, Cost360DatabaseUpdate
)
import uuid
import json
import unicodedata
import re
import math
import logging
from app.services.user_semantic_cache import compute_description_embedding

logger = logging.getLogger(__name__)

_PUBLIC_META = MetaData()
_PUBLIC_COST_ITEM_TBL = CostItem.__table__.to_metadata(_PUBLIC_META, schema="public")
_PUBLIC_COST_MAT_TBL = CostMaterial.__table__.to_metadata(_PUBLIC_META, schema="public")
_PUBLIC_COST_EQ_TBL = CostEquipment.__table__.to_metadata(_PUBLIC_META, schema="public")
_PUBLIC_COST_LAB_TBL = CostLabor.__table__.to_metadata(_PUBLIC_META, schema="public")
_PUBLIC_APU_MAT_TBL = CostAPUMaterial.__table__.to_metadata(_PUBLIC_META, schema="public")
_PUBLIC_APU_EQ_TBL = CostAPUEquipment.__table__.to_metadata(_PUBLIC_META, schema="public")
_PUBLIC_APU_LAB_TBL = CostAPULabor.__table__.to_metadata(_PUBLIC_META, schema="public")

PublicCostItem = _PUBLIC_COST_ITEM_TBL.c
PublicCostMaterial = _PUBLIC_COST_MAT_TBL.c
PublicCostEquipment = _PUBLIC_COST_EQ_TBL.c
PublicCostLabor = _PUBLIC_COST_LAB_TBL.c
PublicCostAPUMaterial = _PUBLIC_APU_MAT_TBL.c
PublicCostAPUEquipment = _PUBLIC_APU_EQ_TBL.c
PublicCostAPULabor = _PUBLIC_APU_LAB_TBL.c

def validate_schema_name(schema_name: str) -> bool:
    """Valida estrictamente que el nombre de un esquema PostgreSQL sea alfanumÃ©rico con guiones bajos."""
    if not schema_name or not isinstance(schema_name, str):
        return False
    return bool(re.match(r'^[a-zA-Z0-9_]+$', schema_name))

def strip_accents(s: str) -> str:
    if not s:
        return s
    return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')

def unaccent_col(column):
    return func.f_unaccent(column)

def normalize_covenin_code(code: Optional[str]) -> str:
    """
    Normaliza un cÃ³digo COVENIN eliminando puntos, comas, guiones y espacios.
    Soporta partidas de Vialidad (R), HidrÃ¡ulica (HC) y Redes AÃ©reas (RA, ej: RA 2559 -> 2559RA).
    """
    if not code or not isinstance(code, str):
        return ""
    cleaned = code.strip().upper()
    cleaned = re.sub(r'[\.\,\-\s]+', '', cleaned)
    ra_match = re.match(r'^RA(\d+)$', cleaned)
    if ra_match:
        cleaned = f"{ra_match.group(1)}RA"
    return cleaned

def get_items_paginated(
    db: Session,
    skip: int = 0,
    limit: int = 50,
    search: Optional[str] = None,
    chapter: Optional[str] = None,
    categoria: Optional[str] = None,
    tipo_actividad: Optional[str] = None,
    search_desc: bool = True,
    search_insumos: bool = False,
    covenin: Optional[str] = None,
    database_id: str = "master",
    only_coded: bool = False,
    hidden_categories: Optional[str] = None,
    user_id: Optional[int] = None,
    is_superadmin: bool = False
) -> Tuple[int, List[dict]]:
    
    # Failsafe: Si ambos estÃ¡n apagados, forzar bÃºsqueda por descripciÃ³n por defecto
    if not search_desc and not search_insumos:
        search_desc = True
    
    # Determinar quÃ© base de datos estÃ¡ seleccionada y configurar la query apropiada
    if database_id in ("personalizada", "compartidos"):
        query = db.query(CustomCostItem)
        if database_id == "compartidos":
            if user_id is None:
                return 0, []
            query = query.filter(CustomCostItem.shared_with_user_id == user_id)
        else:
            query = query.filter(CustomCostItem.shared_with_user_id.is_(None))
            if user_id is not None:
                query = query.filter(CustomCostItem.user_id == user_id)
            else:
                return 0, []

        if search:
            words = search.split()
            all_filters = []
            for word in words:
                clean_word = strip_accents(word)
                word_filters = []
                if search_desc:
                    word_filters.append(unaccent_col(CustomCostItem.description).ilike(f"%{clean_word}%"))
                if search_insumos:
                    word_filters.append(unaccent_col(CustomCostItem.apu_data).ilike(f"%{clean_word}%"))
                if word_filters:
                    all_filters.append(or_(*word_filters))
            
            if all_filters:
                query = query.filter(and_(*all_filters))
        
        query_with_count = query.add_columns(func.count().over().label("full_count"))
        rows = query_with_count.order_by(CustomCostItem.created_at.desc()).offset(skip).limit(limit).all()
        if rows:
            total = rows[0][1]
            custom_items = [r[0] for r in rows]
        else:
            total = query.count() if skip > 0 else 0
            custom_items = []

        
        items = []
        for ci in custom_items:
            try:
                data = json.loads(ci.apu_data) if isinstance(ci.apu_data, str) else ci.apu_data
                if not isinstance(data, dict):
                    data = {}
                cod_par = (
                    data.get("cod_par") or
                    data.get("CodPar") or
                    (data.get("partida", {}).get("cod_par") if isinstance(data.get("partida"), dict) else None) or
                    (data.get("partida", {}).get("CodPar") if isinstance(data.get("partida"), dict) else None) or
                    ("CUST-" + ci.id[:4].upper())
                )
                cov_par = (
                    data.get("cov_par") or
                    data.get("CovPar") or
                    (data.get("partida", {}).get("cov_par") if isinstance(data.get("partida"), dict) else None) or
                    (data.get("partida", {}).get("CovPar") if isinstance(data.get("partida"), dict) else None)
                )

                materials_list = data.get('materials') or data.get('materiales') or []
                equipments_list = data.get('equipments') or data.get('equipos') or []
                labors_list = data.get('labors') or data.get('labor') or data.get('mano_obra') or []
                
                mat_total = sum(m.get('cantidad', 0) * m.get('precio_unitario', 0) * (1 + m.get('desperdicio', 0)/100) for m in materials_list)
                eq_total = sum(e.get('cantidad', 0) * e.get('depreciacion', 1.0) * e.get('precio_unitario', 0) for e in equipments_list) / (ci.performance or 1)
                
                lab_jornal = sum(l.get('cantidad', 0) * l.get('jornal', 0) for l in labors_list)
                lab_bono = sum(l.get('cantidad', 0) * l.get('bono', 0) for l in labors_list)
                lab_total = (lab_jornal + lab_bono + (lab_jornal * 4.17)) / (ci.performance or 1)
                
                subtotal_a = mat_total + eq_total + lab_total
                pre_uni = round(subtotal_a * 1.15 * 1.10, 4)
            except Exception:
                cod_par = "CUST-" + ci.id[:4].upper()
                cov_par = None
                pre_uni = 0.0

            items.append({
                "id": ci.id,
                "user_id": ci.user_id,
                "CodPar": cod_par,
                "Descri": ci.description,
                "CovPar": cov_par,
                "UniPar": ci.unit,
                "PreUni": pre_uni,
                "RenPar": ci.performance,
                "Categoria": "Custom",
                "TipoActividad": "Custom"
            })
        return total, items

    return _get_items_paginated_impl(
        db=db,
        skip=skip,
        limit=limit,
        search=search,
        chapter=chapter,
        categoria=categoria,
        tipo_actividad=tipo_actividad,
        search_desc=search_desc,
        search_insumos=search_insumos,
        covenin=covenin,
        database_id=database_id,
        only_coded=only_coded,
        hidden_categories=hidden_categories,
        is_superadmin=is_superadmin,
    )


def _build_costitem_filters(
    db: Session,
    model_cls: Any,
    apu_mat_cls: Any,
    mat_cls: Any,
    apu_eq_cls: Any,
    eq_cls: Any,
    apu_lab_cls: Any,
    lab_cls: Any,
    search: Optional[str] = None,
    chapter: Optional[str] = None,
    categoria: Optional[str] = None,
    tipo_actividad: Optional[str] = None,
    search_desc: bool = True,
    search_insumos: bool = False,
    covenin: Optional[str] = None,
    database_id: str = "master",
    only_coded: bool = False,
    hidden_categories: Optional[str] = None,
    is_superadmin: bool = False,
) -> List[Any]:
    """Construye los filtros SQLAlchemy parametrizables para CostItem (esquema activo o public)."""
    filters: List[Any] = []

    if search:
        words = search.split()
        all_filters: List[Any] = []
        for word in words:
            clean_word = strip_accents(word)
            word_filters: List[Any] = []
            if search_desc:
                word_filters.append(unaccent_col(model_cls.Descri).ilike(f"%{clean_word}%"))
            if search_insumos:
                word_filters.extend([
                    exists().where(
                        and_(
                            apu_mat_cls.CodPar == model_cls.CodPar,
                            mat_cls.CodMat == apu_mat_cls.CodIns,
                            unaccent_col(mat_cls.Descri).ilike(f"%{clean_word}%"),
                        )
                    ),
                    exists().where(
                        and_(
                            apu_eq_cls.CodPar == model_cls.CodPar,
                            eq_cls.CodEqu == apu_eq_cls.CodIns,
                            unaccent_col(eq_cls.Descri).ilike(f"%{clean_word}%"),
                        )
                    ),
                    exists().where(
                        and_(
                            apu_lab_cls.CodPar == model_cls.CodPar,
                            lab_cls.CodMan == apu_lab_cls.CodIns,
                            unaccent_col(lab_cls.Descri).ilike(f"%{clean_word}%"),
                        )
                    ),
                ])

            norm_word = normalize_covenin_code(clean_word)
            if len(norm_word) >= 3:
                word_filters.append(model_cls.CovPar.ilike(f"{norm_word}%"))
                word_filters.append(func.replace(model_cls.CovPar, '.', '').ilike(f"{norm_word}%"))
                word_filters.append(model_cls.CodPar.ilike(f"{norm_word}%"))
                if norm_word.endswith("RA"):
                    word_filters.append(model_cls.CovPar.ilike(f"%{norm_word}%"))
                    word_filters.append(func.replace(model_cls.CovPar, '.', '').ilike(f"%{norm_word}%"))
                elif norm_word.isdigit():
                    word_filters.append(model_cls.CovPar.ilike(f"{norm_word}RA%"))
                    word_filters.append(func.replace(model_cls.CovPar, '.', '').ilike(f"{norm_word}RA%"))

            if word_filters:
                all_filters.append(or_(*word_filters))

        if all_filters:
            filters.append(and_(*all_filters))

    if covenin:
        clean_cov = normalize_covenin_code(covenin)
        if clean_cov:
            if clean_cov == "R":
                filters.append(
                    and_(
                        model_cls.CovPar.ilike("R%"),
                        ~model_cls.CovPar.ilike("%RA"),
                        ~model_cls.CovPar.ilike("RA%"),
                    )
                )
            elif clean_cov == "RA":
                filters.append(
                    or_(
                        model_cls.CovPar.ilike("%RA"),
                        model_cls.CovPar.ilike("RA%"),
                        model_cls.Categoria == "RA",
                    )
                )
            elif clean_cov.startswith("PT"):
                pt_suffix = clean_cov[2:]
                if pt_suffix:
                    p_prefix = f"P{pt_suffix}"
                    filters.append(
                        or_(
                            model_cls.CovPar.ilike(f"{p_prefix}%"),
                            func.replace(model_cls.CovPar, '.', '').ilike(f"{p_prefix}%"),
                            model_cls.CovPar.ilike(f"{clean_cov}%"),
                            model_cls.CodPar.ilike(f"{clean_cov}%"),
                        )
                    )
                else:
                    filters.append(
                        or_(
                            model_cls.Categoria == "PETROLERA",
                            model_cls.CovPar.ilike("P%"),
                            model_cls.CovPar.ilike("PT%"),
                            model_cls.CodPar.ilike("PT%"),
                        )
                    )
            elif clean_cov == "V":
                filters.append(
                    or_(
                        model_cls.Categoria == "TELECOMUNICACIONES",
                        model_cls.CovPar.ilike("V%"),
                        model_cls.CodPar.ilike("V%"),
                    )
                )
            elif clean_cov.startswith("HC"):
                filters.append(
                    or_(
                        model_cls.CovPar.ilike(f"{clean_cov}%"),
                        model_cls.CodPar.ilike(f"{clean_cov}%"),
                    )
                )
            elif clean_cov.endswith("RA"):
                filters.append(
                    or_(
                        model_cls.CovPar.ilike(f"{clean_cov}%"),
                        model_cls.CovPar.ilike(f"%{clean_cov}%"),
                        model_cls.CodPar.ilike(f"{clean_cov}%"),
                    )
                )
            elif clean_cov.isdigit():
                filters.append(
                    or_(
                        model_cls.CovPar.ilike(f"{clean_cov}%"),
                        model_cls.CovPar.ilike(f"{clean_cov}RA%"),
                        model_cls.CodPar.ilike(f"{clean_cov}%"),
                    )
                )
            else:
                filters.append(
                    and_(
                        or_(
                            model_cls.CovPar.ilike(f"{clean_cov}%"),
                            func.replace(model_cls.CovPar, '.', '').ilike(f"{clean_cov}%"),
                            and_(
                                or_(
                                    model_cls.CovPar.is_(None),
                                    func.trim(model_cls.CovPar) == "",
                                    func.upper(model_cls.CovPar).like("%S/C%"),
                                    func.upper(model_cls.CovPar).like("%S/N%"),
                                    func.upper(model_cls.CovPar).like("%SIN COD%"),
                                ),
                                model_cls.CodPar.ilike(f"{clean_cov}%"),
                            ),
                        ),
                        or_(model_cls.Categoria.is_(None), model_cls.Categoria != "RA"),
                        or_(
                            model_cls.CovPar.is_(None),
                            and_(
                                ~model_cls.CovPar.ilike("%RA"),
                                ~model_cls.CovPar.ilike("RA%"),
                            ),
                        ),
                    )
                )

    if chapter:
        clean_chap = normalize_covenin_code(chapter)
        if clean_chap:
            if clean_chap == "R":
                filters.append(
                    and_(
                        model_cls.CovPar.ilike("R%"),
                        ~model_cls.CovPar.ilike("%RA"),
                        ~model_cls.CovPar.ilike("RA%"),
                    )
                )
            elif clean_chap == "RA":
                filters.append(
                    or_(
                        model_cls.CovPar.ilike("%RA"),
                        model_cls.CovPar.ilike("RA%"),
                        model_cls.Categoria == "RA",
                    )
                )
            else:
                chap_expr = or_(
                    model_cls.CovPar.ilike(f"{clean_chap}%"),
                    model_cls.CodPar.ilike(f"{clean_chap}%"),
                )
                if len(clean_chap) > 3 and db.query(model_cls.CodPar).filter(*filters, chap_expr).limit(1).first() is None:
                    fallback_chap = clean_chap[:-1]
                    while len(fallback_chap) >= 3:
                        cand_expr = or_(
                            model_cls.CovPar.ilike(f"{fallback_chap}%"),
                            model_cls.CodPar.ilike(f"{fallback_chap}%"),
                        )
                        if db.query(model_cls.CodPar).filter(*filters, cand_expr).limit(1).first() is not None:
                            chap_expr = cand_expr
                            break
                        fallback_chap = fallback_chap[:-1]
                filters.append(chap_expr)

    if categoria:
        filters.append(model_cls.Categoria == categoria)
    if tipo_actividad:
        filters.append(model_cls.TipoActividad == tipo_actividad)
    if only_coded and database_id == "master":
        covenin_regex = r'^\s*([A-Za-z]{1,2}[\.\-\s]?[0-9\.\-\s]+|[0-9\.\-\s]+RA|RA[\.\-\s]?[0-9]+)\s*$'
        filters.append(
            or_(
                model_cls.CovPar.op('~*')(covenin_regex),
                model_cls.CodPar.op('~*')(covenin_regex),
                model_cls.Categoria == 'RA',
            )
        )

    if hidden_categories and database_id == "master" and not covenin and not chapter and not is_superadmin:
        hc_list = [hc.strip() for hc in hidden_categories.split(',')]
        for hc in hc_list:
            if hc:
                filters.append(or_(model_cls.CovPar == None, ~model_cls.CovPar.startswith(hc)))

    return filters


def _dedup_key_expr(covpar_col: Any, codpar_col: Any) -> Any:
    """Expresión de clave de deduplicación por código COVENIN real (CovPar) o CodPar."""
    has_real_covpar = and_(
        covpar_col.isnot(None),
        func.trim(covpar_col) != "",
        ~func.upper(covpar_col).like("%S/C%"),
        ~func.upper(covpar_col).like("%S/N%"),
        ~func.upper(covpar_col).like("%SIN COD%"),
    )
    return case(
        (has_real_covpar, func.upper(func.trim(covpar_col))),
        else_=codpar_col,
    )


def get_catalog_total_count(db: Session, database_id: str = "master") -> int:
    """Retorna el total del catálogo maestro (16.859) para todas las bases no personalizadas."""
    active_schema = _get_active_schema_key(db)
    if database_id == "master" or active_schema == "public":
        return int(db.query(func.count(CostItem.CodPar)).scalar() or 0)
    return int(db.query(func.count(PublicCostItem.CodPar)).scalar() or 0)


def _select_costitem_columns(model_cls: Any, src_priority: int) -> List[Any]:
    """Columnas proyectadas de CostItem para combinar esquema activo y public."""
    return [
        model_cls.CodPar.label("CodPar"),
        model_cls.Descri.label("Descri"),
        model_cls.CovPar.label("CovPar"),
        model_cls.UniPar.label("UniPar"),
        model_cls.PreUni.label("PreUni"),
        model_cls.RenPar.label("RenPar"),
        model_cls.Categoria.label("Categoria"),
        model_cls.TipoActividad.label("TipoActividad"),
        literal(src_priority).label("src_priority"),
    ]


# Mantener get_items_paginated usando los helpers compartidos
def _get_items_paginated_impl(
    db: Session,
    skip: int,
    limit: int,
    search: Optional[str],
    chapter: Optional[str],
    categoria: Optional[str],
    tipo_actividad: Optional[str],
    search_desc: bool,
    search_insumos: bool,
    covenin: Optional[str],
    database_id: str,
    only_coded: bool,
    hidden_categories: Optional[str],
    is_superadmin: bool,
) -> Tuple[int, List[CostItem]]:
    covenin_regex = r'^\s*([A-Za-z]{1,2}[\.\-\s]?[0-9\.\-\s]+|[0-9\.\-\s]+RA|RA[\.\-\s]?[0-9]+)\s*$'
    active_schema = _get_active_schema_key(db)

    local_filters = _build_costitem_filters(
        db=db,
        model_cls=CostItem,
        apu_mat_cls=CostAPUMaterial,
        mat_cls=CostMaterial,
        apu_eq_cls=CostAPUEquipment,
        eq_cls=CostEquipment,
        apu_lab_cls=CostAPULabor,
        lab_cls=CostLabor,
        search=search,
        chapter=chapter,
        categoria=categoria,
        tipo_actividad=tipo_actividad,
        search_desc=search_desc,
        search_insumos=search_insumos,
        covenin=covenin,
        database_id=database_id,
        only_coded=only_coded,
        hidden_categories=hidden_categories,
        is_superadmin=is_superadmin,
    )

    if database_id == "master" or active_schema == "public":
        target_query = db.query(CostItem).filter(*local_filters)
        is_coded_item = and_(
            CostItem.CovPar.isnot(None),
            func.trim(CostItem.CovPar) != "",
            ~func.upper(CostItem.CovPar).like("%S/C%"),
            ~func.upper(CostItem.CovPar).like("%S/N%"),
            ~func.upper(CostItem.CovPar).like("%SIN COD%"),
            or_(CostItem.CovPar.op('~*')(covenin_regex), CostItem.Categoria == 'RA'),
        )
        sort_tier = case((is_coded_item, 0), else_=1)
        covenin_sort_key = func.upper(func.coalesce(func.nullif(func.trim(CostItem.CovPar), ""), CostItem.CodPar))
        query_with_count = target_query.add_columns(func.count().over().label("full_count"))
        if search:
            clean_search = strip_accents(search).lower().strip()
            ts_rank_expr = func.ts_rank(
                func.to_tsvector('spanish', func.f_unaccent(CostItem.Descri)),
                func.plainto_tsquery('spanish', clean_search),
            )
            sim_expr = func.similarity(func.lower(func.f_unaccent(CostItem.Descri)), clean_search)
            combined_score = (ts_rank_expr * 2.0) + sim_expr
            rows = query_with_count.order_by(combined_score.desc(), sort_tier, covenin_sort_key).offset(skip).limit(limit).all()
        else:
            rows = query_with_count.order_by(sort_tier, covenin_sort_key).offset(skip).limit(limit).all()
        if rows:
            return rows[0][1], [r[0] for r in rows]
        return (target_query.count() if skip > 0 else 0), []

    # Base clonada/mensual: listar exactamente las 16.859 partidas de public y superponer precios/datos locales de la página
    master_filters = _build_costitem_filters(
        db=db,
        model_cls=PublicCostItem,
        apu_mat_cls=PublicCostAPUMaterial,
        mat_cls=PublicCostMaterial,
        apu_eq_cls=PublicCostAPUEquipment,
        eq_cls=PublicCostEquipment,
        apu_lab_cls=PublicCostAPULabor,
        lab_cls=PublicCostLabor,
        search=search,
        chapter=chapter,
        categoria=categoria,
        tipo_actividad=tipo_actividad,
        search_desc=search_desc,
        search_insumos=search_insumos,
        covenin=covenin,
        database_id=database_id,
        only_coded=only_coded,
        hidden_categories=hidden_categories,
        is_superadmin=is_superadmin,
    )

    master_q = db.query(*_select_costitem_columns(PublicCostItem, 1)).filter(*master_filters)
    is_coded_item = and_(
        PublicCostItem.CovPar.isnot(None),
        func.trim(PublicCostItem.CovPar) != "",
        ~func.upper(PublicCostItem.CovPar).like("%S/C%"),
        ~func.upper(PublicCostItem.CovPar).like("%S/N%"),
        ~func.upper(PublicCostItem.CovPar).like("%SIN COD%"),
        or_(
            PublicCostItem.CovPar.op('~*')(covenin_regex),
            PublicCostItem.Categoria == 'RA',
        ),
    )
    sort_tier = case((is_coded_item, 0), else_=1)
    covenin_sort_key = func.upper(
        func.coalesce(func.nullif(func.trim(PublicCostItem.CovPar), ""), PublicCostItem.CodPar)
    )
    query_with_count = master_q.add_columns(func.count().over().label("full_count"))

    if search:
        clean_search = strip_accents(search).lower().strip()
        ts_rank_expr = func.ts_rank(
            func.to_tsvector('spanish', func.f_unaccent(PublicCostItem.Descri)),
            func.plainto_tsquery('spanish', clean_search),
        )
        sim_expr = func.similarity(func.lower(func.f_unaccent(PublicCostItem.Descri)), clean_search)
        combined_score = (ts_rank_expr * 2.0) + sim_expr
        rows = query_with_count.order_by(combined_score.desc(), sort_tier, covenin_sort_key).offset(skip).limit(limit).all()
    else:
        rows = query_with_count.order_by(sort_tier, covenin_sort_key).offset(skip).limit(limit).all()

    if not rows:
        total = int(db.query(func.count(PublicCostItem.CodPar)).filter(*master_filters).scalar() or 0) if skip > 0 else 0
        return total, []

    total = int(rows[0].full_count)
    page_cods = [r.CodPar for r in rows if r.CodPar]
    page_covs = [
        (r.CovPar or "").strip().upper()
        for r in rows
        if r.CovPar and (r.CovPar or "").strip() and "S/C" not in r.CovPar.upper() and "S/N" not in r.CovPar.upper()
    ]

    local_by_cod: Dict[str, CostItem] = {}
    local_by_cov: Dict[str, CostItem] = {}
    if page_cods or page_covs:
        local_filters_page = []
        if page_cods:
            local_filters_page.append(CostItem.CodPar.in_(page_cods))
        if page_covs:
            local_filters_page.append(func.upper(func.trim(CostItem.CovPar)).in_(page_covs))
        local_matches = db.query(CostItem).filter(or_(*local_filters_page)).all()
        for loc in local_matches:
            if loc.CodPar:
                local_by_cod[loc.CodPar] = loc
            cov_k = (loc.CovPar or "").strip().upper()
            if cov_k and cov_k not in local_by_cov:
                local_by_cov[cov_k] = loc

    items: List[CostItem] = []
    for r in rows:
        cov_k = (r.CovPar or "").strip().upper()
        loc_match = local_by_cod.get(r.CodPar) or (local_by_cov.get(cov_k) if cov_k else None)
        if loc_match is not None:
            items.append(loc_match)
        else:
            items.append(_row_to_cost_item(r))
    return total, items

def _row_to_cost_item(row: Any) -> CostItem:
    """Convierte una fila proyectada de PublicCostItem a instancia CostItem."""
    return CostItem(
        CodPar=row.CodPar,
        Descri=row.Descri,
        CovPar=row.CovPar,
        UniPar=row.UniPar,
        PreUni=row.PreUni,
        RenPar=row.RenPar,
        Categoria=row.Categoria,
        TipoActividad=row.TipoActividad,
    )


def _find_item_by_code_or_covpar_on(db: Session, selectable: Any, cols: Any, raw: str, clean: str) -> Optional[Any]:
    """Busca una partida por CodPar o CovPar exacto o normalizado sobre el modelo o tabla dada."""
    item = db.query(selectable).filter(
        or_(
            func.upper(cols.CodPar) == raw.upper(),
            func.upper(cols.CovPar) == raw.upper(),
        )
    ).first()
    if item:
        return item

    if len(clean) >= 3:
        item = db.query(selectable).filter(
            or_(
                func.replace(func.replace(func.replace(func.upper(cols.CodPar), '.', ''), '-', ''), ' ', '') == clean,
                func.replace(func.replace(func.replace(func.upper(cols.CovPar), '.', ''), '-', ''), ' ', '') == clean,
            )
        ).first()
        if item:
            return item
    return None


def _is_complementary_master_item(db: Session, item_code: str) -> bool:
    """Retorna True si el esquema activo no es public y la partida solo existe en public."""
    if _get_active_schema_key(db) == "public":
        return False
    return db.query(CostItem.CodPar).filter(CostItem.CodPar == item_code).first() is None


def get_item_by_code(db: Session, item_code: str) -> Optional[CostItem]:
    item = db.query(CostItem).filter(CostItem.CodPar == item_code).first()
    if item or _get_active_schema_key(db) == "public":
        return item
    pub = db.query(_PUBLIC_COST_ITEM_TBL).filter(PublicCostItem.CodPar == item_code).first()
    return _row_to_cost_item(pub) if pub else None


def get_item_by_code_or_covpar(db: Session, code_str: str) -> Optional[CostItem]:
    """
    Search CostItem by CodPar or CovPar (exact or normalized without punctuation),
    with automatic fallback to public for complementary items.
    """
    if not code_str:
        return None
    raw = code_str.strip()
    clean = normalize_covenin_code(raw)
    item = _find_item_by_code_or_covpar_on(db, CostItem, CostItem, raw, clean)
    if item or _get_active_schema_key(db) == "public":
        return item
    pub = _find_item_by_code_or_covpar_on(db, _PUBLIC_COST_ITEM_TBL, PublicCostItem, raw, clean)
    return _row_to_cost_item(pub) if pub else None

def get_similar_items_by_code_prefix(db: Session, code_str: str, limit: int = 5) -> Tuple[List[CostItem], str]:
    """
    Search up to `limit` CostItem rows matching the beginning of the code prefix.
    """
    if not code_str:
        return [], ""
    raw = code_str.strip()
    clean = normalize_covenin_code(raw)
    for length in (5, 4, 3):
        if len(clean) >= length:
            prefix = clean[:length]
            items = db.query(CostItem).filter(
                or_(
                    CostItem.CodPar.ilike(f"{prefix}%"),
                    CostItem.CovPar.ilike(f"{prefix}%")
                )
            ).limit(limit).all()
            if items:
                return items, prefix
    return [], ""

def get_apu_materials(db: Session, item_code: str):
    if _is_complementary_master_item(db, item_code):
        rows = db.query(
            PublicCostAPUMaterial.CodPar,
            PublicCostAPUMaterial.CodIns,
            PublicCostAPUMaterial.CanIns,
            PublicCostAPUMaterial.Desper,
            PublicCostMaterial.CodMat,
            PublicCostMaterial.Descri,
            PublicCostMaterial.UniMat,
            PublicCostMaterial.CosMat,
        ).join(
            _PUBLIC_COST_MAT_TBL,
            PublicCostAPUMaterial.CodIns == PublicCostMaterial.CodMat,
        ).filter(PublicCostAPUMaterial.CodPar == item_code).all()
        return [
            (
                CostAPUMaterial(CodPar=r.CodPar, CodIns=r.CodIns, CanIns=r.CanIns, Desper=r.Desper),
                CostMaterial(CodMat=r.CodMat, Descri=r.Descri, UniMat=r.UniMat, CosMat=r.CosMat),
            )
            for r in rows
        ]
    return db.query(CostAPUMaterial, CostMaterial)\
        .join(CostMaterial, CostAPUMaterial.CodIns == CostMaterial.CodMat)\
        .filter(CostAPUMaterial.CodPar == item_code).all()


def get_apu_equipments(db: Session, item_code: str):
    if _is_complementary_master_item(db, item_code):
        rows = db.query(
            PublicCostAPUEquipment.CodPar,
            PublicCostAPUEquipment.CodIns,
            PublicCostAPUEquipment.CanIns,
            PublicCostEquipment.CodEqu,
            PublicCostEquipment.Descri,
            PublicCostEquipment.CosDia,
        ).join(
            _PUBLIC_COST_EQ_TBL,
            PublicCostAPUEquipment.CodIns == PublicCostEquipment.CodEqu,
        ).filter(PublicCostAPUEquipment.CodPar == item_code).all()
        return [
            (
                CostAPUEquipment(CodPar=r.CodPar, CodIns=r.CodIns, CanIns=r.CanIns),
                CostEquipment(CodEqu=r.CodEqu, Descri=r.Descri, CosDia=r.CosDia),
            )
            for r in rows
        ]
    return db.query(CostAPUEquipment, CostEquipment)\
        .join(CostEquipment, CostAPUEquipment.CodIns == CostEquipment.CodEqu)\
        .filter(CostAPUEquipment.CodPar == item_code).all()


_TABULADOR_LABOR_RE = re.compile(r"^\d+-")
_MOB_LABOR_RE = re.compile(r"^MOB\d+", re.IGNORECASE)
_GARBAGE_LABOR_TOKENS = {"nan", "none", "null", ""}


def sanitize_apu_labor_pairs(pairs: List[Tuple[Any, Any]]) -> List[Tuple[Any, Any]]:
    """
    Limpia filas corruptas ('DESCRIPCION DE LA PARTIDA:', 'nan', cant <= 0) y elimina
    cuadrillas heredadas 'MOB...' duplicadas cuando la partida ya posee tabulador oficial.
    """
    if not pairs:
        return []

    cleaned: List[Tuple[Any, Any]] = []
    for rel, lab in pairs:
        cod = str(getattr(rel, "CodIns", None) or getattr(rel, "codigo", None) or "").strip()
        desc = str(getattr(lab, "Descri", None) or getattr(rel, "descripcion", None) or "").strip()
        qty = float(getattr(rel, "CanIns", None) or getattr(rel, "cantidad", 0.0) or 0.0)
        if not cod or cod.upper().startswith("DESCRIPCION"):
            continue
        if cod.lower() in _GARBAGE_LABOR_TOKENS or desc.lower() in _GARBAGE_LABOR_TOKENS:
            continue
        if qty <= 0.0:
            continue
        cleaned.append((rel, lab))

    has_tabulador = any(
        _TABULADOR_LABOR_RE.match(str(getattr(rel, "CodIns", None) or getattr(rel, "codigo", None) or "").strip())
        for rel, _ in cleaned
    )
    has_mob = any(
        _MOB_LABOR_RE.match(str(getattr(rel, "CodIns", None) or getattr(rel, "codigo", None) or "").strip())
        for rel, _ in cleaned
    )
    if has_tabulador and has_mob:
        cleaned = [
            (rel, lab)
            for rel, lab in cleaned
            if not _MOB_LABOR_RE.match(str(getattr(rel, "CodIns", None) or getattr(rel, "codigo", None) or "").strip())
        ]
    return cleaned


def get_apu_labors(db: Session, item_code: str):
    if _is_complementary_master_item(db, item_code):
        rows = db.query(
            PublicCostAPULabor.CodPar,
            PublicCostAPULabor.CodIns,
            PublicCostAPULabor.CanIns,
            PublicCostLabor.CodMan,
            PublicCostLabor.Descri,
            PublicCostLabor.Jornal,
            PublicCostLabor.Bono,
        ).join(
            _PUBLIC_COST_LAB_TBL,
            PublicCostAPULabor.CodIns == PublicCostLabor.CodMan,
        ).filter(PublicCostAPULabor.CodPar == item_code).all()
        pairs = [
            (
                CostAPULabor(CodPar=r.CodPar, CodIns=r.CodIns, CanIns=r.CanIns),
                CostLabor(CodMan=r.CodMan, Descri=r.Descri, Jornal=r.Jornal, Bono=r.Bono),
            )
            for r in rows
        ]
        return sanitize_apu_labor_pairs(pairs)
    pairs = db.query(CostAPULabor, CostLabor)\
        .join(CostLabor, CostAPULabor.CodIns == CostLabor.CodMan)\
        .filter(CostAPULabor.CodPar == item_code).all()
    return sanitize_apu_labor_pairs(pairs)

_RESOURCE_CATALOG_CACHE: Dict[Tuple[str, str, bool], Tuple[float, List[Dict[str, Any]]]] = {}
_RESOURCE_CACHE_TTL_SEC: float = 120.0
_COVENIN_VALID_REGEX: str = r'^\s*([A-Za-z]{1,2}[\.\-\s]?[0-9\.\-\s]+|[0-9\.\-\s]+RA|RA[\.\-\s]?[0-9]+)\s*$'
_MINOR_TOOL_CODES: Set[str] = {"ALB084", "ALB013", "COM024", "COM026", "ALB004", "ALB052", "ALB067", "SUB023"}
_MINOR_TOOL_KEYWORDS: Tuple[str, ...] = (
    "pala",
    "pico",
    "piqueta",
    "carretill",
    "andamio",
    "mandarria",
    "barra",
    "herramienta",
)


def invalidate_resource_catalog_cache() -> None:
    """Invalida la caché en memoria de catálogos de materiales, equipos y mano de obra."""
    _RESOURCE_CATALOG_CACHE.clear()


def _get_active_schema_key(db: Session) -> str:
    """Obtiene el esquema activo registrado en la sesión (por defecto 'public')."""
    return str(db.info.get("active_schema", "public"))


def _get_cached_materials(db: Session, all_items: bool) -> List[Dict[str, Any]]:
    """Retorna la lista ordenada de materiales desde caché en memoria (TTL 120s) o la construye desde PostgreSQL."""
    schema_key = _get_active_schema_key(db)
    cache_key = ("materials", schema_key, bool(all_items))
    now_mono = time.monotonic()
    cached_entry = _RESOURCE_CATALOG_CACHE.get(cache_key)
    if cached_entry is not None and (now_mono - cached_entry[0]) < _RESOURCE_CACHE_TTL_SEC:
        return cached_entry[1]

    used_codes: Optional[Set[str]] = None
    if not all_items:
        valid_items_condition = or_(
            CostItem.CovPar.op('~*')(_COVENIN_VALID_REGEX),
            CostItem.CodPar.op('~*')(_COVENIN_VALID_REGEX),
            CostItem.Categoria == 'RA',
        )
        raw_codes = (
            db.query(CostAPUMaterial.CodIns)
            .join(CostItem, CostAPUMaterial.CodPar == CostItem.CodPar)
            .filter(valid_items_condition)
            .distinct()
            .all()
        )
        used_codes = {str(r[0]) for r in raw_codes if r[0]}

    all_rows = db.query(CostMaterial).order_by(CostMaterial.ref_code, CostMaterial.CodMat).all()
    serialized: List[Dict[str, Any]] = []
    for item in all_rows:
        if used_codes is not None and item.CodMat not in used_codes and (not item.ref_code or item.ref_code not in used_codes):
            continue
        ref_str = item.ref_code or ""
        cod_str = item.CodMat or ""
        desc_str = item.Descri or ""
        serialized.append(
            {
                "CodMat": item.CodMat,
                "ref_code": item.ref_code,
                "Descri": item.Descri,
                "UniMat": item.UniMat,
                "CosMat": item.CosMat,
                "family_id": getattr(item, "family_id", None),
                "market_indicator_id": getattr(item, "market_indicator_id", None),
                "market_factor": getattr(item, "market_factor", None),
                "_search_blob": f"{ref_str} {cod_str} {desc_str}".lower(),
            }
        )

    _RESOURCE_CATALOG_CACHE[cache_key] = (now_mono, serialized)
    return serialized


def search_materials_paginated(
    db: Session,
    skip: int,
    limit: int,
    search: str,
    all_items: bool = True
) -> Tuple[int, List[Any]]:
    rows = _get_cached_materials(db, all_items=all_items)
    if search:
        q_lower = search.strip().lower()
        if q_lower:
            rows = [r for r in rows if q_lower in r["_search_blob"]]
    total = len(rows)
    sliced = rows[skip : skip + limit]
    return total, [SimpleNamespace(**r) for r in sliced]


def _get_cached_equipments(db: Session, all_items: bool) -> List[Dict[str, Any]]:
    """Retorna la lista ordenada de equipos desde caché en memoria (TTL 120s) o la construye desde PostgreSQL."""
    schema_key = _get_active_schema_key(db)
    cache_key = ("equipments", schema_key, bool(all_items))
    now_mono = time.monotonic()
    cached_entry = _RESOURCE_CATALOG_CACHE.get(cache_key)
    if cached_entry is not None and (now_mono - cached_entry[0]) < _RESOURCE_CACHE_TTL_SEC:
        return cached_entry[1]

    used_codes: Optional[Set[str]] = None
    if not all_items:
        valid_items_condition = or_(
            CostItem.CovPar.op('~*')(_COVENIN_VALID_REGEX),
            CostItem.CodPar.op('~*')(_COVENIN_VALID_REGEX),
            CostItem.Categoria == 'RA',
        )
        raw_codes = (
            db.query(CostAPUEquipment.CodIns)
            .join(CostItem, CostAPUEquipment.CodPar == CostItem.CodPar)
            .filter(valid_items_condition)
            .distinct()
            .all()
        )
        used_codes = {str(r[0]) for r in raw_codes if r[0]}

    all_rows = db.query(CostEquipment).order_by(CostEquipment.ref_code, CostEquipment.CodEqu).all()
    serialized: List[Dict[str, Any]] = []
    for item in all_rows:
        if used_codes is not None and item.CodEqu not in used_codes and (not item.ref_code or item.ref_code not in used_codes):
            continue
        ref_str = item.ref_code or ""
        cod_str = item.CodEqu or ""
        desc_str = item.Descri or ""
        serialized.append(
            {
                "CodEqu": item.CodEqu,
                "ref_code": item.ref_code,
                "Descri": item.Descri,
                "CosDia": item.CosDia,
                "precio": item.precio,
                "deprec_factor": item.deprec_factor,
                "_search_blob": f"{ref_str} {cod_str} {desc_str}".lower(),
                "_desc_lower": desc_str.lower(),
            }
        )

    _RESOURCE_CATALOG_CACHE[cache_key] = (now_mono, serialized)
    return serialized


def search_equipments_paginated(
    db: Session,
    skip: int,
    limit: int,
    search: str,
    all_items: bool = True,
    deprec_filter: Optional[str] = None
) -> Tuple[int, List[Any]]:
    rows = _get_cached_equipments(db, all_items=all_items)
    if search:
        q_lower = search.strip().lower()
        if q_lower:
            rows = [r for r in rows if q_lower in r["_search_blob"]]

    if deprec_filter:
        clean_filter = deprec_filter.strip().lower()
        if clean_filter in ("equal_1", "1", "1.0"):
            rows = [
                r for r in rows
                if r["deprec_factor"] is None or float(r["deprec_factor"]) >= 0.99
            ]
        elif clean_filter in ("less_1", "<1", "own"):
            rows = [
                r for r in rows
                if r["deprec_factor"] is not None and 0 < float(r["deprec_factor"]) < 0.99
            ]
        elif clean_filter == "minor_tools":
            rows = [
                r for r in rows
                if r["CodEqu"] in _MINOR_TOOL_CODES
                or any(kw in r["_desc_lower"] for kw in _MINOR_TOOL_KEYWORDS)
            ]
        elif clean_filter == "zero_price":
            rows = [
                r for r in rows
                if not r["precio"] or not r["CosDia"]
            ]

    total = len(rows)
    sliced = rows[skip : skip + limit]
    return total, [SimpleNamespace(**r) for r in sliced]


def _get_cached_labors(db: Session, all_items: bool) -> List[Dict[str, Any]]:
    """Retorna la lista ordenada de mano de obra desde caché en memoria (TTL 120s) o la construye desde PostgreSQL."""
    schema_key = _get_active_schema_key(db)
    cache_key = ("labors", schema_key, bool(all_items))
    now_mono = time.monotonic()
    cached_entry = _RESOURCE_CATALOG_CACHE.get(cache_key)
    if cached_entry is not None and (now_mono - cached_entry[0]) < _RESOURCE_CACHE_TTL_SEC:
        return cached_entry[1]

    used_codes: Optional[Set[str]] = None
    if not all_items:
        valid_items_condition = or_(
            CostItem.CovPar.op('~*')(_COVENIN_VALID_REGEX),
            CostItem.CodPar.op('~*')(_COVENIN_VALID_REGEX),
            CostItem.Categoria == 'RA',
        )
        raw_codes = (
            db.query(CostAPULabor.CodIns)
            .join(CostItem, CostAPULabor.CodPar == CostItem.CodPar)
            .filter(valid_items_condition)
            .distinct()
            .all()
        )
        used_codes = {str(r[0]) for r in raw_codes if r[0]}

    all_rows = db.query(CostLabor).order_by(CostLabor.ref_code, CostLabor.CodMan).all()
    serialized: List[Dict[str, Any]] = []
    for item in all_rows:
        if used_codes is not None and item.CodMan not in used_codes and (not item.ref_code or item.ref_code not in used_codes):
            continue
        ref_str = item.ref_code or ""
        cod_str = item.CodMan or ""
        desc_str = item.Descri or ""
        serialized.append(
            {
                "CodMan": item.CodMan,
                "ref_code": item.ref_code,
                "Descri": item.Descri,
                "Jornal": item.Jornal,
                "Bono": item.Bono,
                "_search_blob": f"{ref_str} {cod_str} {desc_str}".lower(),
            }
        )

    _RESOURCE_CATALOG_CACHE[cache_key] = (now_mono, serialized)
    return serialized


def search_labors_paginated(
    db: Session,
    skip: int,
    limit: int,
    search: str,
    all_items: bool = True
) -> Tuple[int, List[Any]]:
    rows = _get_cached_labors(db, all_items=all_items)
    if search:
        q_lower = search.strip().lower()
        if q_lower:
            rows = [r for r in rows if q_lower in r["_search_blob"]]
    total = len(rows)
    sliced = rows[skip : skip + limit]
    return total, [SimpleNamespace(**r) for r in sliced]

def get_categories_tree_data(db: Session):
    items = db.query(CostItem.Categoria, CostItem.TipoActividad).distinct().all()
    tree = {}
    for cat, sub in items:
        if cat:
            if cat not in tree:
                tree[cat] = set()
            if sub:
                tree[cat].add(sub)
                
    result = []
    for cat, subs in tree.items():
        result.append({
            "categoria": cat,
            "actividades": sorted(list(subs))
        })
    return sorted(result, key=lambda x: x["categoria"])

def update_material(db: Session, codigo: str, payload: CostMaterialUpdate):
    mat = db.query(CostMaterial).filter(CostMaterial.CodMat == codigo).first()
    if mat:
        if payload.CosMat is not None:
            mat.CosMat = payload.CosMat
        if payload.Descri is not None:
            mat.Descri = payload.Descri
        db.commit()
        db.refresh(mat)
        invalidate_resource_catalog_cache()
    return mat

def delete_material(db: Session, codigo: str):
    mat = db.query(CostMaterial).filter(CostMaterial.CodMat == codigo).first()
    if mat:
        db.delete(mat)
        db.commit()
        invalidate_resource_catalog_cache()
        return True
    return False

def update_equipment(db: Session, codigo: str, payload: CostEquipmentUpdate) -> Optional[CostEquipment]:
    eq = db.query(CostEquipment).filter(CostEquipment.CodEqu == codigo).first()
    if eq:
        factor = eq.deprec_factor if (eq.deprec_factor and eq.deprec_factor > 0) else 1.0
        if payload.precio is not None:
            eq.precio = float(payload.precio)
            eq.CosDia = round(float(payload.precio) * factor, 4)
        elif payload.CosDia is not None:
            eq.CosDia = float(payload.CosDia)
            eq.precio = round(float(payload.CosDia) / factor, 2)
        if payload.deprec_factor is not None:
            eq.deprec_factor = float(payload.deprec_factor)
            if eq.precio is not None:
                eq.CosDia = round(eq.precio * eq.deprec_factor, 4)
        if payload.Descri is not None:
            eq.Descri = payload.Descri
        db.commit()
        db.refresh(eq)
        invalidate_resource_catalog_cache()
    return eq

def delete_equipment(db: Session, codigo: str) -> bool:
    eq = db.query(CostEquipment).filter(CostEquipment.CodEqu == codigo).first()
    if eq:
        db.delete(eq)
        db.commit()
        invalidate_resource_catalog_cache()
        return True
    return False

def update_labor(db: Session, codigo: str, payload: CostLaborUpdate) -> Optional[CostLabor]:
    labor = db.query(CostLabor).filter(CostLabor.CodMan == codigo).first()
    if labor:
        if payload.Jornal is not None:
            labor.Jornal = payload.Jornal
        if payload.Bono is not None:
            labor.Bono = payload.Bono
        if payload.Descri is not None:
            labor.Descri = payload.Descri
        db.commit()
        db.refresh(labor)
        invalidate_resource_catalog_cache()
    return labor

def delete_labor(db: Session, codigo: str) -> bool:
    labor = db.query(CostLabor).filter(CostLabor.CodMan == codigo).first()
    if labor:
        db.delete(labor)
        db.commit()
        invalidate_resource_catalog_cache()
        return True
    return False

def save_custom_apu(
    db: Session,
    description: str,
    unit: str,
    performance: float,
    apu_data: str,
    user_id: Optional[int] = None
) -> CustomCostItem:
    if not description or not isinstance(description, str) or not description.strip():
        raise ValueError("La descripción de la partida personalizada no puede estar vacía.")
    if not apu_data or not isinstance(apu_data, str) or not apu_data.strip():
        raise ValueError("Los datos técnicos del APU (apu_data) no pueden estar vacíos.")

    clean_desc = description.strip()
    clean_unit = unit.strip() if (unit and isinstance(unit, str) and unit.strip()) else "und"
    clean_perf = float(performance) if (performance is not None and not math.isnan(float(performance))) else 1.0

    emb_str: Optional[str] = None
    try:
        emb_vec = compute_description_embedding(clean_desc)
        if emb_vec is not None:
            emb_str = json.dumps(emb_vec.tolist())
    except Exception as emb_err:
        logger.error("Error al generar embedding para CustomCostItem: %s", emb_err, exc_info=True)

    new_item_id = str(uuid.uuid4())

    try:
        data_obj = json.loads(apu_data) if isinstance(apu_data, str) else dict(apu_data)
        if isinstance(data_obj, dict):
            data_obj["id"] = new_item_id
            data_obj["custom_id"] = new_item_id
            if not data_obj.get("cod_par") or str(data_obj.get("cod_par")).startswith("NEW-"):
                data_obj["cod_par"] = f"CUST-{new_item_id[:8].upper()}"
            apu_data = json.dumps(data_obj, ensure_ascii=False)
    except Exception as data_err:
        logger.warning("No se pudo enriquecer apu_data con ID de CustomCostItem: %s", data_err)

    new_item = CustomCostItem(
        id=new_item_id,
        user_id=user_id,
        description=clean_desc,
        unit=clean_unit,
        performance=clean_perf,
        apu_data=apu_data,
        embedding=emb_str
    )

    try:
        db.add(new_item)
        db.commit()
        db.refresh(new_item)
        return new_item
    except Exception as exc:
        db.rollback()
        err_msg = str(exc).lower()
        if "embedding" in err_msg or "column" in err_msg:
            logger.warning("Columna 'embedding' ausente en cost360_custom_items. Auto-migrando esquema...")
            try:
                db.execute(text("ALTER TABLE cost360_custom_items ADD COLUMN IF NOT EXISTS embedding TEXT;"))
                db.commit()
                db.add(new_item)
                db.commit()
                db.refresh(new_item)
                logger.info("Auto-migración completada y CustomCostItem guardado exitosamente.")
                return new_item
            except Exception as auto_mig_err:
                db.rollback()
                logger.error("Error en auto-migración de embedding, aplicando fallback sin embedding: %s", auto_mig_err, exc_info=True)
                try:
                    insert_stmt = text("""
                        INSERT INTO cost360_custom_items (id, user_id, description, unit, performance, apu_data, created_at)
                        VALUES (:id, :user_id, :description, :unit, :performance, :apu_data, NOW())
                    """)
                    db.execute(insert_stmt, {
                        "id": new_item.id,
                        "user_id": user_id,
                        "description": clean_desc,
                        "unit": clean_unit,
                        "performance": clean_perf,
                        "apu_data": apu_data
                    })
                    db.commit()
                    logger.info("CustomCostItem guardado exitosamente mediante fallback sin columna embedding.")
                    return new_item
                except Exception as fallback_err:
                    db.rollback()
                    logger.error("Error crítico en fallback de guardado de CustomCostItem: %s", fallback_err, exc_info=True)
                    raise fallback_err
        logger.error("Error al persistir CustomCostItem en base de datos: %s", exc, exc_info=True)
        raise exc

def delete_custom_apu(
    db: Session,
    item_id: str,
    user_id: Optional[int] = None,
) -> bool:
    """Elimina un APU personalizado solo si pertenece al usuario autenticado.

    No hay excepciones para superadmin ni búsquedas por prefijo/código: el
    identificador debe ser el UUID exacto y el dueño debe coincidir.
    """
    if user_id is None:
        raise PermissionError("No tienes permiso para eliminar esta partida personalizada")

    clean_id = item_id.strip()
    item = (
        db.query(CustomCostItem)
        .filter(func.lower(CustomCostItem.id) == clean_id.lower())
        .first()
    )
    if not item:
        return False

    if item.user_id is None or int(item.user_id) != int(user_id):
        raise PermissionError("No tienes permiso para eliminar esta partida personalizada")

    db.delete(item)
    db.commit()
    return True


# Database Management CRUD Functions
def get_all_databases(db: Session):
    """Obtener todas las bases de datos Cost360"""
    return db.query(Cost360Database).order_by(Cost360Database.created_at.desc()).all()

def get_database_by_id(db: Session, database_id: str):
    """Obtener una base de datos por ID"""
    return db.query(Cost360Database).filter(Cost360Database.id == database_id).first()

def create_database(db: Session, payload: Cost360DatabaseCreate, created_by: Optional[str] = None):
    """
    Crear una nueva base de datos con Ã­ndices de inflaciÃ³n.

    Los factores de inflaciÃ³n (material_inflation, labor_inflation, equipment_inflation)
    se guardan como metadatos. El precio con factor se calcula dinÃ¡micamente en los
    endpoints de consulta (estrategia de precio virtual), sin duplicar filas de datos.
    """
    source_id = payload.source_database_id or 'master'
    source_db = get_database_by_id(db, source_id)
    if not source_db and source_id != 'master':
        raise ValueError(f"Base de datos origen '{source_id}' no encontrada")

    clean_name = re.sub(r'[^a-z0-9_]', '', payload.name.lower().replace(' ', '_'))
    if not clean_name:
        clean_name = 'db'
    new_db_id = f"{clean_name}_{str(uuid.uuid4())[:8]}"

    if not validate_schema_name(new_db_id):
        raise ValueError(f"Identificador de esquema generado no vÃ¡lido: {new_db_id}")

    logger.warning(f"[CREATE_DB_CRUD] Creating DB id={new_db_id} source={source_id} owner={created_by}")

    new_database = Cost360Database(
        id=new_db_id,
        name=payload.name,
        description=payload.description,
        is_master=False,
        is_active=True,
        material_inflation=payload.material_inflation or 0.0,
        labor_inflation=payload.labor_inflation or 0.0,
        equipment_inflation=payload.equipment_inflation or 0.0,
        source_database_id=source_id,
        created_by=created_by,
        owner_id=created_by
    )
    db.add(new_database)
    db.commit()
    
    # ClonaciÃ³n FÃ­sica vÃ­a Esquemas de PostgreSQL
    try:
        source_schema = "public" if source_id == "master" else source_id
        if not validate_schema_name(source_schema):
            raise ValueError(f"Identificador de esquema origen no vÃ¡lido: {source_schema}")
        logger.warning(f"[CREATE_DB_CRUD] Creating schema={new_db_id} from source_schema={source_schema}")
        
        # 1. Crear el esquema
        db.execute(text(f'CREATE SCHEMA "{new_db_id}"'))
        
        # 2. Copiar tablas
        tables_to_clone = [
            "cost360_materials",
            "cost360_equipment",
            "cost360_labor",
            "cost360_items",
            "cost360_apu_materials",
            "cost360_apu_equipment",
            "cost360_apu_labor"
        ]
        
        for table in tables_to_clone:
            logger.warning(f"[CREATE_DB_CRUD] Cloning table={table}")
            # Crear estructura e Ã­ndices (INCLUDING ALL)
            db.execute(text(f'CREATE TABLE "{new_db_id}"."{table}" (LIKE "{source_schema}"."{table}" INCLUDING ALL)'))
            # Copiar datos fÃ­sicos
            db.execute(text(f'INSERT INTO "{new_db_id}"."{table}" SELECT * FROM "{source_schema}"."{table}"'))
            
        db.commit()
        logger.warning(f"[CREATE_DB_CRUD] Schema cloned successfully id={new_db_id}")
    except Exception as e:
        logger.error(f"[CREATE_DB_CRUD] Schema clone FAILED: {str(e)}", exc_info=True)
        db.rollback()
        # Si falla la clonaciÃ³n fÃ­sica, revertimos la creaciÃ³n del registro
        db.delete(new_database)
        db.commit()
        raise ValueError(f"Error al clonar la base de datos fÃ­sicamente: {str(e)}")

    db.refresh(new_database)
    return new_database

def update_database(db: Session, database_id: str, payload: Cost360DatabaseUpdate):
    """Actualizar metadatos de una base de datos"""
    db_obj = get_database_by_id(db, database_id)
    if not db_obj:
        return None
    
    if payload.name is not None:
        db_obj.name = payload.name
    if payload.description is not None:
        db_obj.description = payload.description
    if payload.is_active is not None:
        db_obj.is_active = payload.is_active
    if getattr(payload, 'material_inflation', None) is not None:
        db_obj.material_inflation = payload.material_inflation
    if getattr(payload, 'labor_inflation', None) is not None:
        db_obj.labor_inflation = payload.labor_inflation
    if getattr(payload, 'equipment_inflation', None) is not None:
        db_obj.equipment_inflation = payload.equipment_inflation
    
    db.commit()
    db.refresh(db_obj)
    return db_obj

def delete_database(db: Session, database_id: str):
    """Eliminar una base de datos personalizada"""
    db_obj = get_database_by_id(db, database_id)
    if not db_obj:
        return False
    
    # No permitir eliminar la base maestra
    if db_obj.is_master:
        raise ValueError("No se puede eliminar la base de datos maestra")
    
    db.delete(db_obj)
    db.commit()
    
    # NUEVA LÃ“GICA: Si es la personalizada, limpiar la tabla nativa
    if database_id == "personalizada":
        db.query(CustomCostItem).delete()
        db.commit()
        return True
    
    # Validar que el identificador del esquema sea seguro
    if not validate_schema_name(database_id):
        raise ValueError(f"Identificador de esquema no vÃ¡lido: {database_id}")

    # Eliminar el esquema fÃ­sico en PostgreSQL
    try:
        db.execute(text(f'DROP SCHEMA IF EXISTS "{database_id}" CASCADE'))
        db.commit()
    except Exception as e:
        db.rollback()
        logger.error(f"Advertencia: No se pudo eliminar el esquema fÃ­sico {database_id}: {e}", exc_info=True)
        
    return True

def update_master_item(
    db: Session,
    item_code: str,
    descri: Optional[str] = None,
    unipar: Optional[str] = None,
    renpar: Optional[float] = None
) -> Optional[CostItem]:
    clean_code = item_code.strip() if item_code else ""
    if not clean_code:
        return None
    
    item = db.query(CostItem).filter(
        or_(
            CostItem.CodPar == clean_code,
            func.trim(CostItem.CodPar) == clean_code,
            CostItem.CovPar == clean_code,
            func.trim(CostItem.CovPar) == clean_code,
            getattr(CostItem, "ref_code", CostItem.CodPar) == clean_code
        )
    ).first()
    if not item:
        return None
    
    try:
        if descri is not None:
            item.Descri = descri.strip()
        if unipar is not None:
            item.UniPar = unipar.strip()
        if renpar is not None:
            try:
                item.RenPar = float(renpar)
            except (ValueError, TypeError):
                pass
            
        db.commit()
        db.refresh(item)
        return item
    except Exception as exc:
        db.rollback()
        logger.error("Error al actualizar partida maestra %s: %s", clean_code, exc, exc_info=True)
        raise

def delete_master_item(db: Session, item_code: str) -> bool:
    clean_code = item_code.strip() if item_code else ""
    if not clean_code:
        return False
        
    item = db.query(CostItem).filter(
        or_(
            CostItem.CodPar == clean_code,
            func.trim(CostItem.CodPar) == clean_code,
            CostItem.CovPar == clean_code,
            func.trim(CostItem.CovPar) == clean_code,
            getattr(CostItem, "ref_code", CostItem.CodPar) == clean_code
        )
    ).first()
    if not item:
        return False
    
    try:
        actual_code = item.CodPar
        # Cascade delete child relations manually to avoid FK constraint errors
        db.query(CostAPUMaterial).filter(CostAPUMaterial.CodPar == actual_code).delete(synchronize_session=False)
        db.query(CostAPUEquipment).filter(CostAPUEquipment.CodPar == actual_code).delete(synchronize_session=False)
        db.query(CostAPULabor).filter(CostAPULabor.CodPar == actual_code).delete(synchronize_session=False)
        
        # Delete the main item
        db.delete(item)
        db.commit()
        return True
    except Exception as exc:
        db.rollback()
        logger.error("Error al eliminar partida maestra %s: %s", clean_code, exc, exc_info=True)
        raise

def update_master_apu_details(
    db: Session,
    item_code: str,
    description: Optional[str] = None,
    unit: Optional[str] = None,
    performance: Optional[float] = None,
    materials: Optional[List[dict]] = None,
    equipments: Optional[List[dict]] = None,
    labors: Optional[List[dict]] = None
) -> Optional[CostItem]:
    if not item_code:
        raise ValueError("item_code is required")
        
    item = db.query(CostItem).filter(CostItem.CodPar == item_code).first()
    if not item:
        item = db.query(CostItem).filter(CostItem.CovPar == item_code).first()
    if not item:
        return None
        
    real_cod_par = item.CodPar

    if description is not None:
        item.Descri = description.strip()
        item.desc_limpia = description.strip()
    if unit is not None:
        item.UniPar = unit.strip()
    if performance is not None and performance > 0:
        item.RenPar = performance

    if equipments is not None:
        db.query(CostAPUEquipment).filter(CostAPUEquipment.CodPar == real_cod_par).delete(synchronize_session=False)
        for eq in equipments:
            cod_ins = eq.get("codigo") or eq.get("id")
            if not cod_ins or cod_ins == "s/c":
                continue
            can_ins = float(eq.get("cantidad") or 0.0)
            if can_ins <= 0:
                continue
            deprec = float(eq.get("depreciacion") or 1.0)
            eq_exists = db.query(CostEquipment).filter(CostEquipment.CodEqu == cod_ins).first()
            if not eq_exists:
                eq_exists = CostEquipment(
                    CodEqu=cod_ins,
                    Descri=eq.get("descripcion") or "Equipo",
                    CosDia=float(eq.get("precio_unitario") or 0.0)
                )
                db.add(eq_exists)
                db.flush()
            db.add(CostAPUEquipment(
                CodPar=real_cod_par,
                CodIns=cod_ins,
                CanIns=can_ins,
                Deprec=deprec
            ))

    if materials is not None:
        db.query(CostAPUMaterial).filter(CostAPUMaterial.CodPar == real_cod_par).delete(synchronize_session=False)
        for mat in materials:
            cod_ins = mat.get("codigo") or mat.get("id")
            if not cod_ins or cod_ins == "s/c":
                continue
            can_ins = float(mat.get("cantidad") or 0.0)
            if can_ins <= 0:
                continue
            desper = float(mat.get("desperdicio") or 0.0)
            mat_exists = db.query(CostMaterial).filter(CostMaterial.CodMat == cod_ins).first()
            if not mat_exists:
                mat_exists = CostMaterial(
                    CodMat=cod_ins,
                    Descri=mat.get("descripcion") or "Material",
                    UniMat=mat.get("unidad") or "und",
                    CosMat=float(mat.get("precio_unitario") or 0.0)
                )
                db.add(mat_exists)
                db.flush()
            db.add(CostAPUMaterial(
                CodPar=real_cod_par,
                CodIns=cod_ins,
                CanIns=can_ins,
                Desper=desper
            ))

    if labors is not None:
        db.query(CostAPULabor).filter(CostAPULabor.CodPar == real_cod_par).delete(synchronize_session=False)
        for lab in labors:
            cod_ins = lab.get("codigo") or lab.get("id")
            if not cod_ins or cod_ins == "s/c":
                continue
            can_ins = float(lab.get("cantidad") or 0.0)
            if can_ins <= 0:
                continue
            lab_exists = db.query(CostLabor).filter(CostLabor.CodMan == cod_ins).first()
            if not lab_exists:
                lab_exists = CostLabor(
                    CodMan=cod_ins,
                    Descri=lab.get("descripcion") or "Mano de Obra",
                    Jornal=float(lab.get("jornal") or lab.get("precio_unitario") or 0.0),
                    Bono=float(lab.get("bono") or 0.0)
                )
                db.add(lab_exists)
                db.flush()
            db.add(CostAPULabor(
                CodPar=real_cod_par,
                CodIns=cod_ins,
                CanIns=can_ins
            ))

    # Recalcular PreUni
    rendimiento = item.RenPar or 1.0
    if rendimiento <= 0:
        rendimiento = 1.0

    mat_tot = 0.0
    for rel, m in db.query(CostAPUMaterial, CostMaterial).join(CostMaterial, CostAPUMaterial.CodIns == CostMaterial.CodMat).filter(CostAPUMaterial.CodPar == real_cod_par).all():
        desp = (rel.Desper or 0.0) / 100.0
        mat_tot += (rel.CanIns or 0.0) * (m.CosMat or 0.0) * (1.0 + desp)

    eq_tot = 0.0
    for rel, e in db.query(CostAPUEquipment, CostEquipment).join(CostEquipment, CostAPUEquipment.CodIns == CostEquipment.CodEqu).filter(CostAPUEquipment.CodPar == real_cod_par).all():
        depr = rel.Deprec if rel.Deprec is not None else 1.0
        eq_tot += (rel.CanIns or 0.0) * (e.CosDia or 0.0) * depr
    eq_unit = eq_tot / rendimiento

    mo_tot = 0.0
    for rel, l in db.query(CostAPULabor, CostLabor).join(CostLabor, CostAPULabor.CodIns == CostLabor.CodMan).filter(CostAPULabor.CodPar == real_cod_par).all():
        jornal = l.Jornal or 0.0
        bono = l.Bono or 0.0
        mo_tot += (rel.CanIns or 0.0) * (jornal + bono + (jornal * 4.17))
    mo_unit = mo_tot / rendimiento

    subtotal_a = mat_tot + eq_unit + mo_unit
    item.PreUni = round(subtotal_a * 1.15 * 1.10, 2)

    db.commit()
    db.refresh(item)
    return item

