// "On the website?" label for the Artwork Register admin.
//
// src/data/register-published.json is written by scripts/publish-from-register.py
// each time Rita presses "Publish to website": per inventory ID, a fingerprint
// of the register columns that change a work's page text, and the photo URL
// that was published. Comparing a register row with it tells whether that row
// has changes the website doesn't have yet. The fingerprint must match the
// script's text_sig(): sha1 of Python's json.dumps([...]) (", " separators,
// non-ASCII escaped as \uXXXX), first 16 hex characters.

export const TEXT_FIELDS = ['Description', 'Inspiration / Location', 'Height (mm)', 'Width (mm)',
  'Depth (cm)', 'Framed?', 'Frame Description'];

export type PublishedState = Record<string, { text: string; image: string | null }>;
export type PublishLabel = 'live' | 'changed' | 'new' | 'incomplete' | 'hidden' | 'publishing' | 'deploying';

type Rec = Record<string, string>;

const val = (r: Rec, k: string) => (r[k] ?? '').trim() || null;

/** Python json.dumps of a string with ensure_ascii=True. */
function pyString(s: string): string {
  let out = '"';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const code = s.charCodeAt(i);
    if (c === '"') out += '\\"';
    else if (c === '\\') out += '\\\\';
    else if (c === '\n') out += '\\n';
    else if (c === '\r') out += '\\r';
    else if (c === '\t') out += '\\t';
    else if (c === '\b') out += '\\b';
    else if (c === '\f') out += '\\f';
    else if (code < 0x20 || code > 0x7f) out += '\\u' + code.toString(16).padStart(4, '0');
    else out += c;
  }
  return out + '"';
}

async function sha1(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function textSig(r: Rec): Promise<string> {
  const json = '[' + TEXT_FIELDS.map(k => { const v = val(r, k); return v === null ? 'null' : pyString(v); }).join(', ') + ']';
  return (await sha1(json)).slice(0, 16);
}

export const firstImage = (r: Rec) =>
  (r['Image URLs'] || '').split('\n').map(s => s.trim()).filter(Boolean)[0] || null;

export async function publishLabel(r: Rec, state: PublishedState): Promise<PublishLabel> {
  const id = val(r, 'Inventory ID') || '';
  const s = state[id];
  if (!s) {
    if ((val(r, 'Listed Online?') || '').toLowerCase() === 'no') return 'hidden';
    return firstImage(r) && val(r, 'Height (mm)') && val(r, 'Width (mm)') && val(r, 'Title') ? 'new' : 'incomplete';
  }
  const img = firstImage(r);
  // Removing every photo doesn't take the website's photo down, so it isn't a pending change.
  if (img && img !== s.image) return 'changed';
  return (await textSig(r)) === s.text ? 'live' : 'changed';
}

/** The label to show, given the publish button's latest status: a pending change shows
 *  "Publishing…" while the publish runs, and "Going live…" once it is published but the
 *  website is still rebuilding (`head` has it, `live` — this deployment — doesn't yet). */
export async function displayLabel(r: Rec, live: PublishedState, head: PublishedState | null, running: boolean): Promise<PublishLabel> {
  const base = await publishLabel(r, live);
  if (base !== 'changed' && base !== 'new') return base;
  if (head && (await publishLabel(r, head)) === 'live') return 'deploying';
  return running ? 'publishing' : base;
}

export const LABELS: Record<PublishLabel, { text: string; tone: string; hint: string }> = {
  live: { text: 'On website', tone: 'bg-emerald-50 text-emerald-900 border-emerald-200', hint: 'The website matches the register.' },
  changed: { text: 'Not published', tone: 'bg-amber-50 text-amber-900 border-amber-300', hint: 'Has photo or text changes the website doesn’t show yet — press Publish to website.' },
  new: { text: 'New — not published', tone: 'bg-amber-50 text-amber-900 border-amber-300', hint: 'Will be added to the website when you press Publish to website.' },
  incomplete: { text: 'Needs photo & size', tone: 'bg-sand/60 text-ink/80 border-sand', hint: 'Add a photo, height and width before it can go on the website.' },
  publishing: { text: 'Publishing…', tone: 'bg-sky-50 text-sky-900 border-sky-200', hint: 'Being published now.' },
  deploying: { text: 'Going live…', tone: 'bg-sky-50 text-sky-900 border-sky-200', hint: 'Published. The website is rebuilding and will show it within a few minutes.' },
  hidden: { text: 'Kept off website', tone: 'bg-sand/60 text-ink/70 border-sand', hint: '“Listed Online?” is set to No.' },
};
