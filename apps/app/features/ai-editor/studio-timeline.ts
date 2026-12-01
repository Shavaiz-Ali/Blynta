import type { EditComposition, VideoSegment } from "./contracts";

export type TrackKind = "elements" | "audio" | "captions" | "video";
export interface TimelineItem {
  id: string;
  track: TrackKind;
  start: number;
  end: number;
  title: string;
  enabled: boolean;
  cue?: number;
}

const labels: Record<string, string> = {
  zoom: "Zoom",
  crop: "Crop",
  image_overlay: "Image overlay",
  emoji_overlay: "Emoji overlay",
  text_overlay: "Text overlay",
  transition: "Fade",
};

export function videoSpans(composition: EditComposition | undefined) {
  const fps = composition?.video?.fps ?? 30;
  const frame = (time: number) => Math.round(time * fps) / fps;
  let cursor = 0;
  return (composition?.video?.segments ?? []).map((segment) => {
    const start = frame(cursor - frame(segment.crossfade));
    const length =
      segment.type === "video"
        ? segment.sourceEnd - segment.sourceStart
        : segment.duration;
    cursor = frame(start + frame(length));
    return { segment, start, end: cursor };
  });
}

export function timelineItems(
  composition: EditComposition | undefined,
  duration: number,
): TimelineItem[] {
  const spans = videoSpans(composition);
  return [
    ...(composition?.operations ?? []).map((effect): TimelineItem => ({
      id: effect.id,
      track: "elements",
      start: effect.start,
      end: effect.end,
      title: String(
        effect.params.text ??
          effect.params.emoji ??
          labels[effect.type] ??
          effect.type,
      ),
      enabled: effect.enabled,
    })),
    ...(composition?.audio.original
      ? [
          {
            id: "original-audio",
            track: "audio" as const,
            start: 0,
            end: duration,
            title: "Original audio",
            enabled: composition.audio.original.enabled,
          },
        ]
      : []),
    ...(composition?.audio.tracks ?? []).map((audio): TimelineItem => ({
      id: audio.id,
      track: "audio",
      start: audio.start,
      end: Math.min(
        duration,
        audio.start + audio.sourceEnd - audio.sourceStart,
      ),
      title: audio.role.replaceAll("_", " "),
      enabled: audio.enabled,
    })),
    ...(composition?.captions ?? []).flatMap((caption) =>
      caption.cues.map((cue, index): TimelineItem => ({
        id: caption.id,
        track: "captions",
        start: cue.start,
        end: cue.end,
        title: cue.text,
        cue: index,
        enabled: caption.visible,
      })),
    ),
    ...(spans.length
      ? spans.map(({ segment, start, end }): TimelineItem => ({
          id: segment.id,
          track: "video",
          start,
          end,
          title: segment.type === "video" ? "Video segment" : "Freeze frame",
          enabled: true,
        }))
      : [
          {
            id: "source",
            track: "video" as const,
            start: 0,
            end: duration,
            title: "Source video",
            enabled: true,
          },
        ]),
  ];
}

export function itemKey(item: TimelineItem) {
  return item.track + ":" + item.id + ":" + (item.cue ?? "");
}

export function sourceTime(
  composition: EditComposition | undefined,
  outputTime: number,
) {
  const found = videoSpans(composition).findLast(
    ({ start }) => start <= outputTime,
  );
  if (!found) return outputTime;
  return found.segment.type === "video"
    ? Math.min(
        found.segment.sourceEnd,
        found.segment.sourceStart + outputTime - found.start,
      )
    : found.segment.sourceTime;
}

export function outputTime(
  composition: EditComposition | undefined,
  time: number,
  previous: number,
) {
  const spans = videoSpans(composition);
  const candidates = spans.flatMap(({ segment, start, end }) => {
    if (
      segment.type !== "video" ||
      time < segment.sourceStart ||
      time > segment.sourceEnd
    )
      return [];
    return [Math.min(end, start + time - segment.sourceStart)];
  });
  return candidates.reduce(
    (best, candidate) =>
      Math.abs(candidate - previous) < Math.abs(best - previous)
        ? candidate
        : best,
    candidates[0] ?? previous,
  );
}

export function removeTimelineItem(
  plan: EditComposition,
  item: TimelineItem,
): EditComposition {
  switch (item.track) {
    case "elements":
      return {
        ...plan,
        operations: plan.operations.filter((entry) => entry.id !== item.id),
      };
    case "audio":
      return {
        ...plan,
        audio: {
          ...plan.audio,
          tracks: plan.audio.tracks.filter((entry) => entry.id !== item.id),
        },
      };
    case "captions":
      return {
        ...plan,
        captions: plan.captions
          ?.map((entry) =>
            entry.id === item.id
              ? {
                  ...entry,
                  cues: entry.cues.filter((_, index) => index !== item.cue),
                }
              : entry,
          )
          .filter((entry) => entry.cues.length),
      };
    default:
      return plan;
  }
}

export function splitPoint(
  plan: EditComposition | undefined,
  item: TimelineItem | undefined,
  time: number,
) {
  if (!plan?.video || item?.track !== "video") return;
  const segment = plan.video.segments.find((entry) => entry.id === item.id);
  if (
    segment?.type !== "video" ||
    segment.crossfade ||
    plan.video.segments.some((entry) => entry.crossfade)
  )
    return;
  const offset =
    Math.round((time - item.start) * plan.video.fps) / plan.video.fps;
  const point = segment.sourceStart + offset;
  if (
    offset < 1 / plan.video.fps ||
    segment.sourceEnd - point < 1 / plan.video.fps
  )
    return;
  return { segment, point };
}

export function changeVideoSegments(
  plan: EditComposition,
  update: (segments: VideoSegment[]) => VideoSegment[],
) {
  return plan.video
    ? {
        ...plan,
        video: { ...plan.video, segments: update(plan.video.segments) },
      }
    : plan;
}
