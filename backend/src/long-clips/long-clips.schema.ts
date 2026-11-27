import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type {
  LongClipDurationRange,
  LongClipExport,
  LongClipFailure,
  LongClipJob,
  LongClipPlatform,
  LongClipStage,
  LongClipSuggestion,
} from '@blynta/types/contracts';
import { Schema as MongooseSchema } from 'mongoose';
import type { HighlightModelSelection } from '../ai-registry/highlight-routing.service';
import type { MediaMetadata } from '../media/services/media-inspection.service';
import type { TranscriptSegmentDto } from '../media/services/transcription.service';
import { TranscriptSegmentSchema } from '../jobs/schemas/job.schema';

export const LONG_CLIP_WORK = 'LongClipWork';
export const LONG_CLIP_ANALYSIS = 'long-clip-analysis';
export const LONG_CLIP_EXPORT = 'long-clip-export';
export type LongClipKind = typeof LONG_CLIP_ANALYSIS | typeof LONG_CLIP_EXPORT;
export const LONG_CLIP_ACTIVE = ['queued', 'processing'] as const;

@Schema({ collection: 'long_clip_work', timestamps: true, versionKey: false })
export class LongClipWork {
  @Prop({ type: String, required: true }) _id: string;
  @Prop({ required: true, immutable: true }) userId: string;
  @Prop({
    type: String,
    enum: [LONG_CLIP_ANALYSIS, LONG_CLIP_EXPORT],
    immutable: true,
    required: true,
  })
  kind: LongClipKind;
  @Prop({ required: true, immutable: true }) fingerprint: string;
  @Prop({
    type: String,
    enum: [
      'queued',
      'processing',
      'completed',
      'no_suggestions',
      'failed',
      'cancelled',
    ],
    required: true,
  })
  status: LongClipJob['status'];
  @Prop({ required: true, default: 0 }) generation: number;
  @Prop() executionToken?: string;
  @Prop({ type: String }) stage?: LongClipStage;
  @Prop({ type: String }) failure?: LongClipFailure;
  createdAt: Date;
  updatedAt: Date;

  @Prop() sourceUrl?: string;
  @Prop({ type: String, enum: ['youtube', 'vimeo'] })
  platform?: LongClipPlatform;
  @Prop({ type: String, enum: ['5-10', '10-20'] })
  durationRange?: LongClipDurationRange;
  @Prop() instruction?: string;
  @Prop({ type: MongooseSchema.Types.Mixed }) model?: HighlightModelSelection;
  @Prop() sourceTitle?: string;
  @Prop() sourceObjectKey?: string;
  @Prop() sourceVersion?: string;
  @Prop() sharedSourceId?: string;
  @Prop({ type: MongooseSchema.Types.Mixed }) sourceMetadata?: MediaMetadata;
  @Prop({ type: [TranscriptSegmentSchema], default: undefined })
  transcript?: TranscriptSegmentDto[];
  @Prop() transcriptSignature?: string;
  @Prop({
    type: [
      {
        _id: false,
        id: String,
        title: String,
        summary: String,
        startTime: Number,
        endTime: Number,
      },
    ],
    default: undefined,
  })
  suggestions?: LongClipSuggestion[];

  @Prop() parentId?: string;
  @Prop() suggestionId?: string;
  @Prop() startTime?: number;
  @Prop() endTime?: number;
  @Prop() captions?: boolean;
  @Prop() outputObjectKey?: string;
  @Prop({ type: MongooseSchema.Types.Mixed })
  outputMedia?: LongClipExport['media'];
}

export const LongClipWorkSchema = SchemaFactory.createForClass(LongClipWork);
LongClipWorkSchema.index({
  userId: 1,
  kind: 1,
  parentId: 1,
  createdAt: -1,
  _id: -1,
});
