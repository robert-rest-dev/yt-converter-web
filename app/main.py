import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.api.auth import router as auth_router
from app.api.downloads import router as downloads_router
from app.api.files import router as files_router
from app.api.formats import router as formats_router
from app.api.settings import router as settings_router
from app.core.config import settings
from app.core.database import db
from app.services.download_manager import download_manager

STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")


@asynccontextmanager
async def lifespan(app: FastAPI):
    await db.connect()
    download_manager.start_worker()
    yield
    await db.disconnect()


app = FastAPI(title=settings.app_name, version="1.0.0", lifespan=lifespan)


@app.get("/api/health")
async def health():
    return {"status": "ok", "app": settings.app_name}


@app.get("/api/db-check")
async def db_check():
    count = len(await db.list_downloads())
    return {"downloads_count": count, "db_path": settings.db_path}


app.include_router(auth_router)
app.include_router(formats_router)
app.include_router(downloads_router)
app.include_router(files_router)
app.include_router(settings_router)

if os.path.isdir(STATIC_DIR):
    app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="static")
