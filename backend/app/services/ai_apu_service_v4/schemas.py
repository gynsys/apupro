"""
Schemas for AI APU Service v4.0 (Catalog-Grounded Selection + Closed-List Deltas).
"""

from typing import Any, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


class V4MaterialDeltaOp(BaseModel):
    """Operación puntual sobre materiales, anclada al catálogo cerrado cuando se agrega/reemplaza."""
    op: Literal["remove", "replace", "modify_qty", "add"]
    target_code: Optional[str] = Field(
        default=None,
        description="Código o descripción del material en el APU base para remove/replace/modify_qty",
    )
    catalog_code: Optional[str] = Field(
        default=None,
        description="Código exacto de la lista cerrada del catálogo (CodMat), o 'UNLISTED' si no existe",
    )
    new_description: Optional[str] = None
    new_unit: Optional[str] = None
    new_quantity: Optional[float] = None
    new_waste_pct: Optional[float] = None
    estimated_price_usd: Optional[float] = None
    reason: str = "Ajuste técnico al requerimiento del usuario"


class V4EquipmentDeltaOp(BaseModel):
    """Operación puntual sobre equipos, anclada al catálogo cerrado cuando se agrega/reemplaza."""
    op: Literal["remove", "replace", "modify_qty", "add"]
    target_code: Optional[str] = Field(
        default=None,
        description="Código o descripción del equipo en el APU base para remove/replace/modify_qty",
    )
    catalog_code: Optional[str] = Field(
        default=None,
        description="Código exacto de la lista cerrada del catálogo (CodEqu), o 'UNLISTED' si no existe",
    )
    new_description: Optional[str] = None
    new_quantity: Optional[float] = None
    estimated_price_usd: Optional[float] = None
    depreciation_factor: Optional[float] = None
    price_basis: Optional[Literal["tarifa_diaria", "valor_reposicion"]] = "tarifa_diaria"
    reason: str = "Ajuste de equipo según alcance solicitado"

    @field_validator("price_basis", mode="before")
    @classmethod
    def _normalize_price_basis(cls, v: Any) -> str:
        s = str(v or "").strip().lower()
        if any(tok in s for tok in ("repos", "deprec", "compra", "adquis")):
            return "valor_reposicion"
        return "tarifa_diaria"


class V4LaborDeltaOp(BaseModel):
    """Operación puntual sobre mano de obra, anclada al catálogo cerrado cuando se agrega/reemplaza."""
    op: Literal["remove", "replace", "modify_qty", "add"]
    target_code: Optional[str] = Field(
        default=None,
        description="Código o cargo en el APU base para remove/replace/modify_qty",
    )
    catalog_code: Optional[str] = Field(
        default=None,
        description="Código exacto de la lista cerrada del catálogo (CodMan), o 'UNLISTED' si no existe",
    )
    new_description: Optional[str] = None
    new_quantity: Optional[float] = None
    reason: str = "Ajuste de cuadrilla según especialidad"


class V4AdaptationPlan(BaseModel):
    """Plan de Selección Base + Deltas sobre Catálogo Cerrado (Motor v4.0)."""
    selected_codpar: str = ""
    selection_reason: str = "Partida histórica con mayor afinidad constructiva y de insumos"
    adapted_description: str = ""
    target_unit: str = "und"
    keep_base_performance: bool = True
    new_performance: Optional[float] = None
    performance_reason: Optional[str] = None
    material_ops: List[V4MaterialDeltaOp] = Field(default_factory=list)
    equipment_ops: List[V4EquipmentDeltaOp] = Field(default_factory=list)
    labor_ops: List[V4LaborDeltaOp] = Field(default_factory=list)
    technical_assumptions: List[str] = Field(default_factory=list)
    clarification_needed: bool = False
    clarification_reason: Optional[str] = None
    clarification_options: List[str] = Field(default_factory=list)
