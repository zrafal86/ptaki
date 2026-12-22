#!/usr/bin/env python3
"""Łączy data/{birds,animals,trees}.json z data/media.json w js/data.js.

js/data.js to zwykły skrypt (window.NATURE = ...), żeby strona działała także
po otwarciu index.html prosto z dysku (file://), bez serwera.
"""
import hashlib, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")

media = json.load(open(os.path.join(DATA, "media.json"), encoding="utf-8"))
out = {}
missing = []
for g in ("birds", "animals", "trees"):
    items = json.load(open(os.path.join(DATA, f"{g}.json"), encoding="utf-8"))
    ids = {it["id"] for it in items}
    for it in items:
        it.pop("q", None)
        it["similar"] = [s for s in it.get("similar", []) if s in ids and s != it["id"]]
        m = {}
        for k, v in media.items():
            if k.startswith("_") or not k.startswith(it["id"] + "."):
                continue
            slot = k.split(".", 1)[1]
            path = os.path.join(ROOT, v["file"])
            if os.path.exists(path):
                raw = open(path, "rb").read()
                # v: skrót zawartości (adres w pamięci podręcznej zmienia się razem z plikiem),
                # b: rozmiar w bajtach (pasek postępu przy pobieraniu na wyprawę)
                m[slot] = {"f": v["file"], "v": hashlib.sha1(raw).hexdigest()[:8], "b": len(raw),
                           "a": v.get("author", ""), "l": v.get("license", ""), "s": v.get("src", "")}
        it["media"] = m
        if "main" not in m:
            missing.append(f"{g}/{it['id']}.main")
    out[g] = items

js = "/* Wygenerowane przez tools/build_data.py – nie edytuj ręcznie. */\nwindow.NATURE = " + \
     json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n"
open(os.path.join(ROOT, "js", "data.js"), "w", encoding="utf-8").write(js)
n = sum(len(v) for v in out.values())
nm = sum(len(it["media"]) for v in out.values() for it in v)
print(f"js/data.js: {n} gatunków, {nm} plików mediów")
if missing:
    print(f"Brak głównego zdjęcia ({len(missing)}):", ", ".join(missing[:15]), "…" if len(missing) > 15 else "")
