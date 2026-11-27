export declare const LONG_CLIP_DURATION_RANGES: readonly ["5-10", "10-20"];
export type LongClipDurationRange = (typeof LONG_CLIP_DURATION_RANGES)[number];
export type LongClipPlatform = "youtube" | "vimeo";
export type LongClipAnalysisInput = {
    sourceUrl: string;
    durationRange?: LongClipDurationRange;
    instruction?: string;
};
export type LongClipApproval = {
    operationId: string;
    pricingVersion: string;
    authorizedCredits: number;
};
export type LongClipStartInput = LongClipAnalysisInput & LongClipApproval & {
    sourceSeconds: number;
};
export type LongClipRange = {
    startTime: number;
    endTime: number;
};
export type LongClipSuggestion = LongClipRange & {
    id: string;
    title: string;
    summary: string;
};
export type LongClipExportInput = {
    suggestionId: string;
    startTime?: number;
    endTime?: number;
    captions?: boolean;
};
export type LongClipExportRequest = LongClipExportInput & LongClipApproval;
export type LongClipStatus = "queued" | "processing" | "completed" | "failed" | "cancelled";
export type LongClipStage = "preparing_source" | "transcribing" | "selecting" | "cutting" | "captioning" | "uploading";
export type LongClipFailure = "analysis_failed" | "source_authorization_required" | "render_failed";
export type LongClipWorkSummary = {
    id: string;
    stage?: LongClipStage;
    failure?: LongClipFailure;
    attempt: number;
    createdAt: string;
    updatedAt: string;
};
export type LongClipJob = LongClipWorkSummary & {
    status: LongClipStatus | "no_suggestions";
    sourceUrl: string;
    platform: LongClipPlatform;
    durationRange: LongClipDurationRange;
    instruction?: string;
    source?: {
        title: string;
        durationSeconds: number;
    };
    suggestions: LongClipSuggestion[];
};
export type LongClipExport = LongClipWorkSummary & LongClipRange & {
    jobId: string;
    status: LongClipStatus;
    suggestionId: string;
    captions: boolean;
    media?: {
        durationSeconds: number;
        width: number;
        height: number;
        displayAspectRatio: number;
    };
};
export type LongClipQuote = {
    sourceSeconds: number;
    maxOutputSeconds: number;
    pricingVersion: string;
    sourceCredits: number;
    renderCredits: number;
    totalCredits: number;
    available: number;
    availableCredits: number;
    reservedCredits: number;
    estimatedSourceCredits: number;
    estimatedOutputCredits: number;
    maximumReservation: number;
    remainingAfterReservation: number;
    hasEnoughCredits: boolean;
    creditsNeeded: number;
    canProceed: boolean;
    enabled: boolean;
};
export type LongClipAnalysisEstimate = LongClipQuote & {
    title: string;
    platform: LongClipPlatform;
    durationRange: LongClipDurationRange;
};
export type LongClipExportEstimate = LongClipQuote & LongClipRange & {
    suggestionId: string;
    captions: boolean;
};
export type LongClipMediaUrl = {
    url: string;
    expiresInSeconds: number;
};
export type LongClipPreview = LongClipMediaUrl & {
    durationSeconds: number;
};
export type LongClipPage<T> = {
    items: T[];
    nextCursor?: string;
};
