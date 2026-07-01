import asyncio
import json
import os
import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from typing import AsyncGenerator, Optional

from app.core.config import settings
from app.core.database import db
from app.services.ytdlp_wrapper import download as ytdlp_download


class DownloadCancelled(Exception):
    pass


class DownloadManager:
    def __init__(self):
        self._queue: asyncio.Queue[str] = asyncio.Queue()
        self._cancel_events: dict[str, threading.Event] = {}
        self._sse_queues: dict[str, list[asyncio.Queue]] = {}
        self._active: set[str] = set()
        self._executor = ThreadPoolExecutor(max_workers=settings.max_concurrent_downloads)
        self._semaphore = asyncio.Semaphore(settings.max_concurrent_downloads)
        self._worker_task: Optional[asyncio.Task] = None
        self._main_loop: Optional[asyncio.AbstractEventLoop] = None

    def start_worker(self):
        self._main_loop = asyncio.get_running_loop()
        if self._worker_task is None:
            self._worker_task = asyncio.create_task(self._worker_loop())

    async def _worker_loop(self):
        while True:
            download_id = await self._queue.get()
            self._active.add(download_id)
            async with self._semaphore:
                await self._execute_download(download_id)

    async def enqueue(self, download_id: str):
        await self._queue.put(download_id)

    async def _execute_download(self, download_id: str):
        cancel_event = threading.Event()
        self._cancel_events[download_id] = cancel_event

        try:
            download = await db.get_download(download_id)
            if download is None:
                return

            options = json.loads(download.get("options", "{}"))

            def _on_progress(info: dict):
                if cancel_event.is_set():
                    raise DownloadCancelled("Download cancelled by user")

                async def _update():
                    status = info.get("status", "")
                    if status == "downloading":
                        pct = round(
                            info["downloaded_bytes"] / max(info["total_bytes"], 1), 4
                        )
                        await db.update_download(
                            download_id,
                            status="downloading",
                            progress=pct,
                            speed=str(info.get("speed", 0)),
                            eta=str(info.get("eta", 0)),
                            downloaded_bytes=info.get("downloaded_bytes", 0),
                            total_bytes=info.get("total_bytes", 0),
                        )
                        await self._broadcast_sse(
                            download_id,
                            {
                                "type": "progress",
                                "progress": pct,
                                "speed": info.get("speed", 0),
                                "eta": info.get("eta", 0),
                                "downloaded_bytes": info.get("downloaded_bytes", 0),
                                "total_bytes": info.get("total_bytes", 0),
                            },
                        )
                    elif status == "finished":
                        await db.update_download(
                            download_id,
                            status="processing",
                            progress=1.0,
                            downloaded_bytes=info.get("total_bytes", 0),
                            total_bytes=info.get("total_bytes", 0),
                        )
                        await self._broadcast_sse(
                            download_id,
                            {"type": "processing", "message": "Post-processing..."},
                        )

                if self._main_loop:
                    fut = asyncio.run_coroutine_threadsafe(
                        _update(), self._main_loop
                    )
                    fut.result(timeout=10)

            def _run():
                return ytdlp_download(
                    url=download["url"],
                    format_id=options.get("format_id", "best"),
                    output_dir=settings.downloads_dir,
                    progress_callback=_on_progress,
                    trim_start=options.get("trim_start"),
                    trim_end=options.get("trim_end"),
                    extract_audio=options.get("extract_audio", False),
                    audio_format=options.get("audio_format", "mp3"),
                    embed_metadata=options.get("embed_metadata", True),
                    embed_thumbnail=options.get("embed_thumbnail", False),
                    subtitles=options.get("subtitles", False),
                    subtitle_langs=options.get("subtitle_langs"),
                    cookies_file=options.get("cookies_file"),
                    proxy=options.get("proxy"),
                    rate_limit=options.get("rate_limit"),
                    output_template=options.get("output_template"),
                )

            loop = asyncio.get_running_loop()
            file_path = await loop.run_in_executor(self._executor, _run)

            file_name = file_path.split("/")[-1] if file_path else ""
            file_size = 0
            if file_path:
                try:
                    file_size = os.path.getsize(file_path)
                except OSError:
                    pass

            await db.update_download(
                download_id,
                status="completed",
                progress=1.0,
                file_path=file_path or "",
                file_name=file_name,
                file_size=file_size,
                completed_at=datetime.now(timezone.utc).isoformat(),
            )
            await self._broadcast_sse(
                download_id,
                {
                    "type": "completed",
                    "file_path": file_path,
                    "file_name": file_name,
                    "file_size": file_size,
                },
            )

        except DownloadCancelled:
            await db.update_download(
                download_id,
                status="cancelled",
                completed_at=datetime.now(timezone.utc).isoformat(),
            )
            await self._broadcast_sse(download_id, {"type": "cancelled"})

        except Exception as e:
            await db.update_download(
                download_id,
                status="failed",
                error=str(e),
                completed_at=datetime.now(timezone.utc).isoformat(),
            )
            await self._broadcast_sse(
                download_id, {"type": "failed", "error": str(e)}
            )

        finally:
            self._active.discard(download_id)
            self._cancel_events.pop(download_id, None)
            self._cleanup_sse_queues(download_id)

    async def cancel(self, download_id: str) -> bool:
        event = self._cancel_events.get(download_id)
        if event is None:
            return False
        event.set()
        return True

    async def _broadcast_sse(self, download_id: str, data: dict):
        queues = self._sse_queues.get(download_id, [])
        for q in queues:
            await q.put(data)

    def _cleanup_sse_queues(self, download_id: str):
        self._sse_queues.pop(download_id, None)

    def subscribe_sse(self, download_id: str) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue()
        self._sse_queues.setdefault(download_id, []).append(q)
        return q

    def unsubscribe_sse(self, download_id: str, q: asyncio.Queue):
        queues = self._sse_queues.get(download_id, [])
        if q in queues:
            queues.remove(q)

    async def sse_generator(self, download_id: str) -> AsyncGenerator[str, None]:
        q = self.subscribe_sse(download_id)
        try:
            while True:
                try:
                    data = await asyncio.wait_for(q.get(), timeout=30)
                    yield f"data: {json.dumps(data)}\n\n"
                    if data.get("type") in ("completed", "failed", "cancelled"):
                        break
                except asyncio.TimeoutError:
                    yield f"data: {json.dumps({'type': 'keepalive'})}\n\n"
        finally:
            self.unsubscribe_sse(download_id, q)


download_manager = DownloadManager()
