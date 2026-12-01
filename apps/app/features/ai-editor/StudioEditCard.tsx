"use client";

import { AppButton as Button } from "@blynta/ui";
import {
  Captions,
  Film,
  Layers,
  Music2,
  Pencil,
  Trash2,
  Volume2,
} from "lucide-react";
import { editTime } from "./presentation";
import { itemKey, type TimelineItem } from "./studio-timeline";
import styles from "./workspace.module.css";

const icons = {
  elements: Layers,
  audio: Music2,
  captions: Captions,
  video: Film,
};

export function StudioEditCard({
  item,
  selected,
  onSelect,
  onRemove,
  disabled,
}: {
  item: TimelineItem;
  selected?: TimelineItem;
  onSelect: (item: TimelineItem) => void;
  onRemove: (item: TimelineItem) => void;
  disabled: boolean;
}) {
  const Icon = item.id === "original-audio" ? Volume2 : icons[item.track];
  return (
    <div
      className={styles.editCard}
      data-selected={selected && itemKey(item) === itemKey(selected)}
    >
      <Icon
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <p
          className="truncate text-sm font-medium capitalize"
          title={item.title}
        >
          {item.title}
        </p>
        <p className="text-xs tabular-nums text-muted-foreground">
          {editTime(item.start)} – {editTime(item.end)}
          {item.enabled ? "" : " · Disabled"}
        </p>
      </div>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label={`Edit ${item.title}`}
        onClick={() => onSelect(item)}
      >
        <Pencil />
      </Button>
      {item.id !== "original-audio" && item.track !== "video" && (
        <Button
          size="icon-sm"
          variant="ghost"
          disabled={disabled}
          aria-label={`Remove ${item.title}`}
          onClick={() => onRemove(item)}
        >
          <Trash2 />
        </Button>
      )}
    </div>
  );
}
