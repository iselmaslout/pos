"""Shared authenticated access boundary for Atlas POS RPC endpoints."""

from atlas_pos.services.access import authorized_profile, require_authenticated_user

__all__ = ["authorized_profile", "require_authenticated_user"]
