import { Injectable, Logger } from '@nestjs/common';
import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Job, UnrecoverableError } from 'bullmq';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CreditsService } from '../billing/credits.service';
import { SourceAuthorizationError } from '../billing/source-authorization';
import {
  drainMediaChildren,
  mediaExecution,
} from '../jobs/cancellation-context';
import { LongClipAnalysisService } from './long-clip-analysis.service';
import { LongClipRenderService } from './long-clip-render.service';
import {
  LONG_CLIP_ANALYSIS,
  LONG_CLIP_EXPORT,
  LongClipKind,
  LongClipWork,
} from './long-clips.schema';
import { LongClipsService, LongClipTask } from './long-clips.service';

@Injectable()
export class LongClipExecution {
  private readonly logger = new Logger(LongClipExecution.name);
  constructor(
    private readonly jobs: LongClipsService,
    private readonly credits: CreditsService,
  ) {}

  async run(
    kind: LongClipKind,
    job: Job<LongClipTask>,
    execute: (work: LongClipWork, dir: string) => Promise<void>,
  ) {
    const work = await this.jobs.begin(kind, job.data);
    if (!work) return;
    const abort = new AbortController();
    const timer = setInterval(() => {
      void this.jobs
        .stillCurrent(work)
        .then((current) => {
          if (!current) abort.abort();
        })
        .catch(() => {}); // Publication still verifies the fence inside a transaction.
    }, 3000);
    timer.unref();
    try {
      const dir = await mkdtemp(join(tmpdir(), 'blynta-long-clip-'));
      try {
        await mediaExecution.run(
          { signal: abort.signal, children: new Set() },
          async () => {
            try {
              await this.credits.capture(work._id, work.executionToken!, () =>
                execute(work, dir),
              );
            } finally {
              await drainMediaChildren();
            }
          },
        );
      } finally {
        await rm(dir, { recursive: true, force: true }).catch(() =>
          this.logger.warn({
            event: 'long_clips.scratch_cleanup_failed',
            id: work._id,
          }),
        );
      }
    } catch (error) {
      if (abort.signal.aborted || !(await this.jobs.stillCurrent(work))) return;
      const failure =
        error instanceof SourceAuthorizationError
          ? 'source_authorization_required'
          : kind === LONG_CLIP_ANALYSIS
            ? 'analysis_failed'
            : 'render_failed';
      this.logger.warn({
        event: 'long_clips.execution_failed',
        id: work._id,
        kind,
        generation: work.generation,
        failure,
        errorType: error instanceof Error ? error.name : 'Unknown',
      });
      if (error instanceof UnrecoverableError)
        throw new UnrecoverableError(failure);
      throw new Error(failure);
    } finally {
      clearInterval(timer);
    }
  }

  async reconcileFailure(job?: Job<LongClipTask>) {
    if (!job) return;
    try {
      await this.jobs.reconcile(job.data.id, job.data.generation);
    } catch {
      this.logger.warn({
        event: 'long_clips.reconcile_failed',
        id: job.data.id,
      });
    }
  }
}

@Processor(LONG_CLIP_ANALYSIS, { concurrency: 1, lockDuration: 60000 })
export class LongClipAnalysisProcessor extends WorkerHost {
  constructor(
    private readonly execution: LongClipExecution,
    private readonly analysis: LongClipAnalysisService,
  ) {
    super();
  }

  process(job: Job<LongClipTask>) {
    return this.execution.run(LONG_CLIP_ANALYSIS, job, (work, dir) =>
      this.analysis.analyze(work, dir),
    );
  }

  @OnWorkerEvent('failed')
  onFailed(job?: Job<LongClipTask>) {
    return this.execution.reconcileFailure(job);
  }
}

@Processor(LONG_CLIP_EXPORT, { concurrency: 1, lockDuration: 60000 })
export class LongClipExportProcessor extends WorkerHost {
  constructor(
    private readonly execution: LongClipExecution,
    private readonly renderer: LongClipRenderService,
  ) {
    super();
  }

  process(job: Job<LongClipTask>) {
    return this.execution.run(LONG_CLIP_EXPORT, job, (work, dir) =>
      this.renderer.render(work, dir),
    );
  }

  @OnWorkerEvent('failed')
  onFailed(job?: Job<LongClipTask>) {
    return this.execution.reconcileFailure(job);
  }
}
