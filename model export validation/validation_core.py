"""Inti validasi model export: loading (Tahap 4), prediksi (Tahap 5),
dan penyimpanan hasil (Tahap 6).

Semua fungsi di sini dipakai oleh notebook ``Model_Export_Validation.ipynb``
sekaligus oleh runner skrip untuk menghasilkan file hasil validasi.
"""

from __future__ import annotations

import json
import time
from pathlib import Path

import joblib
import numpy as np
import torch
from PIL import Image
from torch.nn.functional import softmax

from preprocessing import classical_features, dl_transforms, model_architectures

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
CLASS_NAMES = ["0", "1"]


# ---------------------------------------------------------------------------
# Tahap 4 - Loading model
# ---------------------------------------------------------------------------
def load_one_model(entry: dict) -> dict:
    """Memuat satu model berdasarkan metadata registry.

    Mengembalikan dict hasil loading berisi objek model (jika sukses),
    waktu loading, status, dan pesan error bila gagal.
    """
    started = time.perf_counter()
    result = {
        "experiment_id": entry["experiment_id"],
        "model_name": entry["model_name"],
        "file_path": entry["model_path"],
        "format": entry["file_format"],
        "load_status": "Failed",
        "load_time": None,
        "error": None,
        "info": None,   # metadata dari checkpoint
        "model": None,  # objek model ter-load
    }
    try:
        if entry["file_format"] == "JOBLIB":
            model = joblib.load(entry["model_path"])
            result["info"] = {"classes": list(map(str, model.classes_))}
            result["model"] = model
        else:
            checkpoint = torch.load(entry["model_path"], map_location="cpu", weights_only=False)
            name = checkpoint.get("model_name", entry["architecture"])
            lora_config = checkpoint.get("lora_config")
            if lora_config is not None:
                name = f"{name}_lora" if "_lora" not in name else name
            model = model_architectures.build_model(name, lora_config)
            model.load_state_dict(checkpoint["state_dict"])
            result["model"] = model.to(DEVICE).eval()
            result["info"] = checkpoint
        result["load_status"] = "Success"
    except Exception as exc:  # noqa: BLE001 - catat error apa pun saat loading
        result["error"] = f"{type(exc).__name__}: {exc}"
    result["load_time"] = time.perf_counter() - started
    return result


def load_all_models(registry: list[dict]) -> list[dict]:
    """Melakukan uji loading seluruh model dalam registry."""
    return [load_one_model(entry) for entry in registry]


# ---------------------------------------------------------------------------
# Tahap 5 - Prediksi
# ---------------------------------------------------------------------------
def _preprocess_classical(entry: dict, img: np.ndarray) -> np.ndarray:
    """Ekstraksi fitur klasik sesuai jenis fitur model."""
    extractor = classical_features.FEATURE_EXTRACTORS[entry["feature_type"]]
    return extractor(img).reshape(1, -1)


def _preprocess_dl(entry: dict, img: Image.Image) -> torch.Tensor:
    """Transform evaluasi sesuai normalisasi model (0.5 / imagenet)."""
    transform = dl_transforms.get_dl_transform(entry["normalization"])
    return transform(img).unsqueeze(0).to(DEVICE)


def _read_sample_pil(path: str) -> Image.Image:
    """Membaca gambar sampel sebagai PIL RGB (untuk model deep learning)."""
    return Image.open(path).convert("RGB")


def _read_sample_cv(path: str) -> np.ndarray:
    """Membaca gambar sampel sebagai array numpy RGB (untuk model klasik)."""
    return classical_features.read_image_rgb(path)


def predict_one_model(entry: dict, load_result: dict, sample: dict) -> dict:
    """Menjalankan prediksi satu model pada satu gambar sampel."""
    outcome = {
        "experiment_id": entry["experiment_id"],
        "image_name": sample["image_name"],
        "actual_label": sample["actual_label"],
        "predicted_label": None,
        "predicted_index": None,
        "confidence": None,
        "inference_time": None,
        "prediction_status": "Failed",
        "error": None,
    }
    if load_result["model"] is None:
        outcome["error"] = "Model gagal dimuat sebelumnya."
        return outcome

    started = time.perf_counter()
    try:
        if entry["file_format"] == "JOBLIB":
            x = _preprocess_classical(entry, _read_sample_cv(sample["image_path"]))
            raw = load_result["model"].predict(x)[0]
            outcome["predicted_index"] = int(raw)
            outcome["predicted_label"] = int(raw)
            # SVC linear dilatih tanpa probability -> tidak ada confidence yang
            # bermakna sebagai probabilitas; biarkan None (lihat catatan guide).
        else:
            model = load_result["model"]
            classes = load_result["info"].get("classes", CLASS_NAMES)
            tensor = _preprocess_dl(entry, _read_sample_pil(sample["image_path"]))
            with torch.no_grad():
                logits = model(tensor)
            prob = softmax(logits, dim=1)
            predicted_index = int(torch.argmax(logits, dim=1).item())
            outcome["predicted_index"] = predicted_index
            # Class index -> nama kelas (index 0 -> kelas '0', dst).
            outcome["predicted_label"] = int(classes[predicted_index])
            outcome["confidence"] = float(prob.max().item())
        outcome["prediction_status"] = "Success"
    except Exception as exc:  # noqa: BLE001
        outcome["error"] = f"{type(exc).__name__}: {exc}"
    outcome["inference_time"] = time.perf_counter() - started
    return outcome


def predict_all_models(registry: list[dict], load_results: list[dict],
                       samples: list[dict]) -> list[dict]:
    """Uji prediksi seluruh model pada daftar gambar sampel."""
    load_by_id = {r["experiment_id"]: r for r in load_results}
    outcomes = []
    for entry in registry:
        for sample in samples:
            outcomes.append(predict_one_model(entry, load_by_id[entry["experiment_id"]], sample))
    return outcomes


# ---------------------------------------------------------------------------
# Tahap 6 - Penyimpanan hasil validasi
# ---------------------------------------------------------------------------
LOADING_FIELDS = [
    "experiment_id", "model_name", "model_path", "format", "load_status",
    "load_time_seconds", "error",
]
PREDICTION_FIELDS = [
    "experiment_id", "image_name", "actual_label", "predicted_label",
    "predicted_index", "confidence", "inference_time_seconds",
    "prediction_status", "error",
]


def _loading_row(load_result: dict) -> dict:
    return {
        "experiment_id": load_result["experiment_id"],
        "model_name": load_result["model_name"],
        "model_path": load_result["file_path"],
        "format": load_result["format"],
        "load_status": load_result["load_status"],
        "load_time_seconds": load_result["load_time"],
        "error": load_result["error"],
    }


def _prediction_row(pred: dict) -> dict:
    return {
        "experiment_id": pred["experiment_id"],
        "image_name": pred["image_name"],
        "actual_label": pred["actual_label"],
        "predicted_label": pred["predicted_label"],
        "predicted_index": pred["predicted_index"],
        "confidence": pred["confidence"],
        "inference_time_seconds": pred["inference_time"],
        "prediction_status": pred["prediction_status"],
        "error": pred["error"],
    }


def save_validation_results(registry: list[dict], load_results: list[dict],
                            prediction_results: list[dict], out_dir: Path | str) -> dict:
    """Menulis model_loading_results.csv, prediction_test_results.csv,
    dan validation_summary.json ke folder out_dir. Mengembalikan ringkasan."""
    import csv

    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    loading_path = out_dir / "model_loading_results.csv"
    prediction_path = out_dir / "prediction_test_results.csv"
    summary_path = out_dir / "validation_summary.json"

    with open(loading_path, "w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=LOADING_FIELDS)
        writer.writeheader()
        writer.writerows(_loading_row(r) for r in load_results)

    with open(prediction_path, "w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=PREDICTION_FIELDS)
        writer.writeheader()
        writer.writerows(_prediction_row(r) for r in prediction_results)

    n_loaded = sum(1 for r in load_results if r["load_status"] == "Success")
    n_failed_load = len(load_results) - n_loaded
    n_pred_ok = sum(1 for r in prediction_results if r["prediction_status"] == "Success")
    n_pred_fail = len(prediction_results) - n_pred_ok

    summary = {
        "total_models": len(registry),
        "models_loaded": n_loaded,
        "models_failed_load": n_failed_load,
        "predictions_success": n_pred_ok,
        "predictions_failed": n_pred_fail,
        "validation_status": "PASS" if (n_loaded == len(registry) and n_pred_ok == len(prediction_results)) else "PARTIAL",
        "device": str(DEVICE),
        "note": "Confidence bukan probabilitas terkalibrasi.",
    }
    with open(summary_path, "w", encoding="utf-8") as fh:
        json.dump(summary, fh, indent=2)

    return summary


def collect_sample_images(test_root: Path | str, per_class: int = 1) -> list[dict]:
    """Mengumpulkan gambar sampel berlabel dari folder test."""
    test_root = Path(test_root)
    samples = []
    for label in ["0", "1"]:
        label_dir = test_root / label
        if not label_dir.is_dir():
            continue
        imgs = sorted(
            p for p in label_dir.iterdir()
            if p.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}
        )
        for img in imgs[:per_class]:
            samples.append({
                "image_name": img.name,
                "image_path": str(img),
                "actual_label": int(label),
            })
    return samples