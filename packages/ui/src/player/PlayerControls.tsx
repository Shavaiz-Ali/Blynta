"use client";

import * as React from "react";
import { AppButton } from "../components/AppButton";
import { SkipBack, SkipForward } from "lucide-react";
import { formatTimestamp } from "./formatTimestamp";
import { cn } from "../lib/utils";

export interface PlayerControlsProps {
  className?: string;
  appearance?: "overlay" | "surface" | "editor";
  scrubber?: React.ReactNode;
  disabled?: boolean;
  actions?: React.ReactNode;
  onPreviousFrame?: () => void;
  onNextFrame?: () => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  isMuted: boolean;
  volume: number;
  onToggleMute: () => void;
  onVolumeChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  currentTime: number;
  duration: number;
  playbackRate?: number;
  onCyclePlaybackRate?: () => void;
  isLooping?: boolean;
  onToggleLoop?: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export function PlayerControls({
  className,
  appearance = "overlay",
  scrubber,
  disabled = false,
  actions,
  onPreviousFrame,
  onNextFrame,
  isPlaying,
  onTogglePlay,
  isMuted,
  volume,
  onToggleMute,
  onVolumeChange,
  currentTime,
  duration,
  playbackRate,
  onCyclePlaybackRate,
  isLooping,
  onToggleLoop,
  isFullscreen,
  onToggleFullscreen,
}: PlayerControlsProps) {
  const editor = appearance === "editor";
  const surface = appearance !== "overlay";
  const neutralControl = surface
    ? "text-foreground/80 hover:bg-accent hover:text-foreground"
    : "text-white/80 hover:bg-white/10 hover:text-white";
  return (
    <div
      className={cn(
        "flex items-center justify-between",
        editor ? "gap-1 sm:gap-2" : "flex-wrap gap-2",
        surface ? "text-foreground" : "text-white",
        className,
      )}
    >
      {/* Left: Play/Pause, Volume, Time */}
      <div
        className={cn(
          "flex items-center",
          editor ? "shrink-0 gap-1" : "min-w-0 gap-1.5 sm:gap-2",
        )}
      >
        {onPreviousFrame && (
          <AppButton
            variant="ghost"
            size="icon-sm"
            disabled={disabled}
            aria-label="Previous frame"
            onClick={onPreviousFrame}
          >
            <SkipBack />
          </AppButton>
        )}
        {/* Play / Pause Toggle */}
        <button
          type="button"
          disabled={disabled}
          onClick={onTogglePlay}
          className={cn(
            "flex cursor-pointer items-center justify-center rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed",
            editor
              ? "size-7 bg-[var(--workspace-action,var(--primary))] text-[var(--workspace-action-ink,var(--primary-foreground))] hover:bg-[var(--workspace-action-hover,var(--primary))]"
              : "size-8 bg-primary text-primary-foreground shadow-md shadow-primary/20 hover:bg-primary/80",
          )}
          aria-label={isPlaying ? "Pause video" : "Play video"}
          title={isPlaying ? "Pause (Space)" : "Play (Space)"}
        >
          {isPlaying ? (
            <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
              <rect x="6" y="4" width="4" height="16" />
              <rect x="14" y="4" width="4" height="16" />
            </svg>
          ) : (
            <svg
              className="h-4 w-4 fill-current translate-x-0.5"
              viewBox="0 0 24 24"
            >
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
          )}
        </button>

        {onNextFrame && (
          <AppButton
            variant="ghost"
            size="icon-sm"
            disabled={disabled}
            aria-label="Next frame"
            onClick={onNextFrame}
          >
            <SkipForward />
          </AppButton>
        )}
        {/* Volume / Mute with Slide Out */}
        <div
          className={cn("group/vol flex items-center", editor && "relative")}
        >
          <button
            type="button"
            onClick={onToggleMute}
            className={cn(
              "flex cursor-pointer items-center justify-center rounded-lg transition-colors",
              editor ? "size-7" : "size-8",
              neutralControl,
            )}
            aria-label={isMuted ? "Unmute video" : "Mute video"}
            title={isMuted ? "Unmute (M)" : "Mute (M)"}
          >
            {isMuted || volume === 0 ? (
              <svg
                className="h-4 w-4 stroke-current fill-none stroke-[2]"
                viewBox="0 0 24 24"
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : (
              <svg
                className="h-4 w-4 stroke-current fill-none stroke-[2]"
                viewBox="0 0 24 24"
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            )}
          </button>

          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={isMuted ? 0 : volume}
            onChange={onVolumeChange}
            className={cn(
              "hidden cursor-pointer rounded-full accent-primary opacity-0 group-hover/vol:opacity-100 group-focus-within/vol:opacity-100 sm:block",
              editor
                ? "pointer-events-none absolute bottom-full left-0 z-10 h-3 w-20 bg-card group-hover/vol:pointer-events-auto group-focus-within/vol:pointer-events-auto"
                : "h-1 w-0 transition-all duration-200 group-hover/vol:w-14 group-focus-within/vol:w-14",
              surface ? "bg-muted" : "bg-white/20",
            )}
            title="Volume"
            aria-label="Video volume"
          />
        </div>

        {/* Time Stamp Display */}
        <div
          className={cn(
            "shrink-0 whitespace-nowrap font-mono text-[10px] tabular-nums sm:text-[11px]",
            surface ? "text-foreground" : "text-white/90",
          )}
        >
          <span>{formatTimestamp(currentTime)}</span>
          <span
            className={cn(
              "mx-1",
              surface ? "text-muted-foreground" : "text-white/40",
            )}
          >
            /
          </span>
          <span className={surface ? "text-muted-foreground" : "text-white/70"}>
            {formatTimestamp(duration)}
          </span>
        </div>
      </div>

      {scrubber && (
        <div className="min-w-6 flex-1 px-1 sm:px-1.5">{scrubber}</div>
      )}

      {/* Right: Playback Speed, Loop, Fullscreen */}
      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
        {!editor && actions}
        {/* Speed toggle */}
        {onCyclePlaybackRate && (
          <button
            type="button"
            onClick={onCyclePlaybackRate}
            className={cn(
              "cursor-pointer rounded-lg font-mono text-[10px] font-bold transition-colors",
              editor ? "h-7 px-1.5" : "h-8 px-2",
              neutralControl,
            )}
            title="Change Speed"
            aria-label={`Playback speed, ${playbackRate} times`}
          >
            {playbackRate}x
          </button>
        )}

        {/* Loop toggle */}
        {onToggleLoop && (
          <button
            type="button"
            onClick={onToggleLoop}
            className={cn(
              "flex cursor-pointer items-center justify-center rounded-lg transition-colors",
              editor ? "size-7" : "size-8",
              surface ? "hover:bg-accent" : "hover:bg-white/10",
              isLooping
                ? surface
                  ? "bg-primary/15 text-primary"
                  : "bg-primary/15 text-blue-300"
                : neutralControl,
            )}
            title={isLooping ? "Disable Loop (L)" : "Enable Loop (L)"}
            aria-label="Loop video"
            aria-pressed={isLooping}
          >
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path d="m17 2 4 4-4 4" />
              <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
              <path d="m7 22-4-4 4-4" />
              <path d="M21 13v1a4 4 0 0 1-4 4H3" />
            </svg>
          </button>
        )}

        {editor && actions}
        {/* Fullscreen */}
        <button
          type="button"
          onClick={onToggleFullscreen}
          className={cn(
            "flex cursor-pointer items-center justify-center rounded-lg transition-colors",
            editor ? "size-7" : "size-8",
            neutralControl,
          )}
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          title={isFullscreen ? "Exit Fullscreen (F)" : "Fullscreen (F)"}
        >
          {isFullscreen ? (
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M8 3v3a2 2 0 0 1-2 2H3" />
              <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
              <path d="M3 16h3a2 2 0 0 1 2 2v3" />
              <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
            </svg>
          ) : (
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M8 3H5a2 2 0 0 0-2 2v3" />
              <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
              <path d="M3 16v3a2 2 0 0 0 2 2h3" />
              <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}
