"use client";

import * as React from "react";
import { VideoActionsDropdown } from "./VideoActionsDropdown";
import { useRouter } from "next/navigation";
import { JobStatus, useJob, useDeleteJob, useCancelJob } from "@/features/jobs";
import { PageContent } from "@/components/layout/PageContent";

import { ApiError } from "@/config/axiosClient";
import { AppButton } from "@blynta/ui";
import { ShortClipReview } from "./ShortClipReview";
import { WorkStatus } from "@/features/production/WorkStatus";
import { ToolLink } from "@/features/production/ToolPage";
import { JobProcessingView } from "./JobProcessingView";
import { FailedStateCard } from "./FailedStateCard";
import { SourceVideoDetailsSkeleton } from "./SourceVideoDetailsSkeleton";
import {
  ProjectDetailsContent,
  ProjectDetailsPage,
  ProjectDetailsSkeleton,
} from "./ProjectDetailsContent";
import {
  getJobDisplayTitle,
  getJobThumbnail,
  getJobDurationFormatted,
} from "@/features/dashboard/utils";
import {
  ChevronLeftIcon,
  FilmIcon,
  TrashIcon,
  ExternalLinkIcon,
  AlertTriangleIcon,
} from "@/features/dashboard/icons";
import { AppDialog } from "@blynta/ui";
import { toast } from "sonner";
import { completedWithIssues } from "../processing-state";

export interface SourceVideoDetailsProps {
  jobId: string;
  shortTool?: boolean;
}

export function SourceVideoDetails({
  jobId,
  shortTool,
}: SourceVideoDetailsProps) {
  const router = useRouter();
  const { data: job, isLoading, error, refetch } = useJob(jobId);
  const libraryHref = shortTool ? "/short-clips" : "/my-clips";

  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const [cancelOpen, setCancelOpen] = React.useState(false);
  const cancellingSubmission = React.useRef(false);
  const cancelMutation = useCancelJob();
  const handleCancelConfirm = async () => {
    if (cancellingSubmission.current) return;
    cancellingSubmission.current = true;
    try {
      const result = await cancelMutation.mutateAsync(jobId);
      setCancelOpen(false);
      if (result.status === JobStatus.CANCELLED)
        toast.success("Processing cancelled. Finished clips are kept.");
      else if (result.status === JobStatus.COMPLETED)
        toast.info("Processing has already finished.");
      else toast.info("Cancellation requested. Finished clips will be kept.");
    } catch {
      toast.error("Could not request cancellation. Please try again.");
    } finally {
      cancellingSubmission.current = false;
    }
  };

  const deleteMutation = useDeleteJob();

  const handleDeleteConfirm = async () => {
    if (
      isDeleting ||
      !job ||
      ![JobStatus.COMPLETED, JobStatus.FAILED, JobStatus.CANCELLED].includes(
        job.status,
      )
    )
      return;
    setIsDeleting(true);
    try {
      await deleteMutation.mutateAsync(jobId);
      toast.success("Video and its generated clips deleted");
      setDeleteOpen(false);
      router.push(libraryHref);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete video";
      toast.error(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    if (!shortTool) return <ProjectDetailsSkeleton />;
    return (
      <PageContent>
        <SourceVideoDetailsSkeleton />
      </PageContent>
    );
  }

  if (!job) {
    const DetailsLayout = shortTool ? PageContent : ProjectDetailsPage;
    return (
      <DetailsLayout>
        <div className="rounded-2xl border border-destructive/30 bg-card p-10 text-center shadow-sm max-w-lg mx-auto my-12">
          <AlertTriangleIcon className="h-10 w-10 text-destructive mx-auto mb-3" />
          <h3 className="text-base font-bold text-foreground">
            {error instanceof ApiError && error.status === 404
              ? "Video not found"
              : "Couldn’t load this video"}
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            {error?.message ||
              "The video you requested was not found or has been deleted."}
          </p>
          <AppButton
            variant="outline"
            size="sm"
            onClick={() => router.push(libraryHref)}
            className="mt-4"
          >
            Back to library
          </AppButton>
          <AppButton variant="link" size="sm" onClick={() => void refetch()}>
            Retry video
          </AppButton>
        </div>
      </DetailsLayout>
    );
  }

  const duration = getJobDurationFormatted(job);
  const clipsCount =
    job.clips?.filter((clip) => clip.status === JobStatus.COMPLETED).length ??
    0;
  const isEarlyProcessing =
    job.status === JobStatus.PENDING ||
    job.status === JobStatus.TRANSCRIBING ||
    job.status === JobStatus.DETECTING_HIGHLIGHTS;
  const isCuttingClips = job.status === JobStatus.CUTTING_CLIPS;
  const isCancelling = job.status === JobStatus.CANCELLING;
  const isCancelled = job.status === JobStatus.CANCELLED;
  const shutdownUnconfirmed =
    [JobStatus.COMPLETED, JobStatus.FAILED].includes(job.status) &&
    job.deletionAvailable === false;
  const canDelete =
    [JobStatus.COMPLETED, JobStatus.FAILED, JobStatus.CANCELLED].includes(
      job.status,
    ) &&
    !cancelMutation.isPending &&
    job.deletionAvailable !== false;
  const isCompleted = job.status === JobStatus.COMPLETED;
  const isFailed = job.status === JobStatus.FAILED;
  const hasIssues = completedWithIssues(job);
  const hasClipFailures = job.clips?.some(
    (clip) => clip.status === JobStatus.FAILED,
  );
  const thumbnail = getJobThumbnail(job);
  const actions = {
    sourceUrl: job.sourceUrl,
    cancellationAvailable:
      isEarlyProcessing ||
      isCuttingClips ||
      isCancelling ||
      shutdownUnconfirmed,
    cancelling: isCancelling || cancelMutation.isPending,
    canDelete,
    onCancel: () => setCancelOpen(true),
    onDelete: () => setDeleteOpen(true),
  };
  const updatesError = error && (
    <p role="alert" className="text-sm text-destructive">
      Job updates are unavailable.{" "}
      <AppButton variant="link" onClick={() => void refetch()}>
        Retry updates
      </AppButton>
    </p>
  );

  const shortDetails = shortTool && (
    <PageContent>
      {job.billing && (
        <div
          role="status"
          className="rounded-xl border border-border/60 bg-muted/20 px-4 py-3 text-sm"
        >
          {job.billing.status === "reserved"
            ? `${job.billing.held} credits reserved · ${job.billing.authorized} authorized maximum`
            : `${job.billing.charged} credits charged · unused hold released`}
          <p className="text-xs text-muted-foreground mt-1">
            Shared with Studio. Retries charge only newly delivered work within
            this budget.
          </p>
        </div>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="relative grid aspect-video w-20 shrink-0 place-items-center overflow-hidden rounded-md border bg-muted text-muted-foreground sm:w-28">
            {thumbnail ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={thumbnail}
                alt=""
                className="absolute inset-0 size-full object-cover"
              />
            ) : (
              <FilmIcon className="size-5" />
            )}
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
              {getJobDisplayTitle(job, 100)}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="tabular-nums">{duration} source</span>
              <span>
                {clipsCount} {clipsCount === 1 ? "clip" : "clips"} ready
              </span>
              <WorkStatus status={job.status} />
              {hasIssues && (
                <span className="text-warning">Some clips need attention</span>
              )}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <ToolLink href={libraryHref}>
            <ChevronLeftIcon className="size-3.5" aria-hidden="true" />
            Short Clips
          </ToolLink>
          {job.sourceUrl && (
            <a
              href={job.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-8 items-center gap-1.5 rounded-md border bg-card px-3 text-xs font-medium hover:bg-muted"
            >
              <ExternalLinkIcon className="size-3.5" /> Original video
            </a>
          )}
          <VideoActionsDropdown {...actions} />
        </div>
      </div>

      {(isEarlyProcessing ||
        isCuttingClips ||
        isCancelling ||
        isCancelled ||
        isFailed) && <JobProcessingView job={job} />}
      {isFailed && !hasClipFailures && <FailedStateCard job={job} />}
      {updatesError}
      {clipsCount > 0 && <ShortClipReview job={job} />}
      {isCompleted && hasClipFailures && <JobProcessingView job={job} />}
      {isCompleted && clipsCount === 0 && !hasClipFailures && (
        <section className="space-y-3 rounded-lg border bg-card p-5">
          <h2 className="font-semibold">No clips generated</h2>
          <p className="text-sm text-muted-foreground">
            Try a different video or highlight style.
          </p>
          <ToolLink href="/short-clips">New short clips</ToolLink>
        </section>
      )}
    </PageContent>
  );

  return (
    <>
      {shortDetails || (
        <ProjectDetailsContent
          job={job}
          jobId={jobId}
          actions={actions}
          updatesError={updatesError}
        />
      )}

      <AppDialog
        open={cancelOpen}
        onOpenChange={(open) => {
          if (!cancelMutation.isPending) setCancelOpen(open);
        }}
        title="Cancel video processing?"
        description="This will stop processing the remaining clips. Clips that have already finished will be kept."
        footer={
          <>
            <AppButton
              variant="outline"
              size="sm"
              disabled={cancelMutation.isPending}
              onClick={() => setCancelOpen(false)}
            >
              Keep processing
            </AppButton>
            <AppButton
              variant="destructive"
              size="sm"
              disabled={cancelMutation.isPending || isCancelling || isCancelled}
              isLoading={cancelMutation.isPending}
              onClick={handleCancelConfirm}
            >
              Cancel processing
            </AppButton>
          </>
        }
      />
      {/* Delete Video & Clips Modal */}
      <AppDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Source Video & Clips"
        description={`Are you sure you want to delete "${getJobDisplayTitle(job, 50)}"? This will permanently delete this video along with all ${clipsCount} generated shorts and stored media files.`}
        footer={
          <>
            <AppButton
              variant="outline"
              size="sm"
              onClick={() => setDeleteOpen(false)}
              disabled={isDeleting}
            >
              Cancel
            </AppButton>
            <AppButton
              variant="destructive"
              size="sm"
              onClick={handleDeleteConfirm}
              disabled={!canDelete || isDeleting}
              isLoading={isDeleting}
              icon={<TrashIcon className="h-3.5 w-3.5" />}
            >
              Delete Everything
            </AppButton>
          </>
        }
      />
    </>
  );
}
