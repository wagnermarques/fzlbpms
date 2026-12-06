"""Process-wide minimum interval between calls (thread-safe).

Nominatim's usage policy allows at most 1 request per second. FastAPI runs
sync endpoints in a thread pool, so the limit must hold across threads: every
caller waits for its own slot. One uvicorn worker = one process = one limiter.
"""
from __future__ import annotations

import threading
import time
from typing import Callable


class MinIntervalLimiter:
    def __init__(self, interval_s: float, clock: Callable[[], float] = time.monotonic,
                 sleep: Callable[[float], None] = time.sleep):
        self.interval_s = interval_s
        self._clock = clock
        self._sleep = sleep
        self._lock = threading.Lock()
        self._next_slot = 0.0

    def wait(self) -> None:
        """Block until this caller may send its request."""
        with self._lock:
            now = self._clock()
            slot = max(now, self._next_slot)
            self._next_slot = slot + self.interval_s
        delay = slot - now
        if delay > 0:
            self._sleep(delay)
