# Small Business Inventory Management System — Frontend Plan

## Repository inspection

The local project at `/home/ubuntu/invtrack` contains the approved React/Vite/Tailwind frontend at the repository root and a separate `backend/` Express/Mongoose scaffold added in Phase 2. Existing frontend code and dependencies are preserved. Managed Webdev server and database features remain disabled; the frontend does not call the backend yet.

## Scope and constraints

This delivery is the frontend stage described in the UI brief. It uses React, Vite, JavaScript, Tailwind CSS, React Router DOM, Axios, Lucide React, and Recharts. It does not implement Express, MongoDB, authentication, or backend APIs. Login and registration are UI forms only; they must not imply real identity verification or security. Feature pages use realistic demo data isolated from components, and add/edit/delete interactions update client-side demo state only. No fake HTTP endpoints are created. The Axios client is prepared for a future API base URL but is not used to make requests until a real backend is approved and available. No credentials are hardcoded. Keep dependencies limited to those required by the requested stack and the Vite build.

## Application structure

```text
invtrack/
├── public/
│   └── manus-routes.json              # Preview's source-derived route manifest
├── src/
│   ├── app/                            # App entry, router, route metadata
│   ├── assets/                         # Locally authored/supplied assets only
│   ├── components/
│   │   ├── layout/                     # Sidebar, top bar, page shell
│   │   └── ui/                         # Cards, tables, dialogs, inputs, states
│   ├── context/                        # Session-only demo data provider
│   ├── data/                           # Realistic sample data, separate from UI
│   ├── features/
│   │   ├── auth/                       # Login and registration presentation
│   │   ├── dashboard/
│   │   ├── products/
│   │   ├── categories/
│   │   ├── inventory/
│   │   ├── suppliers/
│   │   ├── purchases/
│   │   ├── sales/
│   │   ├── notifications/
│   │   ├── reports/
│   │   └── settings/
│   ├── hooks/                          # Shared UI and demo-state hooks
│   ├── services/                       # Axios client and future API boundary
│   ├── styles/                         # Tailwind entry and global styles
│   ├── App.jsx
│   └── main.jsx
├── package.json
├── pnpm-lock.yaml
├── vite.config.js
└── plan.md
```

Feature pages and shared components remain separate. Avoid creating duplicate forms, modal, table, or input implementations; reuse UI primitives where behavior is genuinely shared. The API service boundary will contain only real transport setup, not in-memory fake endpoints. Demo state will be managed separately from presentation and reset when the page is reloaded.

## Navigation and page scope

The shared application shell contains a responsive sidebar and top navigation with page title, search, notifications, profile menu, and a demo logout action. Sidebar routes are Dashboard, Products, Categories, Inventory, Suppliers, Purchases, Sales, Reports, and Settings. Login and Register are separate routes. Each route must navigate correctly; feature pages will be built in the staged sequence below rather than generating the entire interface in one pass.

Dashboard content includes Total Products, Total Stock Quantity, Total Sales, and Low Stock Items cards; a sales overview chart; recent transactions; low-stock products; and top-selling products. The feature roadmap covers the Products table/search/category filter/add-edit-delete flow; inventory stock-in/stock-out/history and low-stock indicators; supplier management; purchase records and supplier selection; sales records with product selection and quantity/price calculations; reports and charts; notifications; and settings. Forms, modals, search, filters, and empty/loading states should be reusable and interactive within the frontend-only demo boundary.

## Design direction

Use the user-specified clean SaaS operations-dashboard style: white and light-gray surfaces, navy/blue primary accents, consistent type scale, restrained rounded cards, subtle shadows, professional tables/forms, responsive spacing, and no excessive gradients or animation. The layout is a compact operations workspace: persistent desktop navigation, clear page title/actions, and content organized around information priority rather than decorative hero sections. On narrow screens, navigation becomes an accessible drawer and dense tables become horizontally manageable or transform to compact rows.

- **Core principles:** readable data density; calm visual hierarchy; consistent reusable controls; visible stock status and action feedback.
- **Color philosophy:** navy anchors trust and structure; blue marks primary actions and active navigation; neutral grays reduce visual noise; semantic green/amber/red distinguish healthy, low, and critical stock.
- **Signature elements:** compact stock-status pills; a small custom box/ledger mark paired with the wordmark; restrained blue emphasis for selected navigation and key totals.
- **Interaction and motion:** explicit button states, keyboard-usable menus/dialogs, focus-visible outlines, clear validation/error/empty feedback, and brief transitions only where they clarify state; honor reduced-motion preferences.
- **Typography:** system sans-serif stack for reliable rendering without an extra font dependency; clear heading/body/label/table hierarchy, with tabular numerals for monetary and quantity values where supported.
- **Brand essence:** an approachable stock-control workspace for small businesses; organized, dependable, practical. Microcopy should be concise and operational, not generic marketing copy.

No decorative imagery is needed for this internal dashboard. Use Lucide React icons and Recharts, with accessible labels and text alternatives for chart information.

## Incremental implementation and approval gates

The current user request approves the shared-shell refinements, Dashboard, and Products screens. This delivery stays frontend-only with session-scoped demo data. Categories and the remaining modules keep their existing approval gates.

1. **Frontend foundation and shared shell:** add the minimal React/Vite/Tailwind configuration, router, route manifest, shared layout and navigation, common UI primitives, demo-data boundary, and API-client configuration. Establish working route placeholders for all requested pages. Stop and report the files and tests before moving to a feature module.
2. **Authentication presentation and settings — pending:** implement login/register and settings screens as frontend-only forms and clearly communicate that real authentication/settings persistence are not connected. Stop for approval.
3. **Dashboard — complete for this approved slice:** the metric cards, date-filtered sales comparison, category inventory chart, recent transactions, low-stock list, and top-selling list use separate demo data.
4. **Products — complete; Categories pending:** product search/filter and local add/edit/view/delete interactions are implemented. Category management remains a separate approval-gated module.
5. **Inventory:** implement current stock, adjustment UI, history, and low-stock indicators using local demo state only. Do not claim backend stock guarantees. Stop for approval.
6. **Suppliers and purchases:** implement supplier workflows and purchase records/forms with local state; no real stock posting. Stop for approval.
7. **Sales:** implement the local sale-entry UI and displayed quantity/price calculations; do not claim server-side stock consistency. Stop for approval.
8. **Notifications and reports:** implement notification presentation, filters, sales/inventory charts, and best-seller reporting from the same demo data. Stop for approval.

The previously requested `docs/requirements.md`, `docs/architecture.md`, `docs/database-design.md`, and `docs/api-documentation.md` are planning/documentation deliverables, not implemented services. They should be prepared as documentation before backend work, clearly labeling planned database/API contracts as unimplemented. The five-developer responsibility split remains as outlined in the project architecture response; work in this task proceeds sequentially through approval gates rather than parallel code ownership.

## Build and delivery workflow

Use a pinned pnpm package-manager version and checked-in lifecycle-script permissions before the first dependency install. Install only the requested runtime stack and the Vite/React/Tailwind build tooling; do not add optional component libraries or mock-server packages. Configure JavaScript diagnostics before the first application-code batch. Maintain `public/manus-routes.json` with every source-defined page route before starting the preview server. Once the interface has meaningful content, register the Vite development command with the Webdev runtime on port 3000, listening on `0.0.0.0`, and verify the server responds. For the requested final frontend stage, run a production build, resolve actionable diagnostics, exercise the requested navigation and local interactions in Preview, and inspect narrow/desktop layouts. Do not publish the site unless separately requested. Preserve staged scope: each major feature module is reported and awaits approval before the next begins.
