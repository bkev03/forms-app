# QuickForms

[![ci](https://github.com/bkev03/forms-app/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/bkev03/forms-app/actions/workflows/ci.yml)
[![release](https://github.com/bkev03/forms-app/actions/workflows/release.yml/badge.svg)](https://github.com/bkev03/forms-app/actions/workflows/release.yml)

Full-stack survey editor and filler web application built with the MERN stack, together with its DevOps setup: containers, CI/CD, infrastructure as code, GitOps deployment to two environments and observability.

- **Editor:** creates and publishes forms, views statistics, exports the responses to CSV.
- **Filler:** fills in published forms (once per form) and reviews their own responses.

Both roles are self-selectable at signup. An editor only has elevated rights over their own forms.

## Overview

```text
browser (React) --> frontend (nginx) --/api--> backend (Express) --> MongoDB
                                                                        ^
                                              worker (CSV export) ------+
```

- **Backend:** Node.js, Express 5, Mongoose, MongoDB 8
- **Frontend:** React 18, Vite 6, React Router 7

## Documentation

The detailed documents are written in Hungarian.

| Document | Content |
|---|---|
| [User flows](docs/user-flows.md) | the four main flows, including error and recovery paths |
| [Architecture](docs/architecture.md) | components, deployment, release path, decisions, alternatives |
| [Project documentation](docs/documentation.md) | functional and non-functional requirements |
| [SLOs and observability](docs/slo.md) | indicators, objectives, alerts, logs |
| [Security](docs/security.md) | secret handling and rotation, scans |
| [Experiments](docs/reliability/experiments.md), [postmortem](docs/postmortems/2026-12-13-database-outage.md) | resilience tried out |
| Runbooks: [backup](docs/runbooks/backup-restore.md), [rollback](docs/runbooks/rollback.md) | operational tasks |
| [Decisions (ADR)](docs/adr/) | reasoning and rejected alternatives |

## Prerequisites

- Linux, or WSL2 (Ubuntu) on Windows, with Docker Engine including Compose.
- At least 8 GB of memory is recommended for the full cluster.
- The other tools (`make`, `jq`, kubectl, kind, Helm, OpenTofu, k6, Node.js) are installed by an Ansible playbook, the binaries in pinned versions with checksum verification:

```bash
git clone https://github.com/bkev03/forms-app.git
cd forms-app
bash scripts/bootstrap-host.sh      # asks for the sudo password
```

## Quick start with Docker Compose

```bash
make env up seed smoke
```

The application is then available on <http://localhost:8080>. The demo users share the password `SEED_PASSWORD` from `.env` and sign in with their e-mail address: `alice@example.com`, `bob@example.com`, `carol@example.com` (editors), `dave@example.com`, `eve@example.com`, `frank@example.com` (fillers).

| Command | What it does |
|---|---|
| `make env` | creates `.env` with random secrets (an existing file is kept) |
| `make up` | builds and starts frontend, backend, worker and MongoDB, waits until healthy |
| `make seed` / `make seed-load` | demo data / large data set for trying out export and load |
| `make smoke` | plays the main user flows against the running stack |
| `make logs` / `make ps` | logs / state of the services |
| `make down` / `make clean` | stops the stack / also deletes the database |
| `make scan` | SBOM and security scan (`reports/`) |

## Full environment (Kubernetes, GitOps)

```bash
make cluster
```

OpenTofu creates the local kind cluster, the namespaces and random secrets, and installs Prometheus, Grafana and Argo CD. Argo CD then deploys the application **from the GitHub repository**: the `develop` branch to the dev environment, the `main` branch to production. Local changes that are not pushed do not get there. The first synchronisation can take a few minutes:

```bash
kubectl --context kind-quickforms -n argocd get applications
```

| Interface | Address | Sign in |
|---|---|---|
| dev environment (with demo data) | <http://localhost:8081> | demo users, password below |
| production environment (empty) | <http://localhost:8082> | sign up |
| Argo CD | <http://localhost:8090> | `admin`, `make argocd-password` |
| Grafana (**QuickForms** dashboard) | <http://localhost:8030> | `admin`, `make grafana-password` |

Password of the demo users in dev:

```bash
kubectl --context kind-quickforms -n forms-dev get secret quickforms-seed -o jsonpath='{.data.SEED_PASSWORD}' | base64 -d; echo
```

After a restart of WSL or Docker, start the cluster again with `bash scripts/cluster-start.sh`. Remove it with `make cluster-down` (including the databases).

In a fork, change the repository address (`infra/tofu/platform/variables.tf`, `deploy/argocd/apps/`) and the image location (`deploy/helm/forms-app/values.yaml`).

## Operations

| Task | Command |
|---|---|
| backup | `make backup ENV=prod` |
| restore | `make restore ENV=prod FILE=backups/<file>` ([runbook](docs/runbooks/backup-restore.md)) |
| roll back a version | `git revert` ([runbook](docs/runbooks/rollback.md)) |
| load test | `make load ENV=dev` (creates test users in that environment) |

## CI/CD

| Event | What happens |
|---|---|
| push to `develop` | lint, tests, smoke test, chart and security checks, images pushed to GHCR, dev environment updated |
| pull request to `main` | the same checks, without publishing images or deploying |
| merge to `main` | Argo CD aligns production with `main` (chart, settings, image tag); a new application version arrives with the change from the promotion pull request |
| `vX.Y.Z` tag | versioned images, GitHub Release with SBOMs, promotion pull request for the production version |

The dev environment is updated by a bot commit on `develop`, so run `git pull --rebase` before the next push.

## Development without Docker Compose

Needs Node.js 24 (see `.nvmrc`) and a reachable MongoDB.

```bash
cd backend && npm ci
cd ../frontend && npm ci
```

Create `backend/.env` (see [backend/.env.example](backend/.env.example)):

```env
PORT=<port>                          # default: 5001
MONGODB_URL=<mongodb_connection_string>
JWT_SECRET=<jwt_secret>              # at least 32 characters
CORS_ORIGIN=<frontend_url>
LOG_LEVEL=info                       # optional: fatal, error, warn, info, debug, trace, silent
SEED_PASSWORD=<demo_user_password>   # only needed for the seed script
```

`frontend/.env` is optional; [frontend/.env.example](frontend/.env.example) describes `VITE_API_URL` and `VITE_PROXY_TARGET`.

```bash
# in three separate terminals
cd backend && npm run dev       # API
cd backend && npm run worker    # CSV export; without it exports stay "pending"
cd frontend && npm run dev      # Vite dev server
```

The worker serves `/healthz`, `/readyz` and `/metrics` on `WORKER_PORT` (default `9100`). Optional settings: `WORKER_POLL_MS` (default 2000), `WORKER_LEASE_MS` (default 30000) and `WORKER_SIMULATED_DELAY_MS` (default 0; pause per 500 rows, for demonstrating progress).

**Demo data:** `npm run seed` fills an empty database; `SEED_PASSWORD` must be a strong password (min. 8 characters with lowercase, uppercase, number and symbol). `npm run seed:load` adds 20000 responses to one form (`LOAD_RESPONSES`, max. 50000). Both refuse to run when `NODE_ENV=production`.

### Tests and linting

```bash
make install lint test          # the tests use a temporary MongoDB container
```

Or by hand in `backend/`, with MongoDB running: `npm test` (unit, integration and user-flow tests with a coverage report), `npm run test:unit` (no database needed), `npm run lint`. Set `TEST_MONGODB_URL` if the database is elsewhere. Every test file creates its own database with a random name and drops it afterwards.

## API Overview

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | /api/users/signup | — | Register; body: `{ username, email, password, role }` |
| POST | /api/users/login | — | Login; returns JWT token |
| GET | /api/users/profile | required | Returns current user |
| GET | /api/forms | — | List all open forms (paginated) |
| POST | /api/forms | editor | Create a new form |
| GET | /api/forms/my-forms | editor | List own forms (paginated) |
| GET | /api/forms/:id | optional | View a single form; a closed one only for its owner |
| PUT | /api/forms/:id | editor | Update own form |
| DELETE | /api/forms/:id | editor | Delete own form (cascades to responses) |
| PATCH | /api/forms/:id/status | editor | Toggle `isOpen` |
| GET | /api/forms/:id/stats | editor | Statistics of own form: totals, last 30 days (UTC), per question rates, option counts, latest text answers |
| POST | /api/forms/:id/exports | editor | Request a CSV export of own form's responses (`202` + `jobId`; `409` if one is already in progress) |
| GET | /api/exports/:jobId | editor | State and progress of own export |
| GET | /api/exports/:jobId/download | editor | Download the finished CSV |
| POST | /api/responses | required | Submit a response (one per user per form) |
| GET | /api/responses/my-responses | required | List own submissions (paginated) |
| GET | /api/responses/:id | required | View a single response (its author or the form owner) |
| GET | /api/responses/form/:formId | editor | List all responses to own form (paginated) |

Paginated endpoints accept `?page=1&limit=20` query parameters (max limit: 100).

### Operational endpoints

| Method | Path | Notes |
|---|---|---|
| GET | /healthz | Liveness: the process is up (does not check the database) |
| GET | /readyz | Readiness: `200` only when MongoDB answers a ping, otherwise `503` |
| GET | /api/version | Returns `{ version, gitSha }` |
| GET | /metrics | Prometheus metrics (not reachable through the frontend) |

On `SIGTERM` / `SIGINT` the backend stops accepting connections, finishes in-flight requests and closes the database connection. It writes structured JSON logs to stdout, one line per request (health probes excluded). Each request gets an id, returned in the `X-Request-Id` response header; headers, request bodies and client addresses are not logged.
