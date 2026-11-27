"use client";

import { useState } from "react";
import Link from "next/link";
import { AppButton } from "@blynta/ui";
import { Ellipsis, Film, History } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import type { LongClipJob } from "@blynta/types";
import { useJobs, type Job } from "@/features/jobs";
import {
  formatDate,
  getJobDisplayTitle,
  getJobThumbnail,
  getYouTubeThumbnail,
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
    title: getJobDisplayTitle(job, 100),
    thumbnail: getJobThumbnail(job),
    updatedAt: job.updatedAt || job.updatedAt,
    status: job.status,
  };
}

function longEntry(job: LongClipJob): Entry {
  return {
    id: job.id,
    tool: "Long Clips",
    href: `/long-clips/${job.id}`,
    title: job.source?.title || job.sourceUrl,
    thumbnail:
      job.platform === "youtube"
        ? getYouTubeThumbnail(job.sourceUrl, "hq")
        : undefined,
    updatedAt: job.updatedAt || job.updatedAt,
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
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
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
              : "Choose a tool to start your first job."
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
