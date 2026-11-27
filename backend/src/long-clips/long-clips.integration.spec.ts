import { getQueueToken, BullModule } from '@nestjs/bullmq';
import { INestApplication } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { getConnectionToken, MongooseModule } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { S3Client } from '@aws-sdk/client-s3';
import { Queue, UnrecoverableError } from 'bullmq';
import type Redis from 'ioredis';
import { Connection } from 'mongoose';
import { ZodValidationPipe } from 'nestjs-zod';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { Agent, createServer, get, type Server } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import request from 'supertest';
import { HighlightRouting } from '../ai-registry/highlight-routing.service';
import { ProviderAdapterRegistry } from '../ai-registry/provider-adapter.registry';
import { JwtStrategy } from '../auth/jwt.strategy';
import { SsoService } from '../auth/sso.service';
import { CreditsService } from '../billing/credits.service';
import { meteredGenerateObject } from '../billing/metered-ai';
import { CommonModule } from '../common/common.module';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { ProcessRegistryService } from '../common/services/process-registry.service';
import { ClipCuttingService } from '../media/services/clip-cutting.service';
import { HighlightDetectionService } from '../media/services/highlight-detection.service';
import { MediaInspectionService } from '../media/services/media-inspection.service';
import { TranscriptionService } from '../media/services/transcription.service';
import { VideoDownloadService } from '../media/services/video-download.service';
import { REDIS_CLIENT } from '../redis/redis.module';
import { R2HttpHandler } from '../storage/r2-http-handler';
import { R2Service } from '../storage/r2.service';
import { UsersService } from '../users/users.service';
import { LongClipAnalysisService } from './long-clip-analysis.service';
import { LongClipRenderService } from './long-clip-render.service';
import {
  LongClipsAnalysisWorkerModule,
  LongClipsExportWorkerModule,
  LongClipsModule,
} from './long-clips.module';
import { LONG_CLIP_ANALYSIS, LONG_CLIP_EXPORT } from './long-clips.schema';
import { LongClipsService } from './long-clips.service';

jest.mock('../billing/metered-ai', () => ({
  meteredGenerateObject: jest.fn(),
}));
jest.mock('@ai-sdk/openai', () => ({ createOpenAI: jest.fn() }));
jest.mock('@ai-sdk/google', () => ({ createGoogleGenerativeAI: jest.fn() }));
jest.mock('ai', () => ({ generateObject: jest.fn() }));

const mongoUri = process.env.LONG_CLIPS_TEST_MONGO_URI;
const redisPort = Number(process.env.LONG_CLIPS_TEST_REDIS_PORT);
const enabled = !!mongoUri && redisPort > 0;

// Run only against explicitly supplied test services. No application .env or provider calls.
(enabled ? describe : describe.skip)('Long Clips API and workers', () => {
  jest.setTimeout(180000);
  let app: INestApplication;
  let db: Connection;
  let redis: Redis;
  let server: Server;
  let storageClient: S3Client;
  let credits: CreditsService;
  let directory: string;
  let ownerId: string;
  let ownerToken: string;
  let otherToken: string;
  const cert = readFileSync(
    join(__dirname, '../../test/fixtures/r2-loopback-cert.pem'),
  );
  const secret = 'long-clips-fixture-secret';
  const episodeSeconds = 1900;
  const transcribe = jest.fn(async () =>
    Array.from({ length: episodeSeconds / 5 }, (_, index) => ({
      startTime: index * 5,
      endTime: index * 5 + 5,
      text: `The host asks about the story. The guest explains idea ${index}.`,
    })),
  );
  const mockGenerate = jest.mocked(meteredGenerateObject);
  const sourceUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
  const objects = new Map<string, Buffer>();
  const workerFailures = new Map<string, unknown>();

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'long-clips-api-'));
    const video = join(directory, 'source.mp4');
    const loop = join(directory, 'source-loop.mp4');
    execFileSync(
      'ffmpeg',
      [
        '-v',
        'error',
        '-f',
        'lavfi',
        '-i',
        'color=blue:s=256x192:r=5',
        '-t',
        '10',
        '-c:v',
        'libx264',
        '-threads',
        '1',
        '-preset',
        'ultrafast',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        loop,
      ],
      { timeout: 60000, windowsHide: true },
    );
    execFileSync(
      'ffmpeg',
      [
        '-v',
        'error',
        '-stream_loop',
        '-1',
        '-i',
        loop,
        '-f',
        'lavfi',
        '-i',
        'sine=frequency=640:sample_rate=16000',
        '-t',
        String(episodeSeconds),
        '-c:v',
        'copy',
        '-c:a',
        'aac',
        '-b:a',
        '32k',
        '-threads',
        '1',
        '-movflags',
        '+faststart',
        video,
      ],
      { timeout: 60000, windowsHide: true },
    );

    server = createServer(
      {
        cert,
        key: readFileSync(
          join(__dirname, '../../test/fixtures/r2-loopback-key.pem'),
        ),
      },
      (req, res) =>
        void (async () => {
          const url = new URL(req.url!, 'https://127.0.0.1');
          const key = url.pathname;
          if (!key.startsWith('/private/job-sources/long-clips/')) {
            res.writeHead(403).end();
            return;
          }
          if (req.method === 'PUT') {
            const body: Buffer[] = [];
            for await (const chunk of req)
              body.push(Buffer.from(chunk as Uint8Array));
            objects.set(key, Buffer.concat(body));
            res.writeHead(200, { etag: '"test"' }).end();
          } else if (req.method === 'DELETE') {
            objects.delete(key);
            res.writeHead(204).end();
          } else {
            const body = objects.get(key);
            if (!body) {
              res.writeHead(404).end();
              return;
            }
            if (
              !req.headers.authorization &&
              (!url.searchParams.has('X-Amz-Signature') ||
                url.searchParams.get('X-Amz-Expires') !== '900')
            ) {
              res.writeHead(403).end();
              return;
            }
            res
              .writeHead(200, {
                'content-type': 'video/mp4',
                'content-length': body.length,
                ...(url.searchParams.has('response-content-disposition')
                  ? {
                      'content-disposition': url.searchParams.get(
                        'response-content-disposition',
                      )!,
                    }
                  : {}),
              })
              .end(body);
          }
        })().catch(() => res.writeHead(500).end()),
    );
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    const endpoint = `https://127.0.0.1:${(server.address() as { port: number }).port}`;
    const settings = {
      BILLING_CREDITS_V2: 'true',
      ALLOW_LEGACY_AUTH_TOKENS: 'true',
      JWT_SECRET: secret,
      REDIS_HOST: '127.0.0.1',
      REDIS_PORT: redisPort,
      R2_ENDPOINT: endpoint,
      R2_BUCKET_NAME: 'public',
      R2_SOURCE_BUCKET_NAME: 'private',
      R2_PUBLIC_DOMAIN: 'https://public.invalid',
      R2_ACCESS_KEY_ID: '1'.repeat(32),
      R2_SECRET_ACCESS_KEY: '2'.repeat(64),
    };
    const config = new ConfigService(settings);
    const storage = new R2Service(config);
    storageClient = Reflect.get(storage, 'client') as S3Client;
    // The fixture's custom CA applies to the configured agent. The SDK would
    // create a separate default agent for larger Expect: 100-continue uploads.
    storageClient.config.expectContinueHeader = false;
    (
      storageClient.config.requestHandler as R2HttpHandler
    ).updateHttpClientConfig(
      'httpsAgent',
      new Agent({ ca: cert, keepAlive: true }),
    );
    const instance = randomUUID().replace(/-/g, '');
    const download = new VideoDownloadService(
      config,
      new ProcessRegistryService(),
    );
    jest.spyOn(download, 'fetchVideoMetadata').mockResolvedValue({
      title: 'Controlled interview',
      uploader: '',
      thumbnailUrl: '',
      duration: episodeSeconds,
      availability: 'public',
    });
    jest
      .spyOn(download, 'downloadVideo')
      .mockImplementation(async (_url, folder) => {
        await mkdir(folder, { recursive: true });
        const videoPath = join(folder, 'source.mp4');
        await copyFile(video, videoPath);
        return {
          ...(await download.fetchVideoMetadata(_url)),
          videoPath,
          audioPath: join(folder, 'audio.wav'),
        };
      });
    const model = {
      registryId: 'fixture-model',
      modelId: 'test',
      providerId: 'test',
      configurationHash: 'v1',
      auto: true,
    };
    const fixture = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => settings],
        }),
        CommonModule,
        MongooseModule.forRoot(mongoUri!, {
          dbName: `blynta_long_clips_test_${instance}`,
        }),
        BullModule.forRoot({
          connection: { host: '127.0.0.1', port: redisPort },
          prefix: `longclips-test-${instance}`,
        }),
        LongClipsModule,
        LongClipsAnalysisWorkerModule,
        LongClipsExportWorkerModule,
      ],
      providers: [
        JwtStrategy,
        {
          provide: UsersService,
          useValue: { findById: (id: string) => db.model('User').findById(id) },
        },
        { provide: SsoService, useValue: {} },
      ],
    })
      .overrideProvider(R2Service)
      .useValue(storage)
      .overrideProvider(VideoDownloadService)
      .useValue(download)
      .overrideProvider(TranscriptionService)
      .useValue({
        cacheConfiguration: async () => 'fixture-asr-v1',
        transcribe,
      })
      .overrideProvider(HighlightDetectionService)
      .useValue({})
      .overrideProvider(HighlightRouting)
      .useValue({
        select: async () => model,
        resolve: async () => ({
          model: {
            modelId: 'test',
            settings: { timeoutMs: 1000, maxOutputTokens: 1024 },
          },
          provider: { adapter: 'fixture' },
        }),
      })
      .overrideProvider(ProviderAdapterRegistry)
      .useValue({
        get: () => ({ languageModel: async () => ({ modelId: 'fixture' }) }),
      })
      .compile();
    app = fixture.createNestApplication({ logger: ['error', 'warn'] });
    app.useGlobalPipes(new ZodValidationPipe());
    app.useGlobalInterceptors(new ResponseInterceptor());
    db = app.get(getConnectionToken());
    redis = app.get(REDIS_CLIENT);
    const analyses = app.get(LongClipAnalysisService);
    const analyze = analyses.analyze.bind(analyses);
    jest.spyOn(analyses, 'analyze').mockImplementation(async (work, dir) => {
      try {
        await analyze(work, dir);
      } catch (error) {
        workerFailures.set(work._id, error);
        throw error;
      }
    });
    const renderer = app.get(LongClipRenderService);
    const render = renderer.render.bind(renderer);
    jest.spyOn(renderer, 'render').mockImplementation(async (work, dir) => {
      try {
        await render(work, dir);
      } catch (error) {
        workerFailures.set(work._id, error);
        throw error;
      }
    });
    await Promise.all(Object.values(db.models).map((model) => model.init()));
    credits = app.get(CreditsService);
    const users = db.model('User');
    const owner = await users.create({
      email: 'owner@longclips.invalid',
      referralCode: 'long-clip-owner',
      creditsBalance: 100,
      isActive: true,
    });
    const other = await users.create({
      email: 'other@longclips.invalid',
      referralCode: 'long-clip-other',
      creditsBalance: 100,
      isActive: true,
    });
    ownerId = String(owner._id);
    const jwt = new JwtService({ secret });
    ownerToken = jwt.sign({ sub: ownerId, email: owner.email, role: 'user' });
    otherToken = jwt.sign({
      sub: String(other._id),
      email: other.email,
      role: 'user',
    });

    mockGenerate.mockImplementation((async ({ prompt }: { prompt: string }) => {
      const { limits, instruction, rows } = JSON.parse(prompt) as {
        limits: { min: number };
        instruction?: string;
        rows: { first: number; last: number }[];
      };
      if (instruction === 'Simulated provider error')
        throw new UnrecoverableError('fixture provider error');
      const first = limits.min === 300 ? 180 : 32;
      const last = limits.min === 300 ? 263 : 163;
      const available =
        rows.some((row) => row.first === first) &&
        rows.some((row) => row.last === last);
      return {
        finishReason: 'stop',
        object: {
          candidates:
            !available || instruction === 'No suitable discussion'
              ? []
              : [
                  {
                    first,
                    last,
                    title: 'A complete answer',
                    summary: 'The guest explains the turning point.',
                    context: 0.98,
                    closure: 0.98,
                    coherence: 0.98,
                  },
                ],
        },
      };
    }) as typeof meteredGenerateObject);
    await app.init();
  });

  afterAll(async () => {
    if (db) await db.dropDatabase();
    if (app) await app.close();
    if (redis) await redis.quit();
    storageClient?.destroy();
    if (server) {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    if (directory) await rm(directory, { recursive: true, force: true });
  });

  function http() {
    return request(app.getHttpServer());
  }
  function auth(token = ownerToken) {
    return `Bearer ${token}`;
  }
  async function status(path: string, target: string) {
    let current: { status?: string } | undefined;
    for (let poll = 0; poll < 240; poll++) {
      const response = await http()
        .get(path)
        .set('Authorization', auth())
        .expect(200);
      current = response.body.data;
      if (current?.status === target) return response.body.data;
      if (
        ['failed', 'completed', 'no_suggestions', 'cancelled'].includes(
          current?.status ?? '',
        )
      )
        break;
      await delay(500);
    }
    throw new Error(
      `Expected ${target} at ${path}, received ${JSON.stringify(current)}`,
      { cause: workerFailures.get(path.split('/').at(-1)!) },
    );
  }
  async function quoteAnalysis(url = sourceUrl, options: object = {}) {
    const input = { sourceUrl: url, ...options };
    const response = await http()
      .post('/long-clips/estimate')
      .set('Authorization', auth())
      .send(input)
      .expect(201);
    const { pricingVersion, sourceSeconds, totalCredits, durationRange } =
      response.body.data;
    return {
      ...input,
      operationId: randomUUID(),
      pricingVersion,
      sourceSeconds,
      authorizedCredits: totalCredits,
      durationRange,
    };
  }
  async function start(input: object) {
    return http()
      .post('/long-clips')
      .set('Authorization', auth())
      .send(input)
      .expect(201);
  }
  async function retrieve(url: string) {
    return new Promise<{ bytes: Buffer; filename?: string }>(
      (resolve, reject) => {
        get(url, { ca: cert }, (res) => {
          if (res.statusCode !== 200) {
            res.resume();
            return reject(new Error(`Media returned ${res.statusCode}`));
          }
          const data: Buffer[] = [];
          res.on('data', (chunk: Buffer) => data.push(chunk));
          res.on('error', reject);
          res.on('end', () =>
            resolve({
              bytes: Buffer.concat(data),
              filename: res.headers['content-disposition'],
            }),
          );
        }).on('error', reject);
      },
    );
  }
  async function verifyDownload(
    path: string,
    captions: boolean,
    expectedSeconds: number,
  ) {
    const response = await http()
      .get(`${path}/download`)
      .set('Authorization', auth())
      .expect(200);
    const { bytes, filename } = await retrieve(response.body.data.url);
    expect(filename).toMatch(/^attachment; filename="long-clip-.*\.mp4"$/);
    expect(response.body.data.expiresInSeconds).toBe(900);
    const file = join(directory, `export-${captions}.mp4`);
    await writeFile(file, bytes);
    const info = await new MediaInspectionService(
      new ProcessRegistryService(),
    ).inspect(file);
    expect(info).toMatchObject({
      hasAudio: true,
      width: 256,
      height: 192,
      displayAspectRatio: 4 / 3,
    });
    expect(info.durationSeconds).toBeCloseTo(expectedSeconds, 1);
    const rgb = execFileSync('ffmpeg', [
      '-v',
      'error',
      '-ss',
      '1',
      '-i',
      file,
      '-frames:v',
      '1',
      '-pix_fmt',
      'rgb24',
      '-f',
      'rawvideo',
      '-',
    ]);
    let whitePixels = 0;
    for (let offset = 0; offset < rgb.length; offset += 3)
      if (rgb[offset] > 165 && rgb[offset + 1] > 165 && rgb[offset + 2] > 165)
        whitePixels++;
    expect(whitePixels > 0).toBe(captions);
  }

  it('authorizes analysis once and retries one selected export while another stays downloadable', async () => {
    await http().get('/long-clips').expect(401);
    await http()
      .post('/long-clips/estimate')
      .set('Authorization', auth())
      .send({ sourceUrl: 'https://example.invalid/video' })
      .expect(400);
    const input = await quoteAnalysis();
    expect(input.durationRange).toBe('5-10');
    const analysisQueue = app.get<Queue>(getQueueToken(LONG_CLIP_ANALYSIS));
    const add = jest
      .spyOn(analysisQueue, 'add')
      .mockRejectedValueOnce(new Error('Controlled queue outage'));
    await start(input);
    const path = `/long-clips/${input.operationId}`;
    await app.get(LongClipsService).reconcile(input.operationId);
    await Promise.all([start(input), start(input)]);
    add.mockRestore();
    const job = await status(path, 'completed');
    expect(job.suggestions).toEqual([
      expect.objectContaining({ startTime: 900, endTime: 1320 }),
    ]);
    expect(job).not.toHaveProperty('transcript');
    expect(
      (
        await http()
          .get('/long-clips?limit=1')
          .set('Authorization', auth())
          .expect(200)
      ).body.data.items,
    ).toHaveLength(1);
    await http().get(path).set('Authorization', auth(otherToken)).expect(404);
    await http()
      .get(`${path}/preview`)
      .set('Authorization', auth(otherToken))
      .expect(404);
    const preview = await http()
      .get(`${path}/preview`)
      .set('Authorization', auth())
      .expect(200);
    expect(preview.body.data.expiresInSeconds).toBe(900);
    expect(preview.body.data.durationSeconds).toBeCloseTo(episodeSeconds, 1);
    expect(
      (await retrieve(preview.body.data.url)).bytes.length,
    ).toBeGreaterThan(1000);
    const exportInput = {
      suggestionId: job.suggestions[0].id,
      startTime: 901,
      endTime: 1323,
    };
    await http()
      .post(`${path}/exports/estimate`)
      .set('Authorization', auth())
      .send({ ...exportInput, endTime: 2000 })
      .expect(400);
    await http()
      .post(`${path}/exports/estimate`)
      .set('Authorization', auth())
      .send({ ...exportInput, endTime: 1000 })
      .expect(400);
    const estimate = await http()
      .post(`${path}/exports/estimate`)
      .set('Authorization', auth())
      .send(exportInput)
      .expect(201);
    expect(estimate.body.data).toMatchObject({
      sourceCredits: 0,
      renderCredits: 8,
    });
    const approval = {
      pricingVersion: estimate.body.data.pricingVersion,
      authorizedCredits: 8,
    };
    const create = (body: object) =>
      http()
        .post(`${path}/exports`)
        .set('Authorization', auth())
        .send(body)
        .expect(201);
    const plainId = randomUUID();
    const plainPath = `${path}/exports/${plainId}`;
    await Promise.all([
      create({ ...exportInput, ...approval, operationId: plainId }),
      create({ ...exportInput, ...approval, operationId: plainId }),
    ]);
    const plain = await status(plainPath, 'completed');
    expect(plain).toMatchObject({
      startTime: 901,
      endTime: 1323,
      captions: false,
    });
    await verifyDownload(plainPath, false, 422);
    await http()
      .get(`${plainPath}/download`)
      .set('Authorization', auth(otherToken))
      .expect(404);
    await http()
      .post(`${plainPath}/retry`)
      .set('Authorization', auth(otherToken))
      .send({ attempt: 0 })
      .expect(404);

    const captionedId = randomUUID();
    const captionedPath = `${path}/exports/${captionedId}`;
    jest
      .spyOn(app.get(ClipCuttingService), 'cutSourceRange')
      .mockRejectedValueOnce(
        new UnrecoverableError('Controlled FFmpeg failure'),
      );
    await create({
      ...exportInput,
      ...approval,
      operationId: captionedId,
      captions: true,
    });
    const failed = await status(captionedPath, 'failed');
    expect(failed).toMatchObject({ attempt: 0, failure: 'render_failed' });
    expect(
      await credits.operations.findOne({ operationId: captionedId }).lean(),
    ).toMatchObject({ held: 0, charged: 0, status: 'settled' });
    const retry = () =>
      http()
        .post(`${captionedPath}/retry`)
        .set('Authorization', auth())
        .send({ attempt: 0 })
        .expect(201);
    await Promise.all([retry(), retry()]);
    expect(await status(captionedPath, 'completed')).toMatchObject({
      attempt: 1,
      captions: true,
    });
    await verifyDownload(captionedPath, true, 422);
    expect(
      (
        await http()
          .get(`${path}/exports`)
          .set('Authorization', auth())
          .expect(200)
      ).body.data.items,
    ).toHaveLength(2);
    expect(await credits.balance(ownerId)).toMatchObject({
      reserved: 0,
      available: 77,
    });
    for (const id of [input.operationId, plainId, captionedId])
      expect(
        await credits.entries.countDocuments({
          operationId: id,
          type: 'charge',
        }),
      ).toBe(1);
    expect(transcribe).toHaveBeenCalledTimes(1);
  });

  it('handles 10–20 minute suggestions, transcript reuse, empty results and provider failures', async () => {
    const longer = await quoteAnalysis(sourceUrl, { durationRange: '10-20' });
    await start(longer);
    const job = await status(`/long-clips/${longer.operationId}`, 'completed');
    expect(job.suggestions).toEqual([
      expect.objectContaining({ startTime: 160, endTime: 820 }),
    ]);
    expect(transcribe).toHaveBeenCalledTimes(1);
    const exportBase = `/long-clips/${longer.operationId}/exports`;
    const exportInput = { suggestionId: job.suggestions[0].id };
    await http()
      .post(`${exportBase}/estimate`)
      .set('Authorization', auth())
      .send({ ...exportInput, startTime: 160, endTime: 759 })
      .expect(400);
    const estimate = await http()
      .post(`${exportBase}/estimate`)
      .set('Authorization', auth())
      .send(exportInput)
      .expect(201);
    expect(estimate.body.data).toMatchObject({
      renderCredits: 11,
      sourceCredits: 0,
    });
    const exportQueue = app.get<Queue>(getQueueToken(LONG_CLIP_EXPORT));
    const exportId = randomUUID();
    await exportQueue.pause();
    try {
      await http()
        .post(exportBase)
        .set('Authorization', auth())
        .send({
          ...exportInput,
          operationId: exportId,
          pricingVersion: estimate.body.data.pricingVersion,
          authorizedCredits: estimate.body.data.totalCredits,
        })
        .expect(201);
      const cancelled = await http()
        .post(`${exportBase}/${exportId}/cancel`)
        .set('Authorization', auth())
        .expect(201);
      expect(cancelled.body.data).toMatchObject({ status: 'cancelled' });
      expect(
        await credits.operations.findOne({ operationId: exportId }).lean(),
      ).toMatchObject({ held: 0, charged: 0 });
    } finally {
      await exportQueue.resume();
    }
    const noClips = await quoteAnalysis('https://vimeo.com/12345', {
      instruction: 'No suitable discussion',
    });
    await start(noClips);
    const empty = await status(
      `/long-clips/${noClips.operationId}`,
      'no_suggestions',
    );
    expect(empty).toMatchObject({ suggestions: [], platform: 'vimeo' });
    const failed = await quoteAnalysis(sourceUrl, {
      instruction: 'Simulated provider error',
    });
    await start(failed);
    expect(
      await status(`/long-clips/${failed.operationId}`, 'failed'),
    ).toMatchObject({ failure: 'analysis_failed', suggestions: [] });
    for (const { operationId } of [noClips, failed])
      expect(
        await credits.operations.findOne({ operationId }).lean(),
      ).toMatchObject({ charged: 0, held: 0 });
    expect(transcribe).toHaveBeenCalledTimes(2);
  });
});
