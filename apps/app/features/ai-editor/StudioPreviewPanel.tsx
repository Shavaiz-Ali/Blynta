"use client";
import type { ReactNode } from "react";
import { AppButton as Button, AppSpinner } from "@blynta/ui";
import { StudioVideoPlayer } from "@blynta/ui/player";
import { Video } from "lucide-react";
import { renderPollInterval } from "./presentation";
import type { EditingPlan, EditingVersion } from "./contracts";
import rendering from "./rendering.module.css";
export function StudioPreviewPanel({
  toolbar,
  preventUpscaling,
  mode,
  setPlaybackFailed,
  url,
  version,
  plan,
  playbackFailed,
  onPlaybackError,
  sourcePending,
  sourceError,
  previewError,
  refreshSource,
  refreshPreview,
  currentRevisionRendered,
  renderPending,
  renderRunning,
  applying,
  onRender,
  renderFeedback,
  seekRequest,
  onTimeChange,
  captionsUrl,
}: {
  toolbar: ReactNode;
  preventUpscaling: boolean;
  mode: "original" | "preview";
  setPlaybackFailed: (v: boolean) => void;
  url?: string;
  version?: EditingVersion;
  plan?: EditingPlan;
  playbackFailed: boolean;
  onPlaybackError: () => void;
  sourcePending: boolean;
  sourceError: boolean;
  previewError: boolean;
  refreshSource: () => unknown;
  refreshPreview: () => unknown;
  currentRevisionRendered?: boolean;
  renderPending: boolean;
  renderRunning?: boolean;
  applying: boolean;
  onRender: () => void;
  renderFeedback?: React.ReactNode;
  seekRequest?: { seconds: number };
  onTimeChange: (time: number) => void;
  captionsUrl?: string;
}) {
  const canRequestRender =
    !!plan &&
    plan.revision > 1 &&
    !currentRevisionRendered &&
    !renderRunning &&
    !(version?.status === "failed" && version.revision === plan.revision);
  return (
    <section
      className="flex h-full min-h-0 min-w-0 flex-col"
      aria-label="Video preview"
    >
      {toolbar}
      <div
        aria-busy={renderRunning}
        className={`studio-canvas flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-black ${renderRunning ? rendering.rendering : ""}`}
      >
        {url && !playbackFailed ? (
          <StudioVideoPlayer
            src={url}
            seekRequest={seekRequest}
            onCurrentTimeChange={onTimeChange}
            captionsUrl={captionsUrl}
            dockedControls
            fillWorkspace
            preventUpscaling={preventUpscaling}
            editorControls
            showTopBar={false}
            onError={onPlaybackError}
            ariaLabel={
              mode === "original"
                ? "Original clip"
                : `Edited preview revision ${version?.revision}`
            }
            badgeText={
              mode === "original"
                ? "Original"
                : `Preview · r${version?.revision}`
            }
            className="max-w-full"
          />
        ) : mode === "original" && sourcePending ? (
          <div
            role="status"
            aria-label="Loading source video"
            className="flex h-full w-full flex-col items-center justify-center gap-3 text-white/70"
          >
            <AppSpinner size="xs" />
            <span className="text-sm">Loading video…</span>
          </div>
        ) : (
          <div className="max-w-sm space-y-3 px-4 text-center text-sm leading-6 text-white/75">
            <Video className="mx-auto size-7" />
            <p>
              {playbackFailed
                ? "Playback failed. Refresh the authorized media link and try again."
                : mode === "preview" && version
                  ? version.status === "completed"
                    ? "Loading preview media…"
                    : version.status === "failed"
                      ? "Rendering failed."
                      : version.status === "cancelled"
                        ? "Preview cancelled."
                        : "Your preview is rendering."
                  : mode === "original"
                    ? "Source playback is unavailable."
                    : "Review and apply an edit to create your first preview automatically."}
            </p>
            {(playbackFailed || sourceError || previewError) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-white underline hover:bg-white/10 hover:text-white focus-visible:ring-2"
                onClick={() => {
                  setPlaybackFailed(false);
                  void (mode === "original"
                    ? refreshSource()
                    : refreshPreview());
                }}
              >
                Refresh playback link
              </Button>
            )}
          </div>
        )}
      </div>
      {(renderFeedback || canRequestRender) && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border/40 px-2.5 py-1">
          {renderFeedback}
          {canRequestRender && (
            <Button
              size="sm"
              variant="secondary"
              disabled={
                !plan ||
                renderPending ||
                renderRunning ||
                applying ||
                !!renderPollInterval(version?.status)
              }
              onClick={() => void onRender()}
            >
              <Video className="size-4" />
              {renderPending ? "Preparing preview…" : "Render preview"}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
