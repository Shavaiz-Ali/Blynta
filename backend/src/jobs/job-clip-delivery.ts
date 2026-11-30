import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { JobsService } from './jobs.service';
import { R2Service } from '../storage/r2.service';
import { ActivitiesService } from '../activities/activities.service';
import {
  ActivityActorType,
  ActivityCategory,
  ActivitySeverity,
  ActivityStatus,
  ActivityType,
} from '../activities/schemas/activity.schema';

export const SHORT_CLIP_URL_LIFETIME = 3600;

export async function signShortClip(
  jobs: JobsService,
  storage: R2Service,
  userId: string,
  jobId: string,
  clipId: string,
) {
  const { clip } = await jobs.getClipForDownload(userId, jobId, clipId);
  return storage.getSignedDownloadUrl(
    clip.r2ObjectKey,
    SHORT_CLIP_URL_LIFETIME,
  );
}

export async function requestShortClipDownload(
  jobs: JobsService,
  storage: R2Service,
  activities: ActivitiesService,
  logger: Logger,
  userId: string,
  jobId: string,
  clipId: string,
  actionId: string,
) {
  const requestId = randomUUID();
  const dedupeKey = `activity:download:${userId}:${jobId}:${clipId}:${actionId}`;
  logger.log(
    JSON.stringify({
      phase: 'clip.download_requested',
      requestId,
      actionId,
      userId,
      jobId,
      clipId,
      activityType: ActivityType.CLIP_DOWNLOAD,
      eventId: dedupeKey,
    }),
  );
  const { clip } = await jobs.getClipForDownload(userId, jobId, clipId);

  const signedUrl = await storage.getSignedDownloadUrl(
    clip.r2ObjectKey,
    SHORT_CLIP_URL_LIFETIME,
  );

  await activities.queueCreate({
    userId,
    type: ActivityType.CLIP_DOWNLOAD,
    category: ActivityCategory.JOB,
    title: 'Clip download requested',
    description: 'A download link was generated for your clip.',
    activityUrl: `/my-clips/${jobId}/clips/${clipId}`,
    entityType: 'clip',
    entityId: clip._id,
    actorType: ActivityActorType.USER,
    actorId: userId,
    status: ActivityStatus.SUCCESS,
    severity: ActivitySeverity.INFO,
    dedupeKey,
    metadata: { jobId, clipId, requestId, actionId },
  });

  return { signedUrl, requestId, actionId };
}
