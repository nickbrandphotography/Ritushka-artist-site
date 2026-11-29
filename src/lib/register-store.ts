// The Artwork Register, stored in Redis so it can be kept up to date from /admin.
// Each artwork is a hash `art:<Inventory ID>` whose fields are the register's
// column headings (see register-fields.ts), plus `Image URLs` for photos
// uploaded through the portal. `art:index` orders works by inventory number.
//
// Private by design: buyer, pricing and insurance details live only here and
// are only readable through the password-protected admin routes.
import { redis, pipeline, storeEnabled } from '@/lib/store';
import { registerFields } from '@/lib/register-fields';

export type ArtworkRecord = Record<string, string>;
export const IMAGE_FIELD = 'Image URLs'; // newline-separated, portal uploads
export const registerStoreEnabled = storeEnabled;

const num = (v: string | undefined) => {
  if (v === undefined || v === null || String(v).trim() === '') return null;
  const n = Number(String(v).replace(/[$,\s]/g, ''));
  return Number.isFinite(n) ? n : null;
};
const round = (n: number, dp: number) => Math.round(n * 10 ** dp) / 10 ** dp;
const orderOf = (id: string) => Number(id.replace(/\D/g, '')) || 0;

/** Same calculations as the spreadsheet's formula columns (with unit fixes:
 *  heights/widths are in mm, depth in cm; price per sq cm uses cm²). */
export function withComputed(rec: ArtworkRecord): ArtworkRecord {
  const out = { ...rec };
  const set = (k: string, v: number | null) => { out[k] = v === null ? '' : String(v); };
  const h = num(rec['Height (mm)']), w = num(rec['Width (mm)']), d = num(rec['Depth (cm)']);
  set('Height (in)', h === null ? null : round(h / 25.4, 1));
  set('Width (in)', w === null ? null : round(w / 25.4, 1));
  set('Depth (in)', d === null ? null : round(d / 2.54, 1));
  const costs = ['Materials Cost', 'Framing Cost', 'Photography Cost', 'Other Costs'].map(k => num(rec[k]));
  const total = costs.some(c => c !== null) ? costs.reduce<number>((a, c) => a + (c ?? 0), 0) : null;
  set('Total Cost to Produce', total);
  const list = num(rec['List Price']);
  set('Price per sq cm', list !== null && h && w ? round(list / ((h / 10) * (w / 10)), 2) : null);
  const sale = num(rec['Sale Price']), pct = num(rec['Gallery / Platform Fee %']);
  // The register stores the fee % as a fraction (0.4) or a whole number (40); accept both.
  const fee = sale !== null && pct !== null ? round(sale * (pct > 1 ? pct / 100 : pct), 2) : null;
  set('Gallery / Platform Fee', fee);
  const net = sale !== null ? round(sale - (fee ?? 0) - (num(rec['Tax / GST']) ?? 0), 2) : null;
  set('Net to Artist', net);
  set('Gross Profit', net !== null ? round(net - (total ?? 0), 2) : null);
  set('Balance Due', sale !== null ? round(sale - (num(rec['Deposit Paid']) ?? 0), 2) : null);
  return out;
}

function clean(input: Record<string, unknown>): ArtworkRecord {
  const allowed = new Set([...registerFields.map(f => f.key), IMAGE_FIELD]);
  const rec: ArtworkRecord = {};
  for (const [k, v] of Object.entries(input || {})) {
    if (allowed.has(k) && v !== null && v !== undefined) rec[k] = String(v).slice(0, 20000);
  }
  return rec;
}

function toRecord(arr: string[] | null): ArtworkRecord | null {
  if (!arr || !arr.length) return null;
  const o: ArtworkRecord = {};
  for (let i = 0; i < arr.length; i += 2) o[arr[i]] = arr[i + 1];
  return o;
}

export async function listArtworks(): Promise<ArtworkRecord[]> {
  if (!storeEnabled) return [];
  const ids: string[] = (await redis(['ZRANGE', 'art:index', 0, -1])) || [];
  if (!ids.length) return [];
  const rows = await pipeline(ids.map(id => ['HGETALL', `art:${id}`]));
  return rows.map(toRecord).filter(Boolean) as ArtworkRecord[];
}

export async function nextInventoryId(): Promise<string> {
  const last: string[] = (await redis(['ZRANGE', 'art:index', -1, -1])) || [];
  const n = last.length ? orderOf(last[0]) + 1 : 1;
  return `RIT-${String(n).padStart(4, '0')}`;
}

/** Create or update one artwork. Blank fields are cleared. Returns the saved record. */
export async function saveArtwork(input: Record<string, unknown>, opts: { stampDate?: boolean } = {}): Promise<ArtworkRecord> {
  if (!storeEnabled) throw new Error('storage-not-configured');
  const rec = clean(input);
  let id = (rec['Inventory ID'] || '').trim().toUpperCase();
  if (!id) id = await nextInventoryId();
  rec['Inventory ID'] = id;
  if (opts.stampDate !== false) rec['Last Updated'] = new Date().toISOString().slice(0, 10);
  const full = withComputed(rec);
  const keep = Object.entries(full).filter(([, v]) => v !== '');
  const drop = Object.entries(full).filter(([, v]) => v === '').map(([k]) => k);
  const cmds: (string | number)[][] = [];
  if (drop.length) cmds.push(['HDEL', `art:${id}`, ...drop]);
  if (keep.length) cmds.push(['HSET', `art:${id}`, ...keep.flat()]);
  cmds.push(['ZADD', 'art:index', orderOf(id), id]);
  await pipeline(cmds);
  return full;
}

export async function deleteArtwork(id: string): Promise<void> {
  if (!storeEnabled || !id) return;
  await pipeline([['DEL', `art:${id}`], ['ZREM', 'art:index', id]]);
}

/** CSV with the register's columns in register order (opens in Excel / LibreOffice). */
export function toCsv(records: ArtworkRecord[]): string {
  const cols = [...registerFields.map(f => f.key), IMAGE_FIELD];
  const esc = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return '﻿' + [cols, ...records.map(r => cols.map(c => r[c] ?? ''))].map(row => row.map(esc).join(',')).join('\r\n');
}
