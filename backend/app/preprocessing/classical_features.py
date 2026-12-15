"""Ekstraksi fitur klasik (HOG, Histogram Warna, LBP).

Fungsi di sini mereplikasi persis ekstraksi fitur yang dipakai saat eksperimen
klasik (SVM). Parameter TIDAK boleh diubah, karena model SVM diekspor hanya
sebagai classifier (bukan pipeline), sehingga input prediksi harus dihasilkan
oleh ekstraksi yang identik.

Alur preprocessing umum (sama untuk semua tiga fitur):
    1. Baca gambar, konversi BGR -> RGB.
    2. Resize ke 256 x 256.
    3. Center crop ke 224 x 224.
"""

from __future__ import annotations

from pathlib import Path
from typing import Union

import cv2
import numpy as np
from skimage.feature import hog, local_binary_pattern

# Parameter preprocessing bersama (harus persis sama dengan eksperimen).
TARGET_SIZE = (256, 256)
CROP_SIZE = 224

# Parameter Histogram Warna.
COLOR_BINS = 256

# Parameter LBP.
LBP_RADIUS = 1
LBP_POINTS = 8 * LBP_RADIUS
LBP_N_BINS = LBP_POINTS + 2  # (+2 untuk uniform pattern)

# Parameter HOG.
HOG_ORIENTATIONS = 8
HOG_PIXELS_PER_CELL = (16, 16)
HOG_CELLS_PER_BLOCK = (1, 1)


def read_image_rgb(image_source: Union[str, Path, bytes, np.ndarray]) -> np.ndarray:
    """Membaca gambar menjadi array RGB.

    image_source dapat berupa path file, bytes raw, atau array numpy yang sudah RGB.
    Bila array diberikan, diasumsikan sudah berformat RGB.
    """
    if isinstance(image_source, (str, Path)):
        img = cv2.imread(str(image_source))
        if img is None:
            raise ValueError(f"Gambar tidak dapat dibaca: {image_source}")
        return cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    elif isinstance(image_source, bytes):
        arr = np.frombuffer(image_source, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError("Gambar tidak dapat didekode dari bytes.")
        return cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    return np.asarray(image_source)


def resize_and_center_crop(img_rgb: np.ndarray) -> np.ndarray:
    """Resize 256x256 lalu center crop 224x224 (persis like eksperimen)."""
    img = cv2.resize(img_rgb, TARGET_SIZE)
    h, w = img.shape[:2]
    start_x = w // 2 - CROP_SIZE // 2
    start_y = h // 2 - CROP_SIZE // 2
    return img[start_y:start_y + CROP_SIZE, start_x:start_x + CROP_SIZE]


def extract_color_hist(image_source: Union[str, Path, bytes, np.ndarray]) -> np.ndarray:
    """Fitur histogram warna: 3 channel x 256 bin (masing-masing dinormalisasi).

    Dimensi output: (768,). Menggunakan citra crop 0-255 (tanpa rescale),
    sama dengan eksperimen.
    """
    img = resize_and_center_crop(read_image_rgb(image_source))
    hist_features = []
    for i in range(3):
        hist = cv2.calcHist([img], [i], None, [COLOR_BINS], [0, COLOR_BINS])
        cv2.normalize(hist, hist)
        hist_features.append(hist.flatten())
    return np.concatenate(hist_features)


def extract_lbp(image_source: Union[str, Path, bytes, np.ndarray]) -> np.ndarray:
    """Fitur LBP uniform (radius=1, 8 titik) dengan histogram ter-normalisasi.

    Dimensi output: (10,). Histogram dinormalisasi dengan jumlah total.
    """
    img = resize_and_center_crop(read_image_rgb(image_source))
    img_gray = cv2.cvtColor(img, cv2.COLOR_RGB2GRAY)
    lbp = local_binary_pattern(img_gray, LBP_POINTS, LBP_RADIUS, method="uniform")
    hist, _ = np.histogram(
        lbp.ravel(),
        bins=np.arange(0, LBP_N_BINS + 1),
        range=(0, LBP_N_BINS),
    )
    hist = hist.astype("float32")
    hist /= hist.sum() + 1e-7
    return hist


def extract_hog(image_source: Union[str, Path, bytes, np.ndarray]) -> np.ndarray:
    """Fitur HOG (orientations=8, cell 16x16, block 1x1) pada citra grayscale.

    Dimensi output: (1568,).
    """
    img = resize_and_center_crop(read_image_rgb(image_source))
    img_gray = cv2.cvtColor(img, cv2.COLOR_RGB2GRAY)
    return hog(
        img_gray,
        orientations=HOG_ORIENTATIONS,
        pixels_per_cell=HOG_PIXELS_PER_CELL,
        cells_per_block=HOG_CELLS_PER_BLOCK,
        visualize=False,
    )


# Nama fitur -> fungsi ekstraksi (dipakai untuk dispatch pada model klasik).
FEATURE_EXTRACTORS = {
    "hog": extract_hog,
    "hist": extract_color_hist,
    "lbp": extract_lbp,
}

FEATURE_DIMS = {"hog": 1568, "hist": 768, "lbp": 10}
