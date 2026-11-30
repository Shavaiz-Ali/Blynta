import {
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import { AuthGuard } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';
import { ZodValidationPipe } from 'nestjs-zod';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import request, { type Response } from 'supertest';
import { ActivitiesService } from '../activities/activities.service';
import { BillingRateLimitGuard } from '../billing/billing-rate-limit.guard';
import { INITIAL_PRICING } from '../billing/credit-pricing';
import type { CreditOperation } from '../billing/credit.schemas';
import { CreditsService } from '../billing/credits.service';
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { JobsService } from '../jobs/jobs.service';
import { Job, JobStatus, SourcePlatform } from '../jobs/schemas/job.schema';
import {
  LONG_CLIP_ANALYSIS,
  LONG_CLIP_EXPORT,
  LONG_CLIP_WORK,
  LongClipWork,
} from '../long-clips/long-clips.schema';
import { LongClipsService } from '../long-clips/long-clips.service';
import { VideoDownloadService } from '../media/services/video-download.service';
import { R2Service } from '../storage/r2.service';
import { UsersService } from '../users/users.service';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

const owner = new Types.ObjectId().toHexString();
const other = new Types.ObjectId().toHexString();
const youtube = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const vimeo = 'https://vimeo.com/123456';
const shortId = new Types.ObjectId().toHexString();
const shortClipId = new Types.ObjectId().toHexString();
const longId = randomUUID();
const candidateId = 'a'.repeat(32);
const recent = new Date('2026-10-02T00:00:00Z');
const old = new Date('2026-10-01T00:00:00Z');

type Filter = Record<string, unknown>;
type Row = Record<string, unknown>;

function value(field: unknown) {
  if (field instanceof Date) return field.getTime();
  if (field instanceof Types.ObjectId) return field.toHexString();
  return field;
}

function match(row: Row, filter: Filter): boolean {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === '$or')
      return (expected as Filter[]).some((part) => match(row, part));
    const field = value(row[key]);
    if (expected && typeof expected === 'object') {
      if ('$lt' in expected) {
        const boundary = value(expected.$lt);
        return (
          (typeof field === 'number' &&
            typeof boundary === 'number' &&
            field < boundary) ||
          (typeof field === 'string' &&
            typeof boundary === 'string' &&
            field < boundary)
        );
      }
      if ('$in' in expected)
        return (expected.$in as unknown[]).some(
          (item) =>
            value(item) === field || (item === null && field === undefined),
        );
      if ('$exists' in expected)
        return (field !== undefined) === expected.$exists;
      if ('$ne' in expected) return field !== expected.$ne;
    }
    return expected === null ? field == null : field === value(expected);
  });
}

function query<T>(load: () => T) {
  const exec = () => Promise.resolve().then(load);
  const result = {
    exec,
    lean: exec,
    then: <U>(resolve: (body: T) => U) => exec().then(resolve),
    select: () => result,
    session: () => result,
  };
  return result;
}

function collection(rows: Row[]) {
  return {
    findOne: (filter: Filter) =>
      query(() => rows.find((row) => match(row, filter)) ?? null),
    find: (filter: Filter) => {
      let limit = Infinity;
      let sorted = false;
      const result = Object.assign(
        query(() => {
          const found = rows.filter((row) => match(row, filter));
          if (sorted)
            found.sort(
              (a, b) =>
                (b.createdAt as Date).getTime() -
                  (a.createdAt as Date).getTime() ||
                (String(a._id) < String(b._id) ? 1 : -1),
            );
          return found.slice(0, limit);
        }),
        {
          select: () => result,
          sort: () => {
            sorted = true;
            return result;
          },
          limit: (n: number) => {
            limit = n;
            return result;
          },
        },
      );
      return result;
    },
    update: (
      filter: Filter,
      update: { $set?: Row; $inc?: Record<string, number>; $unset?: Row },
    ) => {
      const row = rows.find((row) => match(row, filter));
      if (!row) return null;
      Object.assign(row, update.$set);
      for (const [key, by] of Object.entries(update.$inc ?? {}))
        row[key] = Number(row[key] ?? 0) + by;
      for (const key of Object.keys(update.$unset ?? {})) delete row[key];
      return row;
    },
  };
}

function fixture() {
  const shortRows: Row[] = [
    {
      _id: shortId,
      userId: owner,
      status: JobStatus.COMPLETED,
      sourceUrl: youtube,
      sourcePlatform: SourcePlatform.YOUTUBE,
      createdAt: old,
      updatedAt: old,
      videoDuration: 150,
      clips: [
        {
          _id: shortClipId,
          status: JobStatus.COMPLETED,
          startTime: 15,
          endTime: 45,
          hasCaptions: true,
          r2ObjectKey: 'legacy-short.mp4',
        },
      ],
      highlights: [
        {
          startTime: 15,
          endTime: 45,
          clipTitle: 'Thirty seconds',
          clipDescription: 'Paid detail',
          tags: ['story'],
        },
      ],
    },
  ];
  const longRows: Row[] = [
    {
      _id: longId,
      userId: owner,
      kind: LONG_CLIP_ANALYSIS,
      sourceUrl: vimeo,
      platform: 'vimeo',
      durationRange: '10-20',
      status: 'completed',
      generation: 0,
      createdAt: old,
      updatedAt: old,
      sourceObjectKey: 'legacy-long-source.mp4',
      sourceMetadata: { durationSeconds: 1800 },
      suggestions: [
        {
          id: candidateId,
          startTime: 10,
          endTime: 1210,
          title: 'Twenty minutes',
          summary: 'One complete story',
        },
      ],
    },
  ];
  const short = collection(shortRows);
  const long = collection(longRows);
  class ShortJob {
    static find = short.find;
    static findOne = short.findOne;
    static findById = (_id: string) => short.findOne({ _id });
    static findOneAndUpdate = (
      filter: Filter,
      update: Parameters<typeof short.update>[1],
    ) => query(() => short.update(filter, update));
    constructor(private readonly fields: Row) {}
    save(options: { session: unknown }) {
      expect(options.session).toBeTruthy();
      const row = {
        ...this.fields,
        clips: [],
        createdAt: recent,
        updatedAt: recent,
      };
      shortRows.push(row);
      return Promise.resolve(row);
    }
  }
  const longWork = {
    ...long,
    findById: (_id: string) => long.findOne({ _id }),
    create: ([fields]: Row[], options: { session: unknown }) => {
      expect(options.session).toBeTruthy();
      longRows.push({ createdAt: recent, updatedAt: recent, ...fields });
      return Promise.resolve();
    },
    updateOne: (filter: Filter, update: Parameters<typeof long.update>[1]) =>
      Promise.resolve({ matchedCount: long.update(filter, update) ? 1 : 0 }),
    aggregate: ([{ $match }]: { $match: Filter }[]) => {
      const groups = new Map<
        string,
        { _id: string; active: number; completed: number; updatedAt: Date }
      >();
      for (const row of longRows.filter((item) => match(item, $match))) {
        const id = String(row.parentId);
        const group = groups.get(id) ?? {
          _id: id,
          active: 0,
          completed: 0,
          updatedAt: old,
        };
        group.active += ['queued', 'processing'].includes(String(row.status))
          ? 1
          : 0;
        group.completed += row.status === 'completed' ? 1 : 0;
        if ((row.updatedAt as Date) > group.updatedAt)
          group.updatedAt = row.updatedAt as Date;
        groups.set(id, group);
      }
      return Promise.resolve([...groups.values()]);
    },
  };
  const rows: Row[] = [];
  const ledger: string[] = [];
  let transaction = Promise.resolve<unknown>(undefined);
  // Run the real quote, reserve, retry and settle logic against deterministic persistence.
  const credits = Object.create(CreditsService.prototype) as CreditsService;
  Object.assign(credits, {
    onModuleInit: () => Promise.resolve(),
    config: new ConfigService({ BILLING_CREDITS_V2: 'true' }),
    connection: {
      collection: () => ({
        findOne: (filter: Filter) => short.findOne(filter).exec(),
      }),
    },
    pricing: () => INITIAL_PRICING,
    balance: () =>
      Promise.resolve({
        pricing: INITIAL_PRICING,
        available: 200,
        reserved: 0,
        enabled: true,
        accountActive: true,
      }),
    opening: () => Promise.resolve({ isActive: true }),
    entries: { findOne: () => query(() => null) },
    entry: (_session: unknown, _op: unknown, type: string) => {
      ledger.push(type);
      return Promise.resolve();
    },
    transaction: (work: (session: object) => Promise<unknown>) => {
      const result = transaction.then(() => work({ transactional: true }));
      transaction = result.catch(() => undefined);
      return result;
    },
    operations: {
      ...collection(rows),
      create: ([fields]: CreditOperation[]) => {
        const row = {
          ...fields,
          charged: 0,
          generation: 0,
          status: 'reserved',
          save: () => Promise.resolve(),
        };
        rows.push(row);
        return Promise.resolve([row]);
      },
    },
  });
  const users = {
    findById: jest.fn().mockResolvedValue({ plan: 'pro', isActive: true }),
  };
  const download = {
    fetchVideoMetadata: jest.fn((url: string) =>
      Promise.resolve({
        title: 'Episode',
        duration: url === vimeo ? 1800 : 150,
      }),
    ),
  };
  const storage = {
    getSignedDownloadUrl: jest.fn((key: string) =>
      Promise.resolve(`https://example.test/${key}`),
    ),
  };
  const activities = { queueCreate: jest.fn().mockResolvedValue(undefined) };
  const queue = {
    add: jest
      .fn()
      .mockImplementation(
        (_kind: string, _data: unknown, options: { jobId: string }) => {
          queued.add(options.jobId);
          return Promise.resolve();
        },
      ),
  };
  const queued = new Set<string>();
  const longService = new LongClipsService(
    ...([
      longWork,
      queue,
      queue,
      credits,
      download,
      { select: () => Promise.resolve({ registryId: 'fixture' }) },
      storage,
    ] as unknown as ConstructorParameters<typeof LongClipsService>),
  );
  const jobs = new JobsService(
    ...([
      ShortJob,
      {},
      {},
      users,
      new ConfigService(),
      storage,
      activities,
      {},
      undefined,
      credits,
    ] as unknown as ConstructorParameters<typeof JobsService>),
  );
  const enqueueShort = jest
    .spyOn(jobs, 'enqueuePipeline')
    .mockResolvedValue(undefined);
  return {
    ShortJob,
    longWork,
    jobs,
    longService,
    users,
    credits,
    download,
    storage,
    activities,
    shortRows,
    longRows,
    rows,
    ledger,
    enqueueShort,
    queued,
  };
}

describe('Projects HTTP API', () => {
  let app: INestApplication;
  let f: ReturnType<typeof fixture>;

  beforeEach(async () => {
    f = fixture();
    const module = await Test.createTestingModule({
      controllers: [ProjectsController],
      providers: [
        ProjectsService,
        { provide: getModelToken(Job.name), useValue: f.ShortJob },
        { provide: getModelToken(LONG_CLIP_WORK), useValue: f.longWork },
        { provide: JobsService, useValue: f.jobs },
        { provide: LongClipsService, useValue: f.longService },
        { provide: UsersService, useValue: f.users },
        { provide: CreditsService, useValue: f.credits },
        { provide: VideoDownloadService, useValue: f.download },
        { provide: R2Service, useValue: f.storage },
        { provide: ActivitiesService, useValue: f.activities },
      ],
    })
      .overrideGuard(AuthGuard('jwt'))
      .useValue({
        canActivate(context: ExecutionContext) {
          const req = context.switchToHttp().getRequest<{
            headers: Record<string, string | undefined>;
            user?: { userId: string };
          }>();
          const userId = req.headers['test-owner'];
          if (!userId) throw new UnauthorizedException();
          req.user = { userId };
          return true;
        },
      })
      .overrideGuard(BillingRateLimitGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    app.useLogger(false);
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalPipes(new ZodValidationPipe());
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();
  });
  afterEach(() => app.close());

  const http = () => request(app.getHttpServer() as Server);
  const get = (path: string, userId = owner) =>
    http().get(path).set('test-owner', userId);
  const post = (path: string, userId = owner) =>
    http().post(path).set('test-owner', userId);
  const data = <T>(response: Response) => (response.body as { data: T }).data;
  type Project = Awaited<ReturnType<ProjectsService['get']>>;
  type ProjectPage = Awaited<ReturnType<ProjectsService['list']>>;
  type Clip = Awaited<ReturnType<ProjectsService['getClip']>>;
  type ClipPage = Awaited<ReturnType<ProjectsService['listClips']>>;
  type Estimate = Awaited<ReturnType<ProjectsService['estimate']>>;
  type ExportEstimate = Awaited<ReturnType<ProjectsService['estimateExport']>>;
  type Download = Awaited<ReturnType<ProjectsService['downloadClip']>>;

  async function approved(
    durationRange: 'short' | '5-10' | '10-20',
    operationId = randomUUID(),
  ) {
    const sourceUrl = durationRange === 'short' ? youtube : vimeo;
    const quote = data<Estimate>(
      await post('/projects/estimate')
        .send({ sourceUrl, durationRange })
        .expect(201),
    );
    const { sourceSeconds, maxOutputSeconds, totalCredits, pricingVersion } =
      quote.billing;
    return {
      sourceUrl,
      durationRange,
      approval: {
        operationId,
        sourceSeconds,
        maxOutputSeconds,
        authorizedCredits: totalCredits,
        pricingVersion,
      },
    };
  }

  it('creates both durations once, rejects altered/cross-duration approvals, and paginates legacy and new records together', async () => {
    const shortBody = await approved('short');
    const longBody = await approved('10-20');
    expect(shortBody.approval.maxOutputSeconds).toBe(150);
    expect(longBody.approval.maxOutputSeconds).toBe(0);
    expect(f.rows).toHaveLength(0);
    const [short, duplicate] = await Promise.all([
      post('/projects').send(shortBody).expect(201),
      post('/projects').send(shortBody).expect(201),
    ]);
    const [long, duplicateLong] = await Promise.all([
      post('/projects').send(longBody).expect(201),
      post('/projects').send(longBody).expect(201),
    ]);
    const shortProject = data<Project>(short);
    const longProject = data<Project>(long);
    expect(shortProject.id).toBe(data<Project>(duplicate).id);
    expect(longProject.id).toBe(data<Project>(duplicateLong).id);
    expect(Object.keys(shortProject).sort()).toEqual(
      Object.keys(longProject).sort(),
    );
    expect(shortProject.billing).toMatchObject({
      status: 'reserved',
      held: shortBody.approval.authorizedCredits,
    });
    expect(f.enqueueShort).toHaveBeenCalledTimes(1);
    expect([...f.queued]).toEqual([`${longBody.approval.operationId}-0`]);
    await post('/projects')
      .send({ ...shortBody, settings: { stylePreset: 'meme' } })
      .expect(409);
    await post('/projects')
      .send({
        ...longBody,
        approval: {
          ...longBody.approval,
          operationId: shortBody.approval.operationId,
        },
      })
      .expect(409);
    expect(f.ledger).toEqual(['reserve', 'reserve']);

    let after: string | null = null;
    for (const expected of [shortProject.id, longProject.id, shortId, longId]) {
      const page: ProjectPage = data<ProjectPage>(
        await get('/projects')
          .query({ limit: 1, ...(after ? { after } : {}) })
          .expect(200),
      );
      expect(page.items.map(({ id }) => id)).toEqual([expected]);
      after = page.nextCursor;
    }
    expect(after).toBeNull();
  });

  it('rejects unsupported generation settings, sources, ranges and stale approvals before reserving', async () => {
    await post('/projects/estimate')
      .send({ sourceUrl: youtube, durationRange: '1-4' })
      .expect(400);
    await post('/projects/estimate')
      .send({ sourceUrl: vimeo, durationRange: 'short' })
      .expect(400);
    await post('/projects/estimate')
      .send({
        sourceUrl: youtube,
        durationRange: '5-10',
        settings: { stylePreset: 'default' },
      })
      .expect(400);
    const input = await approved('short');
    await post('/projects')
      .send({
        ...input,
        approval: { ...input.approval, pricingVersion: 'expired' },
      })
      .expect(409);
    f.users.findById.mockResolvedValueOnce({ plan: 'free', isActive: true });
    await post('/projects')
      .send({ ...input, settings: { instruction: 'Find a story' } })
      .expect(409);
    f.download.fetchVideoMetadata.mockResolvedValueOnce({
      title: 'Source grew',
      duration: 151,
    });
    await post('/projects').send(input).expect(409);
    expect(f.rows).toHaveLength(0);
    expect(f.enqueueShort).not.toHaveBeenCalled();
  });

  it('enforces ownership for the feed, cursors, progress, clips and mutations', async () => {
    await http().get('/projects').expect(401);
    expect(
      data<ProjectPage>(await get('/projects', other).expect(200)).items,
    ).toEqual([]);
    for (const id of [shortId, longId]) {
      await get('/projects', other).query({ after: id }).expect(404);
      await get(`/projects/${id}/progress`, other).expect(404);
      await get(`/projects/${id}/clips`, other).expect(404);
      await post(`/projects/${id}/cancel`, other).expect(404);
    }
    await get(
      `/projects/${shortId}/clips/${shortClipId}/download`,
      other,
    ).expect(404);
    await post(`/projects/${longId}/clips/${candidateId}/export`, other)
      .send({
        approval: {
          operationId: randomUUID(),
          pricingVersion: INITIAL_PRICING.version,
          authorizedCredits: 2,
        },
      })
      .expect(404);
    expect(f.rows).toHaveLength(0);
    expect(f.storage.getSignedDownloadUrl).not.toHaveBeenCalled();
  });

  it('reports analysis, review, rendering and delivery through shared clip shapes and preserves old media references', async () => {
    const short = data<Clip>(
      await get(`/projects/${shortId}/clips/${shortClipId}`).expect(200),
    );
    const candidate = data<Clip>(
      await get(`/projects/${longId}/clips/${candidateId}`).expect(200),
    );
    expect(Object.keys(short).sort()).toEqual(Object.keys(candidate).sort());
    expect(short).toMatchObject({
      id: shortClipId,
      durationSeconds: 30,
      metadata: { title: 'Thirty seconds' },
      progress: { stage: 'delivery', status: 'completed' },
    });
    expect(candidate).toMatchObject({
      durationSeconds: 1200,
      progress: { stage: 'review', status: 'suggested' },
    });
    f.users.findById.mockResolvedValueOnce({ plan: 'free' });
    expect(
      data<Clip>(
        await get(`/projects/${shortId}/clips/${shortClipId}`).expect(200),
      ).metadata.summary,
    ).toBeNull();
    const status = async (id: string) =>
      data<Pick<Project, 'progress'>>(
        await get(`/projects/${id}/progress`).expect(200),
      ).progress;
    expect(await status(longId)).toMatchObject({
      stage: 'review',
      status: 'review',
    });
    f.shortRows[0].status = JobStatus.TRANSCRIBING;
    f.shortRows[0].progressPercent = 25;
    expect(await status(shortId)).toMatchObject({
      stage: 'analysis',
      step: 'transcribing',
      percent: 25,
    });
    await get(`/projects/${longId}/preview`).expect(200);
    const shortDownload = await post(
      `/projects/${shortId}/clips/${shortClipId}/download`,
    )
      .send({ actionId: randomUUID() })
      .expect(201);
    expect(data<Download>(shortDownload).url).toBe(
      'https://example.test/legacy-short.mp4',
    );
    expect(f.activities.queueCreate).toHaveBeenCalledTimes(1);

    const path = `/projects/${longId}/clips/${candidateId}/export`;
    await post(`${path}/estimate`)
      .send({ startTime: 0, endTime: 30 })
      .expect(400);
    const quote = data<ExportEstimate>(
      await post(`${path}/estimate`).send({ captions: true }).expect(201),
    );
    expect(f.rows).toHaveLength(0);
    const exportId = randomUUID();
    const input = {
      captions: true,
      approval: {
        operationId: exportId,
        pricingVersion: quote.billing.pricingVersion,
        authorizedCredits: quote.billing.totalCredits,
      },
    };
    const [first, replay] = await Promise.all([
      post(path).send(input).expect(201),
      post(path).send(input).expect(201),
    ]);
    expect(data<Clip>(first).id).toBe(exportId);
    expect(data<Clip>(replay).originClipId).toBe(candidateId);
    expect(await status(longId)).toMatchObject({
      stage: 'rendering',
      status: 'processing',
    });
    const row = f.longRows.find((item) => item._id === exportId)!;
    expect(row.kind).toBe(LONG_CLIP_EXPORT);
    const pathForExport = `/projects/${longId}/clips/${exportId}`;
    await get(`${pathForExport}/download`).expect(409);
    const finished = () =>
      f.longService.finish(
        row as unknown as LongClipWork,
        'completed',
        undefined,
        {
          outputObjectKey: 'long.mp4',
          outputMedia: {
            durationSeconds: 1200,
            width: 1920,
            height: 1080,
            displayAspectRatio: 16 / 9,
          },
        },
      );
    expect(await finished()).toBe(true);
    expect(await finished()).toBe(false);
    expect(await status(longId)).toMatchObject({
      stage: 'delivery',
      status: 'completed',
    });
    const delivered = data<Clip>(await get(pathForExport).expect(200));
    expect(Object.keys(delivered).sort()).toEqual(Object.keys(short).sort());
    expect(delivered.billing).toMatchObject({
      status: 'settled',
      charged: quote.billing.totalCredits,
      held: 0,
    });
    expect(
      data<Download>(
        await get(`${pathForExport}/download`)
          .expect('Cache-Control', 'private, no-store')
          .expect(200),
      ),
    ).toEqual({ url: 'https://example.test/long.mp4', expiresInSeconds: 900 });
    const list = `/projects/${longId}/clips`;
    expect(
      data<ClipPage>(await get(list).query({ limit: 1 }).expect(200))
        .nextCursor,
    ).toBe(candidateId);
    expect(
      data<ClipPage>(
        await get(list).query({ limit: 1, after: candidateId }).expect(200),
      ).items[0].id,
    ).toBe(exportId);
    expect(f.ledger).toEqual(['reserve', 'charge']);
  });

  it('retries the same failed export generation once and does not reopen a newer failure on replay', async () => {
    const path = `/projects/${longId}/clips/${candidateId}/export`;
    const { billing } = data<ExportEstimate>(
      await post(`${path}/estimate`).send({}).expect(201),
    );
    const exportId = randomUUID();
    await post(path)
      .send({
        approval: {
          operationId: exportId,
          authorizedCredits: billing.totalCredits,
          pricingVersion: billing.pricingVersion,
        },
      })
      .expect(201);
    const row = f.longRows.find((item) => item._id === exportId)!;
    const fail = () =>
      f.longService.finish(
        row as unknown as LongClipWork,
        'failed',
        'render_failed',
      );
    await fail();
    const retry = `/projects/${longId}/clips/${exportId}/retry`;
    await Promise.all([
      post(retry).send({ attempt: 0 }).expect(201),
      post(retry).send({ attempt: 0 }).expect(201),
    ]);
    expect(row.generation).toBe(1);
    expect(await fail()).toBe(true);
    const replay = await post(retry).send({ attempt: 0 }).expect(201);
    expect(data<Clip>(replay)).toMatchObject({
      id: exportId,
      attempt: 1,
      progress: { status: 'failed' },
    });
    expect([...f.queued]).toEqual([`${exportId}-0`, `${exportId}-1`]);
    expect(f.ledger).toEqual(['reserve', 'release', 'reserve', 'release']);
  });

  it('keeps a legacy long export and its billing under the original parent only', async () => {
    const exportId = randomUUID();
    const siblingId = randomUUID();
    f.longRows.push(
      { ...f.longRows[0], _id: siblingId },
      {
        _id: exportId,
        parentId: longId,
        userId: owner,
        kind: LONG_CLIP_EXPORT,
        status: 'completed',
        generation: 2,
        createdAt: old,
        updatedAt: old,
        suggestionId: candidateId,
        startTime: 10,
        endTime: 1210,
        captions: false,
        outputObjectKey: 'legacy-long.mp4',
      },
    );
    f.rows.push({
      operationId: exportId,
      userId: owner,
      status: 'settled',
      pricing: INITIAL_PRICING,
      authorized: 20,
      charged: 20,
      held: 0,
    });
    const path = `/projects/${longId}/clips/${exportId}`;
    expect(data<Clip>(await get(path).expect(200))).toMatchObject({
      id: exportId,
      projectId: longId,
      originClipId: candidateId,
      attempt: 2,
      billing: { status: 'settled', charged: 20 },
    });
    expect(data<Download>(await get(`${path}/download`).expect(200)).url).toBe(
      'https://example.test/legacy-long.mp4',
    );
    await get(`/projects/${exportId}`).expect(404);
    await get(`/projects/${siblingId}/clips/${exportId}/download`).expect(404);
    await get(path, other).expect(404);
    expect(f.ledger).toEqual([]);
  });

  it('retries a short project in place using the original authorization', async () => {
    const input = await approved('short');
    const project = data<Project>(
      await post('/projects').send(input).expect(201),
    );
    const row = f.shortRows.find((item) => String(item._id) === project.id)!;
    const fail = async () => {
      row.status = JobStatus.FAILED;
      await f.credits.settle(input.approval.operationId, 0);
    };
    await fail();
    const retry = `/projects/${project.id}/retry`;
    await post(retry).send({ attempt: 0 }).expect(201);
    await fail();
    const replay = await post(retry).send({ attempt: 0 }).expect(201);
    expect(data<Project>(replay)).toMatchObject({
      id: project.id,
      attempt: 1,
      progress: { status: 'failed' },
    });
    expect(f.enqueueShort).toHaveBeenCalledTimes(2);
    expect(f.rows).toHaveLength(1);
    expect(f.ledger).toEqual(['reserve', 'release', 'reserve', 'release']);
  });
});
