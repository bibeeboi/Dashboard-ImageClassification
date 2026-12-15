"""Verifikasi metadata eksperimen (Tahap 7).

Cek: 32 eksperimen unik, komposisi kategori, serta spot-check bahwa
val_accuracy/best_epoch untuk DL == nilai di checkpoint .pt, test_accuracy ==
hasil evaluasi test set, classes lengkap, dan confusion matrix berjumlah 2161.
Juga memastikan entri klasik tetap berasal dari evaluasi test set.
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
META = ROOT / "metadata"


def main() -> None:
    experiments = json.load(open(META / "experiments.json", encoding="utf-8"))["experiments"]
    metrics = json.load(open(META / "metrics.json", encoding="utf-8"))
    ckpt = json.load(open(META / "checkpoint_metadata.json", encoding="utf-8"))
    dl_eval = json.load(open(META / "dl_test_metrics.json", encoding="utf-8"))

    assert len(experiments) == 32
    assert len({e["experiment_id"] for e in experiments}) == 32
    assert len(metrics) == 32

    ok = 0
    for e in experiments:
        eid = e["experiment_id"]
        m = e["metrics"]
        if e["file_format"] == "PT":
            c = ckpt[eid]
            # val_accuracy & best_epoch harus sama persis dengan checkpoint
            assert m["val_accuracy"] == c["val_accuracy"], (eid, "val mismatch")
            assert m["best_epoch"] == c["best_epoch"], (eid, "epoch mismatch")
            # test_accuracy harus sama dengan hasil evaluasi test set
            assert abs(m["test_accuracy"] - dl_eval[eid]["test_accuracy"]) < 1e-9, (eid, "test mismatch")
            # confusion matrix berjumlah 2161
            assert sum(map(sum, m["confusion_matrix"])) == 2161, (eid, "cm sum")
        else:
            assert m["source"] == "evaluasi test set pada model .joblib export"
            assert e["metrics_mismatch"] is False
        assert len(m["classes"]) == 2, (eid, "classes")
        ok += 1

    print(f"OK: {ok} eksperimen tervalidasi.")
    print("\nSpot-check:")
    for eid in ("resnet_original", "cnn_colorshift", "vgg_lora_original", "svm_hog_original"):
        m = metrics[eid]
        print(f"  {eid:<22} test={m['test_accuracy']:.4f} "
              f"val={m['val_accuracy']} epoch={m['best_epoch']} "
              f"f1(macro)={m['macro_avg'].get('f1')}")


if __name__ == "__main__":
    main()