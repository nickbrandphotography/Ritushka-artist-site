import { NextResponse } from 'next/server';
import { refreshSite } from '@/lib/refresh-site';
import { listArtworks, saveArtwork } from '@/lib/register-store';

// One-time load of the spreadsheet register (a JSON file made by
// scripts/export-register-json.py on Nick's computer, never committed).
// Refuses to overwrite existing records unless {replace: true}.
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const rows: Record<string, unknown>[] = Array.isArray(body?.artworks) ? body.artworks : [];
  if (!rows.length) return NextResponse.json({ ok: false, error: 'no artworks in file' }, { status: 400 });
  try {
    const existing = new Set((await listArtworks()).map(a => a['Inventory ID']));
    let saved = 0, skipped = 0;
    for (const row of rows) {
      const id = String(row['Inventory ID'] || '').trim().toUpperCase();
      if (!id) { skipped++; continue; }
      if (existing.has(id) && !body.replace) { skipped++; continue; }
      await saveArtwork(row, { stampDate: false });
      saved++;
    }
    if (saved) refreshSite();
    return NextResponse.json({ ok: true, saved, skipped });
  } catch (err) {
    console.error('[api/admin/artworks/import]', err);
    return NextResponse.json({ ok: false, error: 'store-error' }, { status: 500 });
  }
}
