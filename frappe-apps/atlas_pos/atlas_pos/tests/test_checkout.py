from __future__ import annotations

import importlib
import json
import sys
import types
import unittest
from datetime import date
from types import SimpleNamespace


def _install_frappe_stub() -> types.ModuleType:
    frappe = types.ModuleType("frappe")
    frappe._ = lambda message: message
    frappe.session = SimpleNamespace(user="test@example.com")
    frappe.AuthenticationError = type("AuthenticationError", (Exception,), {})
    frappe.PermissionError = type("PermissionError", (Exception,), {})
    frappe.ValidationError = type("ValidationError", (Exception,), {})
    frappe.DuplicateEntryError = type("DuplicateEntryError", (Exception,), {})
    frappe.get_roles = lambda _user: []
    frappe.whitelist = lambda **_kwargs: lambda function: function
    frappe.throw = lambda message, exception=None: (_ for _ in ()).throw(
        (exception or frappe.ValidationError)(message)
    )
    frappe.parse_json = json.loads

    utils = types.ModuleType("frappe.utils")
    utils.flt = lambda value: float(value or 0)
    utils.getdate = lambda value=None: value if isinstance(value, date) else date.today()
    utils.nowdate = lambda: "2026-12-18"

    sys.modules["frappe"] = frappe
    sys.modules["frappe.utils"] = utils
    return frappe


frappe = _install_frappe_stub()
checkout_service = importlib.import_module("atlas_pos.services.checkout")
access_service = importlib.import_module("atlas_pos.services.access")
checkout_api = importlib.import_module("atlas_pos.api.v1.checkout")


class CheckoutServiceTests(unittest.TestCase):
    def test_payload_normalization_aggregates_duplicate_items(self):
        payload = checkout_service._normalize_payload(
            {
                "client_request_id": "atlas-12345678",
                "pos_profile": "Main POS",
                "payment_method": "Cash",
                "expected_total": 19,
                "items": [
                    {"item_code": "QA-DEMO-001", "quantity": 1},
                    {"item_code": "QA-DEMO-001", "quantity": 1},
                ],
            },
            for_submission=True,
        )
        self.assertEqual(payload["items"], {"QA-DEMO-001": 2.0})
        self.assertEqual(payload["expected_total"], 19.0)

    def test_payload_rejects_non_positive_quantity(self):
        with self.assertRaises(frappe.ValidationError):
            checkout_service._normalize_payload(
                {
                    "client_request_id": "atlas-12345678",
                    "pos_profile": "Main POS",
                    "payment_method": "Cash",
                    "items": [{"item_code": "QA-DEMO-001", "quantity": 0}],
                },
                for_submission=True,
            )

    def test_pricing_payload_does_not_accept_or_require_client_prices(self):
        payload = checkout_service._normalize_payload(
            {
                "pos_profile": "Main POS",
                "items": [{"item_code": "QA-DEMO-001", "quantity": 1}],
            },
            for_submission=False,
        )
        self.assertEqual(payload["items"], {"QA-DEMO-001": 1.0})
        self.assertNotIn("expected_total", payload)

    def test_saved_invoice_without_rounding_attribute_uses_grand_total(self):
        invoice = SimpleNamespace(grand_total=9.5, rounded_total=0)
        self.assertEqual(checkout_service._payable_total(invoice), 9.5)

    def test_guest_cannot_submit_a_sale(self):
        original_user = access_service.frappe.session.user
        access_service.frappe.session.user = "Guest"
        try:
            with self.assertRaises(access_service.frappe.AuthenticationError):
                checkout_api.submit_checkout({})
        finally:
            access_service.frappe.session.user = original_user


if __name__ == "__main__":
    unittest.main()
