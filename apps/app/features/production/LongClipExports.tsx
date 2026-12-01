"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { AppButton, AppDialog } from "@blynta/ui";
import { Download } from "lucide-react";
import { toast } from "sonner";
import type { LongClipExport, LongClipSuggestion } from "@blynta/types";
import { formatTimestamp } from "@/features/dashboard/utils";
import { invalidateCurrentUser } from "@/features/billing/queries";
import { processingPollInterval } from "@/features/jobs/processing-state";
import { longClipKeys, longClips, useLongClipExports } from "./long-clips-api";
import { WorkStatus } from "./WorkStatus";

export function LongClipExports({
  jobId,
  suggestions,
}: {
  jobId: string;
  suggestions: LongClipSuggestion[];
}) {
  const query = useLongClipExports(jobId);
  const exports = query.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <section
      className="overflow-hidden rounded-xl border bg-card"
      aria-labelledby="exports-title"
    >
      <h2
        id="exports-title"
        className="border-b px-4 py-3.5 text-sm font-semibold sm:px-6"
      >
        Exports
      </h2>
      {query.isPending && (
        <p role="status" className="p-5 text-sm text-muted-foreground">
          Loading exports…
        </p>
      )}
      {query.error && (
        <div className="flex flex-wrap items-center gap-3 p-5">
          <p role="alert" className="text-sm text-destructive">
            {query.error.message}
          </p>
          <AppButton
            variant="outline"
            size="sm"
            onClick={() => void query.refetch()}
          >
            Retry
          </AppButton>
        </div>
      )}
      {query.isSuccess && exports.length === 0 && (
        <p className="p-5 text-sm text-muted-foreground">
          No exports yet. Review a range to create your first MP4.
        </p>
      )}
      <ul className="divide-y">
        {exports.map((item) => (
          <ExportRow
            key={item.id}
            item={item}
            title={
              suggestions.find(({ id }) => id === item.suggestionId)?.title ??
              "Video segment"
            }
          />
        ))}
      </ul>
      {query.hasNextPage && (
        <div className="border-t p-4">
          <AppButton
            variant="outline"
            size="sm"
            disabled={query.isFetching}
            onClick={() => void query.fetchNextPage()}
          >
            Load older exports
          </AppButton>
        </div>
      )}
    </section>
  );
}

function ExportRow({ item, title }: { item: LongClipExport; title: string }) {
  const cache = useQueryClient();
  const [confirmation, setConfirmation] = useState<"retry" | "cancel">();
  const actionButton = useRef<HTMLButtonElement>(null);
  const action = useMutation({
    mutationFn: async (action: "download" | "retry" | "cancel") => {
      if (action === "download") {
        const { url } = await longClips.getDownload(item.jobId, item.id);
        window.location.assign(url);
      } else if (action === "retry") {
        await longClips.retryExport(item.jobId, item.id, item.attempt);
      } else {
        await longClips.cancelExport(item.jobId, item.id);
      }
    },
    onSettled: (_, __, operation) => {
      if (operation !== "download") {
        void invalidateCurrentUser(cache);
        return cache.invalidateQueries({
          queryKey: longClipKeys.exports(item.jobId),
        });
      }
    },
  });
  return (
    <li className="grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:gap-5 sm:px-6">
      <div className="min-w-0">
        <p className="wrap-break-word text-sm font-medium">{title}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          <span className="font-mono">
            {formatTimestamp(item.startTime)}–{formatTimestamp(item.endTime)}
          </span>
          {" · "}
          {item.captions ? "With captions" : "Without captions"}
        </p>
      </div>
      <div role="status">
        <WorkStatus status={item.status} stage={item.stage} />
      </div>
      {item.status === "completed" && (
        <AppButton
          variant="outline"
          size="sm"
          disabled={action.isPending}
          icon={<Download className="size-4" />}
          onClick={() => action.mutate("download")}
        >
          Download MP4
        </AppButton>
      )}
      {item.status === "failed" && (
        <AppButton
          ref={actionButton}
          variant="outline"
          size="sm"
          disabled={action.isPending}
          onClick={() => setConfirmation("retry")}
        >
          Retry export
        </AppButton>
      )}
      {processingPollInterval(item.status) && (
        <AppButton
          ref={actionButton}
          variant="outline"
          size="sm"
          disabled={action.isPending}
          onClick={() => setConfirmation("cancel")}
        >
          Cancel export
        </AppButton>
      )}
      {action.error && action.variables === "download" && (
        <p role="alert" className="text-sm text-destructive sm:col-span-full">
          {action.error.message}
        </p>
      )}
      <AppDialog
        open={Boolean(confirmation)}
        onOpenChange={(open) => {
          if (!open) setConfirmation(undefined);
        }}
        finalFocus={actionButton}
        title={
          confirmation === "retry"
            ? "Retry this export?"
            : "Cancel this export?"
        }
        description={
          confirmation === "retry"
            ? "Blynta will try to export this clip again using the same settings."
            : "This will request cancellation of the export. The original clip will remain available."
        }
        confirmation={{
          variant: confirmation === "retry" ? "retry" : "stop",
          label: confirmation === "retry" ? "Retry" : "Cancel export",
          cancelLabel:
            confirmation === "cancel" ? "Keep processing" : undefined,
          onConfirm: async () => {
            if (!confirmation) return;
            await action.mutateAsync(confirmation);
            toast.success(
              confirmation === "retry"
                ? "Export retry requested"
                : "Export cancellation requested",
            );
          },
        }}
      />
    </li>
  );
}
