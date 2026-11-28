import { Check, CircleAlert, Clock3, Minus } from "lucide-react";
import { AppStatusBadge } from "@blynta/ui";
import type { LongClipStage } from "@blynta/types";

export const longClipStages: Record<LongClipStage, string> = {
  preparing_source: "Preparing source",
  transcribing: "Transcribing",
  selecting: "Finding segments",
  cutting: "Cutting video",
  captioning: "Adding captions",
  uploading: "Preparing download",
};

const terminal = {
  completed: { label: "Completed", tone: "success", icon: Check },
  no_suggestions: { label: "No suggestions", tone: "neutral", icon: Minus },
  failed: { label: "Failed", tone: "destructive", icon: CircleAlert },
  cancelled: { label: "Cancelled", tone: "neutral", icon: Minus },
  pending: { label: "Queued", tone: "warning", icon: Clock3 },
  queued: { label: "Queued", tone: "warning", icon: Clock3 },
} as const;

const processing: Record<string, string> = {
  transcribing: "Transcribing",
  detecting_highlights: "Finding highlights",
  cutting_clips: "Creating clips",
  cancelling: "Cancelling",
};

export function WorkStatus({
  status,
  stage,
  appearance = "badge",
}: {
  status: string;
  stage?: LongClipStage;
  appearance?: "badge" | "inline";
}) {
  const known = Object.hasOwn(terminal, status)
    ? terminal[status as keyof typeof terminal]
    : undefined;
  const Icon = known?.icon ?? Clock3;
  const label =
    known?.label ??
    (stage && longClipStages[stage]) ??
    processing[status] ??
    "Processing";
  return (
    <AppStatusBadge
      appearance={appearance}
      tone={known?.tone ?? "info"}
      icon={<Icon aria-hidden="true" />}
    >
      {label}
    </AppStatusBadge>
  );
}
