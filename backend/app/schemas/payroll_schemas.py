from pydantic import BaseModel
from typing import Optional, List
from datetime import date, datetime
from app.models.models import SettlementStatus


class SettlementItemOut(BaseModel):
    id: int
    load_id: Optional[int] = None
    item_type: str
    description: Optional[str] = None
    amount: float
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class SettlementPaymentCreate(BaseModel):
    payment_number: Optional[str] = None
    description: Optional[str] = None
    amount: float


class SettlementPaymentOut(BaseModel):
    id: int
    payment_number: Optional[str] = None
    description: Optional[str] = None
    amount: float
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class SettlementCreate(BaseModel):
    driver_id: int
    payable_to: Optional[str] = None
    status: Optional[SettlementStatus] = SettlementStatus.PREPARING
    date: date
    notes: Optional[str] = None


class SettlementUpdate(BaseModel):
    driver_id: Optional[int] = None
    payable_to: Optional[str] = None
    status: Optional[SettlementStatus] = None
    date: Optional[date] = None
    notes: Optional[str] = None


class SettlementOut(BaseModel):
    id: int
    settlement_number: int
    driver_id: int
    payable_to: Optional[str] = None
    status: SettlementStatus
    date: date
    settlement_total: float
    balance_due: float
    notes: Optional[str] = None
    created_at: Optional[datetime] = None
    driver: Optional[dict] = None
    items: List[SettlementItemOut] = []
    payments: List[SettlementPaymentOut] = []

    class Config:
        from_attributes = True


class SettlementListOut(BaseModel):
    id: int
    settlement_number: int
    driver_id: int
    payable_to: Optional[str] = None
    status: SettlementStatus
    date: date
    settlement_total: float
    balance_due: float
    driver: Optional[dict] = None

    class Config:
        from_attributes = True


class ReportFilter(BaseModel):
    period: Optional[str] = "last_30_days"
    date_from: Optional[date] = None
    date_to: Optional[date] = None
    broker_id: Optional[int] = None
    driver_id: Optional[int] = None
    truck_id: Optional[int] = None
    group_by: Optional[str] = "none"
    date_type: Optional[str] = "pickup"
    statuses: Optional[List[str]] = None
    billing_statuses: Optional[List[str]] = None
