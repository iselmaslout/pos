from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from frappe.custom.doctype.custom_field.custom_field import create_custom_fields


CUSTOM_FIELDS_PATH = Path(__file__).with_name("custom_fields.json")


def ensure_customizations(doctypes: set[str] | None = None) -> None:
    definitions: dict[str, list[dict[str, Any]]] = json.loads(
        CUSTOM_FIELDS_PATH.read_text(encoding="utf-8")
    )
    if doctypes is not None:
        definitions = {
            doctype: fields
            for doctype, fields in definitions.items()
            if doctype in doctypes
        }
    if definitions:
        create_custom_fields(definitions, update=True)
