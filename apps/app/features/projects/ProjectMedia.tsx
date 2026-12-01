"use client";

import { useRef, useState } from "react";
import { AppButton, AppQueryState, AppSpinner } from "@blynta/ui";
import { StudioVideoPlayer } from "@blynta/ui/player";
import { toast } from "@blynta/ui/primitives/sonner";
import { Download, Play } from "lucide-react";
import type { ProjectMediaUrl } from "@blynta/api-client";
import { ApiError, projectsApi } from "@/config/axiosClient";

export function useMediaRefresh(query: {
  data?: ProjectMediaUrl;
  dataUpdatedAt: number;
  refetch: () => Promise<unknown>;
}) {
  const refreshed = useRef(0);
  return {
    retry: () => void query.refetch(),
    onError: () => {
      if (!query.data || refreshed.current === query.dataUpdatedAt) return;
      if (
        Date.now() - query.dataUpdatedAt <
        Math.max(0, query.data.expiresInSeconds - 15) * 1000
      )
        return;
      refreshed.current = query.dataUpdatedAt;
      void query.refetch();
    },
  };
}

export function ProjectMedia({
  label,
  enabled,
  request,
  query,
  seekRequest,
}: {
  label: string;
  enabled: boolean;
  request: () => void;
  query: Parameters<typeof useMediaRefresh>[0] & {
    isFetching: boolean;
    error: Error | null;
  };
  seekRequest?: { seconds: number; endSeconds?: number };
}) {
  const refresh = useMediaRefresh(query);
  return (
    <>
      {enabled && query.error && (
        <AppQueryState
          title="Preview couldn’t load"
          description={query.error.message}
          onRetry={refresh.retry}
          retrying={query.isFetching}
        />
      )}
      {enabled && query.data ? (
        <div className="aspect-video min-h-44 overflow-hidden rounded-lg bg-black">
          <StudioVideoPlayer
            src={query.data.url}
            ariaLabel={label}
            seekRequest={seekRequest}
            onError={refresh.onError}
            onRetryPlayback={refresh.retry}
            fillWorkspace
            dockedControls
            showTopBar={false}
            hasTranscript={false}
          />
        </div>
      ) : enabled && query.isFetching ? (
        <div
          role="status"
          className="flex min-h-44 items-center justify-center gap-2 text-sm text-muted-foreground"
        >
          <AppSpinner size="sm" /> Loading preview…
        </div>
      ) : !enabled ? (
        <AppButton
          variant="outline"
          size="sm"
          onClick={request}
          icon={<Play aria-hidden="true" />}
        >
          Load source preview
        </AppButton>
      ) : null}
    </>
  );
}

export function useProjectDownload(
  projectId: string,
  clipId: string,
  short = false,
) {
  const pending = useRef(false);
  const action = useRef<string>(undefined);
  const feedback = useRef<string | number>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  async function download() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(undefined);
    feedback.current = toast.loading("Preparing download…", {
      id: feedback.current,
      description: undefined,
      action: undefined,
    });
    try {
      action.current ??= crypto.randomUUID();
      const media = await projectsApi.download(
        projectId,
        clipId,
        action.current,
      );
      const anchor = document.createElement("a");
      let fileUrl: string | undefined;
      if (short) {
        // Short clip URLs can serve inline video without an attachment header.
        try {
          const response = await fetch(media.url, { credentials: "omit" });
          if (response.ok) fileUrl = URL.createObjectURL(await response.blob());
        } catch {
          // Storage without a CORS grant still supports opening the signed URL.
        }
      }
      anchor.href = fileUrl ?? media.url;
      anchor.download = fileUrl ? `clip-${clipId}.mp4` : "";
      anchor.target = fileUrl ? "_self" : "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.click();
      if (fileUrl) setTimeout(() => URL.revokeObjectURL(fileUrl), 30_000);
      action.current = undefined;
      toast.success(
        fileUrl || !short ? "Download started." : "Download link opened.",
        { id: feedback.current, duration: 5500 },
      );
      feedback.current = undefined;
    } catch (error) {
      const rejected =
        error instanceof ApiError &&
        error.status &&
        error.status < 500 &&
        error.status !== 408;
      if (rejected) action.current = undefined;
      const message =
        error instanceof Error
          ? error.message
          : "The download couldn’t start. Try again.";
      setError(message);
      toast.error("Download failed", {
        id: feedback.current,
        description: message,
        duration: 12000,
        action: rejected
          ? undefined
          : {
              label: "Retry",
              onClick: (event) => {
                event.preventDefault();
                void download();
              },
            },
      });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return { busy, error, download };
}

export function ProjectDownload({
  projectId,
  clipId,
  short,
}: {
  projectId: string;
  clipId: string;
  short: boolean;
}) {
  const { busy, error, download } = useProjectDownload(
    projectId,
    clipId,
    short,
  );
  return (
    <div className="space-y-1">
      <AppButton
        size="sm"
        variant="outline"
        onClick={() => void download()}
        disabled={busy}
        isLoading={busy}
        icon={<Download aria-hidden="true" />}
      >
        Download MP4
      </AppButton>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
