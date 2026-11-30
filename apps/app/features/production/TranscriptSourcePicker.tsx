"use client";

import { useState } from "react";
import { AppButton, AppPagination, AppSelect } from "@blynta/ui";
import { Film } from "lucide-react";
import { getJobDisplayTitle } from "@/features/dashboard/utils";
import { JobStatus, useJobs } from "@/features/jobs";

export function useTranscriptSource(initialJob?: string, enabled = true) {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(initialJob);
  const query = useJobs(
    { page, limit: 20, status: JobStatus.COMPLETED },
    { enabled },
  );
  const jobs = query.data?.jobs ?? [];
  const options = jobs.flatMap((job) => {
    const id = job._id || job.id;
    return id
      ? [{ value: id, label: getJobDisplayTitle(job, 90) || "Source video" }]
      : [];
  });
  const id = selected ?? options[0]?.value;
  if (selected && !options.some(({ value }) => value === selected)) {
    options.unshift({ value: selected, label: "Selected video" });
  }

  return {
    id,
    options,
    select: setSelected,
    query,
    page,
    changePage(nextPage: number) {
      setPage(nextPage);
      setSelected(undefined);
    },
  };
}

export function TranscriptSourcePicker({
  source,
  triggerClassName,
  inlineLabel = false,
}: {
  source: ReturnType<typeof useTranscriptSource>;
  triggerClassName?: string;
  inlineLabel?: boolean;
}) {
  const { id, options, select, query, page, changePage } = source;
  return (
    <div className="grid min-w-0 gap-2">
      <AppSelect
        label={inlineLabel ? undefined : "Processed video"}
        aria-label={inlineLabel ? "Processed video" : undefined}
        valueLabel={inlineLabel ? "Processed video" : undefined}
        prefixIcon={inlineLabel ? <Film aria-hidden="true" /> : undefined}
        options={options}
        value={id}
        onValueChange={select}
        disabled={!options.length}
        triggerClassName={triggerClassName}
        placeholder={
          query.isPending
            ? "Loading processed videos…"
            : "No processed videos available"
        }
      />
      {query.error && (
        <p role="alert" className="text-sm text-destructive">
          Couldn’t load processed videos.{" "}
          <AppButton
            variant="link"
            size="sm"
            onClick={() => void query.refetch()}
          >
            Retry videos
          </AppButton>
        </p>
      )}
      {(query.data?.totalPages ?? 0) > 1 && (
        <AppPagination
          page={page}
          totalPages={query.data?.totalPages}
          total={query.data?.total}
          pageSize={20}
          itemLabel="videos"
          disabled={query.isFetching}
          onPageChange={changePage}
        />
      )}
    </div>
  );
}
