'use client';

// next/image loader that points at the WebP copies made by
// scripts/build-image-variants.mjs, instead of Vercel's paid optimizer.
// Anything that isn't a local JPG/PNG/WebP (SVG, GIF, remote URLs) is
// served as-is.
import versions from '@/data/image-versions.json';

const WIDTHS = [128, 384, 640, 1080, 1920];
// Content stamp per image (written by the same script), so a replaced photo gets a new URL.
const V = versions as Record<string, string>;

export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }): string {
  const [file] = src.split(/[?#]/);
  if (!file.startsWith('/') || file.startsWith('//') || !/\.(jpe?g|png|webp)$/i.test(file)) {
    return src;
  }
  const w = WIDTHS.find((x) => x >= width) ?? WIDTHS[WIDTHS.length - 1];
  const v = V[file];
  return `/_img${file.replace(/\.(jpe?g|png|webp)$/i, '')}-${w}.webp${v ? `?v=${v}` : ''}`;
}
