from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session
from typing import Optional
from app.db.session import get_db
from app.schemas.payroll_schemas import (
    SettlementCreate, SettlementUpdate, SettlementOut,
    SettlementPaymentCreate, SettlementPaymentOut,
)
from app.crud import payroll as crud
from app.services.pdf_service import generate_settlement_pdf

router = APIRouter(prefix="/payroll", tags=["payroll"])


@router.get("")
def list_settlements(
    page: int = Query(1, ge=1),
    page_size: int = Query(25),
    driver_id: Optional[int] = None,
    status: Optional[str] = None,
    db: Session = Depends(get_db),
):
    result = crud.get_settlements(db, page=page, page_size=page_size, driver_id=driver_id, status=status)
    items = []
    for s in result["items"]:
        items.append({
            "id": s.id,
            "settlement_number": s.settlement_number,
            "driver_id": s.driver_id,
            "payable_to": s.payable_to,
            "status": s.status.value,
            "date": str(s.date),
            "settlement_total": s.settlement_total,
            "balance_due": s.balance_due,
            "driver": {"id": s.driver.id, "name": s.driver.name, "driver_type": s.driver.driver_type} if s.driver else None,
        })
    return {**result, "items": items}


@router.post("", status_code=201)
def create_settlement(data: SettlementCreate, db: Session = Depends(get_db)):
    s = crud.create_settlement(db, data)
    return _serialize(s)


@router.get("/{settlement_id}")
def get_settlement(settlement_id: int, db: Session = Depends(get_db)):
    s = crud.get_settlement(db, settlement_id)
    if not s:
        raise HTTPException(404, "Settlement not found")
    return _serialize(s)


@router.put("/{settlement_id}")
def update_settlement(settlement_id: int, data: SettlementUpdate, db: Session = Depends(get_db)):
    s = crud.update_settlement(db, settlement_id, data)
    if not s:
        raise HTTPException(404, "Settlement not found")
    return _serialize(s)


@router.delete("/{settlement_id}")
def delete_settlement(settlement_id: int, db: Session = Depends(get_db)):
    if not crud.delete_settlement(db, settlement_id):
        raise HTTPException(404, "Settlement not found")
    return {"message": "Deleted"}


@router.post("/{settlement_id}/payments", status_code=201)
def add_payment(settlement_id: int, data: SettlementPaymentCreate, db: Session = Depends(get_db)):
    p = crud.add_payment(db, settlement_id, data)
    return {"id": p.id, "payment_number": p.payment_number, "description": p.description, "amount": p.amount}


@router.post("/{settlement_id}/items", status_code=201)
def add_item(
    settlement_id: int,
    item_type: str,
    description: str,
    amount: float,
    db: Session = Depends(get_db),
):
    item = crud.add_item(db, settlement_id, item_type, description, amount)
    return {"id": item.id, "item_type": item.item_type, "description": item.description, "amount": item.amount}


def _serialize(s):
    return {
        "id": s.id,
        "settlement_number": s.settlement_number,
        "driver_id": s.driver_id,
        "payable_to": s.payable_to,
        "status": s.status.value,
        "date": str(s.date),
        "settlement_total": s.settlement_total,
        "balance_due": s.balance_due,
        "notes": s.notes,
        "driver": {"id": s.driver.id, "name": s.driver.name, "driver_type": s.driver.driver_type} if s.driver else None,
        "items": [{"id": i.id, "load_id": i.load_id, "item_type": i.item_type, "description": i.description, "amount": i.amount,
                   "load": {"load_number": i.load.load_number, "status": i.load.status.value, "billing_status": i.load.billing_status.value,
                            "actual_delivery_date": str(i.load.actual_delivery_date) if i.load and i.load.actual_delivery_date else None} if i.load else None}
                  for i in s.items],
        "payments": [{"id": p.id, "payment_number": p.payment_number, "description": p.description, "amount": p.amount} for p in s.payments],
    }


@router.get("/{settlement_id}/pdf")
def download_settlement_pdf(settlement_id: int, db: Session = Depends(get_db)):
    from sqlalchemy.orm import joinedload
    from app.models.models import Settlement, SettlementItem, SettlementPayment
    s = db.query(Settlement).options(
        joinedload(Settlement.driver),
        joinedload(Settlement.items).joinedload(SettlementItem.load),
        joinedload(Settlement.payments),
    ).filter(Settlement.id == settlement_id).first()
    if not s:
        raise HTTPException(404, "Settlement not found")
    # eager load stops and truck for each load item
    from sqlalchemy.orm import subqueryload
    for item in s.items:
        if item.load:
            from app.models.models import Load, LoadStop
            item.load.stops  # already loaded via joinedload chain
    pdf = generate_settlement_pdf(s)
    filename = f"settlement_{s.settlement_number}_{(s.driver.name if s.driver else 'driver').replace(' ', '_')}.pdf"
    return Response(pdf, media_type="application/pdf",
                    headers={"Content-Disposition": f"attachment; filename={filename}"})
