import aiosqlite
import json
import uuid
from datetime import datetime, timezone
from typing import Optional

from app.core.config import settings


class Database:
    def __init__(self):
        self.conn: Optional[aiosqlite.Connection] = None

    async def connect(self):
        self.conn = await aiosqlite.connect(settings.db_path)
        self.conn.row_factory = aiosqlite.Row
        await self.conn.execute("PRAGMA journal_mode=WAL")
        await self._create_tables()

    async def disconnect(self):
        if self.conn:
            await self.conn.close()

    async def _create_tables(self):
        await self.conn.executescript("""
            CREATE TABLE IF NOT EXISTS downloads (
                id TEXT PRIMARY KEY,
                url TEXT NOT NULL,
                title TEXT DEFAULT '',
                format_id TEXT DEFAULT '',
                status TEXT DEFAULT 'queued',
                progress REAL DEFAULT 0.0,
                speed TEXT DEFAULT '',
                eta TEXT DEFAULT '',
                downloaded_bytes INTEGER DEFAULT 0,
                total_bytes INTEGER DEFAULT 0,
                file_path TEXT DEFAULT '',
                file_name TEXT DEFAULT '',
                file_size INTEGER DEFAULT 0,
                error TEXT DEFAULT '',
                options TEXT DEFAULT '{}',
                created_at TEXT DEFAULT '',
                completed_at TEXT DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
        """)
        await self.conn.commit()

    async def create_download(self, url: str, options: dict) -> dict:
        id = uuid.uuid4().hex[:12]
        now = datetime.now(timezone.utc).isoformat()
        await self.conn.execute(
            """INSERT INTO downloads (id, url, options, created_at)
               VALUES (?, ?, ?, ?)""",
            (id, url, json.dumps(options), now),
        )
        await self.conn.commit()
        return await self.get_download(id)

    async def get_download(self, id: str) -> Optional[dict]:
        cursor = await self.conn.execute(
            "SELECT * FROM downloads WHERE id = ?", (id,)
        )
        row = await cursor.fetchone()
        if row is None:
            return None
        return dict(row)

    async def list_downloads(
        self, status: Optional[str] = None, limit: int = 50, offset: int = 0
    ) -> list[dict]:
        if status:
            cursor = await self.conn.execute(
                "SELECT * FROM downloads WHERE status = ? ORDER BY created_at DESC LIMIT ? OFFSET ?",
                (status, limit, offset),
            )
        else:
            cursor = await self.conn.execute(
                "SELECT * FROM downloads ORDER BY created_at DESC LIMIT ? OFFSET ?",
                (limit, offset),
            )
        rows = await cursor.fetchall()
        return [dict(r) for r in rows]

    async def update_download(self, id: str, **kwargs):
        if not kwargs:
            return
        sets = ", ".join(f"{k} = ?" for k in kwargs)
        values = list(kwargs.values()) + [id]
        await self.conn.execute(
            f"UPDATE downloads SET {sets} WHERE id = ?", values
        )
        await self.conn.commit()

    async def delete_download(self, id: str):
        await self.conn.execute("DELETE FROM downloads WHERE id = ?", (id,))
        await self.conn.commit()

    async def clear_downloads(self):
        await self.conn.execute("DELETE FROM downloads")
        await self.conn.commit()

    async def get_setting(self, key: str) -> Optional[str]:
        cursor = await self.conn.execute(
            "SELECT value FROM settings WHERE key = ?", (key,)
        )
        row = await cursor.fetchone()
        return row["value"] if row else None

    async def set_setting(self, key: str, value: str):
        await self.conn.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)",
            (key, value),
        )
        await self.conn.commit()

    async def get_all_settings(self) -> dict:
        cursor = await self.conn.execute("SELECT key, value FROM settings")
        rows = await cursor.fetchall()
        return {r["key"]: r["value"] for r in rows}


db = Database()
