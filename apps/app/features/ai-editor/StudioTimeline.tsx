"use client";

import { useState, type CSSProperties } from "react";
import { AppButton as Button } from "@blynta/ui";
import {
  Captions,
  Copy,
  Eye,
  EyeOff,
  Film,
  Focus,
  Layers,
  Minus,
  Music2,
  Plus,
  Scissors,
  Trash2,
} from "lucide-react";
import { editTime } from "./presentation";
import { StudioFilmstrip } from "./StudioFilmstrip";
import { itemKey, type TimelineItem, type TrackKind } from "./studio-timeline";
import type { VideoSegment } from "./contracts";
import styles from "./workspace.module.css";

const tracks = [
  { id: "elements", title: "Elements", Icon: Layers },
  { id: "audio", title: "Audio", Icon: Music2 },
  { id: "captions", title: "Captions", Icon: Captions },
  { id: "video", title: "Video", Icon: Film },
] as const;

export function StudioTimeline({
  items,
  duration,
  playhead,
  onSeek,
  selected,
  onSelect,
  onSplit,
  onDuplicate,
  onRemove,
  source,
  sourceDuration,
  segments,
}: {
  items: TimelineItem[];
  duration: number;
  playhead: number;
  onSeek: (time: number) => void;
  selected?: TimelineItem;
  onSelect: (item: TimelineItem) => void;
  onSplit?: () => void;
  onDuplicate?: () => void;
  onRemove?: () => void;
  source?: string;
  sourceDuration: number;
  segments?: VideoSegment[];
}) {
  const [visible, setVisible] = useState<Partial<Record<TrackKind, boolean>>>(
    {},
  );
  const [zoom, setZoom] = useState(1);
  const total = Math.max(1 / 30, duration);
  const ticks = 6 * zoom;
  const position = (value: number) =>
    `${Math.max(0, Math.min(100, (100 * value) / total))}%`;
  const lanes = tracks.map((track) => {
    const ends: number[] = [];
    const visibleItems =
      visible[track.id] === false
        ? []
        : items.filter(
            (item) => item.track === track.id && item.end > item.start,
          );
    const bars = visibleItems
      .toSorted((a, b) => a.start - b.start)
      .map((item) => {
        const free = ends.findIndex((end) => end <= item.start);
        const row = track.id === "video" ? 0 : free < 0 ? ends.length : free;
        ends[row] = item.end;
        return { item, row };
      });
    return {
      ...track,
      bars,
      style: { "--lane-count": Math.max(1, ends.length) } as CSSProperties,
    };
  });
  return (
    <section className={styles.timeline} aria-label="Editing timeline">
      <div className={styles.timelineTools}>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Split at playhead"
          title="Split at playhead"
          disabled={!onSplit}
          onClick={onSplit}
        >
          <Scissors />
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Duplicate selection"
          title="Duplicate selection"
          disabled={!onDuplicate}
          onClick={onDuplicate}
        >
          <Copy />
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Delete selection"
          title="Delete selection"
          disabled={!onRemove}
          onClick={onRemove}
        >
          <Trash2 />
        </Button>
        <span className="ml-1 rounded-md border px-2 py-1 text-xs tabular-nums">
          {editTime(playhead)}
        </span>
        <div className="ml-auto flex items-center">
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Zoom timeline out"
            title="Zoom timeline out"
            disabled={zoom === 1}
            onClick={() => setZoom(zoom - 1)}
          >
            <Minus />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Zoom timeline in"
            title="Zoom timeline in"
            disabled={zoom === 4}
            onClick={() => setZoom(zoom + 1)}
          >
            <Plus />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Fit timeline"
            title="Fit timeline"
            onClick={() => setZoom(1)}
          >
            <Focus />
          </Button>
        </div>
      </div>
      <div className={styles.timelineLanes}>
        <div className={styles.trackLabels}>
          <div className={styles.ruler} aria-hidden="true" />
          {lanes.map(({ id, title, Icon, style }) => (
            <div
              className={styles.trackLabel}
              key={id}
              data-track={id}
              style={style}
            >
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={`Show ${title.toLowerCase()} in timeline`}
                aria-pressed={visible[id] !== false}
                onClick={() =>
                  setVisible({ ...visible, [id]: visible[id] === false })
                }
              >
                {visible[id] === false ? <EyeOff /> : <Eye />}
              </Button>
              <Icon
                className="hidden size-3.5 shrink-0 sm:block"
                aria-hidden="true"
              />
              <span>{title}</span>
            </div>
          ))}
        </div>
        <div className={styles.trackScroll}>
          <div
            className={styles.trackContent}
            style={{ width: `${zoom * 100}%` }}
          >
            <div className={styles.ruler}>
              <div className={styles.ticks} aria-hidden="true">
                {Array.from({ length: ticks + 1 }, (_, index) => (
                  <span key={index}>
                    {editTime((total * index) / ticks).split(".")[0]}
                  </span>
                ))}
              </div>
              <input
                type="range"
                aria-label="Timeline playhead"
                aria-valuetext={editTime(playhead)}
                min={0}
                max={total}
                step="any"
                value={Math.min(playhead, total)}
                onChange={(event) => onSeek(event.currentTarget.valueAsNumber)}
              />
            </div>
            {lanes.map(({ id, bars, style }) => (
              <div
                key={id}
                className={styles.track}
                data-track={id}
                style={style}
              >
                {bars.map(({ item, row }) => {
                  const segment = segments?.find(
                    (entry) => entry.id === item.id,
                  );
                  const start =
                    segment?.type === "video" ? segment.sourceStart : 0;
                  const end =
                    segment?.type === "video"
                      ? segment.sourceEnd
                      : sourceDuration;
                  const active =
                    !!selected && itemKey(item) === itemKey(selected);
                  const barPosition = {
                    left: position(item.start),
                    width: position(item.end - item.start),
                    "--lane-row": row,
                  } as CSSProperties;
                  return (
                    <Button
                      key={itemKey(item)}
                      size="sm"
                      variant="ghost"
                      className={styles.timelineBar}
                      style={barPosition}
                      contentClassName="size-full justify-start"
                      data-enabled={item.enabled}
                      aria-pressed={active}
                      aria-label={`${item.title}, ${editTime(item.start)} to ${editTime(item.end)}`}
                      title={`${item.title} · ${editTime(item.start)} – ${editTime(item.end)}`}
                      onClick={() => {
                        onSelect(item);
                        onSeek(item.start);
                      }}
                    >
                      {id === "video" && segment?.type !== "freeze_frame" && (
                        <StudioFilmstrip url={source} start={start} end={end} />
                      )}
                      <span>{item.title}</span>
                    </Button>
                  );
                })}
              </div>
            ))}
            <div
              aria-hidden="true"
              className={styles.playhead}
              style={{ left: position(playhead) }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
