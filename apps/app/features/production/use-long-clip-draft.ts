"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import type { LongClipDurationRange } from "@blynta/types";
import { longClipKeys, longClips } from "./long-clips-api";
import { useLongClipReview } from "./use-long-clip-review";

export function useLongClipDraft() {
  const router = useRouter();
  const cache = useQueryClient();
  const [instruction, setInstruction] = useState("");
  const [durationRange, setDurationRange] =
    useState<LongClipDurationRange>("5-10");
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

  return {
    durationRange,
    setDurationRange,
    instruction,
    setInstruction,
    review,
  };
}
