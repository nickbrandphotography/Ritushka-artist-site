'use client';

// next/image loader that points at the WebP copies made by
// scripts/build-image-variants.mjs, instead of Vercel's paid optimizer.
// Anything that isn't a local JPG/PNG/WebP (SVG, GIF, remote URLs) is
// served as-is.
const WIDTHS = [128, 384, 640, 1080, 1920];

export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }): string {
  const [file] = src.split(/[?#]/);
  if (!file.startsWith('/') || file.startsWith('//') || !/\.(jpe?g|png|webp)$/i.test(file)) {
    return src;
  }
  const w = WIDTHS.find((x) => x >= width) ?? WIDTHS[WIDTHS.length - 1];
  return `/_img${file.replace(/\.(jpe?g|png|webp)$/i, '')}-${w}.webp`;
}
