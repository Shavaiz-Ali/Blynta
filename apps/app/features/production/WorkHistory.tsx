"use client";

import { useState } from "react";
import { focusCreation, homeCreationHref } from "@/components/layout/routes";
import Link from "next/link";
import {
  AppButton,
  AppDropdown,
  AppMediaCard,
  AppQueryState,
  AppTable,
  AppViewModeToggle,
  type AppTableColumn,
  type AppTablePaginationProps,
} from "@blynta/ui";
import { DropdownMenuItem } from "@blynta/ui/primitives/dropdown-menu";
import { Skeleton } from "@blynta/ui/primitives/skeleton";
import {
  ArrowDownUp,
  ArrowRight,
  ArrowUpRight,
  Check,
  Ellipsis,
  Film,
  FolderOpen,
  RefreshCw,
} from "lucide-react";
import { formatDistanceToNowStrict } from "date-fns";
import type { LongClipJob } from "@blynta/types";
import { useJobs, type Job } from "@/features/jobs";
import { useViewMode } from "@/features/dashboard/use-view-mode";
import {
  formatDate,
  formatTimestamp,
  getJobDisplayTitle,
  getJobThumbnail,
  getYouTubeThumbnail,
} from "@/features/dashboard/utils";
import { useLongClipHistory } from "./long-clips-api";
import { WorkStatus } from "./WorkStatus";
import styles from "./RecentWork.module.css";

type Entry = {
  id: string;
  tool: "Short Clips" | "Long Clips";
  href: string;
  title: string;
  thumbnail?: string | null;
  duration?: number;
  clipCount?: number;
  updatedAt: string;
  status: string;
  stage?: LongClipJob["stage"];
};

function shortEntry(job: Job): Entry {
  const id = job._id || job.id;
  return {
    id,
    tool: "Short Clips",
    href: `/short-clips/${id}`,
    title: getJobDisplayTitle(job, 100) || "Untitled video",
    thumbnail: getJobThumbnail(job),
    duration: job.videoDuration || job.mediaMetadata?.durationSeconds,
    clipCount:
      job.status === "completed" && Array.isArray(job.clips)
        ? job.clips.filter((clip) => clip.status === "completed").length
        : undefined,
    updatedAt: job.updatedAt || job.createdAt,
    status: job.status,
  };
}

function longEntry(job: LongClipJob): Entry {
  return {
    id: job.id,
    tool: "Long Clips",
    href: `/long-clips/${job.id}`,
    title: job.source?.title || job.sourceUrl || "Untitled video",
    thumbnail:
      job.platform === "youtube"
        ? getYouTubeThumbnail(job.sourceUrl, "hq")
        : undefined,
    duration: job.source?.durationSeconds,
    updatedAt: job.updatedAt || job.createdAt,
    status: job.status,
    stage: job.stage,
  };
}

function openLabel(entry: Entry) {
  if (entry.status !== "completed") return "Open job";
  return entry.tool === "Short Clips" ? "View clips" : "Review";
}

const columns: AppTableColumn<Entry>[] = [
  {
    id: "title",
    label: "Source video",
    skeleton: (
      <div className="flex items-center gap-3">
        <Skeleton className="aspect-video w-12 shrink-0 sm:w-22" />
        <div className="grid w-full gap-1.5">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-12" />
        </div>
      </div>
    ),
    cell: (entry) => <HistoryVideo entry={entry} />,
  },
  {
    id: "status",
    label: "Status",
    className: "w-24 sm:w-36",
    skeleton: <Skeleton className="h-5 w-16 max-w-full" />,
    cell: (entry) => <WorkStatus status={entry.status} stage={entry.stage} />,
  },
  {
    id: "updated",
    label: "Last activity",
    className: "hidden w-40 @min-[43rem]/job-history:table-cell",
    cell: (entry) => <ActivityTime entry={entry} />,
  },
  {
    id: "action",
    label: "Actions",
    align: "right",
    className: "w-[70px] sm:w-30",
    skeleton: <Skeleton className="ml-auto h-4 w-8 sm:w-16" />,
    cell: (entry) => {
      const action = openLabel(entry);
      return (
        <Link
          href={entry.href}
          aria-label={action + " · " + entry.title}
          className="inline-flex min-h-9 min-w-7 items-center justify-end gap-1 rounded-sm text-xs font-medium hover:text-primary hover:underline"
        >
          <span className="hidden sm:inline">{action}</span>
          <ArrowUpRight className="size-4 sm:hidden" aria-hidden="true" />
        </Link>
      );
    },
  },
];

function ActivityTime({ entry }: { entry: Entry }) {
  return activityTime(entry) > 0 ? (
    <time dateTime={entry.updatedAt} className="text-xs text-muted-foreground">
      {formatDate(entry.updatedAt)}
    </time>
  ) : null;
}

function HistoryVideo({ entry }: { entry: Entry }) {
  const [failed, setFailed] = useState<string | null>();
  return (
    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
      <div className="relative grid aspect-video w-12 shrink-0 place-items-center overflow-hidden rounded-md bg-muted text-muted-foreground sm:w-22">
        {entry.thumbnail && failed !== entry.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element -- Source media can use other image origins.
          <img
            src={entry.thumbnail}
            alt=""
            loading="lazy"
            className="absolute inset-0 size-full object-cover"
            onError={() => setFailed(entry.thumbnail)}
          />
        ) : (
          <Film className="size-4" aria-hidden="true" />
        )}
      </div>
      <div className="min-w-0">
        <Link
          href={entry.href}
          title={entry.title}
          className="block truncate rounded-sm text-sm font-medium hover:text-primary"
        >
          {entry.title}
        </Link>
        {entry.duration && entry.duration > 0 ? (
          <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
            {formatTimestamp(entry.duration)}
          </p>
        ) : null}
        <div className="@min-[43rem]/job-history:hidden">
          <ActivityTime entry={entry} />
        </div>
      </div>
    </div>
  );
}

function WorkList({
  entries,
  loading,
  fetching,
  error,
  onRetry,
  empty,
  pagination,
}: {
  entries: Entry[];
  loading: boolean;
  fetching: boolean;
  error: boolean;
  onRetry: () => void;
  empty: string;
  pagination?: AppTablePaginationProps;
}) {
  return (
    <AppTable
      data={entries}
      columns={columns}
      getRowKey={(row) => row.href}
      label="Clip jobs"
      appearance="surface"
      isLoading={loading}
      isFetching={fetching}
      loadingLabel="Loading jobs"
      errorState={
        error &&
        (entries.length ? (
          <div className="mb-2 flex items-center justify-end gap-2 text-xs text-muted-foreground">
            <span>Couldn’t refresh jobs</span>
            <AppButton
              variant="ghost"
              size="sm"
              onClick={onRetry}
              isLoading={fetching}
            >
              Retry
            </AppButton>
          </div>
        ) : (
          <AppQueryState
            appearance="centered"
            title="Couldn’t load jobs"
            description="Something went wrong while loading your job history."
            onRetry={onRetry}
            retrying={fetching}
          />
        ))
      }
      emptyState={
        <AppQueryState
          appearance="centered"
          className="border-0"
          icon={<FolderOpen className="size-5" />}
          title={empty}
          description="Jobs appear here after you start processing a video."
        />
      }
      pagination={pagination}
    />
  );
}

const mediaCard =
  "rounded-[1rem] border-border shadow-none hover:border-input hover:bg-card hover:shadow-none";
const sorts = [
  {
    id: "recent",
    label: "Most recent",
    compare: (a: Entry, b: Entry) => activityTime(b) - activityTime(a),
  },
  {
    id: "oldest",
    label: "Oldest activity",
    compare: (a: Entry, b: Entry) => activityTime(a) - activityTime(b),
  },
  {
    id: "title",
    label: "Title A–Z",
    compare: (a: Entry, b: Entry) => a.title.localeCompare(b.title),
  },
  {
    id: "title-desc",
    label: "Title Z–A",
    compare: (a: Entry, b: Entry) => b.title.localeCompare(a.title),
  },
] as const;

function activityTime(entry: Entry) {
  return Date.parse(entry.updatedAt) || 0;
}

function ProjectCard({ entry }: { entry: Entry }) {
  const [failedThumbnail, setFailedThumbnail] = useState<string>();
  const short = entry.tool === "Short Clips";
  const action = openLabel(entry);
  const updated = activityTime(entry);
  const showThumbnail = entry.thumbnail && failedThumbnail !== entry.thumbnail;
  return (
    <AppMediaCard className={mediaCard} contentClassName={styles.cardContent}>
      <div className={styles.thumbnail}>
        {showThumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element -- Jobs can supply thumbnails from arbitrary media origins.
          <img
            src={entry.thumbnail ?? undefined}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setFailedThumbnail(entry.thumbnail ?? undefined)}
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <Film className="size-8" aria-hidden="true" />
        )}
        {typeof entry.duration === "number" &&
          Number.isFinite(entry.duration) &&
          entry.duration > 0 && (
            <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/80 px-1.5 py-0.5 text-xs font-semibold text-white tabular-nums">
              {formatTimestamp(entry.duration)}
            </span>
          )}
      </div>
      <div className={styles.cardDetails}>
        <h3 className="min-w-0 leading-tight">
          <Link
            href={entry.href}
            title={entry.title}
            className={styles.cardTitle}
          >
            {entry.title}
          </Link>
        </h3>
        <div className={styles.metadata}>
          <WorkStatus
            status={entry.status}
            stage={entry.stage}
            appearance="inline"
          />
          {typeof entry.clipCount === "number" && (
            <span>
              {entry.clipCount} {entry.clipCount === 1 ? "clip" : "clips"}
            </span>
          )}
          {updated > 0 && (
            <time
              dateTime={entry.updatedAt}
              title={formatDate(entry.updatedAt)}
            >
              {formatDistanceToNowStrict(updated, { addSuffix: true })}
            </time>
          )}
        </div>
      </div>
      <div className={styles.cardActions}>
        <AppDropdown
          trigger={
            <AppButton
              size="icon"
              variant="ghost"
              aria-label={`Project actions for ${entry.title}`}
              className="-mr-1 mb-0.5 text-muted-foreground"
            >
              <Ellipsis className="size-5" aria-hidden="true" />
            </AppButton>
          }
        >
          <DropdownMenuItem render={<Link href={entry.href} />}>
            {action}
          </DropdownMenuItem>
          {short && entry.status === "completed" && (
            <DropdownMenuItem render={<Link href={`/my-clips/${entry.id}`} />}>
              View in My Clips
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            render={
              <Link href={short ? "/job-history" : "/job-history?tool=long"} />
            }
          >
            {entry.tool} history
          </DropdownMenuItem>
        </AppDropdown>
      </div>
    </AppMediaCard>
  );
}

const activeStatuses = new Set([
  "queued",
  "pending",
  "processing",
  "transcribing",
  "detecting_highlights",
  "cutting_clips",
  "cancelling",
]);
const filters = [
  { id: "all", label: "All Projects", match: () => true },
  {
    id: "completed",
    label: "Completed",
    match: (entry: Entry) => entry.status === "completed",
  },
  {
    id: "processing",
    label: "Processing",
    match: (entry: Entry) => activeStatuses.has(entry.status),
  },
  {
    id: "failed",
    label: "Failed",
    match: (entry: Entry) => entry.status === "failed",
  },
] as const;

export function RecentWork() {
  const [sort, setSort] = useState<(typeof sorts)[number]>(sorts[0]);
  const [filter, setFilter] = useState<(typeof filters)[number]>(filters[0]);
  const [mode, setMode] = useViewMode("blynta-recent-projects-view");
  const short = useJobs({ page: 1, limit: 5 });
  const long = useLongClipHistory(5);
  const pending = short.isPending || long.isPending;
  const failed = short.isError || long.isError;
  const refreshing = short.isFetching || long.isFetching;
  const retrying =
    (short.isError && short.isFetching) || (long.isError && long.isFetching);
  function retryRecent() {
    if (short.isError) void short.refetch();
    if (long.isError) void long.refetch();
  }
  const entries = [
    ...(short.data?.jobs ?? []).map(shortEntry),
    ...(long.data?.pages[0]?.items ?? []).map(longEntry),
  ].filter((entry) => entry.id);
  const visible = entries
    .filter(filter.match)
    .sort(sorts[0].compare)
    .slice(0, 4)
    .sort(sort.compare);
  const unavailable =
    !short.data && !long.data && short.isError && long.isError;
  const layout = mode === "list" ? styles.list : styles.grid;

  return (
    <section className={styles.recent} aria-labelledby="recent-work-title">
      <div className={styles.toolbar}>
        <h2 id="recent-work-title" className={styles.heading}>
          Recent Projects
        </h2>
        <div
          className={styles.filters}
          role="group"
          aria-label="Project status"
        >
          {filters.map((option) => (
            <AppButton
              key={option.id}
              variant="ghost"
              aria-pressed={filter.id === option.id}
              onClick={() => setFilter(option)}
            >
              {option.label}
            </AppButton>
          ))}
        </div>
        <div className={styles.controls}>
          <Link href="/job-history" className={styles.viewAll}>
            View all <span className="sr-only">projects</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <AppDropdown
            trigger={
              <AppButton
                size="icon"
                variant="ghost"
                aria-label={`Sort recent projects: ${sort.label}`}
                title="Sort recent projects"
                className="size-11 text-muted-foreground"
              >
                <ArrowDownUp className="size-4" aria-hidden="true" />
              </AppButton>
            }
            items={sorts.map((option) => ({
              key: option.id,
              label: option.label,
              icon:
                sort.id === option.id ? (
                  <Check className="size-4" aria-hidden="true" />
                ) : (
                  <span className="size-4" aria-hidden="true" />
                ),
              onClick: () => setSort(option),
            }))}
          />
          <AppViewModeToggle
            iconOnly
            className={styles.switcher}
            mode={mode ?? "grid"}
            onChange={setMode}
          />
        </div>
      </div>
      {failed && !unavailable && (
        <div className={styles.partialError}>
          <p role="status">Some projects couldn’t load.</p>
          <AppButton
            size="sm"
            variant="ghost"
            isLoading={retrying}
            onClick={retryRecent}
            aria-label="Retry loading recent projects"
            icon={<RefreshCw className="size-3" aria-hidden="true" />}
          >
            Retry
          </AppButton>
        </div>
      )}
      <div aria-busy={refreshing || undefined}>
        {visible.length > 0 ? (
          <ul className={layout} aria-label="Recent project results">
            {visible.map((entry) => (
              <li key={entry.href} className="min-w-0">
                <ProjectCard entry={entry} />
              </li>
            ))}
          </ul>
        ) : pending ? (
          <div
            aria-label="Loading recent projects"
            role="status"
            className={layout}
          >
            {Array.from({ length: 4 }, (_, index) => (
              <AppMediaCard
                key={index}
                className={mediaCard}
                contentClassName={styles.cardContent}
                aria-hidden="true"
              >
                <Skeleton className={styles.thumbnail} />
                <div className={styles.cardDetails}>
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="mt-2 h-4 w-2/3" />
                </div>
              </AppMediaCard>
            ))}
          </div>
        ) : unavailable ? (
          <AppQueryState
            appearance="centered"
            title="Unable to load recent projects"
            description="Try again to reconnect to your project history."
            onRetry={retryRecent}
            retrying={retrying}
          />
        ) : entries.length || filter.id !== "all" ? (
          <AppQueryState
            appearance="centered"
            icon={<FolderOpen className="size-5" />}
            title="No matching projects"
            description="Choose another status or browse your full project history."
          >
            <AppButton variant="outline" onClick={() => setFilter(filters[0])}>
              Show all recent projects
            </AppButton>
          </AppQueryState>
        ) : (
          <AppQueryState
            appearance="centered"
            icon={<FolderOpen className="size-5" />}
            title={failed ? "No projects to show" : "No projects yet"}
            description="Add a source video to create clips."
          >
            <AppButton
              nativeButton={false}
              render={<Link href={homeCreationHref} />}
              onClick={(event) => {
                event.preventDefault();
                focusCreation();
              }}
            >
              Add a source video
            </AppButton>
          </AppQueryState>
        )}
      </div>
    </section>
  );
}

export function HistoryList({ tool }: { tool: "short" | "long" }) {
  return tool === "long" ? <LongHistory /> : <ShortHistory />;
}

function ShortHistory() {
  const [page, setPage] = useState(1);
  const query = useJobs({ page, limit: 20 });
  return (
    <WorkList
      entries={(query.data?.jobs ?? []).map(shortEntry)}
      loading={query.isPending}
      fetching={query.isFetching}
      error={query.isError}
      onRetry={() => void query.refetch()}
      pagination={
        page > 1 || (query.data?.totalPages ?? 0) > 1
          ? {
              page,
              totalPages: query.data?.totalPages ?? page,
              total: query.data?.total,
              pageSize: 20,
              visibleCount: query.data?.jobs.length,
              onPageChange: setPage,
              itemLabel: "jobs",
            }
          : undefined
      }
      empty="No Short Clips jobs yet"
    />
  );
}

function LongHistory() {
  const query = useLongClipHistory();
  return (
    <>
      <WorkList
        entries={
          query.data?.pages.flatMap((page) => page.items.map(longEntry)) ?? []
        }
        loading={query.isPending}
        fetching={query.isFetching}
        error={query.isError}
        onRetry={() => void query.refetch()}
        empty="No Long Clips analyses yet"
      />
      {query.hasNextPage && (
        <div className="mt-4 flex justify-end">
          <AppButton
            size="sm"
            variant="outline"
            disabled={query.isFetching}
            isLoading={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            Load older jobs
          </AppButton>
        </div>
      )}
    </>
  );
}
