"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import {
  Ellipsis,
  ExternalLink,
  FileText,
  Film,
  ListFilter,
  Play,
} from "lucide-react";
import {
  AppButton,
  AppDisclosure,
  AppDropdown,
  AppListSkeleton,
  AppMediaCard,
  AppQueryState,
  AppSelect,
  AppViewModeToggle,
} from "@blynta/ui";
import type { Project, ProjectClip } from "@blynta/api-client";
import { useRouter } from "next/navigation";
import { homeCreationHref } from "@/components/layout/routes";
import { HeroInput } from "@/features/dashboard/components/HeroInput";
import {
  formatTimestamp,
  getYouTubeThumbnail,
  platformIcon,
} from "@/features/dashboard/utils";
import { useViewMode } from "@/features/dashboard/use-view-mode";
import { formatClipTime } from "@/features/jobs/clip-time";
import { SourcePlatform } from "@/features/jobs/types";
import {
  ProjectDetailsPage,
  ProjectDetailsSkeleton,
  ProjectSourceSummary,
} from "@/features/jobs/components/ProjectDetailsContent";
import { ClipFrame } from "@/features/jobs/components/ProjectGeneratedClips";
import styles from "@/features/jobs/components/ProjectDetails.module.css";
import { ToolPanel } from "@/features/production/ToolPage";
import { clipHref, clipTitle, projectTitle } from "./presentation";
import { ProjectMedia } from "./ProjectMedia";
import { ProjectRangeEditor } from "./ProjectRangeEditor";
import { ProjectStatus, ProjectWorkProgress } from "./ProjectStatus";
import { WorkActions } from "./WorkActions";
import {
  activeProgress,
  projectKeys,
  restartOrRetryPages,
  useProject,
  useProjectClip,
  useProjectClips,
  useProjectPreview,
} from "./queries";

export function ProjectWorkspace({
  id,
  suggestionId,
}: {
  id: string;
  suggestionId?: string;
}) {
  const project = useProject(id);
  if (project.isPending) return <ProjectDetailsSkeleton />;
  return (
    <ProjectDetailsPage>
      {project.error && (
        <AppQueryState
          title={
            project.data
              ? "Project updates are unavailable"
              : "Couldn’t open this project"
          }
          description={project.error.message}
          onRetry={() => void project.refetch()}
          retrying={project.isFetching}
        />
      )}
      {project.data ? (
        <Workspace project={project.data} suggestionId={suggestionId} />
      ) : null}
    </ProjectDetailsPage>
  );
}

function Workspace({
  project,
  suggestionId,
}: {
  project: Project;
  suggestionId?: string;
}) {
  const { id, progress, source, failure, durationRange } = project;
  const router = useRouter();
  const cache = useQueryClient();
  const [selected, setSelected] = useState(suggestionId);
  const [startedExports, setStartedExports] = useState<string[]>([]);
  const [previewRequested, setPreviewRequested] = useState(false);
  const [seekRequest, setSeekRequest] = useState<{
    seconds: number;
    endSeconds?: number;
  }>();
  const canList =
    progress.stage !== "analysis" || progress.status === "completed";
  const clips = useProjectClips(id, canList, activeProgress(progress));
  const currentStage = `${progress.stage}:${progress.status}`;
  const previousStage = useRef(currentStage);
  useEffect(() => {
    if (canList && previousStage.current !== currentStage) {
      void cache.invalidateQueries({ queryKey: projectKeys.clips(id) });
    }
    previousStage.current = currentStage;
  }, [cache, canList, currentStage, id]);
  const items = canList
    ? (clips.data?.pages.flatMap(({ items }) => items) ?? [])
    : [];
  const suggestions = items.filter(
    ({ progress }) => progress.status === "suggested",
  );
  const exports = items.filter(
    ({ progress }) => progress.status !== "suggested",
  );
  const short = durationRange === "short";
  const ready = short
    ? exports.filter((clip) => clip.progress.status === "completed")
    : [];
  const remaining = short
    ? exports.filter((clip) => clip.progress.status !== "completed")
    : exports;
  const trackedExports = startedExports.filter(
    (exportId) => !exports.some(({ id }) => id === exportId),
  );
  const suggestion =
    suggestions.find(({ id }) => id === selected) ?? suggestions[0];
  const showPreview = project.actions.preview && previewRequested;
  const preview = useProjectPreview(id, showPreview);
  const sourceSeconds = preview.data?.durationSeconds ?? source.durationSeconds;
  const hasTranscript = short && progress.status === "completed";
  const thumbnail =
    source.thumbnailUrl ??
    (source.platform === "youtube"
      ? getYouTubeThumbnail(source.url, "hq")
      : null);

  function seek(seconds: number, endSeconds?: number) {
    setPreviewRequested(true);
    setSeekRequest({ seconds, endSeconds });
  }

  return (
    <>
      <ProjectSourceSummary
        title={projectTitle(project)}
        thumbnail={thumbnail}
        source={source.url}
        duration={
          sourceSeconds && sourceSeconds > 0
            ? formatTimestamp(sourceSeconds)
            : undefined
        }
        platform={
          source.platform === "youtube"
            ? "YouTube"
            : source.platform === "vimeo"
              ? "Vimeo"
              : undefined
        }
        platformMark={
          source.platform === "youtube" ? (
            platformIcon(SourcePlatform.YOUTUBE)
          ) : (
            <Film className="size-4" />
          )
        }
        uploader={source.uploader}
        createdAt={project.createdAt}
        clipCount={
          short && clips.data
            ? clips.hasNextPage
              ? `${ready.length}+`
              : ready.length
            : undefined
        }
        status={<ProjectStatus status={progress.status} />}
        actions={
          hasTranscript && (
            <AppDropdown
              trigger={
                <AppButton
                  variant="outline"
                  size="icon"
                  className="workspace-glass-control"
                  aria-label="Project actions"
                  icon={<Ellipsis aria-hidden="true" />}
                />
              }
              items={[
                {
                  label: "Open source video",
                  icon: <ExternalLink aria-hidden="true" />,
                  onClick: () => {
                    if (/^https?:\/\//i.test(source.url))
                      window.open(source.url, "_blank", "noopener,noreferrer");
                  },
                },
                {
                  label: "Open source transcript",
                  icon: <FileText aria-hidden="true" />,
                  onClick: () =>
                    router.push(`/transcription?job=${encodeURIComponent(id)}`),
                },
              ]}
            />
          )
        }
      />
      {((progress.status !== "completed" && progress.status !== "review") ||
        failure?.requiresApproval ||
        project.actions.cancel ||
        project.actions.retry) && (
        <ToolPanel title="Project status">
          <ProjectWorkProgress progress={progress} />
          {progress.status === "no_clips" && (
            <p className="text-sm text-muted-foreground">
              Processing finished. Blynta found no moments that match the
              selected duration.
            </p>
          )}
          {progress.status === "failed" && (
            <p role="alert" className="text-sm text-destructive">
              {failure?.message ??
                (failure?.code === "source_authorization_required"
                  ? "Blynta couldn’t access this video. Try another accessible source."
                  : "This project couldn’t finish processing.")}
            </p>
          )}
          {failure?.requiresApproval && (
            <AppDisclosure title="Review new credit estimate">
              <HeroInput project={project} initialDuration={durationRange} />
            </AppDisclosure>
          )}
          <WorkActions work={project} item="project" />
          {(progress.status === "no_clips" ||
            progress.status === "cancelled" ||
            (progress.status === "failed" &&
              !project.actions.retry &&
              !failure?.requiresApproval)) && (
            <AppButton
              nativeButton={false}
              role="link"
              render={<Link href={homeCreationHref} />}
              variant="outline"
              size="sm"
            >
              Create Clips
            </AppButton>
          )}
        </ToolPanel>
      )}
      {canList && clips.error && (
        <AppQueryState
          title={
            clips.data ? "Clip updates are unavailable" : "Couldn’t load clips"
          }
          description={clips.error.message}
          onRetry={() =>
            restartOrRetryPages(cache, projectKeys.clips(id), clips)
          }
          retrying={clips.isFetching}
        />
      )}
      {canList && clips.isPending && (
        <AppListSkeleton label="Loading project clips" />
      )}
      {!!suggestions.length && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <div className="grid gap-4">
            {project.actions.preview && (
              <ToolPanel title="Source video">
                <ProjectMedia
                  label="Source video preview"
                  enabled={showPreview}
                  request={() => setPreviewRequested(true)}
                  query={preview}
                  seekRequest={seekRequest}
                />
              </ToolPanel>
            )}
            {durationRange !== "short" &&
              suggestion?.actions.export &&
              sourceSeconds && (
                <ProjectRangeEditor
                  key={suggestion.id}
                  durationRange={durationRange}
                  suggestion={suggestion}
                  sourceSeconds={sourceSeconds}
                  onSeek={seek}
                  canPreview={project.actions.preview}
                  onExport={(clip) =>
                    setStartedExports((ids) => [
                      clip.id,
                      ...ids.filter((id) => id !== clip.id),
                    ])
                  }
                />
              )}
          </div>
          <ToolPanel title="Ranked suggestions">
            <ol className="divide-y">
              {suggestions.map((item, index) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="grid w-full grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-md border-l-2 border-transparent px-3 py-3 text-left hover:bg-muted aria-pressed:border-primary aria-pressed:bg-selected"
                    aria-pressed={suggestion?.id === item.id}
                    onClick={() => {
                      setSelected(item.id);
                      if (project.actions.preview)
                        seek(item.startTime, item.endTime);
                    }}
                  >
                    <span className="grid size-7 place-items-center rounded-md border bg-card font-mono text-xs text-primary">
                      {index + 1}
                    </span>
                    <span>
                      <span className="block text-sm font-semibold">
                        {clipTitle(item)}
                      </span>
                      {item.metadata.summary && (
                        <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                          {item.metadata.summary}
                        </span>
                      )}
                      <span className="mt-2 flex items-center gap-2 font-mono text-xs text-primary">
                        {project.actions.preview && (
                          <Play className="size-3" aria-hidden="true" />
                        )}
                        {formatTimestamp(item.startTime)}–
                        {formatTimestamp(item.endTime)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </ToolPanel>
        </div>
      )}
      {ready.length > 0 && <GeneratedClips projectId={id} clips={ready} />}
      {(remaining.length > 0 || trackedExports.length > 0) && (
        <ToolPanel title={short ? "Clip processing" : "Exports"}>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {trackedExports.map((clipId) => (
              <TrackedExportCard
                key={clipId}
                projectId={id}
                clipId={clipId}
                suggestions={suggestions}
              />
            ))}
            {remaining.map((clip) => (
              <ExportCard
                key={clip.id}
                clip={clip}
                origin={suggestions.find(({ id }) => id === clip.originClipId)}
              />
            ))}
          </ul>
        </ToolPanel>
      )}
      {clips.hasNextPage && (
        <AppButton
          className="self-center"
          variant="outline"
          disabled={clips.isFetching}
          isLoading={clips.isFetchingNextPage}
          onClick={() => void clips.fetchNextPage({ cancelRefetch: false })}
        >
          Load more clips
        </AppButton>
      )}
    </>
  );
}

const clipSortOptions = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "timeline", label: "Source timeline" },
  { value: "longest", label: "Longest duration" },
  { value: "shortest", label: "Shortest duration" },
];

function GeneratedClips({
  projectId,
  clips,
}: {
  projectId: string;
  clips: ProjectClip[];
}) {
  const [savedView, setView] = useViewMode("blynta-project-clips-view");
  const view = savedView ?? "grid";
  const [sort, setSort] = useState("newest");
  const sorted = [...clips].sort((a, b) => {
    const time = a.startTime - b.startTime;
    const length = a.durationSeconds - b.durationSeconds;
    const created =
      Date.parse(a.createdAt ?? "") - Date.parse(b.createdAt ?? "");
    switch (sort) {
      case "longest":
        return -length || time;
      case "shortest":
        return length || time;
      case "timeline":
        return time;
      case "oldest":
        return created || time;
      default:
        return -created || time;
    }
  });
  return (
    <section aria-labelledby="generated-clips-heading">
      <div className={styles.clipsHeading}>
        <h2 id="generated-clips-heading">
          Generated Clips <span>{clips.length}</span>
        </h2>
        <div className={styles.clipControls}>
          <AppSelect
            aria-label="Sort generated clips"
            value={sort}
            onValueChange={setSort}
            options={clipSortOptions}
            prefixIcon={<ListFilter aria-hidden="true" />}
            triggerClassName={`workspace-glass-control ${styles.sort}`}
          />
          <AppViewModeToggle
            iconOnly
            mode={view}
            onChange={setView}
            className={`workspace-glass-control ${styles.switcher}`}
          />
        </div>
      </div>
      <ul
        className={styles.clipList}
        data-view={view}
        aria-label="Generated clips"
      >
        {sorted.map((clip) => {
          const title = clipTitle(clip);
          const duration = formatClipTime(clip.durationSeconds);
          return (
            <li key={clip.id}>
              <AppMediaCard
                className={`workspace-glass-card ${styles.clipCard}`}
                contentClassName={styles.clipCardContent}
              >
                <div className={styles.clipMedia}>
                  {clip.actions.download ? (
                    <ClipFrame
                      jobId={projectId}
                      clipId={clip.id}
                      projectMedia
                    />
                  ) : (
                    <Film
                      className="size-5 text-muted-foreground"
                      aria-hidden="true"
                    />
                  )}
                  <span className={styles.duration}>{duration}</span>
                </div>
                <div className={styles.clipCopy}>
                  <h3 className={styles.clipTitle}>
                    <Link
                      href={clipHref(projectId, clip.id)}
                      className={styles.clipLink}
                      title={title}
                    >
                      {title}
                    </Link>
                  </h3>
                  <p className={styles.clipRange}>
                    {formatClipTime(clip.startTime)} –{" "}
                    {formatClipTime(clip.endTime)}
                  </p>
                </div>
                <span className={styles.listDuration}>{duration}</span>
              </AppMediaCard>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function TrackedExportCard({
  projectId,
  clipId,
  suggestions,
}: {
  projectId: string;
  clipId: string;
  suggestions: ProjectClip[];
}) {
  const query = useProjectClip(projectId, clipId);
  const clip = query.data;
  return clip ? (
    <ExportCard
      clip={clip}
      origin={suggestions.find(({ id }) => id === clip.originClipId)}
    />
  ) : (
    <li>
      {query.error ? (
        <AppQueryState
          title="Export couldn’t load"
          description={query.error.message}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <AppListSkeleton label="Loading export" />
      )}
    </li>
  );
}

function ExportCard({
  clip,
  origin,
}: {
  clip: ProjectClip;
  origin?: ProjectClip;
}) {
  const title = origin ? clipTitle(origin) : clipTitle(clip);
  return (
    <li className="grid content-start gap-3 rounded-lg border bg-background p-4">
      <div className="flex min-w-0 items-start gap-2">
        <Film
          className="mt-0.5 size-4 shrink-0 text-primary"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <h3 className="wrap-break-word text-sm font-semibold">{title}</h3>
          <p className="text-xs text-muted-foreground">
            {formatTimestamp(clip.startTime)}–{formatTimestamp(clip.endTime)}
          </p>
        </div>
      </div>
      <ProjectWorkProgress progress={clip.progress} />
      {clip.failure && (
        <p role="alert" className="text-sm text-destructive">
          {clip.failure.message ?? "This clip couldn’t be rendered."}
        </p>
      )}
      <div className="flex flex-wrap items-start gap-2">
        <AppButton
          size="sm"
          variant="outline"
          nativeButton={false}
          role="link"
          render={<Link href={clipHref(clip.projectId, clip.id)} />}
        >
          Open clip
        </AppButton>
      </div>
    </li>
  );
}
