from __future__ import annotations

from typing import Any

import frappe

from atlas_pos.api.access import require_authenticated_user
from atlas_pos.services.checkout import price_pos_cart, submit_pos_checkout


@frappe.whitelist(methods=["POST"])
def price_cart(payload: dict[str, Any] | str | None = None) -> dict[str, Any]:
    """Rebuild a cart with current ERPNext prices, taxes, stock and rounding."""

    return price_pos_cart(payload=payload or {}, user=require_authenticated_user())


@frappe.whitelist(methods=["POST"])
def submit_checkout(payload: dict[str, Any] | str | None = None) -> dict[str, Any]:
    """Submit a priced cart exactly once as an ERPNext POS Invoice."""

    return submit_pos_checkout(payload=payload or {}, user=require_authenticated_user())
