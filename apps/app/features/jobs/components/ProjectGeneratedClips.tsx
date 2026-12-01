"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Film,
  ListFilter,
  MoreVertical,
  Trash2,
} from "lucide-react";
import {
  AppButton,
  AppDialog,
  AppDropdown,
  AppMediaCard,
  AppSelect,
  AppViewModeToggle,
} from "@blynta/ui";
import { DropdownMenuItem } from "@blynta/ui/primitives/dropdown-menu";
import { toast } from "sonner";
import { useViewMode } from "@/features/dashboard/use-view-mode";
import { useProjectMedia } from "@/features/projects/queries";
import { clipTimeRange, formatClipTime } from "../clip-time";
import { useClipSignedUrl, useDeleteClip } from "../queries";
import { JobStatus, type Job } from "../types";
import { getClipId } from "./helpers";
import styles from "./ProjectDetails.module.css";

const sortOptions = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "timeline", label: "Source timeline" },
  { value: "longest", label: "Longest duration" },
  { value: "shortest", label: "Shortest duration" },
] as const;
type ClipSort = (typeof sortOptions)[number]["value"];

export function getReadyClips(job: Job) {
  const clips = new Map<
    string,
    {
      id: string;
      title: string;
      range: ReturnType<typeof clipTimeRange>;
      created: number;
    }
  >();
  for (const [index, clip] of (job.clips ?? []).entries()) {
    const id = getClipId(clip);
    if (!id || clip.status !== JobStatus.COMPLETED) continue;
    const highlight =
      job.highlights?.find(
        (entry) =>
          entry.startTime === clip.startTime && entry.endTime === clip.endTime,
      ) ?? job.highlights?.[index];
    clips.set(id, {
      id,
      title:
        highlight?.clipTitle?.trim() ||
        highlight?.hookText?.trim() ||
        "Clip " + (index + 1),
      range: clipTimeRange(clip.startTime, clip.endTime),
      created: Date.parse(clip.createdAt ?? ""),
    });
  }
  return Array.from(clips.values());
}
type ReadyClip = ReturnType<typeof getReadyClips>[number];

function compareClips(a: ReadyClip, b: ReadyClip, sort: ClipSort) {
  if (sort === "longest")
    return b.range.duration - a.range.duration || a.range.start - b.range.start;
  if (sort === "shortest")
    return a.range.duration - b.range.duration || a.range.start - b.range.start;
  if (sort !== "timeline") {
    const aDated = Number.isFinite(a.created);
    const bDated = Number.isFinite(b.created);
    if (aDated && bDated && a.created !== b.created)
      return sort === "newest" ? b.created - a.created : a.created - b.created;
    if (aDated !== bDated) return aDated ? -1 : 1;
  }
  return a.range.start - b.range.start;
}

export function ClipFrame({
  jobId,
  clipId,
  projectMedia = false,
  fallback,
}: {
  jobId: string;
  clipId: string;
  projectMedia?: boolean;
  fallback?: ReactNode;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const [frame, setFrame] = useState<{ url: string; ready: boolean }>();
  const media = useClipSignedUrl(jobId, clipId, {
    enabled: visible && !projectMedia,
    refetchOnWindowFocus: false,
  });
  const projectClip = useProjectMedia(jobId, clipId, visible && projectMedia);
  const mediaUrl = projectMedia ? projectClip.data?.url : media.data;

  useEffect(() => {
    const element = canvas.current;
    if (!element || visible) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "120px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [visible]);

  useEffect(() => {
    const element = canvas.current;
    if (!element || !mediaUrl || frame?.url === mediaUrl) return;
    // Render a still from the existing media URL without starting playback or reading pixels.
    const video = document.createElement("video");
    video.muted = true;
    video.preload = "metadata";
    let finished = false;

    function release() {
      window.clearTimeout(timeout);
      video.onloadedmetadata = null;
      video.onloadeddata = null;
      video.onseeked = null;
      video.onerror = null;
      video.removeAttribute("src");
      video.load();
    }

    function done(ready: boolean) {
      if (finished || !mediaUrl) return;
      finished = true;
      setFrame({ url: mediaUrl, ready });
      release();
    }

    function draw() {
      if (finished || !element || video.seeking || video.readyState < 2) return;
      const context = element.getContext("2d");
      if (!context || !video.videoWidth || !video.videoHeight)
        return done(false);
      const scale = Math.min(
        1,
        640 / Math.max(video.videoWidth, video.videoHeight),
      );
      element.width = Math.max(1, Math.round(video.videoWidth * scale));
      element.height = Math.max(1, Math.round(video.videoHeight * scale));
      element.toggleAttribute(
        "data-portrait",
        video.videoHeight > video.videoWidth,
      );
      try {
        context.drawImage(video, 0, 0, element.width, element.height);
        done(true);
      } catch {
        done(false);
      }
    }

    const timeout = window.setTimeout(() => done(false), 15_000);
    video.onloadedmetadata = () => {
      if (Number.isFinite(video.duration) && video.duration > 0)
        video.currentTime = Math.min(1.25, video.duration / 3);
    };
    video.onloadeddata = draw;
    video.onseeked = draw;
    video.onerror = () => done(false);
    video.src = mediaUrl;

    return () => {
      if (!finished) {
        finished = true;
        release();
      }
    };
  }, [mediaUrl, frame?.url]);

  const ready = frame?.url === mediaUrl && frame?.ready;
  const unavailable =
    (projectMedia ? projectClip.isError : media.isError) ||
    (frame?.url === mediaUrl && frame?.ready === false);
  return (
    <>
      {!ready &&
        (fallback ?? (
          <div className={styles.framePlaceholder} aria-hidden="true">
            <Film />
            {unavailable && <span>Preview unavailable</span>}
          </div>
        ))}
      <canvas
        ref={canvas}
        className={styles.frame}
        data-ready={ready || undefined}
        aria-hidden="true"
      />
    </>
  );
}

function ProjectClipCard({
  jobId,
  clip,
  canDelete,
  onDelete,
}: {
  jobId: string;
  clip: ReadyClip;
  canDelete: boolean;
  onDelete: () => void;
}) {
  const href =
    "/my-clips/" +
    encodeURIComponent(jobId) +
    "/clips/" +
    encodeURIComponent(clip.id);
  const duration = formatClipTime(clip.range.duration);
  return (
    <AppMediaCard
      className={"workspace-glass-card " + styles.clipCard}
      contentClassName={styles.clipCardContent}
    >
      <div className={styles.clipMedia}>
        <ClipFrame jobId={jobId} clipId={clip.id} />
        <span className={styles.duration}>{duration}</span>
      </div>
      <div className={styles.clipCopy}>
        <h3 className={styles.clipTitle}>
          <Link href={href} className={styles.clipLink} title={clip.title}>
            {clip.title}
          </Link>
        </h3>
        <p className={styles.clipRange}>
          {formatClipTime(clip.range.start)} – {formatClipTime(clip.range.end)}
        </p>
      </div>
      <span className={styles.listDuration}>{duration}</span>
      <div className={styles.clipMenu}>
        <AppDropdown
          trigger={
            <AppButton
              variant="ghost"
              size="icon"
              aria-label={"Actions for " + clip.title}
              className="size-8 text-muted-foreground"
            >
              <MoreVertical className="size-4" aria-hidden="true" />
            </AppButton>
          }
        >
          <DropdownMenuItem render={<Link href={href} />}>
            <ArrowUpRight className="size-4" aria-hidden="true" /> Open clip
            details
          </DropdownMenuItem>
          {canDelete && (
            <DropdownMenuItem variant="destructive" onClick={onDelete}>
              <Trash2 className="size-4" aria-hidden="true" /> Delete clip
            </DropdownMenuItem>
          )}
        </AppDropdown>
      </div>
    </AppMediaCard>
  );
}

export function ProjectGeneratedClips({
  jobId,
  ready,
  canDelete,
  processing,
}: {
  jobId: string;
  ready: ReadyClip[];
  canDelete: boolean;
  processing: boolean;
}) {
  const [sort, setSort] = useState<ClipSort>("newest");
  const [view, setView] = useViewMode("blynta-project-clips-view");
  const [selection, setSelection] = useState<ReadyClip>();
  const deleteClip = useDeleteClip();
  const hasDates = ready.some((clip) => Number.isFinite(clip.created));
  const effectiveSort =
    !hasDates && (sort === "newest" || sort === "oldest") ? "timeline" : sort;
  const options = hasDates
    ? [...sortOptions]
    : sortOptions.filter(
        ({ value }) => value !== "newest" && value !== "oldest",
      );
  const clips = [...ready].sort((a, b) => compareClips(a, b, effectiveSort));

  async function confirmDeletion() {
    if (!selection || !canDelete || deleteClip.isPending) return;
    try {
      await deleteClip.mutateAsync({ jobId, clipId: selection.id });
      setSelection(undefined);
      toast.success("Clip deleted successfully");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to delete clip.",
      );
    }
  }

  return (
    <section aria-labelledby="project-generated-clips">
      <div className={styles.clipsHeading}>
        <h2 id="project-generated-clips">
          Generated Clips <span>{clips.length}</span>
        </h2>
        {clips.length > 0 && (
          <div className={styles.clipControls}>
            <AppSelect
              aria-label="Sort generated clips"
              options={options}
              value={effectiveSort}
              onValueChange={(value) => setSort(value as ClipSort)}
              prefixIcon={<ListFilter aria-hidden="true" />}
              triggerClassName={"workspace-glass-control " + styles.sort}
            />
            <AppViewModeToggle
              iconOnly
              mode={view ?? "grid"}
              onChange={setView}
              className={"workspace-glass-control " + styles.switcher}
            />
          </div>
        )}
      </div>
      {clips.length ? (
        <ul
          className={styles.clipList}
          data-view={view ?? "grid"}
          aria-label="Generated clips"
        >
          {clips.map((clip) => (
            <li key={clip.id}>
              <ProjectClipCard
                jobId={jobId}
                clip={clip}
                canDelete={canDelete}
                onDelete={() => setSelection(clip)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className={"workspace-glass-panel " + styles.empty} role="status">
          <Film aria-hidden="true" />
          <p>
            {processing
              ? "Finished clips will appear here as they’re ready."
              : "No clips were generated for this project."}
          </p>
        </div>
      )}
      <AppDialog
        open={!!selection}
        onOpenChange={(open) => {
          if (!open && !deleteClip.isPending) setSelection(undefined);
        }}
        title="Delete generated clip?"
        description={
          selection
            ? "This will permanently remove “" +
              selection.title +
              "” from your project."
            : undefined
        }
        size="sm"
        dismissible={!deleteClip.isPending}
        pending={deleteClip.isPending}
        confirmation={{
          variant: "destructive",
          label: "Delete clip",
          onConfirm: confirmDeletion,
          closeOnSuccess: false,
          disabled: !canDelete,
        }}
      />
    </section>
  );
}
