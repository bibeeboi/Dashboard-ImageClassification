"""Membaca metadata yang tertanam di file checkpoint .pt (20 model DL).

Menghasilkan metadata/checkpoint_metadata.json berisi field yang memang
disimpan di checkpoint: model_name, data variant, best_epoch, val_accuracy,
test_accuracy (bila ada), classes, image_size, lora_config.
"""

from __future__ import annotations

import json
from pathlib import Path

import torch

from model_registry import build_registry

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "metadata" / "checkpoint_metadata.json"


def main() -> None:
    registry = [m for m in build_registry(ROOT) if m["file_format"] == "PT"]
    out = {}
    for entry in registry:
        ck = torch.load(entry["model_path"], map_location="cpu", weights_only=False)
        out[entry["experiment_id"]] = {
            "model_name": ck.get("model_name"),
            "data_variant": ck.get("data_variant", ck.get("variant")),
            "best_epoch": ck.get("best_epoch"),
            "val_accuracy": ck.get("val_accuracy"),
            "test_accuracy": ck.get("test_accuracy"),
            "classes": ck.get("classes"),
            "image_size": ck.get("image_size"),
            "lora_config": ck.get("lora_config"),
        }
        print(f"{entry['experiment_id']:<24} epoch={ck.get('best_epoch')} "
              f"val={ck.get('val_accuracy')} test={ck.get('test_accuracy')}")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump(out, fh, indent=2, ensure_ascii=False)
    print(f"\nTersimpan {len(out)} entri checkpoint -> {OUT}")


if __name__ == "__main__":
    main()