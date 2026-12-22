#!/usr/bin/env python3
"""Rysuje ikony aplikacji (sowa na gałęzi) do assets/icons/.

  icon-192.png, icon-512.png   zaokrąglony kwadrat (manifest, purpose "any")
  maskable-512.png             pełne tło, sowa w bezpiecznym kole 80% (Android)
  apple-touch-icon.png         180 px, pełne tło (iOS sam zaokrągla rogi)

oraz źródła dla aplikacji w resources/ (npm run assets → ikony i ekran startowy Androida i iOS):

  icon-only.png                1024 px, pełne tło
  icon-foreground.png          1024 px, przezroczyste tło (ikona adaptacyjna Androida, strefa 66%)
  icon-background.png          1024 px, samo tło
  splash.png, splash-dark.png  2732 px, ikona na jasnym tle aplikacji

Uruchom: .venv/bin/python tools/make_icons.py
"""
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "icons")
RES = os.path.join(ROOT, "resources")
SS = 1024  # rysujemy duże i pomniejszamy, żeby krawędzie były gładkie

MOSS, MOSS_LIGHT = "#2f6b3a", "#3f8049"
BARK, BARK_DARK = "#7a5435", "#5a3c22"
FACE, BELLY, MARK = "#d3ad83", "#ecd5b2", "#b48a5f"
SUN, INK, LEAF = "#f4b63f", "#23301f", "#9ccc7f"


def owl(d, scale):
    """Sowa w układzie 0..1, przeskalowana względem środka obrazka."""
    def P(x, y):
        return (SS * (0.5 + (x - 0.5) * scale), SS * (0.5 + (y - 0.5) * scale))

    def box(x0, y0, x1, y1):
        (a, b), (c, e) = P(x0, y0), P(x1, y1)
        return [a, b, c, e]

    def circle(x, y, r, fill):
        d.ellipse(box(x - r, y - r, x + r, y + r), fill=fill)

    circle(0.5, 0.5, 0.42, MOSS_LIGHT)                          # tarcza w tle
    d.rounded_rectangle(box(0.14, 0.80, 0.86, 0.86), radius=SS * 0.03 * scale, fill=BARK_DARK)  # gałąź
    for x, y, w in ((0.20, 0.79, 0.07), (0.76, 0.79, 0.07)):     # listki
        d.ellipse(box(x, y - 0.035, x + w, y + 0.015), fill=LEAF)
    d.polygon([P(0.30, 0.34), P(0.31, 0.14), P(0.45, 0.28)], fill=BARK)  # pióra uszne
    d.polygon([P(0.70, 0.34), P(0.69, 0.14), P(0.55, 0.28)], fill=BARK)
    d.ellipse(box(0.26, 0.22, 0.74, 0.84), fill=BARK)           # tułów
    d.ellipse(box(0.36, 0.54, 0.64, 0.80), fill=BELLY)          # brzuszek
    for y in (0.62, 0.69):                                       # „łuseczki” piór
        for x in ((0.43, 0.50, 0.57) if y == 0.62 else (0.465, 0.535)):
            d.line([P(x - 0.025, y - 0.012), P(x, y + 0.012), P(x + 0.025, y - 0.012)],
                   fill=MARK, width=int(SS * 0.013 * scale), joint="curve")
    for x in (0.40, 0.60):                                       # szlara i oczy
        circle(x, 0.41, 0.125, FACE)
    for x in (0.40, 0.60):
        circle(x, 0.41, 0.09, "white")
        circle(x + 0.01, 0.42, 0.05, INK)
        circle(x + 0.025, 0.40, 0.015, "white")
    d.polygon([P(0.465, 0.49), P(0.535, 0.49), P(0.50, 0.57)], fill=SUN)  # dziób
    for x in (0.43, 0.57):                                       # pazurki
        d.ellipse(box(x - 0.045, 0.79, x + 0.045, 0.835), fill=SUN)


def render(size, scale, rounded, bg=True):
    im = Image.new("RGBA", (SS, SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if rounded:
        d.rounded_rectangle([0, 0, SS - 1, SS - 1], radius=SS * 0.22, fill=MOSS)
    elif bg:
        d.rectangle([0, 0, SS, SS], fill=MOSS)
    owl(d, scale)
    im = im.resize((size, size), Image.LANCZOS)
    return im if rounded or not bg else im.convert("RGB")


def splash(size=2732, icon=760):
    im = Image.new("RGB", (size, size), "#f5f1e6")
    ic = render(icon, 0.92, True)
    im.paste(ic, ((size - icon) // 2, (size - icon) // 2), ic)
    return im


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, size, scale, rounded in (
        ("icon-192.png", 192, 0.92, True),
        ("icon-512.png", 512, 0.92, True),
        ("maskable-512.png", 512, 0.78, False),
        ("apple-touch-icon.png", 180, 0.86, False),
    ):
        render(size, scale, rounded).save(os.path.join(OUT, name), optimize=True)
        print("assets/icons/" + name)

    os.makedirs(RES, exist_ok=True)
    render(1024, 0.86, False).save(os.path.join(RES, "icon-only.png"))
    render(1024, 0.70, False, bg=False).save(os.path.join(RES, "icon-foreground.png"))
    Image.new("RGB", (1024, 1024), MOSS).save(os.path.join(RES, "icon-background.png"))
    sp = splash()
    sp.save(os.path.join(RES, "splash.png"))
    sp.save(os.path.join(RES, "splash-dark.png"))
    print("resources/: icon-only, icon-foreground, icon-background, splash, splash-dark")


if __name__ == "__main__":
    main()
