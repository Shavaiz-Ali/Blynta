"use client";

import { PageHeading } from "@/components/layout/PageHeading";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownUp,
  Clock3,
  Film,
  Layers,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import {
  AppButton,
  AppInput,
  AppQueryState,
  AppSelect,
  AppViewModeToggle,
} from "@blynta/ui";
import { useViewMode } from "@/features/dashboard/use-view-mode";
import { useLongClipHistory } from "@/features/production/long-clips-api";
import { homeCreationHref } from "@/components/layout/routes";
import { useInfiniteJobs } from "../queries";
import {
  filterLibraryProjects,
  libraryProjects,
  shortJobStatuses,
  type ProjectSort,
  type ProjectStatusFilter,
  type ProjectType,
} from "../project-library";
import { ProjectList, LibraryProjectCard } from "./LibraryProjectCard";
import { ClipsLibrarySkeleton } from "./ClipsLibrarySkeleton";
import styles from "./ClipsLibrary.module.css";

const pageSize = 12;

const projectTypes = [
  { value: "all", label: "All Projects" },
  { value: "short", label: "Short Clips" },
  { value: "long", label: "Long Clips" },
];

const projectStatuses = [
  { value: "all", label: "All Statuses" },
  { value: "completed", label: "Completed" },
  { value: "processing", label: "Processing" },
  { value: "queued", label: "Queued" },
  { value: "failed", label: "Failed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "no_suggestions", label: "No suggestions" },
];

const sorts = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "clips_desc", label: "Most Clips" },
  { value: "duration_desc", label: "Duration" },
];

const glassControl = "workspace-glass-control " + styles.control;

function CreateProjectLink() {
  return (
    <AppButton
      nativeButton={false}
      render={<Link href={homeCreationHref} />}
      icon={<Plus aria-hidden="true" />}
      className={styles.create}
    >
      Create project
    </AppButton>
  );
}

export function ClipsLibrary() {
  const [projectType, setProjectType] = useState<ProjectType>("all");
  const [status, setStatus] = useState<ProjectStatusFilter>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<ProjectSort>("newest");
  const [viewMode, setViewMode] = useViewMode("blynta_clips_view_mode");

  const showShort = projectType !== "long" && status !== "no_suggestions";
  const showLong = projectType !== "short";
  const short = useInfiniteJobs(
    { limit: pageSize, status: shortJobStatuses[status] },
    showShort,
  );
  const long = useLongClipHistory(pageSize, showLong);
  const feeds = [...(showShort ? [short] : []), ...(showLong ? [long] : [])];
  const projects = useMemo(
    () =>
      libraryProjects(
        showShort ? (short.data?.pages.flatMap(({ jobs }) => jobs) ?? []) : [],
        showLong ? (long.data?.pages.flatMap(({ items }) => items) ?? []) : [],
      ),
    [short.data, long.data, showShort, showLong],
  );
  const results = useMemo(
    () => filterLibraryProjects(projects, status, search, sort),
    [projects, status, search, sort],
  );

  const isLoading =
    viewMode === null ||
    (!projects.length && feeds.some((feed) => feed.isPending));
  const failed = feeds.filter((feed) => feed.isError);
  const unavailable =
    failed.length === feeds.length && failed.every((feed) => !feed.data);
  const canLoadMore = feeds.some((feed) => feed.hasNextPage);
  const loadingMore = feeds.some((feed) => feed.isFetchingNextPage);
  const isFetching = feeds.some((feed) => feed.isFetching);
  const filtered =
    projectType !== "all" || status !== "all" || search.trim() !== "";
  const noProjects = !projects.length && !filtered && !failed.length;
  const statusOptions =
    projectType === "short"
      ? projectStatuses.filter(({ value }) => value !== "no_suggestions")
      : projectStatuses;

  function retry() {
    for (const feed of failed) {
      if (feed.isFetchNextPageError) void feed.fetchNextPage();
      else void feed.refetch();
    }
  }

  function loadMore() {
    for (const feed of feeds) {
      if (feed.hasNextPage && !feed.isFetching) void feed.fetchNextPage();
    }
  }

  return (
    <section
      className={styles.library}
      data-workspace-library=""
      aria-labelledby="my-clips-title"
    >
      <PageHeading
        id="my-clips-title"
        className={styles.heading}
        titleClassName=""
        title="My Clips"
        description="Manage and revisit your video projects."
        actions={<CreateProjectLink />}
      />

      <div
        className={"workspace-glass-panel " + styles.toolbar}
        role="group"
        aria-label="Project filters"
      >
        <AppInput
          type="search"
          aria-label="Search projects"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by title, creator, or source..."
          prefixIcon={<Search aria-hidden="true" />}
          wrapperClassName={styles.search}
          className={glassControl}
        />
        <AppSelect
          aria-label="Project type"
          options={projectTypes}
          value={projectType}
          onValueChange={(value) => {
            setProjectType(value as ProjectType);
            if (value === "short" && status === "no_suggestions")
              setStatus("all");
          }}
          prefixIcon={<Layers aria-hidden="true" />}
          triggerClassName={glassControl}
        />
        <AppSelect
          aria-label="Project status"
          options={statusOptions}
          value={status}
          onValueChange={(value) => setStatus(value as ProjectStatusFilter)}
          prefixIcon={<Clock3 aria-hidden="true" />}
          triggerClassName={glassControl}
        />
        <AppSelect
          aria-label="Sort projects"
          options={sorts}
          value={sort}
          onValueChange={(value) => setSort(value as ProjectSort)}
          prefixIcon={<ArrowDownUp aria-hidden="true" />}
          triggerClassName={glassControl}
        />
        <AppViewModeToggle
          iconOnly
          className={"workspace-glass-control " + styles.switcher}
          mode={viewMode ?? "grid"}
          onChange={setViewMode}
        />
      </div>

      {isLoading ? (
        <ClipsLibrarySkeleton viewMode={viewMode} />
      ) : unavailable ? (
        <AppQueryState
          appearance="centered"
          className="workspace-glass-panel"
          title="Couldn’t load your projects"
          description="Try again to reconnect to your project library."
          onRetry={retry}
          retrying={isFetching}
        />
      ) : (
        <>
          {failed.length > 0 && (
            <div className={styles.loadNotice} role="status">
              <span>Some projects couldn’t load.</span>
              <AppButton
                variant="ghost"
                size="sm"
                icon={<RefreshCw aria-hidden="true" />}
                isLoading={isFetching}
                onClick={retry}
              >
                Retry
              </AppButton>
            </div>
          )}
          {results.length ? (
            viewMode === "list" ? (
              <ProjectList projects={results} />
            ) : (
              <ul className={styles.grid} aria-label="Video projects">
                {results.map((project) => (
                  <li key={project.href}>
                    <LibraryProjectCard project={project} />
                  </li>
                ))}
              </ul>
            )
          ) : (
            <AppQueryState
              appearance="centered"
              className="workspace-glass-panel"
              icon={<Film aria-hidden="true" />}
              title={noProjects ? "No projects yet" : "No matching projects"}
              description={
                noProjects
                  ? "Add a source video to create your first project."
                  : canLoadMore
                    ? "No matches in the loaded projects. Change the filters or load more to keep looking."
                    : "Try another search or change the project filters."
              }
            >
              {noProjects ? (
                <CreateProjectLink />
              ) : (
                <AppButton
                  variant="outline"
                  onClick={() => {
                    setSearch("");
                    setStatus("all");
                    setProjectType("all");
                  }}
                >
                  Clear filters
                </AppButton>
              )}
            </AppQueryState>
          )}
        </>
      )}

      {!isLoading && canLoadMore && (
        <div className={styles.pagination}>
          <AppButton
            variant="outline"
            disabled={isFetching && !loadingMore}
            isLoading={loadingMore}
            onClick={loadMore}
          >
            Load more projects
          </AppButton>
        </div>
      )}
    </section>
  );
}
