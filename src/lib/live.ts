// Live status and price from the Artwork Register (stage 1 of register → website).
//
// The site's artwork data is generated into src/data/artworks.ts. Status, list
// price and sale price are now read from the register in Redis as well, so a
// work marked Sold (or re-priced) in /admin shows on the website without a
// code change. Everything else (titles, photos, sizes, stories, mock-ups)
// still comes from the generated data.
//
// How it stays fast: the register read is a cached fetch tagged "register".
// Saving in /admin calls revalidateTag('register') + revalidatePath('/'), so
// pages regenerate with the new values on their next visit.
//
// How it stays safe: if the register can't be read, or has no row for a work,
// the generated values are used unchanged. Sold is decided the same way as
// scripts/sync-register.py (the "Sold" column or a recorded Sale Price), plus
// the admin's Status dropdown.
import { artworks } from '@/data/artworks';
import { artworkPairs } from '@/data/pairs';
import type { Artwork, Status } from '@/data/types';

const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
export const REGISTER_TAG = 'register';

const FIELDS = ['Inventory ID', 'Status', 'Sold', 'List Price', 'Sale Price', 'Currency',
  'Available Page Position', 'Shown Beside',
  // Digital / Web / SEO: when filled in /admin these replace the generated copy.
  'SEO Meta Title', 'SEO Meta Description', 'Image Alt Text'] as const;
type Row = Partial<Record<(typeof FIELDS)[number], string>>;

async function cachedPipeline(commands: (string | number)[][]): Promise<any[]> {
  const res = await fetch(`${URL_}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
    cache: 'force-cache',
    next: { revalidate: 3600, tags: [REGISTER_TAG] },
  });
  if (!res.ok) throw new Error(`Upstash ${res.status}`);
  return (await res.json()).map((r: any) => r.result);
}

/** Only the public fields (status, prices, page placement) — never buyer or cost data. */
async function readRegister(): Promise<Map<string, Row>> {
  const out = new Map<string, Row>();
  if (!URL_ || !TOKEN) return out;
  const [ids] = await cachedPipeline([['ZRANGE', 'art:index', 0, -1]]);
  if (!Array.isArray(ids) || !ids.length) return out;
  const rows = await cachedPipeline(ids.map((id: string) => ['HMGET', `art:${id}`, ...FIELDS]));
  rows.forEach((vals: (string | null)[], i: number) => {
    if (!Array.isArray(vals)) return;
    const row: Row = {};
    FIELDS.forEach((f, j) => { if (vals[j] != null && String(vals[j]).trim() !== '') row[f] = String(vals[j]).trim(); });
    out.set(String(row['Inventory ID'] || ids[i]).toUpperCase(), row);
  });
  return out;
}

const num = (v?: string): number | null => {
  if (!v) return null;
  const n = Number(v.replace(/[$,\s]/g, ''));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
};

const SOLD_STATUSES = new Set(['sold', 'gifted', 'donated', 'commission - delivered']);
const HELD_STATUSES = new Set(['reserved', 'on hold']);

/** Status, price and sale price for one work, from its register row. */
export function liveValues(row: Row): Pick<Artwork, 'status' | 'price' | 'soldPrice' | 'currency'> {
  const st = (row.Status || '').toLowerCase();
  const sale = num(row['Sale Price']);
  const sold = (row.Sold || '').toLowerCase() === 'sold' || sale !== null || SOLD_STATUSES.has(st);
  const list = num(row['List Price']);
  const notForSale = st === 'not for sale';
  const price = sold || notForSale ? null : list;
  const status: Status = sold ? 'sold' : HELD_STATUSES.has(st) ? 'reserved' : price ? 'available' : 'enquire';
  return { status, price, soldPrice: sold ? sale : null, currency: row.Currency || 'AUD' };
}

/* --- Copy that mentions price or status ------------------------------------
   The generated story, short description and meta description each carry the
   price or the sale. These rebuild just that part, with the same wording as
   scripts/sync-register.py, so the text never contradicts the live price. */

const money = (v: number, currency = 'AUD') =>
  `${currency === 'AUD' ? 'A$' : `${currency} `}${Math.round(v).toLocaleString('en-US')}`;

export function priceSentence(a: Artwork): string {
  if (a.status === 'sold') {
    const forTxt = a.soldPrice ? ` for ${money(a.soldPrice, a.currency)}` : '';
    return `This work sold${forTxt}. A related painting can be commissioned in a comparable size and palette.`;
  }
  if (a.price) return `${money(a.price, a.currency)}${a.framed ? ' framed' : ' unframed'}, with insured worldwide shipping quoted on request.`;
  return 'Price is available on application.';
}

export function shortTail(a: Artwork, hasSize: boolean): string {
  if (a.status !== 'sold' && a.price) return `, ${money(a.price, a.currency)}.`;
  if (a.status === 'sold' && a.soldPrice) return `, sold for ${money(a.soldPrice, a.currency)}.`;
  return hasSize ? '.' : '. Enquire for dimensions and price.';
}

export function metaStatus(a: Artwork): string {
  if (a.status === 'sold') return a.soldPrice ? `Sold for ${money(a.soldPrice, a.currency)}; commissions open.` : 'Sold; commissions open.';
  if (a.status === 'reserved') return a.price ? `${money(a.price, a.currency)}, currently reserved.` : 'Currently reserved.';
  if (a.price) return `${money(a.price, a.currency)}, available now.`;
  return 'Enquire for price.';
}

const swapEnd = (text: string, oldEnd: string, newEnd: string) =>
  oldEnd && text.endsWith(oldEnd) ? text.slice(0, text.length - oldEnd.length) + newEnd : text;

function rewriteCopy(a: Artwork, before: Artwork) {
  a.story = swapEnd(before.story, priceSentence(before), priceSentence(a));
  const hasSize = a.heightCm != null && a.widthCm != null;
  a.shortDescription = swapEnd(before.shortDescription, shortTail(before, hasSize), shortTail(a, hasSize));
  // The meta description is length-fitted, so swap the status phrase in place
  // and keep it within Google's 160 characters by dropping the optional tail.
  const oldPhrase = metaStatus(before), newPhrase = metaStatus(a);
  if (before.metaDescription.includes(oldPhrase)) {
    let m = before.metaDescription.replace(oldPhrase, newPhrase);
    if (m.length > 160) m = m.replace(/ Ships worldwide\.$/, '');
    a.metaDescription = m;
  }
}

/* --- Applying it -------------------------------------------------------- */

// The generated values, kept so a cleared register field falls back to them.
const original = new Map<string, Artwork>(artworks.map(a => [a.slug, { ...a }]));

function restore(a: Artwork) {
  const o = original.get(a.slug)!;
  a.position = null;
  a.status = o.status; a.price = o.price; a.soldPrice = o.soldPrice; a.currency = o.currency;
  a.story = o.story; a.shortDescription = o.shortDescription; a.metaDescription = o.metaDescription;
  a.seoTitle = o.seoTitle; a.alt = o.alt;
}

/** The register's own SEO wording wins over the generated text. The page title
 *  gets " | Ritushka" from the layout template, so a trailing brand is dropped. */
function applySeo(a: Artwork, row: Row) {
  const title = (row['SEO Meta Title'] || '').replace(/\s*[|\u2013\u2014-]\s*Ritushka\s*$/i, '').trim();
  if (title) a.seoTitle = title;
  // Price and availability are added here, from the live register values, so
  // the wording in /admin never goes out of date when a work sells or is re-priced.
  const meta = (row['SEO Meta Description'] || '').replace(/\s+/g, ' ').trim();
  if (meta) {
    const short = a.status === 'sold' ? 'Sold.' : a.price ? `${money(a.price, a.currency)}.` : '';
    const tail = /A\$|\bsold\b|price/i.test(meta) ? ''
      : [metaStatus(a), short].find(t => (meta + ' ' + t).length <= 160) ?? '';
    a.metaDescription = tail ? `${meta} ${tail}` : meta;
  }
  const alt = (row['Image Alt Text'] || '').replace(/\s+/g, ' ').trim();
  if (alt) a.alt = alt;
}

/**
 * Bring the shared artwork list up to date with the register. Call (and await)
 * at the top of any page, generateMetadata or route that shows artworks; the
 * helpers in lib/data.ts then return the live values.
 */
// Companion pairs shown side by side: src/data/pairs.ts plus any set in the
// register's "Shown Beside" column (which wins for the works it names).
let pairs: [string, string][] = artworkPairs;
export const currentPairs = () => pairs;

function registerPairs(reg: Map<string, Row>): [string, string][] {
  const slugOf = new Map(artworks.filter(a => a.inventoryId).map(a => [a.inventoryId!.toUpperCase(), a.slug]));
  const fromReg: [string, string][] = [];
  const used = new Set<string>();
  for (const [id, row] of reg) {
    const left = slugOf.get(id);
    const right = slugOf.get((row['Shown Beside'] || '').toUpperCase().replace(/\s+/g, ''));
    if (!left || !right || left === right || used.has(left) || used.has(right)) continue;
    fromReg.push([left, right]);
    used.add(left); used.add(right);
  }
  return [...artworkPairs.filter(([x, y]) => !used.has(x) && !used.has(y)), ...fromReg];
}

export async function applyLive(): Promise<void> {
  let reg: Map<string, Row>;
  try {
    reg = await readRegister();
  } catch (err) {
    console.error('[live] register unavailable, using generated data', err);
    return;
  }
  pairs = registerPairs(reg);
  for (const a of artworks) {
    restore(a);
    const row = a.inventoryId ? reg.get(a.inventoryId.toUpperCase()) : undefined;
    if (!row) continue;
    const pos = Number(String(row['Available Page Position'] || '').trim());
    a.position = Number.isFinite(pos) && pos > 0 ? pos : null;
    const v = liveValues(row);
    if (v.status !== a.status || v.price !== a.price || v.soldPrice !== a.soldPrice) {
      const before = { ...a };
      Object.assign(a, v);
      rewriteCopy(a, before);
    }
    applySeo(a, row);
  }
}
