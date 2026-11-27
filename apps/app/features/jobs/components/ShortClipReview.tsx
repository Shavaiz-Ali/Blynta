"use client";

import { useRef, useState } from "react";
import { Download, Play, Upload } from "lucide-react";
import { AppButton } from "@blynta/ui";
import { StudioVideoPlayer } from "@blynta/ui/player";
import { useClipSignedUrl, useDownloadClip } from "../queries";
import { JobStatus, type Job } from "../types";
import { PublishToYouTubeDialog } from "@/features/youtube";
import { ToolLink, ToolPanel } from "@/features/production/ToolPage";
import { formatTimestamp } from "@/features/dashboard/utils";
import { EditInStudioButton } from "./clip-detail/EditInStudioButton";
import { getClipId, getJobId } from "./helpers";

export function ShortClipReview({ job }: { job: Job }) {
  const [selection, setSelection] = useState<string>();
  const clips = job.clips.flatMap((clip, idx) => {
    const id = getClipId(clip);
    if (clip.status !== JobStatus.COMPLETED || !id) return [];
    const highlight = job.highlights?.[idx];
    return [
      {
        id,
        clip,
        highlight,
        title: highlight?.clipTitle || highlight?.hookText || `Clip ${idx + 1}`,
      },
    ];
  });
  const selected = clips.find(({ id }) => id === selection) ?? clips[0];
  if (!selected) return null;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
      <ClipReviewPlayer key={selected.id} job={job} selection={selected} />
      <section
        className="min-w-0 rounded-lg border bg-card"
        aria-labelledby="short-results-heading"
      >
        <h2
          id="short-results-heading"
          className="border-b px-4 py-3 text-sm font-semibold"
        >
          Generated clips{" "}
          <span className="ml-1 text-muted-foreground tabular-nums">
            {clips.length}
          </span>
        </h2>
        <ul className="divide-y">
          {clips.map(({ id, clip, title }) => (
            <li key={id}>
              <button
                type="button"
                aria-pressed={id === selected.id}
                onClick={() => setSelection(id)}
                className="grid min-h-16 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 text-left hover:bg-muted focus-visible:outline-offset-[-3px] aria-pressed:bg-selected"
              >
                <Play
                  className="size-3.5 text-muted-foreground"
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{title}</span>
                  <span className="mt-0.5 block text-xs tabular-nums text-muted-foreground">
                    {formatTimestamp(clip.startTime)}–
                    {formatTimestamp(clip.endTime)}
                  </span>
                </span>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {formatTimestamp(clip.endTime - clip.startTime)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function ClipReviewPlayer({
  job,
  selection,
}: {
  job: Job;
  selection: {
    id: string;
    title: string;
    highlight?: Job["highlights"][number];
  };
}) {
  const { id, title, highlight } = selection;
  const jobId = getJobId(job);
  const refreshed = useRef(false);
  const preview = useClipSignedUrl(jobId, id);
  const download = useDownloadClip();
  const [publishOpen, setPublishOpen] = useState(false);

  async function downloadClip() {
    try {
      const { signedUrl } = await download.mutateAsync({
        jobId,
        clipId: id,
        actionId: crypto.randomUUID(),
      });
      window.location.assign(signedUrl);
    } catch {
      // The mutation exposes the error below the actions.
    }
  }

  return (
    <ToolPanel title="Clip preview">
      <h3 className="text-base font-semibold">{title}</h3>
      <div className="flex flex-wrap items-center gap-2">
        <AppButton
          className="h-9"
          icon={<Download className="size-4" />}
          isLoading={download.isPending}
          onClick={() => void downloadClip()}
        >
          Download MP4
        </AppButton>
        <EditInStudioButton jobId={jobId} clipId={id} />
        <AppButton
          variant="outline"
          className="h-9"
          icon={<Upload className="size-4" />}
          onClick={() => setPublishOpen(true)}
        >
          Publish
        </AppButton>
        <ToolLink href={`/my-clips/${jobId}/clips/${id}`}>
          Clip details
        </ToolLink>
      </div>
      {download.error && (
        <p role="alert" className="text-sm text-destructive">
          {download.error.message}
        </p>
      )}
      <div className="grid place-items-center rounded-md border bg-muted px-3 py-4">
        {preview.data ? (
          <div className="aspect-[9/16] w-full max-w-[min(100%,28dvh,18rem)] overflow-hidden rounded-md border">
            <StudioVideoPlayer
              src={preview.data}
              dockedControls
              fillWorkspace
              showTopBar={false}
              ariaLabel={`Preview of ${title}`}
              onError={() => {
                if (refreshed.current) return;
                refreshed.current = true;
                void preview.refetch();
              }}
            />
          </div>
        ) : (
          <div className="flex aspect-[9/16] w-full max-w-56 flex-col items-center justify-center gap-3 rounded bg-card p-4 text-center text-sm text-muted-foreground">
            <p role={preview.isError ? "alert" : "status"}>
              {preview.isError
                ? "Preview unavailable."
                : "Loading clip preview…"}
            </p>
            {preview.isError && (
              <AppButton
                variant="outline"
                onClick={() => void preview.refetch()}
              >
                Retry preview
              </AppButton>
            )}
          </div>
        )}
      </div>
      <PublishToYouTubeDialog
        open={publishOpen}
        onOpenChange={setPublishOpen}
        jobId={jobId}
        clipId={id}
        clipTitle={title}
        defaultDescription={highlight?.clipDescription}
        defaultTags={[
          ...new Set(
            [...(job.keywords?.split(",") ?? []), ...(highlight?.tags ?? [])]
              .map((tag) => tag.trim().replace(/^#/, ""))
              .filter(Boolean),
          ),
        ].slice(0, 30)}
        defaultHashtags={job.hashtags}
      />
    </ToolPanel>
  );
}
