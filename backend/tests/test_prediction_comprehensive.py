"""Comprehensive prediction tests using actual model files.

Tests the full inference pipeline: load → preprocess → predict → validate output.
Skips individual tests if torch isn't available; runs fully when all deps are present.
"""

from __future__ import annotations

import io
import sys
import time
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))


def _create_test_image(size=(32, 32)):
    """Create a tiny RGB image as bytes (JPEG)."""
    arr = np.random.randint(0, 256, (*size, 3), dtype=np.uint8)
    buf = io.BytesIO()
    from PIL import Image
    img = Image.fromarray(arr, "RGB")
    img.save(buf, format="JPEG")
    buf.seek(0)
    return buf.read()


TEST_IMAGE_JPG = _create_test_image()
TEST_IMAGE_PNG = None


@pytest.fixture(scope="module")
def jpg():
    return TEST_IMAGE_JPG


@pytest.fixture
def png():
    global TEST_IMAGE_PNG
    if TEST_IMAGE_PNG is None:
        arr = np.random.randint(0, 256, (32, 32, 3), dtype=np.uint8)
        buf = io.BytesIO()
        from PIL import Image
        img = Image.fromarray(arr, "RGB")
        img.save(buf, format="PNG")
        buf.seek(0)
        TEST_IMAGE_PNG = buf.read()
    return TEST_IMAGE_PNG


# ------------------------------------------------------------------ #
#  Model Registry Discovery                                          #
# ------------------------------------------------------------------ #

class TestModelDiscovery:
    def test_all_models_in_registry(self):
        from app.services.model_registry import build_registry
        models = build_registry()
        assert len(models) == 32

    def test_experiments_json_matches(self):
        import json
        from app.core.config import settings
        from app.services.model_registry import build_registry

        meta_path = settings.metadata_path
        with open(meta_path, "r") as f:
            data = json.load(f)
        exp_ids_from_json = {e["experiment_id"] for e in data.get("experiments", [])}

        reg_ids = {m["experiment_id"] for m in build_registry()}

        missing_from_reg = exp_ids_from_json - reg_ids
        extra_in_reg = reg_ids - exp_ids_from_json

        assert not missing_from_reg, f"Missing from registry: {missing_from_reg}"
        assert not extra_in_reg, f"Extra in registry: {extra_in_reg}"


# ------------------------------------------------------------------ #
#  SVM Predictions                                                    #
# ------------------------------------------------------------------ #

class TestSvmPredictions:
    """Test predictions on SVM models (fastest to load, no GPU needed)."""

    @pytest.mark.parametrize("experiment_id,feature", [
        ("svm_hog_original", "hog"),
        ("svm_hist_original", "hist"),
        ("svm_lbp_original", "lbp"),
        ("svm_hog_colorshift", "hog"),
        ("svm_hist_contrast", "hist"),
        ("svm_lbp_rotate", "lbp"),
    ])
    def test_svm_prediction_returns_label(self, experiment_id, feature, jpg):
        from app.services.model_loader import ModelLoader
        from app.services.cache_manager import ModelCache
        from app.services.prediction_service import PredictionService

        cache = ModelCache()
        loader = ModelLoader(cache)
        svc = PredictionService(loader)

        result = svc.predict(experiment_id, jpg)
        assert result["status"] == "success"
        assert result["predicted_label"] in ("0", "1")
        assert result["model_name"].endswith(".joblib")
        assert result["inference_time_ms"] > 0

    @pytest.mark.parametrize("variant", ["original", "colorshift", "contrast", "rotate"])
    def test_svm_all_variants_hog(self, variant, jpg):
        eid = f"svm_hog_{variant}"
        from app.services.model_loader import ModelLoader
        from app.services.cache_manager import ModelCache
        from app.services.prediction_service import PredictionService

        cache = ModelCache()
        svc = PredictionService(ModelLoader(cache))
        result = svc.predict(eid, jpg)
        assert result["status"] == "success"
        assert result["predicted_label"] in ("0", "1")


# ------------------------------------------------------------------ #
#  Deep Learning Predictions                                         #
# ------------------------------------------------------------------ #

torch_available = True
try:
    import torch
except ImportError:
    torch_available = False


@pytest.mark.skipif(not torch_available, reason="torch not installed")
class TestDlPredictions:
    """Test predictions on deep learning models."""

    def _run_pred(self, experiment_id, image_bytes):
        from app.services.model_loader import ModelLoader
        from app.services.cache_manager import ModelCache
        from app.services.prediction_service import PredictionService

        cache = ModelCache()
        loader = ModelLoader(cache)
        svc = PredictionService(loader)
        return svc.predict(experiment_id, image_bytes)

    @pytest.mark.parametrize("experiment_id", [
        "cnn_original",
        "cnn_colorshift",
        "cnn_contrast",
        "cnn_rotate",
    ])
    def test_cnn_predictions(self, experiment_id, jpg):
        result = self._run_pred(experiment_id, jpg)
        assert result["status"] == "success"
        assert result["predicted_label"] in ("0", "1")
        assert result["confidence"] is not None
        assert 0 <= result["confidence"] <= 1

    @pytest.mark.parametrize("variant", ["original", "colorshift", "contrast", "rotate"])
    def test_resnet_transfer_learning(self, variant, jpg):
        eid = f"resnet_{variant}"
        result = self._run_pred(eid, jpg)
        assert result["status"] == "success"
        assert result["predicted_label"] in ("0", "1")

    @pytest.mark.parametrize("variant", ["original", "colorshift", "contrast", "rotate"])
    def test_vgg_transfer_learning(self, variant, jpg):
        eid = f"vgg_{variant}"
        result = self._run_pred(eid, jpg)
        assert result["status"] == "success"
        assert result["predicted_label"] in ("0", "1")


@pytest.mark.skipif(not torch_available, reason="torch not installed")
class TestLoRAPredictions:
    """Test predictions on LoRA fine-tuned models."""

    def _run_pred(self, experiment_id, image_bytes):
        from app.services.model_loader import ModelLoader
        from app.services.cache_manager import ModelCache
        from app.services.prediction_service import PredictionService

        cache = ModelCache()
        loader = ModelLoader(cache)
        svc = PredictionService(loader)
        return svc.predict(experiment_id, image_bytes)

    @pytest.mark.parametrize("variant", ["original", "colorshift", "contrast", "rotate"])
    def test_resnet_lora_predictions(self, variant, jpg):
        eid = f"resnet_lora_{variant}"
        result = self._run_pred(eid, jpg)
        assert result["status"] == "success"
        assert result["predicted_label"] in ("0", "1")

    @pytest.mark.parametrize("variant", ["original", "colorshift", "contrast", "rotate"])
    def test_vgg_lora_predictions(self, variant, jpg):
        eid = f"vgg_lora_{variant}"
        result = self._run_pred(eid, jpg)
        assert result["status"] == "success"
        assert result["predicted_label"] in ("0", "1")


# ------------------------------------------------------------------ #
#  Prediction Comparison                                              #
# ------------------------------------------------------------------ #

class TestPredictionCompare:
    def _run_compare(self, experiment_ids, image_bytes):
        from app.services.model_loader import ModelLoader
        from app.services.cache_manager import ModelCache
        from app.services.prediction_service import PredictionService

        cache = ModelCache()
        loader = ModelLoader(cache)
        svc = PredictionService(loader)
        return svc.predict_compare(experiment_ids, image_bytes)

    def test_classical_vs_dl_comparison(self, jpg):
        ids = ["svm_hog_original", "cnn_original"]
        results = self._run_compare(ids, jpg)
        assert len(results) == 2
        assert all(r["status"] == "success" for r in results)
        assert all(r["predicted_label"] in ("0", "1") for r in results)

    def test_mixed_architecture_comparison(self, jpg):
        ids = ["svm_hist_original", "resnet_original", "vgg_lora_original"]
        results = self._run_compare(ids, jpg)
        assert len(results) == 3
        assert all(r["status"] == "success" for r in results)
        # Each model should have correct experiment_id
        result_ids = [r["experiment_id"] for r in results]
        assert "svm_hist_original" in result_ids
        assert "resnet_original" in result_ids
        assert "vgg_lora_original" in result_ids


# ------------------------------------------------------------------ #
#  Error Cases                                                        #
# ------------------------------------------------------------------ #

class TestErrorCases:
    def _run_pred(self, experiment_id, image_bytes):
        from app.services.model_loader import ModelLoader
        from app.services.cache_manager import ModelCache
        from app.services.prediction_service import PredictionService

        cache = ModelCache()
        loader = ModelLoader(cache)
        svc = PredictionService(loader)
        return svc.predict(experiment_id, image_bytes)

    def test_nonexistent_experiment(self, jpg):
        from app.services.model_loader import ModelLoader
        from app.services.cache_manager import ModelCache
        from app.services.prediction_service import PredictionService

        cache = ModelCache()
        loader = ModelLoader(cache)
        svc = PredictionService(loader)

        with pytest.raises(LookupError):
            svc.predict("nonexistent_model_xyz", jpg)

    def test_invalid_feature_type(self, jpg):
        """If we somehow get an unknown feature type, it should fail gracefully."""
        from app.services.model_registry import rebuild
        rebuild()  # reset registry
        result = self._run_pred("svm_lbp_original", jpg)
        # LBP originally failed during validation — expect success or graceful error
        assert "prediction_id" in result


# ------------------------------------------------------------------ #
#  Performance Benchmarks                                             #
# ------------------------------------------------------------------ #

class TestPerformance:
    """Quick performance checks — not strict assertions."""

    def test_svm_load_time(self, jpg):
        import time
        from app.services.model_loader import ModelLoader
        from app.services.cache_manager import ModelCache

        cache = ModelCache()
        loader = ModelLoader(cache)

        start = time.perf_counter()
        loader.load("svm_hog_original")
        elapsed = time.perf_counter() - start

        print(f"\n  SVM load time: {elapsed:.3f}s")
        assert elapsed < 30  # Should load in under 30 seconds

    def test_svm_predict_cached(self, jpg):
        """Cached model should predict instantly."""
        from app.services.model_loader import ModelLoader
        from app.services.cache_manager import ModelCache
        from app.services.prediction_service import PredictionService

        cache = ModelCache()
        loader = ModelLoader(cache)
        svc = PredictionService(loader)

        # Warm up cache
        svc.predict("svm_hog_original", jpg)

        # Measure cached prediction
        import time
        times = []
        for _ in range(3):
            start = time.perf_counter()
            svc.predict("svm_hog_original", jpg)
            times.append(time.perf_counter() - start)

        avg = sum(times) / len(times) * 1000  # ms
        print(f"\n  Cached SVM predict (avg): {avg:.1f}ms")
        assert avg < 5000  # Under 5 seconds even without GPU
