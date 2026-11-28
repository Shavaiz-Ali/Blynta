"use client";

import { useId } from "react";
import { AppDisclosure, AppRadioGroup, AppTextarea } from "@blynta/ui";
import { LONG_CLIP_DURATION_RANGES } from "@blynta/types";
import type { useLongClipDraft } from "./use-long-clip-draft";

const ranges = LONG_CLIP_DURATION_RANGES.map((value) => ({
  value,
  label: value.replace("-", "–") + " min",
}));

export function LongClipSettings({
  draft,
  disabled,
}: {
  draft: ReturnType<typeof useLongClipDraft>;
  disabled: boolean;
}) {
  const lengthId = useId();
  return (
    <div className="grid items-start gap-3 sm:grid-cols-[max-content_minmax(0,1fr)] sm:gap-6">
      <div className="space-y-1.5">
        <p id={lengthId} className="text-xs font-medium">
          Target clip length
        </p>
        <AppRadioGroup
          aria-labelledby={lengthId}
          name="clipDuration"
          appearance="segmented"
          value={draft.durationRange}
          disabled={disabled}
          options={ranges}
          onValueChange={(value) => {
            const range = LONG_CLIP_DURATION_RANGES.find(
              (item) => item === value,
            );
            if (range) draft.setDurationRange(range);
          }}
        />
      </div>
      <AppDisclosure
        title="Topic guidance (optional)"
        defaultOpen={false}
        className="mt-0 min-w-0 sm:mt-5"
        triggerClassName="w-fit text-muted-foreground"
      >
        <AppTextarea
          aria-label="Topic guidance"
          value={draft.instruction}
          onChange={(event) => draft.setInstruction(event.target.value)}
          disabled={disabled}
          maxLength={2000}
          rows={2}
          placeholder="Which topics should we look for?"
        />
      </AppDisclosure>
    </div>
  );
}
