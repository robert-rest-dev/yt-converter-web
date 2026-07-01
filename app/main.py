from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.core.config import settings

app = FastAPI(title=settings.app_name, version="1.0.0")


@app.get("/api/health")
async def health():
    return {"status": "ok", "app": settings.app_name}


app.mount("/", StaticFiles(directory="static", html=True), name="static")
