"""Custom exceptions for the application."""

from __future__ import annotations

from fastapi import HTTPException, status


class ModelNotFoundError(HTTPException):
    """Raised when an experiment/model ID doesn't exist in the registry."""

    def __init__(self, experiment_id: str):
        super().__init__(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Experiment '{experiment_id}' not found.",
        )


class ModelLoadError(HTTPException):
    """Raised when a model fails to load from disk."""

    def __init__(self, experiment_id: str, reason: str):
        super().__init__(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to load model '{experiment_id}': {reason}",
        )


class PredictionError(HTTPException):
    """Raised when inference fails."""

    def __init__(self, experiment_id: str, reason: str):
        super().__init__(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Inference failed for '{experiment_id}': {reason}",
        )


class InvalidImageError(HTTPException):
    """Raised when the uploaded image is invalid."""

    def __init__(self, message: str | None = None):
        msg = message or "Invalid image file. Only JPG and PNG formats are accepted."
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=msg,
        )


class UnsupportedFormatError(HTTPException):
    """Raised when file format is unsupported."""

    def __init__(self):
        super().__init__(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Unsupported media type. Only multipart/form-data with image files is accepted.",
        )


class DatabaseUnavailableError(HTTPException):
    """Raised when Supabase connection is unavailable."""

    def __init__(self):
        super().__init__(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database service is currently unavailable.",
        )
