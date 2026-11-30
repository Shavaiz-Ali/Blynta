import { AppSpinner, AppStatusBadge } from "@blynta/ui";
import type { ProjectProgress } from "@blynta/api-client";
import { progressLabels } from "./presentation";
import { activeProgress } from "./queries";

export function ProjectStatus({
  status,
}: {
  status: ProjectProgress["status"];
}) {
  return (
    <AppStatusBadge
      tone={
        status === "completed"
          ? "success"
          : status === "failed"
            ? "destructive"
            : status === "review" || status === "processing"
              ? "info"
              : "neutral"
      }
    >
      {progressLabels[status]}
    </AppStatusBadge>
  );
}

const steps: Record<string, string> = {
  preparing_source: "Preparing source",
  transcribing: "Transcribing",
  detecting_highlights: "Finding highlights",
  selecting: "Finding segments",
  cutting: "Cutting video",
  captioning: "Adding captions",
  uploading: "Preparing downloads",
};

export function ProjectWorkProgress({
  progress,
}: {
  progress: ProjectProgress;
}) {
  const working = activeProgress(progress);
  const step = progress.step ? steps[progress.step] : undefined;
  const label =
    step ??
    (progress.stage === "rendering" && progress.status === "processing"
      ? "Rendering clips"
      : progressLabels[progress.status]);
  return (
    <div className="space-y-2">
      <div
        className="flex flex-wrap items-center gap-x-3 gap-y-1"
        role="status"
      >
        {working && progress.percent === null && (
          <AppSpinner
            size="sm"
            aria-hidden="true"
            className="motion-reduce:animate-none"
          />
        )}
        <ProjectStatus status={progress.status} />
        {working && label !== progressLabels[progress.status] && (
          <span className="text-xs text-muted-foreground">{label}</span>
        )}
        {working &&
          progress.estimatedRemainingSeconds !== null &&
          progress.estimatedRemainingSeconds > 0 && (
            <span className="text-xs text-muted-foreground">
              About {Math.ceil(progress.estimatedRemainingSeconds)}s remaining
            </span>
          )}
      </div>
      {working && progress.percent !== null && (
        <div className="flex items-center gap-2">
          <progress
            aria-label={label}
            max={100}
            value={progress.percent}
            className="h-2 w-full max-w-80 accent-primary"
          />
          <span aria-hidden="true" className="text-xs tabular-nums">
            {Math.round(progress.percent)}%
          </span>
        </div>
      )}
    </div>
  );
}
