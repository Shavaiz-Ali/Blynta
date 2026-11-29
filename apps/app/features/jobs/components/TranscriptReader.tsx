"use client";
import { useState } from "react";
import { AppButton, AppInput } from "@blynta/ui";
import { toast } from "@blynta/ui/primitives/sonner";
import { Copy, Download, Search } from "lucide-react";
import { formatTimestamp } from "@/features/dashboard/utils";
import type { TranscriptSegment } from "../types";
import {
  downloadTranscriptAsTxt,
  downloadTranscriptAsSrt,
} from "../transcript-download";

export interface TranscriptReaderProps {
  transcript?: TranscriptSegment[];
  jobTitle?: string;
  jobId?: string;
  activeRange?: { startTime: number; endTime: number };
  onSeek?: (seconds: number) => void;
}
export function TranscriptReader({
  transcript = [],
  jobTitle = "Video",
  jobId = "job",
  activeRange,
  onSeek,
}: TranscriptReaderProps) {
  const [query, setQuery] = useState("");
  const [copyError, setCopyError] = useState(false);
  const matches = transcript.filter((segment) =>
    segment.text.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const basename =
    (jobTitle.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 48) || "Transcript") +
    "-" +
    jobId;
  async function copy() {
    try {
      await navigator.clipboard.writeText(
        transcript
          .map((seg) => "[" + formatTimestamp(seg.startTime) + "] " + seg.text)
          .join("\n"),
      );
      setCopyError(false);
      toast.success("Transcript copied");
    } catch {
      setCopyError(true);
    }
  }
  if (!transcript.length)
    return (
      <p className="text-sm text-muted-foreground">
        This job has no transcript.
      </p>
    );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <AppButton
          variant="outline"
          size="sm"
          icon={<Copy className="size-4" />}
          onClick={copy}
        >
          Copy transcript
        </AppButton>
        <AppButton
          variant="ghost"
          size="sm"
          icon={<Download className="size-4" />}
          onClick={() => downloadTranscriptAsTxt(transcript, basename + ".txt")}
        >
          TXT
        </AppButton>
        <AppButton
          variant="ghost"
          size="sm"
          icon={<Download className="size-4" />}
          onClick={() => downloadTranscriptAsSrt(transcript, basename + ".srt")}
        >
          SRT
        </AppButton>
      </div>
      {copyError && (
        <p role="alert" className="text-sm text-destructive">
          Clipboard access failed. Try copying again or download the TXT file.
        </p>
      )}
      <AppInput
        type="search"
        aria-label="Search transcript"
        placeholder="Search transcript"
        value={query}
        prefixIcon={<Search className="size-4" />}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ol className="divide-y">
        {matches.map((seg, i) => (
          <li
            key={seg.startTime + "-" + i}
            className={
              "flex gap-4 py-3 text-sm leading-6 " +
              (activeRange &&
              seg.startTime >= activeRange.startTime - 0.5 &&
              seg.endTime <= activeRange.endTime + 0.5
                ? "bg-selected"
                : "")
            }
          >
            {onSeek ? (
              <button
                className="h-fit shrink-0 rounded text-xs font-semibold leading-6 text-primary tabular-nums hover:underline"
                onClick={() => onSeek(seg.startTime)}
                aria-label={"Seek to " + formatTimestamp(seg.startTime)}
              >
                {formatTimestamp(seg.startTime)}
              </button>
            ) : (
              <span className="shrink-0 text-xs leading-6 text-muted-foreground tabular-nums">
                {formatTimestamp(seg.startTime)}
              </span>
            )}
            <p>{seg.text}</p>
          </li>
        ))}
      </ol>
      {!matches.length && (
        <p role="status" className="text-sm text-muted-foreground">
          No matching segments.
        </p>
      )}
    </div>
  );
}
