"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  Check,
  Clock3,
  Ellipsis,
  ExternalLink,
  FileText,
  Film,
  Layers,
  RotateCcw,
  Square,
  Trash2,
} from "lucide-react";
import { AppButton, AppDialog, AppDropdown, AppStatusBadge } from "@blynta/ui";
import type { AppDropdownItemConfig } from "@blynta/ui/components/AppDropdown";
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

function ProcessingPanel({
  project,
  cancel,
  pending,
}: {
  project: Project;
  cancel?: () => void;
  pending: boolean;
}) {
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
    <section className={styles.processingPanel} aria-label="Project processing">
      <h2>Processing project</h2>
      <div className={styles.progressLine} role="status">
        <span>
          {working
            ? current === undefined
              ? "Processing video"
              : labels[current]
            : progressLabels[progress.status]}
        </span>
        {percent !== undefined && <strong>{percent}%</strong>}
      </div>
      {working && (
        <progress
          className={styles.progress}
          aria-label="Overall project progress"
          max={100}
          value={percent}
        />
      )}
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
      {cancel && (
        <AppButton
          size="sm"
          variant="outline"
          onClick={cancel}
          disabled={pending}
        >
          Cancel Processing
        </AppButton>
      )}
    </section>
  );
}

export function ProjectDetailsHero({
  project,
  hasClips,
  sourceSeconds,
}: {
  project: Project;
  hasClips: boolean;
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
  const showPanel = active && !hasClips;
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
  const current = currentMilestone(progress);

  return (
    <>
      <WorkActions
        work={project}
        item="project"
        renderControls={({ cancel, retry, pending }) => {
          const menu: AppDropdownItemConfig[] = [];
          if (sourceUrl)
            menu.push({
              label: "Open Original Video",
              icon: <ExternalLink />,
              onClick: () =>
                window.open(sourceUrl, "_blank", "noopener,noreferrer"),
            });
          if (short && progress.status === "completed")
            menu.push({
              label: "Open source transcript",
              icon: <FileText />,
              onClick: () =>
                router.push(`/transcription?job=${encodeURIComponent(id)}`),
            });
          if (billing)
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
              data-processing-panel={showPanel || undefined}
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
                {Number.isFinite(Date.parse(project.createdAt)) && (
                  <p className={styles.created}>
                    Created on{" "}
                    <time dateTime={project.createdAt}>
                      {createdFormat.format(new Date(project.createdAt))}
                    </time>
                  </p>
                )}
                {(duration || source.uploader?.trim()) && (
                  <dl className={styles.metrics}>
                    {duration && (
                      <div>
                        <Clock3 aria-hidden="true" />
                        <dt>Source duration</dt>
                        <dd>{duration}</dd>
                      </div>
                    )}
                    {source.uploader?.trim() && (
                      <div>
                        <Layers aria-hidden="true" />
                        <dt>Channel</dt>
                        <dd>{source.uploader}</dd>
                      </div>
                    )}
                  </dl>
                )}
              </div>
              <div className={styles.heroActions}>
                {!showPanel && (
                  <div className={styles.compactStatus} role="status">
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
                      {percent !== undefined ? ` · ${percent}%` : ""}
                    </AppStatusBadge>
                    {progress.status === "processing" &&
                      current !== undefined && (
                        <span>{milestones[current]}</span>
                      )}
                  </div>
                )}
                {menu.length > 0 && (
                  <AppDropdown
                    trigger={
                      <AppButton
                        variant="outline"
                        size="icon"
                        aria-label="Project actions"
                        icon={<Ellipsis aria-hidden="true" />}
                      />
                    }
                    items={menu}
                  />
                )}
              </div>
              {showPanel && (
                <ProcessingPanel
                  project={project}
                  cancel={cancel}
                  pending={pending}
                />
              )}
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
      {billing && (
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
