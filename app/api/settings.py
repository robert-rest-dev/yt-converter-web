from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.api.auth import get_current_user
from app.core.database import db

router = APIRouter(prefix="/api/settings", tags=["settings"])

DEFAULT_SETTINGS = {
    "max_concurrent_downloads": "3",
    "default_output_template": "%(title)s-%(id)s.%(ext)s",
    "proxy": "",
    "rate_limit": "",
    "extract_audio": "false",
    "audio_format": "mp3",
    "embed_metadata": "true",
    "embed_thumbnail": "false",
}


@router.get("")
async def get_settings(user: str = Depends(get_current_user)):
    current = await db.get_all_settings()
    merged = {**DEFAULT_SETTINGS, **current}
    return merged


class UpdateSettingsRequest(BaseModel):
    max_concurrent_downloads: int | None = None
    default_output_template: str | None = None
    proxy: str | None = None
    rate_limit: str | None = None
    extract_audio: bool | None = None
    audio_format: str | None = None
    embed_metadata: bool | None = None
    embed_thumbnail: bool | None = None


@router.put("")
async def update_settings(
    req: UpdateSettingsRequest,
    user: str = Depends(get_current_user),
):
    data = req.model_dump(exclude_none=True)
    for key, value in data.items():
        await db.set_setting(key, str(value))
    return await db.get_all_settings()
