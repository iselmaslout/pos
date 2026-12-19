from __future__ import annotations

import importlib
import sys
import types
import unittest


frappe = types.ModuleType("frappe")
sys.modules["frappe"] = frappe
idempotency = importlib.import_module("atlas_pos.services.idempotency")


class IdempotencyTests(unittest.TestCase):
    def test_ledger_key_is_stable_and_scoped(self):
        first = idempotency.checkout_ledger_key(
            request_id="atlas-12345678",
            company="M3alam Store",
            pos_profile="Main POS",
            invoice_doctype="POS Invoice",
        )
        replay = idempotency.checkout_ledger_key(
            request_id="atlas-12345678",
            company="M3alam Store",
            pos_profile="Main POS",
            invoice_doctype="POS Invoice",
        )
        other_profile = idempotency.checkout_ledger_key(
            request_id="atlas-12345678",
            company="M3alam Store",
            pos_profile="Other POS",
            invoice_doctype="POS Invoice",
        )
        self.assertEqual(first, replay)
        self.assertNotEqual(first, other_profile)
        self.assertEqual(len(first), 64)


if __name__ == "__main__":
    unittest.main()
