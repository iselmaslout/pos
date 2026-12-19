from atlas_pos.setup.lifecycle import ensure_invoice_fields, ensure_roles


def execute() -> None:
    ensure_roles()
    ensure_invoice_fields()
