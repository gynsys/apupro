"""
Modelo ConstructiveKit para kits/ensamblajes constructivos COVENIN administrables en BD.
Permite al Superadministrador editar partidas acopladas, códigos preferidos del catálogo
y fórmulas de cómputo sin desplegar código, y escalar libremente a 50+ kits.
"""

from sqlalchemy import Boolean, Column, DateTime, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.sql import func

from app.db.base import Base


class ConstructiveKit(Base):
    """Representa un kit o ensamblaje constructivo COVENIN editable en base de datos."""

    __tablename__ = "constructive_kits"

    id = Column(Integer, primary_key=True, index=True)
    kit_id = Column(String(80), unique=True, nullable=False, index=True)
    name = Column(String(160), nullable=False)
    category = Column(String(80), nullable=False, default="Estructura")
    sheet_name = Column(String(31), nullable=False)
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    sort_order = Column(Integer, default=100, nullable=False)
    default_params = Column(JSONB, nullable=False, default=dict)
    items_template = Column(JSONB, nullable=False, default=list)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
