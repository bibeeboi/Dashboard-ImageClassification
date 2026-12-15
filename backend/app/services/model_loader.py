"""Model loader with lazy loading and caching.

Loads models on first demand and caches them in memory.  Supports:
- Classical ML (.joblib, SVM classifiers)
- CNN, ResNet, VGG, LoRA PyTorch models (.pt checkpoints)
"""

from __future__ import annotations

import logging
import time
from pathlib import Path
from typing import Any, Dict, Optional

import numpy as np
import torch

from app.core.config import settings
from app.services.cache_manager import ModelCache
from app.services.model_registry import build_registry, get_experiment_by_id

logger = logging.getLogger(__name__)


class ModelLoader:
    """Manages lazy-loading of all 32 models."""

    def __init__(self, cache: ModelCache | None = None):
        self.cache = cache or ModelCache()
        self.registry = build_registry()
        self._device: Optional[torch.device] = None

    @property
    def device(self) -> torch.device:
        if self._device is None:
            use_cuda = (settings.DEVICE == "cuda") or (
                settings.DEVICE == "auto" and torch.cuda.is_available()
            )
            self._device = torch.device("cuda" if use_cuda else "cpu")
            logger.info("Using device: %s", self._device)
        return self._device

    # ------------------------------------------------------------------ #
    #  Load                                                               #
    # ------------------------------------------------------------------ #

    def load(self, experiment_id: str) -> Any:
        """Load a model by experiment_id using cache."""
        cached = self.cache.get(experiment_id)
        if cached is not None:
            logger.debug("Cache hit for %s", experiment_id)
            return cached

        exp_info = get_experiment_by_id(experiment_id)
        if exp_info is None:
            raise LookupError(f"Experiment '{experiment_id}' not found in registry.")

        model_path = Path(exp_info["model_path"])
        if not model_path.exists():
            raise FileNotFoundError(
                f"Model file not found: {model_path} "
                f"(experiment: {experiment_id})"
            )

        category = exp_info["model_category"]
        architecture = exp_info["architecture"]
        format_type = exp_info.get("file_format", "")

        start = time.perf_counter()

        try:
            if format_type == "JOBLIB" or category == "Classical":
                model = self._load_classical(model_path, exp_info)
            elif architecture == "CNN":
                model = self._load_dl(model_path, "CNN", None, exp_info)
            elif architecture == "ResNet_lora":
                lora_cfg = self._extract_lora_config(exp_info)
                model = self._load_dl(model_path, "ResNet_lora", lora_cfg, exp_info)
            elif architecture == "VGG_lora":
                lora_cfg = self._extract_lora_config(exp_info)
                model = self._load_dl(model_path, "VGG_lora", lora_cfg, exp_info)
            elif architecture == "ResNet":
                model = self._load_dl(model_path, "ResNet", None, exp_info)
            elif architecture == "VGG":
                model = self._load_dl(model_path, "VGG", None, exp_info)
            else:
                raise ValueError(f"Unknown architecture: {architecture}")

            elapsed = time.perf_counter() - start
            self.cache.put(experiment_id, model)
            logger.info(
                "Loaded model '%s' (%s) in %.2fs on %s",
                experiment_id, model_path.suffix, elapsed, self.device,
            )
            return model

        except Exception as exc:
            elapsed = time.perf_counter() - start
            logger.error(
                "Failed to load model '%s' after %.2fs: %s",
                experiment_id, elapsed, exc, exc_info=True,
            )
            raise

    # ------------------------------------------------------------------ #
    #  Internal loaders                                                   #
    # ------------------------------------------------------------------ #

    def _load_classical(self, path: Path, exp_info: Dict) -> Any:
        """Load SVM classifier from .joblib."""
        import joblib
        try:
            model = joblib.load(str(path))
        except Exception as exc:
            raise RuntimeError(f"Cannot load .joblib: {exc}") from exc

        # Ensure sklearn compatibility.
        if not hasattr(model, "predict"):
            raise RuntimeError("Loaded object has no predict() method.")
        return model

    def _load_dl(self, path: Path, arch_name: str,
                 lora_config: Optional[Dict], exp_info: Dict) -> Any:
        """Build architecture + load state_dict for PyTorch models."""
        from app.architectures.model_architectures import build_model, load_checkpoint

        try:
            model = build_model(arch_name, lora_config=lora_config)
        except Exception as exc:
            raise RuntimeError(f"Cannot build architecture {arch_name}: {exc}") from exc

        try:
            checkpoint = torch.load(
                str(path),
                map_location=self.device,
                weights_only=False,
            )
        except Exception as exc:
            raise RuntimeError(f"Cannot load checkpoint: {exc}") from exc

        # Determine which key holds the state_dict.
        # Some checkpoints save `state_dict`, some have raw dict, etc.
        state_dict = None
        if isinstance(checkpoint, dict):
            state_dict = checkpoint.get("state_dict") or checkpoint.get("model_state_dict")
            if state_dict is None:
                # Check if top-level keys are themselves layer names.
                first_key = next(iter(checkpoint.keys()), None)
                if first_key and ("weight" in first_key.lower() or "layers" in first_key.lower()):
                    state_dict = checkpoint
                else:
                    # Last resort: use whole dict as state_dict.
                    state_dict = checkpoint

        if state_dict is None:
            raise RuntimeError(
                f"Checkpoint from '{path.name}' has unexpected structure. "
                f"Keys: {list(checkpoint.keys())[:5]}"
            )

        return load_checkpoint(model, state_dict, self.device)

    def _extract_lora_config(self, exp_info: Dict) -> Optional[Dict]:
        """Extract LoRA config from experiment metadata."""
        # Try the experiment info dict first.
        lora = exp_info.get("lora_config")
        if lora and isinstance(lora, dict):
            return {
                "r": lora.get("r", 8),
                "alpha": lora.get("alpha", 16),
                "lora_dropout": lora.get("lora_dropout", 0.1),
                "dropout": lora.get("dropout", 0.4),
            }
        # Try experiments.json metadata.
        metrics = exp_info.get("metrics", {})
        report = metrics.get("report_reference")
        if report and isinstance(report, dict):
            rc = report.get("lora_config")
            if rc and isinstance(rc, dict):
                return {
                    "r": rc.get("r", 8),
                    "alpha": rc.get("alpha", 16),
                    "lora_dropout": rc.get("lora_dropout", 0.1),
                    "dropout": rc.get("dropout", 0.4),
                }
        return None

    # ------------------------------------------------------------------ #
    #  Utility                                                            #
    # ------------------------------------------------------------------ #

    def reload_registry(self):
        """Re-scan filesystem for new/removed models."""
        self.registry = build_registry()
        logger.info("Registry reloaded: %d models", len(self.registry))
