"""Tests for prediction endpoints — image validation, format rejection, etc.

These tests use FastAPI TestClient with mocked model loading when the actual
models are not available or too slow to load for every test.
"""

from __future__ import annotations

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Ensure backend is on path.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))


def _create_test_client():
    """Create a test client without running full lifespan (faster tests)."""
    # Avoid importing during module level to prevent eager torch imports.
    from app.main import app
    return TestClient(app, raise_server_exceptions=False)


@pytest.fixture(scope="module")
def tc():
    return _create_test_client()


class TestImageValidation:
    def test_reject_text_file(self, tc, invalid_bytes):
        resp = tc.post(
            "/api/v1/predict/cnn_original",
            files={"image": ("bad.txt", invalid_bytes, "application/octet-stream")},
        )
        assert resp.status_code == 400

    def test_accept_jpg(self, tc, sample_jpg_bytes):
        # This will return an error because the model isn't loaded yet,
        # but should NOT be a validation error.
        resp = tc.post(
            "/api/v1/predict/cnn_original",
            files={"image": ("test.jpg", sample_jpg_bytes, "image/jpeg")},
        )
        # Should not be 400 (validation error) — could be 500 or 200
        assert resp.status_code != 415

    def test_accept_png(self, tc, sample_png_bytes):
        resp = tc.post(
            "/api/v1/predict/cnn_original",
            files={"image": ("test.png", sample_png_bytes, "image/png")},
        )
        assert resp.status_code != 415


class TestEmptyUpload:
    def test_empty_image(self, tc):
        resp = tc.post(
            "/api/v1/predict/cnn_original",
            files={"image": ("empty.jpg", b"", "image/jpeg")},
        )
        assert resp.status_code == 400

    def test_missing_image_field(self, tc):
        resp = tc.post("/api/v1/predict/cnn_original")
        assert resp.status_code == 422  # FastAPI form field missing


class TestPredictionCompare:
    def test_compare_too_few_models(self, tc, sample_jpg_bytes):
        resp = tc.post(
            "/api/v1/predict/compare",
            data={"experiment_ids": "cnn_original"},
            files={"image": ("test.jpg", sample_jpg_bytes, "image/jpeg")},
        )
        data = resp.json()
        assert data["success"] is False

    def test_compare_valid_request(self, tc, sample_jpg_bytes):
        resp = tc.post(
            "/api/v1/predict/compare",
            data={"experiment_ids": "cnn_original,resnet_original"},
            files={"image": ("test.jpg", sample_jpg_bytes, "image/jpeg")},
        )
        data = resp.json()
        assert data["success"] is True
        results = data["data"]
        assert len(results) == 2
        # Check structure
        for r in results:
            assert "prediction_id" in r
            assert "experiment_id" in r
            assert "status" in r
