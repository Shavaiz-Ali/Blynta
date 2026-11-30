import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, QueryFilter } from 'mongoose';
import { ActivitiesService } from '../activities/activities.service';
import type { CreditOperation } from '../billing/credit.schemas';
import { CreditsService } from '../billing/credits.service';
import { sourceDurationAuthorized } from '../billing/source-authorization';
import {
  requestShortClipDownload,
  SHORT_CLIP_URL_LIFETIME,
  signShortClip,
} from '../jobs/job-clip-delivery';
import { estimateJob } from '../jobs/job-estimate';
import { JobsService } from '../jobs/jobs.service';
import {
  Clip,
  Job,
  JobDocument,
  JobStatus,
  SourcePlatform,
} from '../jobs/schemas/job.schema';
import {
  LONG_CLIP_ACTIVE,
  LONG_CLIP_ANALYSIS,
  LONG_CLIP_EXPORT,
  LONG_CLIP_WORK,
  LongClipWork,
} from '../long-clips/long-clips.schema';
import { LongClipsService } from '../long-clips/long-clips.service';
import { normalizeInstructions } from '../media/pipeline-cache-identity';
import { VideoDownloadService } from '../media/services/video-download.service';
import { sourcePlatform } from '../media/source-url';
import { R2Service } from '../storage/r2.service';
import { UserPlan } from '../users/schemas/user.schema';
import { UsersService } from '../users/users.service';
import {
  CreateProjectInput,
  CreateProjectExportDto,
  EstimateProjectInput,
  EstimateProjectExportDto,
  objectId,
  ProjectClipListDto,
  ProjectListDto,
  suggestionId,
  uuid,
} from './projects.dto';
import {
  ExportSummary,
  longExportResponse,
  longSuggestionResponse,
  projectId,
  ProjectRef,
  projectResponse,
  shortClipResponse,
} from './projects.responses';

const newestFirst = { createdAt: -1, _id: -1 } as const;
const shortListFields = {
  transcript: 0,
  highlights: 0,
  'clips.localFilePath': 0,
  'clips.captionedFilePath': 0,
};

@Injectable()
export class ProjectsService {
  private readonly logger = new Logger(ProjectsService.name);

  constructor(
    @InjectModel(Job.name) private readonly shortJobs: Model<JobDocument>,
    @InjectModel(LONG_CLIP_WORK) private readonly longWork: Model<LongClipWork>,
    private readonly jobs: JobsService,
    private readonly longClips: LongClipsService,
    private readonly users: UsersService,
    private readonly credits: CreditsService,
    private readonly download: VideoDownloadService,
    private readonly storage: R2Service,
    private readonly activities: ActivitiesService,
  ) {}

  private requireShortSource(sourceUrl: string) {
    if (sourcePlatform(sourceUrl) !== 'youtube')
      throw new BadRequestException(
        'Use a YouTube link for the short duration range',
      );
  }

  async estimate(userId: string, input: EstimateProjectInput) {
    const { sourceUrl, durationRange } = input;
    if (durationRange !== 'short') {
      const { title, platform, durationRange, ...billing } =
        await this.longClips.estimateAnalysis(userId, {
          sourceUrl,
          durationRange: input.durationRange,
          instruction: input.settings?.instruction,
        });
      return {
        durationRange,
        source: {
          url: sourceUrl,
          platform,
          title,
          durationSeconds: billing.sourceSeconds,
        },
        billing,
        clipTarget: null,
      };
    }
    this.requireShortSource(sourceUrl);
    if (input.reviewProjectId) await this.owned(userId, input.reviewProjectId);
    const { metadataSourceSeconds, clipTargetMin, clipTargetMax, ...billing } =
      await estimateJob(
        userId,
        {
          sourceUrl,
          maxOutputSeconds: input.maxOutputSeconds,
          reviewJobId: input.reviewProjectId,
        },
        this.jobs,
        this.users,
        this.credits,
        this.download,
      );
    return {
      durationRange,
      source: {
        url: sourceUrl,
        platform: 'youtube',
        title: null,
        durationSeconds: metadataSourceSeconds,
      },
      billing,
      clipTarget: { min: clipTargetMin, max: clipTargetMax },
    };
  }

  async create(userId: string, input: CreateProjectInput) {
    const { sourceUrl, approval } = input;
    if (input.durationRange !== 'short') {
      const { id } = await this.longClips.startAnalysis(userId, {
        sourceUrl,
        durationRange: input.durationRange,
        instruction: input.settings?.instruction,
        operationId: approval.operationId,
        pricingVersion: approval.pricingVersion,
        sourceSeconds: approval.sourceSeconds,
        authorizedCredits: approval.authorizedCredits,
      });
      return this.get(userId, id);
    }
    this.requireShortSource(sourceUrl);
    if (approval.maxOutputSeconds > approval.sourceSeconds)
      throw new BadRequestException(
        'Output budget cannot exceed the approved source duration',
      );
    const job = await this.jobs.createJob(
      userId,
      {
        ...approval,
        sourceUrl,
        sourcePlatform: SourcePlatform.YOUTUBE,
        customPrompt:
          normalizeInstructions(input.settings?.instruction) || undefined,
        modelId: input.settings?.modelId?.toLowerCase(),
        stylePreset: input.settings?.stylePreset ?? 'default',
      },
      {
        validateSource: async (pricing) => {
          const metadata = await this.download.fetchVideoMetadata(sourceUrl);
          if (
            !sourceDurationAuthorized(
              {
                product: 'ai-clips',
                sourceSeconds: approval.sourceSeconds,
                maxOutputSeconds: approval.maxOutputSeconds,
                authorized: approval.authorizedCredits,
                pricing,
              },
              metadata.duration,
            )
          )
            throw new ConflictException(
              'Source duration changed. Review a new estimate.',
            );
        },
      },
    );
    return this.get(userId, String(job._id));
  }

  private async owned(userId: string, id: string): Promise<ProjectRef> {
    if (objectId.safeParse(id).success) {
      const job = await this.shortJobs.findOne({ _id: id, userId }).exec();
      if (job) return { kind: 'short', job };
    } else if (uuid.safeParse(id).success) {
      const job = await this.longWork
        .findOne({ _id: id, userId, kind: LONG_CLIP_ANALYSIS })
        .select({ transcript: 0 })
        .lean();
      if (job) return { kind: 'long', job };
    }
    throw new NotFoundException('Project not found');
  }

  private async loadOperations(userId: string, ids: Array<string | undefined>) {
    const operationIds = ids.filter((id): id is string => !!id);
    if (!operationIds.length) return new Map<string, CreditOperation>();
    const operations = await this.credits.operations
      .find({ userId, operationId: { $in: operationIds } })
      .select({
        operationId: 1,
        authorized: 1,
        held: 1,
        charged: 1,
        status: 1,
        'pricing.version': 1,
      })
      .lean();
    return new Map(
      operations.map((operation) => [operation.operationId, operation]),
    );
  }

  private async exportSummaries(userId: string, ids: string[]) {
    if (!ids.length) return new Map<string, ExportSummary>();
    const summaries = await this.longWork.aggregate<ExportSummary>([
      { $match: { userId, kind: LONG_CLIP_EXPORT, parentId: { $in: ids } } },
      {
        $group: {
          _id: '$parentId',
          active: {
            $sum: { $cond: [{ $in: ['$status', LONG_CLIP_ACTIVE] }, 1, 0] },
          },
          completed: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
          },
          updatedAt: { $max: '$updatedAt' },
        },
      },
    ]);
    return new Map(summaries.map((item) => [item._id, item]));
  }

  private render(job: JobDocument) {
    if (job.renderManifestReady && job.status === JobStatus.CUTTING_CLIPS)
      return this.jobs.getRenderSnapshot(job).catch((error: unknown) => {
        this.logger.warn(
          `Render progress unavailable for project ${String(job._id)}: ${String(error)}`,
        );
        return undefined;
      });
  }

  async list(userId: string, query: ProjectListDto) {
    const cursor = query.after ? await this.owned(userId, query.after) : null;
    const left: QueryFilter<JobDocument> = { userId };
    const right: QueryFilter<LongClipWork> = {
      userId,
      kind: LONG_CLIP_ANALYSIS,
      parentId: null,
    };
    if (cursor) {
      const { createdAt } = cursor.job;
      // Within one timestamp, short IDs sort first and each collection uses its native ID order.
      left.$or = [
        { createdAt: { $lt: createdAt } },
        ...(cursor.kind === 'short'
          ? [{ createdAt, _id: { $lt: cursor.job._id } }]
          : []),
      ];
      right.$or = [
        { createdAt: { $lt: createdAt } },
        cursor.kind === 'long'
          ? { createdAt, _id: { $lt: cursor.job._id } }
          : { createdAt },
      ];
    }
    const [short, long] = await Promise.all([
      this.shortJobs
        .find(left)
        .select(shortListFields)
        .sort(newestFirst)
        .limit(query.limit + 1)
        .exec(),
      this.longWork
        .find(right)
        .select({ transcript: 0, suggestions: 0 })
        .sort(newestFirst)
        .limit(query.limit + 1)
        .lean(),
    ]);
    const projects: ProjectRef[] = [
      ...short.map((job) => ({ kind: 'short' as const, job })),
      ...long.map((job) => ({ kind: 'long' as const, job })),
    ];
    projects.sort((a, b) => {
      const dateOrder = b.job.createdAt.getTime() - a.job.createdAt.getTime();
      if (dateOrder) return dateOrder;
      if (a.kind !== b.kind) return a.kind === 'short' ? -1 : 1;
      return projectId(a) < projectId(b) ? 1 : -1;
    });
    const page = projects.slice(0, query.limit);
    const operationId = (ref: ProjectRef) =>
      ref.kind === 'short' ? ref.job.creditOperationId : ref.job._id;
    const [operations, summaries] = await Promise.all([
      this.loadOperations(userId, page.map(operationId)),
      this.exportSummaries(
        userId,
        page.filter((ref) => ref.kind === 'long').map(projectId),
      ),
    ]);
    return {
      items: page.map((ref) =>
        projectResponse(
          ref,
          operations.get(operationId(ref) ?? ''),
          undefined,
          summaries.get(projectId(ref)),
        ),
      ),
      nextCursor:
        projects.length > page.length ? projectId(page[page.length - 1]) : null,
    };
  }

  async get(userId: string, id: string) {
    let ref = await this.owned(userId, id);
    if (ref.kind === 'short' && ref.job.status === JobStatus.CANCELLING) {
      await this.jobs
        .finalizeCancellation(projectId(ref))
        .catch((error: unknown) =>
          this.logger.warn(`Cancellation remains pending: ${String(error)}`),
        );
      ref = await this.owned(userId, id);
    }
    const operationId =
      ref.kind === 'short' ? ref.job.creditOperationId : ref.job._id;
    const [operations, render, summaries] = await Promise.all([
      this.loadOperations(userId, [operationId]),
      ref.kind === 'short' ? this.render(ref.job) : undefined,
      this.exportSummaries(userId, ref.kind === 'long' ? [ref.job._id] : []),
    ]);
    return projectResponse(
      ref,
      operationId ? operations.get(operationId) : undefined,
      render,
      summaries.get(projectId(ref)),
    );
  }

  private shortClip(job: JobDocument, id: string) {
    const clip = job.clips.find(
      (item) => String(item._id) === id.toLowerCase(),
    );
    if (!clip) throw new NotFoundException('Clip not found');
    return clip;
  }

  private async shortClips(userId: string, job: JobDocument, clips: Clip[]) {
    const needsSource = clips.some((clip) => clip.status === JobStatus.FAILED);
    const [account, render, sourceAvailable] = await Promise.all([
      this.users.findById(userId),
      this.render(job),
      needsSource
        ? job.sourceObjectKey
          ? this.storage.fileExists(job.sourceObjectKey).catch(() => undefined)
          : false
        : undefined,
    ]);
    const samples = new Map(render?.clips.map((clip) => [clip.clipId, clip]));
    return clips.map((clip) =>
      shortClipResponse(
        job,
        clip,
        !!account && account.plan !== UserPlan.FREE,
        samples.get(String(clip._id)),
        sourceAvailable,
      ),
    );
  }

  private suggestion(job: LongClipWork, id: string) {
    const clip = job.suggestions?.find((item) => item.id === id);
    if (!clip) throw new NotFoundException('Clip not found');
    return clip;
  }

  async listClips(
    userId: string,
    id: string,
    { after, limit }: ProjectClipListDto,
  ) {
    const ref = await this.owned(userId, id);
    if (ref.kind === 'short') {
      const { clips } = ref.job;
      const offset = after
        ? clips.indexOf(this.shortClip(ref.job, after)) + 1
        : 0;
      const page = clips.slice(offset, offset + limit);
      return {
        items: await this.shortClips(userId, ref.job, page),
        nextCursor:
          clips.length > offset + limit
            ? String(page[page.length - 1]._id)
            : null,
      };
    }
    const { job } = ref;
    const suggestions = job.suggestions ?? [];
    const afterExport =
      after && uuid.safeParse(after).success ? after : undefined;
    const remainingSuggestions = afterExport
      ? []
      : suggestions.slice(
          after ? suggestions.indexOf(this.suggestion(job, after)) + 1 : 0,
        );
    const page = remainingSuggestions.slice(0, limit);
    const items = page.map((item) => longSuggestionResponse(job._id, item));
    if (remainingSuggestions.length > limit)
      return { items, nextCursor: items[items.length - 1].id };
    const remaining = limit - items.length;
    const exports = await this.longClips.listExports(userId, job._id, {
      after: afterExport,
      limit: Math.max(1, remaining),
    });
    if (!remaining)
      return {
        items,
        nextCursor: exports.items.length ? items[items.length - 1].id : null,
      };
    const operations = await this.loadOperations(
      userId,
      exports.items.map((item) => item.id),
    );
    const byId = new Map(suggestions.map((item) => [item.id, item]));
    return {
      items: items.concat(
        exports.items.map((item) =>
          longExportResponse(
            item,
            byId.get(item.suggestionId),
            operations.get(item.id),
          ),
        ),
      ),
      nextCursor: exports.nextCursor ?? null,
    };
  }

  async getClip(userId: string, id: string, clipId: string) {
    const ref = await this.owned(userId, id);
    if (ref.kind === 'short') {
      const [clip] = await this.shortClips(userId, ref.job, [
        this.shortClip(ref.job, clipId),
      ]);
      return clip;
    }
    if (suggestionId.safeParse(clipId).success)
      return longSuggestionResponse(
        ref.job._id,
        this.suggestion(ref.job, clipId),
      );
    if (!uuid.safeParse(clipId).success)
      throw new NotFoundException('Clip not found');
    const [item, operations] = await Promise.all([
      this.longClips.getExport(userId, ref.job._id, clipId),
      this.loadOperations(userId, [clipId]),
    ]);
    return longExportResponse(
      item,
      ref.job.suggestions?.find(({ id }) => id === item.suggestionId),
      operations.get(clipId),
    );
  }

  async retry(userId: string, id: string, attempt: number) {
    const ref = await this.owned(userId, id);
    if (ref.kind !== 'short')
      throw new ConflictException('Project retry is unavailable');
    await this.jobs.retryJob(userId, projectId(ref), attempt);
    return this.get(userId, id);
  }

  async cancel(userId: string, id: string) {
    const ref = await this.owned(userId, id);
    if (ref.kind === 'short') await this.jobs.cancelJob(userId, projectId(ref));
    else await this.longClips.cancelJob(userId, ref.job._id);
    return this.get(userId, id);
  }

  async preview(userId: string, id: string) {
    const ref = await this.owned(userId, id);
    if (ref.kind !== 'long')
      throw new ConflictException('Source preview is unavailable');
    return this.longClips.preview(userId, ref.job._id);
  }

  private requireExport(ref: ProjectRef, clipId: string) {
    if (ref.kind === 'short') {
      this.shortClip(ref.job, clipId);
    } else if (uuid.safeParse(clipId).success) {
      return ref.job._id;
    } else {
      this.suggestion(ref.job, clipId);
    }
    throw new ConflictException('This action requires a rendered export');
  }

  private async exportSource(userId: string, id: string, clipId: string) {
    const ref = await this.owned(userId, id);
    if (ref.kind === 'short') {
      this.shortClip(ref.job, clipId);
      throw new ConflictException(
        'Separate export is unavailable for this clip',
      );
    }
    if (uuid.safeParse(clipId).success) {
      await this.longClips.getExport(userId, ref.job._id, clipId);
      throw new ConflictException(
        'Use the originating clip to request another export',
      );
    }
    this.suggestion(ref.job, clipId);
    return ref.job._id;
  }

  async estimateExport(
    userId: string,
    id: string,
    clipId: string,
    input: EstimateProjectExportDto,
  ) {
    const projectId = await this.exportSource(userId, id, clipId);
    const { suggestionId, startTime, endTime, captions, ...billing } =
      await this.longClips.estimateExport(userId, projectId, {
        ...input,
        suggestionId: clipId,
      });
    return {
      projectId,
      clipId: suggestionId,
      startTime,
      endTime,
      captions,
      billing,
    };
  }

  async export(
    userId: string,
    id: string,
    clipId: string,
    input: CreateProjectExportDto,
  ) {
    const projectId = await this.exportSource(userId, id, clipId);
    const { approval, ...settings } = input;
    const item = await this.longClips.requestExport(userId, projectId, {
      ...settings,
      ...approval,
      suggestionId: clipId,
    });
    return this.getClip(userId, projectId, item.id);
  }

  async retryClip(userId: string, id: string, clipId: string, attempt: number) {
    const ref = await this.owned(userId, id);
    if (ref.kind === 'short') {
      const clip = this.shortClip(ref.job, clipId);
      await this.jobs.retryClip(
        userId,
        projectId(ref),
        String(clip._id),
        attempt,
      );
    } else {
      const projectId = this.requireExport(ref, clipId);
      await this.longClips.retryExport(userId, projectId, clipId, attempt);
    }
    return this.getClip(userId, id, clipId);
  }

  async cancelClip(userId: string, id: string, clipId: string) {
    const ref = await this.owned(userId, id);
    await this.longClips.cancelExport(
      userId,
      this.requireExport(ref, clipId),
      clipId,
    );
    return this.getClip(userId, id, clipId);
  }

  async downloadClip(
    userId: string,
    id: string,
    clipId: string,
    actionId?: string,
  ) {
    const ref = await this.owned(userId, id);
    if (ref.kind === 'long')
      return this.longClips.downloadExport(
        userId,
        this.requireExport(ref, clipId),
        clipId,
      );
    const clip = this.shortClip(ref.job, clipId);
    if (!clip.r2ObjectKey)
      throw new ConflictException('Clip is not ready for download');
    if (actionId) {
      const { signedUrl: url, requestId } = await requestShortClipDownload(
        this.jobs,
        this.storage,
        this.activities,
        this.logger,
        userId,
        projectId(ref),
        String(clip._id),
        actionId,
      );
      return {
        url,
        expiresInSeconds: SHORT_CLIP_URL_LIFETIME,
        requestId,
        actionId,
      };
    }
    const url = await signShortClip(
      this.jobs,
      this.storage,
      userId,
      projectId(ref),
      String(clip._id),
    );
    return { url, expiresInSeconds: SHORT_CLIP_URL_LIFETIME };
  }
}
