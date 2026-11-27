# Long Clips backend

All routes use bearer JWT authentication and the standard Blynta response envelope. The table describes the success payload under `data`. The shared types are available through `@blynta/types`.

| Method and route | Request | `data` |
| --- | --- | --- |
| `POST /long-clips/estimate` | `sourceUrl`, optional `durationRange` and `instruction` | `LongClipAnalysisEstimate` with verified source seconds, source credits, pricing version and wallet information |
| `POST /long-clips` | Estimate inputs and `operationId`, `sourceSeconds`, `pricingVersion`, `authorizedCredits` | `LongClipJob` |
| `GET /long-clips` | Optional `limit` (1–50) and `after` cursor | `{ items: LongClipJob[], nextCursor? }` |
| `GET /long-clips/:jobId` | | `LongClipJob` |
| `GET /long-clips/:jobId/preview` | | `{ url, expiresInSeconds, durationSeconds }` |
| `POST /long-clips/:jobId/cancel` | | `LongClipJob` |
| `POST /long-clips/:jobId/exports/estimate` | `suggestionId`, optional `startTime`, `endTime` and `captions` | `LongClipExportEstimate` with resolved timestamps, render credits, pricing version and wallet information |
| `POST /long-clips/:jobId/exports` | Export estimate inputs and `operationId`, `pricingVersion`, `authorizedCredits` | `LongClipExport` |
| `GET /long-clips/:jobId/exports` | Optional `limit` and `after` | `{ items: LongClipExport[], nextCursor? }` |
| `GET /long-clips/:jobId/exports/:exportId` | | `LongClipExport` |
| `POST /long-clips/:jobId/exports/:exportId/retry` | `{ attempt }` from the failed export | `LongClipExport` with its updated attempt |
| `POST /long-clips/:jobId/exports/:exportId/cancel` | | `LongClipExport` |
| `GET /long-clips/:jobId/exports/:exportId/download` | | `{ url, expiresInSeconds }` with an MP4 attachment URL |

Send `"5-10"` (the default) or `"10-20"` for `durationRange`. Timestamps are source-relative seconds. A job returns up to three suggestions in rank order, each with `id`, `title`, `summary`, `startTime` and `endTime`. The preview URL plays the source and the caller seeks to those timestamps. Preview and download URLs expire after 900 seconds.

Each analysis or export uses a caller-generated UUID as its `operationId` and returned ID. Use the estimate's `totalCredits` as `authorizedCredits`. Repeat the same body and UUID for an interrupted submission. An export without timestamp overrides uses its suggestion's range. The server verifies adjusted ranges against the job's duration limits and measured source bounds.

Jobs and exports expose `status`, optional `stage` and safe `failure` codes. Analysis with zero suitable suggestions ends at `no_suggestions`. A failed export can reopen its original credit authorization by retrying with the current `attempt`. Each export has its own state and billing. Completion and the wallet charge commit together. An unsuccessful or cancelled operation releases its hold.

## Deployment

- Enable `BILLING_CREDITS_V2=true`. Use the existing MongoDB replica set or sharded cluster, credit-ledger indexes and Redis instance. The pricing snapshot uses the existing source and output duration rates.
- Deploy the API and the media worker. `MEDIA_WORKER_ROLE=pipeline` consumes `long-clip-analysis`. `MEDIA_WORKER_ROLE=render` consumes `long-clip-export`. `all` consumes both. The export queue renders MP4s directly with FFmpeg, with one Long Clips export active per render worker process. Credit reconciliation checks durable work and recreates missing queue jobs.
- Configure a default registered model for highlight detection and its provider credentials. The pipeline also requires the existing transcription configuration, yt-dlp, Deno, FFmpeg and FFprobe. Render workers need FFmpeg with libx264, AAC and libass, FFprobe, and the existing caption font setup. Allocate scratch space for the source and intermediate MP4 on each render worker.
- Configure private R2 storage. Long Clips writes to `job-sources/long-clips/` in the private source bucket and can reuse verified compatible YouTube source objects. Keep source and export objects available for the period when jobs remain visible. Apply the same private-bucket CORS policy used for browser previews.
- Deploy the generated contract artifacts with the backend. On clusters where Mongoose auto-index creation is off, create the listing index in the application database with `db.long_clip_work.createIndex({ userId: 1, kind: 1, parentId: 1, createdAt: -1, _id: -1 })`. The collection's built-in `_id` index enforces operation identity. The existing `PipelineArtifact` and credit operation indexes cover the new artifact and operation types. Existing records require no backfill.

## Controlled integration test

Point `LONG_CLIPS_TEST_MONGO_URI` at a test replica set and `LONG_CLIPS_TEST_REDIS_PORT` at a local test Redis port. From `backend`, run `npm test -- --runInBand long-clip`. The test uses an isolated database and BullMQ prefix, a synthetic MP4, and an HTTPS storage fixture. Source retrieval, transcription and model output are controlled. The test uses real FFmpeg, queues, wallet transactions, and R2 signing.

Staging verification still needs live YouTube and Vimeo retrieval from the deployed pipeline worker, selection and transcription with the configured providers, browser seeking against signed R2 URLs, and render timings and scratch-space usage at the supported source and export limits.
