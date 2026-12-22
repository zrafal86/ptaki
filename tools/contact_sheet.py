#!/usr/bin/env python3
"""Tworzy zbiorcze plansze (contact sheets) z pobranych zdjęć do ręcznej kontroli.

Użycie: python3 tools/contact_sheet.py <katalog_wyjściowy> [grupa] [slot]
Każdy kafelek podpisany jest kluczem "<id>.<slot>" – błędne zdjęcia poprawiasz
w data/overrides.json (wpisując inny plik z data/media.json -> _alts).
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out_dir = sys.argv[1]
grp = sys.argv[2] if len(sys.argv) > 2 else None
slot_f = sys.argv[3] if len(sys.argv) > 3 else None
media = json.load(open(os.path.join(ROOT, "data", "media.json")))
keys = sorted(k for k, v in media.items() if not k.startswith("_") and v["file"].endswith(".jpg")
              and (not grp or f"/{grp}/" in v["file"]) and (not slot_f or k.endswith("." + slot_f)))
TW, TH, COLS, PER = 300, 225, 6, 30
try:
    font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 18)
except Exception:
    font = ImageFont.load_default()
os.makedirs(out_dir, exist_ok=True)
for page in range(0, len(keys), PER):
    chunk = keys[page:page + PER]
    rows = (len(chunk) + COLS - 1) // COLS
    sheet = Image.new("RGB", (COLS * TW, rows * (TH + 26)), "white")
    d = ImageDraw.Draw(sheet)
    for i, k in enumerate(chunk):
        x, y = (i % COLS) * TW, (i // COLS) * (TH + 26)
        try:
            im = Image.open(os.path.join(ROOT, media[k]["file"])).convert("RGB")
            im.thumbnail((TW - 6, TH - 6))
            sheet.paste(im, (x + (TW - im.width) // 2, y + (TH - im.height) // 2))
        except Exception:
            pass
        d.text((x + 4, y + TH + 2), k, fill="black", font=font)
    p = os.path.join(out_dir, f"sheet_{grp or 'all'}_{slot_f or 'any'}_{page // PER + 1}.jpg")
    sheet.save(p, quality=80)
    print(p)
