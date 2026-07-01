from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.auth import get_current_user
from app.services.ytdlp_wrapper import get_formats

router = APIRouter(prefix="/api", tags=["formats"])


@router.get("/formats")
async def list_formats(
    url: str = Query(..., min_length=1),
    user: str = Depends(get_current_user),
):
    try:
        info = get_formats(url)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
    return info
