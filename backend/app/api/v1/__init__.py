from fastapi import APIRouter
from app.api.v1.endpoints import loads, entities, payroll, reports

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(loads.router)
api_router.include_router(entities.router)
api_router.include_router(payroll.router)
api_router.include_router(reports.router)
