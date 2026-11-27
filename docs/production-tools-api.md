# Production workspace API

Short Clips uses the existing authenticated Jobs API. The worker resolves YouTube or Vimeo from the submitted HTTPS URL. Long Clips uses the authenticated routes documented in [Long Clips backend](../backend/docs/long-clips.md). The UI displays the stage returned by the backend when a percentage is unavailable.

The existing clip and Studio APIs expose transcripts or caption settings only as part of their own jobs and projects. The standalone Add Captions and Transcription routes show their unavailable state until dedicated operations are deployed.

## Add Captions

- `POST /caption-jobs/estimate` accepts a source asset ID or a supported source URL and validated caption settings. Return the measured duration, a description of the source, enabled settings and a credit quote with `pricingVersion`, `totalCredits`, `availableCredits` and `canProceed`.
- `POST /caption-jobs` accepts the same inputs plus `operationId`, `authorizedCredits` and `pricingVersion`. Return the persistent job. Accept caption text or style overrides only if the render worker consumes them. Reuse the operation ID for transport retries.
- `GET /caption-jobs/:id` returns the source title, duration, media dimensions, settings, status, stage, optional measured progress, safe failure details and download availability. `GET /caption-jobs` lists the signed-in user’s jobs with a cursor.
- `GET /caption-jobs/:id/preview` returns `{ url, expiresInSeconds }` for the original media. `GET /caption-jobs/:id/download` returns an expiring MP4 attachment URL once the original-aspect render is complete.

## Transcription

- `POST /transcription-jobs/estimate` accepts a supported audio/video asset ID or source URL. Return the measured duration, source information and the credit quote if the endpoint bills for transcription.
- `POST /transcription-jobs` accepts the same source plus an idempotent `operationId`, and `authorizedCredits` and `pricingVersion` if billed. Return the persistent job.
- `GET /transcription-jobs/:id` returns source metadata, status, stage, optional measured progress and safe failure details. A successful result contains ordered `segments: { startTime, endTime, text }[]` in source-relative seconds and optionally language. `GET /transcription-jobs` lists the signed-in user’s jobs with a cursor.
- `GET /transcription-jobs/:id/preview` returns an expiring playable source URL for timestamp seeking. Return format availability and provide `GET /transcription-jobs/:id/download?format=txt|srt` for supported attachment exports.

Both APIs should use the shared Blynta success and error envelopes and authorize every job, asset and signed URL. If uploads are supported, expose accepted MIME types, size limits and an authenticated upload initiation endpoint that returns a short-lived upload URL and source asset ID. Surface retry and cancellation controls only once the corresponding endpoints and state transitions exist.
