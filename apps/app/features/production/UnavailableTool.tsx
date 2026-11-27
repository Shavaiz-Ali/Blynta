import { CircleAlert, Film, AudioLines, ArrowRight } from "lucide-react";
import { ToolLink, ToolPage, ToolPanel } from "./ToolPage";

export function UnavailableTool({ tool }: { tool: "captions" | "transcript" }) {
  const captions = tool === "captions";
  const Icon = captions ? Film : AudioLines;
  return (
    <ToolPage tool={tool}>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ToolPanel title="Source media">
          <div className="flex min-h-52 flex-col items-center justify-center gap-3 rounded-lg border border-dashed bg-background p-5 text-center">
            <Icon className="size-8 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm font-medium">
              {captions
                ? "Video input unavailable"
                : "Audio and video inputs unavailable"}
            </p>
            <p className="max-w-sm text-sm leading-6 text-muted-foreground">
              {captions
                ? "Full-video captioning is currently unavailable. You can add captions when exporting a segment in Long Clips."
                : "Standalone transcription is currently unavailable. Open a processed video in My Clips to view any transcript it already has."}
            </p>
          </div>
        </ToolPanel>
        <ToolPanel title={captions ? "Caption export" : "Transcript"}>
          <p className="flex items-center gap-2 text-sm font-medium text-warning">
            <CircleAlert className="size-4 shrink-0" aria-hidden="true" />{" "}
            Currently unavailable
          </p>
          <ToolLink href={captions ? "/long-clips" : "/my-clips"}>
            {captions ? "Open Long Clips" : "Open My Clips"}
            <ArrowRight className="size-4" aria-hidden="true" />
          </ToolLink>
        </ToolPanel>
      </div>
    </ToolPage>
  );
}
