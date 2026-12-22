#!/usr/bin/env python3
"""Pobiera zdjęcia i nagrania z Wikimedia Commons dla gatunków z data/*.json.

Dla każdego gatunku i "slotu" (main, flight, nest, track, sign, leaf, bark, fruit)
szuka plików w kategoriach / wyszukiwarce Commons, wybiera najlepszy, pobiera
miniaturę, zmniejsza do 800 px i zapisuje autora + licencję do data/media.json.
Nagrania: pierwsze 30 s, mono MP3, znormalizowana głośność (ffmpeg).

Ręczne poprawki: data/overrides.json  {"<id>.<slot>": "File:Nazwa.jpg" | null}
  - "File:..." wymusza konkretny plik, null usuwa slot.

Użycie:  python3 tools/fetch_media.py [--only id1,id2] [--force] [--slots main,sound]
Wymaga: Pillow, ffmpeg.

Limity Wikimedia: klient bez danych kontaktowych w User-Agent ma 10 zapytań/min.
Ustaw WIKI_CONTACT="https://twoja-strona lub e-mail", żeby dostać 200/min.
"""
import html, json, os, re, subprocess, sys, time
import urllib.error, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
CONTACT = os.environ.get("WIKI_CONTACT", "").strip()
UA = "NatureKidsEduApp/1.1 (offline educational page" + (f"; {CONTACT}" if CONTACT else "") + ") python-urllib"
MIN_GAP = 0.4 if CONTACT else 6.5   # sekundy między zapytaniami
API = "https://commons.wikimedia.org/w/api.php"
THUMB_W, OUT_W = 960, 800
EXT = "Artist|LicenseShortName|ImageDescription|Credit"

BAD = re.compile(
    r"(\bmap\b|range|distribution|drawing|illustrat|stamp|\bplate\b|naumann|gould|audubon|"
    r"skelet|skull|specimen|museum|taxiderm|stuffed|mounted|diagram|logo|coat.of.arms|"
    r"herbar|painting|sculpture|\bcoin\b|postcard|\bbook\b|\bscan\b|emblem|heraldry|chart|"
    r"poster|cartoon|\btoy\b|figurine|ceramic|banknote|x-ray|microscop|\bsem\b|"
    r"naturalis|zoologische|\bnhm\b|collection of)", re.I)

GROUP_SLOTS = {
    "birds": {
        "main": None,
        "flight": {"cats": ["{L} in flight", "Flying {L}"], "search": ['{L} flight', '{L} flying']},
        "nest": {"cats": ["Nests of {L}", "{L} nests", "Eggs of {L}", "{L} eggs"],
                 "search": ['{L} nest', '{L} eggs']},
    },
    "animals": {
        "main": None,
        "track": {"cats": ["Footprints of {L}", "{L} footprints", "{L} tracks", "Tracks of {L}"],
                  "search": ['{L} footprint', '{L} tracks']},
        "sign": {"cats": [], "search": []},
    },
    "trees": {
        "main": None,
        "leaf": {"cats": ["{L} leaves", "Leaves of {L}"], "search": ['{L} leaf', '{L} leaves']},
        "bark": {"cats": ["{L} bark", "Bark of {L}", "{L} trunks"], "search": ['{L} bark']},
        "fruit": {"cats": ["{L} fruits", "Fruits of {L}", "{L} cones", "Cones of {L}", "{L} seeds"],
                  "search": ['{L} fruit', '{L} cones']},
    },
}

_last = [0.0]


def _throttle():
    wait = _last[0] + MIN_GAP - time.time()
    if wait > 0:
        time.sleep(wait)
    _last[0] = time.time()


def http(url, retries=6):
    for i in range(retries):
        _throttle()
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=90) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 429 or e.code >= 500:
                ra = e.headers.get("Retry-After")
                d = int(ra) if ra and ra.isdigit() else 10 * (i + 1)
                print(f"  ~ {e.code}, czekam {d}s", file=sys.stderr, flush=True)
                time.sleep(d)
                continue
            print(f"  ! HTTP {e.code} {url[:120]}", file=sys.stderr, flush=True)
            return None
        except Exception as e:  # noqa
            print("  ! retry", e, file=sys.stderr, flush=True)
            time.sleep(5 + 5 * i)
    return None


def api(params, base=API):
    params = dict(params, format="json", formatversion="2")
    for i in range(5):
        raw = http(base + "?" + urllib.parse.urlencode(params))
        d = json.loads(raw) if raw else {}
        code = (d.get("error") or {}).get("code", "")
        if code in ("cirrussearch-too-busy-error", "maxlag", "ratelimited", "internal_api_error_DBQueryError"):
            print(f"  ~ API {code}, czekam {20 * (i + 1)}s", file=sys.stderr, flush=True)
            time.sleep(20 * (i + 1))
            continue
        if code:
            print(f"  ! API {code}", file=sys.stderr, flush=True)
        return d
    return {}


def strip_html(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()


def parse_info(p, key="imageinfo"):
    ii = (p.get(key) or [None])[0]
    if not ii:
        return None
    md = ii.get("extmetadata", {})
    g = lambda k: (md.get(k) or {}).get("value", "")
    return {"title": p["title"], "url": ii.get("url"), "thumb": ii.get("thumburl"),
            "mime": ii.get("mime"), "w": ii.get("width"), "h": ii.get("height"),
            "page": ii.get("descriptionurl"), "duration": ii.get("duration"),
            "derivatives": ii.get("derivatives", []),
            "author": (strip_html(g("Artist")) or strip_html(g("Credit")))[:120],
            "license": g("LicenseShortName"), "desc": strip_html(g("ImageDescription"))[:300],
            "rank": p.get("index", 0)}


def search_infos(query, audio=False, limit=20):
    """Jedno zapytanie: wyszukiwanie plików + metadane."""
    params = {"action": "query", "generator": "search", "gsrsearch": query,
              "gsrnamespace": 6, "gsrlimit": limit}
    if audio:
        params.update(prop="videoinfo", viprop="url|mime|size|extmetadata|derivatives",
                      viextmetadatafilter=EXT)
    else:
        params.update(prop="imageinfo", iiprop="url|size|mime|extmetadata",
                      iiurlwidth=THUMB_W, iiextmetadatafilter=EXT)
    d = api(params)
    out = [parse_info(p, "videoinfo" if audio else "imageinfo") for p in d.get("query", {}).get("pages", [])]
    return sorted([o for o in out if o], key=lambda o: o["rank"])


def titles_infos(titles):
    out = {}
    for i in range(0, len(titles), 25):
        d = api({"action": "query", "titles": "|".join(titles[i:i + 25]), "prop": "imageinfo",
                 "iiprop": "url|size|mime|extmetadata", "iiurlwidth": THUMB_W,
                 "iiextmetadatafilter": EXT})
        for p in d.get("query", {}).get("pages", []):
            inf = parse_info(p)
            if inf:
                out[p["title"]] = inf
    return out


def free_license(info):
    lic = (info.get("license") or "").lower()
    if not lic or "fair" in lic or "non-free" in lic:
        return False
    return not re.search(r"(^|[\s\-])nd($|[\s\-])", lic)


def score_image(info):
    if not info or not info.get("thumb") or info["mime"] not in ("image/jpeg", "image/png", "image/webp"):
        return -1
    if BAD.search(info["title"]) or BAD.search(info.get("desc", "")[:150]) or not free_license(info):
        return -1
    w, h = info.get("w") or 0, info.get("h") or 0
    if w < 600 or h < 400:
        return -1
    s = 10 + (3 if info["mime"] == "image/jpeg" else 0) + min(w, 4000) / 1000
    r = w / max(h, 1)
    s += 3 if 1.1 <= r <= 1.8 else (-5 if r < 0.65 or r > 2.4 else 0)
    return s - info.get("rank", 0) * 0.35


def cat_query(cats, latin):
    names = [c.format(L=latin).replace(" ", "_") for c in cats]
    return "incategory:" + "|".join(names) if names else None


def shrink(path):
    try:
        from PIL import Image
        im = Image.open(path).convert("RGB")
        if im.width > OUT_W:
            im = im.resize((OUT_W, round(im.height * OUT_W / im.width)), Image.LANCZOS)
        im.save(path, "JPEG", quality=80, optimize=True, progressive=True)
        return True
    except Exception as e:  # noqa
        print("  ! shrink", path, e, file=sys.stderr)
        return False


def save_image(item, slot, info, media, alts=()):
    rel = f"assets/img/{item['group']}/{item['id']}-{slot}.jpg"
    path = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    raw = http(info["thumb"])
    if not raw:
        return False
    open(path, "wb").write(raw)
    if not shrink(path):
        return False
    key = f"{item['id']}.{slot}"
    media[key] = {"file": rel, "src": info["page"], "author": info["author"],
                  "license": info["license"], "title": info["title"]}
    media.setdefault("_alts", {})[key] = list(alts)[:8]
    print(f"  + {key}: {info['title']}", flush=True)
    return True


def fetch_slot(item, slot, spec, media, overrides, pageinfo):
    key = f"{item['id']}.{slot}"
    latin = item["latin"]
    q = item.get("q", {}).get(slot, {})
    cands = []
    if slot == "main" and not q:
        if pageinfo and score_image(dict(pageinfo, rank=0)) > 0:
            cands.append(pageinfo)
        if not cands:
            cands = search_infos(latin)
    else:
        cq = cat_query(q.get("cats", []) + (spec or {}).get("cats", []), latin)
        if cq:
            cands = [c for c in search_infos(cq) if score_image(c) > 0]
        for s in q.get("search", []) + [x.format(L=latin) for x in (spec or {}).get("search", [])]:
            if len(cands) >= 3:
                break
            cands += [c for c in search_infos(s) if score_image(c) > 0 and c["title"] not in {x["title"] for x in cands}]
    ranked = sorted([c for c in cands if score_image(c) > 0], key=score_image, reverse=True)
    if slot == "main" and pageinfo and ranked and ranked[0]["title"] != pageinfo["title"] and pageinfo in cands:
        ranked.remove(pageinfo)
        ranked.insert(0, pageinfo)
    for i, best in enumerate(ranked[:3]):
        if save_image(item, slot, best, media, [c["title"] for c in ranked if c is not best]):
            return
    print(f"  - {key}: brak dobrego zdjęcia", flush=True)


AUDIO_GOOD = re.compile(r"(song|call|singing|roar|howl|bark|rut|bellow|voice|drumming)", re.I)
AUDIO_BAD = re.compile(r"(spectrogram|interview|speech|pronunciation|music|choir|spoken|lecture|"
                       r"^file:(pl|en|de|fr|nl)-)", re.I)


def audio_url(info):
    if info["mime"] == "audio/mpeg":
        return info["url"]
    for dv in info.get("derivatives", []):
        if dv.get("type", "").startswith("audio/mpeg"):
            return dv["src"]
    return info["url"]


def score_audio(item, info):
    if not free_license(info) or AUDIO_BAD.search(info["title"]):
        return -1
    text = (info["title"] + " " + info["desc"]).lower()
    if item["latin"].lower().split()[0] not in text:
        return -1
    s = 10 - info.get("rank", 0) * 0.3
    if "xc" in info["title"].lower():
        s += 3
    if AUDIO_GOOD.search(text):
        s += 3
    if item["group"] == "birds" and "song" in text:
        s += 2
    if info.get("duration") and info["duration"] < 4:
        s -= 6
    return s


def save_audio(item, info, media, alts=()):
    url = audio_url(info)
    raw = http(url)
    if not raw:
        return False
    tmp = os.path.join(ROOT, "assets", "audio", "_raw" + os.path.splitext(urllib.parse.urlparse(url).path)[1])
    rel = f"assets/audio/{item['group']}/{item['id']}.mp3"
    out = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(tmp, "wb").write(raw)
    start = item.get("q", {}).get("sound", {}).get("start", 0)
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-ss", str(start), "-i", tmp, "-t", "30",
           "-af", "afade=t=in:d=0.3,afade=t=out:st=28:d=2,loudnorm=I=-18:TP=-2",
           "-ac", "1", "-ar", "44100", "-b:a", "80k", out]
    ok = subprocess.run(cmd).returncode == 0
    os.remove(tmp)
    if not ok:
        return False
    key = f"{item['id']}.sound"
    media[key] = {"file": rel, "src": info["page"], "author": info["author"],
                  "license": info["license"], "title": info["title"]}
    media.setdefault("_alts", {})[key] = list(alts)[:8]
    print(f"  ♪ {key}: {info['title']}", flush=True)
    return True


def fetch_sound(item, media):
    cands = []
    for s in item.get("q", {}).get("sound", {}).get("search", []) + [item["latin"]]:
        cands += search_infos(f"{s} filemime:audio", audio=True, limit=25)
        if any(score_audio(item, c) > 0 for c in cands):
            break
    ranked = sorted([c for c in cands if score_audio(item, c) > 0], key=lambda c: -score_audio(item, c))
    for best in ranked[:2]:
        if save_audio(item, best, media, [c["title"] for c in ranked if c is not best]):
            return
    print(f"  - {item['id']}.sound: brak nagrania", flush=True)


def load_items():
    items = []
    for g in ("birds", "animals", "trees"):
        for it in json.load(open(os.path.join(DATA, f"{g}.json"), encoding="utf-8")):
            it["group"] = g
            items.append(it)
    return items


def pageimages(items):
    """Główne zdjęcia z artykułów pl/en Wikipedii – 50 tytułów na zapytanie."""
    res = {}
    for wiki in ("pl", "en"):
        todo = [it for it in items if it["id"] not in res]
        for i in range(0, len(todo), 50):
            chunk = todo[i:i + 50]
            d = api({"action": "query", "titles": "|".join(it.get("wiki", it["latin"]) for it in chunk),
                     "redirects": 1, "prop": "pageimages", "piprop": "name", "pilicense": "free"},
                    base=f"https://{wiki}.wikipedia.org/w/api.php")
            qd = d.get("query", {})
            fwd = {}
            for r in qd.get("normalized", []) + qd.get("redirects", []):
                fwd[r["from"]] = r["to"]
            img = {p["title"]: "File:" + p["pageimage"].replace("_", " ") for p in qd.get("pages", []) if p.get("pageimage")}
            for it in chunk:
                t = it.get("wiki", it["latin"])
                for _ in range(4):
                    if t in fwd:
                        t = fwd[t]
                if t in img:
                    res[it["id"]] = img[t]
    return res


def main():
    args = sys.argv[1:]
    force = "--force" in args
    only = set(args[args.index("--only") + 1].split(",")) if "--only" in args else None
    want_slots = set(args[args.index("--slots") + 1].split(",")) if "--slots" in args else None
    mpath = os.path.join(DATA, "media.json")
    media = json.load(open(mpath)) if os.path.exists(mpath) else {}
    opath = os.path.join(DATA, "overrides.json")
    overrides = json.load(open(opath)) if os.path.exists(opath) else {}
    items = [it for it in load_items() if not only or it["id"] in only]

    def save():
        json.dump(media, open(mpath, "w"), ensure_ascii=False, indent=1, sort_keys=True)

    def have(key):
        return key in media and os.path.exists(os.path.join(ROOT, media[key]["file"])) and not force

    # 1) nadpisania ręczne
    by_id = {it["id"]: it for it in items}
    for k, v in overrides.items():
        iid, slot = k.split(".")
        if iid not in by_id:
            continue
        if v is None:
            if k in media:
                p = os.path.join(ROOT, media[k]["file"])
                if os.path.exists(p):
                    os.remove(p)
                media.pop(k, None)
            continue
        if media.get(k, {}).get("title") == v and not force:
            continue
        if slot == "sound":
            d = api({"action": "query", "titles": v, "prop": "videoinfo",
                     "viprop": "url|mime|size|extmetadata|derivatives", "viextmetadatafilter": EXT})
            ps = d.get("query", {}).get("pages", [])
            inf = parse_info(ps[0], "videoinfo") if ps else None
            if inf:
                save_audio(by_id[iid], inf, media)
        else:
            inf = titles_infos([v]).get(v)
            if inf:
                save_image(by_id[iid], slot, inf, media)
            else:
                print(f"  ! override {k}: nie znaleziono {v}")
        save()

    # 2) główne zdjęcia z Wikipedii (wsadowo)
    need_main = [it for it in items if (not want_slots or "main" in want_slots)
                 and "main" in it.get("slots", ["main"]) and not have(f"{it['id']}.main")
                 and f"{it['id']}.main" not in overrides]
    pi = pageimages(need_main) if need_main else {}
    pinfo = titles_infos(sorted(set(pi.values()))) if pi else {}
    print(f"Zdjęcia z Wikipedii: {len(pi)}/{len(need_main)}", flush=True)

    for it in items:
        print(f"[{it['group']}] {it['name']} ({it['latin']})", flush=True)
        spec = GROUP_SLOTS[it["group"]]
        for slot in it.get("slots", list(spec.keys())):
            key = f"{it['id']}.{slot}"
            if (want_slots and slot not in want_slots) or have(key) or key in overrides:
                continue
            fetch_slot(it, slot, spec.get(slot), media, overrides, pinfo.get(pi.get(it["id"])))
            save()
        key = f"{it['id']}.sound"
        if it["group"] != "trees" and not it.get("nosound") and (not want_slots or "sound" in want_slots) \
                and not have(key) and key not in overrides:
            fetch_sound(it, media)
            save()
    print("KONIEC", flush=True)


if __name__ == "__main__":
    main()
