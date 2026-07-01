# yt-dlp Web

Web UI for [yt-dlp](https://github.com/yt-dlp/yt-dlp) with CasaOS support. Download videos, audio, and playlists from YouTube and hundreds of other sites.

## Features

- Paste URL → fetch available formats → select quality → download
- Real-time progress with speed and ETA (SSE)
- Trim videos with start/end range slider
- Extract audio (mp3, aac, flac, opus, wav)
- Embed metadata and thumbnails
- Download history with filters
- File explorer for downloaded media
- Multiple concurrent downloads
- Proxy support
- Authentication (JWT)
- CasaOS app store compatible

## Quick Start

### Docker Compose

```bash
git clone https://github.com/yourusername/yt-dlp-web.git
cd yt-dlp-web
docker compose up -d --build
```

Open `http://localhost:8090` and login with `admin` / `admin`.

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `AUTH_USERNAME` | `admin` | Web UI login username |
| `AUTH_PASSWORD` | `admin` | Web UI login password |
| `SECRET_KEY` | `changeme-in-production` | JWT signing secret |
| `MAX_CONCURRENT_DOWNLOADS` | `3` | Max simultaneous downloads |
| `TZ` | `UTC` | Timezone |
| `PUID` | `1000` | User ID for file ownership |
| `PGID` | `1000` | Group ID for file ownership |

### Volumes

| Mount | Purpose |
|-------|---------|
| `/DATA/AppData/yt-dlp-web/downloads` | Downloaded files |
| `/DATA/AppData/yt-dlp-web/config` | Database and config |

## CasaOS Installation

1. Add a third-party app store pointing to your fork of this repo
2. Find **yt-dlp Web** in the CasaOS App Store
3. Click Install
4. Access via `http://<your-casaos-ip>:8090`

### Manual CasaOS setup

```bash
# Create directories
mkdir -p /DATA/AppData/yt-dlp-web/{downloads,config}

# Start
docker compose up -d --build
```

## Development

```bash
# Build
docker compose build

# Run
docker compose up -d

# View logs
docker compose logs -f

# Rebuild after changes
docker compose up -d --build
```

### Project Structure

```
yt-dlp-web/
├── Dockerfile              # Python 3.11-slim + ffmpeg
├── docker-compose.yml      # CasaOS metadata included
├── requirements.txt
├── app/
│   ├── main.py             # FastAPI entry point
│   ├── core/               # Config, DB, Security
│   ├── api/                # REST endpoints
│   ├── services/           # yt-dlp wrapper, download manager, file manager
│   └── static/             # HTML, CSS, JS (SPA)
└── casaos/                 # App icon and screenshots
```

### API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/verify` | Verify token |
| GET | `/api/formats?url=` | List available formats |
| POST | `/api/downloads` | Start download |
| GET | `/api/downloads` | List downloads |
| GET | `/api/downloads/{id}` | Download details |
| GET | `/api/downloads/{id}/progress` | SSE progress stream |
| POST | `/api/downloads/{id}/cancel` | Cancel download |
| DELETE | `/api/downloads/{id}` | Delete from history |
| GET | `/api/files` | List downloaded files |
| GET | `/api/files/download?path=` | Download file |
| DELETE | `/api/files?path=` | Delete file |
| GET | `/api/settings` | Get settings |
| PUT | `/api/settings` | Update settings |

## Screenshots

| Home | History |
|------|---------|
| ![Home](casaos/screenshots/screenshot-1.png) | ![History](casaos/screenshots/screenshot-2.png) |

## License

The Unlicense - public domain. Same as yt-dlp.
