import type { LongClipDurationRange } from "@blynta/types";

export function rangeError(
  startTime: number,
  endTime: number,
  sourceSeconds: number,
  target: LongClipDurationRange,
) {
  if (
    !Number.isFinite(startTime) ||
    !Number.isFinite(endTime) ||
    startTime < 0 ||
    endTime <= startTime ||
    endTime > sourceSeconds
  ) {
    return "Choose a start and end within the source duration.";
  }
  const [min, max] = target.split("-").map(Number);
  const seconds = endTime - startTime;
  if (seconds < min * 60 - 1e-9 || seconds > max * 60 + 1e-9)
    return `The export needs to be ${min}–${max} minutes long.`;
}
