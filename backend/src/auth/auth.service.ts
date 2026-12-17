import { SsoService } from './sso.service';
import {
  BadRequestException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { DomainException } from '../common/exceptions/domain.exception';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { CreateUserDto } from '../users/dto/create-user.dto';
import { LoginDto } from './dto/login.dto';
import { SocialLoginDto } from './dto/social-login.dto';
import { AuthProvider } from '../users/schemas/user.schema';
import {
  DuplicateEmailException,
  InvalidCredentialsException,
} from '../common/exceptions';
import { Types } from 'mongoose';
import { SecurityLimiter } from '../security/limiter';
import { requestTrace, SecurityThrottle } from '../security/request-security';
import { randomBytes, randomInt } from 'crypto';
import { MailService } from '../mail/mail.service';
import { ActivitiesService } from '../activities/activities.service';
import {
  ActivityActorType,
  ActivityCategory,
  ActivitySeverity,
  ActivityStatus,
  ActivityType,
} from '../activities/schemas/activity.schema';

const dummyPassword =
  '$2b$10$ZDZrCyb88rdqCezKGaeuGOhh7UETN3iWHgNzdWWYV66O.aTmZt4ye';
const neutralVerification =
  'If this address can be verified, a code will be sent.';
const neutralRecovery =
  'If an account exists for that address, a reset link will be sent.';

export interface AuthResult {
  id: string;
  email: string;
  role: string;
  accessToken: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private usersService: UsersService,
    private mailService: MailService,
    private jwtService: JwtService,
    private activitiesService: ActivitiesService,
    private sso: SsoService,
    private limiter: SecurityLimiter,
  ) {}

  async signup(dto: CreateUserDto) {
    dto = { ...dto, email: dto.email.trim().toLowerCase() };
    const refCode = dto.ref || dto.referralCode;
    // The legacy id field remains an opaque registration reference.
    const result = { id: new Types.ObjectId().toHexString(), email: dto.email };
    let user: Awaited<ReturnType<UsersService['create']>>;
    try {
      user = await this.usersService.create(dto, refCode);
    } catch (error: unknown) {
      if (
        error instanceof DuplicateEmailException ||
        (error &&
          typeof error === 'object' &&
          'code' in error &&
          error.code === 11000 &&
          'keyPattern' in error &&
          error.keyPattern &&
          typeof error.keyPattern === 'object' &&
          'email' in error.keyPattern)
      )
        return result;
      throw error;
    }

    await this.sendVerification(user);

    await this.activitiesService
      .queueCreate({
        userId: user._id,
        type: ActivityType.AUTH_REGISTER,
        category: ActivityCategory.AUTH,
        title: 'Account created',
        description: 'Your Blynta account was registered successfully.',
        activityUrl: '/dashboard',
        entityType: 'user',
        entityId: user._id,
        actorType: ActivityActorType.USER,
        actorId: user._id,
        status: ActivityStatus.SUCCESS,
        severity: ActivitySeverity.SUCCESS,
      })
      .catch(() => this.logSecurityFailure('auth.signup.activity_failed'));

    return result;
  }

  async validateLogin(dto: LoginDto): Promise<AuthResult> {
    const user = await this.usersService.findByEmailWithPassword(
      dto.email.trim().toLowerCase(),
    );
    const isValid = await this.usersService.validatePassword(
      dto.password,
      user?.password || dummyPassword,
    );
    if (!user?.isActive || !user.password || !isValid)
      throw new InvalidCredentialsException();
    await this.usersService.handleFirstLoginReferralCheck(user._id.toString());

    const id = user._id.toString();
    const trace = requestTrace();
    if (trace) trace.userId = id;
    const accessToken = await this.jwtService.signAsync({
      sub: id,
      email: user.email,
      role: user.role,
    });

    await this.activitiesService.queueCreate({
      userId: user._id,
      type: ActivityType.AUTH_LOGIN,
      category: ActivityCategory.AUTH,
      title: 'Logged in',
      description: 'You successfully logged in to your Blynta account.',
      activityUrl: '/dashboard',
      entityType: 'user',
      entityId: user._id,
      actorType: ActivityActorType.USER,
      actorId: user._id,
      status: ActivityStatus.SUCCESS,
      severity: ActivitySeverity.INFO,
    });

    return { id, email: user.email, role: user.role, accessToken };
  }

  async validateSocialLogin(
    dto: SocialLoginDto,
    provider: AuthProvider,
  ): Promise<AuthResult> {
    const user = await this.usersService.findOrCreateFromSocialProvider({
      provider,
      providerId: dto.providerId,
      email: dto.email,
      name: dto.name,
      avatarUrl: dto.avatarUrl,
    });

    if (!user.isActive) throw new InvalidCredentialsException();

    if (!user.hasLoggedInOnce) {
      await this.mailService
        .queueWelcomeEmail(user.email, user.name)
        .catch(() => this.logSecurityFailure('auth.welcome.queue_failed'));
    }

    await this.usersService.handleFirstLoginReferralCheck(user._id.toString());

    const id = user._id.toString();
    const trace = requestTrace();
    if (trace) trace.userId = id;
    const accessToken = await this.jwtService.signAsync({
      sub: id,
      email: user.email,
      role: user.role,
    });

    await this.activitiesService.queueCreate({
      userId: user._id,
      type: ActivityType.AUTH_LOGIN,
      category: ActivityCategory.AUTH,
      title: `Logged in with ${provider.toUpperCase()}`,
      description: `You logged in via ${provider}.`,
      activityUrl: '/dashboard',
      entityType: 'user',
      entityId: user._id,
      actorType: ActivityActorType.USER,
      actorId: user._id,
      status: ActivityStatus.SUCCESS,
      severity: ActivitySeverity.INFO,
      metadata: { provider },
    });

    return { id, email: user.email, role: user.role, accessToken };
  }

  async verifyIdentityToken(token: string): Promise<{ sub: string }> {
    try {
      return await this.jwtService.verifyAsync<{ sub: string }>(token);
    } catch {
      throw new InvalidCredentialsException();
    }
  }

  private generateOtp(): string {
    return randomInt(100000, 1000000).toString();
  }

  async verifyOtp(email: string, otp: string) {
    const user = await this.usersService.findByEmail(
      email.trim().toLowerCase(),
    );
    if (!user?.isActive) {
      await this.usersService.validatePassword(otp, dummyPassword);
      throw new BadRequestException('Invalid or expired code');
    }

    const isValid = await this.usersService.verifyOtpCode(
      user._id.toString(),
      otp,
      async (artifact) => {
        try {
          const decision = await this.limiter.consume([['otp.code', artifact]]);
          if (decision?.allowed) return true;
          const trace = requestTrace();
          if (trace) trace.policy = 'otp.code';
          return false;
        } catch {
          throw new SecurityThrottle(503, 3);
        }
      },
    );
    if (!isValid) {
      throw new BadRequestException('Invalid or expired code');
    }

    const trace = requestTrace();
    if (trace) trace.userId = user._id.toString();
    await this.mailService
      .queueWelcomeEmail(user.email, user.name)
      .catch(() => this.logSecurityFailure('auth.welcome.queue_failed'));
    await this.usersService.handleFirstLoginReferralCheck(user._id.toString());

    const accessToken = await this.jwtService.signAsync({
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
    });

    await this.activitiesService.queueCreate({
      userId: user._id,
      type: ActivityType.AUTH_LOGIN,
      category: ActivityCategory.AUTH,
      title: 'Email verified and logged in',
      description: 'Your email was verified and you logged in.',
      activityUrl: '/dashboard',
      entityType: 'user',
      entityId: user._id,
      actorType: ActivityActorType.USER,
      actorId: user._id,
      status: ActivityStatus.SUCCESS,
      severity: ActivitySeverity.INFO,
    });

    return { message: 'Email verified successfully', accessToken };
  }

  async resendOtp(email: string) {
    const user = await this.usersService.findByEmail(
      email.trim().toLowerCase(),
    );
    if (user?.isActive && !user.emailVerified)
      await this.sendVerification(user);
    return { message: neutralVerification };
  }

  private async sendVerification(user: {
    _id: { toString(): string };
    email: string;
  }) {
    try {
      const otp = this.generateOtp();
      await this.usersService.setOtp(user._id.toString(), otp);
      await this.mailService.queueOtpEmail(user.email, otp);
    } catch {
      this.logSecurityFailure('auth.verification.queue_failed');
    }
  }

  private logSecurityFailure(event: string) {
    this.logger.warn(JSON.stringify({ event, requestId: requestTrace()?.id }));
  }

  async requestPasswordReset(email: string) {
    const user = await this.usersService.findByEmail(
      email.trim().toLowerCase(),
    );
    if (!user?.isActive) return { message: neutralRecovery };

    try {
      const token = randomBytes(32).toString('hex');
      await this.usersService.setPasswordResetToken(user._id.toString(), token);
      await this.mailService.queuePasswordResetEmail(user.email, token);
    } catch {
      this.logSecurityFailure('auth.password_reset.queue_failed');
      return { message: neutralRecovery };
    }
    await this.activitiesService
      .queueCreate({
        userId: user._id,
        type: ActivityType.AUTH_PASSWORD_RESET_REQUEST,
        category: ActivityCategory.AUTH,
        title: 'Password reset requested',
        description: 'A password reset was requested for your account.',
        activityUrl: '/login',
        entityType: 'user',
        entityId: user._id,
        actorType: ActivityActorType.USER,
        actorId: user._id,
        status: ActivityStatus.SUCCESS,
        severity: ActivitySeverity.INFO,
      })
      .catch(() =>
        this.logSecurityFailure('auth.password_reset.activity_failed'),
      );
    return { message: neutralRecovery };
  }

  async validateResetToken(token: string) {
    const user = await this.usersService.findByValidResetToken(token);
    return user
      ? { valid: true as const }
      : { valid: false as const, reason: 'TOKEN_INVALID_OR_EXPIRED' as const };
  }

  private invalidResetToken() {
    return new DomainException(
      'This password reset link is invalid or has expired.',
      HttpStatus.BAD_REQUEST,
      'TOKEN_INVALID_OR_EXPIRED',
    );
  }

  async resetPassword(token: string, newPassword: string) {
    const user = await this.usersService.findByValidResetToken(token);
    if (!user) {
      throw this.invalidResetToken();
    }

    const consumed = await this.usersService.resetPassword(
      user._id.toString(),
      newPassword,
      user.passwordResetToken,
    );
    if (!consumed) throw this.invalidResetToken();
    await this.sso.revokeUser(user._id.toString());

    await this.activitiesService.queueCreate({
      userId: user._id,
      type: ActivityType.AUTH_PASSWORD_RESET_COMPLETE,
      category: ActivityCategory.AUTH,
      title: 'Password reset completed',
      description: 'Your account password was successfully reset.',
      activityUrl: '/login',
      entityType: 'user',
      entityId: user._id,
      actorType: ActivityActorType.USER,
      actorId: user._id,
      status: ActivityStatus.SUCCESS,
      severity: ActivitySeverity.SUCCESS,
    });

    return { message: 'Password reset successfully' };
  }
}
