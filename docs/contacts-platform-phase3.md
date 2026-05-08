# Contacts Platform Phase 3

## Updated Folder Structure

```text
apps/
  api/
    prisma/
      schema.prisma
    src/
      modules/
        contacts/
        imports/
        processing/
        queue/
        realtime/
        suppression/
        uploads/
  web/
    src/
      components/
        contacts/
          batch-history.tsx
          bulk-actions.tsx
          contact-details-drawer.tsx
          contacts-table.tsx
          filters.tsx
          import-wizard.tsx
          progress-ring.tsx
          quota-banner.tsx
          suppression-list.tsx
      hooks/
        contacts/
          useBulkActions.ts
          useContacts.ts
          useImportJob.ts
        use-debounced-value.ts
      services/
        contacts.api.ts
        imports.api.ts
      store/
        contacts-store.ts
      pages/
        contacts-page.tsx
        imports-page.tsx
        upload-page.tsx
packages/
  shared/
    src/
      types.ts
```

## Frontend Architecture

- The route layer is now thin and stable.
- `contacts-page.tsx` composes filters, bulk actions, virtualized table, suppression summary, and quick-view drawer.
- `imports-page.tsx` composes status filtering, live import subscriptions, retry controls, and failed-row export.
- `upload-page.tsx` delegates to `ImportWizard`, preserving the existing upload flow while moving orchestration into a reusable component.

## Backend Module Structure

- `contacts` remains the primary query/mutation surface for contact lifecycle, tagging, restore, export, and detail retrieval.
- `imports` now owns operational import controls: list, detail, pause, resume, retry, and failed-row export.
- `processing` remains the ingestion engine entrypoint for parsing, validation, transformation, deduplication, and storage.
- `queue` remains the BullMQ orchestration layer and now supports custom Bull job ids for safe requeues.
- `realtime` continues to publish socket progress events, now fully consumed by subscribed frontend job rooms.

## Prisma Schema Coverage

The current schema already supports the enterprise baseline for this phase:

- Multi-tenant ownership via `Workspace`, `WorkspaceMember`, and workspace-scoped relations.
- Contact ingestion lineage via `UploadedFile`, `Job`, `ContactImport`, `ImportError`, and `JobCheckpoint`.
- Contact governance via `Contact`, `Tag`, `ContactTag`, `SuppressionEntry`, `CustomField`, `ContactCustomFieldValue`, `Activity`, and `AuditLog`.
- Queue resilience via `FailedJob`, `DeadLetterJob`, `OutboxEvent`, and `WorkerHeartbeat`.

No destructive schema rewrite was introduced in this phase.

## Queue Architecture

- Uploads create `UploadedFile`, `Job`, and `ContactImport` records in a single transaction.
- `QueueService.enqueueProcessingJob()` now accepts an optional `bullJobId`, which allows safe requeues without colliding with a prior completed Bull job id.
- Retry flow resets `ImportError` rows, `JobCheckpoint` rows, import counters, and job counters before re-enqueueing.
- Existing DLQ, failure recorder, outbox, and heartbeat modules remain intact.

## Contacts Ingestion Pipeline

1. Upload streams to object storage through `UploadsService`.
2. Outbox queues processing work.
3. `ProcessingWorker` pulls a job from BullMQ.
4. `ParsingService` streams CSV rows or chunks XLSX rows from `exceljs`.
5. `ValidationService` sanitizes input and rejects malformed records.
6. `TransformationService` normalizes email and phone values.
7. `DeduplicationEngine` rejects in-batch collisions.
8. `StorageService` upserts into tenant-scoped contacts and applies suppression state.
9. `ProcessingService` checkpoints progress, publishes realtime events, and marks completion or failure.

## WebSocket Implementation

- Backend socket gateway already authenticates JWT users and exposes `subscribe.job`.
- `useRealtime()` remains the central event listener.
- `useImportJob()` now subscribes the client to active job rooms so `job.progress` and `job.completed` events actually flow into the UI.
- Import history merges live socket state with query state and only polls while imports remain active.

## React Query Hooks

- `useContacts()` uses `useInfiniteQuery` with debounced filters, shared query keys, and flattened cached pages.
- `useBulkActions()` performs optimistic cache updates for tag assignment, soft delete, restore, and scoped export.
- `useImportJob()` attaches active imports to websocket rooms and exposes live progress snapshots.

## Zustand Stores

- `contacts-store.ts` centralizes filter state, row selection, and contact drawer state.
- Existing `ui-store.ts` continues to own notifications and live progress caches.
- Existing `auth-store.ts` remains the session source of truth.

## API Contracts Added or Extended

- `GET /api/v1/imports/:id/errors/export`
  - Returns a CSV containing failed/duplicate row context for remediation workflows.
- `POST /api/v1/imports/:id/retry`
  - Resets counters and checkpoints, requeues the import, and preserves the original upload object.
- Existing contacts and imports endpoints remain backward compatible.

## Component Implementations

- `contacts-table.tsx`
  - Manual windowing over TanStack row models for virtualized rendering.
  - Infinite scroll trigger near the bottom of the viewport.
- `bulk-actions.tsx`
  - Bulk tag, delete, restore, and export controls.
- `contact-details-drawer.tsx`
  - Fast in-page inspection of tags, metadata, custom fields, and activity history.
- `batch-history.tsx`
  - Operational card view for import progress, failures, retry, and export actions.
- `import-wizard.tsx`
  - Encapsulated upload and auto-send workflow.

## Performance Optimizations

- Debounced filter inputs prevent query churn.
- Infinite query pagination avoids loading full contact datasets up front.
- Virtualized rendering reduces mounted DOM rows.
- Optimistic updates hide round-trip latency for bulk mutations.
- Query cache invalidation is scoped to domain keys.
- Import pages refetch only while active imports exist.
- Retry flow reuses object storage payloads instead of re-uploading files.

## Docker and Runtime Notes

- Existing runtime assets remain the deployment baseline:
  - `docker-compose.yml`
  - `apps/api/Dockerfile`
  - `apps/web/Dockerfile`
- This phase does not replace infra contracts; it builds on the existing Dockerized PostgreSQL, Redis, MinIO, and Mailhog layout.

## Production Best Practices Applied

- Preserve working routes and API compatibility instead of forcing a framework rewrite.
- Keep tenant-scoped queries and mutations explicit.
- Avoid loading unbounded contact tables into the DOM.
- Requeue imports idempotently by resetting checkpoints before reprocessing.
- Surface failed-row exports to support human remediation loops.
- Keep websocket progress additive to polling rather than replacing it entirely.
- Prefer typed service boundaries over direct page-level HTTP calls.
