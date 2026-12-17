# Atlas POS architecture

## Decision

Atlas POS uses ERPNext/Frappe as its operational system of record and a separate Next.js PWA as the cashier and management experience.

The web application does not recreate accounting, pricing, tax or stock rules. Those rules remain server-side in ERPNext.

## Domain mapping

| Atlas POS concept | ERPNext/Frappe source |
| --- | --- |
| Tenant company | Company |
| Product | Item |
| Category | Item Group |
| Store stock | Warehouse, Bin, Stock Ledger Entry |
| Buying and selling price | Item Price, Price List |
| Customer | Customer |
| POS configuration | POS Profile |
| Completed sale | Sales Invoice |
| Payment | Payment Entry / Sales Invoice payments |
| Tax | Sales Taxes and Charges Template |
| User access | User, Role, Role Permission Manager |

## Integration boundary

The Next.js application communicates with a custom Frappe application named `atlas_pos`. The custom application will expose narrow, tenant-aware endpoints for:

1. POS bootstrap data: profile, store, categories, products, prices and available stock.
2. Product and Item Group administration.
3. Shift opening, cash movements and reconciliation.
4. Idempotent sale submission and receipt retrieval.
5. Offline synchronization and conflict reporting.

Direct browser access to unrestricted ERPNext resource APIs will not be the production security model.

## Repository layers

- `apps/web`: mobile-first Next.js PWA.
- `infra/erpnext`: pinned local ERPNext environment.
- `frappe-apps/atlas_pos`: custom Frappe application containing authenticated APIs and domain services.
- `fixtures`: repeatable QA data.

## Security rules

- Tenant and company scope is enforced by the backend on every request.
- Prices, taxes, stock and invoice totals are recalculated server-side.
- Sales use idempotency keys to prevent duplicate offline submissions.
- API credentials never ship inside the browser bundle.
- ERPNext core is not modified; changes live in the custom Frappe app.
