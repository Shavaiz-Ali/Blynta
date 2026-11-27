import { Injectable, Logger } from '@nestjs/common';
import { join } from 'node:path';
import {
  assertNotCancelled,
  ProcessingCancelled,
} from '../jobs/cancellation-context';
import { CaptionBurningService } from '../media/services/caption-burning.service';
import { ClipCuttingService } from '../media/services/clip-cutting.service';
import {
  mediaDisplayAspect,
  MediaInspectionService,
} from '../media/services/media-inspection.service';
import { assertTranscript } from '../media/transcript-validation';
import { R2Service } from '../storage/r2.service';
import { mediaHash } from './long-clip-media';
import { sliceLongClipTranscript } from './long-clip-selection';
import { LongClipWork } from './long-clips.schema';
import { LongClipsService } from './long-clips.service';

@Injectable()
export class LongClipRenderService {
  private readonly logger = new Logger(LongClipRenderService.name);

  constructor(
    private readonly jobs: LongClipsService,
    private readonly storage: R2Service,
    private readonly inspection: MediaInspectionService,
    private readonly cutting: ClipCuttingService,
    private readonly captions: CaptionBurningService,
  ) {}

  async render(work: LongClipWork, dir: string) {
    const job = await this.jobs.exportSource(work);
    const source = join(dir, 'source.mp4');
    await this.storage.downloadToLocal(job.sourceObjectKey!, source);
    if ((await mediaHash(source)) !== job.sourceVersion)
      throw new Error('Render source checksum mismatch');
    const { startTime, endTime } = {
      startTime: work.startTime!,
      endTime: work.endTime!,
    };
    const duration = endTime - startTime;
    const expectedAspect = mediaDisplayAspect(job.sourceMetadata!);
    if (!expectedAspect) throw new Error('Missing verified source aspect');
    const raw = join(dir, 'clip.mp4');
    await this.cutting.cutSourceRange(source, startTime, endTime, raw);
    let output = raw;
    if (work.captions) {
      assertTranscript(job.transcript, job.sourceMetadata!.durationSeconds);
      const segments = sliceLongClipTranscript(job.transcript, {
        startTime,
        endTime,
      });
      if (segments.length) {
        if (!(await this.jobs.checkpoint(work, { stage: 'captioning' })))
          throw new ProcessingCancelled();
        output = join(dir, 'captioned.mp4');
        await this.captions.burnCaptions(
          raw,
          segments,
          output,
          undefined,
          duration,
          undefined,
          {
            width: Math.max(1, Math.round(1080 * expectedAspect)),
            height: 1080,
          },
        );
      }
    }

    const media = await this.inspection.inspect(output, true, 'mov');
    const aspect = mediaDisplayAspect(media);
    const tolerance = Math.max(0.2, 1 / (media.fps ?? 5) + 0.05);
    if (
      !media.hasVideo ||
      !media.hasAudio ||
      !media.width ||
      !media.height ||
      !aspect ||
      Math.abs(aspect / expectedAspect - 1) > 0.005 ||
      Math.abs(media.durationSeconds - duration) > tolerance
    )
      throw new Error(
        'Rendered MP4 failed duration, audio or aspect verification',
      );

    assertNotCancelled();
    if (!(await this.jobs.checkpoint(work, { stage: 'uploading' })))
      throw new ProcessingCancelled();
    const outputObjectKey = `job-sources/long-clips/${job._id}/exports/${work._id}/${work.executionToken}.mp4`;
    await this.storage.uploadFile(output, outputObjectKey);
    const committed = await this.jobs.finish(work, 'completed', undefined, {
      outputObjectKey,
      outputMedia: {
        durationSeconds: media.durationSeconds,
        width: media.width,
        height: media.height,
        displayAspectRatio: aspect,
      },
    });
    if (!committed)
      await this.storage
        .deleteFile(outputObjectKey)
        .catch(() =>
          this.logger.warn({
            event: 'long_clips.uncommitted_output_cleanup_failed',
            id: work._id,
          }),
        );
  }
}
