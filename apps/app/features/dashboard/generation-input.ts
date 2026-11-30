import type { ProjectDuration } from "@blynta/api-client";

const youtubeHosts = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
]);
const vimeoHosts = new Set(["vimeo.com", "www.vimeo.com", "player.vimeo.com"]);
export function generationSourceUrl(
  value: string,
  durationRange: ProjectDuration = "5-10",
) {
  const trimmed = value.trim();
  const platforms = durationRange === "short" ? "YouTube" : "YouTube or Vimeo";
  let url: URL;
  try {
    url = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : "https://" + trimmed,
    );
  } catch {
    throw Error(`Paste a valid ${platforms} video link.`);
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    !(
      youtubeHosts.has(url.hostname) ||
      (durationRange !== "short" && vimeoHosts.has(url.hostname))
    ) ||
    url.href.length > 2048
  )
    throw Error(`Use a ${platforms} HTTPS video link.`);
  return url.href;
}
