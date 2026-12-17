import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { MAIL_QUEUE, MAIL_JOBS } from './mail.constants';
import { requestTrace } from '../security/request-security';
import { securityDigest } from '../security/security-config';

const DEFAULT_JOB_OPTIONS = {
  attempts: 3,
  backoff: {
    type: 'exponential' as const,
    delay: 2000,
  },
  removeOnComplete: true,
  removeOnFail: { age: 86400, count: 1000 },
};

@Injectable()
export class MailService {
  constructor(
    @InjectQueue(MAIL_QUEUE) private mailQueue: Queue,
    private readonly config: ConfigService,
  ) {}

  async queueOtpEmail(email: string, otp: string): Promise<void> {
    await this.mailQueue.add(
      MAIL_JOBS.SEND_OTP,
      { email, otp, requestId: requestTrace()?.id },
      { ...DEFAULT_JOB_OPTIONS, removeOnFail: true },
    );
  }

  async queuePasswordResetEmail(
    email: string,
    resetToken: string,
  ): Promise<void> {
    await this.mailQueue.add(
      MAIL_JOBS.SEND_PASSWORD_RESET,
      { email, resetToken, requestId: requestTrace()?.id },
      { ...DEFAULT_JOB_OPTIONS, removeOnFail: true },
    );
  }

  async queueWelcomeEmail(email: string, name?: string): Promise<void> {
    const id = securityDigest(
      this.config.get<string>('SECURITY_HMAC_SECRET', ''),
      'mail.welcome',
      email.trim().toLowerCase(),
    );
    await this.mailQueue.add(
      MAIL_JOBS.SEND_WELCOME,
      { email, name },
      { ...DEFAULT_JOB_OPTIONS, deduplication: { id, ttl: 86400000 } },
    );
  }

  async queueReferralInviteEmail(
    toEmail: string,
    referrerName: string,
    referralLink: string,
  ): Promise<void> {
    await this.mailQueue.add(
      MAIL_JOBS.SEND_REFERRAL_INVITE,
      { toEmail, referrerName, referralLink },
      DEFAULT_JOB_OPTIONS,
    );
  }

  async queueReferralRewardEmail(
    email: string,
    creditsEarned: number,
    totalCredits: number,
  ): Promise<void> {
    await this.mailQueue.add(
      MAIL_JOBS.SEND_REFERRAL_REWARD,
      { email, creditsEarned, totalCredits },
      DEFAULT_JOB_OPTIONS,
    );
  }

  async queueJobCompletedEmail(
    email: string,
    videoTitle: string,
    clipCount: number,
    jobId: string,
  ): Promise<void> {
    await this.mailQueue.add(
      MAIL_JOBS.SEND_JOB_COMPLETED,
      { email, videoTitle, clipCount, jobId },
      {
        ...DEFAULT_JOB_OPTIONS,
        jobId: `job-completed-${jobId}`,
        removeOnComplete: false,
      },
    );
  }

  async queueJobFailedEmail(
    email: string,
    videoTitle: string,
    jobId: string,
  ): Promise<void> {
    await this.mailQueue.add(
      MAIL_JOBS.SEND_JOB_FAILED,
      { email, videoTitle, jobId },
      {
        ...DEFAULT_JOB_OPTIONS,
        jobId: `job-failed-${jobId}`,
        removeOnComplete: false,
      },
    );
  }

  async queueSubscriptionActivatedEmail(
    email: string,
    plan: string,
    credits: number,
    /** Optional stable job ID — BullMQ silently skips if already queued/processed */
    dedupeJobId?: string,
  ): Promise<void> {
    await this.mailQueue.add(
      MAIL_JOBS.SEND_SUBSCRIPTION_ACTIVATED,
      { email, plan, credits },
      {
        ...DEFAULT_JOB_OPTIONS,
        // BullMQ dedup: if a job with this ID is already in the queue
        // (waiting, delayed, or active), the new add() is silently ignored.
        ...(dedupeJobId ? { jobId: dedupeJobId } : {}),
      },
    );
  }
}
