# Atlas POS Frappe API

Atlas POS exposes authenticated Frappe RPC methods from the custom `atlas_pos` app. The browser never receives ERPNext API keys and does not write directly to unrestricted resource endpoints.

## Authentication

The first version uses the authenticated Frappe session and its CSRF protection. Production traffic should place the POS client and Frappe behind the same trusted origin. Guest access is rejected.

## POS bootstrap

```http
GET /api/method/atlas_pos.api.v1.bootstrap.get_pos_data
GET /api/method/atlas_pos.api.v1.bootstrap.get_pos_data?pos_profile=Main%20POS
```

The endpoint:

1. Resolves a permitted `POS Profile` for the current Frappe user.
2. Loads saleable `Item` records with Frappe permission filters.
3. Restricts prices to the profile's selling Price List.
4. Restricts quantities to the profile's Warehouse.
5. Returns a versioned response for the POS client.

Example response:

```json
{
  "message": {
    "schema_version": 1,
    "profile": {
      "name": "Main POS",
      "company": "Atlas Retail",
      "warehouse": "Main Store - AR",
      "selling_price_list": "Standard Selling",
      "currency": "MAD"
    },
    "categories": [],
    "products": []
  }
}
```

Frappe wraps a successful whitelisted method result in the top-level `message` property.

## Planned methods

- `atlas_pos.api.v1.shifts.open_shift`
- `atlas_pos.api.v1.shifts.close_shift`
- `atlas_pos.api.v1.sales.submit_sale`
- `atlas_pos.api.v1.sales.get_receipt`
- `atlas_pos.api.v1.sync.push_operations`

Sale submission will create and submit official ERPNext POS documents with idempotency protection. It will not write Stock Ledger or General Ledger rows directly.

