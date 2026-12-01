"use client";

import { useEffect, useState } from "react";
import type { CaptionTrack } from "./contracts";

export function useStudioCaptions(tracks?: CaptionTrack[]) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const cues = tracks
      ?.filter((track) => track.visible && !track.burnIn)
      .flatMap((track) => track.cues);
    if (!cues?.length) return;
    const timestamp = (time: number) =>
      new Date(Math.round(time * 1000)).toISOString().slice(11, 23);
    const escape = (text: string) =>
      text
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replace(/\n{2,}/g, "\n");
    const vtt = cues
      .sort((a, b) => a.start - b.start)
      .map(
        (cue) =>
          `${timestamp(cue.start)} --> ${timestamp(cue.end)}\n${escape(cue.text)}`,
      )
      .join("\n\n");
    const blob = URL.createObjectURL(
      new Blob([`WEBVTT\n\n${vtt}\n`], { type: "text/vtt" }),
    );
    const frame = requestAnimationFrame(() => setUrl(blob));
    return () => {
      cancelAnimationFrame(frame);
      URL.revokeObjectURL(blob);
    };
  }, [tracks]);
  return tracks?.some(
    (track) => track.visible && !track.burnIn && track.cues.length,
  )
    ? url
    : undefined;
}
