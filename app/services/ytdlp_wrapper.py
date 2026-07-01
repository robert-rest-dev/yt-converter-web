import json
import os
import re
import threading
from typing import Callable, Optional

from yt_dlp import YoutubeDL

from app.core.config import settings


def _sanitize_filename(name: str) -> str:
    return re.sub(r'[<>:"/\\|?*]', "_", name)


def get_formats(url: str) -> dict:
    opts = {
        "quiet": True,
        "no_warnings": True,
        "extract_flat": False,
    }
    with YoutubeDL(opts) as ydl:
        info = ydl.extract_info(url, download=False)
        if info is None:
            raise ValueError("Could not extract info from URL")

    formats = []
    seen = set()
    for f in info.get("formats", []):
        f_id = f.get("format_id", "")
        if f_id in seen:
            continue
        seen.add(f_id)
        formats.append(
            {
                "format_id": f_id,
                "ext": f.get("ext", ""),
                "resolution": f.get("resolution") or "",
                "width": f.get("width"),
                "height": f.get("height"),
                "filesize": f.get("filesize") or f.get("filesize_approx") or 0,
                "tbr": f.get("tbr") or 0,
                "vcodec": f.get("vcodec", "none"),
                "acodec": f.get("acodec", "none"),
                "fps": f.get("fps"),
                "format_note": f.get("format_note", ""),
            }
        )

    thumbnails = info.get("thumbnails") or []
    thumbnail = ""
    if thumbnails:
        thumbnail = thumbnails[-1].get("url", "")

    result = {
        "id": info.get("id", ""),
        "title": info.get("title", ""),
        "url": url,
        "thumbnail": thumbnail,
        "duration": info.get("duration") or 0,
        "webpage_url": info.get("webpage_url", url),
        "extractor": info.get("extractor", ""),
        "formats": formats,
    }
    return result


def download(
    url: str,
    format_id: str,
    output_dir: str,
    progress_callback: Optional[Callable] = None,
    trim_start: Optional[float] = None,
    trim_end: Optional[float] = None,
    extract_audio: bool = False,
    audio_format: str = "mp3",
    embed_metadata: bool = True,
    embed_thumbnail: bool = False,
    subtitles: bool = False,
    subtitle_langs: Optional[list] = None,
    cookies_file: Optional[str] = None,
    proxy: Optional[str] = None,
    rate_limit: Optional[str] = None,
    output_template: Optional[str] = None,
) -> str:
    outtmpl = output_template or settings.default_output_template
    outtmpl = os.path.join(output_dir, outtmpl)

    postprocessors = []

    if extract_audio:
        postprocessors.append(
            {
                "key": "FFmpegExtractAudio",
                "preferredcodec": audio_format,
            }
        )
    if embed_metadata:
        postprocessors.append({"key": "FFmpegMetadata"})
    if embed_thumbnail:
        postprocessors.append({"key": "EmbedThumbnail"})

    opts = {
        "quiet": True,
        "no_warnings": True,
        "format": format_id,
        "outtmpl": outtmpl,
        "postprocessors": postprocessors,
        "writethumbnail": embed_thumbnail,
        "ignoreerrors": True,
    }

    if subtitles:
        opts["writesubtitles"] = True
        opts["writeautomaticsub"] = True
        if subtitle_langs:
            opts["subtitleslangs"] = subtitle_langs
        else:
            opts["subtitleslangs"] = ["en"]

    if cookies_file and os.path.exists(cookies_file):
        opts["cookiefile"] = cookies_file

    if proxy:
        opts["proxy"] = proxy

    if rate_limit:
        opts["ratelimit"] = rate_limit

    if trim_start is not None or trim_end is not None:
        sections = []
        end = trim_end or 0
        start = trim_start or 0
        sections.append({"start_time": start, "end_time": end, "title": "trimmed"})
        opts["download_ranges"] = lambda info, ydl: sections

    result_path = [None]

    def hook(d):
        if d["status"] == "finished":
            result_path[0] = d.get("filename", "")
        if progress_callback:
            info = {
                "status": d.get("status", ""),
                "downloaded_bytes": d.get("downloaded_bytes", 0),
                "total_bytes": d.get("total_bytes") or d.get("total_bytes_estimate", 0),
                "speed": d.get("speed", 0),
                "eta": d.get("eta", 0),
            }
            progress_callback(info)

    opts["progress_hooks"] = [hook]

    with YoutubeDL(opts) as ydl:
        ydl.download([url])

    return result_path[0]
