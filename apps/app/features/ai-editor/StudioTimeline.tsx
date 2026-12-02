"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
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

const steps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120];

export function StudioTimeline({
  renderTools,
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
  renderTools: (actions: ReactNode, tracks: ReactNode) => ReactNode;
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
  const [rulerWidth, setRulerWidth] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const zoomAnchor = useRef(0);
  const total = Math.max(1 / 30, duration);
  const tickCount = Math.max(
    2,
    Math.min(8, Math.floor((rulerWidth || 480) / 68)),
  );
  const step =
    steps.find((value) => value >= total / (tickCount * zoom)) ?? 120;
  const endSpacing = Math.max(
    step * 0.45,
    (56 * total) / ((rulerWidth || 480) * zoom),
  );
  const ticks = Array.from(
    { length: Math.ceil(total / step) },
    (_, index) => index * step,
  )
    .filter((time) => time === 0 || total - time >= endSpacing)
    .concat(total);
  const minorStep = step / 4;
  const position = (value: number) =>
    `${Math.max(0, Math.min(100, (100 * value) / total))}%`;

  useEffect(() => {
    const view = scroller.current;
    if (!view) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setRulerWidth(entry.contentRect.width);
    });
    observer.observe(view);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const view = scroller.current;
    if (view)
      view.scrollLeft =
        zoomAnchor.current * view.scrollWidth - view.clientWidth / 2;
  }, [zoom]);

  function changeZoom(next: number) {
    zoomAnchor.current = playhead / total;
    setZoom(next);
  }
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
  const actions = (
    <div className={styles.timelineActions}>
      {selected && (
        <div
          className={styles.selectionActions}
          role="group"
          aria-label="Selected timeline item"
        >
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
        </div>
      )}
      <div
        className={styles.zoomControls}
        role="group"
        aria-label="Timeline zoom"
      >
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Zoom timeline out"
          title="Zoom timeline out"
          disabled={zoom === 1}
          onClick={() => changeZoom(zoom - 1)}
        >
          <Minus />
        </Button>
        <span className="min-w-9 text-center text-[11px] tabular-nums text-muted-foreground">
          {zoom * 100}%
        </span>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Zoom timeline in"
          title="Zoom timeline in"
          disabled={zoom === 4}
          onClick={() => changeZoom(zoom + 1)}
        >
          <Plus />
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Fit timeline"
          title="Fit timeline"
          disabled={zoom === 1}
          onClick={() => changeZoom(1)}
        >
          <Focus />
        </Button>
      </div>
    </div>
  );
  return (
    <section className={styles.timeline} aria-label="Editing timeline">
      {renderTools(
        actions,
        <div className={styles.timelineLanes}>
          <div className={styles.trackLabels}>
            <div className={styles.ruler} aria-hidden="true" />
            {lanes.map(({ id, title, Icon, style }) => (
              <div
                className={styles.trackLabel}
                key={id}
                data-track={id}
                data-selected={selected?.track === id || undefined}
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
          <div className={styles.trackScroll} ref={scroller}>
            <div
              className={styles.trackContent}
              style={{ width: `${zoom * 100}%` }}
            >
              <div className={styles.ruler}>
                <div className={styles.ticks} aria-hidden="true">
                  {Array.from(
                    { length: Math.floor(total / minorStep) },
                    (_, index) =>
                      index % 4 === 0 ? null : (
                        <i
                          key={index}
                          style={{ left: position(minorStep * index) }}
                        />
                      ),
                  )}
                  {ticks.map((time) => (
                    <span key={time} style={{ left: position(time) }}>
                      {step < 1
                        ? editTime(time)
                        : editTime(time).replace(/\.0$/, "")}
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
                  onChange={(event) =>
                    onSeek(event.currentTarget.valueAsNumber)
                  }
                />
              </div>
              {lanes.map(({ id, bars, style }) => (
                <div
                  key={id}
                  className={styles.track}
                  data-track={id}
                  data-selected={selected?.track === id || undefined}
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
                          <StudioFilmstrip
                            url={source}
                            start={start}
                            end={end}
                          />
                        )}
                        <span className={styles.barTitle}>{item.title}</span>
                      </Button>
                    );
                  })}
                </div>
              ))}
              <div
                aria-hidden="true"
                className={styles.playhead}
                style={
                  { "--playhead-position": position(playhead) } as CSSProperties
                }
              />
            </div>
          </div>
        </div>,
      )}
    </section>
  );
}
