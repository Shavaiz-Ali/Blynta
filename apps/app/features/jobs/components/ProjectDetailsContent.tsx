"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import {
  CalendarDays,
  Check,
  CircleAlert,
  Clock3,
  Film,
  Layers,
  Minus,
  Play,
  RefreshCw,
} from "lucide-react";
import { AppDialog, AppStatusBadge } from "@blynta/ui";
import { Skeleton } from "@blynta/ui/primitives/skeleton";
import {
  formatTimestamp,
  getJobDisplayTitle,
  getJobThumbnail,
  isProcessingStatus,
  platformIcon,
} from "@/features/dashboard/utils";
import { completedWithIssues, percentage } from "../processing-state";
import { platformNames } from "../project-library";
import { JobStatus, type Job } from "../types";
import { FailedStateCard } from "./FailedStateCard";
import { JobProcessingView } from "./JobProcessingView";
import { getReadyClips, ProjectGeneratedClips } from "./ProjectGeneratedClips";
import { VideoActionsDropdown } from "./VideoActionsDropdown";
import styles from "./ProjectDetails.module.css";

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

function getSourceLink(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" || url.protocol === "http:") return url.href;
  } catch {
    // Uploads and older projects may not have an external source.
  }
}

function SourcePoster({
  thumbnail,
  source,
  duration,
}: {
  thumbnail: string | null;
  source: string | undefined;
  duration: string | undefined;
}) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const image =
    thumbnail && thumbnail !== failedImage ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={thumbnail} alt="" onError={() => setFailedImage(thumbnail)} />
    ) : (
      <Film className={styles.posterPlaceholder} aria-hidden="true" />
    );
  const poster = (
    <>
      {image}
      {duration && <span className={styles.duration}>{duration}</span>}
    </>
  );
  return source ? (
    <a
      href={source}
      target="_blank"
      rel="noreferrer"
      className={styles.poster}
      aria-label="Open original video in a new tab"
    >
      {poster}
      <span className={styles.posterPlay} aria-hidden="true">
        <Play fill="currentColor" />
      </span>
    </a>
  ) : (
    <div className={styles.poster}>{poster}</div>
  );
}

function ProjectStatus({ job }: { job: Job }) {
  switch (job.status) {
    case JobStatus.COMPLETED:
      return completedWithIssues(job) ? (
        <AppStatusBadge
          tone="warning"
          icon={<CircleAlert aria-hidden="true" />}
        >
          Completed with issues
        </AppStatusBadge>
      ) : (
        <AppStatusBadge tone="success" icon={<Check aria-hidden="true" />}>
          Completed
        </AppStatusBadge>
      );
    case JobStatus.FAILED:
      return (
        <AppStatusBadge
          tone="destructive"
          icon={<CircleAlert aria-hidden="true" />}
        >
          Failed
        </AppStatusBadge>
      );
    case JobStatus.PENDING:
      return (
        <AppStatusBadge tone="neutral" icon={<Clock3 aria-hidden="true" />}>
          Pending
        </AppStatusBadge>
      );
    case JobStatus.CANCELLED:
      return (
        <AppStatusBadge tone="neutral" icon={<Minus aria-hidden="true" />}>
          Cancelled
        </AppStatusBadge>
      );
    case JobStatus.CANCELLING:
      return (
        <AppStatusBadge tone="warning" icon={<RefreshCw aria-hidden="true" />}>
          Cancelling
        </AppStatusBadge>
      );
    default: {
      const progress = percentage(job.progressPercent);
      return (
        <AppStatusBadge tone="warning" icon={<RefreshCw aria-hidden="true" />}>
          {progress === undefined ? "Processing" : `Processing ${progress}%`}
        </AppStatusBadge>
      );
    }
  }
}

function ProjectMetric({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
}) {
  return (
    <div>
      {icon}
      <dt>{label}</dt>
      <dd>
        {value ?? (
          <>
            <span aria-hidden="true">—</span>
            <span className="sr-only">Unavailable</span>
          </>
        )}
      </dd>
    </div>
  );
}

export function ProjectDetailsPage({ children }: { children: ReactNode }) {
  return (
    <div data-workspace-project="" className={styles.page}>
      {children}
    </div>
  );
}

export function ProjectDetailsSkeleton() {
  return (
    <ProjectDetailsPage>
      <div className={`workspace-glass-panel ${styles.summary}`} role="status">
        <span className="sr-only">Loading project details</span>
        <Skeleton className={styles.poster} />
        <div className={styles.summaryInfo} aria-hidden="true">
          <Skeleton className="h-8 w-5/6" />
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="min-h-18 w-full rounded-xl" />
        </div>
      </div>
      <div aria-hidden="true">
        <div className={styles.clipsHeading}>
          <Skeleton className="h-8 w-40" />
        </div>
        <div className={styles.clipList} data-view="grid">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className={`workspace-glass-card ${styles.clipCard}`}
            >
              <Skeleton className={styles.clipMedia} />
              <div className="space-y-2 p-3">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </ProjectDetailsPage>
  );
}

export function ProjectDetailsContent({
  job,
  jobId,
  actions,
  updatesError,
}: {
  job: Job;
  jobId: string;
  actions: ComponentProps<typeof VideoActionsDropdown>;
  updatesError: ReactNode;
}) {
  const [creditsOpen, setCreditsOpen] = useState(false);
  const ready = getReadyClips(job);
  const source = getSourceLink(job.sourceUrl);
  const sourceDuration =
    job.mediaMetadata?.durationSeconds || job.videoDuration;
  const duration =
    sourceDuration && Number.isFinite(sourceDuration) && sourceDuration > 0
      ? formatTimestamp(sourceDuration)
      : undefined;
  const date = Number.isFinite(Date.parse(job.createdAt)) ? (
    <time dateTime={job.createdAt}>
      {dateFormat.format(new Date(job.createdAt))}
    </time>
  ) : undefined;
  const platform = platformNames[job.sourcePlatform];
  const processing = isProcessingStatus(job.status);
  const failed = job.status === JobStatus.FAILED;
  const hasClipFailures = job.clips?.some(
    (clip) => clip.status === JobStatus.FAILED,
  );
  const showProcessing =
    processing ||
    failed ||
    hasClipFailures ||
    job.status === JobStatus.CANCELLED ||
    actions.cancellationAvailable;
  const billing = job.billing;

  return (
    <ProjectDetailsPage>
      <section
        className={`workspace-glass-panel ${styles.summary}`}
        aria-labelledby="project-source-title"
      >
        <SourcePoster
          thumbnail={getJobThumbnail(job)}
          source={source}
          duration={duration}
        />
        <div className={styles.summaryInfo}>
          <div className={styles.summaryHeading}>
            <h2 id="project-source-title">
              {getJobDisplayTitle(job) || "Source video"}
            </h2>
            <VideoActionsDropdown
              {...actions}
              projectAppearance
              sourceUrl={source}
              onViewCredits={billing ? () => setCreditsOpen(true) : undefined}
            />
          </div>
          <div className={styles.sourceMeta}>
            {platform && (
              <span className={styles.platform}>
                <span aria-hidden="true">
                  {platformIcon(job.sourcePlatform)}
                </span>
                {platform}
              </span>
            )}
            {job.videoUploader?.trim() && <span>{job.videoUploader}</span>}
            {date && <span>{date}</span>}
            <span>
              <ProjectStatus job={job} />
            </span>
          </div>
          <dl className={`workspace-glass-control ${styles.metrics}`}>
            <ProjectMetric
              icon={<Clock3 aria-hidden="true" />}
              label="Source duration"
              value={duration}
            />
            <ProjectMetric
              icon={<Layers aria-hidden="true" />}
              label="Generated clips"
              value={ready.length}
            />
            <ProjectMetric
              icon={<CalendarDays aria-hidden="true" />}
              label="Created"
              value={date}
            />
          </dl>
        </div>
      </section>
      {updatesError}
      <ProjectGeneratedClips
        jobId={jobId}
        ready={ready}
        processing={processing}
        canDelete={actions.canDelete && !job.deletionRequested}
      />
      {showProcessing && <JobProcessingView job={job} showReadyClips={false} />}
      {failed && !hasClipFailures && <FailedStateCard job={job} />}
      {billing && (
        <AppDialog
          open={creditsOpen}
          onOpenChange={setCreditsOpen}
          title="Project credits"
          description="Shared with Studio. Retries charge only newly delivered work within this budget."
          size="sm"
        >
          <p className="text-sm">
            {billing.status === "reserved"
              ? `${billing.held} credits reserved · ${billing.authorized} authorized maximum`
              : `${billing.charged} credits charged · unused hold released`}
          </p>
        </AppDialog>
      )}
    </ProjectDetailsPage>
  );
}
