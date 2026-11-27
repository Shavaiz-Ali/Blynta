import { Check, CircleAlert, Clock3, Minus } from "lucide-react";
import type { LongClipStage } from "@blynta/types";

export const longClipStages: Record<LongClipStage, string> = {
  preparing_source: "Preparing source",
  transcribing: "Transcribing",
  selecting: "Finding segments",
  cutting: "Cutting video",
  captioning: "Adding captions",
  uploading: "Preparing download",
};

export function WorkStatus({
  status,
  stage,
}: {
  status: string;
  stage?: LongClipStage;
}) {
  if (status === "completed" || status === "no_suggestions") {
    return (
      <Status
        icon={Check}
        label={status === "completed" ? "Completed" : "No suggestions"}
        className="text-success"
      />
    );
  }
  if (status === "failed") {
    return (
      <Status icon={CircleAlert} label="Failed" className="text-destructive" />
    );
  }
  if (status === "cancelled") {
    return (
      <Status
        icon={Minus}
        label="Cancelled"
        className="text-muted-foreground"
      />
    );
  }
  return (
    <Status
      icon={Clock3}
      label={
        stage
          ? longClipStages[stage]
          : ({
              pending: "Queued",
              queued: "Queued",
              transcribing: "Transcribing",
              detecting_highlights: "Finding highlights",
              cutting_clips: "Creating clips",
              cancelling: "Cancelling",
            }[status] ?? "Processing")
      }
      className="text-primary"
    />
  );
}

function Status({
  icon: Icon,
  label,
  className,
}: {
  icon: typeof Check;
  label: string;
  className: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium ${className}`}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" /> {label}
    </span>
  );
}
