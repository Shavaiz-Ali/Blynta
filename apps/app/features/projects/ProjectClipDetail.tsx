"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppButton, AppDialog, AppQueryState, AppSpinner } from "@blynta/ui";
import { toast } from "@blynta/ui/primitives/sonner";
import { Sparkles } from "lucide-react";
import type { Project, ProjectClip } from "@blynta/api-client";
import { ApiError, projectsApi } from "@/config/axiosClient";
import { useCurrentUser } from "@/features/auth/queries";
import { formatTimestamp } from "@/features/dashboard/utils";
import { useDeleteClip, useJob } from "@/features/jobs/queries";
import { ClipDetailsSkeleton } from "@/features/jobs/components/ClipDetailsSkeleton";
import {
  AIInsights,
  ClipHeader,
  ClipPreview,
  PublishingPackage,
  VideoWorkspaceDialog,
} from "@/features/jobs/components/clip-detail";
import { EditInStudioButton } from "@/features/jobs/components/clip-detail/EditInStudioButton";
import styles from "@/features/jobs/components/clip-detail/ClipDetails.module.css";
import { ScheduleDialog } from "@/features/jobs/components/ScheduleDialog";
import {
  TranscriptDialog,
  downloadTranscriptAsSrt,
  downloadTranscriptAsTxt,
} from "@/features/jobs/components/TranscriptDialog";
import { ShareDialog } from "@/features/shares";
import { PublishToYouTubeDialog } from "@/features/youtube";
import { clipHref, clipTitle, projectHref, projectTitle } from "./presentation";
import { useMediaRefresh, useProjectDownload } from "./ProjectMedia";
import { ProjectWorkProgress } from "./ProjectStatus";
import { WorkActions } from "./WorkActions";
import {
  activeProgress,
  refreshProject,
  useProject,
  useProjectClip,
  useProjectMedia,
} from "./queries";

export function ProjectClipDetail({
  id,
  clipId,
}: {
  id: string;
  clipId: string;
}) {
  const project = useProject(id);
  const clip = useProjectClip(id, clipId);
  const error = clip.error ?? project.error;
  return (
    <>
      {error && (
        <AppQueryState
          title={
            project.data && clip.data
              ? "Clip updates are unavailable"
              : "Couldn’t open this clip"
          }
          description={error.message}
          onRetry={() => {
            void project.refetch();
            void clip.refetch();
          }}
          retrying={project.isFetching || clip.isFetching}
        >
          <Link
            className="text-sm text-primary hover:underline"
            href={projectHref(id)}
          >
            Back to project
          </Link>
        </AppQueryState>
      )}
      {project.data && clip.data ? (
        <ClipDetails project={project.data} clip={clip.data} />
      ) : (
        !error && <ClipDetailsSkeleton />
      )}
    </>
  );
}

function ClipDetails({
  project,
  clip,
}: {
  project: Project;
  clip: ProjectClip;
}) {
  const router = useRouter();
  const cache = useQueryClient();
  const profile = useCurrentUser();
  const [dialog, setDialog] = useState<
    "share" | "publish" | "schedule" | "transcript" | "player" | "delete"
  >();
  const { id, originClipId, metadata, progress, startTime, endTime } = clip;
  const projectId = project.id;
  const short = project.durationRange === "short";
  const delivered = progress.status === "completed" && clip.actions.download;
  const integrate = short && delivered;
  const title = clipTitle(clip);
  const sourceHref = projectHref(projectId);
  const media = useProjectMedia(projectId, id, delivered);
  const refresh = useMediaRefresh(media);
  const download = useProjectDownload(projectId, id, short);
  const deleteClip = useDeleteClip();
  const transcript = useJob(
    integrate && dialog === "transcript" ? projectId : "",
  );
  const sourceTranscript = transcript.data?.transcript;
  const close = () => setDialog(undefined);
  const description = metadata.summary ?? "";
  const keywords = [
    ...new Set(
      [...(project.source.keywords?.split(",") ?? []), ...metadata.tags]
        .map((tag) => tag.trim().replace(/^#/, ""))
        .filter(Boolean),
    ),
  ];
  const hashtags = [
    ...new Set(
      [
        ...project.source.hashtags,
        ...metadata.tags.filter((tag) => tag.startsWith("#")),
      ]
        .map((tag) => tag.trim())
        .filter(Boolean)
        .map((tag) => (tag.startsWith("#") ? tag : "#" + tag)),
    ),
  ];
  const duration = formatTimestamp(
    clip.media?.durationSeconds ?? clip.durationSeconds,
  );
  const position = `${duration} · ${clip.captions ? "With captions" : "Without captions"}`;
  const preview = {
    title,
    videoSrc: delivered ? media.data?.url : undefined,
    loading: delivered && media.isFetching && !media.data,
    error: delivered && !!media.error,
    failed: progress.status === "failed" || progress.status === "cancelled",
    pending: activeProgress(progress),
    hasTranscript: !!sourceTranscript?.length,
    onRetry: refresh.retry,
    onError: refresh.onError,
    onDownloadTranscript: () => {
      if (sourceTranscript?.length)
        downloadTranscriptAsTxt(sourceTranscript, `clip-${id}.txt`);
    },
    onDownloadSubtitles: () => {
      if (sourceTranscript?.length)
        downloadTranscriptAsSrt(sourceTranscript, `clip-${id}.srt`);
    },
  };

  async function remove() {
    try {
      await deleteClip.mutateAsync({ jobId: projectId, clipId: id });
      refreshProject(cache, projectId);
      toast.success("Clip deleted.");
      router.push(sourceHref);
    } catch {
      // The confirmation displays the mutation error.
    }
  }

  return (
    <div data-workspace-clip="" className={styles.page}>
      <ClipHeader
        studioAction={
          integrate && (
            <>
              <AppButton
                size="sm"
                nativeButton={false}
                role="link"
                render={
                  <Link
                    href={`/studio/${encodeURIComponent(id)}?jobId=${encodeURIComponent(projectId)}`}
                  />
                }
                icon={<Sparkles aria-hidden="true" />}
              >
                Edit with AI
              </AppButton>
              <EditInStudioButton
                jobId={projectId}
                clipId={id}
                className="workspace-glass-control"
              />
            </>
          )
        }
        backHref={sourceHref}
        title={title}
        position={position}
        onDownload={delivered ? () => void download.download() : undefined}
        isDownloading={download.busy}
        onShare={integrate ? () => setDialog("share") : undefined}
        onPublishYouTube={integrate ? () => setDialog("publish") : undefined}
        onSchedule={integrate ? () => setDialog("schedule") : undefined}
        hasTranscript={integrate}
        onOpenTranscript={() => setDialog("transcript")}
        sourceUrl={project.source.url}
        onDelete={
          short && !activeProgress(project.progress)
            ? () => {
                deleteClip.reset();
                setDialog("delete");
              }
            : undefined
        }
      />
      {download.error && (
        <p role="alert" className="text-sm text-destructive">
          {download.error}
        </p>
      )}
      <div className={styles.mainGrid}>
        {delivered && (
          <ClipPreview {...preview} pausePlayback={dialog === "player"} />
        )}
        <section
          className={`workspace-glass-panel ${styles.panel} ${styles.overview} space-y-3`}
          aria-label="Clip details"
        >
          <h1 className={styles.clipTitle}>{title}</h1>
          <ProjectWorkProgress progress={progress} />
          {clip.failure && (
            <p role="alert" className="text-sm text-destructive">
              {clip.failure.message ?? "This clip couldn’t be rendered."}
            </p>
          )}
          {description && (
            <p className="text-sm text-muted-foreground">{description}</p>
          )}
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Source</dt>
            <dd>
              <Link href={sourceHref} className="hover:underline">
                {projectTitle(project)}
              </Link>
            </dd>
            <dt className="text-muted-foreground">Range</dt>
            <dd className="tabular-nums">
              {formatTimestamp(startTime)}–{formatTimestamp(endTime)}
            </dd>
            <dt className="text-muted-foreground">Duration</dt>
            <dd>{duration}</dd>
            {clip.captions !== null && (
              <>
                <dt className="text-muted-foreground">Captions</dt>
                <dd>{clip.captions ? "Burned in" : "Off"}</dd>
              </>
            )}
            {originClipId && (
              <>
                <dt className="text-muted-foreground">Suggestion</dt>
                <dd>
                  <Link
                    className="hover:underline"
                    href={clipHref(projectId, originClipId)}
                  >
                    {metadata.title ?? "Original suggestion"}
                  </Link>
                </dd>
              </>
            )}
          </dl>
          <WorkActions work={clip} item={originClipId ? "export" : "clip"} />
          {clip.actions.export && (
            <AppButton
              size="sm"
              nativeButton={false}
              role="link"
              variant="outline"
              render={
                <Link
                  href={`${sourceHref}?suggestion=${encodeURIComponent(id)}`}
                />
              }
            >
              Review export range
            </AppButton>
          )}
          {delivered && (
            <AppButton
              variant="outline"
              size="sm"
              onClick={() => setDialog("player")}
            >
              Open player
            </AppButton>
          )}
        </section>
      </div>

      {integrate && (
        <div className={styles.supportGrid}>
          <AIInsights
            highlight={{
              startTime,
              endTime,
              reason: metadata.reason ?? undefined,
              hookText: metadata.hookText ?? undefined,
            }}
            plan={profile.data?.plan}
            onSchedule={() => setDialog("schedule")}
          />
          <PublishingPackage
            title={metadata.title ?? ""}
            description={description}
            keywords={keywords}
            hashtags={hashtags}
          />
        </div>
      )}

      {dialog === "player" && (
        <VideoWorkspaceDialog
          open
          onOpenChange={close}
          context={position}
          preview={preview}
          isDownloading={download.busy}
          onDownload={() => void download.download()}
        />
      )}
      {dialog === "share" && (
        <ShareDialog
          open
          onOpenChange={close}
          jobId={projectId}
          clipId={id}
          clipTitle={title}
        />
      )}
      {dialog === "publish" && (
        <PublishToYouTubeDialog
          open
          onOpenChange={close}
          jobId={projectId}
          clipId={id}
          clipTitle={title}
          defaultDescription={description}
          defaultTags={keywords}
          defaultHashtags={hashtags}
        />
      )}
      {dialog === "schedule" && (
        <ScheduleDialog
          open
          onOpenChange={close}
          jobId={projectId}
          clipId={id}
          clipTitle={title}
          clipDescription={
            description || project.source.description || undefined
          }
        />
      )}
      {dialog === "transcript" &&
        (sourceTranscript?.length ? (
          <TranscriptDialog
            open
            onOpenChange={close}
            transcript={sourceTranscript}
            jobId={projectId}
            jobTitle={projectTitle(project)}
            activeRange={{ startTime, endTime }}
          />
        ) : (
          <AppDialog open onOpenChange={close} title="Source transcript">
            {transcript.isPending ? (
              <p role="status" className="flex items-center gap-2">
                <AppSpinner size="sm" /> Loading transcript…
              </p>
            ) : (
              <AppQueryState
                title={
                  transcript.error
                    ? "Transcript couldn’t load"
                    : "Transcript unavailable"
                }
                description={
                  transcript.error?.message ??
                  "This source has no saved transcript."
                }
                onRetry={
                  transcript.error ? () => void transcript.refetch() : undefined
                }
              />
            )}
          </AppDialog>
        ))}
      {dialog === "delete" && (
        <AppDialog
          open
          onOpenChange={(open) => {
            if (!open && !deleteClip.isPending) close();
          }}
          title="Delete this clip?"
          description="This will permanently remove the clip from your workspace."
          pending={deleteClip.isPending}
          footer={
            <>
              <AppButton
                variant="outline"
                disabled={deleteClip.isPending}
                onClick={close}
              >
                Cancel
              </AppButton>
              <AppButton
                variant="destructive"
                isLoading={deleteClip.isPending}
                disabled={deleteClip.isPending}
                onClick={() => void remove()}
              >
                Delete clip
              </AppButton>
            </>
          }
        >
          {deleteClip.error && (
            <p role="alert" className="text-sm text-destructive">
              {deleteClip.error.message}
            </p>
          )}
        </AppDialog>
      )}
    </div>
  );
}

export function LegacyClipIndex({ id, index }: { id: string; index: number }) {
  const router = useRouter();
  const clip = useQuery({
    queryKey: ["projects", "legacy-clip-index", id, index],
    queryFn: async ({ signal }) => {
      let remaining = index;
      let after: string | undefined;
      do {
        const page = await projectsApi.clips(id, { limit: 50, after }, signal);
        if (remaining < page.items.length) return page.items[remaining].id;
        remaining -= page.items.length;
        after = page.nextCursor ?? undefined;
      } while (after);
      throw new ApiError(
        "This project has no clip at that position.",
        "NOT_FOUND",
        404,
      );
    },
    retry: false,
  });
  useEffect(() => {
    if (clip.data) router.replace(clipHref(id, clip.data));
  }, [clip.data, id, router]);
  return clip.error ? (
    <AppQueryState
      title="Couldn’t open this clip"
      description={clip.error.message}
      onRetry={() => void clip.refetch()}
    >
      <Link
        href={projectHref(id)}
        className="text-sm text-primary hover:underline"
      >
        Back to project
      </Link>
    </AppQueryState>
  ) : (
    <ClipDetailsSkeleton />
  );
}
