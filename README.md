# Atlas POS

Atlas POS is a mobile-first retail SaaS built on ERPNext/Frappe. The local backend is pinned to ERPNext `v16.63.0`, the latest verified stable major release rather than a floating Docker tag.

ERPNext is the source of truth for products, item groups, prices, warehouses, stock, customers, invoices and payments. The Next.js application is a dedicated POS experience and never replaces ERP business rules.

## Repository structure

```text
apps/web/          Responsive Next.js POS and SaaS interface
infra/erpnext/     Pinned local ERPNext/Frappe Docker environment
frappe-apps/       Custom Frappe applications; ERPNext core remains untouched
fixtures/          QA catalogue and import fixtures
docs/              Architecture decisions and integration contracts
```

## Start the web application

```bash
cd apps/web
cp .env.example .env
npm install
npm run dev
```

`ERPNEXT_URL` is server-only. Next.js proxies browser requests through `/erpnext`, so ERPNext sessions work without exposing the backend URL to the client or requiring CORS configuration. The default points to `http://localhost:8084`; use `http://host.docker.internal:8084` when Next.js itself runs in Docker Desktop.

## Start ERPNext

```bash
cd infra/erpnext
cp .env.example .env
docker compose up -d
```

The local ERPNext frontend is mapped to port `8084` to avoid Cloud system ports.
The compose environment mounts and installs the local `atlas_pos` Frappe app automatically.

The official ERPNext image is large. Allow at least 10 GB of free Docker storage for images and development data; Docker's `vfs` storage driver can require substantially more because it copies filesystem layers.

## Quality checks

```bash
cd apps/web
npm run lint
npm test
npm run test:e2e
npm run build
```

## Git workflow

Changes are developed in focused branches with conventional commits. Infrastructure, Frappe customizations and frontend features remain separate so that every layer can be reviewed and rolled back independently.
