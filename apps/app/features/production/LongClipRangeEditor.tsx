"use client";

import { useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AppButton, AppCheckbox, AppInput } from "@blynta/ui";
import {
  Slider,
  SliderControl,
  SliderTrack,
  SliderIndicator,
  SliderThumb,
} from "@ui-sdk/react/slider";
import type { LongClipJob, LongClipSuggestion } from "@blynta/types";
import { ArrowRight } from "lucide-react";
import { GenerationConfirmation } from "@/features/dashboard/components/GenerationConfirmation";
import { formatTimestamp } from "@/features/dashboard/utils";
import { ToolPanel } from "./ToolPage";
import { rangeError } from "./long-clip-range";
import { longClipKeys, longClips } from "./long-clips-api";
import { useLongClipReview } from "./use-long-clip-review";

export function LongClipRangeEditor({
  job,
  suggestion,
  sourceSeconds,
  onSeek,
}: {
  job: LongClipJob;
  suggestion: LongClipSuggestion;
  sourceSeconds: number;
  onSeek: (seconds: number) => void;
}) {
  const cache = useQueryClient();
  const form = useRef<HTMLFormElement>(null);
  const [start, setStart] = useState(String(suggestion.startTime));
  const [end, setEnd] = useState(String(suggestion.endTime));
  const [captions, setCaptions] = useState(false);
  const [invalid, setInvalid] = useState<string>();
  const startTime = start === "" ? Number.NaN : Number(start);
  const endTime = end === "" ? Number.NaN : Number(end);
  const thumbStart = Number.isFinite(startTime)
    ? Math.max(0, Math.min(startTime, sourceSeconds))
    : suggestion.startTime;
  const thumbEnd = Number.isFinite(endTime)
    ? Math.max(thumbStart, Math.min(endTime, sourceSeconds))
    : suggestion.endTime;
  const review = useLongClipReview({
    estimate: (input: Parameters<typeof longClips.estimateExport>[1]) =>
      longClips.estimateExport(job.id, input),
    submit: (input, _, approval) =>
      longClips.startExport(job.id, { ...input, ...approval }),
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: longClipKeys.exports(job.id) });
    },
  });

  function clearError() {
    setInvalid(undefined);
    review.resetEstimate();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const error = rangeError(
      startTime,
      endTime,
      sourceSeconds,
      job.durationRange,
    );
    setInvalid(error);
    if (!error)
      review.request({
        suggestionId: suggestion.id,
        startTime,
        endTime,
        captions,
      });
  }

  return (
    <ToolPanel title="Export range">
      <form ref={form} onSubmit={submit} className="space-y-4">
        <p className="text-sm font-medium">{suggestion.title}</p>
        <Slider
          aria-label="Clip export range"
          value={[thumbStart, thumbEnd]}
          min={0}
          max={sourceSeconds}
          step={0.1}
          disabled={review.estimating}
          largeStep={10}
          format={formatTimestamp}
          onValueChange={(value) => {
            setStart(String(value[0]));
            setEnd(String(value[1]));
            clearError();
          }}
          onValueCommit={(value, details) => onSeek(value[details.thumb ?? 0])}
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
            type="number"
            min={0}
            max={sourceSeconds}
            step="any"
            required
            value={start}
            disabled={review.estimating}
            className="font-mono"
            onChange={(event) => {
              setStart(event.target.value);
              clearError();
            }}
          />
          <AppInput
            label="End (seconds)"
            type="number"
            min={0}
            max={sourceSeconds}
            step="any"
            required
            value={end}
            disabled={review.estimating}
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
          disabled={review.estimating}
          onCheckedChange={(checked) => {
            setCaptions(checked);
            clearError();
          }}
          label="Burn captions into export"
        />
        {(invalid || review.estimateError) && (
          <p role="alert" className="text-sm text-destructive">
            {invalid || review.estimateError}
          </p>
        )}
        <AppButton
          type="submit"
          disabled={review.estimating}
          isLoading={review.estimating}
          className="min-h-10 w-full"
          icon={<ArrowRight className="size-4" />}
          iconPosition="right"
        >
          Review export cost
        </AppButton>
      </form>
      <GenerationConfirmation
        mode="export"
        estimate={review.quote}
        available={review.quote?.availableCredits ?? 0}
        enabled={true}
        busy={review.submitting}
        checking={review.checking}
        error={review.submissionError}
        summary={
          review.quote && (
            <div>
              <p className="font-medium">{suggestion.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                <span className="font-mono">
                  {formatTimestamp(review.quote.startTime)}–
                  {formatTimestamp(review.quote.endTime)}
                </span>
                {" · "}
                {review.quote.captions ? "With captions" : "Without captions"} ·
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
        onApprove={() => void review.approve()}
      />
    </ToolPanel>
  );
}
