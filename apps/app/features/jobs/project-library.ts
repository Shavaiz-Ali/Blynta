import type { LongClipJob } from "@blynta/types";
import {
  getJobDisplayTitle,
  getJobDurationSeconds,
  getJobThumbnail,
  getYouTubeThumbnail,
} from "@/features/dashboard/utils";
import { percentage } from "./processing-state";
import { JobStatus, SourcePlatform, type Job } from "./types";

export type ProjectType = "all" | "short" | "long";
export type ProjectSort = "newest" | "oldest" | "clips_desc" | "duration_desc";
type ProjectStatus =
  | "completed"
  | "processing"
  | "queued"
  | "failed"
  | "cancelled"
  | "no_suggestions";
export type ProjectStatusFilter = "all" | ProjectStatus;

const projectStatuses: Record<
  JobStatus | LongClipJob["status"],
  ProjectStatus
> = {
  pending: "queued",
  queued: "queued",
  transcribing: "processing",
  detecting_highlights: "processing",
  cutting_clips: "processing",
  cancelling: "processing",
  processing: "processing",
  completed: "completed",
  failed: "failed",
  cancelled: "cancelled",
  no_suggestions: "no_suggestions",
};

export const shortJobStatuses: Partial<Record<ProjectStatusFilter, JobStatus>> =
  {
    queued: JobStatus.PENDING,
    completed: JobStatus.COMPLETED,
    failed: JobStatus.FAILED,
    cancelled: JobStatus.CANCELLED,
  };

export const platformNames: Record<
  SourcePlatform | LongClipJob["platform"],
  string
> = {
  youtube: "YouTube",
  vimeo: "Vimeo",
  instagram: "Instagram",
  tiktok: "TikTok",
  upload: "Upload",
};

export type LibraryProject = {
  id: string;
  href: string;
  title: string;
  sourceUrl: string;
  platform: SourcePlatform | "vimeo";
  uploader?: string;
  thumbnail: string | null;
  duration?: number;
  clipCount?: number;
  status: ProjectStatus;
  progress?: number;
  createdAt: string;
  updatedAt: string;
} & ({ type: "short"; job: Job } | { type: "long" });

function shortProject(job: Job): LibraryProject {
  const id = job._id || job.id;
  return {
    type: "short",
    job,
    id,
    href: `/my-clips/${id}`,
    title: getJobDisplayTitle(job) || "Untitled video",
    sourceUrl: job.sourceUrl,
    platform: job.sourcePlatform,
    uploader: job.videoUploader,
    thumbnail: getJobThumbnail(job),
    duration: job.mediaMetadata?.durationSeconds || getJobDurationSeconds(job),
    clipCount:
      job.render?.ready ??
      job.clips?.filter((clip) => clip.status === JobStatus.COMPLETED).length,
    status: projectStatuses[job.status],
    progress: percentage(job.progressPercent),
    createdAt: job.createdAt,
    updatedAt: job.updatedAt || job.createdAt,
  };
}

function longProject(job: LongClipJob): LibraryProject {
  return {
    type: "long",
    id: job.id,
    href: `/long-clips/${job.id}`,
    title:
      getJobDisplayTitle({
        videoTitle: job.source?.title,
        sourceUrl: job.sourceUrl,
      }) || "Untitled video",
    sourceUrl: job.sourceUrl,
    platform: job.platform === "youtube" ? SourcePlatform.YOUTUBE : "vimeo",
    thumbnail:
      job.platform === "youtube" ? getYouTubeThumbnail(job.sourceUrl) : null,
    duration: job.source?.durationSeconds,
    status: projectStatuses[job.status],
    createdAt: job.createdAt,
    updatedAt: job.updatedAt || job.createdAt,
  };
}

const created = (project: LibraryProject) => Date.parse(project.createdAt) || 0;
const sorts: Record<
  ProjectSort,
  (a: LibraryProject, b: LibraryProject) => number
> = {
  newest: (a, b) => created(b) - created(a),
  oldest: (a, b) => created(a) - created(b),
  clips_desc: (a, b) => (b.clipCount ?? -1) - (a.clipCount ?? -1),
  duration_desc: (a, b) => (b.duration ?? -1) - (a.duration ?? -1),
};

export function libraryProjects(short: Job[], long: LongClipJob[]) {
  // An offset page can repeat an item when new work arrives between requests.
  return Array.from(
    new Map(
      [...short.map(shortProject), ...long.map(longProject)]
        .filter((project) => project.id)
        .map((project) => [project.href, project]),
    ).values(),
  );
}

export function filterLibraryProjects(
  projects: LibraryProject[],
  status: ProjectStatusFilter,
  search: string,
  sort: ProjectSort,
) {
  const query = search.trim().toLowerCase();
  return projects
    .filter(
      (project) =>
        (status === "all" || project.status === status) &&
        (!query ||
          [
            project.title,
            project.uploader,
            project.sourceUrl,
            platformNames[project.platform],
          ].some((value) => value?.toLowerCase().includes(query))),
    )
    .sort(sorts[sort]);
}
