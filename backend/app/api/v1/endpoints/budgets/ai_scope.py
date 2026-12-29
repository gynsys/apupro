"""Endpoints para generación de presupuesto desde alcance/prompt con cruce R/M -> E + Motor V4."""

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.v1.endpoints.arko import get_current_arko_admin, get_site_config
from app.core.config import settings
from app.core.logging import logger
from app.db.base import get_db
from app.db.models.arko import ArkoAdmin
from app.services.ai_scope_builder import commit_ai_scope_budget, preview_ai_scope_budget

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
    prompt: str = Field(..., min_length=10, max_length=4000)
    work_type: str = Field("auto", pattern="^(auto|rehab|new)$")
    database_id: str = Field("master", max_length=120)
    include_complementary: bool = True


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
    quantity: float = 1.0
    performance: float = 1.0
    selected_cod_par: Optional[str] = None


class AIScopeCommitRequest(BaseModel):
    mode: str = Field("create", pattern="^(create|append)$")
    budget_id: Optional[str] = None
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
        return preview_ai_scope_budget(
            db=db,
            current_user=current_user,
            prompt=payload.prompt,
            work_type=payload.work_type,
            database_id=payload.database_id,
            include_complementary=payload.include_complementary,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Error en preview_ai_scope: %s", exc, exc_info=True)
        raise HTTPException(status_code=500, detail=f"No se pudo analizar el alcance: {exc}") from exc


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
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Error en commit_ai_scope: %s", exc, exc_info=True)
        raise HTTPException(status_code=500, detail=f"Error al crear presupuesto IA: {exc}") from exc
