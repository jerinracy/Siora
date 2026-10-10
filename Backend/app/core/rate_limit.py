import time
from collections import defaultdict

from fastapi import HTTPException, Request, status

from app.core.config import settings


class RateLimiter:
    """Simple in-memory sliding-window rate limiter keyed by client IP.

    Suitable for a single-process deployment. For multi-worker or
    distributed setups, swap the backing store for Redis.
    """

    def __init__(self, max_requests: int, window_seconds: int):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, list[float]] = defaultdict(list)

    def __call__(self, request: Request) -> None:
        if not settings.rate_limit_enabled:
            return

        now = time.monotonic()
        key = request.client.host if request.client else "unknown"
        recent = [t for t in self._hits[key] if now - t < self.window_seconds]

        if len(recent) >= self.max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests, please try again later",
            )

        recent.append(now)
        self._hits[key] = recent


class KeyedRateLimiter:
    """In-memory sliding-window limiter keyed by an arbitrary string."""

    def __init__(self, max_requests: int, window_seconds: int):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, list[float]] = defaultdict(list)

    def allow(self, key: str) -> bool:
        if not settings.rate_limit_enabled:
            return True

        now = time.monotonic()
        recent = [t for t in self._hits[key] if now - t < self.window_seconds]
        if len(recent) >= self.max_requests:
            self._hits[key] = recent
            return False

        recent.append(now)
        self._hits[key] = recent
        return True


login_rate_limiter = RateLimiter(max_requests=20, window_seconds=60)
register_rate_limiter = RateLimiter(max_requests=10, window_seconds=60)
resend_verification_limiter = KeyedRateLimiter(max_requests=1, window_seconds=60)
password_reset_limiter = KeyedRateLimiter(max_requests=1, window_seconds=60)
