"use client";

import { useEffect, useRef, useState } from "react";
import { AppButton, AppFileInput } from "@blynta/ui";
import { Film, FolderOpen, X } from "lucide-react";
import styles from "./CaptionSourcePreview.module.css";

export function CaptionSourcePreview({ active = true }: { active?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const chooser = useRef<HTMLButtonElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const [source, setSource] = useState<{ url: string; name: string }>();
  const [error, setError] = useState<string>();
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!source) return;
    return () => URL.revokeObjectURL(source.url);
  }, [source]);

  useEffect(() => {
    if (!active) player.current?.pause();
  }, [active]);

  function choose(file?: File) {
    if (!file) return;
    const isVideo =
      file.type.startsWith("video/") ||
      ((!file.type || file.type === "application/octet-stream") &&
        /\.(mp4|webm|mov|m4v|ogv|mkv|avi)$/i.test(file.name));
    if (!isVideo || file.size === 0) {
      setError("Choose a video file that isn’t empty.");
      return;
    }
    setError(undefined);
    setSource({ url: URL.createObjectURL(file), name: file.name });
  }

  function remove() {
    setSource(undefined);
    setError(undefined);
    chooser.current?.focus();
  }

  return (
    <div className={styles.preview}>
      <div
        className={`workspace-glass-control ${styles.source}`}
        data-dragging={dragging || undefined}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
          setDragging(true);
        }}
        onDragLeave={(event) => {
          if (
            !(event.relatedTarget instanceof Node) ||
            !event.currentTarget.contains(event.relatedTarget)
          )
            setDragging(false);
        }}
        onDrop={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          setDragging(false);
          if (event.dataTransfer.files.length !== 1) {
            setError("Choose one video to preview.");
            return;
          }
          choose(event.dataTransfer.files[0]);
        }}
      >
        <div className={styles.filename}>
          <Film className="size-5 shrink-0" aria-hidden="true" />
          <span
            className={source ? "truncate" : "text-muted-foreground"}
            title={source?.name}
          >
            {source ? source.name : "Drop a video here to preview it"}
          </span>
        </div>
        <div className={styles.actions}>
          <AppFileInput
            ref={input}
            label="Video for local preview"
            accept="video/*"
            onFile={choose}
          />
          {source && (
            <AppButton
              variant="ghost"
              size="icon"
              aria-label="Remove video"
              icon={<X aria-hidden="true" />}
              onClick={remove}
            />
          )}
          <AppButton
            ref={chooser}
            variant="outline"
            size="sm"
            className="workspace-glass-control"
            icon={<FolderOpen aria-hidden="true" />}
            onClick={() => input.current?.click()}
          >
            {source ? "Replace video" : "Choose video"}
          </AppButton>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {source && (
        <video
          ref={player}
          controls
          playsInline
          preload="metadata"
          aria-label="Local video preview"
          className={styles.video}
          src={source.url}
          onError={() =>
            setError(
              "This video cannot play in your browser. Choose another file.",
            )
          }
        />
      )}
    </div>
  );
}
