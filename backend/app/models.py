from sqlalchemy import Column, Integer, String, Numeric, Date, ForeignKey, Text, DateTime, text, Boolean
from sqlalchemy.orm import relationship
from .database import Base

class PresupuestoCuenta(Base):
    __tablename__ = "presupuesto_cuentas"
    __table_args__ = {"schema": "itam"}

    id = Column(Integer, primary_key=True, index=True)
    codigo_cuenta = Column(String(100), unique=True, nullable=False)
    nombre = Column(String(255), nullable=False)
    created_at = Column(DateTime, server_default=text("now()"))

    subcuentas = relationship("PresupuestoSubcuenta", back_populates="cuenta", cascade="all, delete-orphan")


class PresupuestoSubcuenta(Base):
    __tablename__ = "presupuesto_subcuentas"
    __table_args__ = {"schema": "itam"}

    id = Column(Integer, primary_key=True, index=True)
    cuenta_id = Column(Integer, ForeignKey("itam.presupuesto_cuentas.id", ondelete="CASCADE"), nullable=False)
    codigo_subcuenta = Column(String(100), nullable=False)
    nombre = Column(String(255), nullable=False)
    monto_anual_asignado = Column(Numeric(15, 2), default=0.0)
    monto_reservado = Column(Numeric(15, 2), default=0.0)
    monto_ejecutado = Column(Numeric(15, 2), default=0.0)
    created_at = Column(DateTime, server_default=text("now()"))

    cuenta = relationship("PresupuestoCuenta", back_populates="subcuentas")

class CuentaPorPagar(Base):
    __tablename__ = "cuentas_por_pagar"
    __table_args__ = {"schema": "itam"}

    id = Column(Integer, primary_key=True, index=True)
    gasto_id = Column(Integer, ForeignKey("itam.expenses.id", ondelete="SET NULL"), nullable=True)
    account_id = Column(Integer, ForeignKey("itam.accounts.id", ondelete="SET NULL"), nullable=True)
    proveedor = Column(String(255), nullable=False)
    monto_total = Column(Numeric(15, 2), default=0.0)
    fecha_emision = Column(Date, nullable=False)
    fecha_vencimiento = Column(Date, nullable=False)
    estado_pago = Column(String(30), default="PENDIENTE", nullable=False)  # PENDIENTE, PROGRAMADO, PAGADO
    concepto = Column(Text, nullable=True)
    es_recurrente = Column(Boolean, default=False)
    frecuencia = Column(String(50), nullable=True)
    fecha_fin_recurrencia = Column(Date, nullable=True)
    grupo_recurrencia_id = Column(String(50), nullable=True)
    metodo_pago = Column(String(50), nullable=True)
    moneda = Column(String(10), default="MXN")
    tipo_cambio = Column(Numeric(10, 4), default=1.0)
    created_at = Column(DateTime, server_default=text("now()"))

class ConfiguracionTesoreria(Base):
    __tablename__ = "configuracion_tesoreria"
    __table_args__ = {"schema": "itam"}

    id = Column(Integer, primary_key=True, index=True)
    saldo_bancos_actual = Column(Numeric(15, 2), default=0.0)
    ultima_actualizacion = Column(DateTime, server_default=text("now()"))
