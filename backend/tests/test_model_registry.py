"""Tests for model registry and cache manager."""

from __future__ import annotations

from app.services.cache_manager import ModelCache
from app.services.model_registry import build_registry, rebuild, get_experiment_by_id


class TestModelRegistry:
    def test_builds_32_models(self):
        models = build_registry()
        assert len(models) == 32

    def test_model_structure(self):
        models = build_registry()
        required_keys = {"experiment_id", "model_name", "model_category", "architecture", "model_path"}
        for m in models:
            for key in required_keys:
                assert key in m, f"Missing key {key} in {m.get('experiment_id')}"

    def test_classical_count(self):
        models = build_registry()
        classical = [m for m in models if m["model_category"] == "Classical"]
        assert len(classical) == 12

    def test_cnn_count(self):
        models = build_registry()
        cnn = [m for m in models if m["model_category"] == "CNN"]
        assert len(cnn) == 4

    def test_transfer_learning_count(self):
        models = build_registry()
        tl = [m for m in models if m["model_category"] == "Transfer Learning"]
        assert len(tl) == 8  # ResNet (4) + VGG (4)

    def test_lora_count(self):
        models = build_registry()
        lora = [m for m in models if m["model_category"] == "LoRA"]
        assert len(lora) == 8  # ResNet-LoRA (4) + VGG-LoRA (4)

    def test_unique_experiment_ids(self):
        models = build_registry()
        ids = [m["experiment_id"] for m in models]
        assert len(ids) == len(set(ids)), "Duplicate experiment IDs found!"

    def test_all_files_exist(self):
        models = build_registry()
        from pathlib import Path
        missing = [m for m in models if not Path(m["model_path"]).exists()]
        assert len(missing) == 0, f"{len(missing)} files are missing: {[m['model_name'] for m in missing]}"

    def test_get_experiment_by_id_svm(self):
        exp = get_experiment_by_id("svm_hog_original")
        assert exp is not None
        assert exp["experiment_id"] == "svm_hog_original"
        assert exp["architecture"] == "SVM"

    def test_get_experiment_by_id_cnn(self):
        exp = get_experiment_by_id("cnn_original")
        assert exp is not None
        assert exp["architecture"] == "CNN"

    def test_get_experiment_by_id_resnet(self):
        exp = get_experiment_by_id("resnet_original")
        assert exp is not None
        assert exp["architecture"] == "ResNet"

    def test_get_experiment_by_id_lora(self):
        exp = get_experiment_by_id("vgg_lora_original")
        assert exp is not None
        assert exp["architecture"] == "VGG_lora"

    def test_get_experiment_by_id_not_found(self):
        exp = get_experiment_by_id("does_not_exist")
        assert exp is None

    def test_rebuild_clears_cache(self):
        # Build once to populate _registry
        before = build_registry()
        assert len(before) > 0

        from app.services import model_registry as reg_mod
        original_len = len(reg_mod._registry or [])

        rebuild()
        rebuilt = build_registry()
        assert len(rebuilt) == original_len


class TestCacheManager:
    def test_put_and_get(self):
        cache = ModelCache()
        cache.put("model_a", {"data": 1})
        assert cache.get("model_a") == {"data": 1}
        assert cache.get("model_b") is None

    def test_invalidate(self):
        cache = ModelCache()
        cache.put("m1", "value1")
        result = cache.invalidate("m1")
        assert result is True
        assert cache.get("m1") is None

    def test_invalidate_nonexistent(self):
        cache = ModelCache()
        result = cache.invalidate("nonexistent")
        assert result is False

    def test_clear(self):
        cache = ModelCache()
        cache.put("a", 1)
        cache.put("b", 2)
        cache.put("c", 3)
        cleared = cache.clear()
        assert cleared == 3
        assert cache.count() == 0
        assert cache.get("a") is None

    def test_keys_and_count(self):
        cache = ModelCache()
        cache.put("x", 1)
        cache.put("y", 2)
        assert set(cache.keys()) == {"x", "y"}
        assert cache.count() == 2

    def test_stats(self):
        cache = ModelCache()
        cache.put("a", 1)
        stats = cache.stats()
        assert stats["cached_models"] == 1
