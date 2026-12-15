"""Pydantic schemas for prediction API."""

from __future__ import annotations

from typing import List, Optional

from pydantic import BaseModel, Field


class PredictionResponse(BaseModel):
    """Single model prediction result."""
    prediction_id: str
    experiment_id: str
    model_name: str
    predicted_label: str
    confidence: Optional[float] = None
    inference_time_ms: float
    image_hash: Optional[str] = None
    status: str = "success"
    error_message: Optional[str] = None


class SinglePredictionRequest(BaseModel):
    """Schema info for request parsing (image comes via multipart, not JSON body)."""
    pass


class ComparePredictionRequest(BaseModel):
    """Comparison request body (experiment_ids only; image is form file)."""
    experiment_ids: List[str] = Field(..., min_length=2, max_length=8)
