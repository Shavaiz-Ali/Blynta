"use client";
import { useState } from "react";
import { AppButton } from "@blynta/ui";
import { Skeleton } from "@blynta/ui/primitives/skeleton";
import { useJob } from "@/features/jobs";
import { getJobDisplayTitle } from "@/features/dashboard/utils";
import { TranscriptReader } from "@/features/jobs/components/TranscriptReader";
import { ToolPanel, ToolPage } from "./ToolPage";
import {
  TranscriptSourcePicker,
  useTranscriptSource,
} from "./TranscriptSourcePicker";

function embedSource(source: string, seconds: number) {
  let url: URL;
  try {
    url = new URL(source);
  } catch {
    return;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return;
  const host = url.hostname.toLowerCase().replace(/^www\.|^m\./, "");
  if (host === "youtube.com" || host === "youtu.be") {
    const id =
      host === "youtu.be"
        ? url.pathname.slice(1)
        : (url.searchParams.get("v") ??
          url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1]);
    if (id && /^[\w-]{11}$/.test(id))
      return (
        "https://www.youtube-nocookie.com/embed/" +
        id +
        "?start=" +
        Math.floor(seconds)
      );
  }
  const id = url.pathname.match(/^\/(?:video\/)?(\d+)\/?$/)?.[1];
  if ((host === "vimeo.com" || host === "player.vimeo.com") && id)
    return (
      "https://player.vimeo.com/video/" + id + "#t=" + Math.floor(seconds) + "s"
    );
}
function JobTranscript({ id }: { id: string }) {
  const job = useJob(id);
  const [time, setTime] = useState({ seconds: 0, revision: 0 });
  const embed = job.data && embedSource(job.data.sourceUrl, time.seconds);
  return (
    <>
      {job.error && (
        <div role="alert" className="text-sm text-destructive">
          Couldn’t load this transcript.{" "}
          <AppButton variant="link" onClick={() => void job.refetch()}>
            Retry transcript
          </AppButton>
        </div>
      )}
      {job.isPending && <Skeleton className="h-48 w-full" />}
      {job.data && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <ToolPanel title="Transcript">
            <TranscriptReader
              transcript={job.data.transcript}
              jobTitle={getJobDisplayTitle(job.data)}
              jobId={id}
              onSeek={
                embed
                  ? (seconds) =>
                      setTime({ seconds, revision: time.revision + 1 })
                  : undefined
              }
            />
          </ToolPanel>
          <ToolPanel title="Source video">
            {embed && (
              <iframe
                key={time.revision}
                title="Transcript source video"
                src={embed}
                allowFullScreen
                className="aspect-video w-full rounded bg-black"
              />
            )}
            <p className="text-sm font-medium">
              {getJobDisplayTitle(job.data)}
            </p>
          </ToolPanel>
        </div>
      )}
    </>
  );
}
export function TranscriptionPage({ initialJob }: { initialJob?: string }) {
  const source = useTranscriptSource(initialJob);
  const { id, query } = source;
  return (
    <ToolPage tool="transcript">
      <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
        Read transcripts from processed Short Clips jobs. Standalone
        transcription of new media is unavailable.
      </p>
      <div className="max-w-xl">
        <TranscriptSourcePicker source={source} />
      </div>
      {id ? (
        <JobTranscript key={id} id={id} />
      ) : query.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        !query.error && (
          <ToolPanel title="No processed videos">
            <p className="text-sm text-muted-foreground">
              Your processed videos will appear here when their transcripts are
              available.
            </p>
          </ToolPanel>
        )
      )}
    </ToolPage>
  );
}
