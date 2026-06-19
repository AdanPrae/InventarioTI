from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os
from app.routers import dashboard, assets, budget, alerts, expenses, catalogs, auth, vault, maintenance, refacciones

app = FastAPI(
    title="ITAM - Sistema de Gestión TI",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://192.168.30.2:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(dashboard.router)
app.include_router(assets.router)
app.include_router(budget.router)
app.include_router(alerts.router)
app.include_router(expenses.router)
app.include_router(catalogs.router)
app.include_router(auth.router)
app.include_router(vault.router)
app.include_router(maintenance.router)
app.include_router(refacciones.router)

@app.get("/")
def root():
    return {"status": "ok", "sistema": "ITAM Fundación Amparo v1.0"}

os.makedirs("uploads/evidencias", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")