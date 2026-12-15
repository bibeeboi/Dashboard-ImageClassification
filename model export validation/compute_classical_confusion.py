"""Menghitung confusion matrix untuk 12 model SVM pada test set.

Evaluasi murni (bukan training): fitur untuk setiap jenis (hist/hog/lbp)
diekstrak SEKALI dari seluruh test set, lalu dipakai bersama untuk semua model
SVM pada fitur tersebut. Hasil ditulis ke metadata/classical_confusion.json.
"""

from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np

from model_registry import build_registry
from preprocessing.classical_features import (
    extract_color_hist,
    extract_hog,
    extract_lbp,
)

ROOT = Path(__file__).resolve().parent
TEST_DIR = ROOT.parent / "dataset-genimage" / "test"
OUT = ROOT / "metadata" / "classical_confusion.json"


def load_test_images() -> tuple[list[str], list[int]]:
    """Kumpulkan path seluruh test set beserta labelnya.

    Path yang dikembalikan agar extractor melakukan resize+crop sendiri
    (jangan pre-crop di sini, sebab extractor sudah melakukannya).
    """
    paths, labels = [], []
    for label in ["0", "1"]:
        label_dir = TEST_DIR / label
        for p in sorted(label_dir.iterdir()):
            if p.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}:
                paths.append(str(p))
                labels.append(int(label))
    return paths, labels


def confusion(y_true: np.ndarray, y_pred: np.ndarray, n: int) -> list[list[int]]:
    cm = np.zeros((n, n), dtype=int)
    for t, p in zip(y_true, y_pred):
        cm[t, p] += 1
    return cm.tolist()


def main() -> None:
    registry = [m for m in build_registry(ROOT) if m["file_format"] == "JOBLIB"]
    images, labels = load_test_images()
    y_true = np.array(labels)
    print(f"Test set: {len(images)} gambar")
    out = {}

    for feature in ["hist", "hog", "lbp"]:
        models = [m for m in registry if m["feature_type"] == feature]
        if not models:
            continue
        print(f"Ekstraksi fitur {feature} sekali untuk {len(models)} model...")
        if feature == "hist":
            feats = [extract_color_hist(img) for img in images]
        elif feature == "hog":
            feats = [extract_hog(img) for img in images]
        else:
            feats = [extract_lbp(img) for img in images]
        X = np.vstack(feats)
        for entry in models:
            model = joblib.load(entry["model_path"])
            y_pred = np.array([int(p) for p in model.predict(X)])
            cm = confusion(y_true, y_pred, 2)
            acc = float((y_true == y_pred).mean())
            out[entry["experiment_id"]] = {"confusion_matrix": cm, "test_accuracy": acc}
            print(f"  {entry['experiment_id']}: acc={acc:.4f} cm={cm}")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump(out, fh, indent=2)
    print("Cache ditulis:", OUT)


if __name__ == "__main__":
    main()