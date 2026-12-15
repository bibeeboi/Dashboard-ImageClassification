"""Memory-based model cache with simple dict backend."""

from __future__ import annotations

from typing import Any, Optional


class ModelCache:
    """In-process cache for loaded models keyed by experiment_id.

    No TTL, no serialization — suitable for single-worker deployment.
    On shutdown (e.g. during development), simply discard references.
    """

    def __init__(self) -> None:
        self._cache: dict[str, Any] = {}

    # -- public API -------------------------------------------------- #

    def get(self, key: str) -> Optional[Any]:
        return self._cache.get(key)

    def put(self, key: str, value: Any) -> None:
        self._cache[key] = value

    def invalidate(self, key: str) -> bool:
        """Remove a cached model. Returns True if it existed."""
        return self._cache.pop(key, None) is not None

    def clear(self) -> int:
        n = len(self._cache)
        self._cache.clear()
        return n

    def keys(self) -> list[str]:
        return list(self._cache.keys())

    def count(self) -> int:
        return len(self._cache)

    def stats(self) -> dict[str, int]:
        return {"cached_models": len(self._cache)}
