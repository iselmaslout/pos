from __future__ import annotations

from datetime import date
from typing import Any

import frappe
from frappe.utils.nestedset import get_root_of


COMPANY = "M3alam Store"
COMPANY_ABBR = "MS"
COUNTRY = "Morocco"
CURRENCY = "MAD"
WAREHOUSE_NAME = "Main Store"
WAREHOUSE = f"{WAREHOUSE_NAME} - {COMPANY_ABBR}"
CUSTOMER = "Walk-in Customer"
POS_PROFILE = "Main POS"
SELLING_PRICE_LIST = "Standard Selling"

CATEGORIES = ("Boissons", "Snacks", "Épicerie", "Hygiène", "Maison")

PRODUCTS: tuple[dict[str, Any], ...] = (
    {"item_code": "QA-DEMO-001", "barcode": "9900000000103", "item_name": "Lait UHT 1 L", "item_group": "Boissons", "price": 9.50, "cost": 7.20, "stock": 30},
    {"item_code": "QA-DEMO-002", "barcode": "9900000000110", "item_name": "Jus orange 1 L", "item_group": "Boissons", "price": 12.00, "cost": 8.50, "stock": 25},
    {"item_code": "QA-DEMO-003", "barcode": "9900000000127", "item_name": "Eau gazeuse 1 L", "item_group": "Boissons", "price": 5.00, "cost": 3.20, "stock": 40},
    {"item_code": "QA-DEMO-004", "barcode": "9900000000134", "item_name": "Chips salées 100 g", "item_group": "Snacks", "price": 8.00, "cost": 5.00, "stock": 35},
    {"item_code": "QA-DEMO-005", "barcode": "9900000000141", "item_name": "Chocolat 100 g", "item_group": "Snacks", "price": 12.50, "cost": 8.00, "stock": 20},
    {"item_code": "QA-DEMO-006", "barcode": "9900000000158", "item_name": "Pâtes 500 g", "item_group": "Épicerie", "price": 11.00, "cost": 7.00, "stock": 50},
    {"item_code": "QA-DEMO-007", "barcode": "9900000000165", "item_name": "Riz 1 kg", "item_group": "Épicerie", "price": 18.00, "cost": 13.00, "stock": 40},
    {"item_code": "QA-DEMO-008", "barcode": "9900000000172", "item_name": "Huile 1 L", "item_group": "Épicerie", "price": 20.00, "cost": 16.00, "stock": 30},
    {"item_code": "QA-DEMO-009", "barcode": "9900000000189", "item_name": "Shampoing 250 ml", "item_group": "Hygiène", "price": 25.00, "cost": 17.00, "stock": 18},
    {"item_code": "QA-DEMO-010", "barcode": "9900000000196", "item_name": "Dentifrice 75 ml", "item_group": "Hygiène", "price": 16.00, "cost": 10.00, "stock": 24},
    {"item_code": "QA-DEMO-011", "barcode": "9900000000202", "item_name": "Papier toilette x4", "item_group": "Maison", "price": 22.00, "cost": 15.00, "stock": 20},
    {"item_code": "QA-DEMO-012", "barcode": "9900000000219", "item_name": "Piles AA x4", "item_group": "Maison", "price": 30.00, "cost": 20.00, "stock": 15},
)


def run() -> dict[str, Any]:
    """Create a repeatable local ERPNext dataset for Atlas POS development."""

    frappe.set_user("Administrator")
    _complete_setup()
    _ensure_item_groups()
    _ensure_warehouse()
    _ensure_customer()
    _ensure_items_and_prices()
    _ensure_opening_stock()
    _ensure_pos_profile()
    _ensure_pos_opening_entry()
    frappe.db.commit()

    return {
        "company": COMPANY,
        "warehouse": WAREHOUSE,
        "customer": CUSTOMER,
        "pos_profile": POS_PROFILE,
        "products": len(PRODUCTS),
    }


def _complete_setup() -> None:
    if not frappe.is_setup_complete():
        from frappe.desk.page.setup_wizard.setup_wizard import setup_complete

        year = date.today().year
        result = setup_complete(
            {
                "language": "English",
                "country": COUNTRY,
                "timezone": "Africa/Casablanca",
                "currency": CURRENCY,
                "enable_telemetry": 0,
                "company_name": COMPANY,
                "company_abbr": COMPANY_ABBR,
                "fy_start_date": f"{year}-01-01",
                "fy_end_date": f"{year}-12-31",
                "chart_of_accounts": "Standard",
                "domain": "Retail",
                "bank_account": "",
            }
        )
        if result and result.get("status") != "ok":
            frappe.throw(f"ERPNext setup did not complete: {result}")

    frappe.db.set_single_value("Global Defaults", "disable_rounded_total", 1)


def _ensure_item_groups() -> None:
    parent = get_root_of("Item Group")
    for name in CATEGORIES:
        if frappe.db.exists("Item Group", name):
            continue
        frappe.get_doc(
            {
                "doctype": "Item Group",
                "item_group_name": name,
                "parent_item_group": parent,
                "is_group": 0,
            }
        ).insert(ignore_permissions=True)


def _ensure_warehouse() -> None:
    if frappe.db.exists("Warehouse", WAREHOUSE):
        return
    frappe.get_doc(
        {
            "doctype": "Warehouse",
            "warehouse_name": WAREHOUSE_NAME,
            "company": COMPANY,
            "parent_warehouse": f"All Warehouses - {COMPANY_ABBR}",
            "is_group": 0,
        }
    ).insert(ignore_permissions=True)


def _ensure_customer() -> None:
    if frappe.db.exists("Customer", CUSTOMER):
        return
    frappe.get_doc(
        {
            "doctype": "Customer",
            "customer_name": CUSTOMER,
            "customer_type": "Individual",
            "customer_group": "Individual",
            "territory": COUNTRY,
        }
    ).insert(ignore_permissions=True)


def _ensure_items_and_prices() -> None:
    for product in PRODUCTS:
        item_code = product["item_code"]
        if not frappe.db.exists("Item", item_code):
            frappe.get_doc(
                {
                    "doctype": "Item",
                    "item_code": item_code,
                    "item_name": product["item_name"],
                    "description": f"Atlas POS demo item: {product['item_name']}",
                    "item_group": product["item_group"],
                    "stock_uom": "Nos",
                    "is_stock_item": 1,
                    "is_sales_item": 1,
                    "is_purchase_item": 1,
                    "standard_rate": product["cost"],
                    "barcodes": [{"barcode": product["barcode"]}],
                }
            ).insert(ignore_permissions=True)

        filters = {
            "item_code": item_code,
            "price_list": SELLING_PRICE_LIST,
            "uom": "Nos",
        }
        price_name = frappe.db.exists("Item Price", filters)
        if price_name:
            price = frappe.get_doc("Item Price", price_name)
            if price.price_list_rate != product["price"]:
                price.price_list_rate = product["price"]
                price.save(ignore_permissions=True)
        else:
            frappe.get_doc(
                {
                    "doctype": "Item Price",
                    **filters,
                    "currency": CURRENCY,
                    "selling": 1,
                    "price_list_rate": product["price"],
                }
            ).insert(ignore_permissions=True)


def _ensure_opening_stock() -> None:
    items = []
    for product in PRODUCTS:
        current = frappe.db.get_value(
            "Bin",
            {"item_code": product["item_code"], "warehouse": WAREHOUSE},
            "actual_qty",
        ) or 0
        difference = product["stock"] - current
        if difference > 0:
            items.append(
                {
                    "item_code": product["item_code"],
                    "qty": difference,
                    "basic_rate": product["cost"],
                    "t_warehouse": WAREHOUSE,
                }
            )

    if not items:
        return

    entry = frappe.get_doc(
        {
            "doctype": "Stock Entry",
            "stock_entry_type": "Material Receipt",
            "purpose": "Material Receipt",
            "company": COMPANY,
            "to_warehouse": WAREHOUSE,
            "items": items,
            "remarks": "Atlas POS repeatable demo opening stock",
        }
    )
    entry.flags.ignore_permissions = True
    entry.insert()
    entry.submit()


def _ensure_pos_profile() -> None:
    if frappe.db.exists("POS Profile", POS_PROFILE):
        profile = frappe.get_doc("POS Profile", POS_PROFILE)
        if not profile.disable_rounded_total:
            profile.disable_rounded_total = 1
            profile.save(ignore_permissions=True)
        return

    company = frappe.get_doc("Company", COMPANY)
    cash_account = _get_cash_account()
    _ensure_cash_payment_account(cash_account)

    profile = frappe.get_doc(
        {
            "doctype": "POS Profile",
            "name": POS_PROFILE,
            "company": COMPANY,
            "customer": CUSTOMER,
            "warehouse": WAREHOUSE,
            "currency": CURRENCY,
            "selling_price_list": SELLING_PRICE_LIST,
            "write_off_account": company.round_off_account,
            "write_off_cost_center": company.cost_center,
            "cost_center": company.cost_center,
            "update_stock": 1,
            "validate_stock_on_save": 1,
            "disable_rounded_total": 1,
            "hide_unavailable_items": 1,
            "payments": [{"mode_of_payment": "Cash", "default": 1}],
            "applicable_for_users": [{"user": "Administrator", "default": 1}],
            "item_groups": [{"item_group": name} for name in CATEGORIES],
        }
    )
    profile.insert(ignore_permissions=True)


def _ensure_pos_opening_entry() -> None:
    frappe.db.set_single_value("POS Settings", "invoice_type", "POS Invoice")
    today = frappe.utils.getdate()
    open_entries = frappe.get_all(
        "POS Opening Entry",
        filters={
            "pos_profile": POS_PROFILE,
            "user": "Administrator",
            "status": "Open",
            "docstatus": 1,
        },
        fields=["name", "period_start_date"],
    )
    current_entry = None
    for opening in open_entries:
        if frappe.utils.getdate(opening.period_start_date) == today:
            current_entry = opening.name
            continue
        frappe.db.set_value(
            "POS Opening Entry",
            opening.name,
            "status",
            "Closed",
            update_modified=True,
        )

    if current_entry:
        return

    profile = frappe.get_doc("POS Profile", POS_PROFILE)
    entry = frappe.new_doc("POS Opening Entry")
    entry.pos_profile = profile.name
    entry.user = "Administrator"
    entry.company = profile.company
    entry.period_start_date = frappe.utils.get_datetime()
    entry.set(
        "balance_details",
        [
            {
                "mode_of_payment": row.mode_of_payment,
                "opening_amount": 0,
            }
            for row in profile.payments
        ],
    )
    entry.submit()


def _get_cash_account() -> str:
    account = frappe.db.get_value(
        "Account",
        {"company": COMPANY, "account_type": "Cash", "is_group": 0},
        "name",
    )
    if not account:
        frappe.throw(f"No cash account is available for {COMPANY}")
    return account


def _ensure_cash_payment_account(cash_account: str) -> None:
    if frappe.db.exists(
        "Mode of Payment Account",
        {"parent": "Cash", "company": COMPANY},
    ):
        return
    mode = frappe.get_doc("Mode of Payment", "Cash")
    mode.append("accounts", {"company": COMPANY, "default_account": cash_account})
    mode.save(ignore_permissions=True)
