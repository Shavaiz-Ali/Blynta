"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  AppButton as Button,
  AppCheckbox,
  AppInput,
  AppSelect,
  AppTabs,
  AppTabsContent,
  AppTabsList,
  AppTabsTrigger,
} from "@blynta/ui";
import {
  ListVideo,
  Library,
  Captions,
  X,
  Crop,
  ImagePlus,
  Music2,
  PanelsTopLeft,
} from "lucide-react";
import type {
  AudioTrack,
  EditComposition,
  StudioAsset,
  StudioOperation,
} from "./contracts";
import { changeVideoSegments, type TimelineItem } from "./studio-timeline";
import styles from "./workspace.module.css";

const tools = [
  {
    id: "elements",
    name: "Elements",
    Icon: ImagePlus,
  },
  {
    id: "audio",
    name: "Audio",
    Icon: Music2,
  },
  {
    id: "captions",
    name: "Captions",
    Icon: Captions,
  },
  {
    id: "transform",
    name: "Transform",
    Icon: Crop,
  },
  {
    id: "transitions",
    name: "Transitions",
    Icon: PanelsTopLeft,
  },
] as const;
export type StudioTool = (typeof tools)[number]["id"];

const options = (values: string[]) =>
  values.map((value) => ({ value, label: value.replaceAll("_", " ") }));
const fonts = [
  { value: "sans", label: "Sans serif" },
  { value: "serif", label: "Serif" },
  { value: "mono", label: "Monospace" },
];
const kinds: Record<StudioTool, { value: string; label: string }[]> = {
  elements: [
    { value: "text_overlay", label: "Text" },
    { value: "image_overlay", label: "PNG image" },
  ],
  audio: [
    { value: "original-audio", label: "Original audio" },
    { value: "music_track", label: "Background music" },
    { value: "sound_effect", label: "Sound effect" },
  ],
  captions: [],
  transform: [
    { value: "zoom", label: "Zoom" },
    { value: "crop", label: "Crop" },
    { value: "trim", label: "Trim video segment" },
  ],
  transitions: [],
};

export function toolForItem(
  plan: EditComposition | undefined,
  item: TimelineItem,
): StudioTool {
  if (item.track === "video") return "transform";
  if (item.track !== "elements") return item.track;
  const type = plan?.operations.find((entry) => entry.id === item.id)?.type;
  if (type === "crop" || type === "zoom") return "transform";
  return type === "transition" ? "transitions" : "elements";
}

function NumberField({
  name,
  label,
  value,
  min = 0,
  max,
  step = "any",
}: {
  name: string;
  label: string;
  value: number;
  min?: number;
  max: number;
  step?: string;
}) {
  return (
    <AppInput
      label={label}
      name={name}
      type="number"
      min={min}
      max={max}
      step={step}
      required
      defaultValue={value}
      size="sm"
    />
  );
}

function ToolForm({
  tool,
  plan,
  item,
  duration,
  sourceDuration,
  playhead,
  assets,
  disabled,
  onEdit,
}: {
  tool: StudioTool;
  plan: EditComposition;
  item?: TimelineItem;
  duration: number;
  sourceDuration: number;
  playhead: number;
  assets: StudioAsset[];
  disabled: boolean;
  onEdit: (plan: EditComposition) => void;
}) {
  const operation = plan.operations.find(
    (entry) => item?.track === "elements" && entry.id === item.id,
  );
  const audio = plan.audio.tracks.find(
    (entry) => item?.track === "audio" && entry.id === item.id,
  );
  const caption = plan.captions?.find(
    (entry) => item?.track === "captions" && entry.id === item.id,
  );
  const segment =
    item?.track === "video"
      ? plan.video?.segments.find((entry) => entry.id === item.id)
      : plan.video?.segments.find((entry) => entry.type === "video");
  const [kind, setKind] = useState(
    operation?.type ??
      audio?.role ??
      (item?.track === "video" ? "trim" : (kinds[tool][0]?.value ?? tool)),
  );
  const [error, setError] = useState("");
  const [videoId, setVideoId] = useState(segment?.id ?? "");
  const trimSegment = plan.video?.segments.find(
    (entry) => entry.id === videoId,
  );
  const isOriginalAudio = kind === "original-audio";
  const isAudio = tool === "audio";
  const isCaption = tool === "captions";
  const isTrim = kind === "trim";
  const isText = kind === "text_overlay";
  const isImage = kind === "image_overlay" || kind === "emoji_overlay";
  const isFade = tool === "transitions";
  const controls = (isOriginalAudio ? plan.audio.original : audio) ?? {
    gain: 1,
    fadeIn: 0,
    fadeOut: 0,
  };
  const eligible = assets.filter((asset) =>
    isAudio
      ? asset.kind === "audio" && !!asset.duration
      : asset.kind === "image",
  );
  const [assetId, setAssetId] = useState(
    audio?.assetId ?? String(operation?.params.assetId ?? ""),
  );
  const [assetSearch, setAssetSearch] = useState("");
  const assetQuery = assetSearch.trim().toLowerCase();
  const assetMatches = eligible.filter(
    (asset) =>
      asset.assetId === assetId ||
      asset.name.toLowerCase().includes(assetQuery),
  );
  const [font, setFont] = useState(
    String(operation?.params.font ?? caption?.style.font ?? "sans"),
  );
  const [fade, setFade] = useState(String(operation?.params.kind ?? "fade_in"));
  const seconds = Math.min(Math.max(0, duration - 0.1), playhead);
  const param = (key: string, fallback: number) =>
    Number(operation?.params[key] ?? fallback);
  const intervalEnd = Math.min(duration, seconds + 3);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const fields = new FormData(event.currentTarget);
    const number = (name: string) => Number(fields.get(name));
    const string = (name: string) => String(fields.get(name) ?? "").trim();
    const start = number("start");
    const end = number("end");
    const invalid = (message: string) => setError(message);
    if (!isOriginalAudio && end <= start)
      return invalid("End must be after start.");

    if (isTrim) {
      if (trimSegment?.type !== "video")
        return invalid("Choose a video segment.");
      if (end - start < 1 / (plan.video?.fps ?? 30))
        return invalid("Keep at least one frame.");
      const shortenedDuration =
        duration -
        (trimSegment.sourceEnd - trimSegment.sourceStart) +
        (end - start);
      if (shortenedDuration > 600)
        return invalid("The edited video can be up to 10 minutes.");
      if (
        plan.operations.some(
          (entry) => entry.end > shortenedDuration + 0.001,
        ) ||
        plan.captions?.some((entry) =>
          entry.cues.some((cue) => cue.end > shortenedDuration + 0.001),
        ) ||
        plan.audio.tracks.some((entry) => entry.start >= shortenedDuration)
      ) {
        return invalid(
          "Shorten or remove edits past the new end before trimming.",
        );
      }
      onEdit(
        changeVideoSegments(plan, (segments) =>
          segments.map((entry) =>
            entry.id === trimSegment.id
              ? { ...trimSegment, sourceStart: start, sourceEnd: end }
              : entry,
          ),
        ),
      );
      return;
    }
    if (isAudio) {
      const settings = {
        gain: number("gain") / 100,
        fadeIn: number("fadeIn"),
        fadeOut: number("fadeOut"),
      };
      if (
        settings.fadeIn + settings.fadeOut >
        (isOriginalAudio ? duration : end - start) + 0.001
      )
        return invalid("Audio fades exceed the available time.");
      if (isOriginalAudio) {
        onEdit({
          ...plan,
          audio: {
            ...plan.audio,
            original: {
              ...plan.audio.original,
              ...settings,
              enabled: !fields.has("mute"),
            },
          },
        });
        return;
      }
      const asset = eligible.find((entry) => entry.assetId === assetId);
      if (!asset?.duration)
        return invalid("Select a ready audio asset in Media.");
      const sourceStart = audio?.sourceStart ?? 0;
      if (sourceStart + end - start > asset.duration + 0.001)
        return invalid("Choose a shorter interval for this asset.");
      const track: AudioTrack = {
        id: audio?.id ?? crypto.randomUUID(),
        role:
          audio?.role ??
          (kind === "sound_effect" ? "sound_effect" : "music_track"),
        assetId,
        start,
        sourceStart,
        sourceEnd: sourceStart + end - start,
        mutes: [],
        automation: [],
        ...audio,
        ...settings,
        enabled: !fields.has("mute"),
      };
      // Preserve automation and the track identity when editing its timing.
      Object.assign(track, {
        assetId,
        start,
        sourceStart,
        sourceEnd: sourceStart + end - start,
      });
      if (!audio && plan.audio.tracks.length >= 8)
        return invalid("This composition already has eight audio assets.");
      onEdit({
        ...plan,
        audio: {
          ...plan.audio,
          tracks: audio
            ? plan.audio.tracks.map((entry) =>
                entry.id === audio.id ? track : entry,
              )
            : [...plan.audio.tracks, track],
        },
      });
      return;
    }
    if (isCaption) {
      const text = string("text");
      if (!text) return invalid("Enter the caption text.");
      const track = caption ?? plan.captions?.find((entry) => entry.burnIn);
      const style = {
        font,
        fontSize: number("fontSize"),
        color: string("color"),
      };
      const cue = { start, end, text };
      const otherCues = (track?.cues ?? []).filter(
        (_, index) => index !== item?.cue,
      );
      if (
        otherCues.length >= 150 ||
        otherCues.some((entry) => entry.start < end && entry.end > start)
      )
        return invalid("Use an interval that does not overlap another cue.");
      const cues = [...otherCues, cue].sort((a, b) => a.start - b.start);
      const updated = track
        ? {
            ...track,
            cues,
            style,
            visible: caption ? fields.has("captionVisible") : track.visible,
          }
        : {
            id: crypto.randomUUID(),
            language: "und",
            script: "",
            visible: true,
            burnIn: true,
            cues,
            style,
          };
      if (!track && (plan.captions?.length ?? 0) >= 3)
        return invalid("This composition already has three caption tracks.");
      onEdit({
        ...plan,
        captions: track
          ? plan.captions?.map((entry) =>
              entry.id === track.id ? updated : entry,
            )
          : [...(plan.captions ?? []), updated],
      });
      return;
    }

    let params: StudioOperation["params"];
    if (isText) {
      if (!string("text")) return invalid("Enter overlay text.");
      params = {
        text: string("text"),
        x: number("x"),
        y: number("y"),
        font,
        fontSize: number("fontSize"),
        color: string("color"),
        outline: param("outline", 0),
        shadow: Boolean(operation?.params.shadow),
      };
    } else if (isImage) {
      if (!assetId) return invalid("Select a ready PNG in Media.");
      params = {
        assetId,
        x: number("x"),
        y: number("y"),
        width: number("width"),
        opacity: number("opacity"),
        fadeIn: param("fadeIn", 0),
        fadeOut: param("fadeOut", 0),
      };
      if (kind === "emoji_overlay")
        params.emoji = String(operation?.params.emoji ?? "");
    } else if (kind === "crop") {
      params = {
        x: number("x"),
        y: number("y"),
        width: number("width"),
        height: number("height"),
      };
      if (
        number("x") + number("width") > 1 ||
        number("y") + number("height") > 1
      )
        return invalid("Keep the crop inside the video frame.");
    } else if (isFade) {
      if (
        (fade === "fade_in" && start !== 0) ||
        (fade === "fade_out" && Math.abs(end - duration) > 0.0001)
      )
        return invalid("Place the fade at the beginning or end of the video.");
      params = { kind: fade };
    } else {
      params = {
        fromScale: number("fromScale"),
        toScale: number("toScale"),
        focusX: number("x"),
        focusY: number("y"),
        easing: "easeInOut",
      };
    }
    if (!operation && plan.operations.length >= 60)
      return invalid("This composition already has 60 effects.");
    const entry: StudioOperation = {
      ...operation,
      id: operation?.id ?? crypto.randomUUID(),
      type: isFade ? "transition" : kind,
      source: operation?.source ?? "user",
      start,
      end,
      params,
      enabled: operation?.enabled ?? true,
    };
    onEdit({
      ...plan,
      operations: operation
        ? plan.operations.map((effect) =>
            effect.id === operation.id ? entry : effect,
          )
        : [...plan.operations, entry],
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2.5">
      {kinds[tool].length > 0 &&
        !operation &&
        !audio &&
        (!item || item.track === "video") && (
          <AppSelect
            aria-label={`${tool} edit type`}
            size="sm"
            options={kinds[tool]}
            value={kind}
            onValueChange={setKind}
          />
        )}
      {isTrim && (
        <AppSelect
          aria-label="Video segment"
          size="sm"
          value={videoId}
          onValueChange={setVideoId}
          options={(plan.video?.segments ?? [])
            .filter((entry) => entry.type === "video")
            .map((entry, index) => ({
              value: entry.id,
              label: `Video segment ${index + 1}`,
            }))}
        />
      )}
      {isFade && (
        <AppSelect
          aria-label="Fade direction"
          size="sm"
          options={options(["fade_in", "fade_out"])}
          value={fade}
          onValueChange={setFade}
        />
      )}
      {(isImage || (isAudio && !isOriginalAudio)) && (
        <>
          {eligible.length > 1 && (
            <AppInput
              aria-label="Search media"
              type="search"
              size="sm"
              placeholder="Search media"
              value={assetSearch}
              onChange={(event) => setAssetSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.preventDefault();
              }}
            />
          )}
          <AppSelect
            aria-label="Media asset"
            size="sm"
            value={assetId}
            onValueChange={setAssetId}
            disabled={disabled || !assetMatches.length}
            placeholder={
              !eligible.length
                ? "Upload media first"
                : !assetMatches.length
                  ? "No matching media"
                  : "Choose media"
            }
            options={assetMatches.map(({ assetId, name }) => ({
              value: assetId,
              label: name,
            }))}
          />
        </>
      )}
      {(isText || isCaption) && (
        <AppInput
          label={isCaption ? "Caption text" : "Overlay text"}
          name="text"
          size="sm"
          required
          maxLength={1000}
          defaultValue={String(
            operation?.params.text ?? caption?.cues[item?.cue ?? 0]?.text ?? "",
          )}
        />
      )}
      {caption && (
        <AppCheckbox
          name="captionVisible"
          defaultChecked={caption.visible}
          label="Show caption track"
        />
      )}
      {!isOriginalAudio && (
        <div
          className="grid grid-cols-2 gap-2"
          key={[kind, videoId, fade].join(":")}
        >
          <NumberField
            name="start"
            label="Start (s)"
            max={isTrim ? sourceDuration : duration}
            value={
              isTrim && trimSegment?.type === "video"
                ? trimSegment.sourceStart
                : item && !isTrim
                  ? item.start
                  : isFade
                    ? fade === "fade_in"
                      ? 0
                      : Math.max(0, duration - 1)
                    : seconds
            }
          />
          <NumberField
            name="end"
            label="End (s)"
            max={isTrim ? sourceDuration : duration}
            value={
              isTrim && trimSegment?.type === "video"
                ? trimSegment.sourceEnd
                : item && !isTrim
                  ? item.end
                  : isFade
                    ? fade === "fade_in"
                      ? Math.min(1, duration)
                      : duration
                    : isImage || isText || isAudio
                      ? duration
                      : intervalEnd
            }
          />
        </div>
      )}
      {isAudio && (
        <>
          <NumberField
            name="gain"
            label="Volume (%)"
            max={200}
            value={controls.gain * 100}
          />
          <div className="grid grid-cols-2 gap-2">
            <NumberField
              name="fadeIn"
              label="In (s)"
              max={30}
              value={controls.fadeIn}
            />
            <NumberField
              name="fadeOut"
              label="Out (s)"
              max={30}
              value={controls.fadeOut}
            />
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              name="mute"
              defaultChecked={
                (isOriginalAudio
                  ? plan.audio.original.enabled
                  : audio?.enabled) === false
              }
            />
            Mute
          </label>
        </>
      )}
      {(isText || isCaption) && (
        <>
          <AppSelect
            aria-label="Font"
            size="sm"
            options={fonts}
            value={font}
            onValueChange={setFont}
          />
          <div className="grid grid-cols-2 items-end gap-2">
            <NumberField
              name="fontSize"
              label="Font size"
              min={8}
              max={isCaption ? 100 : 160}
              value={param("fontSize", caption?.style.fontSize ?? 36)}
            />
            <label className="grid gap-1 text-xs">
              Color
              <input
                className="h-8 w-full rounded-md border bg-card p-1"
                name="color"
                type="color"
                defaultValue={String(
                  operation?.params.color ?? caption?.style.color ?? "#ffffff",
                )}
              />
            </label>
          </div>
        </>
      )}
      {(isImage || isText || kind === "zoom" || kind === "crop") && (
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            name="x"
            label="X (0–1)"
            max={1}
            value={param(
              kind === "zoom" ? "focusX" : "x",
              kind === "crop" ? 0 : 0.5,
            )}
          />
          <NumberField
            name="y"
            label="Y (0–1)"
            max={1}
            value={param(
              kind === "zoom" ? "focusY" : "y",
              kind === "crop" ? 0 : 0.5,
            )}
          />
        </div>
      )}
      {(isImage || kind === "zoom" || kind === "crop") && (
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            name={kind === "zoom" ? "fromScale" : "width"}
            label={kind === "zoom" ? "From (×)" : "Width"}
            min={kind === "zoom" ? 1 : 0.05}
            max={kind === "zoom" ? 3 : 1}
            value={param(
              kind === "zoom" ? "fromScale" : "width",
              kind === "zoom" ? 1 : 0.5,
            )}
          />
          <NumberField
            name={
              kind === "zoom"
                ? "toScale"
                : kind === "crop"
                  ? "height"
                  : "opacity"
            }
            label={
              kind === "zoom"
                ? "To (×)"
                : kind === "crop"
                  ? "Height"
                  : "Opacity"
            }
            min={kind === "zoom" ? 1 : kind === "crop" ? 0.05 : 0}
            max={kind === "zoom" ? 3 : 1}
            value={param(
              kind === "zoom"
                ? "toScale"
                : kind === "crop"
                  ? "height"
                  : "opacity",
              kind === "zoom" ? 1.2 : kind === "crop" ? 0.5 : 1,
            )}
          />
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <Button
        type="submit"
        size="sm"
        disabled={
          disabled || ((isImage || (isAudio && !isOriginalAudio)) && !assetId)
        }
      >
        {item || isOriginalAudio || isTrim
          ? "Update timeline"
          : "Add to timeline"}
      </Button>
    </form>
  );
}

export function StudioEditTools({
  tool,
  actions,
  children,
  onMedia,
  onTool,
  plan,
  selected,
  duration,
  sourceDuration,
  playhead,
  assets,
  disabled,
  onEdit,
  onSuggest,
}: {
  tool: StudioTool | null;
  actions: ReactNode;
  children: ReactNode;
  onMedia: () => void;
  onTool: (tool: StudioTool | null) => void;
  plan?: EditComposition;
  selected?: TimelineItem;
  duration: number;
  sourceDuration: number;
  playhead: number;
  assets: StudioAsset[];
  disabled: boolean;
  onEdit: (value: EditComposition) => void;
  onSuggest: (prompt: string) => void;
}) {
  const category = tools.find((entry) => entry.id === tool);
  const editButton = useRef<HTMLButtonElement>(null);
  return (
    <AppTabs
      className={styles.timelineTabs}
      value={tool ?? "timeline"}
      onValueChange={(value) =>
        onTool(tools.find((entry) => entry.id === value)?.id ?? null)
      }
    >
      <div className={styles.timelineTools}>
        <AppTabsList
          size="sm"
          className={styles.toolTabs}
          aria-label="Editing tools"
        >
          <AppTabsTrigger
            ref={editButton}
            value="timeline"
            className={styles.railButton}
          >
            <ListVideo aria-hidden="true" /> Timeline
          </AppTabsTrigger>
          {tools.map(({ id, name, Icon }) => (
            <AppTabsTrigger
              key={id}
              value={id}
              disabled={!plan}
              className={styles.railButton}
            >
              <Icon aria-hidden="true" /> {name}
            </AppTabsTrigger>
          ))}
        </AppTabsList>
        {actions}
      </div>
      <div className={styles.timelineBody} data-inspector={!!(plan && tool)}>
        {plan && tool && category && (
          <AppTabsContent key={tool} value={tool} className={styles.editTools}>
            <div className={styles.inspectorHeading}>
              <h2 className="text-sm font-semibold">{category.name}</h2>
              <div className="flex items-center gap-1">
                {(tool === "elements" || tool === "audio") && (
                  <Button size="xs" variant="ghost" onClick={onMedia}>
                    <Library /> Media
                  </Button>
                )}
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Close ${category.name} panel`}
                  onClick={() => {
                    onTool(null);
                    editButton.current?.focus();
                  }}
                >
                  <X aria-hidden="true" />
                </Button>
              </div>
            </div>
            <div className={styles.inspectorBody}>
              {tool === "elements" && !selected && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  onClick={() =>
                    onSuggest("Add a 😎 emoji to the center of the video.")
                  }
                >
                  Add an emoji with AI
                </Button>
              )}
              <ToolForm
                key={`${tool}:${selected?.id ?? ""}:${selected?.cue ?? ""}`}
                tool={tool}
                plan={plan}
                item={selected}
                duration={duration}
                sourceDuration={sourceDuration}
                playhead={playhead}
                assets={assets}
                disabled={disabled}
                onEdit={onEdit}
              />
            </div>
          </AppTabsContent>
        )}
        <AppTabsContent
          keepMounted
          value="timeline"
          className={styles.timelineTracks}
          {...(tool && {
            hidden: false,
            inert: false,
            role: "region",
            "aria-label": "Timeline tracks",
            "aria-labelledby": undefined,
            tabIndex: undefined,
          })}
        >
          {children}
        </AppTabsContent>
      </div>
    </AppTabs>
  );
}
