# Requirements: Small Business Inventory Management System

**Status:** Phase 1 planning baseline carried into the requested Phase 2.
**Implementation status:** Phase 2 now provides an Express health-server scaffold and a configurable Mongoose connection. No database is connected, and authentication, business schemas, and domain APIs are not implemented.

## Problem and objective

Small retailers need one place to track products, stock, suppliers, purchases, sales, low-stock conditions, and business reports. The project will provide a responsive web application that records these operations and keeps stock balances consistent with their source transactions.

The initial users are small businesses such as grocery stores, stationery shops, supermarkets, and retail shops. The project is a five-member college team build. The application must be developed in approved phases rather than generated all at once.

## Users and proposed roles

The first design proposes three roles. Their exact permissions are a Phase 1 decision for approval.

| Role | Proposed access |
| --- | --- |
| Owner | Manage the workspace, users, settings, catalog, inventory, suppliers, purchases, sales, and reports. |
| Manager | Manage catalog, inventory, suppliers, purchases, sales, and reports. Cannot manage ownership or privileged account settings. |
| Staff | View products and stock; create sales. Other operations require permission from an owner or manager. |

Every protected operation must check the authenticated user's role on the server. Hiding a button in the frontend is not authorization.

## Functional requirements

| ID | Requirement |
| --- | --- |
| FR-AUTH-01 | A user can register and log in with validated account details. Passwords are stored as bcrypt hashes, never as plain text. |
| FR-AUTH-02 | A user can log out and retrieve their current profile. Protected API routes reject unauthenticated requests. |
| FR-AUTH-03 | The backend enforces role-based authorization for restricted operations. |
| FR-CAT-01 | Authorized users can create, view, edit, and deactivate product categories. Category names must be unique within the workspace. |
| FR-PROD-01 | Authorized users can create, view, search, filter, edit, and deactivate products. Each product has a unique SKU. |
| FR-PROD-02 | A product records its category, unit, purchase price, selling price, quantity on hand, minimum stock level, active state, and optional image URL. |
| FR-INV-01 | Authorized users can record stock-in and stock-out adjustments with a reason and actor. The system records before-and-after quantities in stock history. |
| FR-INV-02 | The system displays current stock, movement history, and products at or below their minimum stock level. |
| FR-SUP-01 | Authorized users can create, view, edit, search, and deactivate suppliers. Supplier details include contact information and purchase history. |
| FR-PUR-01 | Authorized users can create purchase records with a supplier and product line items. Receiving a purchase increases stock and writes matching stock movements. |
| FR-SALE-01 | Authorized users can create a sale with product line items. The system calculates line totals and the invoice total and provides a printable bill or receipt. |
| FR-SALE-02 | A sale cannot reduce stock below zero. Sale posting, stock changes, and stock-movement records succeed or fail together. |
| FR-DASH-01 | The dashboard shows total products, total stock quantity, inventory value, total sales, low-stock products, sales overview, and recent transactions. |
| FR-NOT-01 | The application presents low-stock alerts and recent inventory, purchase, and sales activity. Persistent read/unread state is not required unless approved. |
| FR-REP-01 | Authorized users can view daily and monthly sales, best-selling products, inventory valuation, stock reports, and purchase reports. Reports support date filters where relevant. |
| FR-SET-01 | Authorized users can manage agreed workspace and profile settings. The server confirms any saved change. |

## Quality and security requirements

- **Security:** Validate inputs on the server; hash passwords with bcrypt; sign JWTs using environment-provided secrets; enforce authorization on every protected endpoint; protect cross-origin requests; never commit credentials.
- **Data integrity:** A purchase receipt, sale, stock balance change, and stock-movement record must remain consistent. Duplicate submissions must not post the same stock effect twice. Stock must never become negative.
- **Auditability:** Keep an append-only stock-movement history with actor, time, reason, quantity delta, and source transaction.
- **Reliability:** Use MongoDB transactions for multi-document stock operations on a transaction-capable MongoDB deployment. Return actionable errors and roll back partial work.
- **Usability:** Use responsive layouts, accessible labels and focus states, clear validation, loading, empty, success, and error states.
- **Performance:** Paginate large tables and cap page sizes. Add indexes for unique identifiers, common filters, and report date ranges.
- **Maintainability:** Keep frontend, backend, persistence, and business rules in separate modules. Reuse shared UI and server validation.
- **Deployment:** Target Vercel for the frontend, Render for the Express API, and MongoDB Atlas for persistence. Use environment variables for all deployment-specific secrets and URLs.

## Initial release boundaries

The initial release covers one product catalog and one stock location per workspace unless the team approves a broader model. It includes basic registration, role checks, CRUD, stock adjustments, purchase receipt, sales posting, notifications, and reports.

Barcode scanning, multiple warehouses, supplier payments, accounting integrations, payment processing, offline mode, and tax-compliance features are not specified for the first release. Add them only after the team defines acceptance rules.

## Acceptance rules for stock and transactions

1. A purchase changes stock only when it is received, and it can be received only once.
2. A sale checks available stock on the server at posting time. Concurrent sales cannot oversell the same balance.
3. A sale or purchase transaction and its stock movements are committed atomically.
4. Every manual adjustment records a reason and the user who made it.
5. A void or cancellation that affects stock creates a compensating movement; historical movements are not deleted.
6. Deleting a product with transaction history is replaced by deactivation so reports and invoices retain their snapshots.

## Decisions required before database and authentication modules

The following choices affect the data model or authentication flow. The proposal in the planning documents is provisional until approved.

1. **Workspace model:** Is this one business per deployment, or should several businesses share the same hosted application? Multi-business hosting requires a `Business` collection and tenant scoping on every query.
2. **Registration:** Should anyone be able to register, should the first registration create the owner, or should owners invite users after initial setup?
3. **Units and currency:** Which currency should be the default? Should quantities support fractional weights and volumes as well as whole items?
4. **Purchasing:** Is a simple draft-then-receive workflow enough, or are partial receipts required?
5. **Sales corrections:** Should staff void a sale, process returns, issue refunds, or all three? Each has different stock and audit rules.
6. **Tax and invoices:** Are tax calculation, business tax identifiers, and a prescribed invoice format required, or is a printable receipt without tax sufficient?
7. **Images:** Is an image URL sufficient for the college release, or should product images be uploaded to a named object-storage provider?
