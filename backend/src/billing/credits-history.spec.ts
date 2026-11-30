import { BadRequestException } from '@nestjs/common';
import type { QueryFilter } from 'mongoose';
import type { CreditEntry } from './credit.schemas';
import { CreditsController } from './credits.controller';
import { CreditsService } from './credits.service';

function fixture() {
  const rows = [
    {
      _id: 'pack',
      type: 'grant',
      metadata: { source: 'credit-pack', paymentId: 'txn_pack' },
    },
    {
      _id: 'old-payment',
      type: 'grant',
      metadata: { source: 'legacy-payment', cycleKey: 'cycle' },
    },
    {
      _id: 'subscription',
      type: 'grant',
      metadata: { cycleKey: 'cycle' },
    },
  ];
  const query = {
    sort: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    lean: jest.fn().mockResolvedValue(rows),
  };
  const entries = {
    find: jest
      .fn<typeof query, [QueryFilter<CreditEntry>]>()
      .mockReturnValue(query),
    countDocuments: jest
      .fn<Promise<number>, [QueryFilter<CreditEntry>]>()
      .mockResolvedValue(41),
  };
  const service = Object.create(CreditsService.prototype, {
    entries: { value: entries },
  }) as CreditsService;
  return { controller: new CreditsController(service), entries, query };
}

const request = { user: { userId: 'account-a' } };

describe('Credit history filters', () => {
  it('applies literal search, type, status and UTC bounds to rows and pagination totals', async () => {
    const { controller, entries, query } = fixture();
    const history = await controller.history(request, {
      page: '2',
      limit: '20',
      type: 'purchase',
      product: 'account',
      status: 'recorded',
      search: '  purchase [special]  ',
      from: '2026-10-01T04:00:00.000Z',
      before: '2026-11-01T04:00:00.000Z',
    });

    expect(entries.find).toHaveBeenCalledWith({
      userId: 'account-a',
      product: 'account',
      type: 'grant',
      'metadata.source': 'credit-pack',
      $and: [{ type: { $ne: 'refund' } }],
      $or: [
        { description: /purchase \[special\]/i },
        { relatedId: /purchase \[special\]/i },
        { operationId: /purchase \[special\]/i },
        { 'metadata.paymentId': /purchase \[special\]/i },
      ],
      createdAt: {
        $gte: new Date('2026-10-01T04:00:00.000Z'),
        $lt: new Date('2026-11-01T04:00:00.000Z'),
      },
    });
    expect(entries.countDocuments.mock.calls[0][0]).toEqual(
      entries.find.mock.calls[0][0],
    );
    expect(query.skip).toHaveBeenCalledWith(20);
    expect(query.limit).toHaveBeenCalledWith(20);
    expect(history).toMatchObject({
      page: 2,
      total: 41,
      totalPages: 3,
      rows: [
        { _id: 'pack', grantSource: 'purchase', relatedId: 'txn_pack' },
        { _id: 'old-payment' },
        { _id: 'subscription', grantSource: 'subscription' },
      ],
    });
    expect(history.rows[1]).not.toHaveProperty('grantSource');
    expect(history.rows[0]).not.toHaveProperty('metadata');
  });

  it('supports exact transaction IDs and rejects invalid filters before querying', async () => {
    const { controller, entries } = fixture();
    const id = 'a'.repeat(24);
    await controller.history(request, { search: id, status: 'refunded' });
    const filter = entries.find.mock.calls[0][0];
    expect(filter.userId).toBe('account-a');
    expect(filter.$and).toEqual([{ type: 'refund' }]);
    expect(filter.$or).toContainEqual({ _id: id });
    expect(() => controller.history(request, { status: 'failed' })).toThrow(
      BadRequestException,
    );
    expect(() =>
      controller.history(request, {
        from: '2026-11-01T00:00:00Z',
        before: '2026-10-01T00:00:00Z',
      }),
    ).toThrow(BadRequestException);
    expect(entries.find).toHaveBeenCalledTimes(1);
  });
});
