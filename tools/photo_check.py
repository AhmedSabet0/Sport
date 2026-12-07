"""Temporary: compare Openverse and Wikimedia Commons image search for machines without pictures."""
import io
import json
import os
import time
import urllib.parse
import urllib.request

from PIL import Image, ImageDraw

UA = "SportAI/0.5 (https://github.com/AhmedSabet0/sport; photo search check)"
ITEMS = json.load(open("tools/photo-check-items.json"))
OUT = "photo-check"
os.makedirs(OUT, exist_ok=True)


def get(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=40) as r:
        return r.read()


def openverse(q: str):
    url = "https://api.openverse.org/v1/images/?" + urllib.parse.urlencode({"q": q, "page_size": 6, "mature": "false"})
    data = json.loads(get(url))
    return [
        {"thumb": r.get("thumbnail"), "url": r.get("url"), "title": r.get("title"), "license": r.get("license"), "source": r.get("source")}
        for r in data.get("results", [])
    ]


def commons(q: str):
    params = {
        "action": "query", "format": "json", "generator": "search", "gsrnamespace": 6, "gsrlimit": 6,
        "gsrsearch": f"filetype:bitmap {q}", "prop": "imageinfo", "iiprop": "url|extmetadata", "iiurlwidth": 300,
    }
    data = json.loads(get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)))
    pages = sorted(data.get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 0))
    out = []
    for p in pages:
        info = (p.get("imageinfo") or [{}])[0]
        meta = info.get("extmetadata", {})
        out.append({"thumb": info.get("thumburl"), "url": info.get("url"), "title": p.get("title"), "license": meta.get("LicenseShortName", {}).get("value")})
    return out


def thumb(url):
    try:
        im = Image.open(io.BytesIO(get(url))).convert("RGB")
        im.thumbnail((170, 128))
        return im
    except Exception:
        return None


results = {}
rows = []
for key, q in ITEMS.items():
    entry = {"query": q}
    try:
        entry["openverse"] = openverse(q)
    except Exception as e:
        entry["openverse_error"] = str(e)
        entry["openverse"] = []
    try:
        entry["commons"] = commons(q)
    except Exception as e:
        entry["commons_error"] = str(e)
        entry["commons"] = []
    results[key] = entry
    rows.append((key, q, [thumb(r["thumb"]) for r in entry["openverse"][:3] if r.get("thumb")], [thumb(r["thumb"]) for r in entry["commons"][:3] if r.get("thumb")]))
    print(key, len(entry["openverse"]), len(entry["commons"]), entry.get("openverse_error", ""), flush=True)
    time.sleep(3.3)

json.dump(results, open(f"{OUT}/results.json", "w"), indent=1)

CW, CH, LW = 176, 134, 210
per = 13
for s in range(0, len(rows), per):
    chunk = rows[s : s + per]
    sheet = Image.new("RGB", (LW + 6 * CW + 20, len(chunk) * CH), (255, 255, 255))
    d = ImageDraw.Draw(sheet)
    for i, (key, q, ov, wm) in enumerate(chunk):
        y = i * CH
        d.text((6, y + 10), key, fill=(200, 0, 0))
        d.text((6, y + 30), q[:30], fill=(60, 60, 60))
        d.text((6, y + 110), "OV | WM", fill=(120, 120, 120))
        for j, im in enumerate(ov):
            if im:
                sheet.paste(im, (LW + j * CW, y + 3))
        for j, im in enumerate(wm):
            if im:
                sheet.paste(im, (LW + 20 + (3 + j) * CW, y + 3))
        d.line([(0, y + CH - 1), (sheet.width, y + CH - 1)], fill=(220, 220, 220))
        d.line([(LW + 3 * CW + 8, y), (LW + 3 * CW + 8, y + CH)], fill=(255, 0, 0), width=2)
    sheet.save(f"{OUT}/sheet-{s // per + 1}.jpg", quality=80)
print("done")
