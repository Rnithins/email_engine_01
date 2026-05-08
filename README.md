# Upload Email Platform

Enterprise-grade CSV/XLSX upload, processing, and email automation platform built as a monorepo with NestJS, React, BullMQ, Redis, PostgreSQL, S3-compatible storage, and Docker.

## Workspaces

- `apps/api`: NestJS API, workers, Prisma schema, WebSocket gateway, queue engine
- `apps/web`: React + TypeScript + Tailwind dashboard
- `packages/shared`: shared types and constants
- `infra`: Nginx, Prometheus, Grafana provisioning

## Quick start

1. Copy `.env.example` to `.env`
2. Run `docker compose up --build`
3. Open `http://localhost`
4. Swagger: `http://localhost/api/docs`
5. Grafana: `http://localhost:3001`

## Local development

```bash
npm install
npm run dev:infra
cp .env.local.example .env.local
npm run dev
```

This starts the API, worker, and Vite web app together.
Use `http://localhost:5173` for the dashboard and `http://localhost:4000/api/docs` for Swagger.

`.env` remains Docker-oriented for `docker compose up --build`.
`.env.local` overrides only the hostnames needed when the API and worker run directly on your machine.

## Architecture

- Upload API streams multipart files to S3-compatible storage using multipart upload
- PostgreSQL stores users, jobs, contacts, audit logs, email campaigns, and DLQ state
- Redis + BullMQ drive processing, email, retry, and dead-letter queues
- Workers stream files from object storage, process rows in batches, and emit live progress events
- Outbox events guarantee retry-safe queue publication after database commits
- Prometheus metrics and Pino logs provide observability

## Reliability notes

- Idempotent writes are enforced with natural keys and unique idempotency tokens
- Failed jobs are captured in both `failed_jobs` and `dead_letter_jobs`
- Workers maintain heartbeat records and support graceful shutdown
- Email sends use per-contact idempotency keys and exponential backoff

## Testing

```bash
npm run test
npm run test:e2e
npm run smoke:contacts-engine
```

`npm run smoke:contacts-engine` exercises the live local stack end to end:
registration, workspace-scoped CRUD, CSV upload/import, contact actions, export,
and a pause/resume validation on a larger generated CSV.
