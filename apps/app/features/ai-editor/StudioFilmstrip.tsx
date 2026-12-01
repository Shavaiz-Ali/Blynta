"use client";

import { useEffect, useRef } from "react";

export function StudioFilmstrip({
  url,
  start,
  end,
}: {
  url?: string;
  start: number;
  end: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!url || !canvas || !context || end <= start) return;
    const video = document.createElement("video");
    video.muted = true;
    video.preload = "auto";
    const count = 8;
    const width = canvas.width / count;
    const height = canvas.height;
    context.clearRect(0, 0, canvas.width, height);
    let index = 0;
    const seek = () => {
      const time = Math.min(
        video.duration,
        start + (end - start) * ((index + 0.5) / count),
      );
      if (Math.abs(video.currentTime - time) < 0.005 && video.readyState >= 2)
        draw();
      else video.currentTime = time;
    };
    function draw() {
      if (
        !video.videoWidth ||
        !video.videoHeight ||
        video.seeking ||
        index >= count ||
        !context
      )
        return;
      const scale = Math.max(
        width / video.videoWidth,
        height / video.videoHeight,
      );
      const sourceWidth = width / scale;
      const sourceHeight = height / scale;
      context.drawImage(
        video,
        (video.videoWidth - sourceWidth) / 2,
        (video.videoHeight - sourceHeight) / 2,
        sourceWidth,
        sourceHeight,
        index * width,
        0,
        width,
        height,
      );
      index += 1;
      if (index < count) seek();
    }
    video.onloadeddata = seek;
    video.onseeked = draw;
    video.src = url;
    return () => {
      video.onloadeddata = null;
      video.onseeked = null;
      video.removeAttribute("src");
      video.load();
    };
  }, [url, start, end]);
  return <canvas aria-hidden="true" ref={ref} width={640} height={52} />;
}
