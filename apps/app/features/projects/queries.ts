"use client";

import {
  useInfiniteQuery,
  useQuery,
  type QueryClient,
} from "@tanstack/react-query";
import type {
  Project,
  ProjectClip,
  ProjectMediaUrl,
  ProjectProgress,
} from "@blynta/api-client";
import { ApiError, projectsApi } from "@/config/axiosClient";
import { invalidateCurrentUser } from "@/features/billing/queries";

export const projectKeys = {
  feeds: ["projects", "feed"] as const,
  project: (id: string) => ["projects", "project", id] as const,
  clips: (id: string) => ["projects", "clips", id] as const,
  clip: (id: string, clipId: string) =>
    ["projects", "clip", id, clipId] as const,
  preview: (id: string) => ["projects", "preview", id] as const,
  media: (id: string, clipId: string) =>
    ["projects", "media", id, clipId] as const,
};

const pollInterval = 5000;
export function activeProgress(progress?: ProjectProgress) {
  return (
    progress?.status === "queued" ||
    progress?.status === "processing" ||
    progress?.status === "cancelling"
  );
}

const cursorMissing = (error: unknown) =>
  error instanceof ApiError && error.status === 404;

export function useProjects(limit: number, enabled = true) {
  return useInfiniteQuery({
    queryKey: [...projectKeys.feeds, limit],
    enabled,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      projectsApi.list({ limit, after: pageParam }, signal),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    refetchInterval: (query) =>
      query.state.data?.pages.some((page) =>
        page.items.some((p) => activeProgress(p.progress)),
      )
        ? pollInterval
        : false,
  });
}

export function restartOrRetryPages(
  cache: QueryClient,
  key: readonly unknown[],
  query: {
    error: Error | null;
    isFetchNextPageError: boolean;
    fetchNextPage: () => Promise<unknown>;
    refetch: () => Promise<unknown>;
  },
) {
  if (query.isFetchNextPageError && cursorMissing(query.error)) {
    void cache.resetQueries({ queryKey: key, exact: true });
  } else if (query.isFetchNextPageError) {
    void query.fetchNextPage();
  } else {
    void query.refetch();
  }
}

export function useProject(id: string) {
  return useQuery({
    queryKey: projectKeys.project(id),
    queryFn: ({ signal }) => projectsApi.get(id, signal),
    enabled: !!id,
    refetchInterval: (query) =>
      activeProgress(query.state.data?.progress) ? pollInterval : false,
  });
}

export function useProjectClips(id: string, enabled = true, poll = false) {
  return useInfiniteQuery({
    queryKey: projectKeys.clips(id),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      projectsApi.clips(id, { limit: 20, after: pageParam }, signal),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: !!id && enabled,
    refetchInterval: (query) =>
      poll ||
      query.state.data?.pages.some((page) =>
        page.items.some(({ progress }) => activeProgress(progress)),
      )
        ? pollInterval
        : false,
  });
}

export function useProjectClip(id: string, clipId: string, enabled = true) {
  return useQuery({
    queryKey: projectKeys.clip(id, clipId),
    queryFn: ({ signal }) => projectsApi.clip(id, clipId, signal),
    enabled: !!id && !!clipId && enabled,
    refetchInterval: (query) =>
      activeProgress(query.state.data?.progress) ? pollInterval : false,
  });
}

function mediaStaleTime(media?: ProjectMediaUrl) {
  return Math.max(0, ((media?.expiresInSeconds ?? 0) - 15) * 1000);
}

export function useProjectPreview(id: string, enabled: boolean) {
  return useQuery({
    queryKey: projectKeys.preview(id),
    queryFn: ({ signal }) => projectsApi.preview(id, signal),
    enabled,
    staleTime: (query) => mediaStaleTime(query.state.data),
    refetchOnWindowFocus: true,
  });
}

export function useProjectMedia(id: string, clipId: string, enabled: boolean) {
  return useQuery({
    queryKey: projectKeys.media(id, clipId),
    queryFn: ({ signal }) => projectsApi.media(id, clipId, signal),
    enabled,
    staleTime: (query) => mediaStaleTime(query.state.data),
    refetchOnWindowFocus: true,
  });
}

export async function updateProject(cache: QueryClient, project: Project) {
  const key = projectKeys.project(project.id);
  await cache.cancelQueries({ queryKey: key, exact: true });
  cache.setQueryData(key, project);
  refreshProject(cache, project.id);
}

export async function updateProjectClip(cache: QueryClient, clip: ProjectClip) {
  const key = projectKeys.clip(clip.projectId, clip.id);
  await cache.cancelQueries({ queryKey: key, exact: true });
  cache.setQueryData(key, clip);
  refreshProject(cache, clip.projectId);
}

export function refreshProject(cache: QueryClient, id: string) {
  void cache.invalidateQueries({ queryKey: projectKeys.feeds });
  void cache.invalidateQueries({ queryKey: projectKeys.project(id) });
  void cache.invalidateQueries({ queryKey: projectKeys.clips(id) });
  void invalidateCurrentUser(cache);
}
