"""FastAPI application entry point.

Usage:
    uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

From the backend directory.
"""

from __future__ import annotations

import logging
import sys
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import experiments as exp_router
from app.api.routes import health as health_router
from app.api.routes import history as history_router
from app.api.routes import predictions as pred_router
from app.core.config import settings

logging.basicConfig(
    level=logging.INFO if settings.APP_ENV == "development" else logging.WARNING,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("ml-dashboard.backend")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifecycle: startup and shutdown tasks."""
    # --- Startup ------------------------------------------------------- #
    logger.info("ML Dashboard Backend starting...")
    logger.info("Environment: %s", settings.APP_ENV)
    logger.info("Model dir: %s", settings.models_path)
    logger.info("Metadata: %s", settings.metadata_path)

    # Validate metadata file exists.
    meta = settings.metadata_path
    if not meta.exists():
        logger.warning("Metadata file not found at %s — experiment endpoints will return empty.", meta)

    # Import and trigger registry build (counts models).
    from app.services.model_registry import build_registry
    models = build_registry()
    logger.info("Registry built: %d models discovered", len(models))

    # Initialize shared services.
    from app.services.cache_manager import ModelCache
    from app.services.model_loader import ModelLoader
    from app.services.prediction_service import PredictionService
    from app.api import dependencies

    cache = ModelCache()
    loader = ModelLoader(cache)
    svc = PredictionService(loader)

    # Inject into module-level variables used by route handlers.
    dependencies._model_cache = cache
    dependencies._prediction_service = svc

    # Store on app.state for access in other parts of the app.
    app.state.model_cache = cache
    app.state.model_loader = loader
    app.state.prediction_service = svc

    logger.info("Backend ready.")

    yield

    # --- Shutdown ------------------------------------------------------ #
    logger.info("Shutting down... clearing model cache.")
    cleared = cache.clear()
    logger.info("Cleared %d cached models.", cleared)


# ------------------------------------------------------------------ #
#  App creation                                                       #
# ------------------------------------------------------------------ #

app = FastAPI(
    title="ML Experiment Dashboard",
    description=(
        "Backend API for the Machine Learning Experiment Dashboard. "
        "Provides experiment metadata, model inference, prediction history, "
        "and comparison features."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# CORS — allow frontend during development.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL, "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Mount all routers under /api/v1
prefix = settings.API_PREFIX.rstrip("/")
app.include_router(health_router.router, prefix=prefix)
app.include_router(exp_router.router, prefix=f"{prefix}/experiments", tags=["Experiments"])
app.include_router(history_router.router, prefix=f"{prefix}/predictions", tags=["History"])
app.include_router(pred_router.router, prefix=prefix, tags=["Predictions"])


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=(settings.APP_ENV == "development"),
    )
