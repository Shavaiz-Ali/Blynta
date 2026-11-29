"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  useJob,
  useDeleteClip,
  useClipSignedUrl,
  useDownloadClip,
  JobStatus,
} from "@/features/jobs";
import { axiosClient } from "@/config/axiosClient";
import { useCurrentUser } from "@/features/auth/queries";

import { Button } from "@/components/ui/button";
import { AppButton, AppDialog, AppLinkButton } from "@blynta/ui";
import {
  AlertTriangleIcon,
  SparklesIcon,
  TrashIcon,
} from "@/features/dashboard/icons";
import {
  TranscriptDialog,
  downloadTranscriptAsSrt,
  downloadTranscriptAsTxt,
} from "./TranscriptDialog";
import { ClipDetailsSkeleton } from "./ClipDetailsSkeleton";
import { getJobDisplayTitle } from "@/features/dashboard/utils";
import {
  AIInsights,
  ClipHeader,
  ClipInformation,
  ClipPreview,
  PublishingPackage,
  VideoWorkspaceDialog,
} from "./clip-detail";
import { ShareDialog } from "@/features/shares";
import { PublishToYouTubeDialog } from "@/features/youtube";
import { toast } from "sonner";
import { ScheduleDialog } from "./ScheduleDialog";
import { EditInStudioButton } from "./clip-detail/EditInStudioButton";
import { cachedClipJob } from "../clip-details-cache";
import { getClipId } from "./helpers";
import styles from "./clip-detail/ClipDetails.module.css";

export interface ClipDetailViewProps {
  jobId: string;
  clipId: string;
}

export function ClipDetailView({ jobId, clipId }: ClipDetailViewProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: profile } = useCurrentUser();
  const {
    data: job,
    isLoading,
    error,
    refetch,
  } = useJob(jobId, {
    placeholderData: () => cachedClipJob(queryClient, jobId, clipId),
  });

  const [shareOpen, setShareOpen] = React.useState(false);
  const [youtubePublishOpen, setYoutubePublishOpen] = React.useState(false);
  const [scheduleOpen, setScheduleOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [transcriptOpen, setTranscriptOpen] = React.useState(false);
  const [videoPlayerOpen, setVideoPlayerOpen] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [isDownloading, setIsDownloading] = React.useState(false);
  const [mediaDuration, setMediaDuration] = React.useState<number>();
  const downloadPending = React.useRef(false);

  const downloadMutation = useDownloadClip();
  const deleteMutation = useDeleteClip();

  // Find active clip & highlight
  const { activeClip, activeHighlight, clipIndex, prevClipId, nextClipId } =
    React.useMemo(() => {
      if (!job?.clips) {
        return {
          activeClip: undefined,
          activeHighlight: undefined,
          clipIndex: -1,
          prevClipId: null,
          nextClipId: null,
        };
      }
      let index = job.clips.findIndex(
        (c) =>
          (c._id && String(c._id) === String(clipId)) ||
          (c.id && String(c.id) === String(clipId)),
      );
      if (index === -1 && /^\d+$/.test(clipId)) {
        const numericIndex = parseInt(clipId, 10);
        if (numericIndex >= 0 && numericIndex < job.clips.length) {
          index = numericIndex;
        }
      }
      if (index === -1) {
        return {
          activeClip: undefined,
          activeHighlight: undefined,
          clipIndex: -1,
          prevClipId: null,
          nextClipId: null,
        };
      }

      const clip = job.clips[index];
      const highlight =
        job.highlights?.find(
          (h) => h.startTime === clip.startTime && h.endTime === clip.endTime,
        ) ?? job.highlights?.[index];

      const prevClip = index > 0 ? job.clips[index - 1] : null;
      const nextClip =
        index < job.clips.length - 1 ? job.clips[index + 1] : null;

      return {
        activeClip: clip,
        activeHighlight: highlight,
        clipIndex: index,
        prevClipId: prevClip ? prevClip._id || prevClip.id : null,
        nextClipId: nextClip ? nextClip._id || nextClip.id : null,
      };
    }, [job, clipId]);

  const totalClips = job?.clips?.length ?? 1;
  const generatedTitle =
    activeHighlight?.clipTitle?.trim() || activeHighlight?.hookText?.trim();
  const clipTitle = generatedTitle || `Generated Short #${clipIndex + 1}`;

  const clipDescriptionText = activeHighlight?.clipDescription?.trim() ?? "";
  const clipKeywords = Array.from(
    new Set(
      [...(job?.keywords?.split(",") ?? []), ...(activeHighlight?.tags ?? [])]
        .map((keyword) => keyword.trim().replace(/^#/, ""))
        .filter(Boolean),
    ),
  );
  const clipHashtags = Array.from(
    new Set(
      [
        ...(job?.hashtags ?? []),
        ...(activeHighlight?.tags ?? []).filter((tag) =>
          tag.trim().startsWith("#"),
        ),
      ]
        .map((tag) => tag.trim())
        .filter(Boolean)
        .map((tag) => (tag.startsWith("#") ? tag : "#" + tag)),
    ),
  );
  const activeClipId = getClipId(activeClip) || clipId;
  const clipReady = Boolean(
    activeClip &&
    (!activeClip.status || activeClip.status === JobStatus.COMPLETED),
  );

  // Cached signed URL for active clip
  const {
    data: videoSrc,
    isLoading: videoLoading,
    isFetching: videoFetching,
    isError: videoError,
    refetch: refetchVideoSrc,
  } = useClipSignedUrl(jobId, activeClipId, {
    enabled: Boolean(jobId && activeClipId && clipReady),
  });

  // Prefetch adjacent clips signed URLs in background
  React.useEffect(() => {
    if (!jobId) return;

    if (prevClipId) {
      queryClient.prefetchQuery({
        queryKey: ["clip-url", jobId, prevClipId],
        queryFn: async () => {
          const { data } = await axiosClient.get<{ signedUrl: string }>(
            `/jobs/${jobId}/clips/${prevClipId}/media-url`,
          );
          return data.signedUrl;
        },
        staleTime: 1000 * 60 * 50,
      });
    }

    if (nextClipId) {
      queryClient.prefetchQuery({
        queryKey: ["clip-url", jobId, nextClipId],
        queryFn: async () => {
          const { data } = await axiosClient.get<{ signedUrl: string }>(
            `/jobs/${jobId}/clips/${nextClipId}/media-url`,
          );
          return data.signedUrl;
        },
        staleTime: 1000 * 60 * 50,
      });
    }
  }, [jobId, prevClipId, nextClipId, queryClient]);

  const handleDownload = async () => {
    if (downloadPending.current) return;
    downloadPending.current = true;
    setIsDownloading(true);
    try {
      toast.info("Generating secure download URL...");
      const res = await downloadMutation.mutateAsync({
        jobId,
        clipId: activeClipId,
        actionId: crypto.randomUUID(),
      });
      if (res.signedUrl) {
        window.open(res.signedUrl, "_blank", "noopener,noreferrer");
        toast.success("Download started!");
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to download clip";
      toast.error(msg);
    } finally {
      downloadPending.current = false;
      setIsDownloading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    setIsDeleting(true);
    try {
      await deleteMutation.mutateAsync({ jobId, clipId: activeClipId });
      toast.success("Clip deleted successfully");
      setDeleteOpen(false);
      router.push(`/my-clips/${jobId}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete clip";
      toast.error(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  const getSafeFileBase = () =>
    (clipTitle || "short").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 30);

  const handleDownloadTranscript = () => {
    if (!job?.transcript?.length) {
      toast.error("No transcript available");
      return;
    }
    downloadTranscriptAsTxt(
      job.transcript,
      `${getSafeFileBase()}-${clipId}.txt`,
    );
    toast.success("Downloaded transcript (.txt)");
  };

  const handleDownloadSubtitles = () => {
    if (!job?.transcript?.length) {
      toast.error("No transcript available");
      return;
    }
    downloadTranscriptAsSrt(
      job.transcript,
      `${getSafeFileBase()}-${clipId}.srt`,
    );
    toast.success("Downloaded subtitles (.srt)");
  };

  if (isLoading) return <ClipDetailsSkeleton />;

  const sourceHref = "/my-clips/" + encodeURIComponent(jobId);
  if (!job || !activeClip) {
    return (
      <div data-workspace-clip="" className={styles.page}>
        <section
          className={`workspace-glass-panel ${styles.panel} mx-auto mt-6 max-w-lg space-y-3 text-center`}
        >
          <AlertTriangleIcon
            className="mx-auto size-8 text-destructive"
            aria-hidden="true"
          />
          <h2 className="text-base font-semibold">
            This clip is no longer available
          </h2>
          <p className="text-sm text-muted-foreground">
            {error?.message || "The clip you requested could not be found."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <AppLinkButton
              variant="outline"
              size="sm"
              render={<Link href={sourceHref} />}
            >
              Back to project details
            </AppLinkButton>
            {error && (
              <AppButton
                variant="ghost"
                size="sm"
                onClick={() => void refetch()}
              >
                Retry
              </AppButton>
            )}
          </div>
        </section>
      </div>
    );
  }

  const sourceDuration = activeClip.endTime - activeClip.startTime;
  const duration =
    Number.isFinite(sourceDuration) && sourceDuration > 0
      ? Math.round(sourceDuration)
      : undefined;
  const durationSec = mediaDuration ?? duration;
  const position = `Short ${clipIndex + 1} of ${totalClips}`;
  const hasTranscript = Boolean(job.transcript?.length);
  const contextLine = [
    position,
    durationSec === undefined ? "" : `${durationSec}s`,
    activeClip.hasCaptions ? "Captions burned in" : "No captions",
  ]
    .filter(Boolean)
    .join(" · ");
  const preview = {
    title: clipTitle,
    videoSrc: clipReady ? videoSrc : undefined,
    loading: clipReady && (videoLoading || videoFetching) && !videoSrc,
    error: clipReady && videoError,
    failed:
      activeClip.status === JobStatus.FAILED ||
      activeClip.status === JobStatus.CANCELLED,
    pending: !clipReady,
    hasTranscript,
    onRetry: () => {
      void refetchVideoSrc();
    },
    onDownloadTranscript: handleDownloadTranscript,
    onDownloadSubtitles: handleDownloadSubtitles,
  };

  return (
    <div data-workspace-clip="" className={styles.page}>
      <ClipHeader
        studioAction={
          <>
            <Link
              href={`/studio/${encodeURIComponent(activeClipId)}?jobId=${encodeURIComponent(jobId)}`}
              className={
                styles.primaryAction +
                " inline-flex h-9 items-center gap-1.5 px-2.5 text-xs font-semibold"
              }
            >
              <SparklesIcon className="size-4" aria-hidden="true" /> Edit with
              AI
            </Link>
            <EditInStudioButton
              jobId={jobId}
              clipId={activeClipId}
              ready={clipReady}
              className="workspace-glass-control"
            />
          </>
        }
        backHref={sourceHref}
        title={clipTitle}
        position={position}
        onDownload={handleDownload}
        isDownloading={isDownloading}
        onShare={() => setShareOpen(true)}
        onPublishYouTube={() => setYoutubePublishOpen(true)}
        onSchedule={() => setScheduleOpen(true)}
        hasTranscript={hasTranscript}
        onOpenTranscript={() => setTranscriptOpen(true)}
        sourceUrl={job.sourceUrl}
        onDelete={() => setDeleteOpen(true)}
      />
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          Clip updates are unavailable.{" "}
          <AppButton variant="link" size="sm" onClick={() => void refetch()}>
            Retry updates
          </AppButton>
        </p>
      )}
      <div className={styles.mainGrid}>
        <ClipPreview
          {...preview}
          pausePlayback={videoPlayerOpen}
          onDurationChange={(seconds) => {
            if (seconds > 0) setMediaDuration(Math.round(seconds));
          }}
        />
        <ClipInformation
          job={job}
          clip={activeClip}
          highlight={activeHighlight}
          clipTitle={clipTitle}
          position={position}
          duration={durationSec}
          sourceHref={sourceHref}
          onWatch={() => setVideoPlayerOpen(true)}
        />
      </div>

      <div className={styles.supportGrid}>
        <AIInsights
          highlight={activeHighlight}
          plan={profile?.plan}
          onSchedule={() => setScheduleOpen(true)}
        />
        <PublishingPackage
          title={generatedTitle ?? ""}
          description={clipDescriptionText}
          keywords={clipKeywords}
          hashtags={clipHashtags}
        />
      </div>

      <VideoWorkspaceDialog
        open={videoPlayerOpen}
        onOpenChange={setVideoPlayerOpen}
        context={contextLine}
        preview={preview}
        isDownloading={isDownloading}
        onDownload={handleDownload}
      />

      <ScheduleDialog
        open={scheduleOpen}
        onOpenChange={setScheduleOpen}
        jobId={jobId}
        clipId={activeClipId}
        clipTitle={clipTitle}
        clipDescription={
          activeHighlight?.clipDescription || job.videoDescription
        }
      />

      {/* Transcript Dialog */}
      {job.transcript?.length > 0 && (
        <TranscriptDialog
          open={transcriptOpen}
          onOpenChange={setTranscriptOpen}
          transcript={job.transcript}
          jobTitle={getJobDisplayTitle(job, 40)}
          jobId={jobId}
          activeRange={{
            startTime: activeClip.startTime,
            endTime: activeClip.endTime,
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      <AppDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Generated Short"
        description={`Are you sure you want to delete "${clipTitle}"? This will permanently remove the short video from your workspace.`}
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteOpen(false)}
              disabled={isDeleting}
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteConfirm}
              disabled={isDeleting}
              className="cursor-pointer"
            >
              <TrashIcon className="mr-1.5 h-3.5 w-3.5" />
              <span>{isDeleting ? "Deleting..." : "Delete Short"}</span>
            </Button>
          </>
        }
      />

      {/* Share Dialog */}
      <ShareDialog
        key={`${jobId}:${activeClipId}`}
        open={shareOpen}
        onOpenChange={setShareOpen}
        jobId={jobId}
        clipId={activeClipId}
        clipTitle={clipTitle}
      />

      {/* Publish to YouTube Dialog */}
      <PublishToYouTubeDialog
        open={youtubePublishOpen}
        onOpenChange={setYoutubePublishOpen}
        jobId={jobId}
        clipId={activeClipId}
        clipTitle={clipTitle}
        defaultDescription={clipDescriptionText}
        defaultTags={clipKeywords}
        defaultHashtags={clipHashtags}
      />
    </div>
  );
}
