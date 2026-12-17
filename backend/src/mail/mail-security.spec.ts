import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { MAIL_JOBS } from './mail.constants';
import { MailProcessor } from './mail.processor';

describe('Mail delivery safety', () => {
  const job = {
    name: MAIL_JOBS.SEND_OTP,
    data: { email: 'recipient@example.test', otp: '123456' },
    id: 'mail-id',
    timestamp: Date.now(),
  } as Job;

  function setup(send: jest.Mock, capReached = false) {
    const claimed = new Set<string>();
    const processor = Object.create(MailProcessor.prototype) as MailProcessor;
    Object.assign(processor, {
      mailProvider: 'gmail',
      mailTransporter: { sendMail: send },
      logger: new Logger('TestMail'),
      security: {
        admitMail: async (id: string) => {
          if (capReached) return 'limited';
          if (claimed.has(id)) return 'duplicate';
          claimed.add(id);
          return 'accepted';
        },
      },
    });
    return processor;
  }

  it('dispatches a duplicate queue delivery once and records acceptance', async () => {
    const send = jest
      .fn()
      .mockResolvedValue({ accepted: ['recipient@example.test'] });
    const log = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => {});
    const worker = setup(send);
    try {
      const result = await Promise.allSettled([
        worker.process(job),
        worker.process(job),
      ]);
      expect(
        result.filter(({ status }) => status === 'fulfilled'),
      ).toHaveLength(1);
      expect(send).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(log.mock.calls)).toContain(
        'auth.verification.sent',
      );
      expect(JSON.stringify(log.mock.calls)).not.toContain(
        'recipient@example.test',
      );
    } finally {
      log.mockRestore();
    }
  });

  it('sanitizes an ambiguous SMTP failure and suppresses its replay', async () => {
    const send = jest
      .fn()
      .mockRejectedValue(
        new Error(
          'provider exception with password=secret and recipient@example.test',
        ),
      );
    const log = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => {});
    const worker = setup(send);
    try {
      await expect(worker.process(job)).rejects.toThrow(
        'Mail provider delivery failed or is unconfirmed',
      );
      await expect(worker.process(job)).rejects.toThrow(
        'Mail delivery suppressed',
      );
      expect(send).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(log.mock.calls)).toContain('mail.delivery_failed');
      expect(JSON.stringify(log.mock.calls)).not.toMatch(
        /secret|recipient@example.test|123456/,
      );
    } finally {
      log.mockRestore();
    }
  });

  it('rejects an expired OTP and respects a closed global mail budget', async () => {
    const send = jest.fn();
    const worker = setup(send, true);
    await expect(
      worker.process({ ...job, timestamp: 0 } as Job),
    ).rejects.toThrow('expired');
    await expect(worker.process(job)).rejects.toThrow('suppressed');
    expect(send).not.toHaveBeenCalled();
  });
});
