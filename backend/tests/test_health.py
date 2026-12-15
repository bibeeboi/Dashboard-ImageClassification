"""Tests for health endpoint."""

from __future__ import annotations

from tests.conftest import client


class TestHealthEndpoint:
    def test_health_returns_healthy(self, client):
        resp = client.get("/api/v1/health")
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is True
        assert data["data"]["status"] == "healthy"
        assert isinstance(data["data"]["total_models"], int)

    def test_health_includes_registry_status(self, client):
        resp = client.get("/api/v1/health")
        data = resp.json()["data"]
        assert data["model_registry"] in ("ready", "empty")
