# QuickForms

Full-stack survey editor and filler web application built with the MERN stack.

## Tech Stack

- **Backend:** Node.js, Express 5, Mongoose, MongoDB
- **Frontend:** React 18, Vite 5, React Router v6

## Quick start with Docker

Needs Linux or WSL with Docker Engine (including Compose), `make`, `curl`, `jq` and `openssl`. `scripts/bootstrap-host.sh` installs the missing tools on Ubuntu (Docker itself has to be present).

```bash
make env up seed smoke
```

The application is then available on <http://localhost:8080>.

| Command | What it does |
|---|---|
| `make env` | creates `.env` with random secrets (an existing file is kept) |
| `make up` | builds and starts frontend, backend, worker and MongoDB, waits until healthy |
| `make seed` / `make seed-load` | demo data / large data set |
| `make smoke` | plays the main user flows against the running stack |
| `make logs` / `make ps` | logs / state of the services |
| `make down` / `make clean` | stops the stack / also deletes the database |
| `make install lint test` | works on the source code; tests use a temporary MongoDB container |

The demo users (see below) share the password `SEED_PASSWORD` from `.env`. The design is described in [ADR-0003](docs/adr/0003-containerization.md).

The rest of this document describes running the services without Docker.

## Prerequisites

- [Node.js](https://nodejs.org/) v20.19+
- [MongoDB](https://www.mongodb.com/try/download/community) running locally, or a [MongoDB Atlas](https://www.mongodb.com/atlas) connection string

## Setup

### 1. Clone the repository

```bash
git clone <repo-url>
cd forms-app
```

### 2. Backend

```bash
cd backend
npm install
```

Create `backend/.env` (see `backend/.env.example`):

```env
PORT=<port>
MONGODB_URL=<mongodb_connection_string>
JWT_SECRET=<jwt_secret>             # at least 32 characters
CORS_ORIGIN=<frontend_url>
LOG_LEVEL=info                      # optional: fatal, error, warn, info, debug, trace, silent
SEED_PASSWORD=<demo_user_password>   # only needed for the optional seed script
```

#### Optional: demo data

`npm run seed` fills an **empty** database with 6 demo users, 6 forms and 6 responses. All demo users share the password from `SEED_PASSWORD`, which must be a strong password (min. 8 characters with lowercase, uppercase, number and symbol). There is no default value, and the script refuses to run when `NODE_ENV=production`.

```bash
cd backend
SEED_PASSWORD='<choose-a-strong-password>' npm run seed
```

The usernames are `alice_editor`, `bob_editor`, `carol_editor` (editors) and `dave_filler`, `eve_filler`, `frank_filler` (fillers); the e-mail addresses are `<name>@example.com`.

#### Optional: large data set

After the demo data, `npm run seed:load` adds a draft "Load Test Survey" (owner `alice_editor`) with 20000 responses, for the export and load tests. Set `LOAD_RESPONSES` (max. 50000) to change the size. Running it again only adds what is missing. The generated accounts have a random, discarded password, and the script refuses to run when `NODE_ENV=production`.

```bash
cd backend
npm run seed:load
```

### 3. Frontend

```bash
cd frontend
npm install
```

Create `frontend/.env` (see `frontend/.env.example`):

```env
VITE_API_URL=                       # optional: leave empty to use the same origin
VITE_PROXY_TARGET=<backend_url>     # optional: where the dev server forwards /api (default: http://localhost:5001)
```

## Running Locally

Both the backend and frontend need to run simultaneously in separate terminals.

**Terminal 1 — Backend:**

```bash
cd backend
npm run dev
```

The API server starts on the port defined in `backend/.env` (default: `5001`).

**Terminal 2 — Frontend:**

```bash
cd frontend
npm run dev
```

The Vite dev server starts on the URL shown in the terminal output. Open it in your browser.

## Background worker

CSV exports are produced by a separate process. Without it, export requests stay `pending`.

```bash
cd backend
npm run worker
```

It serves `/healthz`, `/readyz` and `/metrics` on `WORKER_PORT` (default `9100`). Optional settings: `WORKER_POLL_MS` (default 2000), `WORKER_LEASE_MS` (default 30000) and `WORKER_SIMULATED_DELAY_MS` (default 0; pause per 500 rows, for demonstrating progress). The design is described in [ADR-0002](docs/adr/0002-background-worker.md).

## Tests and linting

The integration tests run the application against a real MongoDB. Every test file creates its own database with a random name and drops it afterwards, so existing data is not touched.

```bash
docker run -d --name quickforms-test-mongo -p 127.0.0.1:27017:27017 mongo:8
cd backend
npm test              # unit, integration and user-flow tests with a coverage report
npm run test:unit     # unit tests only, no database needed
npm run lint          # also available in frontend/
```

Set `TEST_MONGODB_URL` if MongoDB is not on `mongodb://127.0.0.1:27017`.

## Building for Production

```bash
cd frontend
npm run build
```

The production-ready static files are output to `frontend/dist/`. Serve them with any static file server or configure Express to serve them.

## Roles

| Role | Capabilities |
|------|-------------|
| **Editor** | Create, edit, delete, and publish forms; view responses to own forms |
| **Filler** | Browse open forms, submit responses, view own submission history |

Both roles are self-selectable at signup. An editor only has elevated rights over their own forms.

## API Overview

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| POST | /api/users/signup | — | Register; body: `{ username, email, password, role }` |
| POST | /api/users/login | — | Login; returns JWT token |
| GET | /api/users/profile | required | Returns current user |
| GET | /api/forms/ | — | List all open forms (paginated) |
| POST | /api/forms/ | editor | Create a new form |
| GET | /api/forms/:id | optional | View a single form |
| PUT | /api/forms/:id | editor | Update own form |
| DELETE | /api/forms/:id | editor | Delete own form (cascades to responses) |
| PATCH | /api/forms/:id/status | editor | Toggle `isOpen` |
| GET | /api/forms/:id/stats | editor | Statistics of own form: totals, last 30 days (UTC), per question rates, option counts, latest text answers |
| POST | /api/forms/:id/exports | editor | Request a CSV export of own form's responses (`202` + `jobId`; `409` if one is already in progress) |
| GET | /api/exports/:jobId | editor | State and progress of own export |
| GET | /api/exports/:jobId/download | editor | Download the finished CSV |
| GET | /api/forms/my-forms | editor | List own forms (paginated) |
| POST | /api/responses/ | required | Submit a response (one per user per form) |
| GET | /api/responses/my-responses | required | List own submissions (paginated) |
| GET | /api/responses/:id | required | View a single response |
| GET | /api/responses/form/:formId | editor | List all responses to own form (paginated) |

Paginated endpoints accept `?page=1&limit=20` query parameters (max limit: 100).

### Operational endpoints

| Method | Path | Notes |
|--------|------|-------|
| GET | /healthz | Liveness: the process is up (does not check the database) |
| GET | /readyz | Readiness: `200` only when MongoDB answers a ping, otherwise `503` |
| GET | /api/version | Returns `{ version, gitSha }` from `APP_VERSION` / `GIT_SHA` |
| GET | /metrics | Prometheus metrics: HTTP rate and duration per route template, business counters, Node.js runtime |

On `SIGTERM` / `SIGINT` the backend stops accepting connections, finishes in-flight requests and closes the database connection.

The backend writes structured JSON logs to stdout, one line per request (health probes excluded). Each request gets an id, returned in the `X-Request-Id` response header; a short `X-Request-Id` sent by the caller is reused. Headers, request bodies and client addresses are not logged.
