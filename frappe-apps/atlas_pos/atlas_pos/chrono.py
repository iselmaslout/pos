from __future__ import annotations

from collections.abc import Callable
from functools import wraps
from time import perf_counter
from typing import Any

import frappe


def chrono(label: str) -> Callable:
    """Log install and migration step duration without retaining process state."""

    def decorator(function: Callable) -> Callable:
        @wraps(function)
        def wrapped(*args: Any, **kwargs: Any) -> Any:
            started = perf_counter()
            try:
                return function(*args, **kwargs)
            finally:
                frappe.logger("atlas_pos.migrate").info(
                    "%s completed in %.3fs", label, perf_counter() - started
                )

        return wrapped

    return decorator
