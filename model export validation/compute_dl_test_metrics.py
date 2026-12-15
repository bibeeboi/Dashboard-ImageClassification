"""Evaluasi ulang 20 model .pt pada test set (inference murni, tanpa training).

Menghasilkan metrik yang konsisten dengan bobot yang benar-benar diekspor:
test_accuracy, confusion_matrix, per-class precision/recall/F1, macro & weighted avg.

Hasil ditulis bertahap ke metadata/dl_test_metrics.json agar progres tidak hilang.
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import torch
from torch.utils.data import DataLoader
from torchvision import datasets

from model_registry import build_registry
from preprocessing.dl_transforms import get_dl_transform
from validation_core import DEVICE, load_one_model

ROOT = Path(__file__).resolve().parent
TEST_DIR = ROOT.parent / "dataset-genimage" / "test"
OUT = ROOT / "metadata" / "dl_test_metrics.json"
BATCH_SIZE = 32
CLASS_LABELS = ["0", "1"]


def evaluate(model, loader) -> tuple[list[int], list[int]]:
    y_true, y_pred = [], []
    with torch.no_grad():
        for images, labels in loader:
            logits = model(images.to(DEVICE))
            preds = torch.argmax(logits, dim=1).cpu().tolist()
            y_pred.extend(preds)
            y_true.extend(labels.tolist())
    return y_true, y_pred


def metrics_from_labels(y_true, y_pred) -> dict:
    y_true = np.array(y_true)
    y_pred = np.array(y_pred)
    classes = sorted(set(CLASS_LABELS))
    cm = np.zeros((len(classes), len(classes)), dtype=int)
    for t, p in zip(y_true, y_pred):
        cm[t, p] += 1
    supports = {str(i): int((y_true == i).sum()) for i in range(len(classes))}
    total = int(len(y_true))

    per_class = {}
    for i, lab in enumerate(classes):
        tp = int(cm[i, i])
        fp = int(cm[:, i].sum() - tp)
        fn = int(cm[i, :].sum() - tp)
        precision = tp / (tp + fp) if (tp + fp) else 0.0
        recall = tp / (tp + fn) if (tp + fn) else 0.0
        f1 = 2 * precision * recall / (precision + recall) if (precision + recall) else 0.0
        per_class[lab] = {
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1": round(f1, 4),
            "support": supports[lab],
        }

    macro = {m: round(sum(per_class[l][m] for l in classes) / len(classes), 4)
             for m in ("precision", "recall", "f1")}
    weighted = {m: round(sum(per_class[l][m] * supports[l] for l in classes) / total, 4)
                for m in ("precision", "recall", "f1")}
    return {
        "test_accuracy": round(float((y_true == y_pred).mean()), 6),
        "classes": per_class,
        "macro_avg": macro,
        "weighted_avg": weighted,
        "confusion_matrix": cm.tolist(),
        "n_test": total,
    }


def main() -> None:
    registry = [m for m in build_registry(ROOT) if m["file_format"] == "PT"]
    results = {}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    print(f"Evaluasi {len(registry)} model .pt pada {TEST_DIR}")
    print(f"Device: {DEVICE}")

    for idx, entry in enumerate(registry, 1):
        load = load_one_model(entry)
        if load["load_status"] != "Success":
            print(f"[{idx}/{len(registry)}] GAGAL LOAD {entry['experiment_id']}: {load['error']}")
            results[entry["experiment_id"]] = {"error": load["error"]}
            continue
        transform = get_dl_transform(entry["normalization"])
        dataset = datasets.ImageFolder(str(TEST_DIR), transform=transform)
        loader = DataLoader(dataset, batch_size=BATCH_SIZE, shuffle=False, num_workers=0)
        y_true, y_pred = evaluate(load["model"], loader)
        m = metrics_from_labels(y_true, y_pred)
        m["normalization"] = entry["normalization"]
        results[entry["experiment_id"]] = m
        print(f"[{idx}/{len(registry)}] {entry['experiment_id']:<24} "
              f"acc={m['test_accuracy']:.4f} cm={m['confusion_matrix']}")

        with open(OUT, "w", encoding="utf-8") as fh:
            json.dump(results, fh, indent=2, ensure_ascii=False)

    print(f"\nSelesai. Tersimpan -> {OUT}")


if __name__ == "__main__":
    main()