import os

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse

from app.api.auth import get_current_user
from app.services.file_manager import delete_file, get_file_path, list_files

router = APIRouter(prefix="/api/files", tags=["files"])


@router.get("")
async def list_downloaded_files(
    path: str = Query(default=""),
    user: str = Depends(get_current_user),
):
    try:
        return list_files(path)
    except PermissionError:
        raise HTTPException(status_code=403, detail="Access denied")


@router.get("/download")
async def download_file(
    path: str = Query(..., min_length=1),
    user: str = Depends(get_current_user),
):
    try:
        full_path = get_file_path(path)
    except (PermissionError, FileNotFoundError) as e:
        raise HTTPException(status_code=404, detail=str(e))

    filename = os.path.basename(full_path)
    return FileResponse(
        full_path,
        media_type="application/octet-stream",
        filename=filename,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.delete("")
async def delete_file_endpoint(
    path: str = Query(..., min_length=1),
    user: str = Depends(get_current_user),
):
    try:
        ok = delete_file(path)
    except PermissionError:
        raise HTTPException(status_code=403, detail="Access denied")
    if not ok:
        raise HTTPException(status_code=404, detail="File not found")
    return {"status": "deleted"}
