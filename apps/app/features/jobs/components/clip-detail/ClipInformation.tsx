"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { AppButton } from "@blynta/ui";
import {
  JobStatus,
  type Clip,
  type Highlight,
  type Job,
} from "@/features/jobs";
import {
  ClockIcon,
  FilmIcon,
  PlayIcon,
  SparklesIcon,
} from "@/features/dashboard/icons";
import {
  formatTimestamp,
  getJobDisplayTitle,
} from "@/features/dashboard/utils";
import styles from "./ClipDetails.module.css";

export interface ClipInformationProps {
  job: Job;
  clip: Clip;
  highlight?: Highlight;
  clipTitle: string;
  position: string;
  duration?: number;
  sourceHref: string;
  onWatch: () => void;
}

function clipStatus(status: JobStatus | undefined) {
  switch (status) {
    case JobStatus.COMPLETED:
    case undefined:
      return { label: "Ready to publish", dot: "bg-success" };
    case JobStatus.FAILED:
      return { label: "Processing failed", dot: "bg-destructive" };
    case JobStatus.CANCELLED:
      return { label: "Cancelled", dot: "bg-muted-foreground" };
    default:
      return { label: "Processing", dot: "bg-warning" };
  }
}

export function ClipInformation({
  job,
  clip,
  highlight,
  clipTitle,
  position,
  duration,
  sourceHref,
  onWatch,
}: ClipInformationProps) {
  return (
    <ClipOverview
      clipTitle={clipTitle}
      typeLabel="AI generated short"
      position={position}
      description={highlight?.clipDescription?.trim()}
      score={highlight?.score}
      duration={duration}
      sourceTitle={getJobDisplayTitle(job) || "Source video"}
      sourceHref={sourceHref}
      status={clipStatus(clip.status)}
      onWatch={onWatch}
      watchLabel="Preview short"
    />
  );
}

export function ClipOverview({
  clipTitle,
  typeLabel,
  position,
  description,
  score,
  duration,
  sourceTitle,
  sourceHref,
  status,
  onWatch,
  watchLabel = "Preview clip",
  children,
}: {
  clipTitle: string;
  typeLabel: string;
  position?: string;
  description?: string;
  score?: number | null;
  duration?: number;
  sourceTitle: string;
  sourceHref: string;
  status: ReturnType<typeof clipStatus>;
  onWatch?: () => void;
  watchLabel?: string;
  children?: ReactNode;
}) {
  const scorePercent =
    typeof score === "number" &&
    Number.isFinite(score) &&
    score >= 0 &&
    score <= 100
      ? Math.round(score <= 1 ? score * 100 : score)
      : undefined;

  return (
    <section
      aria-labelledby="clip-overview-title"
      className={`workspace-glass-panel ${styles.panel} ${styles.overview}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/9 px-2.5 py-1 text-[0.67rem] font-semibold uppercase text-primary">
          <SparklesIcon className="size-3.5" aria-hidden="true" /> {typeLabel}
        </span>
        {position && (
          <span className="rounded-full border border-border bg-muted/35 px-2.5 py-1 text-xs text-muted-foreground">
            {position}
          </span>
        )}
        {scorePercent !== undefined && (
          <span className="rounded-full border border-primary/25 bg-primary/8 px-2.5 py-1 text-xs font-medium">
            <span className="me-1 font-bold text-primary">{scorePercent}</span>{" "}
            virality score
          </span>
        )}
      </div>
      <div className="space-y-2">
        <h1 className={styles.clipTitle} id="clip-overview-title">
          {clipTitle}
        </h1>
        {description && (
          <p className="text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      <dl className={styles.metrics}>
        <div>
          <dt>
            <FilmIcon
              className={styles.metricIcon + " size-4 text-primary"}
              aria-hidden="true"
            />
            Source
          </dt>
          <dd className="truncate">
            <Link
              href={sourceHref}
              title={sourceTitle}
              className="hover:underline"
            >
              {sourceTitle}
            </Link>
          </dd>
        </div>
        <div>
          <dt>
            <ClockIcon
              className={styles.metricIcon + " size-4 text-primary"}
              aria-hidden="true"
            />
            Duration
          </dt>
          <dd className="tabular-nums">
            {duration === undefined
              ? "Unavailable"
              : duration >= 60
                ? formatTimestamp(duration)
                : duration + (duration === 1 ? " second" : " seconds")}
          </dd>
        </div>
        <div>
          <dt>
            <span
              className={
                styles.metricIcon + " size-2.5 rounded-full " + status.dot
              }
              aria-hidden="true"
            />
            Status
          </dt>
          <dd>{status.label}</dd>
        </div>
      </dl>
      {onWatch && (
        <AppButton
          className={styles.primaryAction + " min-w-36 self-start"}
          variant="default"
          size="lg"
          onClick={onWatch}
          icon={<PlayIcon className="fill-current" aria-hidden="true" />}
        >
          {watchLabel}
        </AppButton>
      )}
      {children}
    </section>
  );
}
