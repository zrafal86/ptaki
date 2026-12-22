#!/usr/bin/env python3
"""Grafiki do sklepów w store/graphics/ i zrzuty ekranu w store/screenshots/.

  feature-graphic-1024x500.png   grafika promocyjna Google Play
  play-icon-512.png              ikona Google Play (512 × 512, bez przezroczystości)

Napisy są w kroju Nunito (SIL Open Font License), którego nie ma w repo:
https://github.com/google/fonts/tree/main/ofl/nunito (plik Nunito[wght].ttf).

  .venv/bin/python tools/make_store_graphics.py --font ~/Downloads/Nunito.ttf
  .venv/bin/python tools/make_store_graphics.py --font … --shots /tmp/zrzuty

--shots: katalog z podkatalogami iphone, ipad, android-phone, android-tablet z plikami PNG
(z tools/screenshots/*.sh). Każdy plik trafia do store/screenshots/<urządzenie>/ jako JPEG
(sklepy nie przyjmują PNG z przezroczystością, a JPEG jest kilka razy mniejszy).
"""
import argparse, glob, os, sys
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_icons import render, MOSS, MOSS_LIGHT, SUN, LEAF  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "store", "graphics")
SHOTS = os.path.join(ROOT, "store", "screenshots")
# rozmiar, jakiego oczekuje sklep (szer., wys.); None = taki, jak z urządzenia
DEVICES = {
    "iphone": ("App Store, iPhone 6,9\"", (1320, 2868)),
    "ipad": ("App Store, iPad 13\"", (2064, 2752)),
    "android-phone": ("Google Play, telefon", None),
    "android-tablet": ("Google Play, tablet 10\"", None),
}


def font(path, size, weight):
    f = ImageFont.truetype(path, size)
    f.set_variation_by_name(weight)
    return f


def feature_graphic(font_path):
    W, H, S = 1024, 500, 2  # rysujemy w podwójnej rozdzielczości
    im = Image.new("RGB", (W * S, H * S), MOSS)
    d = ImageDraw.Draw(im)
    d.ellipse([-260 * S, -200 * S, 520 * S, 640 * S], fill=MOSS_LIGHT)  # jaśniejsze koło za sową
    for x, y, w, h, a in ((860, 60, 70, 34, 25), (930, 410, 60, 28, -30), (560, 440, 50, 24, 10)):  # listki
        leaf = Image.new("RGBA", (w * S, h * S), (0, 0, 0, 0))
        ImageDraw.Draw(leaf).ellipse([0, 0, w * S - 1, h * S - 1], fill=LEAF)
        leaf = leaf.rotate(a, expand=True)
        im.paste(leaf, (x * S, y * S), leaf)
    owl = render(400 * S, 0.95, False, bg=False)  # sama sowa na gałęzi, bez tła ikony
    im.paste(owl, (20 * S, (H - 400) // 2 * S), owl)

    x = 440 * S
    d.text((x, 118 * S), "Mały Przyrodnik", font=font(font_path, 66 * S, "Black"), fill="white")
    d.text((x, 196 * S), "Pomorza Zachodniego", font=font(font_path, 40 * S, "ExtraBold"), fill=SUN)
    d.text((x, 272 * S), "Ptaki · Zwierzęta · Drzewa", font=font(font_path, 32 * S, "Bold"), fill="#e3f1dc")
    chip_f = font(font_path, 24 * S, "ExtraBold")
    label = "Działa bez internetu"
    tw = d.textlength(label, font=chip_f)
    d.rounded_rectangle([x, 336 * S, x + tw + 44 * S, 382 * S], radius=23 * S, fill="#fff6dc")
    d.text((x + 22 * S, 342 * S), label, font=chip_f, fill="#23301f")
    return im.resize((W, H), Image.LANCZOS)


def convert_shots(src):
    for dev, (label, size) in DEVICES.items():
        files = sorted(glob.glob(os.path.join(src, dev, "*.png")))
        if not files:
            print(f"pominięto {dev}: brak plików w {os.path.join(src, dev)}")
            continue
        out = os.path.join(SHOTS, dev)
        os.makedirs(out, exist_ok=True)
        for f in files:
            im = Image.open(f).convert("RGB")
            if size and im.size != size:
                sys.exit(f"{f}: {im.size[0]}×{im.size[1]}, a {label} wymaga {size[0]}×{size[1]}")
            w, h = im.size
            if not size and max(w, h) > 2 * min(w, h):
                sys.exit(f"{f}: proporcje ponad 2:1 – Google Play ich nie przyjmie")
            name = os.path.splitext(os.path.basename(f))[0] + ".jpg"
            im.save(os.path.join(out, name), quality=90, optimize=True, progressive=True)
        print(f"store/screenshots/{dev}: {len(files)} zrzutów ({w}×{h}) – {label}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--font", required=True, help="ścieżka do Nunito[wght].ttf")
    ap.add_argument("--shots", help="katalog ze zrzutami PNG (podkatalogi urządzeń)")
    a = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    feature_graphic(a.font).save(os.path.join(OUT, "feature-graphic-1024x500.png"), optimize=True)
    render(512, 0.86, False).save(os.path.join(OUT, "play-icon-512.png"), optimize=True)
    print("store/graphics: feature-graphic-1024x500.png, play-icon-512.png")
    if a.shots:
        convert_shots(a.shots)


if __name__ == "__main__":
    main()
