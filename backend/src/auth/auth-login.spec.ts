import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { MailService } from '../mail/mail.service';
import { ActivitiesService } from '../activities/activities.service';
import { SsoService } from './sso.service';
import { SecurityLimiter } from '../security/limiter';

describe('Password login failures', () => {
  const user = {
    _id: 'test-user',
    email: 'user@example.test',
    role: 'user',
    isActive: true,
    password: 'synthetic-hash',
  };

  function setup(record: object | null, passwordValid = false) {
    const users = {
      findByEmail: jest.fn().mockResolvedValue(record),
      setPasswordResetToken: jest.fn().mockResolvedValue(undefined),
      findByEmailWithPassword: jest.fn().mockResolvedValue(record),
      validatePassword: jest.fn().mockResolvedValue(passwordValid),
      handleFirstLoginReferralCheck: jest.fn().mockResolvedValue(undefined),
    };
    const jwt = { signAsync: jest.fn().mockResolvedValue('access-token') };
    const activities = { queueCreate: jest.fn().mockResolvedValue(undefined) };
    const mail = {
      queuePasswordResetEmail: jest.fn().mockResolvedValue(undefined),
    };
    const service = new AuthService(
      users as unknown as UsersService,
      mail as unknown as MailService,
      jwt as unknown as JwtService,
      activities as unknown as ActivitiesService,
      {} as SsoService,
      {} as SecurityLimiter,
    );
    return { service, users, jwt, activities, mail };
  }

  it.each([
    [null],
    [{ ...user, isActive: false }],
    [{ ...user, password: undefined }],
    [user],
  ])(
    'keeps failed login responses indistinguishable for %s',
    async (record) => {
      const { service, users, jwt, activities } = setup(record);
      await expect(
        service.validateLogin({
          email: user.email,
          password: 'incorrect-password',
        }),
      ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS', status: 401 });
      expect(jwt.signAsync).not.toHaveBeenCalled();
      expect(activities.queueCreate).not.toHaveBeenCalled();
      expect(users.handleFirstLoginReferralCheck).not.toHaveBeenCalled();
      expect(users.validatePassword).toHaveBeenCalledTimes(1);
    },
  );

  it('still issues an access token for a valid password', async () => {
    const { service, users, activities } = setup(user, true);
    await expect(
      service.validateLogin({
        email: user.email,
        password: 'correct-password',
      }),
    ).resolves.toEqual({
      id: user._id,
      email: user.email,
      role: user.role,
      accessToken: 'access-token',
    });
    expect(users.validatePassword).toHaveBeenCalledWith(
      'correct-password',
      user.password,
    );
    expect(activities.queueCreate).toHaveBeenCalledTimes(1);
  });

  it('uses identical recovery responses for registered and unregistered addresses and queue failures', async () => {
    const known = setup(user);
    const missing = setup(null);
    const overloaded = setup(user);
    overloaded.mail.queuePasswordResetEmail.mockRejectedValue(
      new Error('private SMTP error'),
    );
    const result = await missing.service.requestPasswordReset(user.email);
    await expect(
      known.service.requestPasswordReset(user.email),
    ).resolves.toEqual(result);
    await expect(
      overloaded.service.requestPasswordReset(user.email),
    ).resolves.toEqual(result);
    expect(missing.mail.queuePasswordResetEmail).not.toHaveBeenCalled();
    expect(known.mail.queuePasswordResetEmail).toHaveBeenCalledTimes(1);
  });

});
