"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AppButton, AppCheckbox, AppInput } from "@blynta/ui";
import {
  Slider,
  SliderControl,
  SliderTrack,
  SliderIndicator,
  SliderThumb,
} from "@ui-sdk/react/slider";
import type { ExportSettings, ProjectClip } from "@blynta/api-client";
import type { LongClipDurationRange } from "@blynta/types";
import { toast } from "@blynta/ui/primitives/sonner";
import { ArrowRight } from "lucide-react";
import { GenerationConfirmation } from "@/features/dashboard/components/GenerationConfirmation";
import { formatTimestamp } from "@/features/dashboard/utils";
import { ToolPanel } from "@/features/production/ToolPage";
import { rangeError } from "@/features/production/long-clip-range";
import { projectsApi } from "@/config/axiosClient";
import { creditApproval } from "./approval";
import { clipTitle } from "./presentation";
import { updateProjectClip } from "./queries";
import { useProjectApproval } from "./use-project-approval";

export function ProjectRangeEditor({
  durationRange,
  suggestion,
  sourceSeconds,
  onSeek,
  onExport,
  canPreview,
}: {
  durationRange: LongClipDurationRange;
  suggestion: ProjectClip;
  sourceSeconds: number;
  onSeek: (seconds: number, endSeconds?: number) => void;
  onExport: (clip: ProjectClip) => void;
  canPreview: boolean;
}) {
  const cache = useQueryClient();
  const form = useRef<HTMLFormElement>(null);
  const errorId = useId();
  const [start, setStart] = useState(String(suggestion.startTime));
  const [end, setEnd] = useState(String(suggestion.endTime));
  const [captions, setCaptions] = useState(false);
  const [invalid, setInvalid] = useState<string>();
  const startTime = start === "" ? Number.NaN : Number(start);
  const endTime = end === "" ? Number.NaN : Number(end);
  const canPlayRange =
    startTime >= 0 && endTime > startTime && endTime <= sourceSeconds;
  const thumbStart = Number.isFinite(startTime)
    ? Math.max(0, Math.min(startTime, sourceSeconds))
    : suggestion.startTime;
  const thumbEnd = Number.isFinite(endTime)
    ? Math.max(thumbStart, Math.min(endTime, sourceSeconds))
    : suggestion.endTime;
  const review = useProjectApproval({
    estimate: (input: ExportSettings) =>
      projectsApi.estimateExport(suggestion.projectId, suggestion.id, input),
    approve: (input, quote, operationId) => ({
      ...input,
      approval: creditApproval(quote.billing, operationId),
    }),
    submit: (input) =>
      projectsApi.export(suggestion.projectId, suggestion.id, input),
    onSuccess: (clip) => {
      void updateProjectClip(cache, clip);
      onExport(clip);
      toast.success("Export added to project.");
    },
  });
  const quote = review.review?.quote;
  const busy = review.estimating || review.submitting;

  function clearError() {
    setInvalid(undefined);
    review.invalidate();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const error = rangeError(startTime, endTime, sourceSeconds, durationRange);
    setInvalid(error);
    if (!error)
      void review.request({
        startTime,
        endTime,
        captions,
      });
  }

  return (
    <ToolPanel title="Export range">
      <form
        ref={form}
        onSubmit={submit}
        method="post"
        aria-label="Export range"
        className="space-y-4"
      >
        <p className="text-sm font-medium">{clipTitle(suggestion)}</p>
        <Slider
          aria-label="Clip export range"
          value={[thumbStart, thumbEnd]}
          min={0}
          max={sourceSeconds}
          step={0.1}
          disabled={busy}
          largeStep={10}
          format={formatTimestamp}
          onValueChange={(value) => {
            setStart(String(value[0]));
            setEnd(String(value[1]));
            clearError();
          }}
          onValueCommit={(value, details) => {
            if (canPreview) onSeek(value[details.thumb ?? 0]);
          }}
          className="px-2"
        >
          <SliderControl className="flex h-9 touch-none items-center">
            <SliderTrack className="relative h-1.5 w-full rounded-full bg-input">
              <SliderIndicator className="h-full rounded-full bg-primary" />
              <SliderThumb
                index={0}
                aria-label="Clip start"
                className="top-1/2 size-4 -translate-y-1/2 rounded-full border-2 border-primary bg-card has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-ring"
              />
              <SliderThumb
                index={1}
                aria-label="Clip end"
                className="top-1/2 size-4 -translate-y-1/2 rounded-full border-2 border-primary bg-card has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-ring"
              />
            </SliderTrack>
          </SliderControl>
        </Slider>
        <div className="grid grid-cols-2 gap-3">
          <AppInput
            label="Start (seconds)"
            name="startTime"
            type="number"
            min={0}
            max={sourceSeconds}
            step="any"
            required
            aria-invalid={!!invalid}
            aria-describedby={invalid ? errorId : undefined}
            value={start}
            disabled={busy}
            className="font-mono"
            onChange={(event) => {
              setStart(event.target.value);
              clearError();
            }}
          />
          <AppInput
            label="End (seconds)"
            name="endTime"
            type="number"
            min={0}
            max={sourceSeconds}
            step="any"
            required
            aria-invalid={!!invalid}
            aria-describedby={invalid ? errorId : undefined}
            value={end}
            disabled={busy}
            className="font-mono"
            onChange={(event) => {
              setEnd(event.target.value);
              clearError();
            }}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Duration{" "}
          <span className="font-mono text-foreground">
            {endTime > startTime ? formatTimestamp(endTime - startTime) : "—"}
          </span>
        </p>
        <AppCheckbox
          checked={captions}
          disabled={busy}
          onCheckedChange={(checked) => {
            setCaptions(checked);
            clearError();
          }}
          name="captions"
          label="Burn captions into export"
        />
        {(invalid || review.estimateError) && (
          <p id={errorId} role="alert" className="text-sm text-destructive">
            {invalid || review.estimateError}
          </p>
        )}
        {canPreview && (
          <AppButton
            type="button"
            variant="outline"
            disabled={busy || !canPlayRange}
            onClick={() => onSeek(startTime, endTime)}
          >
            Preview range
          </AppButton>
        )}
        <AppButton
          type="submit"
          disabled={busy}
          isLoading={review.estimating}
          className="min-h-10 w-full"
          icon={<ArrowRight className="size-4" />}
          iconPosition="right"
        >
          Review export estimate
        </AppButton>
      </form>
      <GenerationConfirmation
        mode="export"
        estimate={quote?.billing}
        available={quote?.billing.available ?? 0}
        enabled={!!quote?.billing.enabled && !review.quoteExpired}
        resuming={review.review?.ambiguous}
        busy={review.submitting}
        checking={review.checking}
        error={review.submissionError}
        summary={
          quote && (
            <div>
              <p className="font-medium">{clipTitle(suggestion)}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                <span className="font-mono">
                  {formatTimestamp(quote.startTime)}–
                  {formatTimestamp(quote.endTime)}
                </span>
                {" · "}
                {quote.captions ? "With captions" : "Without captions"} ·
                Original aspect ratio
              </p>
            </div>
          )
        }
        onCancel={review.dismiss}
        returnFocus={() =>
          form.current?.querySelector<HTMLButtonElement>(
            'button[type="submit"]',
          ) ?? null
        }
        onApprove={() => void review.confirm()}
      />
    </ToolPanel>
  );
}
