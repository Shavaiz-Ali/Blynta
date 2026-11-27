"use client";

import { useState } from "react";
import Link from "next/link";
import { AppButton } from "@blynta/ui";
import { ArrowUpRight, Film, History } from "lucide-react";
import type { LongClipJob } from "@blynta/types";
import { useJobs, type Job } from "@/features/jobs";
import {
  formatDate,
  formatTimestamp,
  getJobDisplayTitle,
  getJobThumbnail,
} from "@/features/dashboard/utils";
import { useLongClipHistory } from "./long-clips-api";
import { WorkStatus } from "./WorkStatus";
import { ToolLink } from "./ToolPage";

type Entry = {
  id: string;
  tool: "Short Clips" | "Long Clips";
  href: string;
  title: string;
  thumbnail?: string | null;
  seconds?: number;
  createdAt: string;
  status: string;
  stage?: LongClipJob["stage"];
};

function shortEntry(job: Job): Entry {
  const id = job._id || job.id;
  return {
    id,
    tool: "Short Clips",
    href: `/short-clips/${id}`,
    title: getJobDisplayTitle(job, 100),
    thumbnail: getJobThumbnail(job),
    seconds: job.videoDuration || job.mediaMetadata?.durationSeconds,
    createdAt: job.createdAt,
    status: job.status,
  };
}

function longEntry(job: LongClipJob): Entry {
  return {
    id: job.id,
    tool: "Long Clips",
    href: `/long-clips/${job.id}`,
    title: job.source?.title || job.sourceUrl,
    seconds: job.source?.durationSeconds,
    createdAt: job.createdAt,
    status: job.status,
    stage: job.stage,
  };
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
    <ul className="divide-y">
      {entries.map((entry) => (
        <li key={`${entry.tool}-${entry.id}`}>
          <Link
            href={entry.href}
            className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-3 hover:bg-muted focus-visible:outline-offset-[-3px] sm:grid-cols-[auto_minmax(0,1fr)_9rem_auto] sm:px-5"
          >
            <div className="relative row-span-2 grid h-11 w-16 shrink-0 place-items-center overflow-hidden rounded-md border bg-muted text-muted-foreground sm:row-span-1">
              {entry.thumbnail ? (
                // Provider thumbnails vary by source and need no image proxy.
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
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{entry.title}</p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {entry.tool} · {formatDate(entry.createdAt)}
                {!!entry.seconds && (
                  <>
                    {" "}
                    ·{" "}
                    <span className="font-mono">
                      {formatTimestamp(entry.seconds)}
                    </span>
                  </>
                )}
              </p>
            </div>
            <div className="col-start-2 row-start-2 sm:col-auto sm:row-auto">
              <WorkStatus status={entry.status} stage={entry.stage} />
            </div>
            <ArrowUpRight
              aria-hidden="true"
              className="col-start-3 row-span-2 row-start-1 size-4 shrink-0 text-muted-foreground group-hover:text-primary sm:col-auto sm:row-auto"
            />
          </Link>
        </li>
      ))}
    </ul>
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
      <AppButton variant="ghost" size="sm" onClick={onRetry}>
        Retry
      </AppButton>
    </div>
  );
}

export function RecentWork() {
  const short = useJobs({ page: 1, limit: 5 });
  const long = useLongClipHistory(5);
  const entries = [
    ...(short.data?.jobs ?? []).map(shortEntry),
    ...(long.data?.pages[0]?.items ?? []).map(longEntry),
  ]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 5);
  return (
    <section className="space-y-3" aria-labelledby="recent-work-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="recent-work-title" className="text-lg font-semibold">
          Recent work
        </h2>
        <ToolLink href="/job-history" className="min-h-8 text-xs">
          View job history
        </ToolLink>
      </div>
      <div className="overflow-hidden rounded-xl border bg-card">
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
        <WorkList
          entries={entries}
          loading={short.isPending || long.isPending}
          empty={
            short.error || long.error
              ? "No jobs loaded."
              : "Your recent jobs will appear here after you start a task."
          }
        />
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
