"""Model registry builder — mirrors model export validation's build_registry.

Scans the configured MODEL_DIR at runtime so that adding/removing model files
is always reflected immediately.  The registry itself is immutable per request;
it is only rebuilt when the app starts or when the caller explicitly reloads.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, List


# Variant label mapping (internal key → display label).
VARIANT_LABELS = {
    "original": "Original",
    "colorshift": "Color shift",
    "contrast": "Contrast",
    "rotate": "Rotate",
}

FEATURE_LABELS = {"hist": "Histogram", "hog": "HOG", "lbp": "LBP"}


def _build_classical(export_root: Path) -> List[Dict]:
    """12 SVM models from classic/ subfolder."""
    names = [
        "svm_hist", "svm_hog", "svm_lbp",
        "svm_colorshift_hist", "svm_colorshift_hog", "svm_colorshift_lbp",
        "svm_contrast_hist", "svm_contrast_hog", "svm_contrast_lbp",
        "svm_rotate_hist", "svm_rotate_hog", "svm_rotate_lbp",
    ]
    entries = []
    for name in names:
        parts = name.split("_")
        variant_key = parts[1] if len(parts) == 3 else "original"
        feature = parts[-1]
        rel_path = f"classic/{name}.joblib"
        entries.append({
            "experiment_id": f"svm_{feature}_{variant_key}",
            "model_name": f"{name}.joblib",
            "model_category": "Classical",
            "architecture": "SVM",
            "data_variant": VARIANT_LABELS[variant_key],
            "variant_key": variant_key,
            "feature_type": feature,
            "feature_label": FEATURE_LABELS[feature],
            "model_path": str((export_root / rel_path).resolve()),
            "file_format": "JOBLIB",
            "normalization": None,
            "input_size": None,
        })
    return entries


def _build_dl(
    export_root: Path,
    category: str,
    folder: str,
    arch: str,
    prefix: str,
    normalization: str,
) -> List[Dict]:
    """4 deep-learning models for one architecture/folder."""
    entries = []
    for variant in ["original", "colorshift", "contrast", "rotate"]:
        file_name = f"{prefix}{variant}.pt"
        rel_path = f"{folder}/{file_name}"
        exp_id = f"{arch.lower()}_{variant}"
        # Map arch names for DL entry IDs to match experiments.json exactly.
        if arch == "ResNet_lora":
            exp_id = "resnet_lora_" + variant
        elif arch == "VGG_lora":
            exp_id = "vgg_lora_" + variant
        elif arch == "CNN":
            exp_id = "cnn_" + variant
        elif arch in ("ResNet", "VGG"):
            exp_id = f"{arch.lower()}_{variant}"
        entries.append({
            "experiment_id": exp_id,
            "model_name": file_name,
            "model_category": category,
            "architecture": arch,
            "data_variant": VARIANT_LABELS[variant],
            "variant_key": variant,
            "feature_type": None,
            "feature_label": None,
            "model_path": str((export_root / rel_path).resolve()),
            "file_format": "PT",
            "normalization": normalization,
            "input_size": 128,
        })
    return entries


def build_registry(export_root=None):
    """Build the complete model registry (32 entries).

    This function scans the filesystem to discover all available models.
    Results are cached in the module-level variable `_registry` so repeated
    calls during request handling don't rescan the disk.

    Args:
        export_root: Path to the model export directory. Defaults to
                     settings.models_path from configuration.
    """
    global _registry
    if _registry is not None:
        return _registry

    if export_root is None:
        from app.core.config import settings
        export_root = settings.models_path

    export_root = Path(export_root).resolve()
    entries = []
    entries += _build_classical(export_root)
    entries += _build_dl(export_root, "CNN", "deep learning", "CNN", "cnn_", "0.5")
    entries += _build_dl(
        export_root, "Transfer Learning", "transfer learning/resnet",
        "ResNet", "resnet_", "0.5",
    )
    entries += _build_dl(
        export_root, "Transfer Learning", "transfer learning/vgg",
        "VGG", "vgg_", "0.5",
    )
    entries += _build_dl(
        export_root, "LoRA", "lora/resnet",
        "ResNet_lora", "ResNet_lora_", "imagenet",
    )
    entries += _build_dl(
        export_root, "LoRA", "lora/vgg",
        "VGG_lora", "VGG_lora_", "imagenet",
    )

    _registry = entries
    return _registry


# Module-level cache (rebuild on explicit request via rebuild()).
_registry: List[Dict] | None = None


def rebuild() -> List[Dict]:
    """Force a full re-scan of the filesystem."""
    global _registry
    from app.core.config import settings
    _registry = build_registry(settings.models_path)
    return _registry


def get_experiment_by_id(experiment_id: str) -> Dict | None:
    """Find a single registry entry by experiment_id."""
    for entry in build_registry():
        if entry["experiment_id"] == experiment_id:
            return entry
    return None


if __name__ == "__main__":
    from app.core.config import settings
    models = build_registry(settings.models_path)
    print(f"Total registered: {len(models)}")
    for m in models:
        exists = "✓" if Path(m["model_path"]).exists() else "✗"
        print(f"  {m['experiment_id']:<22} {m['model_category']:<18} {m['model_name']} [{exists}]")
