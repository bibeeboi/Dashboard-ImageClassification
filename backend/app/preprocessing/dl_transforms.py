"""Preprocessing untuk model deep learning (CNN, Transfer Learning, LoRA).

Mereplikasi transform yang dipakai saat eksperimen/inference. Penting: pada
saat inference TIDAK ada augmentasi acak (ColorShift, Contrast, Rotate);
hanya resize, center crop, konversi tensor, dan normalisasi pixel.

Dua jenis normalisasi:
    - "0.5"      : dipakai CNN serta Transfer Learning ResNet/VGG (non-LoRA),
                   karena dilatih dengan bobot inisialisasi acak (weights=None).
    - "imagenet" : dipakai model LoRA ResNet/VGG yang memakai bobot pretrained.
"""

from __future__ import annotations

from torchvision import transforms

# Ukuran input model (semua arsitektur DL memakai 128x128).
IMAGE_SIZE = 128

# Normalisasi untuk model non-LoRA (0.5).
MEAN_05 = (0.5, 0.5, 0.5)
STD_05 = (0.5, 0.5, 0.5)

# Normalisasi ImageNet untuk model LoRA.
IMAGENET_MEAN = (0.485, 0.456, 0.406)
IMAGENET_STD = (0.229, 0.224, 0.225)


def get_dl_transform(normalization: str = "0.5"):
    """Membuat transform evaluasi/inference untuk model deep learning.

    normalization: "0.5" (default) atau "imagenet".
    """
    if normalization == "0.5":
        mean, std = MEAN_05, STD_05
    elif normalization == "imagenet":
        mean, std = IMAGENET_MEAN, IMAGENET_STD
    else:
        raise ValueError(f"Normalisasi tidak dikenal: {normalization}")

    return transforms.Compose([
        transforms.Resize(144),
        transforms.CenterCrop(IMAGE_SIZE),
        transforms.ToTensor(),
        transforms.Normalize(mean=mean, std=std),
    ])
