import os

from app.core.config import settings


def list_files(path: str = "") -> list[dict]:
    base = os.path.normpath(settings.downloads_dir)
    full_path = os.path.normpath(os.path.join(base, path))

    if not full_path.startswith(base):
        raise PermissionError("Access denied")

    if not os.path.exists(full_path):
        return []

    if os.path.isfile(full_path):
        stat = os.stat(full_path)
        return [
            {
                "name": os.path.basename(full_path),
                "path": os.path.relpath(full_path, base),
                "size": stat.st_size,
                "modified": stat.st_mtime,
                "is_dir": False,
            }
        ]

    entries = []
    for name in sorted(os.listdir(full_path)):
        entry_path = os.path.join(full_path, name)
        stat = os.stat(entry_path)
        entries.append(
            {
                "name": name,
                "path": os.path.relpath(entry_path, base),
                "size": stat.st_size if os.path.isfile(entry_path) else 0,
                "modified": stat.st_mtime,
                "is_dir": os.path.isdir(entry_path),
            }
        )
    return entries


def delete_file(path: str) -> bool:
    base = os.path.normpath(settings.downloads_dir)
    full_path = os.path.normpath(os.path.join(base, path))

    if not full_path.startswith(base):
        raise PermissionError("Access denied")

    if not os.path.exists(full_path):
        return False

    if os.path.isfile(full_path):
        os.remove(full_path)
    elif os.path.isdir(full_path):
        import shutil

        shutil.rmtree(full_path)

    return True


def delete_all_files() -> bool:
    base = os.path.normpath(settings.downloads_dir)
    for name in os.listdir(base):
        delete_file(name)
    return True


def get_file_path(path: str) -> str:
    base = os.path.normpath(settings.downloads_dir)
    full_path = os.path.normpath(os.path.join(base, path))

    if not full_path.startswith(base):
        raise PermissionError("Access denied")

    if not os.path.isfile(full_path):
        raise FileNotFoundError("File not found")

    return full_path
