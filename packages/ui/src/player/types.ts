export interface PlayerMenuActions {
  onDownloadTranscript?: () => void;
  onDownloadSubtitles?: () => void;
  onDeleteClip?: () => void;
  hasTranscript?: boolean;
}

export interface StudioVideoPlayerProps extends PlayerMenuActions {
  /** Called when a signed source fails; the owner may refresh it. */
  onError?: () => void;
  onRetryPlayback?: () => void;
  onDurationChange?: (duration: number) => void;
  onCurrentTimeChange?: (seconds: number) => void;
  /** WebVTT subtitles that are separate from the rendered picture. */
  captionsUrl?: string;
  pausePlayback?: boolean;
  ariaLabel?: string;
  src: string;
  poster?: string;
  autoPlay?: boolean;
  className?: string;
  badgeText?: string;
  /** Fit natural media dimensions to the surrounding stage, with controls below the image. */
  dockedControls?: boolean;
  /** Fill an editor pane with centered, contained media and full-width docked controls. */
  fillWorkspace?: boolean;
  preventUpscaling?: boolean;
  /** Use compact, single-row playback controls in the editing workspace. */
  editorControls?: boolean;
  showTopBar?: boolean;
  optionsInControls?: boolean;
  seekRequest?: { seconds: number; endSeconds?: number };
}

export interface ClipMediaStageProps extends PlayerMenuActions {
  src: string;
  poster?: string;
  autoPlay?: boolean;
  className?: string;
  /** Small badge shown on the media area, e.g. "9:16". */
  badgeText?: string;
  /** Refetches the clip source after the video element failed to load it. */
  onRetry?: () => void;
  /** Download fallback shown when the stream cannot be played. */
  onDownload?: () => void;
  isDownloading?: boolean;
}
