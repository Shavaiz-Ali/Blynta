"use client";

import { useState } from "react";
import Link from "next/link";
import { AppButton, AppDropdown, AppMediaCard } from "@blynta/ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@blynta/ui/primitives/dropdown-menu";
import { Skeleton } from "@blynta/ui/primitives/skeleton";
import {
  ArrowDownUp,
  ArrowRight,
  Check,
  Ellipsis,
  EllipsisVertical,
  Film,
  History,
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

function WorkList({
  entries,
  loading,
  empty,
}: {
  entries: Entry[];
  loading: boolean;
  empty: string;
}) {
  if (entries.length === 0)
    return (
      <div
        className="flex items-center gap-3 px-5 py-7 text-sm text-muted-foreground"
        role={loading ? "status" : undefined}
      >
        <History className="size-5 shrink-0" aria-hidden="true" />{" "}
        {loading ? "Loading jobs…" : empty}
      </div>
    );
  return (
    <table className="w-full table-fixed text-left text-sm">
      <thead className="border-b bg-muted/50 text-xs text-muted-foreground">
        <tr>
          <th scope="col" className="px-4 py-2.5 font-medium">
            Video
          </th>
          <th
            scope="col"
            className="hidden w-28 px-3 font-medium lg:table-cell"
          >
            Tool
          </th>
          <th scope="col" className="w-25 px-2 font-medium sm:w-32">
            Status
          </th>
          <th
            scope="col"
            className="hidden w-40 px-3 font-medium lg:table-cell"
          >
            Last activity
          </th>
          <th scope="col" className="w-12 lg:w-40">
            <span className="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody className="divide-y">
        {entries.map((entry) => {
          const action =
            entry.status === "completed"
              ? entry.tool === "Short Clips"
                ? "View clips"
                : "Review suggestions"
              : "Open job";
          return (
            <tr key={`${entry.tool}-${entry.id}`} className="hover:bg-muted/45">
              <th scope="row" className="px-4 py-2.5 font-medium">
                <Link
                  href={entry.href}
                  className="flex min-w-0 items-center gap-3 rounded-sm"
                >
                  <span className="relative hidden aspect-video w-16 shrink-0 place-items-center overflow-hidden rounded border bg-muted text-muted-foreground sm:grid">
                    {entry.thumbnail ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={entry.thumbnail}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 size-full object-cover"
                      />
                    ) : (
                      <Film className="size-4" aria-hidden="true" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="line-clamp-2 break-words">
                      {entry.title}
                    </span>
                    <span className="mt-0.5 block text-xs font-normal text-muted-foreground lg:hidden">
                      {entry.tool}
                    </span>
                  </span>
                </Link>
              </th>
              <td className="hidden px-3 text-xs text-muted-foreground lg:table-cell">
                {entry.tool}
              </td>
              <td className="px-2">
                <WorkStatus status={entry.status} stage={entry.stage} />
              </td>
              <td className="hidden px-3 text-xs tabular-nums text-muted-foreground lg:table-cell">
                <time dateTime={entry.updatedAt}>
                  {formatDate(entry.updatedAt)}
                </time>
              </td>
              <td className="px-2 text-right lg:px-4">
                <Link
                  href={entry.href}
                  className="hidden whitespace-nowrap rounded-sm text-xs font-medium hover:underline lg:inline-flex"
                >
                  {action}
                </Link>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <AppButton
                        variant="ghost"
                        size="icon"
                        className="lg:hidden"
                        aria-label={`Actions for ${entry.title}`}
                      >
                        <Ellipsis className="size-4" />
                      </AppButton>
                    }
                  />
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem render={<Link href={entry.href} />}>
                      {action}
                    </DropdownMenuItem>
                    <DropdownMenuLabel>
                      Updated {formatDate(entry.updatedAt)}
                    </DropdownMenuLabel>
                  </DropdownMenuContent>
                </DropdownMenu>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function LoadError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-b px-5 py-2">
      <p role="alert" className="text-sm text-destructive">
        {message}
      </p>
      <AppButton
        variant="ghost"
        size="sm"
        aria-label={`Retry: ${message}`}
        onClick={onRetry}
      >
        Retry
      </AppButton>
    </div>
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
      <div aria-busy={pending}>
        {short.error && (
          <LoadError
            message="Couldn’t load recent Short Clips."
            onRetry={() => void short.refetch()}
          />
        )}
        {long.error && (
          <LoadError
            message="Couldn’t load recent Long Clips."
            onRetry={() => void long.refetch()}
          />
        )}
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
          <div aria-label="Loading jobs" role="status" className={styles.grid}>
            {Array.from({ length: 4 }, (_, index) => (
              <AppMediaCard
                key={index}
                className={mediaCard}
                aria-hidden="true"
              >
                <Skeleton className="aspect-video w-full rounded-none" />
                <div className="space-y-2 p-3">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </AppMediaCard>
            ))}
          </div>
        )}
        {pending && entries.length > 0 && (
          <p role="status" className="mt-3 text-xs text-muted-foreground">
            Loading more recent jobs…
          </p>
        )}
        {!pending && entries.length === 0 && (
          <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
            {short.error || long.error
              ? "No jobs loaded."
              : "Choose a tool to start your first job."}
          </p>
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
    <>
      {query.error && (
        <LoadError
          message={query.error.message}
          onRetry={() => void query.refetch()}
        />
      )}
      <WorkList
        entries={(query.data?.jobs ?? []).map(shortEntry)}
        loading={query.isPending}
        empty={query.error ? "No jobs loaded." : "No Short Clips jobs yet."}
      />
      {(page > 1 || (query.data?.totalPages ?? 0) > 1) && (
        <div className="flex items-center justify-between gap-3 border-t px-5 py-3">
          <AppButton
            size="sm"
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </AppButton>
          <span className="font-mono text-xs text-muted-foreground">
            Page {page}
          </span>
          <AppButton
            size="sm"
            variant="outline"
            disabled={!query.data || page >= query.data.totalPages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </AppButton>
        </div>
      )}
    </>
  );
}

function LongHistory() {
  const query = useLongClipHistory();
  return (
    <>
      {query.error && (
        <LoadError
          message={query.error.message}
          onRetry={() => void query.refetch()}
        />
      )}
      <WorkList
        entries={
          query.data?.pages.flatMap((page) => page.items.map(longEntry)) ?? []
        }
        loading={query.isPending}
        empty={query.error ? "No jobs loaded." : "No Long Clips analyses yet."}
      />
      {query.hasNextPage && (
        <div className="border-t px-5 py-3">
          <AppButton
            size="sm"
            variant="outline"
            disabled={query.isFetching}
            onClick={() => void query.fetchNextPage()}
          >
            Load older jobs
          </AppButton>
        </div>
      )}
    </>
  );
}
