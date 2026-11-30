import type {
  LongClipExport,
  LongClipSuggestion,
} from '@blynta/types/contracts';
import type { CreditOperation } from '../billing/credit.schemas';
import { clipFailure } from '../jobs/clip-failure';
import { jobFailure } from '../jobs/job-failure';
import { JobsService } from '../jobs/jobs.service';
import {
  Clip,
  ClipProcessingState,
  JobDocument,
  JobStatus,
} from '../jobs/schemas/job.schema';
import type { LongClipWork } from '../long-clips/long-clips.schema';

type Stage = 'analysis' | 'review' | 'rendering' | 'delivery';
type Status =
  | 'queued'
  | 'processing'
  | 'review'
  | 'suggested'
  | 'completed'
  | 'no_clips'
  | 'failed'
  | 'cancelling'
  | 'cancelled';

function progress(
  stage: Stage,
  status: Status,
  step: string | null = null,
  percent: number | null = null,
  estimatedRemainingSeconds: number | null = null,
) {
  return { stage, status, step, percent, estimatedRemainingSeconds };
}

export function projectBilling(operation?: CreditOperation) {
  return operation
    ? {
        authorized: operation.authorized,
        held: operation.held,
        charged: operation.charged,
        status: operation.status,
        pricingVersion: operation.pricing.version,
      }
    : null;
}

export type ProjectRef =
  { kind: 'short'; job: JobDocument } | { kind: 'long'; job: LongClipWork };

export function projectId(project: ProjectRef) {
  return String(project.job._id);
}

export type ExportSummary = {
  _id: string;
  active: number;
  completed: number;
  updatedAt: Date;
};
type Render = Awaited<ReturnType<JobsService['getRenderSnapshot']>>;

function shortStage(job: JobDocument): Stage {
  if (job.status === JobStatus.COMPLETED) return 'delivery';
  if (job.renderManifestReady || job.status === JobStatus.CUTTING_CLIPS)
    return 'rendering';
  return 'analysis';
}

function shortProjectProgress(job: JobDocument, render?: Render) {
  const stage = shortStage(job);
  const percent = render?.progressPercent ?? job.progressPercent ?? 0;
  switch (job.status) {
    case JobStatus.COMPLETED:
      return progress(
        stage,
        job.clips.length ? 'completed' : 'no_clips',
        null,
        100,
        0,
      );
    case JobStatus.FAILED:
    case JobStatus.CANCELLED:
    case JobStatus.CANCELLING:
      return progress(stage, job.status, null, percent);
    case JobStatus.CUTTING_CLIPS:
      return progress(
        stage,
        'processing',
        null,
        percent,
        render?.estimatedRemainingSeconds,
      );
    case JobStatus.TRANSCRIBING:
    case JobStatus.DETECTING_HIGHLIGHTS:
      return progress(stage, 'processing', job.status, percent);
    default:
      return progress(
        stage,
        job.pipelineRetryRequested ? 'queued' : 'processing',
        'preparing_source',
        percent,
      );
  }
}

function longProjectProgress(job: LongClipWork, exports?: ExportSummary) {
  switch (job.status) {
    case 'completed':
      if (exports?.active) return progress('rendering', 'processing');
      if (exports?.completed)
        return progress('delivery', 'completed', null, 100, 0);
      return progress('review', 'review');
    case 'no_suggestions':
      return progress('analysis', 'no_clips', null, 100, 0);
    default:
      return progress('analysis', job.status, job.stage);
  }
}

export function projectResponse(
  project: ProjectRef,
  operation?: CreditOperation,
  render?: Render,
  exports?: ExportSummary,
) {
  const common = {
    id: projectId(project),
    createdAt: project.job.createdAt,
    billing: projectBilling(operation),
  };
  if (project.kind === 'short') {
    const { job } = project;
    const failure =
      jobFailure(job) ??
      (job.status === JobStatus.FAILED
        ? {
            code: 'processing_failed',
            message: 'The project could not finish processing.',
          }
        : null);
    return {
      ...common,
      updatedAt: job.updatedAt,
      durationRange: 'short' as const,
      source: {
        url: job.sourceUrl,
        platform: job.sourcePlatform,
        title: job.videoTitle ?? null,
        durationSeconds: job.videoDuration ?? null,
        thumbnailUrl: job.thumbnailUrl ?? null,
        uploader: job.videoUploader ?? null,
        description: job.videoDescription ?? null,
        keywords: job.keywords ?? null,
        hashtags: job.hashtags ?? [],
      },
      settings: {
        instruction: job.customPrompt ?? null,
        stylePreset: job.stylePreset ?? 'default',
        modelId: job.highlightModel?.registryId ?? null,
      },
      progress: shortProjectProgress(job, render),
      attempt: job.retryCount ?? 0,
      failure,
      actions: {
        retry:
          job.status === JobStatus.FAILED &&
          !job.cancellationRequestedAt &&
          !job.deletionRequested &&
          !failure?.requiresApproval,
        cancel:
          !job.deletionRequested &&
          job.status !== JobStatus.CANCELLED &&
          (job.status !== JobStatus.COMPLETED ||
            !!job.activeExecutions?.length),
        preview: false,
      },
    };
  }
  const { job } = project;
  return {
    ...common,
    updatedAt:
      exports && exports.updatedAt > job.updatedAt
        ? exports.updatedAt
        : job.updatedAt,
    durationRange: job.durationRange!,
    source: {
      url: job.sourceUrl!,
      platform: job.platform!,
      title: job.sourceTitle ?? null,
      durationSeconds: job.sourceMetadata?.durationSeconds ?? null,
      thumbnailUrl: null,
      uploader: null,
      description: null,
      keywords: null,
      hashtags: [],
    },
    settings: {
      instruction: job.instruction ?? null,
      stylePreset: null,
      modelId: null,
    },
    progress: longProjectProgress(job, exports),
    attempt: job.generation,
    failure: job.failure ? { code: job.failure } : null,
    actions: {
      retry: false,
      cancel: job.status === 'queued' || job.status === 'processing',
      preview:
        !!job.sourceObjectKey &&
        !!job.sourceMetadata &&
        job.status !== 'cancelled',
    },
  };
}

type ClipMetadata = {
  title: string | null;
  summary: string | null;
  reason: string | null;
  score: number | null;
  tags: string[];
  style: string | null;
  hookText: string | null;
  emojis: string[];
};

function clipMetadata(fields?: Partial<ClipMetadata>): ClipMetadata {
  return {
    title: null,
    summary: null,
    reason: null,
    score: null,
    tags: [],
    style: null,
    hookText: null,
    emojis: [],
    ...fields,
  };
}

type ClipResponse = {
  id: string;
  projectId: string;
  originClipId: string | null;
  startTime: number;
  endTime: number;
  durationSeconds: number;
  createdAt: string | Date | null;
  updatedAt: string | Date | null;
  captions: boolean | null;
  media: {
    durationSeconds: number;
    width: number | null;
    height: number | null;
    displayAspectRatio: number | null;
  } | null;
  metadata: ClipMetadata;
  progress: ReturnType<typeof progress>;
  attempt: number;
  failure: { code: string; message?: string; reason?: string } | null;
  actions: {
    retry: boolean;
    export: boolean;
    download: boolean;
    cancel: boolean;
  };
  billing: ReturnType<typeof projectBilling>;
};

export function shortClipResponse(
  job: JobDocument,
  clip: Clip,
  paid: boolean,
  sample?: Render['clips'][number],
  sourceAvailable?: boolean,
): ClipResponse {
  const id = String(clip._id);
  const durationSeconds = clip.endTime - clip.startTime;
  const highlight = job.highlights?.find(
    (entry) =>
      entry.startTime === clip.startTime && entry.endTime === clip.endTime,
  );
  const state = sample?.status ?? clip.processingState;
  const complete =
    clip.status === JobStatus.COMPLETED ||
    (!!clip.r2ObjectKey &&
      !job.renderManifestReady &&
      (!clip.status || clip.status === JobStatus.PENDING));
  const failed = clip.status === JobStatus.FAILED;
  const cancelled = clip.status === JobStatus.CANCELLED;
  const status = complete
    ? 'completed'
    : failed
      ? 'failed'
      : cancelled
        ? 'cancelled'
        : state && state !== ClipProcessingState.QUEUED
          ? 'processing'
          : 'queued';
  return {
    id,
    projectId: String(job._id),
    originClipId: null,
    startTime: clip.startTime,
    endTime: clip.endTime,
    durationSeconds,
    createdAt: clip.createdAt ?? null,
    updatedAt: clip.updatedAt ?? null,
    captions: clip.hasCaptions ?? false,
    media:
      complete && clip.r2ObjectKey
        ? {
            durationSeconds,
            width: null,
            height: null,
            displayAspectRatio: null,
          }
        : null,
    metadata: clipMetadata({
      title: highlight?.clipTitle ?? null,
      summary: paid ? (highlight?.clipDescription ?? null) : null,
      reason: highlight?.reason ?? null,
      score: highlight?.score ?? null,
      tags: highlight?.tags ?? [],
      style: highlight?.style ?? null,
      hookText: highlight?.hookText ?? null,
      emojis: highlight?.emojis ?? [],
    }),
    progress: progress(
      complete ? 'delivery' : 'rendering',
      status,
      status === 'processing' ? state : null,
      complete
        ? 100
        : status === 'processing'
          ? (sample?.progress ?? null)
          : null,
      complete ? 0 : (sample?.etaSeconds ?? null),
    ),
    attempt: clip.retryCount ?? 0,
    failure: failed
      ? { code: 'render_failed', ...clipFailure(clip, sourceAvailable) }
      : null,
    actions: {
      retry:
        failed &&
        !!job.renderManifestReady &&
        !job.cancellationRequestedAt &&
        !job.deletionRequested &&
        sourceAvailable !== false,
      export: false,
      download: !!clip.r2ObjectKey,
      cancel: false,
    },
    billing: null,
  };
}

export function longSuggestionResponse(
  projectId: string,
  suggestion: LongClipSuggestion,
): ClipResponse {
  return {
    id: suggestion.id,
    projectId,
    originClipId: null,
    startTime: suggestion.startTime,
    endTime: suggestion.endTime,
    durationSeconds: suggestion.endTime - suggestion.startTime,
    createdAt: null,
    updatedAt: null,
    captions: null,
    media: null,
    metadata: clipMetadata({
      title: suggestion.title,
      summary: suggestion.summary,
    }),
    progress: progress('review', 'suggested'),
    attempt: 0,
    failure: null,
    actions: { retry: false, export: true, download: false, cancel: false },
    billing: null,
  };
}

export function longExportResponse(
  item: LongClipExport,
  suggestion?: LongClipSuggestion,
  operation?: CreditOperation,
): ClipResponse {
  const complete = item.status === 'completed';
  return {
    id: item.id,
    projectId: item.jobId,
    originClipId: item.suggestionId,
    startTime: item.startTime,
    endTime: item.endTime,
    durationSeconds: item.endTime - item.startTime,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    captions: item.captions,
    media: item.media
      ? {
          durationSeconds: item.media.durationSeconds,
          width: item.media.width,
          height: item.media.height,
          displayAspectRatio: item.media.displayAspectRatio,
        }
      : null,
    metadata: clipMetadata({
      title: suggestion?.title ?? null,
      summary: suggestion?.summary ?? null,
    }),
    progress: progress(
      complete ? 'delivery' : 'rendering',
      item.status,
      item.stage,
      complete ? 100 : null,
      complete ? 0 : null,
    ),
    attempt: item.attempt,
    failure: item.failure ? { code: item.failure } : null,
    actions: {
      retry: item.status === 'failed',
      export: false,
      download: complete,
      cancel: item.status === 'queued' || item.status === 'processing',
    },
    billing: projectBilling(operation),
  };
}
