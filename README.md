# maestria-user-service

Standalone polyrepo for the user service. gRPC server that handles token
validation, role promotion, profile sync, and user lookups for the rest of
the platform.

This repo is part of the `test-microservicios` polyrepo platform. The
topology hub is [maestria-architecture](https://github.com/test-microservicios/maestria-architecture).

## Overview

| Field | Value |
|-------|-------|
| Runtime | Node.js 22 (NestJS 11 microservice) |
| Transport | gRPC, port `50051` |
| Proto package | `user` |
| Contracts | [maestria-grpc-contracts](https://github.com/test-microservicios/maestria-grpc-contracts) — `user.proto` mirrored in `contracts/` |
| Persistence | **JSON files** (documented academic divergence — see below) |
| Auth | None. Auth0 validation lives in `maestria-api-gateway` only. |

## Documented academic divergence: JSON persistence

This service **retains JSON file persistence** for the platform-architecture
change. It is an explicit, documented exception to the
"PG-per-service" target.

**Why this is intentional:**

- The platform-architecture change is about repository topology, not
 data-layer migration. Mixing the two in one slice would conflate
 scope.
- The user service in this monorepo demo uses local JSON to keep
 the academic example self-contained for students — a service that
 touches PostgreSQL just to read/write a small profile blob would add
 setup cost without illuminating the gRPC / bounded-context story.
- Migrating this service to PostgreSQL is a **separate, future change**
 that has its own design considerations (e.g. the auth0 `sub` claim
 as the primary key, the JSON `roles` upgrade map, the Auth0 webhook
 path).

**What this means for the service:**

- `user_profiles.json` and `upgraded_roles.json` are committed to this
 repo. They are seed data for first boot.
- The Dockerfile `COPY`s both files into the image at `/app/`. The
 container's `WORKDIR` is `/app` and `process.cwd()` inside the app
 is `/app` — which is exactly where the controller looks for the
 JSON files (`path.join(process.cwd(), 'user_profiles.json')`).
- A named volume (`user-service-data`) can be mounted at `/app/` to
 persist mutations across container restarts; see `docker-compose.yml`
 (commented out by default for the standalone build).

**Self-bootstrapping `docker run`:**

The service resolves its proto path at startup in this order:

1. `$PROTO_PATH` (explicit override, set by `docker-compose.yml`).
2. `<cwd>/contracts` (local dev: `npm run start:dev` from repo root).
3. `/app/protos` (Docker image: the Dockerfile copies `contracts/` to
   `/app/protos/user.proto`, so `docker run` works with no env vars).

This is why a raw `docker run maestria-user-service` succeeds without
`-e PROTO_PATH=...` — the runtime falls back to the in-image layout.

**If you are reviewing this and thinking "this should use PostgreSQL":**

You are correct, and that is the documented future change. The
`maestria-infra` repo intentionally provisions **only three** databases
(`maestria_catalog`, `maestria_enrollment`, `maestria_sales`) and zero
for user. This is by design — see
[maestria-architecture README](https://github.com/test-microservicios/maestria-architecture#persistence-boundary).

## Local development

```bash
npm ci
npm run start:dev
```

The service expects `user.proto` at `contracts/user.proto` (default
`PROTO_PATH=contracts`) or at whatever `PROTO_PATH` you set in the
environment.

## Build

```bash
npm run build
```

Produces `dist/main.js` ready to run with `node dist/main`.

## Docker

```bash
# Bring up shared infra first (postgres, rabbitmq, minio)
docker network create maestria_network
docker compose -f <maestria-infra>/docker-compose.yml up -d

# Then bring this service up
docker compose up --build
```

The standalone image listens on `:50051` and joins the
`maestria_network` from `maestria-infra`.

## CI

`.github/workflows/ci.yml` runs:

1. `npm ci` — install dependencies.
2. `npm run lint` — placeholder lint that the structural test suite
 covers.
3. `npm test` — `jest` unit tests + the structural `autonomy.test.js`
 and `contracts-sync.test.js` suites.
4. `docker build` — standalone image build.
5. Boot smoke test — starts the image, opens a TCP socket on 50051,
 confirms the gRPC port is listening.

## Contract sync

`contracts/user.proto` and `contracts/index.ts` are byte-equal mirrors
of the source files in
[maestria-grpc-contracts](https://github.com/test-microservicios/maestria-grpc-contracts).
`test/contracts-sync.test.js` enforces that locally.

## Repository layout

```
maestria-user-service/
├── contracts/              # user.proto + generated index.ts (local copy)
├── src/                    # NestJS source
│ ├── main.ts               # proto path -> join(cwd, 'contracts')
│ ├── app.module.ts
│ ├── app.controller.ts     # gRPC controller
│ ├── app.controller.spec.ts
│ ├── app.service.ts
│ ├── auth.guard.ts
│ └── roles.ts
├── test/                   # jest test suites (autonomy + contracts-sync)
├── user_profiles.json      # seed data
├── upgraded_roles.json     # seed data
├── Dockerfile              # standalone (no monorepo prefix paths)
├── docker-compose.yml      # joins external maestria_network
├── .github/workflows/ci.yml
└── README.md
```
