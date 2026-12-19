from __future__ import annotations

import re
from typing import Any

import frappe
from frappe import _
from frappe.utils import flt, nowdate

from atlas_pos.services.access import authorized_profile
from atlas_pos.services.bootstrap import (
    _get_items,
    _get_prices,
    _get_stock,
    _profile_allows_item_group,
    _profile_payment_methods,
)
from atlas_pos.services.idempotency import run_checkout_once

MAX_CART_LINES = 100
MAX_QUANTITY = 10000
REQUEST_ID_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{7,63}$")


def price_pos_cart(*, payload: dict[str, Any] | str, user: str) -> dict[str, Any]:
    sale = _normalize_payload(payload, for_submission=False)
    profile = authorized_profile(pos_profile=sale["pos_profile"], user=user)
    customer = _authorized_customer(sale["customer"], profile)
    invoice = _build_invoice(sale=sale, profile=profile, customer=customer)
    return _serialize_quote(invoice, profile)


def submit_pos_checkout(*, payload: dict[str, Any] | str, user: str) -> dict[str, Any]:
    sale = _normalize_payload(payload, for_submission=True)
    profile = authorized_profile(pos_profile=sale["pos_profile"], user=user)
    customer = _authorized_customer(sale["customer"], profile)
    payment_methods = _profile_payment_methods(profile)
    if sale["payment_method"] not in payment_methods:
        frappe.throw(
            _("Payment method {0} is not allowed for POS Profile {1}.").format(
                sale["payment_method"], profile.name
            )
        )

    def find_existing() -> str | None:
        return frappe.db.get_value(
            "POS Invoice",
            {
                "company": profile.company,
                "pos_profile": profile.name,
                "atlas_client_request_id": sale["client_request_id"],
                "docstatus": 1,
            },
            "name",
        )

    def submit() -> dict[str, Any]:
        invoice = _build_invoice(sale=sale, profile=profile, customer=customer)
        payable_total = _payable_total(invoice)
        if abs(payable_total - sale["expected_total"]) > 0.01:
            frappe.throw(
                _("The cart total changed from {0} to {1}. Price the cart again.").format(
                    sale["expected_total"], payable_total
                )
            )

        invoice.atlas_client_request_id = sale["client_request_id"]
        invoice.po_no = sale["client_request_id"]
        invoice.po_date = nowdate()
        invoice.set("payments", [])
        invoice.append(
            "payments",
            {
                "mode_of_payment": sale["payment_method"],
                "amount": payable_total,
                "default": 1,
            },
        )
        invoice.insert()
        invoice.submit()
        return _serialize_invoice(invoice)

    return run_checkout_once(
        request_id=sale["client_request_id"],
        company=profile.company,
        pos_profile=profile.name,
        user=user,
        invoice_doctype="POS Invoice",
        find_existing=find_existing,
        submit=submit,
        load_result=lambda name: _serialize_invoice(frappe.get_doc("POS Invoice", name)),
    )


def _normalize_payload(
    payload: dict[str, Any] | str, *, for_submission: bool
) -> dict[str, Any]:
    if isinstance(payload, str):
        payload = frappe.parse_json(payload)
    if not isinstance(payload, dict):
        frappe.throw(_("The checkout payload must be an object."))

    pos_profile = str(payload.get("pos_profile") or "").strip()
    if not pos_profile:
        frappe.throw(_("POS Profile is required."))

    raw_items = payload.get("items")
    if not isinstance(raw_items, list) or not raw_items or len(raw_items) > MAX_CART_LINES:
        frappe.throw(_("The cart must contain between 1 and {0} lines.").format(MAX_CART_LINES))

    items: dict[str, float] = {}
    for row in raw_items:
        if not isinstance(row, dict):
            frappe.throw(_("Each cart line must be an object."))
        item_code = str(row.get("item_code") or "").strip()
        quantity = flt(row.get("quantity"))
        if not item_code or quantity <= 0 or quantity > MAX_QUANTITY:
            frappe.throw(_("Each cart line requires a valid item and positive quantity."))
        items[item_code] = items.get(item_code, 0) + quantity

    normalized = {
        "pos_profile": pos_profile,
        "customer": str(payload.get("customer") or "").strip() or None,
        "items": items,
    }
    if not for_submission:
        return normalized

    request_id = str(payload.get("client_request_id") or "").strip()
    payment_method = str(payload.get("payment_method") or "").strip()
    expected_total = payload.get("expected_total")
    if not REQUEST_ID_PATTERN.fullmatch(request_id):
        frappe.throw(_("The client request id is invalid."))
    if not payment_method or expected_total is None:
        frappe.throw(_("Payment method and priced cart total are required."))
    return {
        **normalized,
        "client_request_id": request_id,
        "payment_method": payment_method,
        "expected_total": flt(expected_total),
    }


def _authorized_customer(customer: str | None, profile: Any) -> str:
    customer = customer or getattr(profile, "customer", None)
    if not customer:
        frappe.throw(_("A customer is required for this sale."))
    frappe.get_doc("Customer", customer).check_permission("read")
    return customer


def _build_invoice(*, sale: dict[str, Any], profile: Any, customer: str):
    item_rows = {
        row["item_code"]: row
        for row in _get_items()
        if _profile_allows_item_group(profile, row["item_group"])
    }
    item_codes = list(sale["items"])
    prices = _get_prices(profile.selling_price_list, item_codes)
    stock = _get_stock(profile.warehouse, item_codes)
    invoice_items = []

    for item_code, quantity in sale["items"].items():
        if item_code not in item_rows:
            frappe.throw(_("Item {0} is not available in this POS Profile.").format(item_code))
        if item_code not in prices:
            frappe.throw(_("Item {0} has no active selling price.").format(item_code))
        available = flt(stock.get(item_code))
        if quantity > available:
            frappe.throw(
                _("Only {0} units of {1} are available in {2}.").format(
                    available, item_code, profile.warehouse
                )
            )
        rate = flt(prices[item_code])
        invoice_items.append(
            {
                "item_code": item_code,
                "qty": quantity,
                "rate": rate,
                "price_list_rate": rate,
                "warehouse": profile.warehouse,
            }
        )

    invoice = frappe.new_doc("POS Invoice")
    invoice.update(
        {
            "company": profile.company,
            "customer": customer,
            "pos_profile": profile.name,
            "is_pos": 1,
            "update_stock": 1,
            "posting_date": nowdate(),
            "currency": profile.currency,
            "selling_price_list": profile.selling_price_list,
            "set_warehouse": profile.warehouse,
            "items": invoice_items,
        }
    )
    invoice.set_missing_values()
    invoice.disable_rounded_total = getattr(profile, "disable_rounded_total", 0)
    invoice.calculate_taxes_and_totals()
    return invoice


def _serialize_quote(invoice: Any, profile: Any) -> dict[str, Any]:
    return {
        "schema_version": 1,
        "company": invoice.company,
        "customer": invoice.customer,
        "pos_profile": invoice.pos_profile,
        "currency": invoice.currency,
        "net_total": flt(invoice.net_total),
        "tax_total": flt(invoice.total_taxes_and_charges),
        "grand_total": _payable_total(invoice),
        "payment_methods": _profile_payment_methods(profile),
        "items": _serialize_items(invoice),
    }


def _serialize_invoice(invoice: Any) -> dict[str, Any]:
    return {
        "schema_version": 1,
        "invoice": invoice.name,
        "docstatus": invoice.docstatus,
        "posting_date": str(invoice.posting_date),
        "customer": invoice.customer,
        "pos_profile": invoice.pos_profile,
        "currency": invoice.currency,
        "grand_total": _payable_total(invoice),
        "payment_method": invoice.payments[0].mode_of_payment if invoice.payments else None,
        "items": _serialize_items(invoice),
    }


def _serialize_items(invoice: Any) -> list[dict[str, Any]]:
    return [
        {
            "item_code": row.item_code,
            "name": row.item_name,
            "quantity": flt(row.qty),
            "rate": flt(row.rate),
            "amount": flt(row.amount),
        }
        for row in invoice.items
    ]


def _payable_total(invoice: Any) -> float:
    if getattr(invoice, "disable_rounded_total", 0) or not flt(
        getattr(invoice, "rounded_total", 0)
    ):
        return flt(invoice.grand_total)
    return flt(invoice.rounded_total or invoice.grand_total)
