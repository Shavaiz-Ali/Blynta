"use client";

import { useState } from "react";
import { newProjectHref } from "@/components/layout/routes";
import Link from "next/link";
import {
  AppButton,
  AppDropdown,
  AppMediaCard,
  AppQueryState,
  AppTable,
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
  EllipsisVertical,
  Film,
  FolderOpen,
  RefreshCw,
} from "lucide-react";
import { formatDistanceToNowStrict } from "date-fns";
import type { LongClipJob } from "@blynta/types";
import { useJobs, type Job } from "@/features/jobs";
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
  "rounded-[10px] border-border shadow-none hover:bg-card hover:shadow-none";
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
    <AppMediaCard className={mediaCard}>
      <Link
        href={entry.href}
        aria-label={`${action} · ${entry.title}`}
        className="group/project block rounded-t-[10px] focus-visible:outline-offset-[-3px]!"
      >
        <div className="relative grid aspect-video place-items-center overflow-hidden bg-muted text-muted-foreground">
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
        <h3
          title={entry.title}
          className="truncate px-3 pt-3 text-sm font-bold tracking-tight group-hover/project:text-primary"
        >
          {entry.title}
        </h3>
      </Link>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-1 px-3 pb-3 pt-1.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5">
          <span
            className={
              short
                ? "rounded-full bg-(--home-captions-surface) px-2 py-0.5 text-xs font-semibold text-(--home-captions-ink)"
                : "rounded-full bg-(--home-transcript-surface) px-2 py-0.5 text-xs font-semibold text-(--home-transcript-ink)"
            }
          >
            {entry.tool}
          </span>
          {updated > 0 && (
            <time
              dateTime={entry.updatedAt}
              title={formatDate(entry.updatedAt)}
              className="text-xs text-muted-foreground"
            >
              {formatDistanceToNowStrict(updated, { addSuffix: true })}
            </time>
          )}
          <div className="flex w-full items-center">
            <WorkStatus status={entry.status} stage={entry.stage} />
          </div>
        </div>
        <AppDropdown
          trigger={
            <AppButton
              size="icon"
              variant="ghost"
              aria-label={`Project actions for ${entry.title}`}
              className="-mr-1 mb-0.5 text-muted-foreground"
            >
              <EllipsisVertical className="size-4" />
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

export function RecentWork() {
  const [sort, setSort] = useState<(typeof sorts)[number]>(sorts[0]);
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
  ]
    .filter((entry) => entry.id)
    .sort(sorts[0].compare)
    .slice(0, 5)
    .sort(sort.compare);
  return (
    <section
      className="mt-7 space-y-4 @min-[58rem]/home:mt-8 @min-[58rem]/home:space-y-5"
      aria-labelledby="recent-work-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="recent-work-title"
          className="text-xl font-bold tracking-tight sm:text-2xl"
        >
          Recent Projects
        </h2>
        <div className="ml-auto flex items-center gap-2">
          {entries.length > 0 && failed && (
            <AppButton
              size="icon"
              variant="ghost"
              isLoading={retrying}
              onClick={retryRecent}
              title="Some projects couldn’t be loaded. Retry"
              aria-label="Retry loading recent projects"
              className="text-muted-foreground"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
            </AppButton>
          )}
          {entries.length > 1 && (
            <AppDropdown
              trigger={
                <AppButton
                  size="icon"
                  variant="ghost"
                  aria-label={`Sort recent projects: ${sort.label}`}
                  title="Sort recent projects"
                  className="text-muted-foreground"
                >
                  <ArrowDownUp className="size-4" />
                </AppButton>
              }
              items={sorts.map((option) => ({
                key: option.id,
                label: option.label,
                icon:
                  sort.id === option.id ? (
                    <Check className="size-4" />
                  ) : (
                    <span className="size-4" />
                  ),
                onClick: () => setSort(option),
              }))}
            />
          )}
          <Link
            href="/job-history"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground hover:text-primary"
          >
            View All Projects{" "}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
      <div aria-busy={entries.length > 0 && refreshing ? true : undefined}>
        {entries.length > 0 && (
          <ul className={styles.grid}>
            {entries.map((entry) => (
              <li key={entry.href} className="min-w-0">
                <ProjectCard entry={entry} />
              </li>
            ))}
          </ul>
        )}
        {pending && entries.length === 0 && (
          <div
            aria-label="Loading recent projects"
            role="status"
            className={styles.grid}
          >
            {Array.from({ length: 4 }, (_, index) => (
              <AppMediaCard
                key={index}
                className={mediaCard}
                aria-hidden="true"
              >
                <Skeleton className="aspect-video w-full rounded-none" />
                <div className="px-3 pt-3">
                  <Skeleton className="h-5 w-3/4" />
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-1 px-3 pb-3 pt-1.5">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-5 w-16 rounded-full" />
                      <Skeleton className="h-3 w-12" />
                    </div>
                    <Skeleton className="h-5 w-20" />
                  </div>
                  <Skeleton className="mb-2 mr-2 h-4 w-1" />
                </div>
              </AppMediaCard>
            ))}
          </div>
        )}
        {!pending &&
          entries.length === 0 &&
          (failed ? (
            <AppQueryState
              appearance="centered"
              title="Couldn’t load recent projects"
              description={
                short.isError && long.isError
                  ? "Something went wrong while loading your projects. Please try again."
                  : "Some projects couldn’t be loaded. Try again to finish loading your recent work."
              }
              onRetry={retryRecent}
              retrying={retrying}
            />
          ) : (
            <AppQueryState
              appearance="centered"
              icon={<FolderOpen className="size-5" />}
              title="No projects yet"
              description="Create your first project to start turning videos into clips."
            >
              <AppButton
                nativeButton={false}
                render={<Link href={newProjectHref} />}
              >
                New Project
              </AppButton>
            </AppQueryState>
          ))}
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
