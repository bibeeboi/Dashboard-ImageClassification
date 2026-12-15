"""Prediction endpoints — single and compare."""

from __future__ import annotations

import logging
from typing import Optional

from fastapi import APIRouter, File, Form, UploadFile

from app.core.exceptions import InvalidImageError, HTTPException
from app.core.config import settings
from app.core.security import validate_image_bytes
from app.schemas.response import ApiEnvelope
from app.services.prediction_service import PredictionService
from app.services.cache_manager import ModelCache
from app.services import model_loader as loader_mod

logger = logging.getLogger(__name__)

router = APIRouter()


# ------------------------------------------------------------------ #
#  Compare prediction                                                 #
# ------------------------------------------------------------------ #

@router.post("/predict/compare")
async def predict_compare(
    image: UploadFile = File(...),
    experiment_ids: str = Form(...),
):
    """Run inference on multiple models simultaneously."""
    ids_list = [eid.strip() for eid in experiment_ids.split(",") if eid.strip()]
    if len(ids_list) < 2:
        return ApiEnvelope.error("At least 2 experiment_ids required.")

    try:
        raw_data = await image.read()
        validated_data, _safe_name = validate_image_bytes(raw_data)
    except ValueError as exc:
        raise InvalidImageError(str(exc))

    svc = _get_service()
    results = svc.predict_compare(ids_list, validated_data)

    return ApiEnvelope.ok(results, "Prediction completed successfully")


# ------------------------------------------------------------------ #
#  Single prediction                                                  #
# ------------------------------------------------------------------ #

@router.post("/predict/{experiment_id}")
async def predict_single(
    experiment_id: str,
    image: UploadFile = File(..., description="Image file for prediction"),
):
    """Run inference on a single model."""
    # Validate file extension.
    ext = _get_extension(image.filename or "")
    if ext not in {".jpg", ".jpeg", ".png"}:
        raise InvalidImageError(
            f"Unsupported file type '{ext}'. Only JPG and PNG are accepted."
        )

    # Read bytes and validate size.
    raw_data = await image.read()
    max_bytes = (settings.MAX_UPLOAD_SIZE_MB or 10) * 1024 * 1024
    if len(raw_data) > max_bytes:
        raise InvalidImageError(
            f"File size ({len(raw_data)} bytes) exceeds maximum ({settings.MAX_UPLOAD_SIZE_MB} MB)."
        )

    try:
        validated_data, _safe_name = validate_image_bytes(raw_data)
    except ValueError as exc:
        raise InvalidImageError(str(exc))

    svc = _get_service()
    result = svc.predict(experiment_id, validated_data)

    if result["status"] == "error":
        raise HTTPException(status_code=500, detail=result.get("error_message", "Inference failed"))

    return ApiEnvelope.ok(result, "Prediction completed successfully")


# ------------------------------------------------------------------ #
#  Helpers                                                            #
# ------------------------------------------------------------------ #

def _get_service() -> PredictionService:
    """Get or create the prediction service from app.state."""
    from app.main import app
    svc = getattr(app.state, "prediction_service", None)
    if svc is None:
        from app.services.cache_manager import ModelCache
        from app.services.model_loader import ModelLoader
        cache = ModelCache()
        loader = ModelLoader(cache)
        svc = PredictionService(loader)
        app.state.prediction_service = svc
    return svc


def _get_extension(filename: str) -> str:
    if not filename:
        return ""
    _, ext = filename.rsplit(".", 1)
    return f".{ext.lower()}"
