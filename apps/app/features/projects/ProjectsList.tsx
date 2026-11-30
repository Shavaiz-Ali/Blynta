"use client";

import { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight, Film, Plus } from "lucide-react";
import {
  AppButton,
  AppMediaCard,
  AppQueryState,
  AppTable,
  type AppTableColumn,
} from "@blynta/ui";
import { Skeleton } from "@blynta/ui/primitives/skeleton";
import type { Project } from "@blynta/api-client";
import { homeCreationHref } from "@/components/layout/routes";
import { PageContent } from "@/components/layout/PageContent";
import { PageHeading } from "@/components/layout/PageHeading";
import { getYouTubeThumbnail } from "@/features/dashboard/utils";
import styles from "@/features/production/RecentWork.module.css";
import { durationLabels, projectHref, projectTitle } from "./presentation";
import { ProjectStatus } from "./ProjectStatus";
import { projectKeys, restartOrRetryPages, useProjects } from "./queries";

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
  return (
    <AppMediaCard
      className={`workspace-glass-card ${styles.mediaCard}`}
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
        <div className={styles.metadata}>
          <ProjectStatus status={project.progress.status} />
          <span>{durationLabels[project.durationRange]}</span>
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

function CreateLink({ onCreate }: { onCreate?: () => void }) {
  return (
    <AppButton
      nativeButton={!onCreate ? false : undefined}
      role={!onCreate ? "link" : undefined}
      render={!onCreate ? <Link href={homeCreationHref} /> : undefined}
      onClick={onCreate}
      icon={<Plus className="size-4" aria-hidden="true" />}
    >
      Create Clips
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
  const limit = recent ? 4 : 12;
  const feed = useProjects(limit);
  const projects = (
    feed.data?.pages.flatMap(({ items }) => items) ?? []
  ).filter(
    ({ progress }) =>
      !rendered ||
      progress.status === "completed" ||
      progress.stage === "rendering",
  );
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
  const empty = (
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
          <div className={styles.controls}>
            <Link href="/projects" className={styles.viewAll}>
              View all <span className="sr-only">projects</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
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
          <ul className={styles.grid}>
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
    <PageContent>
      <PageHeading title={title} actions={<CreateLink />} />
      {table}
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
    </PageContent>
  );
}
