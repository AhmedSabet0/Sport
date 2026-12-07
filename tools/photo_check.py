"""Temporary: render wger exercise images for chosen exercises, with their license details."""
import io
import json
import os
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from PIL import Image, ImageDraw

UA = "SportAI/0.5 (https://github.com/AhmedSabet0/Sport; machine photo search)"
OUT = "photo-check4"
os.makedirs(OUT, exist_ok=True)
WANT = json.load(open("tools/wger-want.json"))


def get(url, timeout=40):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


licenses = {}
url = "https://wger.de/api/v2/license/?limit=100"
while url:
    data = json.loads(get(url))
    for lic in data.get("results", []):
        licenses[str(lic["id"])] = lic
    url = data.get("next")
json.dump(licenses, open(f"{OUT}/licenses.json", "w"), indent=1)

images = []
url = "https://wger.de/api/v2/exerciseimage/?limit=100"
while url:
    data = json.loads(get(url))
    images.extend(data.get("results", []))
    url = data.get("next")
wger = json.load(open("photo-check2/wger.json"))
by_id = {str(w["id"]): w for w in wger}
full = []
for im in images:
    w = by_id.get(str(im.get("id")))
    full.append({**im, "exercise_title": w["title"] if w else ""})
json.dump(full, open(f"{OUT}/images.json", "w"), indent=1)

rows = []
for key, titles in WANT.items():
    sel = [im for im in full if im["exercise_title"] in titles]
    rows.append((key, sel[:10]))


def thumb(im):
    try:
        pic = Image.open(io.BytesIO(get(im["image"]))).convert("RGB")
        pic.thumbnail((200, 150))
        return pic
    except Exception:  # noqa: BLE001
        return None


pool = ThreadPoolExecutor(10)
CW, CH, LW = 204, 175, 170
sheet = Image.new("RGB", (LW + 10 * CW, len(rows) * CH), (255, 255, 255))
d = ImageDraw.Draw(sheet)
for i, (key, sel) in enumerate(rows):
    y = i * CH
    d.text((6, y + 10), key, fill=(200, 0, 0))
    for j, pic in enumerate(pool.map(thumb, sel)):
        x = LW + j * CW
        lic = licenses.get(str(sel[j].get("license")), {})
        d.text((x + 2, y + 152), f"{sel[j]['id']} {lic.get('short_name', sel[j].get('license'))}", fill=(0, 0, 200))
        d.text((x + 2, y + 163), sel[j]["exercise_title"][:30], fill=(90, 90, 90))
        if pic:
            sheet.paste(pic, (x, y + 2))
    d.line([(0, y + CH - 1), (sheet.width, y + CH - 1)], fill=(190, 190, 190))
sheet.save(f"{OUT}/wger-sheet.jpg", quality=85)
print("done", len(full), "images")
