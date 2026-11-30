"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AppButton, AppSelect } from "@blynta/ui";
import { Film } from "lucide-react";
import { projectTitle } from "@/features/projects/presentation";
import {
  projectKeys,
  restartOrRetryPages,
  useProjects,
} from "@/features/projects/queries";

const pageSize = 20;

export function useTranscriptSource(initialJob?: string, enabled = true) {
  const [selected, setSelected] = useState(initialJob);
  const query = useProjects(pageSize, enabled);
  const options = (query.data?.pages.flatMap(({ items }) => items) ?? [])
    .filter(
      ({ durationRange, progress }) =>
        durationRange === "short" &&
        (progress.status === "completed" || progress.status === "no_clips"),
    )
    .map((project) => ({ value: project.id, label: projectTitle(project) }));
  const id = selected ?? options[0]?.value;
  if (selected && !options.some(({ value }) => value === selected)) {
    options.unshift({ value: selected, label: "Selected video" });
  }

  return {
    id,
    options,
    select: setSelected,
    query,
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
  const { id, options, select, query } = source;
  const cache = useQueryClient();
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
            onClick={() =>
              restartOrRetryPages(
                cache,
                [...projectKeys.feeds, pageSize],
                query,
              )
            }
          >
            Retry videos
          </AppButton>
        </p>
      )}
      {query.hasNextPage && (
        <AppButton
          variant="outline"
          size="sm"
          disabled={query.isFetching}
          isLoading={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage({ cancelRefetch: false })}
        >
          Load more videos
        </AppButton>
      )}
    </div>
  );
}
