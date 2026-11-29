import type { TranscriptSegment } from "./types";
import { formatTimestamp } from "@/features/dashboard/utils";
export function formatSrtTimestamp(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const millis = Math.floor((seconds % 1) * 1000);

  const pad = (n: number, z = 2) => String(n).padStart(z, "0");
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)},${pad(millis, 3)}`;
}

export function downloadTranscriptAsTxt(
  transcript: TranscriptSegment[],
  filename = "transcript.txt",
) {
  if (!transcript || transcript.length === 0) return;
  const content = transcript
    .map((seg) => `[${formatTimestamp(seg.startTime)}] ${seg.text}`)
    .join("\n\n");

  saveText(content, filename);
}

export function downloadTranscriptAsSrt(
  transcript: TranscriptSegment[],
  filename = "transcript.srt",
) {
  if (!transcript || transcript.length === 0) return;
  const content = transcript
    .map((seg, idx) => {
      const index = idx + 1;
      const start = formatSrtTimestamp(seg.startTime);
      const end = formatSrtTimestamp(seg.endTime);
      return `${index}\n${start} --> ${end}\n${seg.text}\n`;
    })
    .join("\n");

  saveText(content, filename);
}

function saveText(content: string, filename: string) {
  const url = URL.createObjectURL(
    new Blob([content], { type: "text/plain;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
