# Atlas POS Frappe application

`atlas_pos` is the server-side integration boundary between the Atlas POS client and ERPNext.

The application does not replace ERPNext accounting, stock, pricing or permission logic. It exposes narrow, authenticated methods that assemble POS data and submit operations through official ERPNext documents.

## First endpoint

```text
GET /api/method/atlas_pos.api.v1.bootstrap.get_pos_data
GET /api/method/atlas_pos.api.v1.bootstrap.get_pos_data?pos_profile=Main%20POS
```

The caller must have access to the selected `POS Profile`. Products are loaded through permission-aware Frappe queries, while prices and stock are restricted by the profile's Price List and Warehouse.

## Checkout endpoints

```text
POST /api/method/atlas_pos.api.v1.checkout.price_cart
POST /api/method/atlas_pos.api.v1.checkout.submit_checkout
```

Authenticated requests include the CSRF token returned by the bootstrap endpoint. `price_cart` accepts only a POS Profile, customer, item codes and quantities; ERPNext returns the authoritative prices, taxes, total and allowed payment methods. `submit_checkout` prices the cart again, validates the quoted total and payment method, then submits an ERPNext `POS Invoice`.

Every submission carries a stable client request ID. A unique checkout ledger and a unique request field on `POS Invoice` make retries safe: reusing the same request ID returns the submitted invoice instead of creating a duplicate sale.

## Local demo data

Create or repair the repeatable local ERPNext dataset with:

```text
bench --site erp.localhost execute atlas_pos.setup.seed_demo.run
```

The command completes the ERPNext setup wizard when necessary and creates the
demo company, warehouse, customer, item groups, products, prices, opening
stock, cash payment account, Administrator POS Profile and an open cashier
shift. Running it again is safe; existing records are reused and stock is only
topped up to the target demo quantity.

