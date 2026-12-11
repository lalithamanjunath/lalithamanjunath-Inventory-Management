# REST API plan

**Status:** Phase 1 API baseline carried into Phase 2.
**Implementation status:** The workspace uses the Express API under `/api`. The tables retain some proposed endpoints. The route files in [backend/routes](../backend/routes) define the current contract.

## API conventions

- Base path: `/api`.
- Transport: HTTPS and JSON. Responses return money as decimal strings and stock quantities as whole numbers.
- Authentication: JWT session using the method approved in [architecture.md](architecture.md). Protected routes require server-side role checks.
- List responses are paginated. Accept `page` and `limit`, enforce a server maximum, and allow only documented sort fields.
- Use ISO 8601 timestamps in UTC. The workspace timezone controls daily and monthly report boundaries.
- Sale posting and manual stock adjustments accept an `Idempotency-Key` header. Purchase receipt uses the workspace's unique purchase number to prevent duplicate posting.

## Health checks

| Method and path | Purpose | Access |
| --- | --- | --- |
| `GET /api/health` | Confirm the API process is running and report whether MongoDB is connected, disconnected, or not configured. | Public liveness check. |
| `GET /api/ready` | Confirm MongoDB is connected and reports a writable, transaction-capable deployment. | Public readiness check. |

Liveness returns HTTP 200 while the API process is available. Readiness returns HTTP 200 with `status: "ready"` and `transactions: "supported"` when the database check succeeds. Otherwise it returns HTTP 503 with `status: "not_ready"` and `transactions: "unavailable"` or `"unsupported"`. A configured MongoDB connection failure prevents the server from starting.

## Response and error shapes

A successful single-item response uses `{ "data": { ... } }`. A list response uses `{ "data": [ ... ], "pagination": { "page": 1, "limit": 25, "total": 0, "totalPages": 0 } }`.

Errors use `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [], "requestId": "..." } }`. Do not return stack traces, password hashes, database details, or secret values. Common HTTP statuses are `400` for invalid input, `401` for missing or expired authentication, `403` for insufficient role, `404` for missing records, `409` for duplicate or stock conflicts, and `500` for unexpected server errors.

## Authentication

| Method and path | Purpose | Access |
| --- | --- | --- |
| `POST /auth/register` | Create the initial owner or approved user account. Registration policy is pending approval. | Public only as approved. |
| `POST /auth/login` | Verify credentials and start a session. | Public. |
| `POST /auth/logout` | End the current session. | Authenticated. |
| `GET /auth/me` | Return the current user's safe profile and role. | Authenticated. |
| `PATCH /auth/me` | Update `name` and, for owners, `businessName`. | Authenticated. |

Registration accepts `displayName`, `email`, and `password`. The server normalizes email, validates password policy, hashes the password with bcrypt, and never returns the hash.

## Dashboard and catalog

| Method and path | Purpose | Access |
| --- | --- | --- |
| `GET /dashboard/summary` | Return product count, quantity, inventory value, sales total, and low-stock count. | Authenticated. |
| `GET /dashboard/recent-transactions` | Return the latest purchases and sales. | Authenticated. |
| `GET /products` | Search and filter products by query, category, active state, and stock status. | Authenticated. |
| `POST /products` | Create a product with unique SKU and validated prices/stock fields. | Owner or manager. |
| `GET /products/:id` | Read product details. | Authenticated. |
| `PATCH /products/:id` | Update editable product details. Stock changes go through inventory operations. | Owner or manager. |
| `DELETE /products/:id` | Deactivate a product; do not remove referenced history. | Owner or manager. |
| `GET /categories` | List categories and optional product counts. | Authenticated. |
| `POST /categories` | Create a category. | Owner or manager. |
| `PATCH /categories/:id` | Edit a category. | Owner or manager. |
| `DELETE /categories/:id` | Deactivate an unused category or return a conflict if reassignment is needed. | Owner or manager. |

## Inventory and suppliers

| Method and path | Purpose | Access |
| --- | --- | --- |
| `GET /inventory` | List stock balances with low-stock filters and pagination. | Authenticated. |
| `POST /inventory/adjustments` | Post a positive or negative manual adjustment with product, quantity, direction, and reason. | Owner or manager. |
| `GET /products/:id/stock-movements` | Read a product's movement history. | Authenticated. |
| `GET /suppliers` | Search and paginate suppliers. | Authenticated. |
| `POST /suppliers` | Create a supplier. | Owner or manager. |
| `GET /suppliers/:id` | Read supplier details and purchase history. | Authenticated. |
| `PATCH /suppliers/:id` | Edit supplier details. | Owner or manager. |
| `DELETE /suppliers/:id` | Deactivate a supplier while retaining purchase history. | Owner or manager. |

An adjustment request does not set an absolute stock balance. The server computes the new balance, rejects a result below zero, and writes the product update and stock movement atomically.

## Purchases

| Method and path | Purpose | Access |
| --- | --- | --- |
| `GET /purchases` | Search purchase history by supplier, status, and date range. | Authenticated. |
| `POST /purchases` | Record a received purchase with supplier and item snapshots, update stock, and append stock movements. | Owner or manager. |
| `GET /purchases/:id` | Read a purchase and its item snapshots. | Authenticated. |
| `POST /purchases/:id/receive` | Receive the proposed complete purchase once; atomically update stock and append movements. | Owner or manager. |
| `POST /purchases/:id/cancel` | Cancel an eligible unreceived purchase. | Owner or manager. |

Partial receiving is not in the proposed first contract. If approved, add received quantities and per-line state before implementation.

## Sales

| Method and path | Purpose | Access |
| --- | --- | --- |
| `GET /sales` | Search sales by invoice, status, and date range. | Authenticated. |
| `POST /sales` | Complete a sale; calculate totals on the server, verify stock, generate an invoice number, and post stock movements atomically. | Owner, manager, or staff. |
| `GET /sales/:id` | Read sale detail and bill data. | Authenticated. |
| `POST /sales/:id/void` | Void an eligible sale and create stock reversal movements, if voiding is approved. | Owner or manager. |

The client may preview totals, but the server recalculates all prices and totals from trusted product data. The server rejects a sale if any line lacks stock. The printable bill uses stored transaction snapshots.

## Notifications and reports

| Method and path | Purpose | Access |
| --- | --- | --- |
| `GET /notifications` | Return low-stock items and recent inventory, purchase, and sales activity. | Authenticated. |
| `GET /reports/sales` | Return daily or monthly sales totals for a date range. | Owner or manager. |
| `GET /reports/best-sellers` | Rank products by quantity sold for a date range. | Owner or manager. |
| `GET /reports/inventory-valuation` | Value active stock at current purchase cost and return stock summaries. | Owner or manager. |
| `GET /reports/stock-movements` | Filter stock history by product, movement type, and date range. | Owner or manager. |
| `GET /reports/purchases` | Summarize received purchases by payment status and currency within the selected date range. | Owner or manager. |

Low-stock notifications can be calculated from active products where `stockOnHand <= reorderLevel`. A persisted notification/read-state resource is outside the initial contract unless approved.

## Validation and security expectations

- Validate and sanitize request bodies, query parameters, IDs, dates, enum values, and pagination limits on the server.
- Apply authorization at the route or service boundary. Return `403` for a valid user with an insufficient role.
- Never accept `stockOnHand`, computed totals, invoice numbers, or user IDs as trusted client authority.
- Use MongoDB transactions and idempotency for purchase receipt, sale posting, manual adjustments, and approved reversals.
- Rate-limit login and registration. Do not log credentials, JWTs, cookies, or database URIs.
- Document changes to this API contract before frontend/backend integration begins.
