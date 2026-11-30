# Clipping Projects API

`/projects` is the authenticated API for creating and reading video clipping projects. Choose a duration range, estimate the credits, then submit the approved estimate. The backend selects the processing strategy.

| `durationRange` | Output duration                                                                                | Source           | Workflow                                                                             |
| --------------- | ---------------------------------------------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------ |
| `short`         | Up to 60 seconds. Sources of at least 10 minutes use the existing 45–60-second selection rule. | YouTube          | Analyze, automatically render vertical clips with captions where available, deliver. |
| `5-10`          | 300–600 seconds                                                                                | YouTube or Vimeo | Analyze, review suggested clips, approve and render selected exports, deliver.       |
| `10-20`         | 600–1,200 seconds                                                                              | YouTube or Vimeo | Same review and export flow.                                                         |

Use an HTTPS video URL on a supported host. Source duration is verified and capped at four hours. Generation may return zero clips if no suitable moment fits. Long exports preserve the source aspect ratio. Short source resolution is selected by the existing plan policy.

## Routes

All routes require `Authorization: Bearer <token>`. Successful requests use the standard envelope `{ "success": true, "data": ..., "timestamp": "...", "path": "..." }`. GET returns 200 and POST returns 201. Errors use `{ "success": false, "error": { "message": "...", "code": "..." }, "timestamp": "...", "path": "..." }`. Validation errors can include `error.details`. An unknown ID, another account’s resource, or a clip under the wrong parent returns 404. A valid resource with an unavailable action or stale approval generally returns 409. Existing billing and rate limits apply.

| Method | Path                                                 | Request                       | `data`                                                                             |
| ------ | ---------------------------------------------------- | ----------------------------- | ---------------------------------------------------------------------------------- |
| POST   | `/projects/estimate`                                 | Estimate input                | Project estimate                                                                   |
| POST   | `/projects`                                          | Creation input with approval  | Project                                                                            |
| GET    | `/projects`                                          | `limit`, `after`              | Page of projects                                                                   |
| GET    | `/projects/:projectId`                               |                               | Project                                                                            |
| GET    | `/projects/:projectId/progress`                      |                               | `{ projectId, progress, attempt, failure, actions, updatedAt }`                    |
| GET    | `/projects/:projectId/preview`                       |                               | `{ url, expiresInSeconds, durationSeconds }` for a source preview, where available |
| POST   | `/projects/:projectId/retry`                         | `{ attempt }`                 | Project                                                                            |
| POST   | `/projects/:projectId/cancel`                        |                               | Project                                                                            |
| GET    | `/projects/:projectId/clips`                         | `limit`, `after`              | Page of clips                                                                      |
| GET    | `/projects/:projectId/clips/:clipId`                 |                               | Clip                                                                               |
| POST   | `/projects/:projectId/clips/:clipId/export/estimate` | Export settings               | Export estimate                                                                    |
| POST   | `/projects/:projectId/clips/:clipId/export`          | Export settings with approval | Exported clip record                                                               |
| POST   | `/projects/:projectId/clips/:clipId/retry`           | `{ attempt }`                 | Clip                                                                               |
| POST   | `/projects/:projectId/clips/:clipId/cancel`          |                               | Clip                                                                               |
| GET    | `/projects/:projectId/clips/:clipId/download`        |                               | `{ url, expiresInSeconds }`                                                        |
| POST   | `/projects/:projectId/clips/:clipId/download`        | `{ actionId: UUID }`          | `{ url, expiresInSeconds, requestId?, actionId? }`                                 |

Both lists return `{ items, nextCursor }`. The default limit is 20, with an allowed range of 1–50. Pass the previous `nextCursor` as `after`. A null cursor marks the end. Projects sort by creation time descending. At equal timestamps, short records come first and each collection uses descending ID order. The cursor refers to an existing resource in the same list. Start from the first page if it has been deleted. Short clips follow the original clip order. Long suggestions are listed in ranked order, followed by export records ordered newest first.

## Requests and estimates

The estimate input requires `sourceUrl` and `durationRange`. Optional `settings` may contain:

- `instruction`, up to 2,000 characters. Short analysis requires a paid plan for custom instructions.
- `stylePreset` for short analysis. Use `default`, `meme`, `sad`, or `motivational`. The last three require a paid plan.
- `modelId` for short analysis. Supply an authorized registry model ID or omit it for automatic selection. Discover choices with `GET /jobs/style-presets` and `GET /ai/models/available?task=highlight_detection`.

A short estimate can accept top-level `maxOutputSeconds` to quote an alternate output budget within the existing policy. To revise a short project’s failed source authorization, supply `reviewProjectId` on the estimate for the original source URL. The API incorporates any saved measured duration. Use the resulting quote and a new operation ID for creation.

A project estimate returns `{ durationRange, source: { url, platform, title, durationSeconds }, billing, clipTarget }`. `clipTarget` is `{ min, max }` for short analysis and null for long analysis.

Creation takes the same source, duration range and settings, plus `approval: { operationId, sourceSeconds, maxOutputSeconds, authorizedCredits, pricingVersion }`. Copy the source seconds, output seconds and pricing version from the estimate’s `billing`, and copy `totalCredits` to `authorizedCredits`. Long analysis quotes use zero output seconds. Estimates create no hold.

The export estimate input is `{ startTime?, endTime?, captions? }`. Timestamps are in source seconds. They default to the suggested bounds and must fit the selected duration range and source. `captions` defaults to false. An export estimate returns `{ projectId, clipId, startTime, endTime, captions, billing }`. To submit, send the same settings and `approval: { operationId, authorizedCredits, pricingVersion }` from the export quote. The returned clip has its own ID. `originClipId` is the suggested clip ID.

All estimates use the existing credit fields `sourceSeconds`, `maxOutputSeconds`, `pricingVersion`, `sourceCredits`, `renderCredits`, `totalCredits`, `available`, `availableCredits`, `reservedCredits`, `estimatedSourceCredits`, `estimatedOutputCredits`, `maximumReservation`, `remainingAfterReservation`, `hasEnoughCredits`, `creditsNeeded`, `canProceed`, and `enabled`.

Use a new UUID per approval. Replay the same request and UUID after a timeout. An existing operation returns the original resource, including after it has completed. Changing the request or using the same UUID for other work returns a conflict. Retries take the failed record’s `attempt` and reuse its approval. A replay of the preceding attempt returns current state or can encounter a concurrent claim. Read current state before choosing to retry a newer failure.

Short projects retain the existing source and output hold and charge for delivered clip duration plus the source when there is delivered output. Long projects reserve and settle source analysis and each export separately. Existing processing rules release unused holds. Project `billing` is for the initial operation and an exported clip’s `billing` is for that export.

## Response shapes

The project shape is shared by every duration:

```ts
type Project = {
  id: string;
  durationRange: 'short' | '5-10' | '10-20';
  createdAt: string;
  updatedAt: string;
  source: {
    url: string;
    platform: string;
    title: string | null;
    durationSeconds: number | null;
    thumbnailUrl: string | null;
    uploader: string | null;
    description: string | null;
    keywords: string | null;
    hashtags: string[];
  };
  settings: {
    instruction: string | null;
    stylePreset: string | null;
    modelId: string | null;
  };
  progress: Progress;
  attempt: number;
  failure: {
    code: string;
    message?: string;
    requiresApproval?: boolean;
    retryAvailable?: boolean;
  } | null;
  actions: { retry: boolean; cancel: boolean; preview: boolean };
  billing: Billing | null;
};
```

The clip shape represents suggestions and rendered clips:

```ts
type Clip = {
  id: string;
  projectId: string;
  originClipId: string | null;
  startTime: number;
  endTime: number;
  durationSeconds: number;
  createdAt: string | null;
  updatedAt: string | null;
  captions: boolean | null;
  media: {
    durationSeconds: number;
    width: number | null;
    height: number | null;
    displayAspectRatio: number | null;
  } | null;
  metadata: {
    title: string | null;
    summary: string | null;
    reason: string | null;
    score: number | null;
    tags: string[];
    style: string | null;
    hookText: string | null;
    emojis: string[];
  };
  progress: Progress;
  attempt: number;
  failure: {
    code: string;
    message?: string;
    reason?: string;
    stage?: string;
    failedAt?: string;
    attempt?: number;
    retryAvailable?: boolean;
  } | null;
  actions: {
    retry: boolean;
    export: boolean;
    download: boolean;
    cancel: boolean;
  };
  billing: Billing | null;
};

type Progress = {
  stage: 'analysis' | 'review' | 'rendering' | 'delivery';
  status:
    | 'queued'
    | 'processing'
    | 'review'
    | 'suggested'
    | 'completed'
    | 'no_clips'
    | 'failed'
    | 'cancelling'
    | 'cancelled';
  step: string | null;
  percent: number | null;
  estimatedRemainingSeconds: number | null;
};

type Billing = {
  authorized: number;
  held: number;
  charged: number;
  status: 'reserved' | 'settled';
  pricingVersion: string;
};
```

- `review` means suggestions are ready for export. `suggested` applies to those clips. An active export puts the long project in `rendering`. When no export is active, the project is `completed` if an export was delivered and `review` otherwise. A failed or cancelled export keeps its own status and can be retrieved by ID.
- `no_clips` is terminal. `failed` and `cancelled` preserve the stage where applicable. `cancelling` means short processing is waiting for safe shutdown.
- `step` can include `preparing_source`, `transcribing`, `detecting_highlights`, `selecting`, `cutting`, `captioning`, or `uploading`. Percent and ETA are nullable. Short detail and progress reads include live render progress when available. The project feed uses stored short progress. Long work reports stage and step.
- Use `actions` to determine what is available. Project retry is supported for eligible short failures. Clip retry is supported for eligible short renders and failed long exports. Long suggestions support an explicit export quote and submission. An active long export can be cancelled by clip ID.
- Download responses carry short-lived signed URLs. GET retrieves a URL for use in preview or download. POST carries the existing short clip download activity, deduplicated by `actionId`. Long downloads carry the existing export URL behavior.

## Example calls

These shell examples require `curl`, `jq` and `uuidgen`. Set `API` to the backend URL and `TOKEN` to an access token. Use a source with a suitable duration for each range. The examples build approval bodies from live quotes.

```sh
api() {
  curl -fsS -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' "$@"
}

create_project() {
  input=$1
  quote=$(api --data "$input" "$API/projects/estimate") || return
  body=$(jq -cn --argjson input "$input" --argjson quote "$quote" \
    --arg operationId "$(uuidgen)" '
    $quote.data.billing as $b |
    $input + {approval: {$operationId, sourceSeconds: $b.sourceSeconds,
      maxOutputSeconds: $b.maxOutputSeconds, authorizedCredits: $b.totalCredits,
      pricingVersion: $b.pricingVersion}}'
  ) || return
  api --data "$body" "$API/projects"
}

short=$(create_project '{"sourceUrl":"https://www.youtube.com/watch?v=REPLACE_SHORT_SOURCE","durationRange":"short","settings":{"stylePreset":"default"}}')
short_id=$(printf '%s' "$short" | jq -r '.data.id')
api "$API/projects/$short_id/progress"
api "$API/projects/$short_id/clips"
# After a clip is delivered:
api "$API/projects/$short_id/clips/$SHORT_CLIP_ID/download"

long=$(create_project '{"sourceUrl":"https://vimeo.com/REPLACE_LONG_SOURCE","durationRange":"10-20"}')
long_id=$(printf '%s' "$long" | jq -r '.data.id')
api "$API/projects/$long_id/progress"
# After progress.status is review:
long_clips=$(api "$API/projects/$long_id/clips")
suggestion_id=$(printf '%s' "$long_clips" | jq -r '.data.items[] | select(.actions.export) | .id' | head -n 1)
export_url="$API/projects/$long_id/clips/$suggestion_id/export"
quote=$(api --data '{"captions":true}' "$export_url/estimate")
body=$(printf '%s' "$quote" | jq -c --arg operationId "$(uuidgen)" '
  .data | {startTime, endTime, captions, approval: {$operationId,
    authorizedCredits: .billing.totalCredits, pricingVersion: .billing.pricingVersion}}')
export=$(api --data "$body" "$export_url")
export_id=$(printf '%s' "$export" | jq -r '.data.id')
api "$API/projects/$long_id/clips/$export_id"
# After progress.status is completed:
api "$API/projects/$long_id/clips/$export_id/download"
```

## Compatibility, verification and rollback

- Existing `/jobs` and `/long-clips` routes continue to serve their current contracts. The projects feed reads their existing collections directly. Use the same short project and clip IDs as `jobId` and `clipId` with `POST /studio/from-clip`, the existing `/jobs/:jobId/clips/:clipId/publications` routes, and existing download links. Use `GET /jobs/:jobId` for the short source transcript. Long project, suggestion and export IDs retain their values. A long export is a clip under the original analysis project.
- The API keeps the existing media keys, work records, history and ledger references. For in-flight submissions, retry through the creation endpoint that received the original request. The legacy short creation endpoint uses its historical operation-key namespace. Save exact returned IDs and use the unified `actions` fields when migrating the frontend.
- No data backfill is required. Deploy with the additive `jobs` feed index `{ userId: 1, createdAt: -1, _id: -1 }`. The schema declares it. If production disables automatic index creation, provision it using the deployment’s normal index process. Verify it with `db.jobs.getIndexes()`. Short retry counters are populated on retry and existing rows default to attempt zero in the API.
- In staging, compare a mixed feed across cursor boundaries and compare detail, download, Studio import and publication IDs against existing records. Submit one approved project per flow and one long export twice with the same request IDs. Verify one initial ledger reservation per operation, then verify settlement and a forced failed retry against credit history. Run `npm test -- --runInBand projects jobs long-clips billing studio youtube` from `backend`. The existing replica-set and long worker tests use `BILLING_TEST_MONGO_URI`, `LONG_CLIPS_TEST_MONGO_URI`, and `LONG_CLIPS_TEST_REDIS_PORT` for isolated test services.
- To roll back, redeploy the previous API. Records created through `/projects` remain readable on the existing routes. Keep short retry counters and all ledger rows. The additive index can stay in place or be removed by name `userId_1_createdAt_-1__id_-1` after rollback if it is unused.
