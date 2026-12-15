"""Health check endpoint."""

from __future__ import annotations

from fastapi import APIRouter

from app.schemas.response import ApiEnvelope
from app.services.model_registry import build_registry

router = APIRouter()


@router.get("/health")
async def health():
    """Check backend health status."""
    models = build_registry()
    registry_status = "ready" if len(models) > 0 else "empty"

    data = {
        "status": "healthy",
        "database": "disconnected",
        "model_registry": registry_status,
        "total_models": len(models),
    }
    return ApiEnvelope.ok(data, "Backend is healthy")
