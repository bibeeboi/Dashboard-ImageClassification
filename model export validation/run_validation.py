"""Menjalankan validasi lengkap Tahap 1-6 dan menulis hasil ke validation_results/.

Penggunaan:
    python run_validation.py
"""

from __future__ import annotations

import time
from pathlib import Path

from model_registry import build_registry
from validation_core import (
    DEVICE,
    collect_sample_images,
    load_all_models,
    predict_all_models,
    save_validation_results,
)

ROOT = Path(__file__).resolve().parent
OUTPUT_DIR = ROOT / "validation_results"
TEST_DIR = ROOT.parent / "dataset-genimage" / "test"


def main() -> None:
    print("Device:", DEVICE)
    print("=" * 70)

    # Tahap 1 - Registri & pemeriksaan file export
    registry = build_registry(ROOT)
    missing = [m["model_name"] for m in registry if not Path(m["model_path"]).exists()]
    print(f"Tahap 1 | total model: {len(registry)}")
    print(f"         file hilang: {len(missing)} {missing}")

    # Tahap 4 - Pengujian loading seluruh model
    started = time.perf_counter()
    load_results = load_all_models(registry)
    ok = sum(1 for r in load_results if r["load_status"] == "Success")
    print(f"Tahap 4 | load sukses: {ok}/{len(registry)} "
          f"({time.perf_counter() - started:.2f}s)")
    for r in load_results:
        if r["load_status"] != "Success":
            print("  GAGAL:", r["experiment_id"], "->", r["error"])

    # Tahap 5 - Pengujian prediksi pada gambar sampel berlabel
    samples = collect_sample_images(TEST_DIR, per_class=2)
    print(f"Tahap 5 | sampel prediksi: {len(samples)} gambar")
    prediction_results = predict_all_models(registry, load_results, samples)
    pred_ok = sum(1 for r in prediction_results if r["prediction_status"] == "Success")
    print(f"Tahap 5 | prediksi sukses: {pred_ok}/{len(prediction_results)}")
    for r in prediction_results:
        if r["prediction_status"] != "Success":
            print("  GAGAL:", r["experiment_id"], r["image_name"], "->", r["error"])

    # Tahap 6 - Penyimpanan hasil validasi
    summary = save_validation_results(registry, load_results, prediction_results, OUTPUT_DIR)
    print("Tahap 6 | hasil disimpan ke:", OUTPUT_DIR)
    print("=" * 70)
    print("Summary:", json_dumps(summary))


def json_dumps(obj) -> str:
    import json
    return json.dumps(obj, indent=2)


if __name__ == "__main__":
    main()