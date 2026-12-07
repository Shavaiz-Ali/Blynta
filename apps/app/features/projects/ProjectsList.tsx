"use client";

import { PageHeading } from "@/components/layout/PageHeading";
import { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownUp,
  ArrowRight,
  ArrowUpRight,
  Clock3,
  Film,
  Layers,
  Plus,
  Search,
} from "lucide-react";
import {
  AppButton,
  AppInput,
  AppMediaCard,
  AppQueryState,
  AppSelect,
  AppTable,
  AppViewModeToggle,
  type AppTableColumn,
} from "@blynta/ui";
import { Skeleton } from "@blynta/ui/primitives/skeleton";
import type { Project } from "@blynta/api-client";
import { homeCreationHref } from "@/components/layout/routes";
import {
  formatTimestamp,
  getYouTubeThumbnail,
} from "@/features/dashboard/utils";
import { useViewMode } from "@/features/dashboard/use-view-mode";
import { formatDistanceToNowStrict } from "date-fns";
import libraryStyles from "@/features/jobs/components/ClipsLibrary.module.css";
import styles from "@/features/production/RecentWork.module.css";
import {
  durationLabels,
  durationOptions,
  projectHref,
  projectTitle,
} from "./presentation";
import { ProjectStatus } from "./ProjectStatus";
import {
  activeProgress,
  projectKeys,
  restartOrRetryPages,
  useProjects,
} from "./queries";

const statusOptions = [
  { value: "all", label: "All statuses" },
  { value: "completed", label: "Completed" },
  { value: "processing", label: "Processing" },
  { value: "failed", label: "Failed" },
];
const formatOptions = [
  { value: "all", label: "All projects" },
  ...durationOptions,
];
const sortOptions = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "title", label: "Title A–Z" },
];

function ProjectThumbnail({
  project,
  className,
  large = false,
}: {
  project: Project;
  className: string;
  large?: boolean;
}) {
  const [failed, setFailed] = useState<string>();
  const thumbnail =
    project.source.thumbnailUrl ??
    (project.source.platform === "youtube"
      ? getYouTubeThumbnail(project.source.url, "hq")
      : null);
  return (
    <div className={className}>
      {thumbnail && failed !== thumbnail ? (
        // eslint-disable-next-line @next/next/no-img-element -- Thumbnails can come from multiple source platforms.
        <img
          src={thumbnail}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 size-full object-cover"
          onError={() => setFailed(thumbnail)}
        />
      ) : (
        <Film className={large ? "size-8" : "size-4"} aria-hidden="true" />
      )}
      {large && project.source.durationSeconds != null && (
        <span className={libraryStyles.duration}>
          {formatTimestamp(project.source.durationSeconds)}
        </span>
      )}
    </div>
  );
}

function ProjectSource({ project }: { project: Project }) {
  const title = projectTitle(project);
  return (
    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
      <ProjectThumbnail
        project={project}
        className="relative grid aspect-video w-11 shrink-0 place-items-center overflow-hidden rounded-md bg-muted text-muted-foreground sm:w-22"
      />
      <div className="min-w-0">
        <Link
          href={projectHref(project.id)}
          title={title}
          className="block truncate text-sm font-medium hover:underline"
        >
          {title}
        </Link>
        <p className="text-xs text-muted-foreground">
          {durationLabels[project.durationRange]}
        </p>
      </div>
    </div>
  );
}

function ProjectCard({ project }: { project: Project }) {
  const title = projectTitle(project);
  const updated = new Date(project.updatedAt);
  return (
    <AppMediaCard
      className={`workspace-glass-card w-full ${styles.mediaCard}`}
      contentClassName={styles.cardContent}
    >
      <ProjectThumbnail project={project} className={styles.thumbnail} large />
      <div className={styles.cardDetails}>
        <h3>
          <Link
            href={projectHref(project.id)}
            title={title}
            className={styles.cardTitle}
          >
            {title}
          </Link>
        </h3>
        <p className="mt-1 truncate text-xs capitalize text-muted-foreground">
          {project.source.platform === "youtube"
            ? "YouTube"
            : project.source.platform}
          {project.source.uploader && ` · ${project.source.uploader}`}
        </p>
        <div className={styles.metadata}>
          <ProjectStatus status={project.progress.status} />
          {Number.isFinite(updated.getTime()) && (
            <time dateTime={project.updatedAt}>
              {formatDistanceToNowStrict(updated, { addSuffix: true })}
            </time>
          )}
        </div>
      </div>
      <ArrowUpRight
        aria-hidden="true"
        className="me-3 mt-3 size-4 text-muted-foreground"
      />
    </AppMediaCard>
  );
}

const columns: AppTableColumn<Project>[] = [
  {
    id: "source",
    label: "Source video",
    cell: (project) => <ProjectSource project={project} />,
  },
  {
    id: "status",
    label: "Status",
    className: "w-25 sm:w-40",
    cell: ({ progress }) => <ProjectStatus status={progress.status} />,
  },
  {
    id: "action",
    label: "Open",
    align: "right",
    className: "w-12 sm:w-32",
    cell: (project) => (
      <AppButton
        variant="ghost"
        size="sm"
        nativeButton={false}
        role="link"
        render={<Link href={projectHref(project.id)} />}
        aria-label={`Open project: ${projectTitle(project)}`}
        icon={<ArrowUpRight aria-hidden="true" />}
        iconPosition="right"
      >
        <span className="hidden sm:inline">Open project</span>
      </AppButton>
    ),
  },
];

function CreateLink({
  onCreate,
  appearance = "default",
}: {
  onCreate?: () => void;
  appearance?: "default" | "library";
}) {
  return (
    <AppButton
      nativeButton={!onCreate ? false : undefined}
      role={!onCreate ? "link" : undefined}
      render={!onCreate ? <Link href={homeCreationHref} /> : undefined}
      onClick={onCreate}
      icon={<Plus className="size-4" aria-hidden="true" />}
      className={appearance === "library" ? libraryStyles.create : undefined}
    >
      {appearance === "library" ? "Create project" : "Create Clips"}
    </AppButton>
  );
}

export function ProjectsList({
  recent = false,
  rendered = false,
  onCreate,
}: {
  recent?: boolean;
  rendered?: boolean;
  onCreate?: () => void;
}) {
  const cache = useQueryClient();
  const [savedView, setView] = useViewMode(
    recent
      ? "blynta-recent-projects-view"
      : rendered
        ? "blynta_clips_view_mode"
        : "blynta:projects-view",
  );
  const view = savedView ?? "grid";
  const [status, setStatus] = useState("all");
  const [format, setFormat] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const limit = recent ? 4 : 12;
  const feed = useProjects(limit);
  const loadedProjects = (
    feed.data?.pages.flatMap(({ items }) => items) ?? []
  ).filter(
    ({ progress }) =>
      !rendered ||
      progress.status === "completed" ||
      progress.stage === "rendering",
  );
  const searchTerm = search.trim().toLowerCase();
  const projects = loadedProjects.filter((project) => {
    const matchesStatus =
      status === "all" ||
      (status === "processing"
        ? activeProgress(project.progress)
        : project.progress.status === status);
    const matchesFormat = format === "all" || project.durationRange === format;
    return (
      matchesStatus &&
      matchesFormat &&
      (!searchTerm ||
        [
          projectTitle(project),
          project.source.uploader,
          project.source.platform,
          project.source.url,
        ].some((value) => value?.toLowerCase().includes(searchTerm)))
    );
  });
  if (!recent) {
    projects.sort((a, b) =>
      sort === "title"
        ? projectTitle(a).localeCompare(projectTitle(b))
        : sort === "oldest"
          ? Date.parse(a.updatedAt) - Date.parse(b.updatedAt)
          : Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
    );
  }
  const title = recent ? "Recent Projects" : rendered ? "My Clips" : "Projects";
  const error = feed.error && (
    <AppQueryState
      title={feed.data ? "Projects couldn’t refresh" : "Projects couldn’t load"}
      description={feed.error.message}
      onRetry={() =>
        restartOrRetryPages(cache, [...projectKeys.feeds, limit], feed)
      }
      retrying={feed.isFetching}
    />
  );
  const filtered = status !== "all" || format !== "all" || !!searchTerm;
  const empty = filtered ? (
    <AppQueryState
      appearance="centered"
      icon={<Search aria-hidden="true" />}
      title="No matching projects"
      description={
        !recent && feed.hasNextPage
          ? "Load more projects to search earlier results."
          : "Try a different search or filter."
      }
    />
  ) : (
    <AppQueryState
      appearance="centered"
      icon={<Film aria-hidden="true" />}
      title={
        rendered ? "No rendered clips in these projects" : "No projects yet"
      }
      description={
        rendered
          ? feed.hasNextPage
            ? "Load more projects to find earlier clips."
            : "Your rendered clips are available from their projects."
          : "Add a source video to create your first project."
      }
    >
      {(!rendered || !feed.hasNextPage) && <CreateLink onCreate={onCreate} />}
    </AppQueryState>
  );
  if (recent) {
    return (
      <section
        className={styles.recent}
        aria-labelledby="recent-projects-title"
      >
        <div className={styles.toolbar}>
          <h2 id="recent-projects-title" className={styles.heading}>
            {title}
          </h2>
          <div
            className={styles.filters}
            role="group"
            aria-label="Filter recent projects"
          >
            {statusOptions.map(({ value, label }) => (
              <AppButton
                key={value}
                variant="ghost"
                aria-pressed={status === value}
                onClick={() => setStatus(value)}
              >
                {value === "all" ? "All Projects" : label}
              </AppButton>
            ))}
          </div>
          <div className={styles.controls}>
            <Link href="/projects" className={styles.viewAll}>
              View all <span className="sr-only">projects</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <AppViewModeToggle
              iconOnly
              className={`workspace-glass-control ${styles.switcher}`}
              mode={view}
              onChange={setView}
            />
          </div>
        </div>
        {error}
        {feed.isPending ? (
          <div
            className={styles.grid}
            role="status"
            aria-label="Loading recent projects"
          >
            {[1, 2, 3, 4].map((slot) => (
              <Skeleton key={slot} className="aspect-[4/3] rounded-xl" />
            ))}
          </div>
        ) : projects.length ? (
          <ul
            className={view === "grid" ? styles.grid : styles.list}
            aria-label="Recent project results"
          >
            {projects.map((project) => (
              <li key={project.id}>
                <ProjectCard project={project} />
              </li>
            ))}
          </ul>
        ) : !error ? (
          empty
        ) : null}
      </section>
    );
  }
  const table = (
    <AppTable
      data={projects}
      getRowKey={({ id }) => id}
      columns={columns}
      appearance="surface"
      density="compact"
      label={title}
      loadingLabel="Loading projects"
      isLoading={feed.isPending}
      isFetching={feed.isFetching}
      errorState={error}
      emptyState={empty}
    />
  );
  return (
    <div className={libraryStyles.library} data-workspace-library="">
      <PageHeading
        className={libraryStyles.heading}
        titleClassName=""
        title={title}
        description={
          rendered
            ? "Manage and revisit your generated clips."
            : "Manage and revisit your video projects."
        }
        actions={<CreateLink appearance="library" />}
      />

      <div className={`workspace-glass-panel ${libraryStyles.toolbar}`}>
        <AppInput
          type="search"
          aria-label="Search projects"
          placeholder="Search by title, creator, or source…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          prefixIcon={<Search aria-hidden="true" />}
          wrapperClassName={libraryStyles.search}
          className={`workspace-glass-control ${libraryStyles.control}`}
        />
        <AppSelect
          aria-label="Project duration"
          value={format}
          onValueChange={setFormat}
          options={formatOptions}
          prefixIcon={<Layers aria-hidden="true" />}
          triggerClassName={`workspace-glass-control ${libraryStyles.control}`}
        />
        <AppSelect
          aria-label="Project status"
          value={status}
          onValueChange={setStatus}
          options={statusOptions}
          prefixIcon={<Clock3 aria-hidden="true" />}
          triggerClassName={`workspace-glass-control ${libraryStyles.control}`}
        />
        <AppSelect
          aria-label="Sort projects"
          value={sort}
          onValueChange={setSort}
          options={sortOptions}
          prefixIcon={<ArrowDownUp aria-hidden="true" />}
          triggerClassName={`workspace-glass-control ${libraryStyles.control}`}
        />
        <AppViewModeToggle
          iconOnly
          className={`workspace-glass-control ${libraryStyles.switcher}`}
          mode={view}
          onChange={setView}
        />
      </div>
      {view === "list" ? (
        table
      ) : (
        <>
          {error}
          {feed.isPending ? (
            <div
              className={libraryStyles.grid}
              role="status"
              aria-label="Loading projects"
            >
              {[1, 2, 3].map((slot) => (
                <Skeleton key={slot} className="aspect-[4/3] rounded-xl" />
              ))}
            </div>
          ) : projects.length ? (
            <ul className={libraryStyles.grid} aria-label="Video projects">
              {projects.map((project) => (
                <li key={project.id}>
                  <ProjectCard project={project} />
                </li>
              ))}
            </ul>
          ) : !error ? (
            empty
          ) : null}
        </>
      )}
      {feed.hasNextPage && (
        <div className="mt-4 flex justify-center">
          <AppButton
            variant="outline"
            disabled={feed.isFetching}
            isLoading={feed.isFetchingNextPage}
            onClick={() => void feed.fetchNextPage({ cancelRefetch: false })}
          >
            Load more projects
          </AppButton>
        </div>
      )}
    </div>
  );
}
