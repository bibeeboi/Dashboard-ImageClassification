"""Prediction repository — database operations."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from app.database.supabase import get_supabase


def save_prediction(data: Dict[str, Any]):
    """Save a prediction record to the database."""
    client = get_supabase()
    if client is None:
        return None

    record = {
        "id": data.get("prediction_id") or str(uuid.uuid4()),
        "experiment_id": data["experiment_id"],
        "predicted_label": data.get("predicted_label"),
        "confidence": data.get("confidence"),
        "inference_time_ms": data.get("inference_time_ms"),
        "status": data.get("status", "success"),
        "error_message": data.get("error_message"),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }

    try:
        resp = client.table("predictions").insert(record).execute()
        return resp.data[0] if resp.data else None
    except Exception as e:
        print(f"Failed to save prediction: {e}")
        return None


def get_predictions(filters: Dict[str, Any] = None, limit: int = 50, offset: int = 0):
    """List predictions with optional filters."""
    client = get_supabase()
    if client is None:
        return []

    query = client.table("predictions").select("*")

    if filters:
        if filters.get("experiment_id"):
            query = query.eq("experiment_id", filters["experiment_id"])

    query = query.order("created_at", desc=True).limit(limit).offset(offset)
    resp = query.execute()
    return resp.data or []


def get_prediction_by_id(prediction_id: str):
    """Get a single prediction by ID."""
    client = get_supabase()
    if client is None:
        return None

    resp = client.table("predictions").select("*").eq("id", prediction_id).single().execute()
    return resp.data if resp.data else None


def delete_prediction(prediction_id: str):
    """Delete a prediction record."""
    client = get_supabase()
    if client is None:
        return False

    resp = client.table("predictions").delete().eq("id", prediction_id).execute()
    return resp.status_code == 200
