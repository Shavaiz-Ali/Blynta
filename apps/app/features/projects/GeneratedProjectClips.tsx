"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  CheckCircle2,
  Download,
  Film,
  LoaderCircle,
  MoreVertical,
  RotateCcw,
  Square,
} from "lucide-react";
import {
  AppButton,
  AppDropdown,
  AppMediaCard,
  AppStatusBadge,
} from "@blynta/ui";
import type { AppDropdownItemConfig } from "@blynta/ui/components/AppDropdown";
import { Skeleton } from "@blynta/ui/primitives/skeleton";
import type { ProjectClip } from "@blynta/api-client";
import { ClipFrame } from "@/features/jobs/components/ProjectGeneratedClips";
import { formatClipTime } from "@/features/jobs/clip-time";
import { clipHref, clipTitle, progressLabels } from "./presentation";
import { useProjectDownload } from "./ProjectMedia";
import { WorkActions } from "./WorkActions";
import styles from "./ProjectWorkspace.module.css";

export function ProjectClipCard({
  clip,
  short,
  title = clipTitle(clip),
}: {
  clip: ProjectClip;
  short: boolean;
  title?: string;
}) {
  const router = useRouter();
  const href = clipHref(clip.projectId, clip.id);
  const download = useProjectDownload(clip.projectId, clip.id, short);
  const { status, percent } = clip.progress;
  const completed = status === "completed";
  const processing = status === "processing";
  const duration =
    Number.isFinite(clip.durationSeconds) && clip.durationSeconds > 0
      ? formatClipTime(clip.durationSeconds)
      : undefined;
  const description = clip.metadata.summary?.trim();
  return (
    <li>
      <AppMediaCard
        className={`workspace-glass-card ${styles.clipCard}`}
        contentClassName={styles.clipBody}
      >
        <div className={styles.clipMedia}>
          {clip.actions.download ? (
            <ClipFrame jobId={clip.projectId} clipId={clip.id} projectMedia />
          ) : (
            <Film className="size-6 text-muted-foreground" aria-hidden="true" />
          )}
          {duration && <span className={styles.duration}>{duration}</span>}
        </div>
        <div className={styles.clipCopy}>
          <h3>
            <Link href={href} className={styles.clipLink}>
              {title}
            </Link>
          </h3>
          {(description || clip.failure?.message) && (
            <p>{description || clip.failure?.message}</p>
          )}
          <div className={styles.clipStatus}>
            <AppStatusBadge
              tone={
                completed
                  ? "success"
                  : status === "failed"
                    ? "destructive"
                    : processing || status === "cancelling"
                      ? "warning"
                      : "neutral"
              }
              icon={
                completed ? (
                  <CheckCircle2 aria-hidden="true" />
                ) : processing ? (
                  <LoaderCircle aria-hidden="true" />
                ) : undefined
              }
            >
              {completed ? "Completed" : progressLabels[status]}
              {processing &&
              typeof percent === "number" &&
              Number.isFinite(percent) &&
              percent >= 0 &&
              percent <= 100
                ? ` · ${Math.round(percent)}%`
                : ""}
            </AppStatusBadge>
          </div>
        </div>
        <div className={styles.clipActions}>
          <WorkActions
            work={clip}
            item="clip"
            renderControls={({ retry, cancel, pending }) => {
              const items: AppDropdownItemConfig[] = [
                {
                  label: "Open clip",
                  icon: <ArrowUpRight />,
                  onClick: () => router.push(href),
                },
              ];
              if (clip.actions.download)
                items.push({
                  label: "Download MP4",
                  icon: <Download />,
                  disabled: download.busy,
                  onClick: () => void download.download(),
                });
              if (retry)
                items.push({
                  label: "Retry clip",
                  icon: <RotateCcw />,
                  disabled: pending,
                  onClick: retry,
                });
              if (cancel)
                items.push({
                  label: "Cancel clip",
                  icon: <Square />,
                  disabled: pending,
                  destructive: true,
                  onClick: cancel,
                });
              return (
                <AppDropdown
                  trigger={
                    <AppButton
                      variant="ghost"
                      size="icon"
                      aria-label={`Actions for ${title}`}
                      icon={<MoreVertical aria-hidden="true" />}
                    />
                  }
                  items={items}
                />
              );
            }}
          />
        </div>
      </AppMediaCard>
    </li>
  );
}

export function GeneratedProjectClips({
  clips,
  short,
}: {
  clips: ProjectClip[];
  short: boolean;
}) {
  return (
    <section aria-labelledby="generated-clips-heading">
      <h2 id="generated-clips-heading" className={styles.sectionHeading}>
        Generated Clips
      </h2>
      <ul className={styles.clipList} aria-label="Generated clips">
        {clips.map((clip) => (
          <ProjectClipCard key={clip.id} clip={clip} short={short} />
        ))}
      </ul>
    </section>
  );
}

export function GeneratedProjectClipsSkeleton() {
  return (
    <section role="status" aria-label="Loading generated clips">
      <h2 className={styles.sectionHeading}>Generated Clips</h2>
      <div className={styles.clipList} aria-hidden="true">
        {[0, 1, 2].map((item) => (
          <AppMediaCard
            key={item}
            className="workspace-glass-card"
            contentClassName={styles.clipBody}
          >
            <Skeleton className={styles.clipMedia} />
            <div className="grid content-start gap-2 pt-1">
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-2/3" />
              <Skeleton className="mt-1 h-5 w-20" />
            </div>
          </AppMediaCard>
        ))}
      </div>
    </section>
  );
}
