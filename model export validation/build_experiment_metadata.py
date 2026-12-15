"""Build metadata eksperimen (Tahap 7) untuk 32 model.

Sumber metrik:
- Classical (SVM): confusion matrix + test_accuracy hasil evaluasi test set pada
  model .joblib export (metadata/classical_confusion.json).
- Deep Learning (20): mencerminkan bobot yang BENAR-BENAR diekspor di file .pt:
  * best_epoch & val_accuracy diambil dari checkpoint (metadata/checkpoint_metadata.json)
  * test_accuracy, confusion_matrix, per-class & avg diambil dari evaluasi ulang
    test set pada model .pt (metadata/dl_test_metrics.json)

Field transparansi per eksperimen:
- metrics_source     : asal metrik utama.
- report_reference   : nilai dari README/notebook lama (pembanding).
- metrics_mismatch   : True bila test_accuracy deploy berbeda dari report reference.

Output: metadata/experiments.json dan metadata/metrics.json.
"""

from __future__ import annotations

import json
from pathlib import Path

from model_registry import build_registry

ROOT = Path(__file__).resolve().parent
META_DIR = ROOT / "metadata"
SUPPORTS = {"0": 1391, "1": 770}
TOTAL = sum(SUPPORTS.values())

# Nilai pembanding dari README/notebook (report lama), bukan sumber utama lagi.
REPORT_NON_LORA = {
    "cnn_original":      {"val_accuracy": 0.8257, "test_accuracy": 0.8200},
    "cnn_colorshift":    {"val_accuracy": 0.8226, "test_accuracy": 0.8269},
    "cnn_contrast":      {"val_accuracy": 0.8158, "test_accuracy": 0.8098},
    "cnn_rotate":        {"val_accuracy": 0.8279, "test_accuracy": 0.8265},
    "resnet_original":   {"val_accuracy": 0.8264, "test_accuracy": 0.8052},
    "resnet_colorshift": {"val_accuracy": 0.8370, "test_accuracy": 0.8232},
    "resnet_contrast":   {"val_accuracy": 0.8287, "test_accuracy": 0.8292},
    "resnet_rotate":     {"val_accuracy": 0.8272, "test_accuracy": 0.8121},
    "vgg_original":      {"val_accuracy": 0.8279, "test_accuracy": 0.8205},
    "vgg_colorshift":    {"val_accuracy": 0.8257, "test_accuracy": 0.8195},
    "vgg_contrast":      {"val_accuracy": 0.8196, "test_accuracy": 0.8149},
    "vgg_rotate":        {"val_accuracy": 0.8332, "test_accuracy": 0.8394},
}
REPORT_LORA = {
    "resnet_lora_original":   {"val_accuracy": 0.7713, "test_accuracy": 0.7760},
    "resnet_lora_colorshift": {"val_accuracy": 0.7721, "test_accuracy": 0.7783},
    "resnet_lora_contrast":   {"val_accuracy": 0.7736, "test_accuracy": 0.7816},
    "resnet_lora_rotate":     {"val_accuracy": 0.7819, "test_accuracy": 0.7811},
    "vgg_lora_original":      {"val_accuracy": 0.8158, "test_accuracy": 0.8080},
    "vgg_lora_colorshift":    {"val_accuracy": 0.8151, "test_accuracy": 0.8098},
    "vgg_lora_contrast":      {"val_accuracy": 0.8166, "test_accuracy": 0.8117},
    "vgg_lora_rotate":        {"val_accuracy": 0.8196, "test_accuracy": 0.8080},
}

MISMATCH_TOLERANCE = 0.005


def _f1(p, r):
    return round(2 * p * r / (p + r), 4) if p + r else 0.0


def per_class_from_cm(cm: list[list[int]]) -> dict:
    tn, fp = cm[0]
    fn, tp = cm[1]
    out = {}
    out["0"] = {
        "precision": round(tn / (tn + fn), 4) if (tn + fn) else 0.0,
        "recall": round(tn / (tn + fp), 4) if (tn + fp) else 0.0,
    }
    out["1"] = {
        "precision": round(tp / (tp + fp), 4) if (tp + fp) else 0.0,
        "recall": round(tp / (tp + fn), 4) if (tp + fn) else 0.0,
    }
    for lab, d in out.items():
        d["f1"] = _f1(d["precision"], d["recall"])
        d["support"] = SUPPORTS[lab]
    return out


def averages(classes: dict) -> tuple[dict, dict]:
    macro, weighted = {}, {}
    for metric in ("precision", "recall", "f1"):
        vals = {lab: c[metric] for lab, c in classes.items()}
        macro[metric] = round(sum(vals.values()) / len(vals), 4)
        weighted[metric] = round(
            sum(vals[lab] * SUPPORTS[lab] for lab in vals) / TOTAL, 4)
    return macro, weighted


def build_classical_metrics(entry: dict, classical_cache: dict) -> dict:
    item = classical_cache.get(entry["experiment_id"], {})
    cm = item.get("confusion_matrix")
    classes = per_class_from_cm(cm) if cm else None
    macro, w = (averages(classes) if classes else ({}, {}))
    return {
        "test_accuracy": item.get("test_accuracy"),
        "val_accuracy": None, "best_epoch": None,
        "classes": classes, "macro_avg": macro, "weighted_avg": w,
        "confusion_matrix": cm,
        "training_time_seconds": None, "training_loss": None, "validation_loss": None,
        "source": "evaluasi test set pada model .joblib export",
    }


def build_dl_metrics(entry: dict, checkpoint: dict, dl_test: dict,
                     report_ref: dict) -> dict:
    eid = entry["experiment_id"]
    ck = checkpoint[eid]
    ev = dl_test[eid]
    report = report_ref.get(eid, {})
    deploy_test = ev["test_accuracy"]
    report_test = report.get("test_accuracy")
    mismatch = (report_test is not None and
                abs(deploy_test - report_test) > MISMATCH_TOLERANCE)
    return {
        "test_accuracy": deploy_test,
        "val_accuracy": ck["val_accuracy"],
        "best_epoch": ck["best_epoch"],
        "classes": ev["classes"],
        "macro_avg": ev["macro_avg"],
        "weighted_avg": ev["weighted_avg"],
        "confusion_matrix": ev["confusion_matrix"],
        "checkpoint_test_accuracy": ck["test_accuracy"],
        "training_time_seconds": None, "training_loss": None, "validation_loss": None,
        "source": "checkpoint .pt (val/epoch) + evaluasi test set bobot .pt",
        "report_reference": {
            "val_accuracy": report.get("val_accuracy"),
            "test_accuracy": report_test,
        },
        "metrics_mismatch": mismatch,
    }


def main() -> None:
    registry = build_registry(ROOT)
    with open(META_DIR / "classical_confusion.json", encoding="utf-8") as fh:
        classical_cache = json.load(fh)
    with open(META_DIR / "checkpoint_metadata.json", encoding="utf-8") as fh:
        checkpoint = json.load(fh)
    with open(META_DIR / "dl_test_metrics.json", encoding="utf-8") as fh:
        dl_test = json.load(fh)

    experiments = []
    for entry in registry:
        eid = entry["experiment_id"]
        if entry["file_format"] == "JOBLIB":
            metrics = build_classical_metrics(entry, classical_cache)
            mismatch = False
        else:
            report_ref = REPORT_LORA if entry["model_category"] == "LoRA" else REPORT_NON_LORA
            metrics = build_dl_metrics(entry, checkpoint, dl_test, report_ref)
            mismatch = metrics["metrics_mismatch"]

        experiments.append({
            "experiment_id": eid,
            "model_name": entry["model_name"],
            "model_category": entry["model_category"],
            "architecture": entry["architecture"],
            "data_variant": entry["data_variant"],
            "model_path": entry["model_path"],
            "file_format": entry["file_format"],
            "input_size": entry["input_size"],
            "class_names": ["0", "1"],
            "metrics_source": metrics["source"],
            "metrics_mismatch": mismatch,
            "metrics": metrics,
        })

    ids = [e["experiment_id"] for e in experiments]
    assert len(experiments) == 32, f"Ekspektasi 32, dapat {len(experiments)}"
    assert len(set(ids)) == 32, "experiment_id duplikat"
    counts = {c: sum(1 for e in experiments if e["model_category"] == c)
              for c in ("Classical", "CNN", "Transfer Learning", "LoRA")}
    assert counts == {"Classical": 12, "CNN": 4, "Transfer Learning": 8, "LoRA": 8}, counts

    META_DIR.mkdir(parents=True, exist_ok=True)
    with open(META_DIR / "experiments.json", "w", encoding="utf-8") as fh:
        json.dump({"experiments": experiments}, fh, indent=2, ensure_ascii=False)
    with open(META_DIR / "metrics.json", "w", encoding="utf-8") as fh:
        json.dump({e["experiment_id"]: e["metrics"] for e in experiments},
                  fh, indent=2, ensure_ascii=False)

    n_mismatch = sum(1 for e in experiments if e["metrics_mismatch"])
    print(f"Tersimpan {len(experiments)} eksperimen -> metadata/experiments.json & metrics.json")
    print(f"Kategori: {counts}")
    print(f"Model dengan test_accuracy berbeda dari report lama: {n_mismatch}")
    for e in experiments:
        if e["metrics_mismatch"]:
            m = e["metrics"]
            r = m["report_reference"]
            print(f"  - {e['experiment_id']:<24} deploy={m['test_accuracy']:.4f} "
                  f"report={r['test_accuracy']:.4f} (val deploy={m['val_accuracy']:.4f} "
                  f"report={r['val_accuracy']:.4f})")


if __name__ == "__main__":
    main()