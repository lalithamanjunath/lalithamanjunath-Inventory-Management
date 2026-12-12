# Product Overview

## Stockroom: Small Business Inventory Management System

**Stockroom** is a responsive inventory-management application for small retailers that need to manage products, categories, suppliers, purchases, stock movements, sales, reports, notifications, and workspace settings.

The project combines a React-based operations interface with an Express and MongoDB backend. It supports real database-backed workflows, role-based access, transaction-safe stock changes, and a health/readiness API for deployment.

## Target Users

- **Owners:** Manage the entire workspace, including users, settings, catalog, inventory, purchases, sales, and reports.
- **Managers:** Operate catalog and stock workflows, record purchases and sales, and review reports.
- **Staff:** View products and stock and perform permitted sales operations.

## Core Capabilities

### Workspace and Accounts

- Register a separate owner workspace.
- Log in and log out with HttpOnly JWT cookies.
- Retrieve the current user profile.
- Update the user's display name.
- Allow workspace owners to rename the business.
- Apply role and workspace authorization to protected operations.

### Products and Categories

- Search, create, edit, view, and deactivate products and categories.
- Store product SKU, category, unit, purchase price, selling price, stock level, minimum stock level, status, and optional image URL.
- Protect categories that are assigned to active products.
- Preserve transaction history when products are deactivated instead of deleted.

### Inventory

- View current stock and low-stock products.
- Record stock-in and stock-out adjustments.
- Capture a reason, reference, actor, timestamp, and before-and-after quantities for each movement.
- Prevent stock changes from becoming negative.

### Suppliers and Purchases

- Search, create, edit, and deactivate suppliers.
- Review supplier purchase history.
- Receive itemized purchases.
- Update stock and purchase costs in the same transaction as receipt posting.
- Prevent duplicate receipt submissions.

### Sales

- View existing sales and create itemized sales.
- Calculate line totals and estimated or recorded totals.
- Check availability before posting a sale.
- Prevent overselling in concurrent workflows.
- Print a receipt using the recorded transaction amounts.

### Dashboard and Notifications

- Review product count, total stock quantity, inventory value, sales total, and low-stock items.
- View sales-overview charts, category inventory distribution, recent activity, and top-selling products.
- Review current low-stock alerts and recent stock, purchase, and sales activity.

### Reports

- Review sales on daily or monthly periods.
- Identify best-selling products.
- Review inventory valuation and received purchases.
- Apply date filters to relevant sales and purchase reports.

## Product Principles

- **Data integrity:** Stock-changing operations use MongoDB transactions and complete or roll back together.
- **Auditability:** Stock history retains quantity before and after, reason, reference, actor, and source operation.
- **Security:** Passwords are hashed, cookies are HttpOnly, protected endpoints validate identity and role, and CORS is restricted to the configured client origin.
- **Tenant isolation:** Business data is scoped by workspace.
- **API consistency:** Validation and centralized error handling return predictable JSON responses.
- **Usability:** The interface provides responsive layouts, search and filters, clear actions, and loading, empty, validation, and error states.
- **Precision:** Product and transaction amounts are stored as Decimal128 values and exchanged as decimal strings.

## System Architecture

```text
React + Vite browser application
             |
             | HTTPS / JSON / credentials
             v
Express REST API
             |
             | Mongoose sessions
             v
MongoDB replica set
```

- The frontend is in `src/` and is built with React, Vite, Tailwind CSS, React Router, Axios, Lucide, and Recharts.
- The backend is in `backend/` and uses Express, Mongoose, Zod, JWT, bcrypt, and MongoDB transactions.
- The API is exposed under `/api`.
- `GET /api/health` reports process liveness and database state.
- `GET /api/ready` reports transaction-capable database readiness.
- The Vercel serverless entry point is in `api/handler.js`.

## API and Data Behavior

Protected endpoints use authenticated, workspace-scoped access. Request schemas validate values before controller and service logic runs.

Stock-affecting workflows follow these rules:

1. Validate the user, workspace, products, quantities, and idempotency key.
2. Check stock availability for sales or apply received quantities for purchases.
3. Update the source transaction and append stock-movement records.
4. Commit all changes together.
5. Roll back the complete operation if any step fails.

MongoDB must use a transaction-capable replica set for stock transactions. A standalone deployment may answer liveness but is not ready for stock operations.

## Verification Status

Current validation results:

- Frontend production build: **passing**.
- Backend unit and health tests: **20 passed, 0 failed**.
- MongoDB integration suites: **defined but skipped unless enabled**.
- MongoDB persistence and Atlas connectivity: **not verified without a configured database URI**.
- Browser interaction and viewport testing: **pending**.
- Production deployment: **not performed**.

Run the replica-set integration tests with:

```powershell
$env:RUN_MONGODB_INTEGRATION = '1'
pnpm.cmd test:backend
```

## Deployment Requirements

For a deployed environment:

- Set `MONGODB_URI` to a hosted MongoDB replica set.
- Set `JWT_SECRET` to a random server-side secret of at least 32 bytes.
- Set `CLIENT_URL` to the exact frontend origin.
- Set `VITE_API_URL` when the frontend must use an API origin different from the Vite proxy.
- Verify `/api/ready` before accepting live database operations.
- Never commit `.env` files or credentials.

## Initial Release Boundaries

The initial release covers one product catalog and one stock location for one business workspace.

The following features are outside the current UI or initial scope:

- Invitations and additional-user management.
- Product-image file uploads; product images currently use URLs or local product assets.
- Barcode scanning.
- Multiple warehouses or stock locations.
- Supplier payments and accounting integrations.
- Payment processing.
- Offline operation.
- Tax-compliance workflows and prescribed regional invoice formats.
- Sales returns, refunds, and approved cancellation workflows unless separately specified.

## Setup

Requirements:

- Node.js 22.12 or newer
- pnpm 11.25.0
- MongoDB replica set for stock transactions

Install dependencies and start the applications:

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd dev
pnpm.cmd dev:backend
```

The frontend uses `http://localhost:3000`, and Vite proxies `/api` to the backend on port 4000 during local development.

## Documentation

Detailed project information is available in:

- [Requirements](docs/requirements.md)
- [Architecture](docs/architecture.md)
- [Database Design](docs/database-design.md)
- [API Documentation](docs/api-documentation.md)
- [Development Roadmap](docs/development-roadmap.md)
- [Project README](README.md)
