"""Temporary, round 3: deeper Wikimedia Commons search for the machines still without a photo."""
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
QUERIES = json.load(open("tools/queries3.json"))
OUT = "photo-check5"
PER_KEY = 20
os.makedirs(OUT, exist_ok=True)


def get(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def search(q, limit=15):
    params = {"action": "query", "format": "json", "prop": "imageinfo", "iiprop": "url|extmetadata", "iiurlwidth": 320,
              "generator": "search", "gsrnamespace": 6, "gsrlimit": limit, "gsrsearch": f"filetype:bitmap {q}"}
    data = json.loads(get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)))
    pages = sorted(data.get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 0))
    out = []
    for p in pages:
        info = (p.get("imageinfo") or [{}])[0]
        meta = info.get("extmetadata", {})
        if info.get("thumburl"):
            out.append({"id": p.get("title"), "thumb": info.get("thumburl"), "license": meta.get("LicenseShortName", {}).get("value"),
                        "creator": re.sub("<[^>]+>", "", meta.get("Artist", {}).get("value", ""))[:60]})
    return out


results = {}
for key, queries in QUERIES.items():
    seen, cands = set(), []
    for q in queries:
        try:
            for c in search(q):
                if c["id"] not in seen:
                    seen.add(c["id"])
                    cands.append(c)
        except Exception as e:  # noqa: BLE001
            print(key, q, e, flush=True)
    results[key] = cands[:PER_KEY]
    print(key, len(cands), flush=True)
json.dump(results, open(f"{OUT}/results.json", "w"), indent=1)


def thumb(c):
    try:
        im = Image.open(io.BytesIO(get(c["thumb"], 25))).convert("RGB")
        im.thumbnail((180, 135))
        return im
    except Exception:  # noqa: BLE001
        return None


pool = ThreadPoolExecutor(10)
CW, CH, LW, COLS = 184, 150, 150, 10
keys = list(results)
per = 4
for s in range(0, len(keys), per):
    chunk = keys[s : s + per]
    sheet = Image.new("RGB", (LW + COLS * CW, len(chunk) * 2 * CH), (255, 255, 255))
    d = ImageDraw.Draw(sheet)
    for i, key in enumerate(chunk):
        y0 = i * 2 * CH
        d.text((6, y0 + 10), key, fill=(200, 0, 0))
        for j, im in enumerate(pool.map(thumb, results[key])):
            x, y = LW + (j % COLS) * CW, y0 + (j // COLS) * CH
            d.text((x + 2, y + 137), str(j), fill=(0, 0, 200))
            if im:
                sheet.paste(im, (x, y + 1))
        d.line([(0, y0 + 2 * CH - 1), (sheet.width, y0 + 2 * CH - 1)], fill=(150, 150, 150), width=2)
    sheet.save(f"{OUT}/sheet-{s // per + 1}.jpg", quality=82)
print("done")
