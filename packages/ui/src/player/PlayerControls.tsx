"use client";

import * as React from "react";
import { AppButton } from "../components/AppButton";
import { SkipBack, SkipForward } from "lucide-react";
import { formatTimestamp } from "./formatTimestamp";
import { cn } from "../lib/utils";

export interface PlayerControlsProps {
  className?: string;
  appearance?: "overlay" | "surface";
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
  const surface = appearance === "surface";
  const neutralControl = surface
    ? "text-foreground/80 hover:bg-accent hover:text-foreground"
    : "text-white/80 hover:bg-white/10 hover:text-white";
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2",
        surface ? "text-foreground" : "text-white",
        className,
      )}
    >
      {/* Left: Play/Pause, Volume, Time */}
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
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
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md shadow-primary/20 transition-colors hover:bg-primary/80 disabled:opacity-50 disabled:cursor-not-allowed"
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
        <div className="group/vol flex items-center">
          <button
            type="button"
            onClick={onToggleMute}
            className={cn(
              "flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors",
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
              "hidden h-1 w-0 cursor-pointer rounded-full accent-primary opacity-0 transition-all duration-200 group-hover/vol:w-14 group-hover/vol:opacity-100 group-focus-within/vol:w-14 group-focus-within/vol:opacity-100 sm:block",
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

      {/* Right: Playback Speed, Loop, Fullscreen */}
      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
        {actions}
        {/* Speed toggle */}
        {onCyclePlaybackRate && (
          <button
            type="button"
            onClick={onCyclePlaybackRate}
            className={cn(
              "h-8 cursor-pointer rounded-lg px-2 font-mono text-[10px] font-bold transition-colors",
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
              "flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors",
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

        {/* Fullscreen */}
        <button
          type="button"
          onClick={onToggleFullscreen}
          className={cn(
            "flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors",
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
