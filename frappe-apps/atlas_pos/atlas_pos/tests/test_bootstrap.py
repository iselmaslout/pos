from __future__ import annotations

import importlib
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
    frappe.get_roles = lambda _user: []
    frappe.whitelist = lambda **_kwargs: lambda function: function
    frappe.throw = lambda message, exception: (_ for _ in ()).throw(exception(message))

    utils = types.ModuleType("frappe.utils")
    utils.flt = lambda value: float(value or 0)
    def getdate(value=None):
        if isinstance(value, date):
            return value
        return date.fromisoformat(value) if value else date.today()

    utils.getdate = getdate

    sys.modules["frappe"] = frappe
    sys.modules["frappe.utils"] = utils
    return frappe


frappe = _install_frappe_stub()
bootstrap_service = importlib.import_module("atlas_pos.services.bootstrap")
access_service = importlib.import_module("atlas_pos.services.access")
bootstrap_api = importlib.import_module("atlas_pos.api.v1.bootstrap")


class BootstrapServiceTests(unittest.TestCase):
    def test_profile_without_user_restrictions_is_available(self):
        profile = SimpleNamespace(applicable_for_users=[])
        self.assertTrue(access_service._profile_allows_user(profile, "cashier@example.com"))

    def test_profile_rejects_unassigned_user(self):
        profile = SimpleNamespace(
            applicable_for_users=[SimpleNamespace(user="other@example.com")]
        )
        self.assertFalse(access_service._profile_allows_user(profile, "cashier@example.com"))

    def test_profile_limits_item_groups_and_exposes_payment_methods(self):
        profile = SimpleNamespace(
            item_groups=[SimpleNamespace(item_group="Snacks")],
            payments=[SimpleNamespace(mode_of_payment="Cash")],
        )
        self.assertTrue(bootstrap_service._profile_allows_item_group(profile, "Snacks"))
        self.assertFalse(bootstrap_service._profile_allows_item_group(profile, "Boissons"))
        self.assertEqual(bootstrap_service._profile_payment_methods(profile), ["Cash"])

    def test_price_selection_ignores_expired_and_future_rows(self):
        rows = [
            {"item_code": "A", "price_list_rate": 12, "valid_from": date(2026, 1, 1), "valid_upto": None},
            {"item_code": "B", "price_list_rate": 9, "valid_from": date(2027, 1, 1), "valid_upto": None},
            {"item_code": "C", "price_list_rate": 7, "valid_from": None, "valid_upto": date(2025, 12, 31)},
        ]
        prices = bootstrap_service._select_active_prices(rows, today=date(2026, 6, 1))
        self.assertEqual(prices, {"A": 12.0})

    def test_guest_cannot_call_bootstrap_api(self):
        original_user = frappe.session.user
        frappe.session.user = "Guest"
        try:
            with self.assertRaises(frappe.AuthenticationError):
                bootstrap_api.get_pos_data()
        finally:
            frappe.session.user = original_user


if __name__ == "__main__":
    unittest.main()

