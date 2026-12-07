"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  Check,
  Clapperboard,
  Clock3,
  EllipsisVertical,
  ExternalLink,
  FileText,
  Film,
  Layers,
  Info,
  Radio,
  RotateCcw,
  Square,
  Trash2,
} from "lucide-react";
import { AppButton, AppDialog, AppDropdown, AppStatusBadge } from "@blynta/ui";
import type { AppDropdownItemConfig } from "@blynta/ui/components/AppDropdown";
import { Skeleton } from "@blynta/ui/primitives/skeleton";
import { toast } from "@blynta/ui/primitives/sonner";
import type { Project, ProjectProgress } from "@blynta/api-client";
import { homeCreationHref } from "@/components/layout/routes";
import {
  formatTimestamp,
  getYouTubeThumbnail,
  platformIcon,
} from "@/features/dashboard/utils";
import {
  SourcePoster,
  getSourceLink,
} from "@/features/jobs/components/ProjectDetailsContent";
import { useDeleteJob } from "@/features/jobs/queries";
import { SourcePlatform } from "@/features/jobs/types";
import { activeProgress, projectKeys } from "./queries";
import { progressLabels, projectTitle } from "./presentation";
import { WorkActions } from "./WorkActions";
import styles from "./ProjectWorkspace.module.css";

const createdFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
});

const milestones = [
  "Preparing video",
  "Generating transcript",
  "Finding the best moments",
  "Creating clips",
];
const stepIndex: Record<string, number> = {
  preparing_source: 0,
  transcribing: 1,
  detecting_highlights: 2,
  selecting: 2,
  cutting: 3,
  captioning: 3,
  uploading: 3,
};

function currentMilestone(progress: ProjectProgress) {
  if (progress.stage === "delivery" || progress.stage === "rendering") return 3;
  if (progress.stage === "review") return 2;
  return progress.step ? stepIndex[progress.step] : undefined;
}

function knownPercent(progress: ProjectProgress) {
  const percent = progress.percent;
  return typeof percent === "number" &&
    Number.isFinite(percent) &&
    percent >= 0 &&
    percent <= 100
    ? Math.round(percent)
    : undefined;
}

export function ProjectProcessingPanel({ project }: { project: Project }) {
  const { progress, durationRange } = project;
  const working = progress.status === "processing";
  const current =
    progress.status === "queued" ? undefined : currentMilestone(progress);
  const percent = working ? knownPercent(progress) : undefined;
  const labels =
    durationRange === "short" || progress.stage === "rendering"
      ? milestones
      : milestones.slice(0, 3);
  return (
    <section
      className={`workspace-glass-panel ${styles.processingPanel}`}
      aria-label="Project processing"
    >
      <h2>Creating your clips</h2>
      <p className={styles.created}>{projectTitle(project)}</p>
      <div className={styles.progressLine}>
        <span>Overall progress</span>
        {percent !== undefined && <strong>{percent}%</strong>}
      </div>
      {progress.status !== "cancelling" && (
        <progress
          className={styles.progress}
          aria-label="Overall project progress"
          max={100}
          value={percent}
        />
      )}
      <p className={styles.progressStage} role="status">
        {working
          ? current === undefined
            ? "Processing video"
            : labels[current]
          : progressLabels[progress.status]}
      </p>
      <ol className={styles.steps}>
        {labels.map((label, index) => {
          const done = current !== undefined && index < current;
          const active = working && index === current;
          return (
            <li
              key={label}
              data-step={done ? "done" : active ? "active" : "waiting"}
              aria-current={active ? "step" : undefined}
            >
              <span className={styles.stepIcon} aria-hidden="true">
                {done && <Check />}
              </span>
              <span>{label}</span>
              <span className={styles.stepStatus}>
                {done ? "Completed" : active ? "In progress" : "Waiting"}
              </span>
            </li>
          );
        })}
      </ol>
      <p className={styles.processingNote}>
        <Info aria-hidden="true" /> You can leave this page while your video
        processes. Finished clips will appear here automatically.
      </p>
    </section>
  );
}

export function ProjectDetailsHero({
  project,
  clipCount,
  sourceSeconds,
}: {
  project: Project;
  clipCount?: string | number;
  sourceSeconds?: number | null;
}) {
  const router = useRouter();
  const cache = useQueryClient();
  const deleteJob = useDeleteJob();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const { id, source, progress, billing } = project;
  const short = project.durationRange === "short";
  const active = activeProgress(progress);
  const showReservation = billing?.status === "reserved" && billing.held > 0;
  const canDelete =
    short &&
    ["cancelled", "failed", "completed", "no_clips"].includes(
      progress.status,
    ) &&
    !project.actions.cancel;
  const sourceUrl = getSourceLink(source.url);
  const thumbnail =
    source.thumbnailUrl ??
    (source.platform === "youtube"
      ? getYouTubeThumbnail(source.url, "hq")
      : null);
  const duration =
    sourceSeconds && Number.isFinite(sourceSeconds) && sourceSeconds > 0
      ? formatTimestamp(sourceSeconds)
      : undefined;
  const platform =
    source.platform === "youtube"
      ? "YouTube"
      : source.platform === "vimeo"
        ? "Vimeo"
        : undefined;
  const percent =
    progress.status === "processing" ? knownPercent(progress) : undefined;
  return (
    <>
      {showReservation && (
        <div
          className={`workspace-glass-panel ${styles.creditBanner}`}
          aria-label="Credit reservation"
        >
          <Layers aria-hidden="true" />
          <div>
            <p>
              <strong>
                {billing.held} credits reserved · {billing.authorized}{" "}
                authorized maximum
              </strong>
            </p>
            <p className={styles.created}>
              Shared with Studio. Retries charge only newly delivered work
              within this budget.
            </p>
          </div>
        </div>
      )}
      <WorkActions
        work={project}
        item="project"
        renderControls={({ cancel, retry, pending }) => {
          const menu: AppDropdownItemConfig[] = [];
          if (short && progress.status === "completed")
            menu.push({
              label: "Open source transcript",
              icon: <FileText />,
              onClick: () =>
                router.push(`/transcription?job=${encodeURIComponent(id)}`),
            });
          if (billing && !showReservation)
            menu.push({
              label: "View project credits",
              icon: <Layers />,
              onClick: () => setCreditsOpen(true),
            });
          if (retry)
            menu.push({
              label: "Retry Processing",
              icon: <RotateCcw />,
              disabled: pending,
              onClick: retry,
            });
          if (cancel)
            menu.push({
              label: "Cancel Processing",
              icon: <Square />,
              disabled: pending,
              onClick: cancel,
              destructive: true,
            });
          if (canDelete)
            menu.push({
              label: "Delete Video",
              icon: <Trash2 />,
              destructive: true,
              onClick: () => {
                deleteJob.reset();
                setDeleteOpen(true);
              },
            });
          if (progress.status === "cancelled")
            menu.push({
              label: "Create Clips",
              icon: <Film />,
              onClick: () => router.push(homeCreationHref),
            });
          return (
            <section
              className={`workspace-glass-panel ${styles.hero}`}
              aria-labelledby="project-source-title"
            >
              <SourcePoster
                thumbnail={thumbnail}
                source={sourceUrl}
                duration={duration}
                className={styles.poster}
                badge={
                  platform && (
                    <span className={styles.platform}>
                      {source.platform === "youtube" ? (
                        platformIcon(SourcePlatform.YOUTUBE)
                      ) : (
                        <Film aria-hidden="true" />
                      )}
                      {platform}
                    </span>
                  )
                }
              />
              <div className={styles.info}>
                <h1 id="project-source-title">{projectTitle(project)}</h1>
                <div className={styles.heroMeta}>
                  <AppStatusBadge
                    tone={
                      progress.status === "completed"
                        ? "success"
                        : progress.status === "failed"
                          ? "destructive"
                          : active
                            ? "warning"
                            : "neutral"
                    }
                  >
                    {progress.status === "completed"
                      ? "Completed"
                      : progressLabels[progress.status]}
                    {percent !== undefined ? ` (${percent}%)` : ""}
                  </AppStatusBadge>
                  {Number.isFinite(Date.parse(project.createdAt)) && (
                    <p className={styles.created}>
                      Created on{" "}
                      <time dateTime={project.createdAt}>
                        {createdFormat.format(new Date(project.createdAt))}
                      </time>
                    </p>
                  )}
                </div>
                {(duration ||
                  clipCount !== undefined ||
                  source.uploader?.trim()) && (
                  <dl className={styles.metrics}>
                    {duration && (
                      <div>
                        <Clock3 aria-hidden="true" />
                        <dt>Source duration</dt>
                        <dd>{duration}</dd>
                      </div>
                    )}
                    {clipCount !== undefined && (
                      <div>
                        <Clapperboard aria-hidden="true" />
                        <dt>Generated clips</dt>
                        <dd>{clipCount}</dd>
                      </div>
                    )}
                    {source.uploader?.trim() && (
                      <div>
                        <Radio aria-hidden="true" />
                        <dt>Channel</dt>
                        <dd>{source.uploader}</dd>
                      </div>
                    )}
                  </dl>
                )}
              </div>
              <div className={styles.heroActions}>
                {sourceUrl && (
                  <AppButton
                    variant="outline"
                    nativeButton={false}
                    role="link"
                    render={
                      <Link href={sourceUrl} target="_blank" rel="noreferrer" />
                    }
                    icon={<ExternalLink aria-hidden="true" />}
                  >
                    Open Original Video
                  </AppButton>
                )}
                {menu.length > 0 && (
                  <AppDropdown
                    trigger={
                      <AppButton
                        variant="outline"
                        size="icon"
                        aria-label="Project actions"
                        icon={<EllipsisVertical aria-hidden="true" />}
                      />
                    }
                    items={menu}
                  />
                )}
              </div>
            </section>
          );
        }}
      />
      <AppDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (!deleteJob.isPending) setDeleteOpen(open);
        }}
        title="Delete this video?"
        description="This permanently deletes the project and removes its generated clips from My Clips. The original video is unaffected."
        pending={deleteJob.isPending}
        confirmation={{
          variant: "destructive",
          label: "Delete Video",
          disabled: !canDelete,
          closeOnSuccess: false,
          onConfirm: async () => {
            if (!canDelete || deleteJob.isPending) return;
            await deleteJob.mutateAsync(id);
            await Promise.all([
              cache.cancelQueries({
                queryKey: projectKeys.project(id),
                exact: true,
              }),
              cache.cancelQueries({
                queryKey: projectKeys.clips(id),
                exact: true,
              }),
            ]);
            void cache.invalidateQueries({ queryKey: projectKeys.feeds });
            cache.removeQueries({
              queryKey: projectKeys.project(id),
              exact: true,
            });
            cache.removeQueries({
              queryKey: projectKeys.clips(id),
              exact: true,
            });
            setDeleteOpen(false);
            toast.success("Video deleted.");
            router.replace("/my-clips");
          },
        }}
      >
        {deleteJob.error && (
          <p role="alert" className="text-sm text-destructive">
            {deleteJob.error.message}
          </p>
        )}
      </AppDialog>
      {billing && !showReservation && (
        <AppDialog
          open={creditsOpen}
          onOpenChange={setCreditsOpen}
          title="Project credits"
          size="sm"
        >
          <p className="text-sm">
            {billing.status === "reserved"
              ? `${billing.held} credits reserved · ${billing.authorized} authorized maximum`
              : `${billing.charged} credits charged · unused hold released`}
          </p>
        </AppDialog>
      )}
    </>
  );
}

export function ProjectWorkspaceSkeleton({
  reservationExpected,
  processingExpected,
}: {
  reservationExpected: boolean;
  processingExpected: boolean;
}) {
  return (
    <div role="status" aria-label="Loading project details">
      <div className={styles.loadingLayout} aria-hidden="true">
        {reservationExpected && (
          <div className={`workspace-glass-panel ${styles.creditBanner}`}>
            <Skeleton className="size-7 shrink-0" />
            <div className="w-full space-y-2">
              <Skeleton className="h-5 w-64 max-w-full" />
              <Skeleton className="h-4 w-96 max-w-full" />
            </div>
          </div>
        )}
        <div className={`workspace-glass-panel ${styles.hero}`}>
          <Skeleton className={styles.poster} />
          <div className={styles.info}>
            <Skeleton className="h-8 w-4/5" />
            <Skeleton className="h-5 w-40 max-w-full" />
            <div className={styles.metrics}>
              <Skeleton className="h-12 w-28" />
              <Skeleton className="h-12 w-32" />
              <Skeleton className="h-12 w-28" />
            </div>
          </div>
          <div className={styles.heroActions}>
            <Skeleton className="h-9 w-36" />
            <Skeleton className="size-9" />
          </div>
        </div>
        {processingExpected && (
          <div className={`workspace-glass-panel ${styles.processingPanel}`}>
            <Skeleton className="h-7 w-44" />
            <Skeleton className="h-4 w-52" />
            <Skeleton className="mt-3 h-3 w-full" />
            <Skeleton className="h-4 w-28" />
            <ol className={styles.steps}>
              {milestones.map((label) => (
                <li key={label}>
                  <Skeleton className="size-5 rounded-full" />
                  <Skeleton className="h-4 w-40 max-w-full" />
                </li>
              ))}
            </ol>
            <Skeleton className="mt-2 h-4 w-96 max-w-full" />
          </div>
        )}
      </div>
    </div>
  );
}
