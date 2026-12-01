export type RenderStatus =
  "queued" | "processing" | "completed" | "failed" | "cancelled";
export interface StudioOperation {
  id: string;
  type: string;
  start: number;
  end: number;
  enabled: boolean;
  source?: "system" | "user" | "ai";
  params: Record<string, string | number | boolean>;
}
export interface AudioTrack {
  id: string;
  role: string;
  assetId: string;
  start: number;
  sourceStart: number;
  sourceEnd: number;
  gain: number;
  enabled: boolean;
  fadeIn: number;
  fadeOut: number;
  mutes?: OriginalAudio["mutes"];
  automation?: OriginalAudio["automation"];
}
export interface OriginalAudio {
  gain: number;
  enabled: boolean;
  fadeIn: number;
  fadeOut: number;
  mutes: { start: number; end: number }[];
  automation: { time: number; gain: number }[];
}
export type PatchChange =
  | {
      action: "add" | "update";
      operation: StudioOperation;
      operationId?: string;
    }
  | { action: "remove" | "enable" | "disable"; operationId: string }
  | {
      action: "add_audio_track" | "update_audio_track";
      track: AudioTrack;
      trackId?: string;
    }
  | {
      action:
        "remove_audio_track" | "enable_audio_track" | "disable_audio_track";
      trackId: string;
    }
  | { action: "update_original_audio"; controls: OriginalAudio };
export type VideoSegment =
  | {
      id: string;
      type: "video";
      sourceStart: number;
      sourceEnd: number;
      crossfade: number;
    }
  | {
      id: string;
      type: "freeze_frame";
      sourceTime: number;
      duration: number;
      audio: "silence";
      crossfade: 0;
    };

export interface CaptionTrack {
  id: string;
  language: string;
  script: string;
  visible: boolean;
  burnIn: boolean;
  style: { font: string; fontSize: number; color: string };
  cues: { start: number; end: number; text: string }[];
}

export interface EditComposition {
  operations: StudioOperation[];
  audio: { tracks: AudioTrack[]; original: OriginalAudio };
  video?: {
    fps: number;
    segments: VideoSegment[];
    aspectRatio: string;
  };
  captions?: CaptionTrack[];
}

export interface EditingPlan {
  lastAppliedProposalId?: string;
  clipTitle?: string;
  sourceTitle?: string;
  thumbnailUrl?: string;
  latestPreview?: { status: RenderStatus; revision: number } | null;
  _id: string;
  sourceClipId: string;
  sourceJobId: string;
  revision: number;
  status: string;
  outputDuration: number;
  updatedAt: string;
  plan: EditComposition;
}
export interface EditingVersion {
  phase?: import("@blynta/types/contracts").EditRenderPhase;
  attempt?: number;
  generation?: number;
  _id: string;
  planId: string;
  revision: number;
  status: RenderStatus;
  progress?: number;
  createdAt: string;
  outputUrl?: string;
  error?: string;
  errorCode?: string;
  retryable?: boolean;
  renderStats?: {
    duration: number;
    width: number;
    height: number;
    bytes: number;
  };
}
export interface Proposal {
  noChanges?: boolean;
  appliedRevision?: number;
  stage?: string;
  _id: string;
  planId: string;
  sessionId: string;
  requestId: string;
  baseRevision: number;
  status:
    | "generating"
    | "pending"
    | "applying"
    | "applied"
    | "rejected"
    | "failed"
    | "cancelled"
    | "clarification"
    | "unsupported";
  summary: string;
  createdAt: string;
  patch?: { baseRevision: number; changes: PatchChange[] };
}
export interface AgentSession {
  title?: string;
  status?: "active" | "archived";
  updatedAt?: string;
  _id: string;
  planId: string;
  selectedModelId?: string;
}
export interface StudioClip {
  sourcePlatform?: import("@blynta/types/contracts").SourcePlatform;
  uploader?: string;
  editing?: {
    planId: string;
    revision: number;
    updatedAt: string;
    hasActivity: boolean;
    latestPreview?: { status: RenderStatus; revision: number } | null;
  } | null;
  projectId?: string | null;
  _id: string;
  jobId: string;
  title: string;
  thumbnailUrl?: string;
  duration: number;
  createdAt: string;
}
export interface StudioProject {
  _id: string;
  sourceClipId: string;
  sourceJobId: string;
  clipTitle: string;
  thumbnailUrl?: string;
  outputDuration: number;
  revision: number;
  updatedAt: string;
  createdAt: string;
  latestPreview?: { status: RenderStatus; revision: number } | null;
}
export interface StudioState {
  session: AgentSession | null;
  proposals: Proposal[];
}
export interface StudioMessage {
  _id: string;
  role: "user" | "assistant";
  content: string;
  proposalId?: string;
}
export interface StudioAsset {
  sourceGroup?: string;
  _id: string;
  assetId: string;
  name: string;
  kind: "audio" | "image";
  mimeType: string;
  duration?: number;
}
export interface PromptSubmission {
  selectedAssetIds?: string[];
  planId: string;
  prompt: string;
  requestId: string;
  modelId?: string;
  sessionId?: string;
}
