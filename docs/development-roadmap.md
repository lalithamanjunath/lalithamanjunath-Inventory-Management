# Development roadmap and team allocation

**Status:** Phase 1 planning baseline carried into the requested Phase 2.
**Working rule:** Complete and verify one phase or approved module at a time. Stop at each gate for Lalitha's approval before starting the next major phase.

## Current project position

The project already has a Vite/React/Tailwind frontend foundation from an earlier approved increment. Its shared responsive shell, route placeholders, reusable UI primitives, demo-data boundary, and API-client boundary are in place. The frontend production build and initial route/navigation/responsive checks passed in that increment. Phase 2 adds the Express/Mongoose connection scaffold, health route, environment templates, and server tests.

The supplied public GitHub repository has no refs or tracked files. It was inspected read-only and left unchanged. The current sample data is temporary browser state and must not be described as durable business data. MongoDB connection remains unverified because no URI was configured.

## Required phase sequence

| Phase | Planned output | Current status | Exit gate |
| --- | --- | --- | --- |
| 1. Requirement analysis | Requirements, roles, architecture, database plan, API plan, and roadmap. | Planning documents prepared; product decisions remain open. | Approve or defer the open decisions in `requirements.md`. |
| 2. Project initialization | Preserve the Vite app; initialize Express/Mongoose structure, environment templates, health check, and run instructions. | Scaffold and tests complete; MongoDB connectivity unverified without a URI. | Frontend and backend checks pass; test Atlas when a valid URI is locally configured. |
| 3. Frontend development | Complete approved screens in modules: authentication presentation, dashboard, products/categories, inventory, suppliers/purchases, sales, notifications/reports/settings. Use sample data only until integration. | Shared shell complete; feature modules pending. | Each module is tested and approved before the next major UI module. |
| 4. Database development | Connect MongoDB Atlas from the backend; create Mongoose schemas, constraints, indexes, and transaction checks. | Pending. | Connectivity and schema tests pass without exposing credentials. |
| 5. Backend development | Add authentication, role checks, validation, REST modules, stock rules, error handling, and reports. | Pending. | API tests cover permissions, validation, and transaction consistency. |
| 6. Frontend/backend integration | Connect feature API services, replace demo state, and add loading/error/empty states. | Pending. | CRUD and key workflows pass against a test database. |
| 7. Testing and security | Run unit/integration/system checks, invalid-input tests, access tests, concurrency and duplicate-request tests, and security review. | Pending. | No negative-stock or duplicate-posting defect remains. |
| 8. Deployment | Configure Atlas, deploy the API to Render and frontend to Vercel, set production environment variables, and verify the deployed flows. | Pending. | Production smoke tests pass and no secret is in source or client bundles. |
| 9. Documentation | Prepare project abstract, problem statement, objectives, software requirements, architecture, database design, data-flow diagrams, screenshots, test cases, results, and conclusion. | Pending. | Team reviews the final documentation against the deployed version. |

Phase 3 has an approved foundation, not all its feature screens. The remaining feature modules stay staged under the existing approval rule. Database schemas and authentication remain subject to the open decisions in `requirements.md`.

## Proposed five-member ownership

Assignments are proposals because team members' availability and strengths were not provided. Each owner should work from the approved contracts. A module owner writes tests and requests review from a second member before merging.

| Member | Proposed responsibility | Main dependencies | Expected output and testing |
| --- | --- | --- | --- |
| Kishor N | Express foundation, database connection, authentication, user roles, shared validation and error middleware. | Approved workspace model and registration policy; User schema; API contract. | Isolated server entry point, auth endpoints, role middleware, environment checks, and tests for registration, login, logout, unauthorized access, and role denial. |
| Kishore C | Frontend shell, auth/dashboard screens, shared API services, and frontend/backend integration coordination. | Existing Vite app; approved auth/API contract; server endpoints. | Responsive pages using shared controls; API loading/error states; navigation and accessibility checks; integration tests for auth and dashboard. |
| Kotian Sudhiksha Suresh | Product, category, and supplier modules across frontend and backend. | User authorization; approved Product, Category, and Supplier schemas; shared validation. | Search/filter/CRUD pages and endpoints; unique SKU/category tests; reference and deactivation tests; responsive checks. |
| Lalitha Manjunath | Inventory ledger, purchase receiving, sales posting, and the transactional stock service. | Approved unit/currency, receipt, sale-correction, and tenant decisions; Product and transaction schemas. | Inventory history, purchase and sale workflows, invoice output, atomic updates, idempotency, concurrency, and negative-stock tests. |
| Laxmi Mallikarjun Sajjan | Notifications, reports, QA coordination, documentation, and deployment checklist. | Stable movement and transaction data; agreed report definitions; deployment environment decisions. | Low-stock and activity views, reports, test matrix, Phase 9 documentation, and production smoke checks. |

All five members review security-sensitive changes. Lalitha's stock service should receive review from Kishor N and Laxmi before integration. Kishore C coordinates frontend API integration with the member who owns each server module.

## Work sequence within Phase 3

The existing plan stages frontend work as authentication presentation/settings, dashboard, products/categories, inventory, suppliers/purchases, sales, then notifications/reports. Keep that sequence unless the team approves a dependency change. After each module, record changed files, implementation details, exact test results, and the next module, then wait for approval.

## Work sequence for the server

The isolated backend and health route are initialized. In Phase 4, test Atlas connectivity and add schemas. Then build authentication and authorization, catalog and supplier CRUD, stock adjustments, purchase receipt, sales posting, notifications, and reports. Keep purchase and sale stock changes behind one tested inventory service.

## Open decisions before schema and authentication work

Before implementing database schemas or authentication, answer the workspace, registration, units/currency, purchase, sales-correction, tax/invoice, and image-storage decisions in [requirements.md](requirements.md). If a choice is deferred, mark its dependent module blocked rather than selecting a hidden default.
