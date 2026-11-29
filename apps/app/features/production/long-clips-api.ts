import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type {
  LongClipAnalysisEstimate,
  LongClipAnalysisInput,
  LongClipExport,
  LongClipExportEstimate,
  LongClipExportInput,
  LongClipExportRequest,
  LongClipJob,
  LongClipMediaUrl,
  LongClipPage,
  LongClipPreview,
  LongClipStartInput,
} from "@blynta/types";
import { axiosClient } from "@/config/axiosClient";
import { invalidateCurrentUser } from "@/features/billing/queries";
import { processingPollInterval } from "@/features/jobs/processing-state";

const route = "/long-clips";
const jobRoute = (id: string) => `${route}/${encodeURIComponent(id)}`;
const exportsRoute = (id: string) => `${jobRoute(id)}/exports`;
const exportRoute = (jobId: string, id: string) =>
  `${exportsRoute(jobId)}/${encodeURIComponent(id)}`;

export const longClipKeys = {
  history: ["long-clips", "history"] as const,
  job: (id: string) => ["long-clips", id] as const,
  exports: (id: string) => ["long-clips", id, "exports"] as const,
};

export const longClips = {
  estimate: async (input: LongClipAnalysisInput) =>
    (
      await axiosClient.post<LongClipAnalysisEstimate>(
        `${route}/estimate`,
        input,
      )
    ).data,
  start: async (input: LongClipStartInput) =>
    (await axiosClient.post<LongClipJob>(route, input)).data,
  cancel: async (id: string) =>
    (await axiosClient.post<LongClipJob>(`${jobRoute(id)}/cancel`)).data,
  estimateExport: async (id: string, input: LongClipExportInput) =>
    (
      await axiosClient.post<LongClipExportEstimate>(
        `${exportsRoute(id)}/estimate`,
        input,
      )
    ).data,
  startExport: async (id: string, input: LongClipExportRequest) =>
    (await axiosClient.post<LongClipExport>(exportsRoute(id), input)).data,
  retryExport: async (jobId: string, id: string, attempt: number) =>
    (
      await axiosClient.post<LongClipExport>(
        `${exportRoute(jobId, id)}/retry`,
        { attempt },
      )
    ).data,
  cancelExport: async (jobId: string, id: string) =>
    (await axiosClient.post<LongClipExport>(`${exportRoute(jobId, id)}/cancel`))
      .data,
  getDownload: async (jobId: string, id: string) =>
    (
      await axiosClient.get<LongClipMediaUrl>(
        `${exportRoute(jobId, id)}/download`,
      )
    ).data,
};

export function useLongClipHistory(limit = 20, enabled = true) {
  return useInfiniteQuery({
    queryKey: [...longClipKeys.history, limit],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) =>
      (
        await axiosClient.get<LongClipPage<LongClipJob>>(route, {
          params: { limit, after: pageParam },
          signal,
        })
      ).data,
    getNextPageParam: (page) => page.nextCursor,
    enabled,
    staleTime: 10_000,
    refetchInterval: (query) =>
      query.state.data?.pages.some((page) =>
        page.items.some((job) => processingPollInterval(job.status)),
      )
        ? 5000
        : false,
  });
}

export function useLongClip(id: string) {
  const cache = useQueryClient();
  const queryKey = longClipKeys.job(id);
  return useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const { data } = await axiosClient.get<LongClipJob>(jobRoute(id), {
        signal,
      });
      const previous = cache.getQueryData<LongClipJob>(queryKey);
      if (
        processingPollInterval(previous?.status) &&
        !processingPollInterval(data.status)
      ) {
        void invalidateCurrentUser(cache);
        void cache.invalidateQueries({ queryKey: longClipKeys.history });
      }
      return data;
    },
    refetchInterval: (query) =>
      processingPollInterval(query.state.data?.status),
  });
}

export function useLongClipPreview(id: string, enabled: boolean) {
  return useQuery({
    queryKey: [...longClipKeys.job(id), "preview"],
    queryFn: async ({ signal }) => {
      const { data } = await axiosClient.get<LongClipPreview>(
        `${jobRoute(id)}/preview`,
        { signal },
      );
      return data;
    },
    enabled,
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: (query) =>
      Math.max(0, (query.state.data?.expiresInSeconds ?? 0) - 60) * 1000,
  });
}

export function useLongClipExports(id: string) {
  const cache = useQueryClient();
  const queryKey = longClipKeys.exports(id);
  return useInfiniteQuery({
    queryKey,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const { data } = await axiosClient.get<LongClipPage<LongClipExport>>(
        exportsRoute(id),
        {
          params: { after: pageParam },
          signal,
        },
      );
      const previous = cache.getQueryData<{
        pages: LongClipPage<LongClipExport>[];
      }>(queryKey);
      if (
        previous?.pages.some((page) =>
          page.items.some(
            (item) =>
              processingPollInterval(item.status) &&
              data.items.some(
                (next) =>
                  next.id === item.id && !processingPollInterval(next.status),
              ),
          ),
        )
      )
        void invalidateCurrentUser(cache);
      return data;
    },
    getNextPageParam: (page) => page.nextCursor,
    refetchInterval: (query) =>
      query.state.data?.pages.some((page) =>
        page.items.some((item) => processingPollInterval(item.status)),
      )
        ? 3500
        : false,
  });
}
