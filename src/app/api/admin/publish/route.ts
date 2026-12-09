import { gzipSync } from 'node:zlib';
import { NextResponse } from 'next/server';
import { listArtworks } from '@/lib/register-store';
import live from '@/data/register-published.json';

// "Publish to website" in the Artwork Register admin. Behind the Basic Auth
// gate in middleware.ts.
//
// Sends the register's public columns to GitHub, where
// .github/workflows/publish-register.yml runs scripts/publish-from-register.py
// (new photos, text and new works with room mock-ups), commits the result and
// Vercel redeploys. Buyer, cost and other private columns are never sent.
//
// Needs GITHUB_PUBLISH_TOKEN in Vercel: a fine-grained GitHub token for this
// repository only, with "Contents: read and write" and "Actions: read".
export const dynamic = 'force-dynamic';

const REPO = process.env.GITHUB_PUBLISH_REPO || 'nickbrandphotography/Ritushka-artist-site';
const WORKFLOW = 'publish-register.yml';
const STATE_FILE = 'src/data/register-published.json';
const PUBLIC_FIELDS = [
  'Inventory ID', 'Title', 'Series / Collection', 'Status', 'Medium', 'Style / Genre',
  'Subject / Theme', 'Description', 'Sold', 'Inspiration / Location', 'Dominant Colours',
  'Keywords / Tags', 'Orientation', 'Height (mm)', 'Width (mm)', 'Depth (cm)', 'Framed?',
  'Frame Description', 'Edition Type', 'Currency', 'List Price', 'Sale Price', 'URL Slug',
  'Listed Online?', 'Image URLs',
];

const gh = (path: string, init?: RequestInit) => fetch(`https://api.github.com/repos/${REPO}${path}`, {
  ...init,
  headers: {
    Authorization: `Bearer ${process.env.GITHUB_PUBLISH_TOKEN}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    ...(init?.headers || {}),
  },
  cache: 'no-store',
});

/** For the admin: the latest publish run, what this deployment of the site shows
 *  (`live`, the publish record built into it) and what has been published but may
 *  still be deploying (`head`, the record on GitHub). The two differ for the few
 *  minutes between a publish finishing and Vercel serving the new build. */
export async function GET() {
  if (!process.env.GITHUB_PUBLISH_TOKEN) return NextResponse.json({ ok: false, error: 'not-configured' });
  const [res, file] = await Promise.all([
    gh(`/actions/workflows/${WORKFLOW}/runs?per_page=1`),
    gh(`/contents/${STATE_FILE}?ref=main`, { headers: { Accept: 'application/vnd.github.raw+json' } }),
  ]);
  if (!res.ok) return NextResponse.json({ ok: false, error: `github-${res.status}` });
  const run = (await res.json()).workflow_runs?.[0];
  const head = file.ok ? await file.json().catch(() => null) : null;
  return NextResponse.json({
    ok: true,
    run: run ? { status: run.status, conclusion: run.conclusion, startedAt: run.run_started_at || run.created_at, updatedAt: run.updated_at, url: run.html_url } : null,
    live,
    head,
  });
}

export async function POST(req: Request) {
  // { baseline: true } (used once, by Nick/Claude): record the register as already
  // published without changing the site.
  const baseline = Boolean((await req.json().catch(() => ({})))?.baseline);
  if (!process.env.GITHUB_PUBLISH_TOKEN) {
    return NextResponse.json({ ok: false, error: 'Publishing isn’t switched on yet (GITHUB_PUBLISH_TOKEN is missing in Vercel).' }, { status: 503 });
  }
  const records = await listArtworks();
  const snapshot = records.map(r => Object.fromEntries(PUBLIC_FIELDS.filter(k => r[k]).map(k => [k, r[k]])));
  const packed = gzipSync(Buffer.from(JSON.stringify(snapshot))).toString('base64');
  if (packed.length > 60000) {
    return NextResponse.json({ ok: false, error: 'The register is too large to publish in one go — ask Nick.' }, { status: 413 });
  }
  const res = await gh('/dispatches', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event_type: 'publish-register', client_payload: { snapshot: packed, baseline: baseline ? '1' : '' } }),
  });
  if (!res.ok) {
    console.error('[api/admin/publish]', res.status, await res.text());
    return NextResponse.json({ ok: false, error: `GitHub refused the publish request (${res.status}).` }, { status: 502 });
  }
  return NextResponse.json({ ok: true, works: snapshot.length });
}
