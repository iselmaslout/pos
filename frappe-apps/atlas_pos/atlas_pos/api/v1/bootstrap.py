from __future__ import annotations

import frappe

from atlas_pos.api.access import require_authenticated_user
from atlas_pos.services.bootstrap import build_pos_bootstrap


@frappe.whitelist(methods=["GET"])
def get_pos_data(pos_profile: str | None = None) -> dict:
    """Return the permission-scoped catalogue required to start a POS session."""

    user = require_authenticated_user()

    data = build_pos_bootstrap(pos_profile=pos_profile, user=user)

    from frappe.sessions import get_csrf_token

    data["csrf_token"] = get_csrf_token()
    return data

