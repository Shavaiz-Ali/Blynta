import type {
  LongClipDurationRange,
  LongClipRange,
  LongClipSuggestion,
} from '@blynta/types/contracts';
import { z } from 'zod';
import { artifactHash } from '../media/pipeline-cache-identity';
import type { TranscriptSegmentDto } from '../media/services/transcription.service';

export const LONG_CLIP_SELECTION_VERSION = 'long-clip-boundaries-v1';
const MAX_ROWS = 480;
const MAX_TEXT = 128;
const MIN_QUALITY = 0.7;

export function longClipLimits(range: LongClipDurationRange) {
  return range === '10-20' ? { min: 600, max: 1200 } : { min: 300, max: 600 };
}

export function validLongClipRange(
  { startTime, endTime }: LongClipRange,
  range: LongClipDurationRange,
  sourceSeconds: number,
) {
  const { min, max } = longClipLimits(range);
  const duration = endTime - startTime;
  return (
    Number.isFinite(duration) &&
    Number.isFinite(sourceSeconds) &&
    startTime >= 0 &&
    endTime <= sourceSeconds &&
    duration >= min - 1e-9 &&
    duration <= max + 1e-9
  );
}

export const candidateResponse = z.object({
  candidates: z
    .array(
      z.object({
        first: z.number().int(),
        last: z.number().int(),
        title: z.string(),
        summary: z.string(),
        context: z.number(),
        coherence: z.number(),
        closure: z.number(),
      }),
    )
    .max(4),
});
export type LongClipCandidate = z.infer<
  typeof candidateResponse
>['candidates'][number];

type TranscriptRow = {
  first: number;
  last: number;
  start: number;
  end: number;
  text: string;
};
type TranscriptWindow = { rows: TranscriptRow[] };

export function* longClipWindows(
  transcript: TranscriptSegmentDto[],
  range: LongClipDurationRange,
  duration: number,
): Generator<TranscriptWindow> {
  const { min, max } = longClipLimits(range);
  for (let start = 0; start + min <= duration; start += max) {
    const end = Math.min(duration, start + 2 * max);
    const rows = transcript.flatMap((segment, index) =>
      segment.startTime >= start && segment.endTime <= end
        ? [
            {
              first: index,
              last: index,
              start: segment.startTime,
              end: segment.endTime,
              text: segment.text,
            },
          ]
        : [],
    );
    if (!rows.length || rows[rows.length - 1].end - rows[0].start < min)
      continue;

    // Collapse dense sections into bounded text rows with real segment boundaries.
    const groupSize = Math.ceil(rows.length / MAX_ROWS);
    const compact: TranscriptRow[] = [];
    for (let index = 0; index < rows.length; index += groupSize) {
      const group = rows.slice(index, index + groupSize);
      const first = group[0];
      const last = group[group.length - 1];
      const text = group
        .map((row) => row.text.replace(/\s+/gu, ' ').trim())
        .join(' ');
      compact.push({
        first: first.first,
        last: last.last,
        start: first.start,
        end: last.end,
        text:
          text.length <= MAX_TEXT
            ? text
            : `${text.slice(0, 84)} … ${text.slice(-(MAX_TEXT - 87))}`,
      });
    }
    yield { rows: compact };
    if (end === duration) break;
  }
}

const suggestionSchema = z.object({
  id: z.string().regex(/^[a-f0-9]{32}$/),
  title: z.string().trim().min(1).max(160),
  summary: z.string().trim().min(1).max(500),
  startTime: z.number(),
  endTime: z.number(),
});

const canonicalText = (value: string) =>
  value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

function duplicates(a: LongClipSuggestion, b: LongClipSuggestion) {
  const sharedSeconds =
    Math.min(a.endTime, b.endTime) - Math.max(a.startTime, b.startTime);
  const shorterSeconds = Math.min(
    a.endTime - a.startTime,
    b.endTime - b.startTime,
  );
  return (
    a.id === b.id ||
    canonicalText(a.title) === canonicalText(b.title) ||
    canonicalText(a.summary) === canonicalText(b.summary) ||
    sharedSeconds >= shorterSeconds * 0.2
  );
}

export function isLongClipSelection(
  value: unknown,
  range: LongClipDurationRange,
  duration: number,
): value is LongClipSuggestion[] {
  const parsed = z.array(suggestionSchema).max(3).safeParse(value);
  return (
    parsed.success &&
    parsed.data.every(
      (item, index, all) =>
        validLongClipRange(item, range, duration) &&
        !all.slice(0, index).some((previous) => duplicates(previous, item)),
    )
  );
}

export async function selectLongClips(
  transcript: TranscriptSegmentDto[],
  range: LongClipDurationRange,
  duration: number,
  sourceVersion: string,
  discover: (window: TranscriptWindow) => Promise<LongClipCandidate[]>,
): Promise<LongClipSuggestion[]> {
  const ranked: { suggestion: LongClipSuggestion; score: number }[] = [];
  for (const window of longClipWindows(transcript, range, duration)) {
    const starts = new Map(window.rows.map((row) => [row.first, row.start]));
    const ends = new Map(window.rows.map((row) => [row.last, row.end]));
    for (const candidate of await discover(window)) {
      const scores = [
        candidate.context,
        candidate.coherence,
        candidate.closure,
      ];
      const startTime = starts.get(candidate.first);
      const endTime = ends.get(candidate.last);
      if (
        startTime === undefined ||
        endTime === undefined ||
        candidate.first > candidate.last ||
        scores.some(
          (score) =>
            !Number.isFinite(score) || score < MIN_QUALITY || score > 1,
        ) ||
        !validLongClipRange({ startTime, endTime }, range, duration)
      )
        continue;
      const item = suggestionSchema.safeParse({
        id: artifactHash([sourceVersion, startTime, endTime]).slice(0, 32),
        title: candidate.title,
        summary: candidate.summary,
        startTime,
        endTime,
      });
      if (
        !item.success ||
        !canonicalText(item.data.title) ||
        !canonicalText(item.data.summary)
      )
        continue;
      ranked.push({
        suggestion: item.data,
        score: scores.reduce((sum, score) => sum + score, 0),
      });
    }
  }
  ranked.sort(
    (a, b) =>
      b.score - a.score ||
      a.suggestion.startTime - b.suggestion.startTime ||
      a.suggestion.endTime - b.suggestion.endTime,
  );
  const chosen: LongClipSuggestion[] = [];
  for (const { suggestion } of ranked) {
    if (chosen.some((item) => duplicates(item, suggestion))) continue;
    chosen.push(suggestion);
    if (chosen.length === 3) break;
  }
  return chosen;
}

export function sliceLongClipTranscript(
  transcript: TranscriptSegmentDto[],
  { startTime, endTime }: LongClipRange,
) {
  return transcript.flatMap((segment) => {
    const start = Math.max(startTime, segment.startTime);
    const end = Math.min(endTime, segment.endTime);
    return start < end
      ? [
          {
            startTime: start - startTime,
            endTime: end - startTime,
            text: segment.text,
          },
        ]
      : [];
  });
}
