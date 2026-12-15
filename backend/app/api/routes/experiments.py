"""Experiment listing, detail, and comparison endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Query

from app.schemas.response import ApiEnvelope
from app.services import experiment_service as exp_svc

router = APIRouter()


# GET / — list experiments with optional filters
@router.get("")
async def list_experiments(
    category: str | None = Query(None, description="Filter by category (Classical, CNN, Transfer Learning, LoRA)"),
    architecture: str | None = Query(None, description="Filter by architecture (SVM, CNN, ResNet, VGG, etc.)"),
    data_variant: str | None = Query(None, description="Filter by data variant (Original, Color shift, Contrast, Rotate)"),
    search: str | None = Query(None, description="Search by experiment_id or model_name"),
    page: int = Query(1, ge=1, description="Page number"),
    limit: int = Query(32, ge=1, le=100, description="Items per page"),
):
    result = exp_svc.get_all_experiments(
        category=category,
        architecture=architecture,
        data_variant=data_variant,
        search=search,
        page=page,
        limit=limit,
    )
    return ApiEnvelope.ok(result, "Experiments retrieved successfully")


# GET /best — single best experiment per category (must precede /{experiment_id})
@router.get("/best")
async def best_experiments():
    return ApiEnvelope.ok(
        exp_svc.get_best_experiments_for_dashboard(), "Best models per category"
    )


# GET /meta — static dataset + augmentation info (must precede /{experiment_id})
@router.get("/meta")
async def experiment_meta():
    return ApiEnvelope.ok(exp_svc.get_dashboard_meta(), "Dataset and augmentation info")


# GET /{experiment_id} — full detail
@router.get("/{experiment_id}")
async def get_experiment_detail(experiment_id: str):
    detail = exp_svc.get_experiment_detail(experiment_id)
    if detail is None:
        return ApiEnvelope.error(f"Experiment '{experiment_id}' not found.", data=None)
    return ApiEnvelope.ok(detail, "Experiment detail retrieved")


# POST /compare — compare multiple experiments
@router.post("/compare")
async def compare_experiments(req: dict):
    """Compare metrics between selected experiments."""
    experiment_ids = req.get("experiment_ids", [])
    if not experiment_ids or len(experiment_ids) < 2:
        return ApiEnvelope.error("At least 2 experiment_ids required.", data=None)
    if len(experiment_ids) > 8:
        return ApiEnvelope.error("Maximum 8 experiments allowed in one comparison.", data=None)

    from app.schemas.experiment import CompareRequest
    try:
        compare_req = CompareRequest(experiment_ids=experiment_ids)
    except Exception as exc:
        return ApiEnvelope.error(f"Invalid request body: {exc}", data=None)

    result = exp_svc.compare_experiments(compare_req)
    if not result.get("success"):
        return ApiEnvelope.error(result.get("message", "Comparison failed"), data=result.get("experiments"))
    return ApiEnvelope.ok(result.get("experiments"), "Comparison successful")
