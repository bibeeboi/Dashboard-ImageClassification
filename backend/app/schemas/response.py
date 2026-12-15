"""Generic response wrappers."""

from __future__ import annotations

from typing import Any, Dict, Generic, List, Optional, TypeVar

from pydantic import BaseModel

T = TypeVar("T")


class ApiEnvelope(BaseModel, Generic[T]):
    """Standard envelope for all API responses."""
    success: bool = True
    message: str = "OK"
    data: T | None = None
    errors: List[str] | None = None

    @classmethod
    def ok(cls, data: T, message: str = "OK") -> "ApiEnvelope[T]":
        return cls(success=True, message=message, data=data)

    @classmethod
    def error(
        cls,
        message: str,
        errors: List[str] | None = None,
        data: T | None = None,
    ) -> "ApiEnvelope[T]":
        return cls(success=False, message=message, data=data, errors=errors)


class PaginatedResponse(BaseModel, Generic[T]):
    """Wrapped list with pagination info."""
    items: List[T]
    total: int
    page: int
    limit: int
    has_more: bool
