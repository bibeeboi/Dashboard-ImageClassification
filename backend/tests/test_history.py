"""Tests for prediction history endpoint."""

from __future__ import annotations

from tests.conftest import client


class TestHistoryEndpoint:
    def test_empty_history(self, client):
        resp = client.get("/api/v1/predictions/")
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is True
        assert len(data["data"]["items"]) == 0

    def test_history_pagination(self, client):
        resp = client.get("/api/v1/predictions/?page=1&limit=10")
        data = resp.json()["data"]
        assert data["page"] == 1
        assert data["limit"] == 10
