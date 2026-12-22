#!/usr/bin/env python3
"""Plansza z alternatywnymi zdjęciami dla wskazanych slotów (z data/media.json -> _alts).

Użycie: python3 tools/preview_alts.py [--media plik.json] <katalog> id.slot [id.slot ...]
Każdy kafelek ma numer: 0 = obecne zdjęcie, 1..n = kolejne alternatywy.
Wybrany plik wpisz do data/overrides.json.
"""
import io, json, os, sys
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fetch_media as fm

args = sys.argv[1:]
mfile = os.path.join(fm.DATA, "media.json")
if "--media" in args:   # inny plik z listami _alts (np. kandydaci spoza media.json)
    i = args.index("--media")
    mfile = args[i + 1]
    del args[i:i + 2]
out, keys = args[0], args[1:]
media = json.load(open(mfile))
lists = {k: ([media[k]["title"]] if k in media else []) + media.get("_alts", {}).get(k, []) for k in keys}
titles = sorted({t for v in lists.values() for t in v})
info = {}
for i in range(0, len(titles), 25):
    d = fm.api({"action": "query", "titles": "|".join(titles[i:i + 25]), "prop": "imageinfo",
                "iiprop": "url", "iiurlwidth": 330})
    for p in d.get("query", {}).get("pages", []):
        ii = (p.get("imageinfo") or [{}])[0]
        if ii.get("thumburl"):
            info[p["title"]] = ii["thumburl"]
try:
    font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 16)
except Exception:
    font = ImageFont.load_default()
os.makedirs(out, exist_ok=True)
TW, TH = 250, 190
for k, ts in lists.items():
    sheet = Image.new("RGB", (5 * TW, 2 * (TH + 22)), "white")
    d = ImageDraw.Draw(sheet)
    for i, t in enumerate(ts[:10]):
        x, y = (i % 5) * TW, (i // 5) * (TH + 22)
        raw = fm.http(info[t]) if t in info else None
        if raw:
            try:
                im = Image.open(io.BytesIO(raw)).convert("RGB")
                im.thumbnail((TW - 6, TH - 6))
                sheet.paste(im, (x + 3, y + 3))
            except Exception:
                pass
        d.text((x + 4, y + TH + 2), f"{i}: {t[5:30]}", fill="black", font=font)
    p = os.path.join(out, f"alts_{k}.jpg")
    sheet.save(p, quality=80)
    print(p, flush=True)
