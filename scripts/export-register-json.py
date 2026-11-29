"""Make the one-time import file for the admin Artwork Register (/admin/artworks).

Reads "Artwork Records.ods" -> "Artwork Register" and writes a JSON file to the
Desktop (NOT into this public repo: it holds buyer and pricing details). Then in
/admin/artworks use "Import register file..." and pick that file.

    py -3.14 scripts/export-register-json.py
"""
import datetime as dt, json, math
from pathlib import Path
import pandas as pd

SRC = Path(__file__).resolve().parent.parent / 'Artwork Records.ods'
OUT = Path.home() / 'Desktop' / 'Ritushka Artwork Register - import.json'

raw = pd.read_excel(SRC, engine='odf', sheet_name='Artwork Register', header=None)
headers = list(raw.iloc[1])


def text(v):
    if v is None or (isinstance(v, float) and math.isnan(v)):
        return ''
    if isinstance(v, (pd.Timestamp, dt.datetime, dt.date)):
        return pd.Timestamp(v).strftime('%Y-%m-%d')
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    return str(v).strip()


records = []
for i in range(2, raw.shape[0]):
    rec = {h: text(raw.iloc[i, c]) for c, h in enumerate(headers) if isinstance(h, str)}
    if not rec.get('Inventory ID') or not rec.get('Title'):
        continue
    records.append({k: v for k, v in rec.items() if v != ''})

OUT.write_text(json.dumps({'source': SRC.name, 'exported': dt.date.today().isoformat(), 'artworks': records},
                          ensure_ascii=False, indent=1), encoding='utf-8')
print(f'{len(records)} artworks -> {OUT}')
