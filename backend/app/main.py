from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os

from app.core.config import settings
from app.db.session import engine
from app.models import models
from app.api.v1 import api_router

os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

# TEZ ISHLATISH UCHUN
models.Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="uzLoads TMS API",
    description="Transportation Management System — uzLoads",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)

@app.get("/health")
def health():
    return {"status": "ok", "service": "uzLoads TMS API", "version": "1.0.0"}

@app.get("/seed")
def run_seed():
    import importlib
    import app.seed
    importlib.reload(app.seed)
    return {"status": "seed executed"}