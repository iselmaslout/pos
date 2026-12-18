# Atlas POS Frappe application

`atlas_pos` is the server-side integration boundary between the Atlas POS client and ERPNext.

The application does not replace ERPNext accounting, stock, pricing or permission logic. It exposes narrow, authenticated methods that assemble POS data and submit operations through official ERPNext documents.

## First endpoint

```text
GET /api/method/atlas_pos.api.v1.bootstrap.get_pos_data
GET /api/method/atlas_pos.api.v1.bootstrap.get_pos_data?pos_profile=Main%20POS
```

The caller must have access to the selected `POS Profile`. Products are loaded through permission-aware Frappe queries, while prices and stock are restricted by the profile's Price List and Warehouse.

## Local demo data

Create or repair the repeatable local ERPNext dataset with:

```text
bench --site erp.localhost execute atlas_pos.setup.seed_demo.run
```

The command completes the ERPNext setup wizard when necessary and creates the
demo company, warehouse, customer, item groups, products, prices, opening
stock, cash payment account and Administrator POS Profile. Running it again is
safe; existing records are reused and stock is only topped up to the target
demo quantity.

