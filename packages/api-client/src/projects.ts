import type { AxiosInstance } from "axios";
import type { LongClipDurationRange, LongClipQuote } from "@blynta/types";

export type ProjectDuration = "short" | LongClipDurationRange;
export type ProjectStyle = "default" | "meme" | "sad" | "motivational";
export type ProjectInput =
  | {
      sourceUrl: string;
      durationRange: "short";
      settings?: {
        instruction?: string;
        modelId?: string;
        stylePreset?: ProjectStyle;
      };
    }
  | {
      sourceUrl: string;
      durationRange: LongClipDurationRange;
      settings?: { instruction?: string };
    };
type ShortInput = Extract<ProjectInput, { durationRange: "short" }>;
type LongInput = Exclude<ProjectInput, ShortInput>;
export type ProjectEstimateInput =
  | LongInput
  | (ShortInput & {
      maxOutputSeconds?: number;
      reviewProjectId?: string;
    });
export type CreditApproval = {
  operationId: string;
  pricingVersion: string;
  authorizedCredits: number;
};
type ProjectApproval = CreditApproval & { sourceSeconds: number };
export type ProjectCreateInput =
  | (ShortInput & { approval: ProjectApproval & { maxOutputSeconds: number } })
  | (LongInput & { approval: ProjectApproval & { maxOutputSeconds: 0 } });
export type ProjectEstimate = {
  durationRange: ProjectDuration;
  source: {
    url: string;
    platform: string;
    title: string | null;
    durationSeconds: number;
  };
  billing: LongClipQuote;
  clipTarget: { min: number; max: number } | null;
};
export type ExportSettings = {
  startTime?: number;
  endTime?: number;
  captions?: boolean;
};
export type ExportEstimate = {
  projectId: string;
  clipId: string;
  startTime: number;
  endTime: number;
  captions: boolean;
  billing: LongClipQuote;
};
export type ProjectProgress = {
  stage: "analysis" | "review" | "rendering" | "delivery";
  status:
    | "queued"
    | "processing"
    | "review"
    | "suggested"
    | "completed"
    | "no_clips"
    | "failed"
    | "cancelling"
    | "cancelled";
  step: string | null;
  percent: number | null;
  estimatedRemainingSeconds: number | null;
};
type Billing = {
  authorized: number;
  held: number;
  charged: number;
  status: "reserved" | "settled";
  pricingVersion: string;
};
type Failure = {
  code: string;
  message?: string;
  requiresApproval?: boolean;
  retryAvailable?: boolean;
};
export type Project = {
  id: string;
  durationRange: ProjectDuration;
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
  progress: ProjectProgress;
  attempt: number;
  failure: Failure | null;
  actions: { retry: boolean; cancel: boolean; preview: boolean };
  billing: Billing | null;
};
type ProgressResponse = Pick<
  Project,
  "progress" | "attempt" | "failure" | "actions" | "updatedAt"
> & { projectId: string };
export type ProjectClip = {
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
  progress: ProjectProgress;
  attempt: number;
  failure:
    | (Omit<Failure, "requiresApproval"> & {
        reason?: string;
        stage?: string;
        failedAt?: string;
        attempt?: number;
      })
    | null;
  actions: {
    retry: boolean;
    export: boolean;
    download: boolean;
    cancel: boolean;
  };
  billing: Billing | null;
};
type Cursor = { limit?: number; after?: string };
export type ProjectsPage<T> = { items: T[]; nextCursor: string | null };
export type ProjectMediaUrl = { url: string; expiresInSeconds: number };
type Preview = ProjectMediaUrl & { durationSeconds: number };
type Download = ProjectMediaUrl & { requestId?: string; actionId?: string };

export function createProjectsApi(client: AxiosInstance) {
  const project = (id: string) => `/projects/${encodeURIComponent(id)}`;
  const clip = (id: string, clipId: string) =>
    `${project(id)}/clips/${encodeURIComponent(clipId)}`;
  async function get<T>(path: string, signal?: AbortSignal, params?: Cursor) {
    return (await client.get<T>(path, { signal, params })).data;
  }
  async function post<T>(path: string, input?: object) {
    return (await client.post<T>(path, input)).data;
  }

  return {
    estimate: (input: ProjectEstimateInput) =>
      post<ProjectEstimate>("/projects/estimate", input),
    create: (input: ProjectCreateInput) => post<Project>("/projects", input),
    list: (cursor?: Cursor, signal?: AbortSignal) =>
      get<ProjectsPage<Project>>("/projects", signal, cursor),
    get: (id: string, signal?: AbortSignal) =>
      get<Project>(project(id), signal),
    progress: (id: string, signal?: AbortSignal) =>
      get<ProgressResponse>(`${project(id)}/progress`, signal),
    preview: (id: string, signal?: AbortSignal) =>
      get<Preview>(`${project(id)}/preview`, signal),
    retry: (id: string, attempt: number) =>
      post<Project>(`${project(id)}/retry`, { attempt }),
    cancel: (id: string) => post<Project>(`${project(id)}/cancel`),
    clips: (id: string, cursor?: Cursor, signal?: AbortSignal) =>
      get<ProjectsPage<ProjectClip>>(`${project(id)}/clips`, signal, cursor),
    clip: (id: string, clipId: string, signal?: AbortSignal) =>
      get<ProjectClip>(clip(id, clipId), signal),
    estimateExport: (id: string, clipId: string, input: ExportSettings) =>
      post<ExportEstimate>(`${clip(id, clipId)}/export/estimate`, input),
    export: (
      id: string,
      clipId: string,
      input: ExportSettings & { approval: CreditApproval },
    ) => post<ProjectClip>(`${clip(id, clipId)}/export`, input),
    retryClip: (id: string, clipId: string, attempt: number) =>
      post<ProjectClip>(`${clip(id, clipId)}/retry`, { attempt }),
    cancelClip: (id: string, clipId: string) =>
      post<ProjectClip>(`${clip(id, clipId)}/cancel`),
    media: (id: string, clipId: string, signal?: AbortSignal) =>
      get<ProjectMediaUrl>(`${clip(id, clipId)}/download`, signal),
    download: (id: string, clipId: string, actionId: string) =>
      post<Download>(`${clip(id, clipId)}/download`, { actionId }),
  };
}
