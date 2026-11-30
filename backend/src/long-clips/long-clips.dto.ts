import { LONG_CLIP_DURATION_RANGES } from '@blynta/types/contracts';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { supportedSourceUrl } from '../media/source-url';

const analysis = z.object({
  sourceUrl: supportedSourceUrl,
  durationRange: z.enum(LONG_CLIP_DURATION_RANGES).default('5-10'),
  instruction: z.string().trim().max(2000).optional(),
});
const approval = {
  operationId: z.uuid(),
  pricingVersion: z.string().min(1).max(80),
  authorizedCredits: z.number().int().positive(),
};
export const longClipExportSettings = z.object({
  startTime: z.number().nonnegative().max(14400).optional(),
  endTime: z.number().positive().max(14400).optional(),
  captions: z.boolean().default(false),
});
const clipExport = longClipExportSettings.extend({
  suggestionId: z.string().regex(/^[a-f0-9]{32}$/),
});

export class LongClipEstimateDto extends createZodDto(analysis.strict()) {}
export class StartLongClipDto extends createZodDto(
  analysis
    .extend({
      ...approval,
      sourceSeconds: z.number().int().positive().max(14400),
    })
    .strict(),
) {}
export class LongClipExportEstimateDto extends createZodDto(
  clipExport.strict(),
) {}
export class LongClipExportDto extends createZodDto(
  clipExport.extend(approval).strict(),
) {}
export class RetryLongClipExportDto extends createZodDto(
  z.strictObject({ attempt: z.number().int().nonnegative() }),
) {}
export class LongClipListDto extends createZodDto(
  z.strictObject({
    after: z.uuid().optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  }),
) {}
