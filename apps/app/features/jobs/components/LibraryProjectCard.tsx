"use client";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  CircleAlert,
  Clock3,
  Ellipsis,
  Film,
  Minus,
  RefreshCw,
} from "lucide-react";
import { formatDistanceToNowStrict } from "date-fns";
import {
  AppButton,
  AppDropdown,
  AppMediaCard,
  AppStatusBadge,
  AppTable,
  type AppTableColumn,
} from "@blynta/ui";
import { DropdownMenuItem } from "@blynta/ui/primitives/dropdown-menu";
import { Skeleton } from "@blynta/ui/primitives/skeleton";
import { JobActionsMenu } from "@/features/dashboard/components/JobActionsMenu";
import {
  formatDate,
  formatTimestamp,
  platformIcon,
} from "@/features/dashboard/utils";
import { platformNames, type LibraryProject } from "../project-library";
import styles from "./ClipsLibrary.module.css";

const statuses = {
  completed: { label: "Completed", tone: "success", icon: Check },
  processing: { label: "Processing", tone: "warning", icon: RefreshCw },
  queued: { label: "Queued", tone: "neutral", icon: Clock3 },
  failed: { label: "Failed", tone: "destructive", icon: CircleAlert },
  cancelled: { label: "Cancelled", tone: "neutral", icon: Minus },
  no_suggestions: { label: "No suggestions", tone: "neutral", icon: Minus },
} as const;

function ProjectStatus({ project }: { project: LibraryProject }) {
  const { label, tone, icon: Icon } = statuses[project.status];
  return (
    <AppStatusBadge tone={tone} icon={<Icon aria-hidden="true" />}>
      {label}
      {project.status === "processing" && project.progress !== undefined
        ? " " + project.progress + "%"
        : ""}
    </AppStatusBadge>
  );
}

function ProjectSource({ project }: { project: LibraryProject }) {
  return (
    <div className={styles.source}>
      <span className={styles.platform}>
        <span aria-hidden="true">
          {project.platform === "vimeo" ? (
            <Film className="size-4" />
          ) : (
            platformIcon(project.platform, "size-4")
          )}
        </span>
        {platformNames[project.platform]}
      </span>
      {project.uploader && (
        <>
          <span aria-hidden="true">·</span>
          <span className={styles.creator}>{project.uploader}</span>
        </>
      )}
    </div>
  );
}

function ProjectDuration({ project }: { project: LibraryProject }) {
  return project.duration && project.duration > 0 ? (
    <span className="tabular-nums">{formatTimestamp(project.duration)}</span>
  ) : (
    <UnknownValue label="Duration unavailable" />
  );
}

function UnknownValue({ label }: { label: string }) {
  return (
    <>
      <span aria-hidden="true">—</span>
      <span className="sr-only">{label}</span>
    </>
  );
}

function GeneratedClips({ project }: { project: LibraryProject }) {
  if (project.clipCount === undefined)
    return <UnknownValue label="Generated clip count unavailable" />;
  return (
    <span className="tabular-nums">
      {project.clipCount} {project.clipCount === 1 ? "clip" : "clips"}
    </span>
  );
}

function LastActivity({
  project,
  prefix = false,
}: {
  project: LibraryProject;
  prefix?: boolean;
}) {
  if (!Number.isFinite(Date.parse(project.updatedAt))) {
    return <UnknownValue label="Last activity unavailable" />;
  }
  return (
    <time dateTime={project.updatedAt} title={formatDate(project.updatedAt)}>
      {prefix && "Updated "}
      {formatDistanceToNowStrict(project.updatedAt, { addSuffix: true })}
    </time>
  );
}

function ProjectThumbnail({
  project,
  list = false,
}: {
  project: LibraryProject;
  list?: boolean;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <div className={list ? styles.listThumbnail : styles.thumbnail}>
      {project.thumbnail && failed !== project.thumbnail ? (
        // eslint-disable-next-line @next/next/no-img-element -- Thumbnails come from the existing project sources.
        <img
          src={project.thumbnail}
          alt=""
          loading="lazy"
          onError={() => setFailed(project.thumbnail)}
        />
      ) : (
        <div className={styles.missingThumbnail}>
          <Film aria-hidden="true" />
          {!list && <span>Preview unavailable</span>}
        </div>
      )}
      {!list && !!project.duration && project.duration > 0 && (
        <span className={styles.duration}>
          <ProjectDuration project={project} />
        </span>
      )}
    </div>
  );
}

function ProjectActions({ project }: { project: LibraryProject }) {
  const name = "Actions for " + project.title;
  if (project.type === "short") {
    return (
      <JobActionsMenu
        job={project.job}
        className={styles.actions}
        projectLabel={name}
      />
    );
  }
  return (
    <div className={styles.actions}>
      <AppDropdown
        trigger={
          <AppButton
            variant="ghost"
            size="icon"
            aria-label={name}
            className="size-8 text-muted-foreground"
          >
            <Ellipsis className="size-4" aria-hidden="true" />
          </AppButton>
        }
      >
        <DropdownMenuItem render={<Link href={project.href} />}>
          <ArrowUpRight className="size-4" aria-hidden="true" /> Open analysis
        </DropdownMenuItem>
      </AppDropdown>
    </div>
  );
}

export function LibraryProjectCard({ project }: { project: LibraryProject }) {
  return (
    <AppMediaCard className={"workspace-glass-card " + styles.card}>
      <ProjectThumbnail project={project} />
      <div className={styles.cardBody}>
        <div className={styles.cardHeading}>
          <h2 className={styles.projectTitle}>
            <Link
              href={project.href}
              className={styles.cardLink}
              title={project.title}
            >
              {project.title}
            </Link>
          </h2>
          <ProjectActions project={project} />
        </div>
        <ProjectSource project={project} />
        <div className={styles.cardFooter}>
          <ProjectStatus project={project} />
          <GeneratedClips project={project} />
          <span className={styles.activity}>
            <LastActivity project={project} prefix />
          </span>
        </div>
      </div>
    </AppMediaCard>
  );
}

const listColumns: AppTableColumn<LibraryProject>[] = [
  {
    id: "project",
    label: "Project",
    skeleton: (
      <div className={styles.projectCell}>
        <Skeleton className={styles.listThumbnail} />
        <div className="min-w-0 flex-1 space-y-1.5">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
    ),
    cell: (project) => (
      <div className={styles.projectCell}>
        <ProjectThumbnail project={project} list />
        <div className={styles.projectCellDetails}>
          <Link
            href={project.href}
            className={styles.projectTitle}
            title={project.title}
          >
            {project.title}
          </Link>
          <ProjectSource project={project} />
          <div className={styles.compactDetails}>
            <ProjectStatus project={project} />
            <span>
              <span className="sr-only">Duration </span>
              <ProjectDuration project={project} />
            </span>
            <GeneratedClips project={project} />
            <LastActivity project={project} prefix />
          </div>
        </div>
      </div>
    ),
  },
  {
    id: "duration",
    label: "Duration",
    className: styles.durationColumn,
    cell: (project) => <ProjectDuration project={project} />,
  },
  {
    id: "clips",
    label: "Generated clips",
    className: styles.clipsColumn,
    cell: (project) => <GeneratedClips project={project} />,
  },
  {
    id: "status",
    label: "Status",
    className: styles.statusColumn,
    cell: (project) => <ProjectStatus project={project} />,
  },
  {
    id: "activity",
    label: "Last activity",
    className: styles.activityColumn,
    cell: (project) => <LastActivity project={project} />,
  },
  {
    id: "actions",
    label: "Actions",
    align: "right",
    className: styles.actionsColumn,
    cell: (project) => <ProjectActions project={project} />,
  },
];

export function ProjectList({
  projects,
  loading,
}: {
  projects: LibraryProject[];
  loading?: boolean;
}) {
  return (
    <div className={"workspace-glass-panel " + styles.list}>
      <AppTable
        data={projects}
        columns={listColumns}
        appearance="surface"
        getRowKey={(project) => project.href}
        isLoading={loading}
        loadingLabel="Loading projects"
        label="Video projects"
      />
    </div>
  );
}
