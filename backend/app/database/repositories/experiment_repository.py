"""Experiment repository — database operations."""

from __future__ import annotations

from app.database.supabase import get_supabase


def get_experiment_from_db(experiment_id: str):
    """Fetch one experiment from DB (fallback if metadata file is unavailable)."""
    client = get_supabase()
    if client is None:
        return None

    resp = client.table("experiments").select("*").eq("experiment_id", experiment_id).single().execute()
    if resp.data:
        return resp.data
    return None


def list_experiments_from_db(limit: int = 32, offset: int = 0):
    """List experiments from DB with pagination."""
    client = get_supabase()
    if client is None:
        return []

    resp = client.table("experiments").select("*").limit(limit).offset(offset).execute()
    return resp.data or []
