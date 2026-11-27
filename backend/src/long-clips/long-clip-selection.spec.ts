import {
  longClipWindows,
  selectLongClips,
  sliceLongClipTranscript,
  validLongClipRange,
} from './long-clip-selection';

const transcript = Array.from({ length: 200 }, (_, index) => ({
  startTime: index * 10,
  endTime: index * 10 + 10,
  text: `Speaker finishes thought ${index}.`,
}));
const candidate = (
  first: number,
  last: number,
  title: string,
  score = 0.9,
) => ({
  first,
  last,
  title,
  summary: `Discussion of ${title}.`,
  context: score,
  coherence: score,
  closure: score,
});

it('finds a complete exchange across the initial window boundary and ranks grounded candidates', async () => {
  const discover = jest.fn(async ({ rows }: { rows: { first: number }[] }) =>
    rows[0].first === 0
      ? [
          candidate(0, 39, 'Introduction', 0.8),
          candidate(500, 600, 'Invented IDs'),
        ]
      : [
          candidate(91, 135, 'The turning point', 0.98),
          candidate(90, 134, 'The same exchange', 0.9),
          candidate(156, 190, 'Weak ending', 0.6),
        ],
  );
  const output = await selectLongClips(
    transcript,
    '5-10',
    2000,
    'source',
    discover,
  );
  expect(output).toEqual([
    expect.objectContaining({
      title: 'The turning point',
      startTime: 910,
      endTime: 1360,
    }),
    expect.objectContaining({
      title: 'Introduction',
      startTime: 0,
      endTime: 400,
    }),
  ]);
  expect(
    await selectLongClips(transcript, '5-10', 2000, 'source', discover),
  ).toEqual(output);
});

it('bounds dense transcript prompts and supports the 10–20 minute range', async () => {
  const dense = Array.from({ length: 2400 }, (_, index) => ({
    startTime: index,
    endTime: index + 1,
    text: 'A long utterance that should be compacted. '.repeat(20),
  }));
  const windows = [...longClipWindows(dense, '10-20', 2400)];
  expect(windows).toHaveLength(1);
  expect(windows[0].rows).toHaveLength(480);
  expect(windows[0].rows.every(({ text }) => text.length <= 128)).toBe(true);
  const result = await selectLongClips(
    dense,
    '10-20',
    2400,
    'source',
    async () => [
      candidate(500, 1199, 'A coherent discussion'),
      candidate(600, 899, 'Too short'),
      candidate(0, 2399, 'Too long'),
    ],
  );
  expect(result).toEqual([
    expect.objectContaining({ startTime: 500, endTime: 1200 }),
  ]);
  expect(
    validLongClipRange({ startTime: 0, endTime: 1201 }, '10-20', 2500),
  ).toBe(false);
  expect(validLongClipRange({ startTime: 0, endTime: 300 }, '5-10', 299)).toBe(
    false,
  );
});

it('distinguishes a successful empty selection from a provider error', async () => {
  await expect(
    selectLongClips(transcript, '5-10', 2000, 'source', async () => []),
  ).resolves.toEqual([]);
  await expect(
    selectLongClips(transcript, '5-10', 2000, 'source', async () => {
      throw new Error('Provider failure');
    }),
  ).rejects.toThrow('Provider failure');
});

it('clips intersecting captions to the exact adjusted range and shifts them to the clip timeline', () => {
  expect(
    sliceLongClipTranscript(transcript.slice(0, 4), {
      startTime: 5,
      endTime: 25,
    }),
  ).toEqual([
    { startTime: 0, endTime: 5, text: transcript[0].text },
    { startTime: 5, endTime: 15, text: transcript[1].text },
    { startTime: 15, endTime: 20, text: transcript[2].text },
  ]);
});
