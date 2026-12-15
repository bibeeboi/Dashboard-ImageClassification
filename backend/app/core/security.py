"""Security helpers for file uploads."""

from __future__ import annotations

import io
import os
import uuid
from typing import Tuple

import cv2
import numpy as np
from PIL import Image


# Supported image extensions (lowercase).
ALLOWED_EXTENSIONS = frozenset({".jpg", ".jpeg", ".png"})

# Magic bytes for validation.
MAGIC_BYTES = {
    b"\xff\xd8\xff": ".jpg",  # JPEG
    b"\x89PNG\r\n\x1a\n": ".png",  # PNG
}

MAX_DIMENSION = 4096


def validate_image_bytes(data: bytes) -> Tuple[bytes, str]:
    """Validate uploaded image bytes.

    Returns (sanitized_bytes, safe_filename).
    Raises ValueError on failure.
    """
    if not data or len(data) == 0:
        raise ValueError("Empty upload.")

    # Check magic bytes first.
    detected_ext = None
    for magic, ext in MAGIC_BYTES.items():
        if data[:len(magic)] == magic:
            detected_ext = ext
            break

    if detected_ext is None:
        raise ValueError(
            "File content does not match a supported image format. "
            "Only JPG and PNG are allowed."
        )

    # Validate with Pillow.
    try:
        img = Image.open(io.BytesIO(data))
        img.verify()
    except Exception:
        raise ValueError("Uploaded file is not a valid image.")

    # Re-open after verify (Pillow requires re-open after verify).
    img = Image.open(io.BytesIO(data))
    width, height = img.size

    if width > MAX_DIMENSION or height > MAX_DIMENSION:
        raise ValueError(
            f"Image dimensions ({width}x{height}) exceed maximum ({MAX_DIMENSION})."
        )

    safe_name = f"{uuid.uuid4().hex}{detected_ext}"
    return data, safe_name


def extract_rgb_array(data: bytes) -> np.ndarray:
    """Read validated image bytes into an RGB numpy array."""
    # Use Pillow for reliable reading.
    img = Image.open(_BytesIO_from_bytes(data)).convert("RGB")
    arr = np.array(img, dtype=np.uint8)
    # Pillow loads as RGB; OpenCV expects BGR. We keep it RGB for consistency
    # with the existing preprocessing code which converts BGR->RGB internally.
    return arr
