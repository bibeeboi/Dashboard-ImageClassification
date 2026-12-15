"""Shared fixtures for all tests."""

from __future__ import annotations

import io
import sys
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient

# Ensure backend/app is on the path.
BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))


@pytest.fixture(scope="session")
def client():
    """FastAPI test client."""
    from app.main import app
    return TestClient(app)


@pytest.fixture
def sample_jpg_bytes() -> bytes:
    """Create a tiny valid JPEG image in memory."""
    arr = np.random.randint(0, 256, (32, 32, 3), dtype=np.uint8)
    buf = io.BytesIO()
    from PIL import Image
    img = Image.fromarray(arr, "RGB")
    img.save(buf, format="JPEG")
    buf.seek(0)
    return buf.read()


@pytest.fixture
def sample_png_bytes() -> bytes:
    """Create a tiny valid PNG image in memory."""
    arr = np.random.randint(0, 256, (32, 32, 3), dtype=np.uint8)
    buf = io.BytesIO()
    from PIL import Image
    img = Image.fromarray(arr, "RGB")
    img.save(buf, format="PNG")
    buf.seek(0)
    return buf.read()


@pytest.fixture
def invalid_bytes() -> bytes:
    """Random bytes that are not a valid image."""
    return b"not an image at all"


@pytest.fixture(autouse=True)
def reset_model_registry():
    """Clear registry cache before each test."""
    from app.services import model_registry
    model_registry._registry = None
    yield
    model_registry._registry = None
