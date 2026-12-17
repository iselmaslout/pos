# Atlas POS Frappe application

`atlas_pos` is the server-side integration boundary between the Atlas POS client and ERPNext.

The application does not replace ERPNext accounting, stock, pricing or permission logic. It exposes narrow, authenticated methods that assemble POS data and submit operations through official ERPNext documents.

## First endpoint

```text
GET /api/method/atlas_pos.api.v1.bootstrap.get_pos_data
GET /api/method/atlas_pos.api.v1.bootstrap.get_pos_data?pos_profile=Main%20POS
```

The caller must have access to the selected `POS Profile`. Products are loaded through permission-aware Frappe queries, while prices and stock are restricted by the profile's Price List and Warehouse.

