"""Prediction history endpoints (stubbed — uses in-memory store until Supabase is connected)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Query

from app.schemas.response import ApiEnvelope

router = APIRouter()

# In-memory store for testing without Supabase.
_predictions_store: List[Dict[str, Any]] = []


@router.get("")
async def get_prediction_history(
    experiment_id: Optional[str] = Query(None),
    start_date: Optional[str] = Query(None, description="ISO format date filter (start)"),
    end_date: Optional[str] = Query(None, description="ISO format date filter (end)"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
):
    items = list(_predictions_store)

    if experiment_id:
        items = [i for i in items if i.get("experiment_id") == experiment_id]

    total = len(items)
    start_idx = (page - 1) * limit
    end_idx = start_idx + limit
    page_items = items[start_idx:end_idx]

    return ApiEnvelope.ok({
        "items": page_items,
        "total": total,
        "page": page,
        "limit": limit,
        "has_more": end_idx < total,
        "note": "History stored in memory. Configure Supabase for persistent storage.",
    }, "History retrieved")


# NOTE: PUT /predictions/{prediction_id} must be registered AFTER ""
# so that empty path doesn't get shadowed.


@router.get("/{prediction_id}")
async def get_prediction(prediction_id: str):
    item = next((p for p in _predictions_store if p.get("prediction_id") == prediction_id), None)
    if item is None:
        return ApiEnvelope.error(f"Prediction '{prediction_id}' not found.", data=None)
    return ApiEnvelope.ok(item, "Prediction retrieved")


@router.delete("/{prediction_id}")
async def delete_prediction(prediction_id: str):
    global _predictions_store
    found = next((i for i in _predictions_store if i.get("prediction_id") == prediction_id), None)
    if found is None:
        return ApiEnvelope.error(f"Prediction '{prediction_id}' not found.", data=None)
    _predictions_store.remove(found)
    return ApiEnvelope.ok(None, "Prediction deleted")


def _store_prediction(data: Dict[str, Any]) -> None:
    """Add a prediction to the in-memory store."""
    _predictions_store.append(data)
    if len(_predictions_store) > 1000:
        _predictions_store = _predictions_store[-500:]
