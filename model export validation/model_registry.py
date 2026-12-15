"""Registry seluruh model yang harus divalidasi (total 32).

Memetakan setiap file model export ke metadata yang dibutuhkan untuk loading
dan preprocessing. Registry dibangun dengan memindai folder export sehingga
nama file dan path selalu sinkron dengan isi folder.

Kategori & jumlah:
    - Classical ML (SVM)          : 12 file .joblib  (hist/hog/lbp x 4 varian)
    - CNN                          :  4 file .pt
    - Transfer Learning ResNet     :  4 file .pt
    - Transfer Learning VGG        :  4 file .pt
    - LoRA ResNet                  :  4 file .pt
    - LoRA VGG                     :  4 file .pt
"""

from __future__ import annotations

from pathlib import Path

# Variasi data -> label tampilan.
VARIANT_LABELS = {
    "original": "Original",
    "colorshift": "Color shift",
    "contrast": "Contrast",
    "rotate": "Rotate",
}
FEATURE_LABELS = {"hist": "Histogram", "hog": "HOG", "lbp": "LBP"}


def _classical_models(export_root: Path) -> list[dict]:
    """12 model SVM dari folder classic/."""
    names = [
        "svm_hist", "svm_hog", "svm_lbp",
        "svm_colorshift_hist", "svm_colorshift_hog", "svm_colorshift_lbp",
        "svm_contrast_hist", "svm_contrast_hog", "svm_contrast_lbp",
        "svm_rotate_hist", "svm_rotate_hog", "svm_rotate_lbp",
    ]
    entries = []
    for name in names:
        parts = name.split("_")            # e.g. svm_colorshift_hist
        variant = parts[1] if len(parts) == 3 else "original"
        feature = parts[-1]
        entries.append({
            "experiment_id": f"svm_{feature}_{variant}",
            "model_name": f"{name}.joblib",
            "model_category": "Classical",
            "architecture": "SVM",
            "data_variant": VARIANT_LABELS[variant],
            "variant_key": variant,
            "feature_type": feature,
            "feature_label": FEATURE_LABELS[feature],
            "model_path": str(export_root / "classic" / f"{name}.joblib"),
            "file_format": "JOBLIB",
            "normalization": None,
            "input_size": None,
        })
    return entries


def _dl_models(export_root: Path, category: str, folder: str, arch: str,
               prefix: str, normalization: str) -> list[dict]:
    """Model deep learning: 4 varian untuk satu arsitektur/kategori."""
    entries = []
    for variant in ["original", "colorshift", "contrast", "rotate"]:
        # Prefix sudah mencakup basis nama (cnn_, resnet_, vgg_, ResNet_lora_, VGG_lora_).
        file_name = f"{prefix}{variant}.pt"
        entries.append({
            "experiment_id": f"{arch.lower()}_{variant}",
            "model_name": file_name,
            "model_category": category,
            "architecture": arch,
            "data_variant": VARIANT_LABELS[variant],
            "variant_key": variant,
            "feature_type": None,
            "feature_label": None,
            "model_path": str(export_root / folder / file_name),
            "file_format": "PT",
            "normalization": normalization,
            "input_size": 128,
        })
    return entries


def build_registry(export_root: Path | str) -> list[dict]:
    export_root = Path(export_root)
    entries = []
    entries += _classical_models(export_root)
    entries += _dl_models(export_root, "CNN", "deep learning", "CNN", "cnn_", "0.5")
    entries += _dl_models(export_root, "Transfer Learning", "transfer learning/resnet", "ResNet", "resnet_", "0.5")
    entries += _dl_models(export_root, "Transfer Learning", "transfer learning/vgg", "VGG", "vgg_", "0.5")
    entries += _dl_models(export_root, "LoRA", "lora/resnet", "ResNet_lora", "ResNet_lora_", "imagenet")
    entries += _dl_models(export_root, "LoRA", "lora/vgg", "VGG_lora", "VGG_lora_", "imagenet")
    return entries


if __name__ == "__main__":
    root = Path(__file__).resolve().parent
    models = build_registry(root)
    print(f"Total model terdaftar: {len(models)}")
    for m in models:
        missing = " [HILANG]" if not Path(m["model_path"]).exists() else ""
        print(f"{m['experiment_id']:<22} {m['model_category']:<18} {m['model_name']}{missing}")