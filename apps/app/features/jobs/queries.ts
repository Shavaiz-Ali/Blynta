import { API_ENDPOINTS } from "@blynta/types/contracts";
import { invalidateCurrentUser } from "@/features/billing/queries";
import {
  useMutation,
  UseMutationOptions,
  UseMutationResult,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  UseQueryOptions,
  UseQueryResult,
} from "@tanstack/react-query";
import { processingPollInterval } from "./processing-state";
import { mergeJobProgress } from "./merge-job-progress";
import { axiosClient } from "@/config/axiosClient";
import {
  SourcePlatform,
  JobStatus,
  TranscriptSegment,
  Highlight,
  Clip,
  StylePresetInfo,
  CreateJobInput,
  Job,
  JobsListParams,
  JobsListResult,
} from "./types";

export { SourcePlatform, JobStatus };
export type {
  TranscriptSegment,
  Highlight,
  Clip,
  StylePresetInfo,
  CreateJobInput,
  Job,
  JobsListParams,
  JobsListResult,
};

/* -------------------------------------------------------------------------- */
/*                              Query keys                                    */
/* -------------------------------------------------------------------------- */

export const jobsQueryKeys = {
  all: ["jobs"] as const,
  lists: () => [...jobsQueryKeys.all, "list"] as const,
  list: (params?: JobsListParams) =>
    [...jobsQueryKeys.lists(), params] as const,
  details: () => [...jobsQueryKeys.all, "detail"] as const,
  detail: (id: string) => [...jobsQueryKeys.details(), id] as const,
};

/* -------------------------------------------------------------------------- */
/*                  useJobs — GET /jobs (paginated + filtered)                */
/* -------------------------------------------------------------------------- */

async function fetchJobs(params?: JobsListParams, signal?: AbortSignal) {
  const { data } = await axiosClient.get<JobsListResult>(
    API_ENDPOINTS.jobs.list,
    { params, signal },
  );
  return data;
}

export function useJobs(
  params?: JobsListParams,
  opts?: Omit<UseQueryOptions<JobsListResult, Error>, "queryKey" | "queryFn">,
): UseQueryResult<JobsListResult, Error> {
  return useQuery({
    queryKey: jobsQueryKeys.list(params),
    queryFn: ({ signal }) => fetchJobs(params, signal),
    staleTime: 1000 * 10,
    refetchInterval: (query) =>
      query.state.data?.jobs.some((job) => processingPollInterval(job.status))
        ? 5000
        : false,
    ...opts,
  });
}

export function useInfiniteJobs(
  params: Omit<JobsListParams, "page">,
  enabled: boolean,
) {
  return useInfiniteQuery({
    queryKey: [...jobsQueryKeys.lists(), "pages", params],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      fetchJobs({ ...params, page: pageParam }, signal),
    getNextPageParam: (lastPage, _, page) =>
      page < lastPage.totalPages ? page + 1 : undefined,
    enabled,
    staleTime: 10_000,
    refetchInterval: (query) =>
      query.state.data?.pages.some(({ jobs }) =>
        jobs.some((job) => processingPollInterval(job.status)),
      )
        ? 5000
        : false,
  });
}

/* -------------------------------------------------------------------------- */
/*                         useJob(id) — GET /jobs/:id                         */
/* -------------------------------------------------------------------------- */

export function useJob(
  id: string,
  opts?: Omit<UseQueryOptions<Job, Error>, "queryKey" | "queryFn">,
): UseQueryResult<Job, Error> {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: jobsQueryKeys.detail(id),
    queryFn: async ({ signal }) => {
      const { data } = await axiosClient.get<Job>(
        API_ENDPOINTS.jobs.detail(id),
        { signal },
      );
      const previous = queryClient.getQueryData<Job>(jobsQueryKeys.detail(id));
      if (
        previous?.status !== data.status &&
        [JobStatus.COMPLETED, JobStatus.FAILED, JobStatus.CANCELLED].includes(
          data.status,
        )
      ) {
        invalidateCurrentUser(queryClient);
      }
      return mergeJobProgress(previous, data);
    },
    enabled: Boolean(id),
    staleTime: 1000 * 10,
    refetchInterval: (query) =>
      processingPollInterval(query.state.data?.status),
    ...opts,
  });
}

/* -------------------------------------------------------------------------- */
/*                       useCreateJob — POST /jobs                            */
/* -------------------------------------------------------------------------- */

type CreateJobOpts = Omit<
  UseMutationOptions<Job, Error, CreateJobInput, unknown>,
  "mutationFn"
>;

export function useCreateJob(
  opts: CreateJobOpts = {},
): UseMutationResult<Job, Error, CreateJobInput, unknown> {
  const queryClient = useQueryClient();
  const { onSuccess: userOnSuccess, ...restOpts } = opts;
  return useMutation({
    mutationFn: async (input: CreateJobInput) => {
      const body: Record<string, unknown> = {
        sourceUrl: input.sourceUrl,
        sourcePlatform: input.sourcePlatform,
        operationId: input.operationId,
        sourceSeconds: input.sourceSeconds,
        maxOutputSeconds: input.maxOutputSeconds,
        authorizedCredits: input.authorizedCredits,
        pricingVersion: input.pricingVersion,
      };
      if (input.customPrompt && input.customPrompt.trim().length > 0) {
        body.customPrompt = input.customPrompt.trim();
      }
      if (input.aiModel && input.aiModel !== "default") {
        body.aiModel = input.aiModel;
      }
      if (input.modelId) body.modelId = input.modelId;
      if (input.stylePreset && input.stylePreset !== "default") {
        body.stylePreset = input.stylePreset;
      }
      const { data } = await axiosClient.post<Job>(
        API_ENDPOINTS.jobs.list,
        body,
      );
      return data;
    },
    onSettled: () => invalidateCurrentUser(queryClient),
    onSuccess: (data, variables, context) => {
      invalidateCurrentUser(queryClient);
      queryClient.invalidateQueries({ queryKey: jobsQueryKeys.lists() });
      queryClient.setQueryData(jobsQueryKeys.detail(data.id), data);
      if (userOnSuccess)
        (
          userOnSuccess as (
            d: typeof data,
            v: typeof variables,
            c: typeof context,
          ) => void
        )(data, variables, context);
    },
    ...restOpts,
  });
}

/* -------------------------------------------------------------------------- */
/*                  useStylePresets — GET /style-presets                      */
/* -------------------------------------------------------------------------- */

export function useStylePresets(
  opts?: Omit<
    UseQueryOptions<StylePresetInfo[], Error>,
    "queryKey" | "queryFn"
  >,
): UseQueryResult<StylePresetInfo[], Error> {
  return useQuery({
    queryKey: ["style-presets"],
    queryFn: async () => {
      const { data } = await axiosClient.get<StylePresetInfo[]>(
        "/jobs/style-presets",
      );
      return data;
    },
    staleTime: 1000 * 60 * 60,
    ...opts,
  });
}

/* -------------------------------------------------------------------------- */
/*                  useDownloadClip — POST intentional download              */
/* -------------------------------------------------------------------------- */

type DownloadClipOpts = Omit<
  UseMutationOptions<
    { signedUrl: string },
    Error,
    { jobId: string; clipId: string; actionId: string },
    unknown
  >,
  "mutationFn"
>;

export function useDownloadClip(
  opts: DownloadClipOpts = {},
): UseMutationResult<
  { signedUrl: string },
  Error,
  { jobId: string; clipId: string; actionId: string },
  unknown
> {
  return useMutation({
    mutationFn: async ({ jobId, clipId, actionId }) => {
      const { data } = await axiosClient.post<{ signedUrl: string }>(
        `/jobs/${jobId}/clips/${clipId}/download`,
        { actionId },
      );
      return data;
    },
    ...opts,
  });
}

/* -------------------------------------------------------------------------- */
/*                  useClipSignedUrl — read-only media URL query              */
/* -------------------------------------------------------------------------- */

export function useClipSignedUrl(
  jobId: string,
  clipId: string,
  opts?: Omit<UseQueryOptions<string, Error>, "queryKey" | "queryFn">,
): UseQueryResult<string, Error> {
  return useQuery({
    queryKey: ["clip-url", jobId, clipId],
    queryFn: async () => {
      const { data } = await axiosClient.get<{ signedUrl: string }>(
        `/jobs/${jobId}/clips/${clipId}/media-url`,
      );
      return data.signedUrl;
    },
    enabled: Boolean(jobId && clipId),
    staleTime: 1000 * 60 * 50, // 50 min cache (signed URLs typically 1h TTL)
    gcTime: 1000 * 60 * 55,
    retry: 1,
    ...opts,
  });
}

/* -------------------------------------------------------------------------- */
/*              useDeleteJob — DELETE /jobs/:id                               */
/* -------------------------------------------------------------------------- */

export function useDeleteJob(): UseMutationResult<
  { message: string },
  Error,
  string,
  unknown
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (jobId: string) => {
      const { data } = await axiosClient.delete<{ message: string }>(
        `/jobs/${jobId}`,
      );
      return data;
    },
    onSuccess: () => {
      invalidateCurrentUser(queryClient);
      queryClient.invalidateQueries({ queryKey: jobsQueryKeys.lists() });
    },
  });
}

/* -------------------------------------------------------------------------- */
/*         useDeleteClip — DELETE /jobs/:jobId/clips/:clipId                  */
/* -------------------------------------------------------------------------- */

export function useDeleteClip(): UseMutationResult<
  { message: string },
  Error,
  { jobId: string; clipId: string },
  unknown
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      jobId,
      clipId,
    }: {
      jobId: string;
      clipId: string;
    }) => {
      const { data } = await axiosClient.delete<{ message: string }>(
        `/jobs/${jobId}/clips/${clipId}`,
      );
      return data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: jobsQueryKeys.detail(variables.jobId),
      });
      invalidateCurrentUser(queryClient);
      queryClient.invalidateQueries({ queryKey: jobsQueryKeys.lists() });
    },
  });
}

/* -------------------------------------------------------------------------- */
/*              useRetryJob — POST /jobs/:id/retry                            */
/* -------------------------------------------------------------------------- */

type RetryJobResponse = { jobId: string; status: string };

type RetryJobOpts = Omit<
  UseMutationOptions<RetryJobResponse, Error, string, unknown>,
  "mutationFn"
>;

export function useRetryJob(
  opts: RetryJobOpts = {},
): UseMutationResult<RetryJobResponse, Error, string, unknown> {
  const queryClient = useQueryClient();
  const { onSuccess: userOnSuccess, ...restOpts } = opts;
  return useMutation({
    mutationFn: async (jobId: string) => {
      const { data } = await axiosClient.post<RetryJobResponse>(
        `/jobs/${jobId}/retry`,
      );
      return data;
    },
    onSuccess: (data, variables, context) => {
      queryClient.invalidateQueries({
        queryKey: jobsQueryKeys.detail(data.jobId),
      });
      invalidateCurrentUser(queryClient);
      queryClient.invalidateQueries({ queryKey: jobsQueryKeys.lists() });
      if (userOnSuccess)
        (
          userOnSuccess as (
            d: typeof data,
            v: typeof variables,
            c: typeof context,
          ) => void
        )(data, variables, context);
    },
    ...restOpts,
  });
}

export function useRetryClip() {
  const queryClient = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async ({
      jobId,
      clipId,
    }: {
      jobId: string;
      clipId: string;
    }) => {
      const { data } = await axiosClient.post<{
        jobId: string;
        clipId: string;
        status: "queued";
      }>(`/jobs/${jobId}/clips/${clipId}/retry`);
      return data;
    },
    onSuccess: async (_, { jobId, clipId }) => {
      // Cancel an older poll before publishing the backend-confirmed transition.
      await queryClient.cancelQueries({
        queryKey: jobsQueryKeys.detail(jobId),
      });
      queryClient.setQueryData<Job>(jobsQueryKeys.detail(jobId), (job) => {
        if (
          !job ||
          job.cancellationRequestedAt ||
          [JobStatus.CANCELLING, JobStatus.CANCELLED].includes(job.status)
        )
          return job;
        const clips = job.clips.map((clip) =>
          (clip._id || clip.id) === clipId
            ? {
                ...clip,
                status: JobStatus.PENDING,
                processingState: "queued" as const,
                failure: undefined,
              }
            : clip,
        );
        return {
          ...job,
          status: JobStatus.CUTTING_CLIPS,
          clips,
          render: undefined,
          progressPercent: undefined,
        };
      });
      await queryClient.invalidateQueries({
        queryKey: jobsQueryKeys.detail(jobId),
      });
      void invalidateCurrentUser(queryClient);
      queryClient.invalidateQueries({ queryKey: jobsQueryKeys.lists() });
    },
    onError: (_, { jobId }) => {
      // A lost response can still have committed durable retry intent.
      void queryClient.invalidateQueries({
        queryKey: jobsQueryKeys.detail(jobId),
      });
    },
  });
}

export function useCancelJob() {
  const queryClient = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async (jobId: string) => {
      const { data } = await axiosClient.post<Job>(`/jobs/${jobId}/cancel`);
      return data;
    },
    onSuccess: async (job, jobId) => {
      await queryClient.cancelQueries({
        queryKey: jobsQueryKeys.detail(jobId),
      });
      queryClient.setQueryData(jobsQueryKeys.detail(jobId), job);
      void queryClient.invalidateQueries({ queryKey: jobsQueryKeys.all });
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: jobsQueryKeys.all });
    },
  });
}
