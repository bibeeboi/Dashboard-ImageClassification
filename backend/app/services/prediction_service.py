"""Prediction service — orchestrates model inference for single and batch predictions."""

from __future__ import annotations

import logging
import time
import uuid
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import torch
from PIL import Image

from app.core.config import settings
from app.services.model_loader import ModelLoader
from app.services.model_registry import get_experiment_by_id

logger = logging.getLogger(__name__)


class PredictionService:
    """Handles inference via loaded models with timing."""

    def __init__(self, model_loader: ModelLoader):
        self.loader = model_loader

    # ------------------------------------------------------------------ #
    #  Single prediction                                                  #
    # ------------------------------------------------------------------ #

    def predict(self, experiment_id: str, image_bytes: bytes) -> Dict[str, Any]:
        """Run inference on a single model. Returns dict (not Pydantic object).

        Raises LookupError if model not found.
        Raises RuntimeError on inference failure.
        """
        exp_info = get_experiment_by_id(experiment_id)
        if exp_info is None:
            raise LookupError(f"Experiment '{experiment_id}' not found.")

        class_names = exp_info.get("class_names", ["0", "1"])

        start = time.perf_counter()
        try:
            category = exp_info["model_category"]
            architecture = exp_info["architecture"]
            variant_key = exp_info.get("variant_key", "original")

            if category == "Classical":
                predicted_label, confidence = self._predict_classical(
                    experiment_id, image_bytes, exp_info,
                )
            elif architecture in ("CNN", "ResNet", "VGG", "ResNet_lora", "VGG_lora"):
                predicted_label, confidence = self._predict_dl(
                    experiment_id, image_bytes, exp_info,
                )
            else:
                raise RuntimeError(f"Unknown model type: {category} / {architecture}")

            elapsed_ms = (time.perf_counter() - start) * 1000.0

            return {
                "prediction_id": str(uuid.uuid4()),
                "experiment_id": experiment_id,
                "model_name": exp_info["model_name"],
                "predicted_label": predicted_label,
                "confidence": round(confidence, 6) if confidence is not None else None,
                "inference_time_ms": round(elapsed_ms, 2),
                "status": "success",
            }

        except Exception as exc:
            elapsed_ms = (time.perf_counter() - start) * 1000.0
            logger.error("Prediction failed for %s: %s", experiment_id, exc, exc_info=True)
            return {
                "prediction_id": str(uuid.uuid4()),
                "experiment_id": experiment_id,
                "model_name": exp_info.get("model_name", ""),
                "predicted_label": None,
                "confidence": None,
                "inference_time_ms": round(elapsed_ms, 2),
                "status": "error",
                "error_message": str(exc),
            }

    # ------------------------------------------------------------------ #
    #  Compare (multiple models)                                         #
    # ------------------------------------------------------------------ #

    def predict_compare(self, experiment_ids: List[str], image_bytes: bytes) -> List[Dict]:
        """Run inference on multiple models. One failure doesn't affect others."""
        results = []
        for eid in experiment_ids:
            try:
                result = self.predict(eid, image_bytes)
            except Exception as exc:  # noqa: BLE001 - isolate per-model failures
                logger.error("Compare prediction failed for %s: %s", eid, exc)
                result = {
                    "prediction_id": str(uuid.uuid4()),
                    "experiment_id": eid,
                    "model_name": "",
                    "predicted_label": None,
                    "confidence": None,
                    "inference_time_ms": 0.0,
                    "status": "error",
                    "error_message": str(exc),
                }
            results.append(result)
        return results

    # ------------------------------------------------------------------ #
    #  Classical ML prediction (SVM)                                     #
    # ------------------------------------------------------------------ #

    def _predict_classical(
        self, experiment_id: str, image_bytes: bytes, exp_info: Dict,
    ) -> Tuple[str, Optional[float]]:
        """Predict using SVM classifier + feature extraction."""
        from app.preprocessing.classical_features import FEATURE_EXTRACTORS, read_image_rgb

        feature_type = exp_info.get("feature_type", "hog")
        extractor = FEATURE_EXTRACTORS.get(feature_type)
        if extractor is None:
            raise RuntimeError(
                f"Unknown feature type '{feature_type}' for {experiment_id}. "
                f"Expected one of: {list(FEATURE_EXTRACTORS.keys())}"
            )

        # Load model.
        model = self.loader.load(experiment_id)

        # Get class names from experiment info.
        class_names = exp_info.get("class_names", ["0", "1"])

        # Extract features from raw bytes.
        try:
            feature_vec = extractor(image_bytes)
        except Exception as exc:
            raise RuntimeError(f"Feature extraction failed ({feature_type}): {exc}") from exc

        # Predict.
        pred_idx = int(model.predict(feature_vec.reshape(1, -1))[0])
        label = str(class_names[pred_idx] if isinstance(class_names, list) else class_names.get(str(pred_idx), str(pred_idx)))

        # Try to get probability/confidence.
        confidence = None
        if hasattr(model, "decision_function"):
            try:
                scores = model.decision_function(feature_vec.reshape(1, -1))
                if scores is not None and len(scores.shape) > 1 and scores.shape[1] >= 2:
                    # Use max absolute decision score as pseudo-confidence.
                    decision_vals = np.abs(scores[0])
                    total = decision_vals.sum()
                    if total > 0:
                        confidence = float(np.max(decision_vals) / total)
            except Exception:
                pass  # Leave confidence as None.
        elif hasattr(model, "predict_proba"):
            try:
                probs = model.predict_proba(feature_vec.reshape(1, -1))[0]
                confidence = float(np.max(probs))
            except Exception:
                pass

        return label, confidence

    # ------------------------------------------------------------------ #
    #  Deep Learning prediction                                          #
    # ------------------------------------------------------------------ #

    def _predict_dl(
        self, experiment_id: str, image_bytes: bytes, exp_info: Dict,
    ) -> Tuple[str, float]:
        """Predict using deep learning model (PyTorch)."""
        import io
        from app.preprocessing.dl_transforms import get_dl_transform

        normalization = exp_info.get("normalization", "0.5")
        transform = get_dl_transform(normalization)

        # Load model.
        model = self.loader.load(experiment_id)
        model.eval()

        # Preprocess image bytes.
        pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        tensor = transform(pil_img).unsqueeze(0)  # Add batch dimension.
        
        # Pindahkan tensor ke device yang sama dengan model (CUDA atau CPU)
        device = next(model.parameters()).device
        tensor = tensor.to(device)

        # Inference.
        with torch.no_grad():
            output = model(tensor)

        # Softmax → probabilities.
        probs = torch.softmax(output, dim=1)
        conf_score, pred_idx = torch.max(probs, dim=1)

        class_names = exp_info.get("class_names", ["0", "1"])
        label = str(class_names[int(pred_idx)])
        confidence = float(conf_score.item())

        return label, confidence
