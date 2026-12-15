"""Pydantic schemas for experiment API."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


# ------------------------------------------------------------------ #
#  Request schemas                                                   #
# ------------------------------------------------------------------ #

class CompareRequest(BaseModel):
    """POST /experiments/compare body."""
    experiment_ids: List[str] = Field(
        ..., min_length=2, max_length=8,
        description="List of experiment IDs to compare (min 2, max 8).",
    )


# ------------------------------------------------------------------ #
#  Response schemas — brief list                                     #
# ------------------------------------------------------------------ #

class ExperimentBrief(BaseModel):
    """Compact representation for listing experiments."""
    experiment_id: str
    model_name: str
    model_category: str
    architecture: str
    data_variant: str
    accuracy: Optional[float] = None
    f1_score: Optional[float] = None
    available: bool = True

    @staticmethod
    def from_metadata(exp: dict) -> "ExperimentBrief":
        metrics = exp.get("metrics") or {}
        return ExperimentBrief(
            experiment_id=exp["experiment_id"],
            model_name=exp["model_name"],
            model_category=exp["model_category"],
            architecture=exp["architecture"],
            data_variant=exp["data_variant"],
            accuracy=float(metrics.get("test_accuracy")) if metrics.get("test_accuracy") is not None else None,
            f1_score=(
                float(metrics.get("macro_avg", {}).get("f1"))
                if metrics.get("macro_avg") else None
            ),
            available=True,
        )


# ------------------------------------------------------------------ #
#  Response schemas — detail                                        #
# ------------------------------------------------------------------ #

class ClassMetrics(BaseModel):
    precision: Optional[float] = None
    recall: Optional[float] = None
    f1: Optional[float] = None
    support: Optional[int] = None


class AvgMetrics(BaseModel):
    precision: Optional[float] = None
    recall: Optional[float] = None
    f1: Optional[float] = None


class ExperimentDetail(BaseModel):
    """Full experiment metadata + evaluation results."""
    experiment_id: str
    model_name: str
    model_category: str
    architecture: str
    data_variant: str
    model_format: Optional[str] = None
    input_size: Optional[int] = None
    class_names: List[str] = []
    metrics_source: Optional[str] = None
    metrics_mismatch: Optional[bool] = None
    test_accuracy: Optional[float] = None
    val_accuracy: Optional[float] = None
    best_epoch: Optional[int] = None
    classes: Dict[str, ClassMetrics] = {}
    macro_avg: Optional[AvgMetrics] = None
    weighted_avg: Optional[AvgMetrics] = None
    confusion_matrix: Optional[List[List[int]]] = None
    training_time_seconds: Optional[float] = None
    training_loss: Optional[float] = None
    validation_loss: Optional[float] = None
    checkpoint_test_accuracy: Optional[float] = None
    report_reference: Optional[Dict[str, float]] = None
    lora_config: Optional[Dict[str, Any]] = None
    available: bool = True

    @staticmethod
    def from_metadata(exp: dict) -> "ExperimentDetail":
        metrics = exp.get("metrics") or {}
        cm = metrics.get("confusion_matrix")
        if cm is not None and len(cm) > 0 and isinstance(cm[0], list):
            cm_int = [[int(v) for v in row] for row in cm]
        else:
            cm_int = None

        classes_raw = metrics.get("classes", {})
        classes_out: Dict[str, ClassMetrics] = {}
        for cls_name, c in classes_raw.items():
            if isinstance(c, dict):
                classes_out[cls_name] = ClassMetrics(
                    precision=_safe_float(c.get("precision")),
                    recall=_safe_float(c.get("recall")),
                    f1=_safe_float(c.get("f1")),
                    support=c.get("support"),
                )

        macro_raw = metrics.get("macro_avg") or {}
        macro = AvgMetrics(
            precision=_safe_float(macro_raw.get("precision")),
            recall=_safe_float(macro_raw.get("recall")),
            f1=_safe_float(macro_raw.get("f1")),
        ) if macro_raw.get("precision") is not None or macro_raw.get("f1") is not None else None

        weighted_raw = metrics.get("weighted_avg") or {}
        weighted = AvgMetrics(
            precision=_safe_float(weighted_raw.get("precision")),
            recall=_safe_float(weighted_raw.get("recall")),
            f1=_safe_float(weighted_raw.get("f1")),
        ) if weighted_raw.get("precision") is not None or weighted_raw.get("f1") is not None else None

        # Load additional checkpoint metadata for DL models.
        lora_cfg = _load_lora_config(exp)

        return ExperimentDetail(
            experiment_id=exp["experiment_id"],
            model_name=exp["model_name"],
            model_category=exp["model_category"],
            architecture=exp["architecture"],
            data_variant=exp["data_variant"],
            model_format=exp.get("file_format"),
            input_size=exp.get("input_size"),
            class_names=exp.get("class_names", ["0", "1"]),
            metrics_source=exp.get("metrics_source"),
            metrics_mismatch=exp.get("metrics_mismatch"),
            test_accuracy=_safe_float(metrics.get("test_accuracy")),
            val_accuracy=_safe_float(metrics.get("val_accuracy")),
            best_epoch=metrics.get("best_epoch"),
            classes=classes_out,
            macro_avg=macro,
            weighted_avg=weighted,
            confusion_matrix=cm_int,
            training_time_seconds=_safe_float(metrics.get("training_time_seconds")),
            training_loss=_safe_float(metrics.get("training_loss")),
            validation_loss=_safe_float(metrics.get("validation_loss")),
            checkpoint_test_accuracy=_safe_float(metrics.get("checkpoint_test_accuracy")),
            report_reference=_map_if_dict(metrics.get("report_reference")),
            lora_config=lora_cfg,
            available=True,
        )


def _safe_float(v: Any) -> Optional[float]:
    if v is None:
        return None
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def _map_if_dict(v: Any) -> Optional[Dict[str, float]]:
    if not isinstance(v, dict):
        return None
    return {k: _safe_float(val) for k, val in v.items()}


def _load_lora_config(exp: dict) -> Optional[Dict[str, Any]]:
    """Extract LoRA config from experiment metadata."""
    lora = exp.get("lora_config")
    if lora and isinstance(lora, dict):
        return lora
    # Try to get from lora_config stored at root level
    return None


# ------------------------------------------------------------------ #
#  Comparison response                                               #
# ------------------------------------------------------------------ #

class CompareMetricItem(BaseModel):
    """Single metric value for one experiment in comparison."""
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


class CompareResponse(BaseModel):
    experiments: List[CompareMetricItem]
    count: int
