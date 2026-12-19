from __future__ import annotations

from typing import Any

import frappe
from frappe import _


MANAGER_ROLES = {"Atlas POS Manager", "System Manager"}


def require_authenticated_user() -> str:
    user = frappe.session.user
    if not user or user == "Guest":
        frappe.throw(_("Authentication is required."), frappe.AuthenticationError)
    return user


def authorized_profile(*, pos_profile: str | None, user: str):
    """Resolve one enabled, readable POS Profile assigned to the current user."""

    if pos_profile:
        profile = frappe.get_doc("POS Profile", pos_profile)
        profile.check_permission("read")
        _validate_profile(profile, user)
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


def _validate_profile(profile: Any, user: str) -> None:
    if getattr(profile, "disabled", 0):
        frappe.throw(_("POS Profile {0} is disabled.").format(profile.name), frappe.PermissionError)
    if not _profile_allows_user(profile, user):
        frappe.throw(
            _("You are not assigned to POS Profile {0}.").format(profile.name),
            frappe.PermissionError,
        )


def _profile_allows_user(profile: Any, user: str) -> bool:
    if MANAGER_ROLES.intersection(frappe.get_roles(user)):
        return True
    rows = getattr(profile, "applicable_for_users", None) or []
    if not rows:
        return True
    return any(_row_value(row, "user") in (None, "", user) for row in rows)


def _row_value(row: Any, fieldname: str) -> Any:
    if isinstance(row, dict):
        return row.get(fieldname)
    return getattr(row, fieldname, None)
