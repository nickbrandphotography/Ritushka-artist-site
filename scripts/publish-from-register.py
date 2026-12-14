"""Publishes Artwork Register changes to the site's data and images.

Run by .github/workflows/publish-register.yml when Rita presses "Publish to
website" in the admin (ritushka.com/admin/artworks). The admin sends a snapshot
of the register's public columns; this script then:

  * replaces a work's photo when a new one was uploaded (the first of its Image
    URLs). Rita crops photos to the canvas before uploading, so the photo is
    used as-is, only resized to 2400 px;
  * updates a work's description, inspiration, size and frame when those
    register columns change, rebuilding its story, short description, meta
    description and alt text the same way scripts/sync-register.py does;
  * adds works that are in the register but not yet on the site (they need a
    title, a photo and a size; "Listed Online?" = No keeps a work off the site),
    with three room mock-ups that leave every other work's mock-ups alone.

Only what changed since the last publish is touched: src/data/register-published.json
records, per work, the register values and photo last published. Prices and
status are not handled here; the site reads those live from the register.

Usage:
  python scripts/publish-from-register.py snapshot.json            publish
  python scripts/publish-from-register.py snapshot.json --baseline record the
      current register as already published, changing nothing else
"""
from __future__ import annotations

import hashlib
import importlib.util
import io
import json
import os
import re
import subprocess
import sys
import urllib.request

from PIL import Image, ImageOps

try:  # iPhone/Mac HEIC originals (uploaded when the browser couldn't shrink them)
    from pillow_heif import register_heif_opener
    register_heif_opener()
except ImportError:
    pass

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
sys.path.insert(0, os.path.join(ROOT, 'scripts'))

# Reuse the story/meta builders of the spreadsheet sync.
_spec = importlib.util.spec_from_file_location('sync_register', 'scripts/sync-register.py')
sr = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(sr)

ARTWORKS = 'src/data/artworks.ts'
MOCKUPS = 'src/data/mockups.ts'
PRINTS = 'src/data/prints.ts'
REDIRECTS = 'mockups/redirects.json'
STATE = 'src/data/register-published.json'
LLMS = 'public/llms.txt'
IMAGE_HOST = re.compile(r'^https://[a-z0-9]+\.public\.blob\.vercel-storage\.com/')
MAX_EDGE = 2400

# Register columns that change a work's page text when edited.
TEXT_FIELDS = ['Description', 'Inspiration / Location', 'Height (mm)', 'Width (mm)',
               'Depth (cm)', 'Framed?', 'Frame Description']

SOLD_STATUSES = {'sold', 'gifted', 'donated', 'commission - delivered'}


# ---------------------------------------------------------------- helpers

def val(rec, key):
    v = rec.get(key)
    s = '' if v is None else str(v).strip()
    return s or None


def num(v):
    try:
        return float(str(v).replace(',', '').replace('$', '').strip())
    except (TypeError, ValueError):
        return None


def first_image(rec):
    urls = [u.strip() for u in (val(rec, 'Image URLs') or '').splitlines() if u.strip()]
    return urls[0] if urls else None


def text_sig(rec):
    return hashlib.sha1(json.dumps([val(rec, k) for k in TEXT_FIELDS]).encode()).hexdigest()[:16]


def read_ts(path):
    src = open(path, encoding='utf-8').read()
    start = src.index('= [') + 2
    return src[:start], json.loads(src[start:src.rindex(']') + 1])


def write_ts(path, head, data):
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(head + json.dumps(data, indent=2, ensure_ascii=False) + ';\n')


def sale_state(rec):
    """Status and price, by the same rules as src/lib/live.ts."""
    status = (val(rec, 'Status') or '').lower()
    sale = num(val(rec, 'Sale Price'))
    sold = (val(rec, 'Sold') or '').lower() == 'sold' or (sale or 0) > 0 or status in SOLD_STATUSES
    if sold:
        return 'sold', None, sale if sale and sale > 0 else None
    if status in ('reserved', 'on hold'):
        return 'reserved', num(val(rec, 'List Price')), None
    if status == 'not for sale':
        return 'enquire', None, None
    price = num(val(rec, 'List Price'))
    return ('available' if price else 'enquire'), (int(round(price)) if price else None), None


def register_values(rec):
    """Size, frame and words, normalised the way sync-register.py reads the .ods."""
    h_mm, w_mm = num(val(rec, 'Height (mm)')), num(val(rec, 'Width (mm)'))
    frame = val(rec, 'Frame Description')
    framed_flag = (val(rec, 'Framed?') or '').lower()
    if framed_flag == 'no':
        frame = None
    if frame:
        # "floating Tasmanian oak timber frame" -> "Floating Tasmanian oak timber frame"
        frame = frame[0].upper() + frame[1:]
    out = {
        'description': val(rec, 'Description'),
        'inspiration': val(rec, 'Inspiration / Location'),
        'heightCm': sr.trim_cm(h_mm / 10) if h_mm else None,
        'widthCm': sr.trim_cm(w_mm / 10) if w_mm else None,
        'depthCm': num(val(rec, 'Depth (cm)')),
        'framed': framed_flag == 'yes' or (framed_flag != 'no' and frame is not None),
        'frameDescription': frame,
    }
    if h_mm and w_mm:
        out['orientation'] = ('square' if abs(h_mm - w_mm) < 1e-9
                              else 'landscape' if w_mm > h_mm else 'portrait')
    return out


def subject_of(a):
    m = re.search(r'by Ritushka — (.+?), worked in ', a.get('story', ''))
    return (m.group(1).rsplit('by Ritushka — ', 1)[-1] if m
            else f"an original work in {a['palette']}")


def rebuild_copy(a, subject):
    """Story and SEO text from the work's current fields (as sync-register.py)."""
    size = sr.size_phrase(a)
    coll = sr.kind_of(a['primaryCollection'])
    kind = f'{coll} ' if coll else ''  # no double space for works without a collection kind
    a['story'] = sr.build_story({**a, 'description': a.get('registerDescription')}, subject)
    price_txt = sr.money(a['price'], a['currency']) if a.get('price') else None
    sold_txt = sr.money(a['soldPrice'], a['currency']) if a.get('soldPrice') else None
    a['shortDescription'] = (
        f"{a['title']} — an original {kind}painting by Sydney artist Ritushka"
        + (f", {size}" if size else '')
        + (f", {price_txt}." if price_txt
           else f", sold for {sold_txt}." if sold_txt
           else '.' if size
           else '. Enquire for dimensions and price.'))
    a['metaDescription'] = sr.artwork_meta(a, coll, subject, price_txt, sold_txt)
    a['alt'] = (f"{a['title']} — original {kind}painting by Ritushka in "
                f"{a['palette']}" + (f", {size}" if size else ''))


def apply_size(a, v):
    for k in ('heightCm', 'widthCm', 'depthCm', 'orientation'):
        if v.get(k) is not None:
            a[k] = v[k]
    a['heightIn'] = sr.inches(a['heightCm']) if a.get('heightCm') else None
    a['widthIn'] = sr.inches(a['widthCm']) if a.get('widthCm') else None
    a['depthIn'] = sr.inches(a['depthCm']) if a.get('depthCm') else None


def save_photo(url, slug):
    if not IMAGE_HOST.match(url):
        raise ValueError(f'photo is not from the register store: {url}')
    with urllib.request.urlopen(url, timeout=60) as r:
        im = Image.open(io.BytesIO(r.read()))
    im = ImageOps.exif_transpose(im).convert('RGB')
    im.thumbnail((MAX_EDGE, MAX_EDGE), Image.LANCZOS)
    im.save(f'public/artworks/{slug}.jpg', quality=88, optimize=True, progressive=True)
    return im.size


# Register "Series / Collection" wording -> site collections.
def collections_for(rec):
    text = ' '.join(filter(None, [val(rec, 'Series / Collection'), val(rec, 'Subject / Theme'),
                                  val(rec, 'Style / Genre')])).lower()
    colours = (val(rec, 'Dominant Colours') or '').lower()
    keywords = (val(rec, 'Keywords / Tags') or '').lower()
    cols = []
    if 'seascape' in text or 'ocean' in text or 'coast' in text or 'sea' in text.split():
        cols += ['abstract-seascapes', 'ocean-inspired-paintings']
    if 'landscape' in text:
        cols += ['abstract-landscapes', 'contemporary-landscape-art']
    if 'native' in text or 'australia' in text:
        cols.append('modern-australian-art')
    if 'textur' in keywords or 'palette knife' in keywords:
        cols.append('textured-abstract-paintings')
    if 'blue' in colours or 'turquoise' in colours:
        cols.append('blue-abstract-paintings')
    cols = list(dict.fromkeys(cols)) or ['other-works']
    return cols


def new_artwork(rec, art, slug):
    v = register_values(rec)
    status, price, sold_price = sale_state(rec)
    palette = (val(rec, 'Dominant Colours') or 'a layered palette of her own').lower()
    subject = (val(rec, 'Subject / Theme') or 'an abstract study').strip()
    subject = subject[0].lower() + subject[1:]
    cols = collections_for(rec)
    n = max(int(a['id'].split('-')[1]) for a in art) + 1
    a = {
        'id': f'aw-{n:03d}', 'slug': slug, 'title': ' '.join(val(rec, 'Title').split()),
        'year': None, 'medium': 'Acrylic on canvas',
        'widthCm': v['widthCm'], 'heightCm': v['heightCm'], 'imageWidth': 0, 'imageHeight': 0,
        'palette': palette, 'collections': cols, 'primaryCollection': cols[0],
        'status': status, 'price': price, 'currency': val(rec, 'Currency') or 'AUD',
        'orientation': v.get('orientation') or 'landscape',
        'story': '', 'shortDescription': '', 'seoTitle': '', 'metaDescription': '',
        'image': f'/artworks/{slug}.jpg', 'alt': '', 'mockups': [],
        'inventoryId': val(rec, 'Inventory ID'),
        'depthCm': None, 'heightIn': None, 'widthIn': None, 'depthIn': None,
        'framed': v['framed'], 'frameDescription': v['frameDescription'],
        'edition': val(rec, 'Edition Type') or 'Original',
        'inspiration': v['inspiration'], 'registerDescription': v['description'],
        'soldPrice': int(round(sold_price)) if sold_price else None,
    }
    apply_size(a, v)
    a['seoTitle'] = f"{a['title']} | Original Painting"
    rebuild_copy(a, subject)
    return a


def llms_line(a):
    size = (f"{sr.trim_cm(a['heightCm'])} x {sr.trim_cm(a['widthCm'])} cm"
            if a.get('heightCm') and a.get('widthCm') else 'size on request')
    if a['status'] == 'sold':
        state = f"sold for {sr.money(a['soldPrice'])}" if a.get('soldPrice') else 'sold'
    elif a.get('price'):
        state = f"{sr.money(a['price'])}, available"
    else:
        state = 'price on application'
    return f"- {a['title']} — {size}, {state}: /artwork/{a['slug']}"


def update_llms(touched):
    if not touched or not os.path.exists(LLMS):
        return
    lines = open(LLMS, encoding='utf-8').read().split('\n')
    for a in touched:
        tail = f": /artwork/{a['slug']}"
        idx = next((i for i, l in enumerate(lines) if l.rstrip('\r').endswith(tail)), None)
        if idx is not None:
            lines[idx] = llms_line(a)
            continue
        # New work: after the last line of the "Original works" list.
        start = next((i for i, l in enumerate(lines) if l.startswith('## Original works')), None)
        if start is None:
            continue
        end = start + 1
        while end < len(lines) and not lines[end].startswith('## '):
            end += 1
        last = max(i for i in range(start, end) if lines[i].startswith('- ')) if any(
            lines[i].startswith('- ') for i in range(start, end)) else start + 1
        lines.insert(last + 1, llms_line(a))
    with open(LLMS, 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(lines))


def assign_mockups(new_slugs):
    """Room mock-ups for new works only; every other work keeps its rooms."""
    m_head, before = read_ts(MOCKUPS)
    redirects_before = open(REDIRECTS, 'rb').read() if os.path.exists(REDIRECTS) else None
    a_head, art = read_ts(ARTWORKS)
    kept = {a['slug']: a['mockups'] for a in art}
    subprocess.run([sys.executable, 'scripts/match-scenes.py'], check=True)
    _, after = read_ts(MOCKUPS)
    mine = [m for m in after if m['artworkSlug'] in new_slugs]
    n = max((int(m['id'].split('-')[1]) for m in before), default=0)
    for m in mine:
        n += 1
        m['id'] = f'mk-{n:03d}'
    write_ts(MOCKUPS, m_head, before + mine)
    if redirects_before is not None:
        with open(REDIRECTS, 'wb') as f:
            f.write(redirects_before)
    _, art = read_ts(ARTWORKS)
    for a in art:
        a['mockups'] = (kept[a['slug']] if a['slug'] not in new_slugs
                        else [m['slug'] for m in mine if m['artworkSlug'] == a['slug']])
    write_ts(ARTWORKS, a_head, art)


# ---------------------------------------------------------------- main

def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    baseline = '--baseline' in sys.argv
    records = json.load(open(args[0], encoding='utf-8'))
    records = [r for r in records if val(r, 'Inventory ID') and val(r, 'Title')]
    state = json.load(open(STATE, encoding='utf-8')) if os.path.exists(STATE) else {}

    a_head, art = read_ts(ARTWORKS)
    by_id = {a['inventoryId']: a for a in art if a.get('inventoryId')}

    if baseline:
        for r in records:
            rid = val(r, 'Inventory ID')
            if rid in by_id:
                state[rid] = {'text': text_sig(r), 'image': first_image(r)}
        with open(STATE, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(dict(sorted(state.items())), f, indent=1)
            f.write('\n')
        print(f'baseline recorded for {len(state)} works')
        return

    changes, touched, new_slugs = [], [], []
    for r in records:
        rid = val(r, 'Inventory ID')
        title = ' '.join(val(r, 'Title').split())
        img = first_image(r)
        prev = state.get(rid, {})
        a = by_id.get(rid)

        if a is None:
            if (val(r, 'Listed Online?') or '').lower() == 'no':
                continue
            v = register_values(r)
            if not img or not v['heightCm'] or not v['widthCm']:
                print(f'   skip new {rid} {title}: needs a photo, height and width')
                continue
            base = sr.slugify(val(r, 'URL Slug') or title)
            slug, k = base, 2
            taken = {x['slug'] for x in art}
            while slug in taken:
                slug, k = f'{base}-{k}', k + 1
            a = new_artwork(r, art, slug)
            a['imageWidth'], a['imageHeight'] = save_photo(img, slug)
            art.append(a)
            by_id[rid] = a
            new_slugs.append(slug)
            touched.append(a)
            changes.append(f'added {title}')
            state[rid] = {'text': text_sig(r), 'image': img}
            continue

        did = []
        if img and img != prev.get('image'):
            a['imageWidth'], a['imageHeight'] = save_photo(img, a['slug'])
            did.append('photo')
        if text_sig(r) != prev.get('text'):
            v = register_values(r)
            subject = subject_of(a)
            a['registerDescription'] = v['description']
            a['inspiration'] = v['inspiration']
            apply_size(a, v)
            a['framed'], a['frameDescription'] = v['framed'], v['frameDescription']
            status, price, sold_price = sale_state(r)
            a['status'], a['price'] = status, price
            a['soldPrice'] = int(round(sold_price)) if sold_price else None
            rebuild_copy(a, subject)
            touched.append(a)
            did.append('text')
        if did:
            changes.append(f"{a['title']}: {' and '.join(did)}")
        state[rid] = {'text': text_sig(r), 'image': img}

    write_ts(ARTWORKS, a_head, art)
    if new_slugs:
        prints = open(PRINTS, encoding='utf-8').read()
        add = ''.join(f"  {{ artworkSlug: '{s}' }},\n" for s in new_slugs
                      if f"'{s}'" not in prints)
        i = prints.rindex('];')
        with open(PRINTS, 'w', encoding='utf-8', newline='\n') as f:
            f.write(prints[:i] + add + prints[i:])
        assign_mockups(set(new_slugs))
    update_llms(touched)
    with open(STATE, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(dict(sorted(state.items())), f, indent=1)
        f.write('\n')

    if changes:
        # Renders only mock-ups whose artwork, size or scene changed.
        subprocess.run([sys.executable, 'scripts/composite-mockups.py'], check=True)
    summary = '; '.join(changes) or 'no changes'
    print('PUBLISHED:', summary)
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as f:
            f.write(f'summary={summary[:900]}\n')


if __name__ == '__main__':
    main()
