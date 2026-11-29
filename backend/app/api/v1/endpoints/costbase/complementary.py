"""Endpoints para analizar e incorporar partidas complementarias entre Base Maestra y bases clonadas."""
from __future__ import annotations

import re
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.v1.endpoints.arko import get_current_arko_admin
from app.core.config import settings
from app.core.logging import logger
from app.db.base import get_db
from app.db.models.arko import ArkoAdmin

router = APIRouter()

_SCHEMA_RE = re.compile(r"^[a-zA-Z0-9_]+$")

_DIFFERENTIAL_WHERE_SQL = """
    upper(trim(m."CodPar")) NOT IN (
        SELECT upper(trim("CodPar")) FROM "{target_schema}".cost360_items
    )
    AND (
        m."CovPar" IS NULL
        OR trim(m."CovPar") = ''
        OR upper(m."CovPar") LIKE '%S/C%'
        OR upper(m."CovPar") LIKE '%S/N%'
        OR upper(m."CovPar") LIKE '%SIN COD%'
        OR upper(trim(m."CovPar")) NOT IN (
            SELECT upper(trim(coalesce("CovPar", ''))) FROM "{target_schema}".cost360_items
        )
    )
"""


class ComplementarySyncRequest(BaseModel):
    target_database_id: str
    categories: Optional[List[str]] = None
    assign_category_name: Optional[str] = "COMPLEMENTARIOS"


def _require_superadmin(current_user: ArkoAdmin) -> None:
    user_email = (getattr(current_user, "email", None) or "").strip().lower()
    admin_email = (getattr(settings, "ADMIN_EMAIL", None) or "").strip().lower()
    site_cfg = getattr(current_user, "site_config", None)
    is_super = (
        bool(getattr(current_user, "is_superadmin", False))
        or (user_email != "" and user_email == "admin@arko360.net")
        or (admin_email != "" and user_email == admin_email)
        or bool(isinstance(site_cfg, dict) and site_cfg.get("is_superadmin"))
        or getattr(current_user, "role", "") in ("admin", "superadmin")
    )
    if not is_super:
        raise HTTPException(status_code=403, detail="Solo el superadministrador puede gestionar partidas complementarias.")


def _validate_target_schema(db: Session, target_database_id: str) -> str:
    clean = (target_database_id or "").strip()
    if not clean or clean in ("master", "personalizada", "compartidos", "public"):
        raise HTTPException(status_code=400, detail="Selecciona una base de datos destino distinta a la Base Maestra.")
    if not _SCHEMA_RE.match(clean):
        raise HTTPException(status_code=400, detail="Identificador de base de datos inválido.")
    exists = db.execute(
        text("SELECT to_regclass(:tbl)"),
        {"tbl": f'"{clean}".cost360_items'},
    ).scalar()
    if not exists:
        raise HTTPException(status_code=404, detail=f"La base de datos '{clean}' no tiene tabla cost360_items.")
    return clean


def _get_common_columns(db: Session, target_schema: str, table_name: str) -> List[str]:
    rows = db.execute(
        text("""
            SELECT p.column_name
            FROM information_schema.columns p
            JOIN information_schema.columns t
              ON p.column_name = t.column_name
             AND t.table_schema = :target_schema
             AND t.table_name = :table_name
            WHERE p.table_schema = 'public'
              AND p.table_name = :table_name
              AND p.is_identity = 'NO'
              AND coalesce(p.column_default, '') NOT LIKE 'nextval%'
            ORDER BY p.ordinal_position
        """),
        {"target_schema": target_schema, "table_name": table_name},
    ).fetchall()
    return [r[0] for r in rows]


@router.get("/complementary-summary")
def get_complementary_summary(
    target_database_id: str,
    db: Session = Depends(get_db),
    current_user: ArkoAdmin = Depends(get_current_arko_admin),
) -> Dict[str, Any]:
    """Devuelve el diferencial de partidas entre Base Maestra (public) y la base destino agrupado por categoría."""
    _require_superadmin(current_user)
    target_schema = _validate_target_schema(db, target_database_id)

    try:
        master_total = int(db.execute(text("SELECT count(*) FROM public.cost360_items")).scalar() or 0)
        target_total = int(db.execute(text(f'SELECT count(*) FROM "{target_schema}".cost360_items')).scalar() or 0)

        where_sql = _DIFFERENTIAL_WHERE_SQL.format(target_schema=target_schema)
        cat_rows = db.execute(
            text(f"""
                SELECT
                    coalesce(nullif(trim(m."Categoria"), ''), 'SIN CATEGORIA') AS cat,
                    count(*) AS total_cnt,
                    sum(
                        case
                            when m."CovPar" is not null and trim(m."CovPar") != ''
                                 and upper(m."CovPar") not like '%S/C%'
                                 and upper(m."CovPar") not like '%S/N%'
                                 and upper(m."CovPar") not like '%SIN COD%'
                            then 1 else 0
                        end
                    ) AS coded_cnt
                FROM public.cost360_items m
                WHERE {where_sql}
                GROUP BY 1
                ORDER BY total_cnt DESC, cat ASC
            """)
        ).fetchall()

        sample_rows = db.execute(
            text(f"""
                SELECT cat, "CodPar", "CovPar", "Descri", "UniPar"
                FROM (
                    SELECT
                        coalesce(nullif(trim(m."Categoria"), ''), 'SIN CATEGORIA') AS cat,
                        m."CodPar",
                        m."CovPar",
                        substr(coalesce(m."Descri", ''), 1, 120) AS "Descri",
                        m."UniPar",
                        ROW_NUMBER() OVER (
                            PARTITION BY coalesce(nullif(trim(m."Categoria"), ''), 'SIN CATEGORIA')
                            ORDER BY m."CovPar" NULLS LAST, m."CodPar"
                        ) AS rn
                    FROM public.cost360_items m
                    WHERE {where_sql}
                ) s
                WHERE rn <= 3
                ORDER BY cat, rn
            """)
        ).fetchall()

        samples_by_cat: Dict[str, List[Dict[str, str]]] = {}
        for cat, cod, cov, desc, uni in sample_rows:
            samples_by_cat.setdefault(cat, []).append({
                "cod_par": cod or "",
                "cov_par": cov or cod or "",
                "descri": desc or "",
                "unit": uni or "",
            })

        categories = []
        complementary_total = 0
        for cat, total_cnt, coded_cnt in cat_rows:
            t_cnt = int(total_cnt or 0)
            c_cnt = int(coded_cnt or 0)
            complementary_total += t_cnt
            categories.append({
                "category": cat,
                "count": t_cnt,
                "coded_count": c_cnt,
                "uncoded_count": max(0, t_cnt - c_cnt),
                "samples": samples_by_cat.get(cat, []),
            })

        return {
            "target_database_id": target_schema,
            "master_total": master_total,
            "target_total": target_total,
            "complementary_total": complementary_total,
            "categories": categories,
        }
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Error analizando partidas complementarias para %s: %s", target_schema, exc, exc_info=True)
        raise HTTPException(status_code=500, detail=f"No se pudo analizar la base '{target_schema}': {exc}") from exc


@router.post("/complementary-sync")
def sync_complementary_items(
    payload: ComplementarySyncRequest,
    db: Session = Depends(get_db),
    current_user: ArkoAdmin = Depends(get_current_arko_admin),
) -> Dict[str, Any]:
    """Incorpora sin duplicar las partidas complementarias (y sus insumos APU) desde Base Maestra hacia la base destino."""
    _require_superadmin(current_user)
    target_schema = _validate_target_schema(db, payload.target_database_id)

    selected_cats = [c.strip() for c in (payload.categories or []) if c and c.strip()]
    assign_cat = (payload.assign_category_name or "").strip() or None

    try:
        where_sql = _DIFFERENTIAL_WHERE_SQL.format(target_schema=target_schema)
        params: Dict[str, Any] = {}
        if selected_cats:
            where_sql += ' AND coalesce(nullif(trim(m."Categoria"), \'\'), \'SIN CATEGORIA\') = ANY(:cats)'
            params["cats"] = selected_cats

        cod_rows = db.execute(
            text(f'SELECT m."CodPar" FROM public.cost360_items m WHERE {where_sql}'),
            params,
        ).fetchall()
        cod_list = [r[0] for r in cod_rows if r[0]]
        if not cod_list:
            target_total = int(db.execute(text(f'SELECT count(*) FROM "{target_schema}".cost360_items')).scalar() or 0)
            return {
                "inserted_items": 0,
                "inserted_materials": 0,
                "inserted_equipments": 0,
                "inserted_labors": 0,
                "target_total": target_total,
            }

        # 1. Insertar partidas en cost360_items (asignando Categoria='COMPLEMENTARIOS' si fue solicitado)
        item_cols = _get_common_columns(db, target_schema, "cost360_items")
        col_list_sql = ", ".join(f'"{c}"' for c in item_cols)
        select_exprs = []
        insert_params: Dict[str, Any] = {"codes": cod_list}
        for c in item_cols:
            if c == "Categoria" and assign_cat:
                select_exprs.append(":assign_cat")
                insert_params["assign_cat"] = assign_cat
            else:
                select_exprs.append(f'm."{c}"')
        select_sql = ", ".join(select_exprs)

        inserted_items = int(
            db.execute(
                text(f"""
                    INSERT INTO "{target_schema}".cost360_items ({col_list_sql})
                    SELECT {select_sql}
                    FROM public.cost360_items m
                    WHERE m."CodPar" = ANY(:codes)
                    ON CONFLICT ("CodPar") DO NOTHING
                """),
                insert_params,
            ).rowcount or 0
        )

        # 2. Copiar insumos referenciados faltantes (Materiales, Equipos, Mano de Obra)
        def _copy_missing_resources(res_table: str, apu_table: str, fk_col: str) -> int:
            res_cols = _get_common_columns(db, target_schema, res_table)
            if not res_cols:
                return 0
            r_cols_sql = ", ".join(f'"{c}"' for c in res_cols)
            r_sel_sql = ", ".join(f'r."{c}"' for c in res_cols)
            return int(
                db.execute(
                    text(f"""
                        INSERT INTO "{target_schema}".{res_table} ({r_cols_sql})
                        SELECT DISTINCT {r_sel_sql}
                        FROM public.{res_table} r
                        JOIN public.{apu_table} a ON a."{fk_col}" = r."{fk_col}"
                        WHERE a."CodPar" = ANY(:codes)
                        ON CONFLICT ("{fk_col}") DO NOTHING
                    """),
                    {"codes": cod_list},
                ).rowcount or 0
            )

        ins_mat = _copy_missing_resources("cost360_materials", "cost360_apu_materials", "CodMat")
        ins_eq = _copy_missing_resources("cost360_equipment", "cost360_apu_equipment", "CodEqu")
        ins_lab = _copy_missing_resources("cost360_labor", "cost360_apu_labor", "CodMan")

        # 3. Copiar composición APU faltante para las partidas incorporadas
        for apu_tbl in ("cost360_apu_materials", "cost360_apu_equipment", "cost360_apu_labor"):
            apu_cols = _get_common_columns(db, target_schema, apu_tbl)
            if not apu_cols:
                continue
            a_cols_sql = ", ".join(f'"{c}"' for c in apu_cols)
            a_sel_sql = ", ".join(f'a."{c}"' for c in apu_cols)
            db.execute(
                text(f"""
                    INSERT INTO "{target_schema}".{apu_tbl} ({a_cols_sql})
                    SELECT {a_sel_sql}
                    FROM public.{apu_tbl} a
                    WHERE a."CodPar" = ANY(:codes)
                      AND NOT EXISTS (
                          SELECT 1 FROM "{target_schema}".{apu_tbl} t WHERE t."CodPar" = a."CodPar"
                      )
                """),
                {"codes": cod_list},
            )

        db.commit()
        target_total = int(db.execute(text(f'SELECT count(*) FROM "{target_schema}".cost360_items')).scalar() or 0)
        return {
            "inserted_items": inserted_items,
            "inserted_materials": ins_mat,
            "inserted_equipments": ins_eq,
            "inserted_labors": ins_lab,
            "target_total": target_total,
        }
    except HTTPException:
        raise
    except Exception as exc:
        db.rollback()
        logger.error("Error incorporando complementarias en %s: %s", target_schema, exc, exc_info=True)
        raise HTTPException(status_code=500, detail=f"Error al incorporar partidas complementarias: {exc}") from exc
