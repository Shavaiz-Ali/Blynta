"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, History, Link2, Video } from "lucide-react";
import { AppButton, AppInput, AppTextarea } from "@blynta/ui";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import type { LongClipDurationRange } from "@blynta/types";
import { generationSourceUrl } from "@/features/dashboard/generation-input";
import { GenerationConfirmation } from "@/features/dashboard/components/GenerationConfirmation";
import { longClipKeys, longClips } from "./long-clips-api";
import { ToolLink, ToolPage, ToolPanel } from "./ToolPage";
import { useLongClipReview } from "./use-long-clip-review";

export function LongClipStart() {
  const router = useRouter();
  const cache = useQueryClient();
  const [source, setSource] = useState("");
  const [instruction, setInstruction] = useState("");
  const [durationRange, setDurationRange] =
    useState<LongClipDurationRange>("5-10");
  const [sourceError, setSourceError] = useState<string>();
  const review = useLongClipReview({
    estimate: longClips.estimate,
    submit: (input, quote, approval) =>
      longClips.start({
        ...input,
        ...approval,
        sourceSeconds: quote.sourceSeconds,
      }),
    onSuccess: (job) => {
      cache.setQueryData(longClipKeys.job(job.id), job);
      void cache.invalidateQueries({ queryKey: longClipKeys.history });
      router.push(`/long-clips/${job.id}`);
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    let sourceUrl: string;
    try {
      sourceUrl = generationSourceUrl(source);
    } catch (error) {
      setSourceError((error as Error).message);
      return;
    }
    review.request({
      sourceUrl,
      durationRange,
      instruction: instruction.trim() || undefined,
    });
  }

  return (
    <ToolPage
      tool="long"
      actions={
        <ToolLink href="/job-history?tool=long">
          <History className="size-4" aria-hidden="true" />
          Analysis history
        </ToolLink>
      }
    >
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <ToolPanel title="New analysis">
          <form onSubmit={submit} className="space-y-5">
            <AppInput
              label="Source video link"
              labelClassName="text-sm"
              placeholder="https://www.youtube.com/watch?v=…"
              helperText="Use a YouTube or Vimeo link Blynta can access."
              inputMode="url"
              autoComplete="url"
              name="sourceUrl"
              required
              size="lg"
              className="placeholder:text-muted-foreground"
              prefixIcon={<Link2 className="size-4" aria-hidden="true" />}
              value={source}
              disabled={review.estimating}
              onInvalid={() => setSourceError("Enter a source video link.")}
              onChange={(event) => {
                setSource(event.target.value);
                setSourceError(undefined);
                review.resetEstimate();
              }}
              error={sourceError}
            />
            <div className="space-y-2">
              <p id="long-duration-label" className="text-sm font-medium">
                Target clip length
              </p>
              <SegmentedControl
                aria-label="Target clip length"
                className="grid grid-cols-2 gap-1 rounded-lg border bg-muted p-1"
                value={durationRange}
                disabled={review.estimating}
                onValueChange={(value) => {
                  if (value) setDurationRange(value);
                }}
              >
                {(
                  [
                    { value: "5-10", label: "5–10 minutes" },
                    { value: "10-20", label: "10–20 minutes" },
                  ] as const
                ).map(({ value, label }) => (
                  <SegmentedControlItem
                    key={value}
                    value={value}
                    className="min-h-10 rounded-md border border-transparent px-2 font-mono text-xs text-muted-foreground hover:bg-card hover:text-foreground data-checked:border-primary data-checked:bg-selected data-checked:font-semibold data-checked:text-primary"
                  >
                    {label}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
            </div>
            <div className="space-y-2">
              <label htmlFor="long-topic" className="text-sm font-medium">
                Topic guidance{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </label>
              <AppTextarea
                id="long-topic"
                name="instruction"
                rows={3}
                maxLength={2000}
                className="placeholder:text-muted-foreground"
                value={instruction}
                disabled={review.estimating}
                placeholder="For example, focus on the product demo and audience questions."
                onChange={(event) => setInstruction(event.target.value)}
              />
            </div>
            {review.estimateError && (
              <p role="alert" className="text-sm text-destructive">
                {review.estimateError}
              </p>
            )}
            <AppButton
              type="submit"
              isLoading={review.estimating}
              disabled={review.estimating}
              className="min-h-10 w-full sm:w-auto"
              icon={<ArrowRight className="size-4" />}
              iconPosition="right"
            >
              Review analysis cost
            </AppButton>
          </form>
        </ToolPanel>
        <ToolPanel title="What analysis returns">
          <div className="flex gap-3">
            <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-selected text-primary">
              <Video className="size-4" aria-hidden="true" />
            </div>
            <p className="text-sm leading-6 text-muted-foreground">
              Review up to three ranked suggestions against one source player.
              Adjust the start and end times, then approve the export cost for
              each MP4.
            </p>
          </div>
        </ToolPanel>
      </div>
      <GenerationConfirmation
        mode="analysis"
        estimate={review.quote}
        available={review.quote?.availableCredits ?? 0}
        enabled={true}
        busy={review.submitting}
        checking={review.checking}
        error={review.submissionError}
        summary={
          review.quote && (
            <div>
              <p className="font-medium">{review.quote.title}</p>
              <p className="text-sm text-muted-foreground">
                Target length {review.quote.durationRange.replace("-", "–")}{" "}
                minutes
              </p>
            </div>
          )
        }
        onCancel={review.dismiss}
        onApprove={() => void review.approve()}
      />
    </ToolPage>
  );
}
