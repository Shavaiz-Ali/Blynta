import { z } from 'zod';

const youtubeHosts = [
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
];
const vimeoHosts = ['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'];

export const supportedSourceUrl = z
  .string()
  .url()
  .max(2048)
  .refine((value) => {
    if (!URL.canParse(value)) return false;
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      [...youtubeHosts, ...vimeoHosts].includes(url.hostname)
    );
  }, 'Use a supported YouTube or Vimeo HTTPS video link');

export function sourcePlatform(sourceUrl: string): 'youtube' | 'vimeo' {
  return youtubeHosts.includes(new URL(sourceUrl).hostname)
    ? 'youtube'
    : 'vimeo';
}
