"""Pembangun arsitektur model deep learning (CNN, ResNet, VGG, LoRA).

Arsitektur di sini persis sama dengan yang dipakai saat training:

- CNN           : arsitektur kustom (deepL.ipynb), inisialisasi acak.
- ResNet        : resnet18 dengan fc diganti (deepL.ipynb), inisialisasi acak.
- VGG           : vgg11_bn dengan avgpool + classifier diganti (deepL.ipynb).
- LoRA ResNet   : resnet18 pretrained + head LoRA (deepL_ResNet_LoRA.ipynb).
- LoRA VGG      : vgg11_bn pretrained + head LoRA (deepL_VGG_LoRA.ipynb).

Untuk memuat checkpoint yang sudah diekspor (state_dict), arsitektur dibangun
tanpa bobot pretrained (weights=None), lalu state_dict dari checkpoint dimuat.
Konfigurasi LoRA dibaca dari field ``lora_config`` pada checkpoint, bukan nilai
tebakan.
"""

from __future__ import annotations

import torch
from torch import nn
from torchvision import models

NUM_CLASSES = 2

# Konfigurasi default LoRA (digunakan hanya bila checkpoint tidak menyimpan
# lora_config; pada dataset ini seluruh checkpoint menyimpannya).
DEFAULT_LORA = {"r": 8, "alpha": 16, "lora_dropout": 0.1, "dropout": 0.4}


class CNN(nn.Module):
    """Arsitektur CNN kustom persis seperti deepL.ipynb."""

    def __init__(self, num_classes: int = NUM_CLASSES):
        super().__init__()
        self.features = nn.Sequential(
            nn.Conv2d(3, 32, 3, padding=1), nn.BatchNorm2d(32), nn.ReLU(inplace=True), nn.MaxPool2d(2),
            nn.Conv2d(32, 64, 3, padding=1), nn.BatchNorm2d(64), nn.ReLU(inplace=True), nn.MaxPool2d(2),
            nn.Conv2d(64, 128, 3, padding=1), nn.BatchNorm2d(128), nn.ReLU(inplace=True), nn.MaxPool2d(2),
            nn.AdaptiveAvgPool2d((1, 1)),
        )
        self.classifier = nn.Linear(128, num_classes)

    def forward(self, x):
        return self.classifier(torch.flatten(self.features(x), 1))


def build_resnet(num_classes: int = NUM_CLASSES) -> nn.Module:
    """ResNet18 (non-LoRA) dengan fc diganti, inisialisasi acak (deepL.ipynb)."""
    model = models.resnet18(weights=None)
    model.fc = nn.Linear(model.fc.in_features, num_classes)
    return model


def build_vgg(num_classes: int = NUM_CLASSES) -> nn.Module:
    """VGG11-BN (non-LoRA) dengan avgpool + classifier diganti (deepL.ipynb)."""
    model = models.vgg11_bn(weights=None)
    model.avgpool = nn.AdaptiveAvgPool2d((1, 1))
    model.classifier = nn.Sequential(
        nn.Linear(512, 256), nn.ReLU(inplace=True), nn.Dropout(0.4), nn.Linear(256, num_classes)
    )
    return model


def _make_lora_head(in_features: int, out_features: int, r: int, alpha: int,
                    lora_dropout: float, dropout: float) -> nn.Sequential:
    """Head LoRA: 512 -> 256 (LoRA) -> ReLU -> Dropout -> 256 -> 2.

    merge_weights=False agar state_dict selalu konsisten dengan checkpoint.
    """
    try:
        import loralib as lora_module
    except ImportError:
        # Fallback when loralib is not installed — use plain Linear.
        first = nn.Linear(in_features, out_features)
        return nn.Sequential(first, nn.ReLU(inplace=True), nn.Dropout(dropout),
                             nn.Linear(out_features, NUM_CLASSES))
    
    first = lora_module.Linear(in_features, out_features, r=r, lora_alpha=alpha,
                               lora_dropout=lora_dropout, merge_weights=False)
    return nn.Sequential(first, nn.ReLU(inplace=True), nn.Dropout(dropout),
                         nn.Linear(out_features, NUM_CLASSES))


def build_lora_model(name: str, r: int = DEFAULT_LORA["r"],
                     alpha: int = DEFAULT_LORA["alpha"],
                     lora_dropout: float = DEFAULT_LORA["lora_dropout"],
                     dropout: float = DEFAULT_LORA["dropout"]) -> nn.Module:
    """Membangun model LoRA ResNet atau VGG dengan head LoRA.

    Arsitektur dibangun kosong (weights=None) karena seluruh bobot, termasuk
    backbone, akan ditimpa oleh state_dict dari checkpoint saat load.
    """
    if name in ("ResNet", "ResNet_lora"):
        model = models.resnet18(weights=None)
        model.fc = _make_lora_head(512, 256, r, alpha, lora_dropout, dropout)
    elif name in ("VGG", "VGG_lora"):
        model = models.vgg11_bn(weights=None)
        model.avgpool = nn.AdaptiveAvgPool2d((1, 1))
        model.classifier = _make_lora_head(512, 256, r, alpha, lora_dropout, dropout)
    else:
        raise ValueError(f"Model LoRA tidak dikenal: {name}")
    return model


def build_model(name: str, lora_config: dict | None = None) -> nn.Module:
    """Dispatch pembangunan model berdasarkan nama arsitektur.

    - name CNN / ResNet / VGG  -> arsitektur non-LoRA.
    - name ResNet_lora / VGG_lora (atau lora_config diberikan) -> model LoRA.
    """
    if lora_config is not None or name in ("ResNet_lora", "VGG_lora"):
        arch_name = name.replace("_lora", "") if "_lora" in name else name
        cfg = {**DEFAULT_LORA, **(lora_config or {})}
        return build_lora_model(arch_name, cfg["r"], cfg["alpha"],
                                cfg["lora_dropout"], cfg["dropout"])

    if name == "CNN":
        return CNN(NUM_CLASSES)
    if name == "ResNet":
        return build_resnet(NUM_CLASSES)
    if name == "VGG":
        return build_vgg(NUM_CLASSES)
    raise ValueError(f"Model tidak dikenal: {name}")


def load_checkpoint(model: nn.Module, state_dict, device: torch.device) -> nn.Module:
    """Memuat state_dict ke model dan mengembalikan model dalam mode eval."""
    model.load_state_dict(state_dict)
    return model.to(device).eval()
