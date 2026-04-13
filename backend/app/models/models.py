from sqlalchemy import (
    Column, Integer, String, Float, Date, DateTime, Text,
    ForeignKey, Boolean, Enum as SAEnum, func
)
from sqlalchemy.orm import relationship
from app.db.session import Base
import enum


class LoadStatus(str, enum.Enum):
    NEW = "New"
    CANCELED = "Canceled"
    TONU = "TONU"
    DISPATCHED = "Dispatched"
    EN_ROUTE = "En Route"
    PICKED_UP = "Picked-up"
    DELIVERED = "Delivered"
    CLOSED = "Closed"


class BillingStatus(str, enum.Enum):
    PENDING = "Pending"
    CANCELED = "Canceled"
    BOL_RECEIVED = "BOL received"
    INVOICED = "Invoiced"
    SENT_TO_FACTORING = "Sent to factoring"
    FUNDED = "Funded"
    PAID = "Paid"


class StopType(str, enum.Enum):
    PICKUP = "pickup"
    DELIVERY = "delivery"


class ServiceType(str, enum.Enum):
    LUMPER = "Lumper"
    DETENTION = "Detention"
    OTHER = "Other"


class DocumentType(str, enum.Enum):
    CONFIRMATION = "Confirmation"
    BOL = "BOL"
    OTHER = "Other"


class Driver(Base):
    __tablename__ = "drivers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    phone = Column(String(50))
    email = Column(String(200))
    license_number = Column(String(100))
    is_active = Column(Boolean, default=True)
    driver_type = Column(String(50), default="Drv")
    pay_rate_loaded = Column(Float, default=0.65)
    pay_rate_empty = Column(Float, default=0.30)
    created_at = Column(DateTime, server_default=func.now())

    loads = relationship("Load", back_populates="driver")


class Truck(Base):
    __tablename__ = "trucks"

    id = Column(Integer, primary_key=True, index=True)
    unit_number = Column(String(50), nullable=False, unique=True)
    make = Column(String(100))
    model = Column(String(100))
    year = Column(Integer)
    vin = Column(String(100))
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, server_default=func.now())

    loads = relationship("Load", back_populates="truck")


class Trailer(Base):
    __tablename__ = "trailers"

    id = Column(Integer, primary_key=True, index=True)
    unit_number = Column(String(50), nullable=False, unique=True)
    trailer_type = Column(String(100))
    length = Column(Integer)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, server_default=func.now())

    loads = relationship("Load", back_populates="trailer")


class Broker(Base):
    __tablename__ = "brokers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    mc_number = Column(String(50))
    dot_number = Column(String(50))
    address = Column(String(500))
    city = Column(String(100))
    state = Column(String(50))
    zip_code = Column(String(20))
    phone = Column(String(50))
    email = Column(String(200))
    factoring = Column(Boolean, default=False)
    factoring_company = Column(String(200))
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, server_default=func.now())

    loads = relationship("Load", back_populates="broker")


class Dispatcher(Base):
    __tablename__ = "dispatchers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    email = Column(String(200))
    phone = Column(String(50))
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, server_default=func.now())

    loads = relationship("Load", back_populates="dispatcher")


class Load(Base):
    __tablename__ = "loads"

    id = Column(Integer, primary_key=True, index=True)
    load_number = Column(Integer, nullable=False, unique=True)
    status = Column(SAEnum(LoadStatus), default=LoadStatus.NEW, nullable=False)
    billing_status = Column(SAEnum(BillingStatus), default=BillingStatus.PENDING, nullable=False)
    load_date = Column(Date, nullable=False)
    actual_delivery_date = Column(Date)
    rate = Column(Float, default=0.0)
    total_miles = Column(Integer, default=0)
    loaded_miles = Column(Integer, default=0)
    empty_miles = Column(Integer, default=0)
    po_number = Column(String(100))
    notes = Column(Text)
    is_active = Column(Boolean, default=True)
    direct_billing = Column(Boolean, default=False)

    driver_id = Column(Integer, ForeignKey("drivers.id"))
    truck_id = Column(Integer, ForeignKey("trucks.id"))
    trailer_id = Column(Integer, ForeignKey("trailers.id"))
    broker_id = Column(Integer, ForeignKey("brokers.id"))
    dispatcher_id = Column(Integer, ForeignKey("dispatchers.id"))

    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    driver = relationship("Driver", back_populates="loads")
    truck = relationship("Truck", back_populates="loads")
    trailer = relationship("Trailer", back_populates="loads")
    broker = relationship("Broker", back_populates="loads")
    dispatcher = relationship("Dispatcher", back_populates="loads")
    stops = relationship("LoadStop", back_populates="load", cascade="all, delete-orphan", order_by="LoadStop.stop_order")
    services = relationship("LoadService", back_populates="load", cascade="all, delete-orphan")
    documents = relationship("LoadDocument", back_populates="load", cascade="all, delete-orphan")
    history = relationship("LoadHistory", back_populates="load", cascade="all, delete-orphan", order_by="LoadHistory.created_at.desc()")
    notes_list = relationship("LoadNote", back_populates="load", cascade="all, delete-orphan")


class LoadStop(Base):
    __tablename__ = "load_stops"

    id = Column(Integer, primary_key=True, index=True)
    load_id = Column(Integer, ForeignKey("loads.id"), nullable=False)
    stop_type = Column(SAEnum(StopType), nullable=False)
    stop_order = Column(Integer, nullable=False)
    city = Column(String(100))
    state = Column(String(50))
    zip_code = Column(String(20))
    country = Column(String(50), default="US")
    stop_date = Column(Date)
    address = Column(String(500))
    notes = Column(Text)

    load = relationship("Load", back_populates="stops")


class LoadService(Base):
    __tablename__ = "load_services"

    id = Column(Integer, primary_key=True, index=True)
    load_id = Column(Integer, ForeignKey("loads.id"), nullable=False)
    service_type = Column(SAEnum(ServiceType), nullable=False)
    add_deduct = Column(String(10), default="Add")
    invoice_amount = Column(Float, default=0.0)
    drivers_payable = Column(Float, default=0.0)
    notes = Column(Text)
    created_at = Column(DateTime, server_default=func.now())

    load = relationship("Load", back_populates="services")


class LoadDocument(Base):
    __tablename__ = "load_documents"

    id = Column(Integer, primary_key=True, index=True)
    load_id = Column(Integer, ForeignKey("loads.id"), nullable=False)
    document_type = Column(SAEnum(DocumentType), nullable=False)
    filename = Column(String(500), nullable=False)
    original_filename = Column(String(500))
    file_path = Column(String(1000))
    file_size = Column(Integer)
    notes = Column(Text)
    uploaded_at = Column(DateTime, server_default=func.now())

    load = relationship("Load", back_populates="documents")


class LoadHistory(Base):
    __tablename__ = "load_history"

    id = Column(Integer, primary_key=True, index=True)
    load_id = Column(Integer, ForeignKey("loads.id"), nullable=False)
    description = Column(Text, nullable=False)
    author = Column(String(200))
    created_at = Column(DateTime, server_default=func.now())

    load = relationship("Load", back_populates="history")


class LoadNote(Base):
    __tablename__ = "load_notes"

    id = Column(Integer, primary_key=True, index=True)
    load_id = Column(Integer, ForeignKey("loads.id"), nullable=False)
    content = Column(Text, nullable=False)
    author = Column(String(200))
    created_at = Column(DateTime, server_default=func.now())

    load = relationship("Load", back_populates="notes_list")


# ─── Driver Payroll / Settlement ──────────────────────────────────────────────

class SettlementStatus(str, enum.Enum):
    PREPARING = "Preparing"
    READY = "Ready"
    SENT = "Sent"
    PAID = "Paid"
    VOID = "Void"


class Settlement(Base):
    __tablename__ = "settlements"

    id = Column(Integer, primary_key=True, index=True)
    settlement_number = Column(Integer, nullable=False, unique=True)
    driver_id = Column(Integer, ForeignKey("drivers.id"), nullable=False)
    payable_to = Column(String(200))
    status = Column(SAEnum(SettlementStatus), default=SettlementStatus.PREPARING)
    date = Column(Date, nullable=False)
    settlement_total = Column(Float, default=0.0)
    balance_due = Column(Float, default=0.0)
    notes = Column(Text)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    driver = relationship("Driver", foreign_keys=[driver_id])
    items = relationship("SettlementItem", back_populates="settlement", cascade="all, delete-orphan")
    payments = relationship("SettlementPayment", back_populates="settlement", cascade="all, delete-orphan")


class SettlementItem(Base):
    __tablename__ = "settlement_items"

    id = Column(Integer, primary_key=True, index=True)
    settlement_id = Column(Integer, ForeignKey("settlements.id"), nullable=False)
    load_id = Column(Integer, ForeignKey("loads.id"))
    item_type = Column(String(50), default="load")  # load, addition, deduction
    description = Column(Text)
    amount = Column(Float, default=0.0)
    created_at = Column(DateTime, server_default=func.now())

    settlement = relationship("Settlement", back_populates="items")
    load = relationship("Load")


class SettlementPayment(Base):
    __tablename__ = "settlement_payments"

    id = Column(Integer, primary_key=True, index=True)
    settlement_id = Column(Integer, ForeignKey("settlements.id"), nullable=False)
    payment_number = Column(String(50))
    description = Column(Text)
    amount = Column(Float, default=0.0)
    created_at = Column(DateTime, server_default=func.now())

    settlement = relationship("Settlement", back_populates="payments")
