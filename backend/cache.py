from __future__ import annotations

import asyncio
import time
from typing import Any, Awaitable, Callable, Hashable, TypeVar

T = TypeVar("T")


class AsyncTTLCache:
    """Tiny in-process TTL cache with single-flight fetches per key."""

    def __init__(self) -> None:
        self._store: dict[Hashable, tuple[float, Any]] = {}
        self._locks: dict[Hashable, asyncio.Lock] = {}

    def _lock_for(self, key: Hashable) -> asyncio.Lock:
        lock = self._locks.get(key)
        if lock is None:
            lock = asyncio.Lock()
            self._locks[key] = lock
        return lock

    async def get_or_set(
        self,
        key: Hashable,
        ttl_seconds: float,
        factory: Callable[[], Awaitable[T]],
    ) -> T:
        now = time.monotonic()
        hit = self._store.get(key)
        if hit is not None and hit[0] > now:
            return hit[1]

        async with self._lock_for(key):
            now = time.monotonic()
            hit = self._store.get(key)
            if hit is not None and hit[0] > now:
                return hit[1]
            value = await factory()
            self._store[key] = (now + ttl_seconds, value)
            return value

    def clear(self) -> None:
        self._store.clear()
