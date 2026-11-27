"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AppButton, AppDialog } from "@blynta/ui";
import { StudioVideoPlayer } from "@blynta/ui/player";
import {
  ArrowLeft,
  CircleCheck,
  ExternalLink,
  Play,
  Video,
} from "lucide-react";
import type { LongClipJob } from "@blynta/types";
import { formatTimestamp } from "@/features/dashboard/utils";
import { invalidateCurrentUser } from "@/features/billing/queries";
import { processingPollInterval } from "@/features/jobs/processing-state";
import {
  longClipKeys,
  longClips,
  useLongClip,
  useLongClipPreview,
} from "./long-clips-api";
import { LongClipExports } from "./LongClipExports";
import { LongClipRangeEditor } from "./LongClipRangeEditor";
import { ToolLink, ToolPage, ToolPanel } from "./ToolPage";
import { WorkStatus } from "./WorkStatus";

export function LongClipResult({ jobId }: { jobId: string }) {
  const query = useLongClip(jobId);
  return (
    <ToolPage
      tool="long"
      actions={
        <ToolLink href="/job-history?tool=long">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Analysis history
        </ToolLink>
      }
    >
      {query.data ? (
        <Analysis job={query.data} refreshError={query.error?.message} />
      ) : (
        <ToolPanel title="Analysis">
          {query.error ? (
            <>
              <p role="alert" className="text-sm text-destructive">
                {query.error.message}
              </p>
              <AppButton variant="outline" onClick={() => void query.refetch()}>
                Try again
              </AppButton>
            </>
          ) : (
            <p role="status" className="text-sm text-muted-foreground">
              Loading analysis…
            </p>
          )}
        </ToolPanel>
      )}
    </ToolPage>
  );
}

function Analysis({
  job,
  refreshError,
}: {
  job: LongClipJob;
  refreshError?: string;
}) {
  const cache = useQueryClient();
  const [selected, setSelected] = useState<string>();
  const [seekRequest, setSeekRequest] = useState<{ seconds: number }>();
  const [cancelOpen, setCancelOpen] = useState(false);
  const active = processingPollInterval(job.status);
  const ready = job.status === "completed";
  const preview = useLongClipPreview(
    job.id,
    Boolean(job.source && job.status !== "cancelled"),
  );
  const suggestion =
    job.suggestions.find(({ id }) => id === selected) ?? job.suggestions[0];
  const sourceSeconds =
    preview.data?.durationSeconds ?? job.source?.durationSeconds;
  const cancel = useMutation({
    mutationFn: () => longClips.cancel(job.id),
    onSuccess: async (result) => {
      await cache.cancelQueries({
        queryKey: longClipKeys.job(job.id),
        exact: true,
      });
      cache.setQueryData(longClipKeys.job(job.id), result);
      setCancelOpen(false);
    },
    onSettled: () => {
      void invalidateCurrentUser(cache);
      void cache.invalidateQueries({ queryKey: longClipKeys.history });
      void cache.invalidateQueries({
        queryKey: longClipKeys.job(job.id),
        exact: true,
      });
    },
  });
  return (
    <>
      {refreshError && (
        <p role="alert" className="text-sm text-destructive">
          {refreshError}
        </p>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
        <ToolPanel title="Source video">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="wrap-break-word font-semibold">
                {job.source?.title || "Source video"}
              </p>
              <a
                className="mt-1 inline-flex items-center gap-1.5 rounded text-sm text-primary hover:underline"
                href={job.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                Open {job.platform === "youtube" ? "YouTube" : "Vimeo"}{" "}
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            </div>
            {sourceSeconds !== undefined && (
              <span className="font-mono text-xs text-muted-foreground">
                {formatTimestamp(sourceSeconds)}
              </span>
            )}
          </div>
          {preview.data && job.status !== "cancelled" ? (
            <div className="aspect-video max-h-[600px] min-h-44 overflow-hidden rounded-lg border bg-black">
              <StudioVideoPlayer
                src={preview.data.url}
                seekRequest={seekRequest}
                dockedControls
                fillWorkspace
                showTopBar={false}
                ariaLabel="Source video preview"
                onError={() => {
                  if (
                    Date.now() - preview.dataUpdatedAt >=
                    preview.data!.expiresInSeconds * 1000
                  )
                    void preview.refetch();
                }}
              />
            </div>
          ) : (
            <div className="grid min-h-44 place-items-center rounded-lg border border-dashed bg-background p-4 text-center">
              <div className="space-y-2 text-sm text-muted-foreground">
                <Video className="mx-auto size-7" aria-hidden="true" />
                <p>
                  {preview.isFetching
                    ? "Loading source preview…"
                    : active
                      ? "Preview will appear when the source is ready."
                      : "Source preview unavailable."}
                </p>
                {preview.error && (
                  <AppButton
                    variant="outline"
                    size="sm"
                    onClick={() => void preview.refetch()}
                  >
                    Retry preview
                  </AppButton>
                )}
              </div>
            </div>
          )}
        </ToolPanel>
        <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <ToolPanel title={ready ? "Ranked suggestions" : "Analysis status"}>
            {!ready && (
              <div role="status">
                <WorkStatus status={job.status} stage={job.stage} />
              </div>
            )}
            {active && (
              <AppButton
                variant="outline"
                size="sm"
                onClick={() => setCancelOpen(true)}
              >
                Cancel analysis
              </AppButton>
            )}
            {job.status === "no_suggestions" && (
              <p className="flex gap-2 text-sm leading-6 text-muted-foreground">
                <CircleCheck
                  className="mt-0.5 size-4 shrink-0 text-success"
                  aria-hidden="true"
                />
                Analysis finished. No segments matched the selected length and
                topic.
              </p>
            )}
            {job.status === "failed" && (
              <p role="alert" className="text-sm text-destructive">
                {job.failure === "source_authorization_required"
                  ? "Blynta couldn’t access this source. Try another accessible link."
                  : "The analysis failed. You can start a new analysis."}
              </p>
            )}
            {!ready && !active && (
              <ToolLink variant="default" href="/long-clips">
                New analysis
              </ToolLink>
            )}
            {ready && (
              <ol className="space-y-2">
                {job.suggestions.map((item, index) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="grid w-full grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-lg border p-3 text-left hover:bg-muted aria-pressed:border-primary aria-pressed:bg-selected"
                      aria-pressed={suggestion?.id === item.id}
                      onClick={() => {
                        setSelected(item.id);
                        setSeekRequest({ seconds: item.startTime });
                      }}
                    >
                      <span className="grid size-7 place-items-center rounded-md border bg-card font-mono text-xs text-primary">
                        {index + 1}
                      </span>
                      <span>
                        <span className="block text-sm font-semibold">
                          {item.title}
                        </span>
                        <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                          {item.summary}
                        </span>
                        <span className="mt-2 flex flex-wrap items-center gap-x-2 font-mono text-xs text-primary">
                          <Play className="size-3" aria-hidden="true" />
                          {formatTimestamp(item.startTime)}–
                          {formatTimestamp(item.endTime)} ·{" "}
                          {formatTimestamp(item.endTime - item.startTime)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </ToolPanel>
        </div>
        {ready && suggestion && sourceSeconds && (
          <div className="min-w-0 lg:col-start-1 lg:row-start-2">
            <LongClipRangeEditor
              key={suggestion.id}
              job={job}
              suggestion={suggestion}
              sourceSeconds={sourceSeconds}
              onSeek={(seconds) => setSeekRequest({ seconds })}
            />
          </div>
        )}
      </div>
      {ready && (
        <LongClipExports jobId={job.id} suggestions={job.suggestions} />
      )}
      <AppDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Cancel this analysis?"
        description="Processing will stop and the unused credit hold will be released."
        dismissible={!cancel.isPending}
        footer={
          <>
            <AppButton
              variant="outline"
              disabled={cancel.isPending}
              onClick={() => setCancelOpen(false)}
            >
              Keep processing
            </AppButton>
            <AppButton
              variant="destructive"
              isLoading={cancel.isPending}
              disabled={cancel.isPending}
              onClick={() => cancel.mutate()}
            >
              Cancel analysis
            </AppButton>
          </>
        }
      >
        {cancel.error && (
          <p role="alert" className="text-sm text-destructive">
            {cancel.error.message}
          </p>
        )}
      </AppDialog>
    </>
  );
}
