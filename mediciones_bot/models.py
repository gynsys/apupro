"""Pydantic domain models for budgets, voice measurement extraction, and Excel export."""

from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, Field


FormulaKind = Literal["product", "triangle", "frame", "manual"]


class BudgetItem(BaseModel):
    """Single item row from the project budget."""

    item_no: int = Field(..., ge=1)
    code: str = "S/C"
    description: str
    unit: str = "m2"
    quantity: float = Field(default=0.0, ge=0.0)
    unit_price: float = Field(default=0.0, ge=0.0)
    total_price: float = Field(default=0.0, ge=0.0)
    chapter: str = ""


class ProjectConfig(BaseModel):
    """Active construction project with full item catalog and optional custom template path."""

    project_id: str
    obra: str
    contratista: str = ""
    rif: str = ""
    contratante: str = ""
    ubicacion: str = ""
    items: List[BudgetItem] = Field(default_factory=list)
    template_path: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now().isoformat(timespec="seconds"))

    def get_item(self, item_no: int) -> Optional[BudgetItem]:
        """Find a budget item by its integer number."""
        target = int(item_no)
        for it in self.items:
            if it.item_no == target:
                return it
        return None


class MeasurementEntry(BaseModel):
    """Single measurement row belonging to one budget item."""

    entry_id: Optional[int] = None
    item_no: int = Field(..., ge=1)
    ubicacion: str
    unidad: str = "m2"
    cantidad_n: float = 1.0
    largo: Optional[float] = None
    alto: Optional[float] = None
    ancho: Optional[float] = None
    otro: Optional[float] = None
    formula_kind: FormulaKind = "product"
    operacion: str = ""
    total_calc: float = 0.0
    observaciones: str = ""
    transcript: str = ""
    user_id: Optional[int] = None
    user_name: str = ""
    created_at: str = Field(default_factory=lambda: datetime.now().isoformat(timespec="seconds"))


class VoiceExtractionResult(BaseModel):
    """Structured output extracted from one voice note or text measurement."""

    transcript: str = ""
    entries: List[MeasurementEntry] = Field(default_factory=list)
    warnings: List[str] = Field(default_factory=list)
