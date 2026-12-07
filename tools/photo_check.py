"""Temporary: compare Openverse and Wikimedia Commons image search for machines without pictures."""
import io
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from PIL import Image, ImageDraw

UA = "SportAI/0.5 (https://github.com/AhmedSabet0/Sport; machine photo search)"
ITEMS = json.load(open("tools/photo-check-items.json"))
OUT = "photo-check"
N = 5
os.makedirs(OUT, exist_ok=True)


def get(url: str, timeout: int = 25) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def openverse(q: str):
    params = {"q": q, "page_size": 20, "mature": "false", "license": "by,by-sa,cc0,pdm"}
    data = json.loads(get("https://api.openverse.org/v1/images/?" + urllib.parse.urlencode(params), 60))
    return [
        {
            "id": r.get("id"), "thumb": r.get("thumbnail"), "url": r.get("url"), "title": r.get("title"),
            "creator": r.get("creator"), "license": r.get("license"), "license_version": r.get("license_version"),
            "landing": r.get("foreign_landing_url"), "source": r.get("source"), "w": r.get("width"), "h": r.get("height"),
        }
        for r in data.get("results", [])
    ][:N]


def commons(q: str):
    params = {
        "action": "query", "format": "json", "generator": "search", "gsrnamespace": 6, "gsrlimit": N,
        "gsrsearch": f"filetype:bitmap {q}", "prop": "imageinfo", "iiprop": "url|extmetadata|size", "iiurlwidth": 300,
    }
    data = json.loads(get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)))
    pages = sorted(data.get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 0))
    out = []
    for p in pages:
        info = (p.get("imageinfo") or [{}])[0]
        meta = info.get("extmetadata", {})
        out.append({
            "id": p.get("title"), "thumb": info.get("thumburl"), "url": info.get("url"), "title": p.get("title"),
            "creator": meta.get("Artist", {}).get("value"), "license": meta.get("LicenseShortName", {}).get("value"),
            "landing": info.get("descriptionurl"), "w": info.get("width"), "h": info.get("height"),
        })
    return out


def thumb(r):
    for u in (r.get("thumb"), r.get("url")):
        if not u:
            continue
        try:
            im = Image.open(io.BytesIO(get(u, 20))).convert("RGB")
            im.thumbnail((200, 150))
            return im
        except Exception:
            continue
    return None


results = {}
pool = ThreadPoolExecutor(8)
rows = []
t0 = time.time()
for key, q in ITEMS.items():
    entry = {"query": q}
    for name, fn in (("openverse", openverse), ("commons", commons)):
        try:
            entry[name] = fn(q)
        except Exception as e:
            entry[name] = []
            entry[name + "_error"] = str(e)
    results[key] = entry
    json.dump(results, open(f"{OUT}/results.json", "w"), indent=1)
    rows.append((key, q, pool.map(thumb, entry["openverse"]), pool.map(thumb, entry["commons"])))
    print(f"{time.time() - t0:5.0f}s {key}: ov={len(entry['openverse'])} wm={len(entry['commons'])} {entry.get('openverse_error', '')}", flush=True)
    time.sleep(1.5)

CW, CH, LW = 204, 156, 190
per = 10
for s in range(0, len(rows), per):
    chunk = rows[s : s + per]
    sheet = Image.new("RGB", (LW + 2 * N * CW + 16, len(chunk) * CH), (255, 255, 255))
    d = ImageDraw.Draw(sheet)
    for i, (key, q, ov, wm) in enumerate(chunk):
        y = i * CH
        d.text((6, y + 10), key, fill=(200, 0, 0))
        d.text((6, y + 30), q[:28], fill=(60, 60, 60))
        for j, im in enumerate(list(ov)):
            d.text((LW + j * CW + 2, y + 140), f"o{j}", fill=(0, 0, 200))
            if im:
                sheet.paste(im, (LW + j * CW, y + 2))
        for j, im in enumerate(list(wm)):
            d.text((LW + 16 + (N + j) * CW + 2, y + 140), f"w{j}", fill=(0, 120, 0))
            if im:
                sheet.paste(im, (LW + 16 + (N + j) * CW, y + 2))
        d.line([(0, y + CH - 1), (sheet.width, y + CH - 1)], fill=(200, 200, 200))
        d.line([(LW + N * CW + 7, y), (LW + N * CW + 7, y + CH)], fill=(255, 0, 0), width=3)
    sheet.save(f"{OUT}/sheet-{s // per + 1}.jpg", quality=82)
print("done", time.time() - t0)
