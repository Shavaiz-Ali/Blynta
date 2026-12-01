"use client";

import * as React from "react";
import { formatTimestamp } from "./formatTimestamp";

interface PlayerScrubberProps {
  appearance?: "overlay" | "surface" | "editor";
  duration: number;
  currentTime: number;
  bufferedEnd: number;
  onSeek: (time: number) => void;
  onScrubbingChange: (scrubbing: boolean) => void;
}

export function PlayerScrubber({
  appearance = "overlay",
  duration,
  currentTime,
  bufferedEnd,
  onSeek,
  onScrubbingChange,
}: PlayerScrubberProps) {
  const progressBarRef = React.useRef<HTMLDivElement>(null);
  const [hoverTime, setHoverTime] = React.useState<number | null>(null);
  const [hoverPosition, setHoverPosition] = React.useState<number>(0);

  const calculateScrubTime = React.useCallback(
    (clientX: number) => {
      const bar = progressBarRef.current;
      if (!bar || duration === 0) return 0;
      const rect = bar.getBoundingClientRect();
      const pos = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      return pos * duration;
    },
    [duration],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !duration) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    onScrubbingChange(true);
    onSeek(calculateScrubTime(e.clientX));
  };
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      onSeek(calculateScrubTime(e.clientX));
  };
  const finishScrubbing = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
    onScrubbingChange(false);
  };
  const handleMouseMove = (e: React.MouseEvent) => {
    const bar = progressBarRef.current;
    if (!bar || duration === 0) return;
    const rect = bar.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverPosition(pos * 100);
    setHoverTime(pos * duration);
  };

  const handleMouseLeave = () => {
    setHoverTime(null);
  };

  const playedPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufferedPercent = duration > 0 ? (bufferedEnd / duration) * 100 : 0;
  const editor = appearance === "editor";
  const surface = appearance !== "overlay";

  return (
    <div
      ref={progressBarRef}
      role="slider"
      aria-label="Video position"
      aria-valuemin={0}
      aria-valuemax={duration}
      aria-valuenow={Math.min(currentTime, duration)}
      aria-valuetext={
        formatTimestamp(currentTime) + " of " + formatTimestamp(duration)
      }
      tabIndex={duration > 0 ? 0 : -1}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishScrubbing}
      onPointerCancel={finishScrubbing}
      onKeyDown={(e) => {
        const target =
          e.key === "Home"
            ? 0
            : e.key === "End"
              ? duration
              : e.key === "ArrowLeft"
                ? currentTime - 1
                : e.key === "ArrowRight"
                  ? currentTime + 1
                  : undefined;
        if (target !== undefined) {
          e.preventDefault();
          e.stopPropagation();
          onSeek(Math.max(0, Math.min(target, duration)));
        }
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="group/progress relative flex h-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer touch-none items-center"
    >
      {/* Hover Time Tooltip */}
      {hoverTime !== null && (
        <div
          className="pointer-events-none absolute -top-8 -translate-x-1/2 rounded-md border border-white/15 bg-[#07101f]/95 px-2 py-1 font-mono text-[10px] font-semibold text-white shadow-lg backdrop-blur-sm"
          style={{ left: `${hoverPosition}%` }}
        >
          {formatTimestamp(hoverTime)}
        </div>
      )}

      {/* Rail Background */}
      <div
        className={`relative w-full overflow-hidden rounded-full ${editor ? "h-1 bg-foreground/12" : `h-1.5 transition-all group-hover/progress:h-2 ${surface ? "bg-muted" : "bg-white/15"}`}`}
      >
        {/* Buffered progress */}
        <div
          className={`absolute h-full ${editor ? "" : "transition-all"} ${surface ? "bg-foreground/15" : "bg-white/20"}`}
          style={{ width: `${bufferedPercent}%` }}
        />
        {/* Played progress */}
        <div
          className={
            editor
              ? "absolute h-full bg-[var(--workspace-action,var(--primary))]"
              : "absolute h-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all"
          }
          style={{ width: `${playedPercent}%` }}
        />
      </div>

      {/* Scrubbing Handle Knob */}
      <div
        className={
          editor
            ? "pointer-events-none absolute size-2.5 -translate-x-1/2 rounded-full bg-[var(--workspace-action,var(--primary))]"
            : "pointer-events-none absolute size-3.5 -translate-x-1/2 scale-0 rounded-full border-2 border-white bg-primary shadow-lg transition-transform group-hover/progress:scale-100"
        }
        style={{ left: `${playedPercent}%` }}
      />
    </div>
  );
}
