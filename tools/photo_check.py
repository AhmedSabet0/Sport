"""Temporary, round 2: more candidate photos (Openverse, Commons search + categories, wger) per machine."""
import io
import json
import os
import re
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from PIL import Image, ImageDraw

UA = "SportAI/0.5 (https://github.com/AhmedSabet0/Sport; machine photo search)"
QUERIES = json.load(open("tools/queries.json"))
OUT = "photo-check2"
MAX = 14
os.makedirs(OUT, exist_ok=True)


def get(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def get_json(url, timeout=45, tries=3):
    last = None
    for i in range(tries):
        try:
            return json.loads(get(url, timeout))
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(4 * (i + 1))
    raise last


def openverse(q):
    params = {"q": q, "page_size": 8, "mature": "false", "license": "by,by-sa,cc0,pdm"}
    data = get_json("https://api.openverse.org/v1/images/?" + urllib.parse.urlencode(params))
    return [
        {"src": "openverse", "id": r["id"], "thumb": r.get("thumbnail"), "url": r.get("url"), "title": r.get("title"),
         "creator": r.get("creator"), "license": f"{r.get('license')} {r.get('license_version')}", "landing": r.get("foreign_landing_url")}
        for r in data.get("results", [])
    ]


def commons_files(params):
    base = {"action": "query", "format": "json", "prop": "imageinfo", "iiprop": "url|extmetadata", "iiurlwidth": 320}
    base.update(params)
    data = get_json("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(base))
    pages = sorted(data.get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 0))
    out = []
    for p in pages:
        info = (p.get("imageinfo") or [{}])[0]
        meta = info.get("extmetadata", {})
        if not info.get("thumburl"):
            continue
        out.append({"src": "commons", "id": p.get("title"), "thumb": info.get("thumburl"), "url": info.get("url"), "title": p.get("title"),
                    "creator": re.sub("<[^>]+>", "", meta.get("Artist", {}).get("value", ""))[:60],
                    "license": meta.get("LicenseShortName", {}).get("value"), "landing": info.get("descriptionurl")})
    return out


def commons_search(q):
    return commons_files({"generator": "search", "gsrnamespace": 6, "gsrlimit": 6, "gsrsearch": f"filetype:bitmap {q}"})


def commons_categories(q):
    data = get_json("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(
        {"action": "query", "format": "json", "list": "search", "srnamespace": 14, "srlimit": 3, "srsearch": q}))
    return [s["title"] for s in data.get("query", {}).get("search", [])]


def commons_category_files(cat):
    return commons_files({"generator": "categorymembers", "gcmtitle": cat, "gcmtype": "file", "gcmlimit": 8})


# wger: every exercise with its English names and images.
wger = []
try:
    url = "https://wger.de/api/v2/exerciseinfo/?limit=100&offset=0"
    while url:
        data = get_json(url, 60)
        for ex in data.get("results", []):
            names = [t.get("name", "") for t in (ex.get("translations") or ex.get("exercises") or []) if t.get("language") == 2]
            for im in ex.get("images", []):
                wger.append({"src": "wger", "id": str(im.get("id")), "thumb": im.get("image"), "url": im.get("image"),
                             "title": " / ".join(names), "creator": im.get("license_author") or "",
                             "license": str(im.get("license_title") or im.get("license_short_name") or im.get("license")), "landing": f"https://wger.de/exercise/{ex.get('id')}/view-base"})
        url = data.get("next")
    print("wger images", len(wger), flush=True)
except Exception as e:  # noqa: BLE001
    print("wger failed", e, flush=True)
json.dump(wger, open(f"{OUT}/wger.json", "w"), indent=1)


def wger_match(q):
    words = [w for w in re.split(r"[^a-z0-9]+", q.lower()) if len(w) > 2]
    return [w8 for w8 in wger if words and all(w in w8["title"].lower() for w in words)][:4]


results = {}
t0 = time.time()
for key, queries in QUERIES.items():
    cands, seen, errors = [], set(), []

    def add(items):
        for it in items:
            k = (it["src"], it["id"])
            if k not in seen and it.get("thumb"):
                seen.add(k)
                cands.append(it)

    for q in queries[:2]:
        try:
            add(openverse(q)[:4])
        except Exception as e:  # noqa: BLE001
            errors.append(f"ov {q}: {e}")
        time.sleep(2)
    for q in queries:
        try:
            add(commons_search(q)[:4])
        except Exception as e:  # noqa: BLE001
            errors.append(f"wm {q}: {e}")
        add(wger_match(q))
    try:
        for cat in commons_categories(queries[0])[:2]:
            add(commons_category_files(cat)[:5])
    except Exception as e:  # noqa: BLE001
        errors.append(f"cat: {e}")
    results[key] = {"queries": queries, "candidates": cands[:MAX], "errors": errors}
    json.dump(results, open(f"{OUT}/results.json", "w"), indent=1)
    print(f"{time.time() - t0:5.0f}s {key}: {len(cands)} candidates {errors[:1]}", flush=True)


def thumb(c):
    for u in (c.get("thumb"), c.get("url")):
        if not u:
            continue
        try:
            im = Image.open(io.BytesIO(get(u, 25))).convert("RGB")
            im.thumbnail((180, 135))
            return im
        except Exception:  # noqa: BLE001
            continue
    return None


pool = ThreadPoolExecutor(10)
CW, CH, LW = 184, 160, 170
keys = list(results)
per = 8
for s in range(0, len(keys), per):
    chunk = keys[s : s + per]
    sheet = Image.new("RGB", (LW + MAX * CW, len(chunk) * CH), (255, 255, 255))
    d = ImageDraw.Draw(sheet)
    for i, key in enumerate(chunk):
        y = i * CH
        d.text((6, y + 10), key, fill=(200, 0, 0))
        cands = results[key]["candidates"]
        for j, im in enumerate(pool.map(thumb, cands)):
            x = LW + j * CW
            tag = {"openverse": "o", "commons": "c", "wger": "g"}[cands[j]["src"]]
            d.text((x + 2, y + 140), f"{j}{tag}", fill=(0, 0, 200))
            if im:
                sheet.paste(im, (x, y + 2))
        d.line([(0, y + CH - 1), (sheet.width, y + CH - 1)], fill=(190, 190, 190))
    sheet.save(f"{OUT}/sheet-{s // per + 1}.jpg", quality=82)
print("done", time.time() - t0)
