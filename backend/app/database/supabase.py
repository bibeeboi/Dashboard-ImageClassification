"""Supabase client initialization.

Returns None if credentials are not configured — all DB-dependent features
gracefully degrade to fallback implementations.
"""

from __future__ import annotations

from typing import Optional

from app.core.config import settings

_supabase_client = None


def get_supabase():
    """Get Supabase client singleton."""
    global _supabase_client
    if _supabase_client is not None:
        return _supabase_client

    url = settings.SUPABASE_URL
    key = settings.SUPABASE_SERVICE_ROLE_KEY

    if not url or not key:
        return None

    try:
        from supabase import create_client
        _supabase_client = create_client(url, key)
        return _supabase_client
    except ImportError:
        print("Warning: supabase package not installed. Database features unavailable.")
        return None
    except Exception as exc:
        print(f"Warning: Failed to connect to Supabase: {exc}")
        return None


def sync_experiments_to_db(experiments):
    """Upsert experiments into the database (if connected)."""
    client = get_supabase()
    if client is None:
        return {"status": "skipped", "reason": "Supabase not configured"}

    table = "experiments"
    upserted = 0
    for exp in experiments:
        data = {
            "experiment_id": exp["experiment_id"],
            "model_name": exp.get("model_name"),
            "category": exp.get("model_category"),
            "architecture": exp.get("architecture"),
            "data_variant": exp.get("data_variant"),
            "model_path": exp.get("model_path"),
            "model_format": exp.get("file_format"),
            "input_size": exp.get("input_size"),
            "class_names": exp.get("class_names", ["0", "1"]),
            "metrics": exp.get("metrics"),
            "preprocessing_config": {
                "feature_type": exp.get("feature_type"),
                "normalization": exp.get("normalization"),
                "input_size": exp.get("input_size"),
            },
            "is_available": True,
        }
        try:
            client.table(table).upsert(data, on_conflict="experiment_id").execute()
            upserted += 1
        except Exception as e:
            print(f"Failed to upsert experiment {exp['experiment_id']}: {e}")

    return {"status": "completed", "upserted": upserted}
