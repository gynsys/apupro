"""Endpoints para generación de presupuesto desde alcance/prompt con cruce R/M -> E + Motor V4."""

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import desc, text as sa_text
from sqlalchemy.orm import Session

from app.api.v1.endpoints.arko import get_current_arko_admin, get_site_config
from app.core.config import settings
from app.core.logging import logger
from app.db.base import get_db
from app.db.models.arko import ArkoAdmin
from app.db.models.budget import Budget, BudgetItem
from app.db.models.constructive_kit import ConstructiveKit
from app.services.ai_scope_builder import (
    _fetch_catalog_items,
    commit_ai_scope_budget,
    get_recent_ai_scope_debug_traces,
    preview_ai_scope_budget,
    resolve_catalog_schema,
)
from app.services.budget_import.matching import find_candidates
from app.services.constructive_kits import (
    expand_detected_kits,
    get_all_kits,
    invalidate_kits_cache,
)

router = APIRouter()


def _is_superadmin(user: ArkoAdmin) -> bool:
    email = str(getattr(user, "email", "") or "").lower()
    role = str(getattr(user, "role", "") or "").lower()
    site_cfg = getattr(user, "site_config", None) or {}
    return bool(
        getattr(user, "is_superadmin", False)
        or getattr(user, "is_admin", False)
        or role == "superadmin"
        or email in {"admin@arko360.net", (settings.ADMIN_EMAIL or "").lower()}
        or site_cfg.get("is_superadmin")
    )


def _ensure_ai_scope_access(user: ArkoAdmin) -> None:
    if _is_superadmin(user):
        return
    cfg = get_site_config()
    if cfg.get("showAiBudgetBuilder") is True:
        return
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Esta función está habilitada solo para Super Administrador.",
    )


class AIScopePreviewRequest(BaseModel):
    prompt: str = Field("", max_length=4000)
    work_type: str = Field("auto", pattern="^(auto|rehab|new)$")
    database_id: str = Field("master", max_length=120)
    include_complementary: bool = True
    images: List[str] = Field(default_factory=list, max_length=3)
    access_method: str = Field("auto", pattern="^(auto|nivel_piso|escalera|andamios|rapel|guindola)$")
    clarifications: Dict[str, str] = Field(default_factory=dict)


class AIScopeCandidateOut(BaseModel):
    cod_par: str
    cov_par: Optional[str] = None
    description: str
    unit: str = ""
    score: float = 0.0
    match_type: str = "description"
    prefix_type: str = "E"
    tier_tag: str = "other"
    unit_price: float = 0.0
    performance: float = 1.0


class AIScopeItemIn(BaseModel):
    row: int
    is_chapter: bool = False
    included: bool = True
    code: str = ""
    cov_par: str = ""
    description: str
    unit: str = "und"
    quantity: float = Field(0.0, ge=0.0)
    performance: float = 1.0
    selected_cod_par: Optional[str] = None


class AIScopeCommitRequest(BaseModel):
    mode: str = Field("create", pattern="^(create|append)$")
    budget_id: Optional[str] = None
    prompt: Optional[str] = None
    budget_name: str = Field("Presupuesto Generado con IA", min_length=1, max_length=200)
    project_name: Optional[str] = None
    client_name: Optional[str] = None
    company_name: Optional[str] = None
    company_rif: Optional[str] = None
    currency: str = "USD"
    exchange_rate: float = 1.0
    fcas_percent: float = 417.0
    labor_bonus: float = 0.0
    admin_percent: float = 15.0
    profit_percent: float = 10.0
    iva_percent: float = 16.0
    work_type: str = Field("rehab", pattern="^(rehab|new)$")
    database_id: str = "master"
    items: List[AIScopeItemIn]


@router.post("/ai-scope/preview")
def preview_ai_scope(
    payload: AIScopePreviewRequest,
    db: Session = Depends(get_db),
    current_user: ArkoAdmin = Depends(get_current_arko_admin),
) -> Dict[str, Any]:
    """Descompone el prompt en partidas y cruza contra la BD elegida sin consumir cuota de APUs."""
    _ensure_ai_scope_access(current_user)
    try:
        res = preview_ai_scope_budget(
            db=db,
            current_user=current_user,
            prompt=payload.prompt,
            work_type=payload.work_type,
            database_id=payload.database_id,
            include_complementary=payload.include_complementary,
            images=payload.images,
            access_method=payload.access_method,
            clarifications=payload.clarifications,
        )
        if not _is_superadmin(current_user) and isinstance(res, dict):
            res.pop("debug_scope_trace", None)
        return res
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Error en preview_ai_scope: %s", exc, exc_info=True)
        raise HTTPException(status_code=500, detail=f"No se pudo analizar el alcance: {exc}") from exc


@router.get("/ai-scope/debug-latest")
def get_ai_scope_debug_latest(
    limit: int = Query(10, ge=1, le=25),
    db: Session = Depends(get_db),
    current_user: ArkoAdmin = Depends(get_current_arko_admin),
) -> Dict[str, Any]:
    """Devuelve últimas trazas de ai-scope y últimos presupuestos creados en BD (solo Super Admin)."""
    _require_superadmin_kits(current_user)
    recent_budgets_rows = (
        db.query(Budget)
        .order_by(desc(Budget.created_at), desc(Budget.id))
        .limit(5)
        .all()
    )
    latest_budgets: List[Dict[str, Any]] = []
    for b in recent_budgets_rows:
        items_rows = (
            db.query(BudgetItem)
            .filter(BudgetItem.budget_id == b.id)
            .order_by(BudgetItem.order)
            .all()
        )
        latest_budgets.append({
            "id": str(b.id),
            "name": b.name,
            "created_at": b.created_at.isoformat() if b.created_at else None,
            "description": b.description,
            "items_count": len(items_rows),
            "items_sample": [
                {
                    "cod_par": it.cod_par,
                    "cov_par": it.cov_par,
                    "is_chapter": bool(it.is_chapter),
                    "description": it.description,
                    "unit": it.unit,
                    "quantity": float(it.quantity or 0.0),
                }
                for it in items_rows[:25]
            ],
        })
    return {
        "recent_traces": get_recent_ai_scope_debug_traces(limit=limit),
        "latest_budgets": latest_budgets,
    }


def _require_superadmin_kits(user: ArkoAdmin) -> None:
    if not _is_superadmin(user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="La administración de kits constructivos es exclusiva del Super Administrador.",
        )


class KitItemRuleIn(BaseModel):
    chapter_code: str = Field(..., min_length=1, max_length=20)
    chapter_title: str = Field(..., min_length=1, max_length=200)
    description: str = Field(..., min_length=3, max_length=600)
    unit: str = Field("und", min_length=1, max_length=20)
    qty_formula: str = Field("1.0", min_length=1, max_length=300)
    calc_template: str = Field("{qty:.2f}", max_length=300)
    reason: str = Field("", max_length=240)
    preferred_codes: List[str] = Field(default_factory=list)
    condition: str = Field("always", max_length=200)
    is_complementary: bool = False
    quantity_estimated_if_default: bool = True


class ConstructiveKitCreateIn(BaseModel):
    kit_id: str = Field(..., min_length=2, max_length=80, pattern="^[a-z0-9_]+$")
    name: str = Field(..., min_length=2, max_length=160)
    category: str = Field("Estructura", min_length=2, max_length=80)
    sheet_name: Optional[str] = Field(None, max_length=31)
    description: str = ""
    is_active: bool = True
    sort_order: int = 100
    default_params: Dict[str, Any] = Field(default_factory=dict)
    items_template: List[KitItemRuleIn] = Field(default_factory=list)


class ConstructiveKitUpdateIn(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=160)
    category: Optional[str] = Field(None, min_length=2, max_length=80)
    sheet_name: Optional[str] = Field(None, max_length=31)
    description: Optional[str] = None
    is_active: Optional[bool] = None
    sort_order: Optional[int] = None
    default_params: Optional[Dict[str, Any]] = None
    items_template: Optional[List[KitItemRuleIn]] = None


class ConstructiveKitTestIn(BaseModel):
    params: Dict[str, Any] = Field(default_factory=dict)
    work_type: str = Field("rehab", pattern="^(rehab|new)$")
    include_complementary: bool = True
    database_id: str = "master"


@router.get("/ai-scope/kits")
def list_constructive_kits(
    db: Session = Depends(get_db),
    current_user: ArkoAdmin = Depends(get_current_arko_admin),
) -> Dict[str, Any]:
    """Lista todos los kits constructivos almacenados (solo Super Administrador)."""
    _require_superadmin_kits(current_user)
    kits = get_all_kits(db=db, active_only=False)
    return {"total": len(kits), "kits": kits}


@router.post("/ai-scope/kits")
def create_constructive_kit(
    payload: ConstructiveKitCreateIn,
    db: Session = Depends(get_db),
    current_user: ArkoAdmin = Depends(get_current_arko_admin),
) -> Dict[str, Any]:
    """Crea un nuevo kit constructivo editable en BD (solo Super Administrador)."""
    _require_superadmin_kits(current_user)
    get_all_kits(db=db, active_only=False)
    existing = db.query(ConstructiveKit).filter(ConstructiveKit.kit_id == payload.kit_id).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Ya existe un kit con ID '{payload.kit_id}'.")

    sheet = (payload.sheet_name or payload.kit_id)[:31]
    row = ConstructiveKit(
        kit_id=payload.kit_id,
        name=payload.name.strip(),
        category=payload.category.strip(),
        sheet_name=sheet,
        description=payload.description.strip(),
        is_active=payload.is_active,
        sort_order=payload.sort_order,
        default_params=payload.default_params,
        items_template=[it.model_dump() for it in payload.items_template],
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    invalidate_kits_cache()
    return {"status": "created", "kit_id": row.kit_id, "id": row.id}


@router.put("/ai-scope/kits/{kit_id}")
def update_constructive_kit(
    kit_id: str,
    payload: ConstructiveKitUpdateIn,
    db: Session = Depends(get_db),
    current_user: ArkoAdmin = Depends(get_current_arko_admin),
) -> Dict[str, Any]:
    """Actualiza un kit constructivo existente (solo Super Administrador)."""
    _require_superadmin_kits(current_user)
    get_all_kits(db=db, active_only=False)
    row = db.query(ConstructiveKit).filter(ConstructiveKit.kit_id == kit_id).first()
    if not row:
        raise HTTPException(status_code=404, detail=f"Kit '{kit_id}' no encontrado.")

    data = payload.model_dump(exclude_unset=True)
    if "items_template" in data and data["items_template"] is not None:
        row.items_template = data["items_template"]
    for field_name in ("name", "category", "sheet_name", "description", "is_active", "sort_order", "default_params"):
        if field_name in data and data[field_name] is not None:
            setattr(row, field_name, data[field_name])

    db.commit()
    invalidate_kits_cache()
    return {"status": "updated", "kit_id": row.kit_id}


@router.delete("/ai-scope/kits/{kit_id}")
def delete_constructive_kit(
    kit_id: str,
    db: Session = Depends(get_db),
    current_user: ArkoAdmin = Depends(get_current_arko_admin),
) -> Dict[str, Any]:
    """Elimina un kit constructivo (solo Super Administrador)."""
    _require_superadmin_kits(current_user)
    row = db.query(ConstructiveKit).filter(ConstructiveKit.kit_id == kit_id).first()
    if not row:
        raise HTTPException(status_code=404, detail=f"Kit '{kit_id}' no encontrado.")
    db.delete(row)
    db.commit()
    invalidate_kits_cache()
    return {"status": "deleted", "kit_id": kit_id}


@router.post("/ai-scope/kits/{kit_id}/test")
def test_constructive_kit(
    kit_id: str,
    payload: ConstructiveKitTestIn,
    db: Session = Depends(get_db),
    current_user: ArkoAdmin = Depends(get_current_arko_admin),
) -> Dict[str, Any]:
    """Prueba la expansión de un kit y su cruce en BD sin consumir cuota LLM."""
    _require_superadmin_kits(current_user)
    kits_all = get_all_kits(db=db, active_only=False)
    target = next((k for k in kits_all if k["kit_id"] == kit_id), None)
    if not target:
        raise HTTPException(status_code=404, detail=f"Kit '{kit_id}' no encontrado.")

    chapters = expand_detected_kits(
        [{"kit_id": kit_id, "params": payload.params}],
        work_type=payload.work_type,
        include_complementary=payload.include_complementary,
        db=db,
    )
    all_pref = [
        c
        for ch in chapters
        for it in ch["items"]
        for c in (it.get("preferred_codes") or [])
    ]
    resolved_items: List[Dict[str, Any]] = []
    try:
        resolve_catalog_schema(db, payload.database_id)
        pref_map = _fetch_catalog_items(db, all_pref)
        for ch in chapters:
            for it in ch["items"]:
                prefs = it.get("preferred_codes") or []
                hit = next((pref_map[c] for c in prefs if c in pref_map), None)
                if not hit:
                    cands = find_candidates(db, description=it["description"], unit=it["unit"], limit=2)
                    top = cands[0] if cands and float(cands[0].get("score") or 0) >= 0.65 else None
                    hit = {
                        "cod_par": top["cod_par"],
                        "cov_par": top["cov_par"],
                        "description": top["description"],
                        "unit": top["unit"],
                        "unit_price": 0.0,
                    } if top else None
                resolved_items.append({
                    "chapter_code": ch["chapter_code"],
                    "origin": "Catálogo BD" if hit else "S/C (Motor V4)",
                    "code": hit["cod_par"] if hit else "S/C",
                    "cov_par": hit["cov_par"] if hit else "S/C",
                    "description": hit["description"] if hit else it["description"],
                    "unit": hit["unit"] if hit else it["unit"],
                    "quantity": it["quantity"],
                    "calculation": it["calculation"],
                    "unit_price": round(float(hit.get("unit_price") or 0.0), 4) if hit else 0.0,
                })
    finally:
        db.execute(sa_text("SET search_path TO public"))

    return {"kit_id": kit_id, "items": resolved_items}


@router.post("/ai-scope/commit")
def commit_ai_scope(
    payload: AIScopeCommitRequest,
    db: Session = Depends(get_db),
    current_user: ArkoAdmin = Depends(get_current_arko_admin),
) -> Dict[str, Any]:
    """Crea el presupuesto o anexa partidas, generando con Motor V4 solo las partidas sin match."""
    _ensure_ai_scope_access(current_user)
    try:
        return commit_ai_scope_budget(
            db=db,
            current_user=current_user,
            items=[it.model_dump() for it in payload.items],
            budget_name=payload.budget_name,
            project_name=payload.project_name,
            client_name=payload.client_name,
            company_name=payload.company_name,
            company_rif=payload.company_rif,
            currency=payload.currency,
            exchange_rate=payload.exchange_rate,
            fcas_percent=payload.fcas_percent,
            labor_bonus=payload.labor_bonus,
            admin_percent=payload.admin_percent,
            profit_percent=payload.profit_percent,
            iva_percent=payload.iva_percent,
            work_type=payload.work_type,
            database_id=payload.database_id,
            mode=payload.mode,
            budget_id=payload.budget_id,
            prompt=payload.prompt,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Error en commit_ai_scope: %s", exc, exc_info=True)
        raise HTTPException(status_code=500, detail=f"Error al crear presupuesto IA: {exc}") from exc
