import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { InjectModel } from '@nestjs/mongoose';
import type {
  LongClipAnalysisEstimate,
  LongClipExport,
  LongClipExportEstimate,
  LongClipFailure,
  LongClipJob,
  LongClipMediaUrl,
  LongClipPage,
  LongClipPreview,
  LongClipStage,
} from '@blynta/types/contracts';
import { Queue } from 'bullmq';
import { Model, QueryFilter } from 'mongoose';
import { randomUUID } from 'node:crypto';
import { HighlightRouting } from '../ai-registry/highlight-routing.service';
import { clipPrice, PricingSnapshot } from '../billing/credit-pricing';
import { CreditsService } from '../billing/credits.service';
import { sourceDurationAuthorized } from '../billing/source-authorization';
import {
  artifactHash,
  normalizeInstructions,
} from '../media/pipeline-cache-identity';
import { VideoDownloadService } from '../media/services/video-download.service';
import { sourcePlatform } from '../media/source-url';
import { R2Service } from '../storage/r2.service';
import {
  LongClipEstimateDto,
  LongClipExportDto,
  LongClipExportEstimateDto,
  LongClipListDto,
  StartLongClipDto,
} from './long-clips.dto';
import {
  LONG_CLIP_ACTIVE,
  LONG_CLIP_ANALYSIS,
  LONG_CLIP_EXPORT,
  LONG_CLIP_WORK,
  LongClipKind,
  LongClipWork,
} from './long-clips.schema';
import { validLongClipRange } from './long-clip-selection';

export type LongClipTask = { id: string; generation: number };
const MEDIA_URL_LIFETIME = 900;
const SOURCE_DURATION_LIMIT = 14400;
type TerminalStatus = 'completed' | 'no_suggestions' | 'failed' | 'cancelled';

@Injectable()
export class LongClipsService {
  private readonly logger = new Logger(LongClipsService.name);

  constructor(
    @InjectModel(LONG_CLIP_WORK) private readonly work: Model<LongClipWork>,
    @InjectQueue(LONG_CLIP_ANALYSIS)
    private readonly analysisQueue: Queue<LongClipTask>,
    @InjectQueue(LONG_CLIP_EXPORT)
    private readonly exportQueue: Queue<LongClipTask>,
    private readonly credits: CreditsService,
    private readonly download: VideoDownloadService,
    private readonly routing: HighlightRouting,
    private readonly storage: R2Service,
  ) {}

  private assertEnabled() {
    if (!this.credits.enabled)
      throw new ServiceUnavailableException(
        'Usage-based billing is not active',
      );
  }

  private async sourceDetails(sourceUrl: string) {
    const metadata = await this.download.fetchVideoMetadata(sourceUrl, false);
    if (
      !Number.isFinite(metadata.duration) ||
      metadata.duration <= 0 ||
      metadata.duration > SOURCE_DURATION_LIMIT ||
      ['private', 'premium_only', 'subscriber_only', 'needs_auth'].includes(
        metadata.availability ?? '',
      )
    ) {
      throw new BadRequestException(
        'Use an accessible video with a verified duration of up to four hours',
      );
    }
    return metadata;
  }

  async estimateAnalysis(
    userId: string,
    input: LongClipEstimateDto,
  ): Promise<LongClipAnalysisEstimate> {
    this.assertEnabled();
    const metadata = await this.sourceDetails(input.sourceUrl);
    return {
      ...(await this.credits.estimate(userId, Math.ceil(metadata.duration), 0)),
      title: metadata.title,
      platform: sourcePlatform(input.sourceUrl),
      durationRange: input.durationRange,
    };
  }

  private checkApproval(
    input: { pricingVersion: string; authorizedCredits: number },
    sourceSeconds: number,
    outputSeconds: number,
  ): PricingSnapshot {
    const pricing = this.credits.pricing();
    const price = clipPrice(sourceSeconds, outputSeconds, pricing);
    if (
      input.pricingVersion !== pricing.version ||
      input.authorizedCredits !== price.totalCredits
    )
      throw new ConflictException('Review the current credit estimate');
    return pricing;
  }

  private async existing(id: string, userId: string, fingerprint: string) {
    const work = await this.work.findById(id).select({ transcript: 0 }).lean();
    if (work && (work.userId !== userId || work.fingerprint !== fingerprint))
      throw new ConflictException(
        'Operation ID has already been used for different work',
      );
    return work;
  }

  async startAnalysis(
    userId: string,
    input: StartLongClipDto,
  ): Promise<LongClipJob> {
    const id = input.operationId;
    const instruction = normalizeInstructions(input.instruction);
    const fingerprint = artifactHash({
      ...input,
      instruction,
      kind: LONG_CLIP_ANALYSIS,
    });
    const existing = await this.existing(id, userId, fingerprint);
    if (existing) {
      await this.enqueueIfActive(existing);
      return this.jobResponse(existing);
    }
    this.assertEnabled();
    const pricing = this.checkApproval(input, input.sourceSeconds, 0);
    const metadata = await this.sourceDetails(input.sourceUrl);
    if (
      !sourceDurationAuthorized(
        {
          product: 'ai-clips',
          sourceSeconds: input.sourceSeconds,
          maxOutputSeconds: 0,
          authorized: input.authorizedCredits,
          pricing,
        },
        metadata.duration,
      )
    ) {
      throw new ConflictException(
        'Source duration changed. Review a new estimate.',
      );
    }
    const model = await this.routing.select(userId);
    if (!model)
      throw new ServiceUnavailableException(
        'No registered analysis model is configured',
      );
    const job = await this.reserve(
      {
        _id: id,
        userId,
        kind: LONG_CLIP_ANALYSIS,
        fingerprint,
        sourceUrl: input.sourceUrl,
        platform: sourcePlatform(input.sourceUrl),
        durationRange: input.durationRange,
        instruction: instruction || undefined,
        sourceTitle: metadata.title,
        model,
      },
      input.sourceSeconds,
      0,
      input.authorizedCredits,
      pricing,
    );
    return this.jobResponse(job);
  }

  private async reserve(
    work: Partial<LongClipWork> &
      Pick<LongClipWork, '_id' | 'userId' | 'kind' | 'fingerprint'>,
    sourceSeconds: number,
    maxOutputSeconds: number,
    credits: number,
    pricing: PricingSnapshot,
  ) {
    await this.credits.reserve(
      {
        operationId: work._id,
        userId: work.userId,
        product: 'ai-clips',
        kind: work.kind,
        relatedId: work._id,
        amount: credits,
        sourceSeconds,
        maxOutputSeconds,
        pricing,
        fingerprint: work.fingerprint,
      },
      async (session) => {
        await this.work.create([{ ...work, status: 'queued', generation: 0 }], {
          session,
        });
      },
    );
    const saved = await this.owned(work.userId, work._id, work.kind);
    await this.enqueueIfActive(saved);
    return saved;
  }

  private async owned(
    userId: string,
    id: string,
    kind: LongClipKind,
    parentId?: string,
    includeTranscript = false,
  ) {
    const work = await this.work
      .findOne({
        _id: id,
        userId,
        kind,
        ...(parentId ? { parentId } : {}),
      })
      .select(includeTranscript ? {} : { transcript: 0 })
      .lean();
    if (!work) throw new NotFoundException('Long Clips resource not found');
    return work;
  }

  private async page(
    userId: string,
    kind: LongClipKind,
    query: LongClipListDto,
    parentId?: string,
  ) {
    const filter: QueryFilter<LongClipWork> = {
      userId,
      kind,
      parentId: parentId ?? { $exists: false },
    };
    if (query.after) {
      const after = await this.owned(userId, query.after, kind, parentId);
      filter.$or = [
        { createdAt: { $lt: after.createdAt } },
        { createdAt: after.createdAt, _id: { $lt: after._id } },
      ];
    }
    const found = await this.work
      .find(filter)
      .select({ transcript: 0 })
      .sort({ createdAt: -1, _id: -1 })
      .limit(query.limit + 1)
      .lean();
    const items = found.slice(0, query.limit);
    return {
      items,
      ...(found.length > query.limit
        ? { nextCursor: items[items.length - 1]._id }
        : {}),
    };
  }

  async listJobs(
    userId: string,
    query: LongClipListDto,
  ): Promise<LongClipPage<LongClipJob>> {
    const page = await this.page(userId, LONG_CLIP_ANALYSIS, query);
    return { ...page, items: page.items.map((item) => this.jobResponse(item)) };
  }

  async getJob(userId: string, id: string): Promise<LongClipJob> {
    return this.jobResponse(await this.owned(userId, id, LONG_CLIP_ANALYSIS));
  }

  async preview(userId: string, id: string): Promise<LongClipPreview> {
    const job = await this.owned(userId, id, LONG_CLIP_ANALYSIS);
    if (
      !job.sourceObjectKey ||
      !job.sourceMetadata ||
      job.status === 'cancelled'
    )
      throw new ConflictException('Source preview is unavailable');
    return {
      ...(await this.signedUrl(job.sourceObjectKey)),
      durationSeconds: job.sourceMetadata.durationSeconds,
    };
  }

  private exportRange(job: LongClipWork, input: LongClipExportEstimateDto) {
    if (job.status !== 'completed')
      throw new ConflictException(
        'Analysis must finish with suggestions first',
      );
    const suggestion = job.suggestions?.find(
      ({ id }) => id === input.suggestionId,
    );
    if (!suggestion) throw new NotFoundException('Suggestion not found');
    const range = {
      startTime: input.startTime ?? suggestion.startTime,
      endTime: input.endTime ?? suggestion.endTime,
    };
    if (
      !validLongClipRange(
        range,
        job.durationRange!,
        job.sourceMetadata!.durationSeconds,
      )
    )
      throw new BadRequestException(
        'Clip timestamps must fit the selected duration range and source bounds',
      );
    return { ...range, suggestionId: suggestion.id, captions: input.captions };
  }

  async estimateExport(
    userId: string,
    jobId: string,
    input: LongClipExportEstimateDto,
  ): Promise<LongClipExportEstimate> {
    const job = await this.owned(userId, jobId, LONG_CLIP_ANALYSIS);
    this.assertEnabled();
    const range = this.exportRange(job, input);
    return {
      ...(await this.credits.estimate(
        userId,
        0,
        range.endTime - range.startTime,
      )),
      ...range,
    };
  }

  async requestExport(
    userId: string,
    jobId: string,
    input: LongClipExportDto,
  ): Promise<LongClipExport> {
    const job = await this.owned(userId, jobId, LONG_CLIP_ANALYSIS);
    const range = this.exportRange(job, input);
    const id = input.operationId;
    const fingerprint = artifactHash({
      ...range,
      jobId,
      kind: LONG_CLIP_EXPORT,
      pricingVersion: input.pricingVersion,
      authorizedCredits: input.authorizedCredits,
    });
    const existing = await this.existing(id, userId, fingerprint);
    if (existing) {
      await this.enqueueIfActive(existing);
      return this.exportResponse(existing);
    }
    this.assertEnabled();
    const seconds = range.endTime - range.startTime;
    const pricing = this.checkApproval(input, 0, seconds);
    return this.exportResponse(
      await this.reserve(
        {
          ...range,
          _id: id,
          userId,
          kind: LONG_CLIP_EXPORT,
          fingerprint,
          parentId: jobId,
        },
        0,
        seconds,
        input.authorizedCredits,
        pricing,
      ),
    );
  }

  async listExports(
    userId: string,
    jobId: string,
    query: LongClipListDto,
  ): Promise<LongClipPage<LongClipExport>> {
    await this.owned(userId, jobId, LONG_CLIP_ANALYSIS);
    const page = await this.page(userId, LONG_CLIP_EXPORT, query, jobId);
    return {
      ...page,
      items: page.items.map((item) => this.exportResponse(item)),
    };
  }

  async getExport(
    userId: string,
    jobId: string,
    exportId: string,
  ): Promise<LongClipExport> {
    return this.exportResponse(
      await this.owned(userId, exportId, LONG_CLIP_EXPORT, jobId),
    );
  }

  async retryExport(
    userId: string,
    jobId: string,
    exportId: string,
    attempt: number,
  ): Promise<LongClipExport> {
    const work = await this.owned(userId, exportId, LONG_CLIP_EXPORT, jobId);
    if (work.generation === attempt && work.status === 'failed') {
      this.assertEnabled();
      await this.credits
        .retry(exportId, async (session) => {
          const result = await this.work.updateOne(
            { _id: exportId, generation: attempt, status: 'failed' },
            {
              $set: { status: 'queued' },
              $inc: { generation: 1 },
              $unset: { failure: 1 },
            },
            { session },
          );
          if (!result.matchedCount)
            throw new ConflictException('Export attempt already changed');
        })
        .catch(async (error) => {
          const current = await this.owned(
            userId,
            exportId,
            LONG_CLIP_EXPORT,
            jobId,
          );
          if (current.generation !== attempt + 1) throw error;
        });
    } else if (work.generation !== attempt + 1) {
      throw new ConflictException('Retry the current failed export attempt');
    }
    const saved = await this.owned(userId, exportId, LONG_CLIP_EXPORT, jobId);
    await this.enqueueIfActive(saved);
    return this.exportResponse(saved);
  }

  async cancelJob(userId: string, id: string): Promise<LongClipJob> {
    const work = await this.owned(userId, id, LONG_CLIP_ANALYSIS);
    await this.finish(work, 'cancelled', undefined, {}, false);
    return this.getJob(userId, id);
  }

  async cancelExport(
    userId: string,
    jobId: string,
    id: string,
  ): Promise<LongClipExport> {
    const work = await this.owned(userId, id, LONG_CLIP_EXPORT, jobId);
    await this.finish(work, 'cancelled', undefined, {}, false);
    return this.getExport(userId, jobId, id);
  }

  private async signedUrl(
    key: string,
    filename?: string,
  ): Promise<LongClipMediaUrl> {
    return {
      url: await this.storage.getSignedDownloadUrl(
        key,
        MEDIA_URL_LIFETIME,
        filename,
      ),
      expiresInSeconds: MEDIA_URL_LIFETIME,
    };
  }

  async downloadExport(
    userId: string,
    jobId: string,
    id: string,
  ): Promise<LongClipMediaUrl> {
    const work = await this.owned(userId, id, LONG_CLIP_EXPORT, jobId);
    if (work.status !== 'completed' || !work.outputObjectKey)
      throw new ConflictException('Export is not ready for download');
    return this.signedUrl(work.outputObjectKey, `long-clip-${id}.mp4`);
  }

  private summary(work: LongClipWork) {
    return {
      id: work._id,
      stage: work.stage,
      failure: work.failure,
      attempt: work.generation,
      createdAt: work.createdAt.toISOString(),
      updatedAt: work.updatedAt.toISOString(),
    };
  }

  private jobResponse(work: LongClipWork): LongClipJob {
    return {
      ...this.summary(work),
      status: work.status,
      sourceUrl: work.sourceUrl!,
      platform: work.platform!,
      durationRange: work.durationRange!,
      instruction: work.instruction,
      source: work.sourceMetadata
        ? {
            title: work.sourceTitle!,
            durationSeconds: work.sourceMetadata.durationSeconds,
          }
        : undefined,
      suggestions: work.suggestions ?? [],
    };
  }

  private exportResponse(work: LongClipWork): LongClipExport {
    return {
      ...this.summary(work),
      status: work.status as LongClipExport['status'],
      jobId: work.parentId!,
      suggestionId: work.suggestionId!,
      startTime: work.startTime!,
      endTime: work.endTime!,
      captions: work.captions!,
      media: work.outputMedia,
    };
  }

  private queue(kind: LongClipKind) {
    return kind === LONG_CLIP_ANALYSIS ? this.analysisQueue : this.exportQueue;
  }

  private queueId(work: LongClipWork) {
    return `${work._id}-${work.generation}`;
  }

  private async enqueueIfActive(work: LongClipWork) {
    if (work.status !== 'queued' && work.status !== 'processing') return;
    try {
      await this.enqueue(work);
    } catch {
      // Admission is durable. Reconciliation replays this dispatch after Redis recovers.
      this.logger.warn({
        event: 'long_clips.enqueue_failed',
        id: work._id,
        kind: work.kind,
      });
    }
  }

  private async enqueue(work: LongClipWork) {
    await this.queue(work.kind).add(
      work.kind,
      { id: work._id, generation: work.generation },
      {
        jobId: this.queueId(work),
        attempts: 2,
        backoff: { type: 'exponential', delay: 3000 },
        removeOnComplete: true,
        // Keep failures until their durable state and wallet are reconciled.
        removeOnFail: false,
      },
    );
  }

  async reconcile(id: string, failedGeneration?: number) {
    const work = await this.work.findById(id).select({ transcript: 0 }).lean();
    if (!work) return;
    if (failedGeneration !== undefined && failedGeneration !== work.generation)
      return;
    const queued = await this.queue(work.kind).getJob(this.queueId(work));
    if (work.status !== 'queued' && work.status !== 'processing') {
      if (queued && (await queued.getState()) === 'failed')
        await queued.remove();
      return;
    }
    if (!queued) {
      await this.enqueue(work);
    } else if ((await queued.getState()) === 'failed') {
      const failure =
        queued.failedReason === 'source_authorization_required'
          ? 'source_authorization_required'
          : work.kind === LONG_CLIP_ANALYSIS
            ? 'analysis_failed'
            : 'render_failed';
      await this.finish(work, 'failed', failure);
      await queued.remove();
    }
  }

  async begin(kind: LongClipKind, task: LongClipTask) {
    return this.work
      .findOneAndUpdate(
        {
          _id: task.id,
          kind,
          generation: task.generation,
          status: { $in: LONG_CLIP_ACTIVE },
        },
        {
          $set: {
            status: 'processing',
            executionToken: randomUUID(),
            stage: kind === LONG_CLIP_ANALYSIS ? 'preparing_source' : 'cutting',
          },
        },
        { returnDocument: 'after' },
      )
      .lean();
  }

  private current(work: LongClipWork): QueryFilter<LongClipWork> {
    return {
      _id: work._id,
      generation: work.generation,
      status: { $in: LONG_CLIP_ACTIVE },
      executionToken: work.executionToken ?? { $exists: false },
    };
  }

  async stillCurrent(work: LongClipWork) {
    return !!(await this.work.exists(this.current(work)));
  }

  async checkpoint(
    work: LongClipWork,
    fields: Partial<LongClipWork> & { stage?: LongClipStage },
  ) {
    return (
      (await this.work.updateOne(this.current(work), { $set: fields }))
        .matchedCount === 1
    );
  }

  async exportSource(work: LongClipWork) {
    const job = await this.owned(
      work.userId,
      work.parentId!,
      LONG_CLIP_ANALYSIS,
      undefined,
      work.captions,
    );
    this.exportRange(job, {
      startTime: work.startTime,
      endTime: work.endTime,
      captions: work.captions!,
      suggestionId: work.suggestionId!,
    });
    return job;
  }

  async finish(
    work: LongClipWork,
    status: TerminalStatus,
    failure?: LongClipFailure,
    fields: Partial<LongClipWork> = {},
    fenceExecution = true,
  ) {
    return this.credits.transaction(async (session) => {
      const filter = this.current(work);
      if (!fenceExecution) delete filter.executionToken;
      const result = await this.work.updateOne(
        filter,
        {
          $set: { ...fields, status, ...(failure ? { failure } : {}) },
          $unset: { stage: 1, executionToken: 1 },
        },
        { session },
      );
      if (!result.matchedCount) return false;
      const op = await this.credits.operations
        .findOne({ operationId: work._id })
        .session(session);
      if (!op || op.status !== 'reserved' || op.generation !== work.generation)
        throw new Error('Long Clips work has no matching credit authorization');
      const charge =
        status === 'completed'
          ? work.kind === LONG_CLIP_ANALYSIS
            ? clipPrice(fields.sourceMetadata!.durationSeconds, 0, op.pricing)
                .sourceCredits
            : op.authorized
          : 0;
      const delivered =
        status === 'completed' && work.kind === LONG_CLIP_EXPORT
          ? [{ id: work._id, seconds: work.endTime! - work.startTime! }]
          : undefined;
      await this.credits.settle(
        work._id,
        charge,
        delivered,
        undefined,
        session,
      );
      return true;
    });
  }
}
