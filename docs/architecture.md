# System architecture

**Status:** Phase 1 design baseline, carried into Phase 2
**Implementation status:** The Vite frontend foundation and Phase 2 Express server scaffold exist. Authentication, business data models, and domain APIs are not implemented.

## Current repository state

The project lives at `/home/ubuntu/invtrack`. Its root contains a React 19 and Vite 8 frontend using Tailwind CSS 4, React Router DOM, Axios, Lucide React, and Recharts. The responsive shell, route placeholders, shared UI primitives, demo-data context, and Axios client are present.

The current `src/data/sampleData.js` and `DemoDataContext` support a frontend demonstration only. State is held in browser memory and resets when the app reloads. The `backend/` directory now contains an Express server, Mongoose connection setup, environment validation, CORS and security middleware, a health route, and smoke tests. No user, product, transaction, or other business Mongoose models exist yet. No database credentials are stored in the project.

The supplied public GitHub repository was inspected read-only and has no refs or tracked files. The approved frontend remains at the project root to avoid moving existing work. The backend is added alongside it in `backend/`.

## System shape

```text
Browser
  React + Vite SPA (existing root src/)
       │ HTTPS, JSON, /api
       ▼
Express REST API (backend/)
       │ Mongoose, session-bound transactions in later phases
       ▼
MongoDB Atlas (configured through backend/.env; no URI is included)

GET /api/health reports process and database status.
```

The frontend handles rendering, client-side form feedback, navigation, and future API calls. Express owns authentication, authorization, validation, business rules, stock checks, and report queries as those phases are approved. Mongoose models will define persistence constraints and indexes. MongoDB will store durable business records.

## Repository structure

```text
invtrack/
├── backend/
│   ├── config/                # Environment validation and MongoDB connection
│   ├── controllers/           # Health HTTP handler; feature handlers added later
│   ├── middleware/            # CORS, centralized errors, and future auth/validation
│   ├── models/                # Reserved for Phase 4 Mongoose schemas
│   ├── routes/                # Health route; versioned feature routes added later
│   ├── services/              # Health status; domain services added with APIs
│   ├── tests/                 # Node built-in API and environment tests
│   ├── utils/                 # Shared HTTP errors and later response helpers
│   ├── validators/            # Reserved for feature request validators
│   ├── .env.example
│   ├── app.js
│   ├── package.json
│   └── server.js
├── docs/                      # Requirements, architecture, database, API, roadmap
├── public/                    # Existing Vite public assets and route manifest
├── src/                       # Existing Vite frontend; retained at repository root
├── .env.example               # Frontend API URL
└── package.json               # Frontend scripts and workspace helpers
```

Each feature module will follow route registration, request validation, controller, domain service, model access, and response. Controllers translate HTTP input and output. Services enforce business rules. Models define stored documents. Shared middleware handles authentication, role checks, request IDs, and errors.

The inventory service will be the only module allowed to post stock balance changes. Purchase and sales services will call it inside the same MongoDB transaction as their source records. Other modules must not directly modify stock.

## Authentication and API access

Use bcrypt for password hashing and JWT for signed identity claims when the authentication phase is approved. Keep the signing secret in the backend environment. The initial recommendation for Vercel-to-Render browser traffic is a short-lived JWT in an `HttpOnly`, `Secure` cookie with strict origin allowlists and CSRF protection. Test the exact cookie flow in Preview and production before accepting authentication.

Business endpoints use `/api`. `GET /api/health` checks process liveness, and `GET /api/ready` checks database connection and transaction capability. Return consistent JSON errors. Paginate list endpoints and whitelist sort fields. Authenticate and authorize every protected API request at the server.

## Stock consistency flow

A sale or purchase receipt will run as one MongoDB session transaction:

1. Validate the user, source document state, item references, quantities, and idempotency key.
2. For a sale, update each product only when available stock is at least the requested quantity. For a receipt, increment stock once for each purchase line.
3. Write the sale or purchase state transition and append stock-movement records with quantity before and after.
4. Commit all writes together. If any line fails, abort the transaction and return a conflict or validation error.

Use conditional updates to protect against concurrent sales. Do not accept client-calculated stock balances as authoritative. Voids, if approved, use compensating movements instead of deleting prior movements. MongoDB Atlas must support transactions for this flow.

## Deployment and configuration

The target deployment is a Vercel frontend, an Express API on Render, and MongoDB Atlas. Configure the frontend API origin through `VITE_API_URL`. Configure the API's MongoDB URI, JWT signing secret, allowed frontend origin, and any storage credentials only in backend deployment secrets.

The backend validates the port, runtime mode, client URL, and MongoDB URI format at startup. A blank `MONGODB_URI` allows health checks in `not_configured` mode. When a URI is provided, Mongoose connection failure prevents the API from reporting successful startup. Logs omit database URIs, tokens, and passwords. CORS permits only the configured client origin.

## Provisional architecture choices

- Start with one business workspace per deployment unless multi-business hosting is approved. If the project is intended as a shared SaaS, add a `Business` collection and tenant-scoped indexes before implementing data APIs.
- Store current stock on product documents for fast reads and append every stock change to `StockMovements`.
- Store decimal quantities and monetary values with a representation that avoids JavaScript floating-point arithmetic. The API should accept and return decimal strings.
- Derive low-stock notifications and recent transaction alerts from current data in the first version. Add a persisted notifications collection only if users need read/unread history.
- Keep product images as URLs initially. Select an upload provider only if file uploads are approved.

Confirm the workspace model, registration policy, quantity units, currency, purchase receipt rules, and sale correction rules in [requirements.md](requirements.md) before database schema implementation.
