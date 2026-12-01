"use client";

import Link from "next/link";
import {
  AppButton,
  AppDropdown,
  AppMediaCard,
  AppStatusBadge,
  AppTable,
  type AppTableColumn,
} from "@blynta/ui";
import { Ellipsis, Film } from "lucide-react";
import { DropdownMenuItem } from "@blynta/ui/primitives/dropdown-menu";
import { ClipFrame } from "@/features/jobs/components/ProjectGeneratedClips";
import styles from "@/features/jobs/components/ClipsLibrary.module.css";
import { formatDate, platformIcon } from "@/features/dashboard/utils";
import { clipHref } from "@/features/projects/presentation";
import { editTime } from "./presentation";
import type { StudioClip, StudioProject } from "./contracts";

const editorHref = (clip: StudioClip) =>
  `/studio/${clip._id}?jobId=${clip.jobId}`;

function ClipActions({ clip }: { clip: StudioClip }) {
  return (
    <div className={styles.actions}>
      <AppDropdown
        trigger={
          <AppButton
            variant="ghost"
            size="icon-sm"
            aria-label={`Actions for ${clip.title}`}
          >
            <Ellipsis />
          </AppButton>
        }
      >
        <DropdownMenuItem render={<Link href={editorHref(clip)} />}>
          Edit with AI
        </DropdownMenuItem>
        <DropdownMenuItem
          render={<Link href={clipHref(clip.jobId, clip._id)} />}
        >
          View original clip
        </DropdownMenuItem>
      </AppDropdown>
    </div>
  );
}

function ClipStatus({ clip }: { clip: StudioClip }) {
  const edit = clip.editing;
  if (!edit?.hasActivity)
    return <span className="text-muted-foreground">Original</span>;
  const label = projectStatus(edit) ?? "Edited";
  const tone =
    label === "Preview ready"
      ? "success"
      : label === "Render failed"
        ? "destructive"
        : label === "Rendering"
          ? "warning"
          : "info";
  return <AppStatusBadge tone={tone}>{label}</AppStatusBadge>;
}

export function projectStatus({
  latestPreview,
  revision,
}: Pick<StudioProject, "revision" | "latestPreview">) {
  const current =
    latestPreview?.revision === revision ? latestPreview.status : undefined;
  if (current === "completed") return "Preview ready";
  if (current === "queued" || current === "processing") return "Rendering";
  if (current === "failed") return "Render failed";
  return revision > 1 ? "Changes pending" : null;
}

function Source({ clip }: { clip: StudioClip }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
      {clip.sourcePlatform && (
        <>
          {platformIcon(clip.sourcePlatform, "size-3.5 shrink-0")}
          <span className="capitalize">{clip.sourcePlatform}</span>
        </>
      )}
      {clip.sourcePlatform && clip.uploader && (
        <span aria-hidden="true">·</span>
      )}
      <span className="truncate">
        {clip.uploader || (!clip.sourcePlatform ? "—" : "")}
      </span>
    </span>
  );
}

export function StudioClipCard({ clip }: { clip: StudioClip }) {
  const fallback = clip.thumbnailUrl ? (
    // The source image is only shown while the actual clip frame loads.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={clip.thumbnailUrl}
      alt=""
      loading="lazy"
      className="absolute inset-0 size-full object-cover"
    />
  ) : undefined;
  return (
    <AppMediaCard className={`workspace-glass-card ${styles.card}`}>
      <div className={styles.thumbnail}>
        <ClipFrame
          jobId={clip.jobId}
          clipId={clip._id}
          projectMedia
          fallback={fallback}
        />
        {clip.sourcePlatform && (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-md bg-black/80 px-2 py-1 text-xs capitalize text-white">
            {platformIcon(clip.sourcePlatform, "size-3.5")}
            {clip.sourcePlatform}
          </span>
        )}
        <span className="absolute bottom-2 right-2 rounded-md bg-black/80 px-2 py-0.5 text-xs tabular-nums text-white">
          {editTime(clip.duration)}
        </span>
      </div>
      <div className={styles.cardBody}>
        <div className={styles.cardHeading}>
          <h2 className={styles.projectTitle}>
            <Link
              href={editorHref(clip)}
              className={styles.cardLink}
              title={clip.title}
            >
              {clip.title}
            </Link>
          </h2>
          <ClipActions clip={clip} />
        </div>
        <Source clip={clip} />
        <div className={styles.cardFooter}>
          <ClipStatus clip={clip} />
          <span className="ml-auto text-right text-xs text-muted-foreground">
            {formatDate(clip.createdAt)}
          </span>
        </div>
      </div>
    </AppMediaCard>
  );
}

const columns: AppTableColumn<StudioClip>[] = [
  {
    id: "clip",
    label: "Clip",
    cell: (clip) => (
      <div className={styles.projectCell}>
        <div className={styles.listThumbnail}>
          {clip.thumbnailUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={clip.thumbnailUrl}
              alt=""
              loading="lazy"
              className="size-full object-cover"
            />
          ) : (
            <Film aria-hidden="true" className="m-auto size-4" />
          )}
        </div>
        <div className={styles.projectCellDetails}>
          <Link
            href={editorHref(clip)}
            className={styles.projectTitle}
            title={clip.title}
          >
            {clip.title}
          </Link>
          <div className={styles.compactDetails}>
            <Source clip={clip} />
            <span>{editTime(clip.duration)}</span>
            <ClipStatus clip={clip} />
            <span>{formatDate(clip.createdAt)}</span>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: "duration",
    label: "Duration",
    className: styles.durationColumn,
    cell: (clip) => editTime(clip.duration),
  },
  {
    id: "source",
    label: "Source",
    className: styles.clipsColumn,
    cell: (clip) => <Source clip={clip} />,
  },
  {
    id: "status",
    label: "Editing status",
    className: styles.statusColumn,
    cell: (clip) => <ClipStatus clip={clip} />,
  },
  {
    id: "created",
    label: "Created",
    className: styles.activityColumn,
    cell: (clip) => formatDate(clip.createdAt),
  },
  {
    id: "actions",
    label: "Actions",
    align: "right",
    className: styles.actionsColumn,
    cell: (clip) => <ClipActions clip={clip} />,
  },
];

export function StudioClipList({
  clips,
  loading,
}: {
  clips: StudioClip[];
  loading?: boolean;
}) {
  return (
    <div className={`workspace-glass-panel ${styles.list}`}>
      <AppTable
        data={clips}
        columns={columns}
        appearance="surface"
        getRowKey={(clip) => clip._id}
        isLoading={loading}
        loadingLabel="Loading clips"
        label="AI Studio clips"
      />
    </div>
  );
}
