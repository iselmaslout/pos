from __future__ import annotations

import frappe

from atlas_pos.chrono import chrono
from atlas_pos.customizations import ensure_customizations


APP_ROLES = (
    ("Atlas POS Cashier", 0),
    ("Atlas POS Manager", 1),
)


def after_install() -> None:
    after_migrate()


def after_migrate() -> None:
    ensure_roles()
    ensure_invoice_fields()


@chrono("roles")
def ensure_roles() -> None:
    for role_name, desk_access in APP_ROLES:
        if frappe.db.exists("Role", role_name):
            continue
        frappe.get_doc(
            {
                "doctype": "Role",
                "role_name": role_name,
                "desk_access": desk_access,
            }
        ).insert(ignore_permissions=True)


@chrono("invoice custom fields")
def ensure_invoice_fields() -> None:
    ensure_customizations({"POS Invoice"})
