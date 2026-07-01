import os

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.core.config import settings

STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")

app = FastAPI(title=settings.app_name, version="1.0.0")


@app.get("/api/health")
async def health():
    return {"status": "ok", "app": settings.app_name}


if os.path.isdir(STATIC_DIR):
    app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="static")
