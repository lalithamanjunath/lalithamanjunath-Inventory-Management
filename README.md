# Small Business Inventory Management System

This project contains the preserved React/Vite/Tailwind frontend, the Phase 2 Express/Mongoose scaffold, and the approved Phase 3 Dashboard and Products slice. The frontend remains at the repository root; backend code and dependencies are isolated in `backend/`.

The supplied public GitHub repository was inspected read-only and is empty. No changes were pushed to or merged into it.

## Project structure

```text
.
├── backend/
│   ├── config/          # Environment and Mongoose connection
│   ├── controllers/     # HTTP handlers
│   ├── middleware/      # Authentication, authorization, errors, and request validation
│   ├── models/          # User, product, category, supplier, purchase, sale, stock movement
│   ├── routes/          # Authentication and REST resource routes
│   ├── services/        # Domain and transaction logic
│   ├── tests/           # Unit and MongoDB replica-set integration tests
│   ├── utils/           # Money, pagination, error, and serialization helpers
│   ├── validators/      # Strict request schemas
│   ├── .env.example
│   ├── app.js
│   ├── package.json
│   └── server.js
├── docs/                # Requirements, architecture, database, API, roadmap, and asset notes
├── public/products/     # Local sample-product thumbnails
├── api/                 # Vercel entry point for the Express API
├── src/                 # React/Vite frontend
├── .env.example         # Frontend API URL
├── package.json         # Frontend commands and workspace helpers
└── pnpm-workspace.yaml
```

## Current frontend stage

Sign-in, registration, Dashboard, and Products use the Express API. Products persist in MongoDB, and stock edits record movements in the same transaction as the product update. The remaining sidebar screens are staged placeholders.

## Configure local environments

Use Node.js 22.12 or newer and pnpm 11.25.0. From the repository root in PowerShell, copy the templates if you have not created local environment files yet:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
if (-not (Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
pnpm.cmd install --frozen-lockfile
```

For authentication on a configured database, generate a local signing secret and save it as `JWT_SECRET` in `backend/.env`. Keep both local environment files out of Git.

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64'))"
```

`JWT_SECRET` must be at least 32 bytes. Production startup requires it.

### MongoDB for local development

Use a MongoDB Atlas URI or a local replica set. For local development with MongoDB Community Server and MongoDB Shell installed, start a single-member replica set in a separate PowerShell terminal:

```powershell
$invtrackMongoData = Join-Path $env:LOCALAPPDATA 'InvTrack\mongodb-rs0'
New-Item -ItemType Directory -Path $invtrackMongoData -Force | Out-Null
mongod.exe --dbpath $invtrackMongoData --bind_ip localhost --port 27017 --replSet rs0
```

If a MongoDB service already uses port 27017, choose an unused port and use it consistently in the server command, replica-set configuration, and URI. Connect from another PowerShell terminal:

```powershell
mongosh.exe --host localhost --port 27017
```

Initialize this replica set once from the MongoDB shell:

```javascript
rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "localhost:27017" }] })
rs.status()
```

When the member is `PRIMARY`, set this value in `backend/.env`:

```dotenv
MONGODB_URI=mongodb://localhost:27017/invtrack?replicaSet=rs0
```

A standalone MongoDB server cannot run the stock transactions used by this application. The single-member setup above is for development. [MongoDB replica-set documentation](https://www.mongodb.com/docs/manual/tutorial/deploy-replica-set-for-testing/)

Start the frontend and backend in separate terminals:

```powershell
pnpm.cmd dev
pnpm.cmd dev:backend
```

Open the frontend at `http://localhost:3000`. Vite proxies `/api` to `http://localhost:4000/api` during development. For a different API origin, set `VITE_API_URL` in the frontend and set `CLIENT_URL` in the backend to the exact browser origin.

| Endpoint | Response |
| --- | --- |
| `GET /api/health` | HTTP 200 while the API process is running. Includes the current connection state. |
| `GET /api/ready` | HTTP 200 when MongoDB is connected and reports a writable, transaction-capable deployment. HTTP 503 when MongoDB is unconfigured, disconnected, standalone, or temporarily unavailable. |

With a blank `MONGODB_URI`, liveness remains available and database-backed operations return HTTP 503. A configured MongoDB connection failure prevents startup. A connected standalone deployment can answer liveness while readiness returns 503.

## API and tests

Business API routes use `/api` and HttpOnly JWT cookies with the Secure flag enabled in production. The Axios client sends credentials. The API uses role checks, Zod request validation, per-business query scoping, rate-limited authentication, and MongoDB transactions for stock-affecting changes. Product and transaction amounts are stored as Decimal128 values and returned as decimal strings.

Run the frontend build and backend test suite:

```powershell
pnpm.cmd build
pnpm.cmd test:backend
```

To also run the integration test, let `mongodb-memory-server` launch a temporary replica set. It uses a cached MongoDB executable or downloads one when needed. Set `MONGOMS_SYSTEM_BINARY` to use an existing `mongod.exe` and `MONGOMS_VERSION` to its version. The test checks real pagination, stock rollback, and persistence across a database restart using isolated test data.

```powershell
$env:RUN_MONGODB_INTEGRATION = '1'
pnpm.cmd test:backend
```

## Deploy to Vercel

Deploy the repository root. Set `MONGODB_URI` to a hosted MongoDB replica set, `JWT_SECRET` to a random server-side secret of at least 32 bytes, and `CLIENT_URL` to the production origin. Use a MongoDB URI that specifies the intended database. Both the frontend and its `/api` routes use the same Vercel origin. Check `/api/ready` after deploying.

Registration creates a separate owner workspace. Inviting additional users and uploading product images are outside the current UI.
