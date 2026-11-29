"use client";

import { CaptionSourcePreview } from "./CaptionSourcePreview";
import { ToolLink, ToolPage, ToolPanel } from "./ToolPage";

export function CaptionPage() {
  return (
    <ToolPage tool="captions">
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.8fr)_minmax(16rem,1fr)]">
        <ToolPanel title="Source preview">
          <CaptionSourcePreview />
        </ToolPanel>
        <ToolPanel title="Captioned MP4">
          <p className="text-sm leading-6 text-muted-foreground">
            Full-video caption processing and export are unavailable. You can
            export a captioned segment from Long Clips.
          </p>
          <ToolLink href="/long-clips">Open Long Clips</ToolLink>
        </ToolPanel>
      </div>
    </ToolPage>
  );
}
