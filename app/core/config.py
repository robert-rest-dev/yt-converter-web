import os


class Settings:
    app_name: str = "yt-dlp Web"
    host: str = os.getenv("HOST", "0.0.0.0")
    port: int = int(os.getenv("PORT", "8090"))
    secret_key: str = os.getenv("SECRET_KEY", "supersecretkeychangeinproduction")
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24

    auth_username: str = os.getenv("AUTH_USERNAME", "admin")
    auth_password: str = os.getenv("AUTH_PASSWORD", "admin")

    downloads_dir: str = os.getenv("DOWNLOADS_DIR", "/downloads")
    config_dir: str = os.getenv("CONFIG_DIR", "/config")
    db_path: str = os.path.join(config_dir, "ytdlp-web.db")

    max_concurrent_downloads: int = int(os.getenv("MAX_CONCURRENT_DOWNLOADS", "3"))
    default_output_template: str = os.getenv(
        "DEFAULT_OUTPUT_TEMPLATE", "%(title)s-%(id)s.%(ext)s"
    )


settings = Settings()
