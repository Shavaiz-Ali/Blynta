import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Model, Types } from 'mongoose';
import { createHash, randomUUID } from 'node:crypto';

import {
  Activity,
  ActivityActorType,
  ActivityCategory,
  ActivityDocument,
  ActivitySeverity,
  ActivityStatus,
  ActivityType,
} from './schemas/activity.schema';
import { ACTIVITIES_QUEUE, ACTIVITY_JOBS } from './activities.constants';

type ObjectIdLike = string | Types.ObjectId;

export function activityTrace(input: CreateActivityInput) {
  return {
    userId: input.userId.toString(),
    activityType: input.type,
    eventId: input.dedupeKey,
    requestId: input.metadata?.requestId,
    actionId: input.metadata?.actionId,
    jobId: input.metadata?.jobId,
    clipId: input.metadata?.clipId,
    entityId: input.entityId?.toString(),
  };
}

export interface CreateActivityInput {
  userId: ObjectIdLike;
  category: ActivityCategory;
  type: ActivityType;
  title: string;
  description?: string;
  activityUrl?: string;
  status?: ActivityStatus;
  severity?: ActivitySeverity;
  actorType?: ActivityActorType;
  actorId?: ObjectIdLike;
  entityType?: string;
  entityId?: ObjectIdLike;
  metadata?: Record<string, unknown>;
  dedupeKey?: string;
  ipAddress?: string;
  userAgent?: string;
  isSystem?: boolean;
}

export interface ListActivitiesOptions {
  page?: number;
  limit?: number;
  category?: ActivityCategory | 'account-auth';
  type?: ActivityType;
  status?: ActivityStatus;
  search?: string;
}

export interface ActivityStatsResult {
  total: number;
  jobsCount: number;
  jobsCompleted: number;
  creditsUsed: number;
  billingEvents: number;
}

export interface ListActivitiesResult {
  activities: ActivityDocument[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

@Injectable()
export class ActivitiesService {
  private readonly logger = new Logger(ActivitiesService.name);
  private readonly DEFAULT_PAGE = 1;
  private readonly DEFAULT_LIMIT = 20;
  private readonly MAX_LIMIT = 100;

  constructor(
    @InjectModel(Activity.name)
    private readonly activityModel: Model<ActivityDocument>,
    @InjectQueue(ACTIVITIES_QUEUE)
    private readonly activitiesQueue: Queue,
  ) {}

  private toObjectId(value: ObjectIdLike): Types.ObjectId {
    if (value instanceof Types.ObjectId) {
      return value;
    }

    if (!Types.ObjectId.isValid(value)) {
      throw new BadRequestException('Invalid ID');
    }

    return new Types.ObjectId(value);
  }

  private escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private isDuplicateKeyError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code: number }).code === 11000
    );
  }

  async create(input: CreateActivityInput): Promise<ActivityDocument> {
    const userId = this.toObjectId(input.userId);
    const actorId = input.actorId ? this.toObjectId(input.actorId) : undefined;
    const entityId = input.entityId
      ? this.toObjectId(input.entityId)
      : undefined;

    const activity = new this.activityModel({
      userId,
      category: input.category,
      type: input.type,
      title: input.title,
      description: input.description,
      activityUrl: input.activityUrl,
      status: input.status ?? ActivityStatus.SUCCESS,
      severity: input.severity ?? ActivitySeverity.INFO,
      actorType:
        input.actorType ??
        (input.isSystem ? ActivityActorType.SYSTEM : ActivityActorType.USER),
      actorId,
      entityType: input.entityType,
      entityId,
      metadata: input.metadata,
      dedupeKey: input.dedupeKey,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      isSystem: input.isSystem ?? false,
    });

    try {
      return await activity.save();
    } catch (error) {
      if (input.dedupeKey && this.isDuplicateKeyError(error)) {
        const existing = await this.activityModel
          .findOne({ dedupeKey: input.dedupeKey })
          .exec();

        if (existing) {
          return existing;
        }
      }

      throw error;
    }
  }

  async createIfNotExists(
    input: CreateActivityInput,
  ): Promise<ActivityDocument> {
    if (!input.dedupeKey) {
      throw new BadRequestException(
        'dedupeKey is required when using createIfNotExists',
      );
    }

    return this.create(input);
  }

  /**
   * Enqueue activity creation asynchronously to avoid blocking the primary business flow.
   * Isolates failures so activity tracking never crashes user operations.
   */
  async queueCreate(input: CreateActivityInput): Promise<void> {
    await this.enqueue(ACTIVITY_JOBS.CREATE, input);
  }

  /**
   * Enqueue activity creation with deduplication guarantee.
   */
  async queueCreateIfNotExists(input: CreateActivityInput): Promise<void> {
    if (!input.dedupeKey) {
      throw new BadRequestException(
        'dedupeKey is required when using queueCreateIfNotExists',
      );
    }

    await this.enqueue(ACTIVITY_JOBS.CREATE_IF_NOT_EXISTS, input);
  }

  private async enqueue(
    name: string,
    input: CreateActivityInput,
  ): Promise<void> {
    // Generate once at the producer; BullMQ retains the key across all attempts.
    // Repeated business events should supply their own stable dedupeKey.
    const dedupeKey = input.dedupeKey ?? `activity:event:${randomUUID()}`;
    const payload = {
      ...input,
      dedupeKey,
      userId: input.userId.toString(),
      actorId: input.actorId?.toString(),
      entityId: input.entityId?.toString(),
    };
    const activityJobId = `activity-${createHash('sha256').update(dedupeKey).digest('hex')}`;
    try {
      await this.activitiesQueue.add(name, payload, {
        jobId: activityJobId,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      });
      this.logger.log(
        JSON.stringify({
          phase: 'activity.enqueued',
          ...activityTrace(payload),
          activityJobId,
        }),
      );
    } catch (err) {
      this.logger.warn(
        JSON.stringify({
          phase: 'activity.enqueue_failed',
          ...activityTrace(payload),
          activityJobId,
          error: err instanceof Error ? err.message : String(err),
        }),
      );
    }
  }

  async listForUser(
    userId: string,
    options: ListActivitiesOptions = {},
  ): Promise<ListActivitiesResult> {
    const userObjectId = this.toObjectId(userId);

    const page = Math.max(this.DEFAULT_PAGE, options.page ?? this.DEFAULT_PAGE);
    const requestedLimit = options.limit ?? this.DEFAULT_LIMIT;
    const limit = Math.min(Math.max(1, requestedLimit), this.MAX_LIMIT);
    const skip = (page - 1) * limit;

    const search = options.search?.trim();
    const keyword = search && new RegExp(this.escapeRegExp(search), 'i');
    const searchId =
      search && /^[a-f\d]{24}$/i.test(search)
        ? new Types.ObjectId(search)
        : undefined;
    const category =
      options.category === 'account-auth'
        ? { $in: [ActivityCategory.ACCOUNT, ActivityCategory.AUTH] }
        : options.category;

    const filter: Record<string, unknown> = {
      userId: userObjectId,
      ...(category && { category }),
      ...(options.type && { type: options.type }),
      ...(options.status && { status: options.status }),
      ...(keyword && {
        $or: [
          { title: keyword },
          { description: keyword },
          { type: keyword },
          { entityType: keyword },
          ...(searchId ? [{ _id: searchId }, { entityId: searchId }] : []),
        ],
      }),
    };

    const [activities, total] = await Promise.all([
      this.activityModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.activityModel.countDocuments(filter).exec(),
    ]);

    return {
      activities,
      total,
      page,
      limit,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    };
  }

  /**
   * Lifetime aggregate counters for the activity log header cards.
   *
   * Aggregated in MongoDB so the numbers stay correct for the whole history
   * instead of only the single page of results the client happens to hold.
   */
  async getStatsForUser(userId: string): Promise<ActivityStatsResult> {
    const userObjectId = this.toObjectId(userId);

    const rows = await this.activityModel
      .aggregate<{
        _id: { category: ActivityCategory; type: ActivityType };
        count: number;
        credits: number;
      }>([
        { $match: { userId: userObjectId } },
        {
          $group: {
            _id: { category: '$category', type: '$type' },
            count: { $sum: 1 },
            credits: {
              $sum: {
                $cond: [
                  { $eq: ['$type', ActivityType.CREDIT_DEDUCT] },
                  { $ifNull: ['$metadata.amount', 0] },
                  0,
                ],
              },
            },
          },
        },
      ])
      .exec();

    let total = 0;
    let jobsCount = 0;
    let jobsCompleted = 0;
    let creditsUsed = 0;
    let billingEvents = 0;

    for (const row of rows) {
      const count = row.count ?? 0;
      total += count;
      if (row._id.category === ActivityCategory.JOB) jobsCount += count;
      if (row._id.type === ActivityType.JOB_COMPLETE) jobsCompleted += count;
      if (row._id.category === ActivityCategory.BILLING) billingEvents += count;
      creditsUsed += row.credits ?? 0;
    }

    return { total, jobsCount, jobsCompleted, creditsUsed, billingEvents };
  }
}
