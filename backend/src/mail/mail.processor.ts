import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job, Queue, UnrecoverableError } from 'bullmq';
import { Resend } from 'resend';
import nodemailer, { Transporter } from 'nodemailer';
import { MAIL_QUEUE, MAIL_JOBS } from './mail.constants';
import { SecurityLimiter } from '../security/limiter';
import {
  otpEmailTemplate,
  passwordResetEmailTemplate,
  welcomeEmailTemplate,
  referralInviteEmailTemplate,
  referralRewardEmailTemplate,
  jobCompletedEmailTemplate,
  jobFailedEmailTemplate,
  subscriptionActivatedEmailTemplate,
} from './templates/mail.templates';

@Processor(MAIL_QUEUE, {
  concurrency: 2,
  lockDuration: 30_000,
  stalledInterval: 15_000,
  maxStalledCount: 3,
})
export class MailProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(MailProcessor.name);
  private resend?: Resend;
  private mailTransporter?: Transporter;
  private readonly mailProvider: string;
  private readonly fromAddress: string;
  private readonly frontendUrl: string;

  constructor(
    private configService: ConfigService,
    private readonly security: SecurityLimiter,
    @InjectQueue(MAIL_QUEUE) private readonly queue: Queue,
  ) {
    super();

    this.mailProvider = this.configService.get<string>(
      'MAIL_PROVIDER',
      'resend',
    );
    this.fromAddress = this.configService.get<string>(
      'MAIL_FROM_ADDRESS',
      'Blynta <onboarding@resend.dev>',
    );
    this.frontendUrl = (
      this.configService.get<string>('FRONTEND_URL', 'http://localhost:3000') ||
      'http://localhost:3000'
    ).replace(/\/$/, '');

    if (this.mailProvider === 'gmail') {
      const mailUser = this.configService.get<string>('MAIL_USER');
      const mailPassword = this.configService.get<string>('MAIL_PASSWORD');

      if (!mailUser || !mailPassword) {
        throw new Error(
          'MAIL_USER and MAIL_PASSWORD are required when MAIL_PROVIDER=gmail',
        );
      }

      const mailHost = this.configService.get<string>(
        'MAIL_HOST',
        'smtp.gmail.com',
      );
      const mailPort = this.configService.get<number>('MAIL_PORT', 587);

      this.mailTransporter = nodemailer.createTransport({
        host: mailHost,
        port: mailPort,
        secure: mailPort === 465,
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 30_000,
        auth: {
          user: mailUser,
          pass: mailPassword,
        },
      });

      this.logger.log('Mail provider configured: Gmail SMTP');
    } else if (this.mailProvider === 'resend') {
      const apiKey = this.configService.get<string>('RESEND_API_KEY');

      if (!apiKey) {
        throw new Error('RESEND_API_KEY is required when MAIL_PROVIDER=resend');
      }

      this.resend = new Resend(apiKey);
      this.logger.log('Mail provider configured: Resend');
    } else {
      throw new Error('Unsupported MAIL_PROVIDER');
    }
  }

  async onModuleInit() {
    await this.queue.setGlobalConcurrency(
      this.configService.get<number>('MAIL_GLOBAL_CONCURRENCY', 2),
    );
  }

  private async sendEmail(
    to: string,
    subject: string,
    html: string,
  ): Promise<void> {
    if (this.mailProvider === 'gmail') {
      if (!this.mailTransporter) {
        throw new Error('Gmail mail transporter is not initialized');
      }

      const response = await this.mailTransporter.sendMail({
        from: this.fromAddress,
        to,
        subject,
        html,
      });

      if (!response.accepted?.length)
        throw new Error('SMTP did not accept the recipient');
      return;
    }

    if (this.mailProvider === 'resend') {
      if (!this.resend) {
        throw new Error('Resend client is not initialized');
      }

      const response = await this.resend.emails.send({
        from: this.fromAddress,
        to,
        subject,
        html,
      });

      if (response.error) throw new Error('Mail provider rejected the request');
      return;
    }

    throw new Error('Unsupported MAIL_PROVIDER');
  }

  async process(job: Job): Promise<void> {
    if (!job.id || !Object.values(MAIL_JOBS).some((name) => name === job.name))
      throw new UnrecoverableError('Invalid mail job');
    const requestId: unknown = job.data.requestId;
    const context = {
      kind: job.name,
      requestId:
        typeof requestId === 'string' &&
        /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(requestId)
          ? requestId
          : undefined,
    };
    const isOtp = job.name === MAIL_JOBS.SEND_OTP;
    const isReset = job.name === MAIL_JOBS.SEND_PASSWORD_RESET;
    const lifetime = isOtp ? 600_000 : isReset ? 3_600_000 : 86_400_000;
    if (Date.now() - job.timestamp >= lifetime) {
      this.logger.warn(JSON.stringify({ event: 'mail.expired', ...context }));
      throw new UnrecoverableError('Mail job expired');
    }
    const admitted = await this.mailAdmission(job.id);
    if (admitted !== 'accepted') {
      this.logger.warn(
        JSON.stringify({
          event:
            admitted === 'limited'
              ? 'mail.safety_limit.exceeded'
              : 'mail.duplicate_suppressed',
          ...context,
        }),
      );
      throw new UnrecoverableError('Mail delivery suppressed');
    }
    try {
      await this.dispatch(job);
      this.logger.log(
        JSON.stringify({
          event: isOtp
            ? 'auth.verification.sent'
            : isReset
              ? 'auth.password_reset.sent'
              : 'mail.accepted',
          ...context,
        }),
      );
    } catch {
      // SMTP can accept a message before a connection fails. An ambiguous
      // provider outcome must not dispatch the same job again.
      this.logger.error(
        JSON.stringify({ event: 'mail.delivery_failed', ...context }),
      );
      throw new UnrecoverableError(
        'Mail provider delivery failed or is unconfirmed',
      );
    }
  }

  private async mailAdmission(jobId: string) {
    let deadline: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      deadline = setTimeout(
        () => reject(new Error('Mail delivery guard unavailable')),
        1500,
      );
    });
    try {
      return await Promise.race([this.security.admitMail(jobId), timeout]);
    } catch {
      throw new Error('Mail delivery guard unavailable');
    } finally {
      clearTimeout(deadline);
    }
  }

  private async dispatch(job: Job) {
    switch (job.name) {
      case MAIL_JOBS.SEND_OTP: {
        const { email, otp } = job.data;
        const { subject, html } = otpEmailTemplate(otp);
        await this.sendEmail(email, subject, html);
        break;
      }

      case MAIL_JOBS.SEND_PASSWORD_RESET: {
        const { email, resetToken } = job.data;
        const resetOrigin = this.configService.get<string>(
          'AUTH_APP_URL',
          this.frontendUrl,
        );
        const resetUrl = `${resetOrigin}/reset-password?token=${resetToken}`;
        const { subject, html } = passwordResetEmailTemplate(resetUrl);
        await this.sendEmail(email, subject, html);
        break;
      }

      case MAIL_JOBS.SEND_WELCOME: {
        const { email, name } = job.data;
        const dashboardUrl = `${this.frontendUrl}/dashboard`;
        const { subject, html } = welcomeEmailTemplate(
          name || '',
          dashboardUrl,
        );
        await this.sendEmail(email, subject, html);
        break;
      }

      case MAIL_JOBS.SEND_REFERRAL_INVITE: {
        const { toEmail, referrerName, referralLink } = job.data;
        const { subject, html } = referralInviteEmailTemplate(
          referrerName,
          referralLink,
        );
        await this.sendEmail(toEmail, subject, html);
        break;
      }

      case MAIL_JOBS.SEND_REFERRAL_REWARD: {
        const { email, creditsEarned, totalCredits } = job.data;
        const dashboardUrl = `${this.frontendUrl}/dashboard`;
        const { subject, html } = referralRewardEmailTemplate(
          creditsEarned,
          totalCredits,
          dashboardUrl,
        );
        await this.sendEmail(email, subject, html);
        break;
      }

      case MAIL_JOBS.SEND_JOB_COMPLETED: {
        const { email, videoTitle, clipCount, jobId } = job.data;
        const jobUrl = `${this.frontendUrl}/dashboard/jobs/${jobId}`;
        const { subject, html } = jobCompletedEmailTemplate(
          videoTitle,
          clipCount,
          jobUrl,
        );
        await this.sendEmail(email, subject, html);
        break;
      }

      case MAIL_JOBS.SEND_JOB_FAILED: {
        const { email, videoTitle, jobId } = job.data;
        const retryUrl = `${this.frontendUrl}/dashboard/jobs/${jobId}`;
        const { subject, html } = jobFailedEmailTemplate(videoTitle, retryUrl);
        await this.sendEmail(email, subject, html);
        break;
      }

      case MAIL_JOBS.SEND_SUBSCRIPTION_ACTIVATED: {
        const { email, plan, credits } = job.data;
        const billingUrl = `${this.frontendUrl}/billing`;
        const { subject, html } = subscriptionActivatedEmailTemplate(
          plan,
          credits,
          billingUrl,
        );
        await this.sendEmail(email, subject, html);
        break;
      }

      default:
        throw new Error('Unknown mail job type');
    }
  }
}
