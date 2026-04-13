from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func
from typing import Optional, List
from datetime import date
from app.models.models import Settlement, SettlementItem, SettlementPayment, SettlementStatus, Load, Driver
from app.schemas.payroll_schemas import SettlementCreate, SettlementUpdate, SettlementPaymentCreate


def get_next_settlement_number(db: Session) -> int:
    m = db.query(func.max(Settlement.settlement_number)).scalar()
    return (m or 1000) + 1


def get_settlements(
    db: Session,
    page: int = 1,
    page_size: int = 25,
    driver_id: Optional[int] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
) -> dict:
    q = db.query(Settlement).options(
        joinedload(Settlement.driver),
        joinedload(Settlement.items),
        joinedload(Settlement.payments),
    ).filter(Settlement.is_active == True)

    if driver_id:
        q = q.filter(Settlement.driver_id == driver_id)
    if status:
        q = q.filter(Settlement.status == status)

    total = q.count()
    items = q.order_by(Settlement.settlement_number.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, (total + page_size - 1) // page_size),
    }


def get_settlement(db: Session, settlement_id: int) -> Optional[Settlement]:
    return db.query(Settlement).options(
        joinedload(Settlement.driver),
        joinedload(Settlement.items).joinedload(SettlementItem.load),
        joinedload(Settlement.payments),
    ).filter(Settlement.id == settlement_id).first()


def create_settlement(db: Session, data: SettlementCreate) -> Settlement:
    num = get_next_settlement_number(db)
    driver = db.query(Driver).filter(Driver.id == data.driver_id).first()
    payable_to = data.payable_to or (driver.name if driver else "")

    s = Settlement(
        settlement_number=num,
        driver_id=data.driver_id,
        payable_to=payable_to,
        status=data.status or SettlementStatus.PREPARING,
        date=data.date,
        notes=data.notes,
        settlement_total=0.0,
        balance_due=0.0,
    )
    db.add(s)
    db.commit()
    db.refresh(s)

    # Auto-attach loads for this driver that are not yet in a settlement
    attached_load_ids = db.query(SettlementItem.load_id).filter(
        SettlementItem.load_id.isnot(None)
    ).subquery()

    loads = db.query(Load).filter(
        Load.driver_id == data.driver_id,
        Load.is_active == True,
        Load.id.notin_(attached_load_ids),
    ).all()

    for load in loads:
        pickup = next((st for st in load.stops if st.stop_type.value == 'pickup'), None)
        delivery = next((st for st in load.stops if st.stop_type.value == 'delivery'), None)
        pickup_loc = f"{pickup.city}, {pickup.state}" if pickup else "N/A"
        delivery_loc = f"{delivery.city}, {delivery.state}" if delivery else "N/A"
        pay_loaded = driver.pay_rate_loaded if driver else 0.65
        pay_empty = driver.pay_rate_empty if driver else 0.30
        amount = (load.loaded_miles * pay_loaded) + (load.empty_miles * pay_empty)

        item = SettlementItem(
            settlement_id=s.id,
            load_id=load.id,
            item_type="load",
            description=f"#{load.load_number} {pickup_loc} - {delivery_loc} / ${load.rate:.2f}",
            amount=amount,
        )
        db.add(item)

    db.commit()
    _recalculate(db, s.id)
    return get_settlement(db, s.id)


def update_settlement(db: Session, settlement_id: int, data: SettlementUpdate) -> Optional[Settlement]:
    s = db.query(Settlement).filter(Settlement.id == settlement_id).first()
    if not s:
        return None
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(s, k, v)
    db.commit()
    _recalculate(db, settlement_id)
    return get_settlement(db, settlement_id)


def add_payment(db: Session, settlement_id: int, data: SettlementPaymentCreate) -> SettlementPayment:
    p = SettlementPayment(settlement_id=settlement_id, **data.model_dump())
    db.add(p)
    db.commit()
    _recalculate(db, settlement_id)
    db.refresh(p)
    return p


def add_item(db: Session, settlement_id: int, item_type: str, description: str, amount: float) -> SettlementItem:
    item = SettlementItem(
        settlement_id=settlement_id,
        item_type=item_type,
        description=description,
        amount=amount,
    )
    db.add(item)
    db.commit()
    _recalculate(db, settlement_id)
    db.refresh(item)
    return item


def _recalculate(db: Session, settlement_id: int):
    s = db.query(Settlement).filter(Settlement.id == settlement_id).first()
    if not s:
        return
    items_total = db.query(func.sum(SettlementItem.amount)).filter(
        SettlementItem.settlement_id == settlement_id
    ).scalar() or 0.0
    payments_total = db.query(func.sum(SettlementPayment.amount)).filter(
        SettlementPayment.settlement_id == settlement_id
    ).scalar() or 0.0
    s.settlement_total = items_total
    s.balance_due = items_total - payments_total
    db.commit()


def delete_settlement(db: Session, settlement_id: int) -> bool:
    s = db.query(Settlement).filter(Settlement.id == settlement_id).first()
    if not s:
        return False
    s.is_active = False
    db.commit()
    return True
