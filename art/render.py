"""Renders the machine and exercise pictures.

python render.py preview OUT.jpg [name ...]     contact sheet at low quality (both positions)
python render.py index OUT.json                  best still picture of the two, and whether a green grip is visible
python render.py final OUTDIR [--shard i/n] [name ...]   840x840 WebP files, <slug>-a.webp and <slug>-b.webp
"""
import json
import os
import re
import sys
import time

from PIL import Image, ImageDraw

import scenes  # noqa: F401  (registers every scene)
from poses import SCENES
from scene import Studio

BACKDROP = ((250, 251, 253), (226, 231, 238))


def slug(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower().replace("cover:", "machine-").replace("_", "-")).strip("-")


def build(studio, sc, t):
    studio.main, studio.also = sc["main"], sc["also"]
    sc["fn"](studio, t)
    return studio


def points(sc):
    pts = []
    for t in (0.0, 1.0):
        d = build(Studio(dry=True), sc, t)
        pts += [p.reshape(-1, 3) for p in d.points]
    import numpy as np

    return np.concatenate(pts)


def backdrop(im):
    w, h = im.size
    bg = Image.new("RGB", (1, h))
    for y in range(h):
        k = (y / (h - 1)) ** 1.4
        bg.putpixel((0, y), tuple(round(a + (b - a) * k) for a, b in zip(*BACKDROP)))
    bg = bg.resize((w, h))
    bg.paste(im, (0, 0), im)
    return bg


def shot(sc, t, size, samples, path, pts):
    st = build(Studio(size[0], size[1], samples), sc, t)
    if sc["figure"]:
        st.finish(sc["az"], sc["el"], sc["margin"], sc["lens"], path, floor=False)
        return Image.open(path).convert("RGBA")
    st.finish(sc["az"], sc["el"], sc["margin"], sc["lens"], path, extra=pts)
    return backdrop(Image.open(path).convert("RGBA"))


def main():
    mode, out, *rest = sys.argv[1:]
    if mode == "index":
        with open(out, "w") as f:
            out_ = {}
            for n, sc in sorted(SCENES.items()):
                if not sc["figure"]:
                    grips = build(Studio(dry=True), sc, 1.0).grips
                    out_[slug(n)] = {"cover": "b" if sc["cover"] else "a", "grip": grips > 0}
            json.dump(out_, f, indent=1)
            f.write("\n")
        return
    shard = None
    if "--shard" in rest:
        i = rest.index("--shard")
        shard = tuple(int(x) for x in rest[i + 1].split("/"))
        del rest[i : i + 2]
    names = [n for n in SCENES if not rest or n in rest or slug(n) in rest]
    missing = [r for r in rest if r not in SCENES and r not in map(slug, SCENES)]
    if missing:
        sys.exit(f"unknown scenes: {missing}")
    if shard:
        names = names[shard[0] :: shard[1]]
    tmp = f"/tmp/render-{os.getpid()}.png"
    if mode == "preview":
        W, HH, cols = 330, 330, 6
        frames = [t for t in ((0.0, 1.0) if os.environ.get("BOTH", "1") == "1" else (None,))]
        cells = []
        for n in names:
            sc = SCENES[n]
            t0 = time.time()
            try:
                pts = points(sc)
                for t in frames[:1] if sc["figure"] else frames:
                    tt = float(sc["cover"]) if t is None else t
                    im = shot(sc, tt, (W, HH), 10, tmp, pts)
                    if sc["figure"]:
                        bg = Image.new("RGB", im.size, (19, 26, 35))
                        bg.paste(im, (0, 0), im)
                        im = bg
                    cells.append((n, tt, im))
                print(f"{n}: {time.time() - t0:.1f}s", flush=True)
            except Exception as e:  # noqa: BLE001
                import traceback

                traceback.print_exc()
                print("FAILED", n, e, flush=True)
        if len(frames) == 2:
            cols = 6
        rows = -(-len(cells) // cols)
        sheet = Image.new("RGB", (cols * W, rows * (HH + 16)), "white")
        d = ImageDraw.Draw(sheet)
        for i, (n, t, im) in enumerate(cells):
            x, y = (i % cols) * W, (i // cols) * (HH + 16)
            sheet.paste(im, (x, y))
            d.text((x + 4, y + HH + 2), f"{n} t={t:g}", fill="black")
        sheet.save(out, quality=88)
        return
    os.makedirs(out, exist_ok=True)
    for n in names:
        sc = SCENES[n]
        t0 = time.time()
        pts = points(sc)
        if sc["figure"]:
            shot(sc, 0.0, (560, 560), int(os.environ.get("SAMPLES", 96)), tmp, pts).save(f"{out}/{slug(n)}.webp", quality=84, method=6)
            print(f"{n}: {time.time() - t0:.0f}s", flush=True)
            continue
        for k, t in (("a", 0.0), ("b", 1.0)):
            shot(sc, t, (int(os.environ.get("SIZE", 840)),) * 2, int(os.environ.get("SAMPLES", 96)), tmp, pts).save(f"{out}/{slug(n)}-{k}.webp", quality=84, method=6)
        print(f"{n}: {time.time() - t0:.0f}s", flush=True)


if __name__ == "__main__":
    main()
