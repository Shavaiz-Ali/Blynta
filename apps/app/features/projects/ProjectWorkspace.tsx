"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, FileText, Film, Play } from "lucide-react";
import {
  AppButton,
  AppDisclosure,
  AppListSkeleton,
  AppQueryState,
} from "@blynta/ui";
import type { Project, ProjectClip } from "@blynta/api-client";
import { PageContent } from "@/components/layout/PageContent";
import { PageHeading } from "@/components/layout/PageHeading";
import { homeCreationHref } from "@/components/layout/routes";
import { HeroInput } from "@/features/dashboard/components/HeroInput";
import { formatTimestamp } from "@/features/dashboard/utils";
import { ToolPanel } from "@/features/production/ToolPage";
import {
  clipHref,
  clipTitle,
  durationLabels,
  projectTitle,
} from "./presentation";
import { ProjectDownload, ProjectMedia } from "./ProjectMedia";
import { ProjectRangeEditor } from "./ProjectRangeEditor";
import { ProjectWorkProgress } from "./ProjectStatus";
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
  return (
    <PageContent>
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
      ) : project.isPending ? (
        <AppListSkeleton label="Loading project" />
      ) : null}
    </PageContent>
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
  const trackedExports = startedExports.filter(
    (exportId) => !exports.some(({ id }) => id === exportId),
  );
  const suggestion =
    suggestions.find(({ id }) => id === selected) ?? suggestions[0];
  const showPreview = project.actions.preview && previewRequested;
  const preview = useProjectPreview(id, showPreview);
  const sourceSeconds = preview.data?.durationSeconds ?? source.durationSeconds;

  function seek(seconds: number, endSeconds?: number) {
    setPreviewRequested(true);
    setSeekRequest({ seconds, endSeconds });
  }

  return (
    <>
      <PageHeading
        title={projectTitle(project)}
        description={durationLabels[durationRange]}
        actions={
          <AppButton
            nativeButton={false}
            role="link"
            variant="outline"
            size="sm"
            render={<a href={source.url} target="_blank" rel="noreferrer" />}
            icon={<ArrowUpRight aria-hidden="true" />}
            iconPosition="right"
          >
            Open source video
          </AppButton>
        }
      />
      <ToolPanel title="Project status">
        <ProjectWorkProgress progress={progress} />
        {progress.status === "no_clips" && (
          <p className="text-sm text-muted-foreground">
            Processing finished. Blynta found no moments that match the selected
            duration.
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

      {durationRange === "short" && progress.status === "completed" && (
        <AppButton
          nativeButton={false}
          role="link"
          render={
            <Link href={`/transcription?job=${encodeURIComponent(id)}`} />
          }
          variant="outline"
          size="sm"
          icon={<FileText aria-hidden="true" />}
        >
          Open source transcript
        </AppButton>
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
      {(exports.length > 0 || trackedExports.length > 0) && (
        <ToolPanel
          title={durationRange === "short" ? "Generated clips" : "Exports"}
        >
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {trackedExports.map((clipId) => (
              <TrackedExportCard
                key={clipId}
                projectId={id}
                clipId={clipId}
                suggestions={suggestions}
              />
            ))}
            {exports.map((clip) => (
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
      <WorkActions work={clip} item={clip.originClipId ? "export" : "clip"} />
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
        {clip.actions.download && (
          <ProjectDownload
            projectId={clip.projectId}
            clipId={clip.id}
            short={clip.originClipId === null}
          />
        )}
      </div>
    </li>
  );
}
