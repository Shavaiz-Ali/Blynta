"use client";

import * as React from "react";
import { Captions } from "lucide-react";
import { StudioVideoPlayerProps } from "./types";
import { PlayerTopBar } from "./PlayerTopBar";
import { PlayerOverlay } from "./PlayerOverlay";
import { PlayerScrubber } from "./PlayerScrubber";
import { PlayerControls } from "./PlayerControls";
import { PlayerMenuDropdown } from "./PlayerMenuDropdown";
import { useVideoPlayback } from "./useVideoPlayback";
import { AppButton } from "../components/AppButton";
import { cn } from "../lib/utils";

export function StudioVideoPlayer({
  src,
  onError,
  onRetryPlayback,
  onDurationChange,
  onCurrentTimeChange,
  captionsUrl,
  pausePlayback = false,
  ariaLabel = "Video preview",
  poster,
  autoPlay = false,
  className,
  badgeText = "9:16 Shorts",
  dockedControls = false,
  fillWorkspace = false,
  preventUpscaling = false,
  editorControls = false,
  showTopBar = true,
  optionsInControls = false,
  seekRequest,
  onDownloadTranscript,
  onDownloadSubtitles,
  onDeleteClip,
  hasTranscript = true,
}: StudioVideoPlayerProps) {
  const [loading, setLoading] = React.useState(true);
  const [failed, setFailed] = React.useState(false);
  const [showCaptions, setShowCaptions] = React.useState(true);
  const captionsRef = React.useRef<HTMLTrackElement>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const controlsRef = React.useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = React.useState(9 / 16);
  const [fittedWidth, setFittedWidth] = React.useState<number>();
  const player = useVideoPlayback({ containerRef, videoRef }, { autoPlay });
  const previewEnd = React.useRef<number>(undefined);
  React.useEffect(() => {
    if (pausePlayback) videoRef.current?.pause();
  }, [pausePlayback, src]);
  React.useEffect(() => {
    const track = captionsRef.current?.track;
    if (track) track.mode = showCaptions ? "showing" : "disabled";
  }, [captionsUrl, showCaptions]);
  React.useEffect(() => {
    const video = videoRef.current;
    if (seekRequest && video && video.readyState >= 1) {
      video.currentTime = Math.min(seekRequest.seconds, video.duration);
      previewEnd.current = seekRequest.endSeconds;
      if (seekRequest.endSeconds !== undefined)
        void video.play().catch(() => {});
    }
  }, [seekRequest]);
  React.useEffect(() => {
    if (!dockedControls || fillWorkspace || player.isFullscreen) return;
    const parent = containerRef.current?.parentElement;
    if (!parent) return;
    const fit = () => {
      const style = getComputedStyle(parent);
      const width =
        parent.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);
      const height =
        parent.clientHeight -
        parseFloat(style.paddingTop) -
        parseFloat(style.paddingBottom);
      const controls = controlsRef.current?.offsetHeight || 80;
      setFittedWidth(
        Math.max(0, Math.min(width, Math.max(0, height - controls) * ratio)),
      );
    };
    const observer = new ResizeObserver(fit);
    observer.observe(parent);
    if (controlsRef.current) observer.observe(controlsRef.current);
    fit();
    return () => observer.disconnect();
  }, [dockedControls, fillWorkspace, ratio, player.isFullscreen]);

  const scrubber = (
    <PlayerScrubber
      appearance={
        editorControls ? "editor" : dockedControls ? "surface" : "overlay"
      }
      duration={player.duration}
      currentTime={player.currentTime}
      bufferedEnd={player.bufferedEnd}
      onSeek={player.seekTo}
      onScrubbingChange={player.setIsScrubbing}
    />
  );
  return (
    <div
      ref={containerRef}
      tabIndex={0}
      role="region"
      aria-label={ariaLabel}
      data-controls-layout={
        editorControls ? "editor" : dockedControls ? "docked" : "overlay"
      }
      style={
        dockedControls && !fillWorkspace && !player.isFullscreen
          ? { width: fittedWidth }
          : undefined
      }
      onMouseMove={player.handleStageMouseMove}
      onMouseEnter={player.handleStageMouseEnter}
      onMouseLeave={player.handleStageMouseLeave}
      className={cn(
        "relative select-none aspect-[9/16] w-full rounded-lg bg-black border border-border shadow-md overflow-hidden group flex items-center justify-center",
        player.isFullscreen &&
          "max-w-none w-full h-full rounded-none border-none aspect-auto",
        className,
        dockedControls &&
          "flex-col aspect-auto h-auto w-full bg-transparent border-border shadow-none",
        dockedControls && player.isFullscreen && "h-full w-full",
        dockedControls &&
          fillWorkspace &&
          "h-full w-full rounded-none border-0",
        editorControls && "isolate",
      )}
    >
      <div
        data-player-stage={editorControls || undefined}
        className={
          dockedControls ? "relative w-full min-h-0 bg-black" : "contents"
        }
        style={
          dockedControls
            ? {
                aspectRatio:
                  player.isFullscreen || fillWorkspace ? undefined : ratio,
                flex: player.isFullscreen || fillWorkspace ? 1 : undefined,
              }
            : undefined
        }
      >
        <video
          ref={videoRef}
          src={src}
          onLoadStart={() => {
            setLoading(true);
            setFailed(false);
          }}
          onDurationChange={(event) => {
            const duration = event.currentTarget.duration;
            if (Number.isFinite(duration)) onDurationChange?.(duration);
          }}
          onLoadedData={() => setLoading(false)}
          onError={() => {
            setLoading(false);
            setFailed(true);
            onError?.();
          }}
          poster={poster}
          autoPlay={autoPlay}
          loop={player.isLooping}
          playsInline
          preload="metadata"
          onClick={player.togglePlay}
          {...player.videoProps}
          onTimeUpdate={(event) => {
            const video = event.currentTarget;
            if (
              previewEnd.current !== undefined &&
              video.currentTime >= previewEnd.current
            ) {
              previewEnd.current = undefined;
              video.pause();
            }
            player.videoProps.onTimeUpdate();
            onCurrentTimeChange?.(video.currentTime);
          }}
          onLoadedMetadata={(event) => {
            player.videoProps.onLoadedMetadata();
            const video = event.currentTarget;
            if (seekRequest) {
              video.currentTime = Math.min(seekRequest.seconds, video.duration);
              previewEnd.current = seekRequest.endSeconds;
              if (seekRequest.endSeconds !== undefined)
                void video.play().catch(() => {});
            }
            if (video.videoWidth && video.videoHeight)
              setRatio(video.videoWidth / video.videoHeight);
            onCurrentTimeChange?.(video.currentTime);
          }}
          className={cn(
            "w-full h-full cursor-pointer transition-transform duration-300",
            preventUpscaling ? "object-scale-down" : "object-contain",
            player.isFullscreen ? "max-h-screen" : "h-full",
          )}
        >
          {captionsUrl && (
            <track
              ref={captionsRef}
              src={captionsUrl}
              kind="captions"
              label="Edited captions"
            />
          )}
        </video>

        {/* Buffering & Center Ripple / Play Overlay */}
        {failed ? (
          <div
            role="alert"
            className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-black/80 p-4 text-center text-sm text-white"
          >
            <p>Video couldn’t be played.</p>
            <AppButton
              variant="secondary"
              size="sm"
              onClick={() => {
                setFailed(false);
                setLoading(true);
                videoRef.current?.load();
                onRetryPlayback?.();
              }}
            >
              Retry playback
            </AppButton>
          </div>
        ) : (
          <PlayerOverlay
            isBuffering={player.isBuffering || loading}
            centerAnimation={player.centerAnimation}
            isPlaying={player.isPlaying}
            onTogglePlay={player.togglePlay}
            showPlayOverlay={!editorControls}
          />
        )}

        {/* Top Bar with Badge, Loop indicator, and Top-Right Dropdown Menu */}
        {showTopBar && (
          <PlayerTopBar
            badgeText={badgeText}
            isLooping={player.isLooping}
            showControls={player.showControls}
            isPlaying={player.isPlaying}
            onDownloadTranscript={onDownloadTranscript}
            onDownloadSubtitles={onDownloadSubtitles}
            onDeleteClip={onDeleteClip}
            hasTranscript={hasTranscript}
          />
        )}
      </div>

      {/* Bottom Floating Controls Bar */}
      <div
        data-player-controls={editorControls || undefined}
        ref={controlsRef}
        className={
          editorControls
            ? "relative z-20 w-full shrink-0 border-t border-border bg-card px-2 py-1 sm:px-2.5"
            : cn(
                "absolute bottom-0 inset-x-0 pt-10 pb-3 px-3.5 bg-gradient-to-t from-black/95 via-black/70 to-transparent z-20 flex flex-col gap-2 transition-all duration-300 pointer-events-auto",
                player.showControls || !player.isPlaying
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-2 pointer-events-none",
                dockedControls &&
                  "static shrink-0 w-full min-h-20 border-t border-border bg-card bg-none p-3 text-foreground opacity-100 translate-y-0 pointer-events-auto",
              )
        }
      >
        {!editorControls && scrubber}

        <PlayerControls
          appearance={
            editorControls ? "editor" : dockedControls ? "surface" : "overlay"
          }
          scrubber={editorControls ? scrubber : undefined}
          actions={
            <>
              {captionsUrl && (
                <AppButton
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Captions"
                  aria-pressed={showCaptions}
                  onClick={() => setShowCaptions(!showCaptions)}
                >
                  <Captions aria-hidden="true" />
                </AppButton>
              )}
              {optionsInControls && (
                <PlayerMenuDropdown
                  hasTranscript={hasTranscript}
                  onDownloadTranscript={onDownloadTranscript}
                  onDownloadSubtitles={onDownloadSubtitles}
                  onDeleteClip={onDeleteClip}
                />
              )}
            </>
          }
          isPlaying={player.isPlaying}
          onTogglePlay={player.togglePlay}
          isMuted={player.isMuted}
          volume={player.volume}
          onToggleMute={player.toggleMute}
          onVolumeChange={player.handleVolumeChange}
          currentTime={player.currentTime}
          duration={player.duration}
          playbackRate={player.playbackRate}
          onCyclePlaybackRate={player.cyclePlaybackRate}
          isLooping={player.isLooping}
          onToggleLoop={player.toggleLoop}
          isFullscreen={player.isFullscreen}
          onToggleFullscreen={player.toggleFullscreen}
        />
      </div>
    </div>
  );
}
