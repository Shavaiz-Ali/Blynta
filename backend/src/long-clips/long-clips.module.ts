import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AIRegistryModule } from '../ai-registry/ai-registry.module';
import { CreditsModule } from '../billing/credits.module';
import { MediaModule } from '../media/media.module';
import { MediaRenderModule } from '../media/media-render.module';
import { MediaSourceModule } from '../media/media-source.module';
import { StorageModule } from '../storage/storage.module';
import { LongClipAnalysisService } from './long-clip-analysis.service';
import { LongClipRenderService } from './long-clip-render.service';
import { LongClipsController } from './long-clips.controller';
import {
  LongClipAnalysisProcessor,
  LongClipExecution,
  LongClipExportProcessor,
} from './long-clips.processor';
import {
  LONG_CLIP_ANALYSIS,
  LONG_CLIP_EXPORT,
  LONG_CLIP_WORK,
  LongClipWorkSchema,
} from './long-clips.schema';
import { LongClipsService } from './long-clips.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: LONG_CLIP_WORK, schema: LongClipWorkSchema },
    ]),
    BullModule.registerQueue(
      { name: LONG_CLIP_ANALYSIS },
      { name: LONG_CLIP_EXPORT },
    ),
    CreditsModule,
    MediaSourceModule,
    AIRegistryModule,
    StorageModule,
  ],
  providers: [LongClipsService, LongClipExecution],
  exports: [LongClipsService, LongClipExecution, MongooseModule],
})
export class LongClipsCoreModule {}

@Module({
  imports: [LongClipsCoreModule, CreditsModule],
  controllers: [LongClipsController],
})
export class LongClipsModule {}

@Module({
  imports: [
    LongClipsCoreModule,
    CreditsModule,
    MediaModule,
    StorageModule,
    AIRegistryModule,
  ],
  providers: [LongClipAnalysisService, LongClipAnalysisProcessor],
})
export class LongClipsAnalysisWorkerModule {}

@Module({
  imports: [LongClipsCoreModule, MediaRenderModule, StorageModule],
  providers: [LongClipRenderService, LongClipExportProcessor],
})
export class LongClipsExportWorkerModule {}
