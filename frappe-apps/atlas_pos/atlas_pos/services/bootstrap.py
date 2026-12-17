from __future__ import annotations

from collections.abc import Iterable
from datetime import date
from typing import Any

import frappe
from frappe import _
from frappe.utils import flt, getdate


def build_pos_bootstrap(*, pos_profile: str | None, user: str) -> dict[str, Any]:
    """Assemble a tenant-scoped POS bootstrap response from ERPNext documents."""

    profile = _resolve_pos_profile(pos_profile=pos_profile, user=user)
    item_rows = _get_items()
    item_codes = [row["item_code"] for row in item_rows]
    prices = _get_prices(profile.selling_price_list, item_codes)
    stock = _get_stock(profile.warehouse, item_codes)
    groups = _get_item_groups(row["item_group"] for row in item_rows)
    currency = profile.currency or frappe.get_cached_value(
        "Company", profile.company, "default_currency"
    )

    products = [
        {
            "id": row["name"],
            "item_code": row["item_code"],
            "name": row["item_name"],
            "item_group": row["item_group"],
            "stock_uom": row["stock_uom"],
            "image": row.get("image"),
            "price": prices.get(row["item_code"]),
            "actual_qty": stock.get(row["item_code"], 0.0),
            "available_for_sale": row["item_code"] in prices,
        }
        for row in item_rows
    ]

    return {
        "schema_version": 1,
        "profile": {
            "name": profile.name,
            "company": profile.company,
            "warehouse": profile.warehouse,
            "selling_price_list": profile.selling_price_list,
            "currency": currency,
            "customer": getattr(profile, "customer", None),
        },
        "categories": groups,
        "products": products,
    }


def _resolve_pos_profile(*, pos_profile: str | None, user: str):
    if pos_profile:
        profile = frappe.get_doc("POS Profile", pos_profile)
        profile.check_permission("read")
        if not _profile_allows_user(profile, user):
            frappe.throw(
                _("You are not assigned to POS Profile {0}.").format(pos_profile),
                frappe.PermissionError,
            )
        return profile

    names = frappe.get_list(
        "POS Profile",
        filters={"disabled": 0},
        pluck="name",
        order_by="modified desc",
        limit_page_length=50,
    )
    for name in names:
        profile = frappe.get_doc("POS Profile", name)
        if _profile_allows_user(profile, user):
            return profile

    frappe.throw(_("No permitted POS Profile is available for this user."), frappe.PermissionError)


def _profile_allows_user(profile: Any, user: str) -> bool:
    rows = getattr(profile, "applicable_for_users", None) or []
    if not rows:
        return True
    return any(_row_value(row, "user") == user for row in rows)


def _get_items() -> list[dict[str, Any]]:
    return frappe.get_list(
        "Item",
        filters={"disabled": 0, "is_sales_item": 1, "has_variants": 0},
        fields=[
            "name",
            "item_code",
            "item_name",
            "item_group",
            "stock_uom",
            "image",
        ],
        order_by="item_name asc",
        limit_page_length=5000,
    )


def _get_prices(price_list: str, item_codes: list[str]) -> dict[str, float]:
    if not price_list or not item_codes:
        return {}

    rows = frappe.get_all(
        "Item Price",
        filters={
            "price_list": price_list,
            "selling": 1,
            "item_code": ["in", item_codes],
        },
        fields=["item_code", "price_list_rate", "valid_from", "valid_upto"],
        order_by="valid_from desc, modified desc",
    )
    return _select_active_prices(rows, today=getdate())


def _select_active_prices(rows: Iterable[Any], *, today: date) -> dict[str, float]:
    selected: dict[str, float] = {}
    for row in rows:
        item_code = _row_value(row, "item_code")
        if not item_code or item_code in selected:
            continue

        valid_from = _optional_date(_row_value(row, "valid_from"))
        valid_upto = _optional_date(_row_value(row, "valid_upto"))
        if valid_from and valid_from > today:
            continue
        if valid_upto and valid_upto < today:
            continue
        selected[item_code] = flt(_row_value(row, "price_list_rate"))
    return selected


def _get_stock(warehouse: str, item_codes: list[str]) -> dict[str, float]:
    if not warehouse or not item_codes:
        return {}

    rows = frappe.get_all(
        "Bin",
        filters={"warehouse": warehouse, "item_code": ["in", item_codes]},
        fields=["item_code", "actual_qty"],
    )
    return {
        row["item_code"]: flt(row["actual_qty"])
        for row in rows
        if row.get("item_code")
    }


def _get_item_groups(group_names: Iterable[str]) -> list[dict[str, Any]]:
    names = sorted({name for name in group_names if name})
    if not names:
        return []

    rows = frappe.get_all(
        "Item Group",
        filters={"name": ["in", names]},
        fields=["name", "item_group_name", "parent_item_group"],
        order_by="item_group_name asc",
    )
    return [
        {
            "id": row["name"],
            "name": row.get("item_group_name") or row["name"],
            "parent": row.get("parent_item_group"),
        }
        for row in rows
    ]


def _optional_date(value: Any) -> date | None:
    return getdate(value) if value else None


def _row_value(row: Any, fieldname: str) -> Any:
    if isinstance(row, dict):
        return row.get(fieldname)
    return getattr(row, fieldname, None)

