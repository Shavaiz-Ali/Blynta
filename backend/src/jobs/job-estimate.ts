import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { CreditsService } from '../billing/credits.service';
import { requiresSourceApproval } from '../billing/source-authorization';
import { highlightPolicy } from '../media/highlight-policy';
import { VideoDownloadService } from '../media/services/video-download.service';
import { UsersService } from '../users/users.service';
import { PreflightJobDto } from './dto/create-job.dto';
import { JobsService } from './jobs.service';
import { JobStatus } from './schemas/job.schema';

export async function estimateJob(
  userId: string,
  input: PreflightJobDto,
  jobs: JobsService,
  users: UsersService,
  credits?: CreditsService,
  download?: VideoDownloadService,
) {
  if (!credits?.enabled || !download)
    throw new ServiceUnavailableException('Usage-based billing is not active');
  const metadata = await download.fetchVideoMetadata(input.sourceUrl);
  if (
    !Number.isFinite(metadata.duration) ||
    metadata.duration <= 0 ||
    metadata.duration > 14400
  )
    throw new BadRequestException(
      'Verified source duration is unavailable or exceeds the four-hour limit',
    );
  let verifiedDuration = metadata.duration;
  if (input.reviewJobId) {
    const failed = await jobs.getJobById(userId, input.reviewJobId);
    if (
      failed.status !== JobStatus.FAILED ||
      failed.sourceUrl !== input.sourceUrl ||
      !requiresSourceApproval(failed.errorMessage)
    )
      throw new BadRequestException(
        'Review the original failed video to request a revised authorization',
      );
    if (
      Number.isFinite(failed.measuredSourceSeconds) &&
      failed.measuredSourceSeconds! > 0
    )
      verifiedDuration = Math.max(
        verifiedDuration,
        failed.measuredSourceSeconds!,
      );
  }
  if (verifiedDuration > 14400)
    throw new BadRequestException(
      'The downloaded source exceeds the supported four-hour limit',
    );
  const sourceSeconds = Math.ceil(verifiedDuration);
  const account = await users.findById(userId);
  const policy = highlightPolicy(account?.plan, sourceSeconds);
  const maxOutputSeconds = input.maxOutputSeconds ?? policy.outputSeconds;
  if (maxOutputSeconds < policy.outputSeconds)
    throw new BadRequestException(
      `Authorize at least ${policy.outputSeconds} output seconds for the ${policy.min}–${policy.max} clip target`,
    );
  return {
    ...(await credits.estimate(
      userId,
      sourceSeconds,
      Math.min(maxOutputSeconds, sourceSeconds),
    )),
    metadataSourceSeconds: metadata.duration,
    clipTargetMin: policy.min,
    clipTargetMax: policy.max,
  };
}
