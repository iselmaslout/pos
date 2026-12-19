from __future__ import annotations

import hashlib
from collections.abc import Callable
from typing import Any

import frappe


LEDGER_DOCTYPE = "Atlas Checkout Ledger"


def checkout_ledger_key(
    *, request_id: str, company: str, pos_profile: str, invoice_doctype: str
) -> str:
    value = "\x1f".join((request_id, company, pos_profile, invoice_doctype))
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def run_checkout_once(
    *,
    request_id: str,
    company: str,
    pos_profile: str,
    user: str,
    invoice_doctype: str,
    find_existing: Callable[[], str | None],
    submit: Callable[[], dict[str, Any]],
    load_result: Callable[[str], dict[str, Any]],
) -> dict[str, Any]:
    """Run one checkout per scoped request id, including concurrent callers."""

    key = checkout_ledger_key(
        request_id=request_id,
        company=company,
        pos_profile=pos_profile,
        invoice_doctype=invoice_doctype,
    )

    existing_invoice = find_existing()
    if existing_invoice:
        _upsert_submitted_ledger(
            key=key,
            request_id=request_id,
            company=company,
            pos_profile=pos_profile,
            user=user,
            invoice_doctype=invoice_doctype,
            invoice_name=existing_invoice,
        )
        return _as_replay(load_result(existing_invoice))

    row = frappe.db.get_value(
        LEDGER_DOCTYPE,
        key,
        ["state", "invoice_name"],
        as_dict=True,
        for_update=True,
    )
    if row and row.state == "SUBMITTED" and row.invoice_name:
        return _as_replay(load_result(row.invoice_name))

    if row:
        frappe.db.set_value(
            LEDGER_DOCTYPE,
            key,
            {
                "state": "RECEIVED",
                "invoice_name": None,
                "error_code": None,
                "error_message": None,
                "user": user,
            },
            update_modified=True,
        )
    else:
        try:
            frappe.get_doc(
                {
                    "doctype": LEDGER_DOCTYPE,
                    "ledger_key": key,
                    "request_id": request_id,
                    "state": "RECEIVED",
                    "company": company,
                    "pos_profile": pos_profile,
                    "user": user,
                    "invoice_doctype": invoice_doctype,
                }
            ).insert(ignore_permissions=True)
        except frappe.DuplicateEntryError:
            frappe.db.rollback()
            twin = frappe.db.get_value(
                LEDGER_DOCTYPE,
                key,
                ["state", "invoice_name"],
                as_dict=True,
            )
            if twin and twin.state == "SUBMITTED" and twin.invoice_name:
                return _as_replay(load_result(twin.invoice_name))
            existing_invoice = find_existing()
            if existing_invoice:
                return _as_replay(load_result(existing_invoice))
            frappe.throw("A checkout with this request id is still in progress.")

    try:
        result = submit()
        invoice_name = result["invoice"]
        frappe.db.set_value(
            LEDGER_DOCTYPE,
            key,
            {
                "state": "SUBMITTED",
                "invoice_name": invoice_name,
                "error_code": None,
                "error_message": None,
            },
            update_modified=True,
        )
        return {**result, "replayed": False}
    except Exception as error:
        frappe.db.rollback()
        _record_failure(
            key=key,
            request_id=request_id,
            company=company,
            pos_profile=pos_profile,
            user=user,
            invoice_doctype=invoice_doctype,
            error=error,
        )
        raise


def _upsert_submitted_ledger(
    *,
    key: str,
    request_id: str,
    company: str,
    pos_profile: str,
    user: str,
    invoice_doctype: str,
    invoice_name: str,
) -> None:
    if frappe.db.exists(LEDGER_DOCTYPE, key):
        frappe.db.set_value(
            LEDGER_DOCTYPE,
            key,
            {"state": "SUBMITTED", "invoice_name": invoice_name},
            update_modified=True,
        )
        return
    frappe.get_doc(
        {
            "doctype": LEDGER_DOCTYPE,
            "ledger_key": key,
            "request_id": request_id,
            "state": "SUBMITTED",
            "company": company,
            "pos_profile": pos_profile,
            "user": user,
            "invoice_doctype": invoice_doctype,
            "invoice_name": invoice_name,
        }
    ).insert(ignore_permissions=True)


def _record_failure(
    *,
    key: str,
    request_id: str,
    company: str,
    pos_profile: str,
    user: str,
    invoice_doctype: str,
    error: Exception,
) -> None:
    values = {
        "state": "FAILED",
        "invoice_name": None,
        "error_code": error.__class__.__name__[:140],
        "error_message": str(error)[:500],
        "user": user,
    }
    if frappe.db.exists(LEDGER_DOCTYPE, key):
        frappe.db.set_value(LEDGER_DOCTYPE, key, values, update_modified=True)
    else:
        frappe.get_doc(
            {
                "doctype": LEDGER_DOCTYPE,
                "ledger_key": key,
                "request_id": request_id,
                "company": company,
                "pos_profile": pos_profile,
                "invoice_doctype": invoice_doctype,
                **values,
            }
        ).insert(ignore_permissions=True)
    frappe.db.commit()


def _as_replay(result: dict[str, Any]) -> dict[str, Any]:
    return {**result, "replayed": True}
