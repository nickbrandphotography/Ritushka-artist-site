// Pre-builds the resized WebP copies that next/image asks for, so Vercel's
// paid Image Optimization (5,000 transformations a month on the free plan)
// is never used. Runs before `next dev` and `next build` (predev / prebuild).
//
// For every JPG/PNG/WebP in public/ it writes public/_img/<path>-<width>.webp
// at each width in WIDTHS. A width wider than the original is written at the
// original size, so the loader can always build the URL without a lookup.
// The output folder is git-ignored; unchanged images are skipped.
//
// WIDTHS must match images.deviceSizes + images.imageSizes in next.config,
// and the loader in image-loader (which maps a width onto one of these files).
import { readdir, stat, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import sharp from 'sharp';

export const WIDTHS = [128, 384, 640, 1080, 1920];
const QUALITY = 80;
const ROOT = path.resolve('public');
const OUT = path.join(ROOT, '_img');
const EXT = /\.(jpe?g|png|webp)$/i;

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (full !== OUT) yield* walk(full);
    } else if (EXT.test(entry.name)) {
      yield full;
    }
  }
}

async function mtime(file) {
  try {
    return (await stat(file)).mtimeMs;
  } catch {
    return 0;
  }
}

const started = Date.now();
let made = 0;
let skipped = 0;
const jobs = [];
for await (const src of walk(ROOT)) jobs.push(src);

async function work(src) {
  const rel = path.relative(ROOT, src).replace(EXT, '');
  const srcTime = await mtime(src);
  const targets = WIDTHS.map((w) => [w, path.join(OUT, `${rel}-${w}.webp`)]);
  const stale = [];
  for (const t of targets) if ((await mtime(t[1])) < srcTime) stale.push(t);
  if (!stale.length) return void skipped++;
  await mkdir(path.dirname(stale[0][1]), { recursive: true });
  const input = sharp(src, { failOn: 'none' }).rotate();
  for (const [w, out] of stale) {
    await input
      .clone()
      .resize({ width: w, withoutEnlargement: true })
      .webp({ quality: QUALITY })
      .toFile(out);
    made++;
  }
}

// A content stamp per image, added to its URL by the loader (?v=…). The WebP
// copies keep the same file name when a photo is replaced and browsers keep
// them for a week, so without the stamp a returning visitor would see the old
// photo in the gallery while the artwork page (another size) showed the new one.
const versions = {};
for (const src of jobs) {
  const key = '/' + path.relative(ROOT, src).split(path.sep).join('/');
  versions[key] = createHash('sha1').update(await readFile(src)).digest('hex').slice(0, 8);
}
const sorted = Object.fromEntries(Object.keys(versions).sort().map((k) => [k, versions[k]]));
await writeFile(path.resolve('src/data/image-versions.json'), JSON.stringify(sorted) + '\n');

// A few images at a time keeps memory steady on the build machine.
const queue = [...jobs];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (queue.length) await work(queue.shift());
  }),
);
console.log(
  `image variants: ${jobs.length} images, ${made} files written, ${skipped} up to date (${((Date.now() - started) / 1000).toFixed(1)}s)`,
);
