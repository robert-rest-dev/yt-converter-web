from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.api.auth import get_current_user
from app.core.database import db
from app.services.download_manager import download_manager

router = APIRouter(prefix="/api/downloads", tags=["downloads"])


class StartDownloadRequest(BaseModel):
    url: str
    format_id: str = "best"
    trim_start: float | None = None
    trim_end: float | None = None
    extract_audio: bool = False
    audio_format: str = "mp3"
    embed_metadata: bool = True
    embed_thumbnail: bool = False
    subtitles: bool = False
    subtitle_langs: list[str] | None = None
    proxy: str | None = None
    rate_limit: str | None = None
    output_template: str | None = None


@router.post("")
async def start_download(
    req: StartDownloadRequest,
    user: str = Depends(get_current_user),
):
    options = req.model_dump(exclude={"url"})
    download = await db.create_download(req.url, options)
    await download_manager.enqueue(download["id"])
    return download


@router.get("")
async def list_downloads(
    status: str | None = None,
    limit: int = 50,
    offset: int = 0,
    user: str = Depends(get_current_user),
):
    return await db.list_downloads(status=status, limit=limit, offset=offset)


@router.get("/{id}")
async def get_download(
    id: str,
    user: str = Depends(get_current_user),
):
    d = await db.get_download(id)
    if d is None:
        raise HTTPException(status_code=404, detail="Download not found")
    return d


@router.get("/{id}/progress")
async def download_progress(
    id: str,
    user: str = Depends(get_current_user),
):
    d = await db.get_download(id)
    if d is None:
        raise HTTPException(status_code=404, detail="Download not found")
    return StreamingResponse(
        download_manager.sse_generator(id),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/{id}/cancel")
async def cancel_download(
    id: str,
    user: str = Depends(get_current_user),
):
    ok = await download_manager.cancel(id)
    if not ok:
        raise HTTPException(status_code=404, detail="Download not active or not found")
    return {"status": "cancelling"}


@router.delete("/{id}")
async def delete_download(
    id: str,
    user: str = Depends(get_current_user),
):
    await db.delete_download(id)
    return {"status": "deleted"}


@router.delete("")
async def clear_downloads(
    user: str = Depends(get_current_user),
):
    await db.clear_downloads()
    return {"status": "cleared"}
