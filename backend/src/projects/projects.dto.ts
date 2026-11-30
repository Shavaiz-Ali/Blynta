import { LONG_CLIP_DURATION_RANGES } from '@blynta/types/contracts';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { longClipExportSettings } from '../long-clips/long-clips.dto';
import { supportedSourceUrl } from '../media/source-url';
import { STYLE_PRESETS } from '../media/style-presets';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i);
export const uuid = z.uuid();
export const suggestionId = z.string().regex(/^[a-f0-9]{32}$/);
const projectId = z.union([objectId, uuid]);
const clipId = z.union([projectId, suggestionId]);
const longRange = z.enum(LONG_CLIP_DURATION_RANGES);
const instruction = z.string().trim().max(2000).optional();
const approval = z.strictObject({
  operationId: uuid,
  pricingVersion: z.string().min(1).max(80),
  authorizedCredits: z.int().positive(),
});
const sourceSeconds = z.int().positive().max(14400);
const outputSeconds = z.number().positive().max(3600);
const shortProject = z.strictObject({
  sourceUrl: supportedSourceUrl,
  durationRange: z.literal('short'),
  settings: z
    .strictObject({
      instruction,
      modelId: objectId.optional(),
      stylePreset: z.enum(Object.keys(STYLE_PRESETS)).optional(),
    })
    .optional(),
});
const longProject = z.strictObject({
  sourceUrl: supportedSourceUrl,
  durationRange: longRange,
  settings: z.strictObject({ instruction }).optional(),
});

export const estimateProject = z.discriminatedUnion('durationRange', [
  shortProject.extend({
    maxOutputSeconds: outputSeconds.optional(),
    reviewProjectId: objectId.optional(),
  }),
  longProject,
]);
export type EstimateProjectInput = z.output<typeof estimateProject>;

export const createProject = z.discriminatedUnion('durationRange', [
  shortProject.extend({
    approval: approval.extend({
      sourceSeconds,
      maxOutputSeconds: outputSeconds,
    }),
  }),
  longProject.extend({
    approval: approval.extend({
      sourceSeconds,
      maxOutputSeconds: z.literal(0),
    }),
  }),
]);
export type CreateProjectInput = z.output<typeof createProject>;

const pageSize = z.coerce.number().int().min(1).max(50).default(20);
export class ProjectListDto extends createZodDto(
  z.strictObject({ after: projectId.optional(), limit: pageSize }),
) {}
export class ProjectClipListDto extends createZodDto(
  z.strictObject({ after: clipId.optional(), limit: pageSize }),
) {}
export class EstimateProjectExportDto extends createZodDto(
  longClipExportSettings.strict(),
) {}
export class CreateProjectExportDto extends createZodDto(
  longClipExportSettings.extend({ approval }).strict(),
) {}
export class RetryProjectWorkDto extends createZodDto(
  z.strictObject({ attempt: z.int().nonnegative() }),
) {}
