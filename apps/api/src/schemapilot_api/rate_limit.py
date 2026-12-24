import time
from collections import deque
from collections.abc import Callable

HOUR_IN_SECONDS = 3600


class HourlyLimit:
    """Caps the requests of all visitors together, which bounds cost even when addresses change.

    The count lives in memory, so each server process has its own.
    """

    def __init__(self, limit: int, now: Callable[[], float] = time.monotonic) -> None:
        self._limit = limit
        self._now = now
        self._accepted: deque[float] = deque()

    def accept(self) -> bool:
        now = self._now()
        while self._accepted and now - self._accepted[0] >= HOUR_IN_SECONDS:
            self._accepted.popleft()
        if len(self._accepted) >= self._limit:
            return False
        self._accepted.append(now)
        return True
