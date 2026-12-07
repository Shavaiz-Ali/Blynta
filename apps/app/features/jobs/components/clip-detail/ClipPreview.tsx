"use client";

import { AppButton, AppSpinner } from "@blynta/ui";
import { StudioVideoPlayer } from "@blynta/ui/player";
import { DialogTrigger } from "@/components/ui/dialog";
import {
  AlertTriangleIcon,
  PlayIcon,
  RefreshCwIcon,
} from "@/features/dashboard/icons";
import styles from "./ClipDetails.module.css";

export interface ClipPreviewProps {
  title: string;
  videoSrc?: string;
  loading: boolean;
  error: boolean;
  pending: boolean;
  failed: boolean;
  hasTranscript: boolean;
  onRetry: () => void;
  onError?: () => void;
  onDownloadTranscript: () => void;
  onDownloadSubtitles: () => void;
  onDurationChange?: (duration: number) => void;
  large?: boolean;
  launchDialog?: boolean;
}

export function ClipPreview({
  title,
  videoSrc,
  loading,
  error,
  pending,
  failed,
  hasTranscript,
  onRetry,
  onError,
  onDownloadTranscript,
  onDownloadSubtitles,
  onDurationChange,
  large = false,
  launchDialog = false,
}: ClipPreviewProps) {
  return (
    <div className={styles.stage + (large ? " " + styles.dialogStage : "")}>
      {videoSrc && launchDialog ? (
        <DialogTrigger
          className={styles.previewTrigger}
          aria-label={`Play ${title}`}
        >
          <video
            src={videoSrc}
            preload="metadata"
            muted
            playsInline
            aria-hidden="true"
            onLoadedMetadata={(event) => {
              const { duration } = event.currentTarget;
              if (Number.isFinite(duration)) onDurationChange?.(duration);
            }}
          />
          <span className={styles.previewPlay} aria-hidden="true">
            <PlayIcon fill="currentColor" />
          </span>
        </DialogTrigger>
      ) : videoSrc ? (
        <StudioVideoPlayer
          key={videoSrc}
          src={videoSrc}
          ariaLabel={large ? "Short preview player" : "Player for " + title}
          autoPlay={large}
          dockedControls
          fillWorkspace
          className={styles.player}
          showTopBar={false}
          optionsInControls
          hasTranscript={hasTranscript}
          onDownloadTranscript={onDownloadTranscript}
          onDownloadSubtitles={onDownloadSubtitles}
          onDurationChange={onDurationChange}
          onRetryPlayback={onRetry}
          onError={onError}
        />
      ) : (
        <div
          role={error || failed ? "alert" : "status"}
          className="grid place-content-center justify-items-center gap-2 px-4 text-center text-sm"
        >
          {loading ? (
            <AppSpinner size="sm" />
          ) : (
            (error || failed) && (
              <AlertTriangleIcon className="size-5" aria-hidden="true" />
            )
          )}
          <p>
            {loading
              ? "Loading short preview…"
              : failed
                ? "This short could not be generated."
                : pending
                  ? "Preview will be available when processing finishes."
                  : "Short preview unavailable."}
          </p>
          {!loading && !failed && !pending && (
            <AppButton
              size="sm"
              variant="secondary"
              className="text-foreground"
              icon={<RefreshCwIcon aria-hidden="true" />}
              onClick={onRetry}
            >
              Retry preview
            </AppButton>
          )}
        </div>
      )}
    </div>
  );
}
