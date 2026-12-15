# Checklist Model Export Validation

Status per: 2026-12-06 · Folder: `model export validation/`

**Progres: Tahap 1-7 SELESAI. Tahap 8-11 BELUM.**
(Checklist dipetakan ke bagian "11. Urutan Pengerjaan" di guide.)

---

## Ringkasan

| # | Tahap | Status | Bukti utama |
|---:|---|---|---|
| 1 | Periksa seluruh file export | ✅ Selesai | `Model_Export_Validation.ipynb`, `model_registry.py` |
| 2 | Siapkan kode arsitektur model | ✅ Selesai | `preprocessing/model_architectures.py` |
| 3 | Siapkan preprocessing & ekstraksi fitur | ✅ Selesai | `preprocessing/classical_features.py`, `dl_transforms.py` |
| 4 | Buat notebook `Model_Export_Validation.ipynb` | ✅ Selesai | 16 sel, Tahap 1-6 |
| 5 | Uji loading seluruh 32 model | ✅ Selesai | `validation_results/model_loading_results.csv` — 32/32 |
| 6 | Uji prediksi seluruh 32 model | ✅ Selesai | `validation_results/prediction_test_results.csv` — 128/128 |
| 7 | Simpan hasil validasi | ✅ Selesai | `validation_results/validation_summary.json` |
| 8 | Siapkan metadata eksperimen | ✅ Selesai | `metadata/experiments.json`, `metadata/metrics.json` |
| 9 | Pastikan seluruh model siap digunakan | ⬜ Belum | — |
| 10 | Implementasi backend FastAPI | ⬜ Belum | — |
| 11 | Integrasi backend ↔ dashboard frontend | ⬜ Belum | — |

> Catatan: "Tahap N" di bawah mengikuti penomoran bagian guide (Tahap 1-8),
> sedangkan tabel di atas mengikuti urutan pengerjaan (11 langkah).

---

## Tahap 1 — Pemeriksaan File Export ✅

- [x] Ditemukan 12 file `.joblib` (classic/)
- [x] Ditemukan 20 file `.pt` (CNN 4, TL-ResNet 4, TL-VGG 4, LoRA-ResNet 4, LoRA-VGG 4)
- [x] Total 32 model
- [x] Tidak ada file kosong / hilang
- [x] Nama setiap model teridentifikasi (registry memindai folder)
- Bukti: `model_registry.py` → `python model_registry.py` mencetak 32 model tanpa `[HILANG]`

## Tahap 2 — Kode Loading Model ✅

- [x] Kode arsitektur CNN (kustom, identik `deepL.ipynb`)
- [x] Kode arsitektur ResNet18 + `fc` diganti
- [x] Kode arsitektur VGG11-BN + avgpool/classifier diganti
- [x] Kode arsitektur LoRA ResNet & LoRA VGG (`loralib`, `merge_weights=False`)
- [x] Konfigurasi LoRA dibaca dari `lora_config` di checkpoint (r=8, alpha=16, dropout=0.1, head 0.4) — bukan nilai tebakan
- [x] Fungsi ekstraksi fitur klasik (HOG / Histogram / LBP)
- Bukti: `preprocessing/model_architectures.py`, `validation_core.load_one_model()`

**Temuan:** file `.joblib` hanya menyimpan classifier `SVC(kernel='linear')`, bukan pipeline → ekstraksi fitur dilakukan terpisah.

## Tahap 3 — Validasi Preprocessing ✅

- [x] Klasik: resize 256×256 → center crop 224×224; dimensi fitur cocok
      (HOG 1568, Hist 768, LBP 10)
- [x] HOG: orientations=8, pixels_per_cell=(16,16), cells_per_block=(1,1)
- [x] Histogram: 256 bin per channel R/G/B, dinormalisasi
- [x] LBP: radius=1, 8 titik, method="uniform", 10 bin ternormalisasi
- [x] DL: Resize 144 → CenterCrop 128 → ToTensor → Normalize
- [x] Normalisasi sesuai eksperimen: `0.5` (CNN & TL non-LoRA), `imagenet` (LoRA)
- [x] Tidak ada augmentasi acak saat inference
- Bukti: `preprocessing/classical_features.py`, `preprocessing/dl_transforms.py`, sel Tahap 3 di notebook

## Tahap 4 — Pengujian Loading ✅

- [x] 12 model SVM termuat (joblib)
- [x] 4 model CNN termuat
- [x] 8 model Transfer Learning termuat
- [x] 8 model LoRA termuat
- [x] Status + waktu load + error tercatat per model
- Bukti: `validation_results/model_loading_results.csv` (32 baris, semua `Success`)

## Tahap 5 — Pengujian Prediksi ✅

- [x] Seluruh model menerima input gambar
- [x] Seluruh model menghasilkan prediksi (4 gambar sampel × 32 model = 128)
- [x] Tidak ada error preprocessing
- [x] Pemetaan label sesuai (`classes` dari checkpoint/`classes_` SVM)
- [x] Waktu inference tercatat
- Catatan: `confidence` hanya untuk model DL (softmax); SVM `None` karena bukan probabilitas terkalibrasi
- Bukti: `validation_results/prediction_test_results.csv` (128 baris, semua `Success`)

## Tahap 6 — Penyimpanan Hasil Validasi ✅

- [x] `validation_results/model_loading_results.csv`
- [x] `validation_results/prediction_test_results.csv`
- [x] `validation_results/validation_summary.json`
- [x] Summary: total 32, loaded 32, failed 0, predictions_success 128, failed 0, status **PASS**
- Bukti: `python run_validation.py`

## Tahap 7 — Metadata Eksperimen ✅

- [x] 32 record eksperimen (`experiment_id` unik)
- [x] Field minimal lengkap: experiment_id, model_name, model_category, architecture,
      data_variant, model_path, file_format, input_size, class_names, metrics
- [x] Metrik: accuracy, precision/recall/F1 per kelas, macro & weighted avg,
      confusion matrix (30/32 ada; 2 selisih lihat catatan), val_accuracy & best_epoch (DL)
- [x] Sumber metrik mencerminkan bobot `.pt` yang diekspor:
      - DL: `best_epoch`/`val_accuracy` dari checkpoint, sisanya evaluasi ulang test set bobot `.pt`
      - Klasik: evaluasi test set model `.joblib`
- [x] Transparansi: `metrics_source`, `report_reference`, `metrics_mismatch`
- [x] Verifikasi: `python verify_metadata.py` → OK 32/32
- Bukti: `metadata/experiments.json`, `metadata/metrics.json` (+ cache `checkpoint_metadata.json`,
      `dl_test_metrics.json`, `classical_confusion.json`)

**Temuan & keputusan:**
- 9 model DL punya `test_accuracy` berbeda dari tabel README/notebook (README dari run lain).
  Metadata mengikuti bobot `.pt`; nilai lama disimpan di `report_reference`.
- Bug double-crop pada evaluasi klasik ditemukan & diperbaiki; 12/12 klasik kini cocok
  dengan classification report training (hist≈0.74, hog≈0.68, lbp≈0.64).
- `training_loss`/`validation_loss`/`training_time` = `null` (tidak tersimpan saat training).

---

## Belum Dikerjakan

### Tahap 8 — Persiapan Integrasi Backend ⬜
- [ ] Model Registry (akses daftar & lokasi model)
- [ ] Model Loader (lazy loading + cache per experiment_id)
- [ ] Preprocessing Module untuk request prediksi
- [ ] Prediction Service
- [ ] Experiment Registry (metadata + metrik)
- [ ] Endpoint: `/health`, `/experiments`, `/experiments/{id}`, `/experiments/compare`,
      `POST /predict/{id}`, `/predictions/history`

### Langkah 9 — Pastikan seluruh model siap digunakan ⬜
- [ ] Smoke test akhir model siap pakai dari sisi layanan

### Langkah 10 — Implementasi backend FastAPI ⬜
- [ ] Kerangka FastAPI + jalankan server

### Langkah 11 — Integrasi backend ↔ dashboard frontend ⬜
- [ ] Hubungkan dashboard ke endpoint backend

---

## Struktur File Saat Ini

```text
model export validation/
├── Model_Export_Validation.ipynb     # Tahap 1-6 (16 sel)
├── model_registry.py                 # registry 32 model
├── validation_core.py                # loading / prediksi / simpan hasil
├── run_validation.py                 # runner Tahap 1-6
├── verify_metadata.py                # verifikasi metadata
├── read_checkpoint_metadata.py       # dump metadata .pt
├── compute_dl_test_metrics.py        # eval 20 model .pt di test set
├── compute_classical_confusion.py    # eval 12 SVM di test set
├── build_experiment_metadata.py      # rakit experiments.json & metrics.json
├── preprocessing/
│   ├── classical_features.py
│   ├── dl_transforms.py
│   └── model_architectures.py
├── validation_results/               # Tahap 6
│   ├── model_loading_results.csv
│   ├── prediction_test_results.csv
│   └── validation_summary.json
└── metadata/                         # Tahap 7
    ├── experiments.json
    ├── metrics.json
    ├── checkpoint_metadata.json
    ├── dl_test_metrics.json
    └── classical_confusion.json
```

## Cara Menjalankan Ulang

```bash
python run_validation.py            # Tahap 1-6 (notebook juga bisa)
python read_checkpoint_metadata.py  # dump metadata checkpoint
python compute_dl_test_metrics.py   # eval DL di test set (lama, jalankan background)
python compute_classical_confusion.py
python build_experiment_metadata.py # rakit metadata Tahap 7
python verify_metadata.py           # verifikasi
```
