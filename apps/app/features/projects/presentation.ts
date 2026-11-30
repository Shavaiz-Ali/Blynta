import type {
  Project,
  ProjectClip,
  ProjectDuration,
  ProjectProgress,
} from "@blynta/api-client";

export const durationLabels = {
  short: "Up to 1 minute",
  "5-10": "5–10 minutes",
  "10-20": "10–20 minutes",
} satisfies Record<ProjectDuration, string>;

export const durationOptions: { value: ProjectDuration; label: string }[] = [
  { value: "short", label: durationLabels.short },
  { value: "5-10", label: durationLabels["5-10"] },
  { value: "10-20", label: durationLabels["10-20"] },
];

export const progressLabels: Record<ProjectProgress["status"], string> = {
  queued: "Queued",
  processing: "Processing",
  review: "Ready for review",
  suggested: "Suggested",
  completed: "Rendered",
  no_clips: "No suitable clips",
  failed: "Failed",
  cancelling: "Cancelling",
  cancelled: "Cancelled",
};

export function projectHref(id: string) {
  return `/projects/${encodeURIComponent(id)}`;
}

export function clipHref(projectId: string, clipId: string) {
  return `${projectHref(projectId)}/clips/${encodeURIComponent(clipId)}`;
}

export function projectTitle(project: Project) {
  return project.source.title?.trim() || "Untitled video";
}

export function clipTitle(clip: ProjectClip) {
  return (
    clip.metadata.title?.trim() ||
    clip.metadata.hookText?.trim() ||
    (clip.originClipId ? "Clip export" : "Clip")
  );
}
