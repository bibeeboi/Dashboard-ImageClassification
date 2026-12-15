"""Shared dependency injection for API routes.

This module provides lazy-initialized service instances that are set during
the application lifespan startup (see app/main.py).
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Optional

if TYPE_CHECKING:
    from app.services.prediction_service import PredictionService


# These are set by the app lifespan handler in main.py.
_model_cache: "Any | None" = None
_prediction_service: "PredictionService | None" = None


def get_model_cache():
    """Return the shared model cache singleton."""
    global _model_cache
    if _model_cache is None:
        from app.services.cache_manager import ModelCache
        _model_cache = ModelCache()
    return _model_cache
