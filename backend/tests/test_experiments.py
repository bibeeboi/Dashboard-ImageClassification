"""Tests for experiment listing, detail, filtering, and comparison."""

from __future__ import annotations

from tests.conftest import client


class TestExperimentListing:
    def test_list_experiments_returns_32(self, client):
        resp = client.get("/api/v1/experiments")
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is True
        items = data["data"]["items"]
        assert len(items) == 32
        assert data["data"]["total"] == 32

    def test_experiment_has_required_fields(self, client):
        resp = client.get("/api/v1/experiments")
        items = resp.json()["data"]["items"]
        first = items[0]
        assert "experiment_id" in first
        assert "model_name" in first
        assert "accuracy" in first or "f1_score" in first

    def test_filter_by_category(self, client):
        resp = client.get("/api/v1/experiments?category=Classical")
        data = resp.json()["data"]
        items = data["items"]
        assert all(i["model_category"] == "Classical" for i in items)
        assert data["total"] == 12

    def test_filter_by_architecture_svm(self, client):
        resp = client.get("/api/v1/experiments?architecture=SVM")
        data = resp.json()["data"]
        items = data["items"]
        assert all(i["architecture"] == "SVM" for i in items)
        assert data["total"] == 12

    def test_filter_by_data_variant_original(self, client):
        resp = client.get("/api/v1/experiments?data_variant=Original")
        data = resp.json()["data"]
        assert data["total"] == 8  # 4 architectures × 1 variant each... actually 8 total with Original

    def test_search_by_experiment_id(self, client):
        resp = client.get("/api/v1/experiments?search=cnn")
        data = resp.json()["data"]
        assert data["total"] >= 4
        ids = [i["experiment_id"] for i in data["items"]]
        assert any("cnn" in eid for eid in ids)

    def test_pagination(self, client):
        resp = client.get("/api/v1/experiments?page=1&limit=5")
        data = resp.json()["data"]
        assert len(data["items"]) == 5
        assert data["has_more"] is True
        assert data["page"] == 1

    def test_pagination_page2(self, client):
        resp = client.get("/api/v1/experiments?page=2&limit=5")
        data = resp.json()["data"]
        assert len(data["items"]) == 5
        assert data["page"] == 2

    def test_combined_filters(self, client):
        resp = client.get("/api/v1/experiments?category=CNN&data_variant=Original")
        data = resp.json()["data"]
        assert data["total"] == 1
        items = data["items"]
        if items:
            assert items[0]["experiment_id"] == "cnn_original"


class TestExperimentDetail:
    def test_get_detail_cnn_original(self, client):
        resp = client.get("/api/v1/experiments/cnn_original")
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is True
        d = data["data"]
        assert d["experiment_id"] == "cnn_original"
        assert d["architecture"] == "CNN"
        assert d["test_accuracy"] is not None
        assert d["confusion_matrix"] is not None

    def test_get_detail_svm_hog_original(self, client):
        resp = client.get("/api/v1/experiments/svm_hog_original")
        assert resp.status_code == 200
        data = resp.json()
        d = data["data"]
        assert d["experiment_id"] == "svm_hog_original"
        assert d["architecture"] == "SVM"

    def test_nonexistent_experiment(self, client):
        resp = client.get("/api/v1/experiments/nonexistent_xyz")
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is False

    def test_detail_has_classification_report(self, client):
        resp = client.get("/api/v1/experiments/resnet_original")
        data = resp.json()["data"]
        # Check class-level metrics exist
        classes = data.get("classes", {})
        assert len(classes) > 0
        for cls_name, cls_metrics in classes.items():
            assert "precision" in cls_metrics
            assert "recall" in cls_metrics
            assert "f1" in cls_metrics


class TestComparison:
    def test_compare_three_models(self, client):
        resp = client.post(
            "/api/v1/experiments/compare",
            json={
                "experiment_ids": ["cnn_original", "svm_hog_original", "resnet_original"],
            },
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is True
        experiments = data["data"]
        assert len(experiments) == 3
        exp_ids = [e["experiment_id"] for e in experiments]
        assert "cnn_original" in exp_ids
        assert "resnet_original" in exp_ids

    def test_compare_too_few(self, client):
        resp = client.post(
            "/api/v1/experiments/compare",
            json={"experiment_ids": ["cnn_original"]},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is False

    def test_compare_too_many(self, client):
        ids = [f"svm_{f}_original" for f in ["hist", "hog", "lbp"]]
        ids.extend([f"svm_colorshift_{f}" for f in ["hist", "hog", "lbp"]])
        ids.extend([f"svm_contrast_{f}" for f in ["hist", "hog", "lbp"]])
        ids.append("svm_rotate_hist")
        resp = client.post(
            "/api/v1/experiments/compare",
            json={"experiment_ids": ids[:9]},  # 9 exceeds limit of 8
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is False

    def test_compare_nonexistent(self, client):
        resp = client.post(
            "/api/v1/experiments/compare",
            json={"experiment_ids": ["nonexistent_a", "nonexistent_b"]},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is False

    def test_compare_all_dl_models(self, client):
        ids = [
            "cnn_original",
            "resnet_original",
            "vgg_original",
            "resnet_lora_original",
            "vgg_lora_original",
        ]
        resp = client.post(
            "/api/v1/experiments/compare",
            json={"experiment_ids": ids},
        )
        data = resp.json()
        assert data["success"] is True
        assert len(data["data"]) == 5
