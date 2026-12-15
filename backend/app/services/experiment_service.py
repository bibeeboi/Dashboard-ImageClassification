"""Experiment service — reads metadata and provides filtering/aggregation."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, List, Optional

from app.core.config import settings
from app.schemas.experiment import (
    CompareMetricItem,
    CompareRequest,
    CompareResponse,
    ExperimentDetail,
    ExperimentBrief,
)
from app.services.model_registry import build_registry, rebuild


# ------------------------------------------------------------------ #
#  Metadata loading                                                  #
# ------------------------------------------------------------------ #

def _load_experiments_json() -> List[Dict]:
    """Load experiments.json from the configured metadata path."""
    meta_path = settings.metadata_path
    if not meta_path.exists():
        return []
    with open(meta_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    experiments = data.get("experiments", [])
    if isinstance(experiments, list):
        return experiments
    return []


# Cache the loaded experiments in module scope.
_experiments_cache: List[Dict] | None = None


def reload_experiments() -> List[Dict]:
    global _experiments_cache
    _experiments_cache = _load_experiments_json()
    return _experiments_cache


def _get_experiments() -> List[Dict]:
    global _experiments_cache
    if _experiments_cache is None:
        _experiments_cache = _load_experiments_json()
    return _experiments_cache


# ------------------------------------------------------------------ #
#  Static dataset / augmentation info                                #
# ------------------------------------------------------------------ #

# One shared GenImage subset is used for every experiment, so this info is
# static. Train/val splits are not recorded in the metadata export — leave
# them as None rather than inventing values. n_test = 2161 (1391 real + 770
# generated) is taken from the evaluation reports.
DATASET_INFO: Dict = {
    "name": "GenImage subset — real vs generated (binary)",
    "n_train": None,
    "n_val": None,
    "n_test": 2161,
    "classes": ["0", "1"],
    "class_labels": {"0": "Real", "1": "Generated"},
}

AUGMENTATION_INFO: Dict[str, str] = {
    "Original": "Tanpa augmentasi",
    "Color shift": "Pergeseran warna (hue/brightness)",
    "Contrast": "Penyesuaian kontras",
    "Rotate": "Rotasi citra",
}

# Order used to present the best model per category.
CATEGORY_ORDER = ["Classical", "CNN", "Transfer Learning", "LoRA"]


# ------------------------------------------------------------------ #
#  Public API                                                        #
# ------------------------------------------------------------------ #

def get_best_experiments_for_dashboard() -> List[Dict]:
    """Return the single best experiment per model category.

    Selection is dynamic: the highest ``metrics.test_accuracy`` wins, falling
    back to macro ``f1`` when accuracy is missing. Results are ordered by
    ``CATEGORY_ORDER``; any extra categories are appended afterwards.
    """
    best_by_category: Dict[str, Dict] = {}
    for exp in _get_experiments():
        category = exp.get("model_category")
        if not category:
            continue
        metrics = exp.get("metrics") or {}
        score = _safe_float(metrics.get("test_accuracy"))
        if score is None:
            score = _safe_float((metrics.get("macro_avg") or {}).get("f1"))

        current = best_by_category.get(category)
        if current is None or (
            score is not None
            and (current["score"] is None or score > current["score"])
        ):
            best_by_category[category] = {"exp": exp, "score": score}

    ordered: List[Dict] = []
    seen: set[str] = set()
    for category in CATEGORY_ORDER:
        entry = best_by_category.get(category)
        if entry is None:
            continue
        ordered.append(ExperimentDetail.from_metadata(entry["exp"]).model_dump())
        seen.add(category)
    for category, entry in best_by_category.items():
        if category not in seen:
            ordered.append(ExperimentDetail.from_metadata(entry["exp"]).model_dump())

    return ordered


def get_dashboard_meta() -> Dict:
    """Return dataset and augmentation info for the dashboard."""
    return {"dataset": DATASET_INFO, "augmentation": AUGMENTATION_INFO}


def get_all_experiments(
    category: Optional[str] = None,
    architecture: Optional[str] = None,
    data_variant: Optional[str] = None,
    search: Optional[str] = None,
    page: int = 1,
    limit: int = 32,
) -> Dict:
    """List experiments with optional filters + pagination."""
    items = _get_experiments()

    # Apply filters.
    if category:
        cat_lower = category.lower()
        items = [e for e in items if cat_lower in e.get("model_category", "").lower()]
    if architecture:
        arch_lower = architecture.lower()
        items = [e for e in items if arch_lower in e.get("architecture", "").lower()]
    if data_variant:
        dv_lower = data_variant.lower()
        items = [e for e in items if dv_lower in e.get("data_variant", "").lower()]
    if search:
        s = search.lower()
        items = [
            e for e in items
            if s in e.get("experiment_id", "").lower()
            or s in e.get("model_name", "").lower()
            or s in e.get("architecture", "").lower()
        ]

    total = len(items)
    start = (page - 1) * limit
    end = start + limit
    paginated = items[start:end]

    briefs = [ExperimentBrief.from_metadata(e).model_dump() for e in paginated]

    return {
        "items": briefs,
        "total": total,
        "page": page,
        "limit": limit,
        "has_more": end < total,
    }


def get_experiment_detail(experiment_id: str) -> Dict | None:
    """Get full detail for one experiment by ID."""
    exp = next(
        (e for e in _get_experiments() if e["experiment_id"] == experiment_id),
        None,
    )
    if exp is None:
        return None
    return ExperimentDetail.from_metadata(exp).model_dump()


def compare_experiments(req: CompareRequest) -> Dict:
    """Compare metrics between selected experiments."""
    experiments = _get_experiments()
    matching = [
        e for e in experiments if e["experiment_id"] in req.experiment_ids
    ]
    if len(matching) < len(req.experiment_ids):
        missing = set(req.experiment_ids) - {e["experiment_id"] for e in matching}
        return {
            "success": False,
            "message": f"Experiments not found: {', '.join(sorted(missing))}",
            "experiments": [],
        }

    result_exps = [CompareMetricItem.from_metadata(e) for e in matching]
    return {
        "success": True,
        "message": "Comparison successful",
        "experiments": [r.model_dump() for r in result_exps],
        "count": len(result_exps),
    }


class CompareMetricItem:
    """Standalone comparison item builder."""

    @staticmethod
    def from_metadata(exp: dict) -> "CompareMetricItem":
        from pydantic import BaseModel
        metrics = exp.get("metrics") or {}
        cm = metrics.get("confusion_matrix")
        if cm and isinstance(cm, list) and len(cm) > 0:
            try:
                cm_int = [[int(v) for v in row] for row in cm]
            except (TypeError, ValueError):
                cm_int = None
        else:
            cm_int = None

        macro = metrics.get("macro_avg") or {}

        class Item(BaseModel):
            experiment_id: str
            model_name: str
            category: str
            architecture: str
            data_variant: str
            test_accuracy: Optional[float] = None
            val_accuracy: Optional[float] = None
            precision: Optional[float] = None
            recall: Optional[float] = None
            f1_score: Optional[float] = None
            confusion_matrix: Optional[List[List[int]]] = None

        return Item(
            experiment_id=exp["experiment_id"],
            model_name=exp["model_name"],
            category=exp["model_category"],
            architecture=exp["architecture"],
            data_variant=exp["data_variant"],
            test_accuracy=_safe_float(metrics.get("test_accuracy")),
            val_accuracy=_safe_float(metrics.get("val_accuracy")),
            precision=_safe_float(macro.get("precision")),
            recall=_safe_float(macro.get("recall")),
            f1_score=_safe_float(macro.get("f1")),
            confusion_matrix=cm_int,
        )


def _safe_float(v) -> Optional[float]:
    if v is None:
        return None
    try:
        return float(v)
    except (TypeError, ValueError):
        return None
