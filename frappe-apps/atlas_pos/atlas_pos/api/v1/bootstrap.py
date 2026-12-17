from __future__ import annotations

import frappe
from frappe import _

from atlas_pos.services.bootstrap import build_pos_bootstrap


@frappe.whitelist(methods=["GET"])
def get_pos_data(pos_profile: str | None = None) -> dict:
    """Return the permission-scoped catalogue required to start a POS session."""

    user = frappe.session.user
    if not user or user == "Guest":
        frappe.throw(_("Authentication is required."), frappe.AuthenticationError)

    return build_pos_bootstrap(pos_profile=pos_profile, user=user)

