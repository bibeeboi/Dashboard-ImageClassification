"""Application configuration using pydantic-settings."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    APP_ENV: str = "development"
    API_PREFIX: str = "/api/v1"

    SUPABASE_URL: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""

    MODEL_DIR: str = "../model export validation"
    METADATA_FILE: str = "metadata/experiments.json"

    DEVICE: Literal["cpu", "cuda", "auto"] = "auto"
    MAX_UPLOAD_SIZE_MB: int = 10

    FRONTEND_URL: str = "http://localhost:5173"

    @property
    def project_root(self) -> Path:
        """Root directory of the backend project (where .env lives)."""
        return Path(__file__).resolve().parent.parent.parent

    @property
    def models_path(self) -> Path:
        """Absolute path to the exported models folder."""
        raw = self.MODEL_DIR
        # Resolve relative to project root
        p = Path(raw)
        if not p.is_absolute():
            p = self.project_root / p
        return p.resolve()

    @property
    def metadata_path(self) -> Path:
        """Absolute path to experiments metadata JSON."""
        p = self.models_path / self.METADATA_FILE
        if not p.is_absolute():
            p = self.project_root / p
        return p.resolve()

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        extra = "ignore"


# Singleton settings instance — import this wherever needed.
settings = Settings()
