"""Temporary: make candidate AI pictures (Pollinations, keyless) for the machines without a picture."""
import io
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

from PIL import Image

UA = "SportAI/0.6 (https://github.com/AhmedSabet0/Sport; machine pictures)"
PROMPTS = json.load(open("tools/ai-prompts.json"))
SEEDS = [int(s) for s in os.environ.get("SEEDS", "11,42").split(",")]
shard, of = int(sys.argv[1]), int(sys.argv[2])
keys = sorted(PROMPTS)[shard::of]
OUT = "ai-check"
os.makedirs(OUT, exist_ok=True)
log = []


def fetch(prompt, seed):
    params = urllib.parse.urlencode({"width": 1024, "height": 768, "seed": seed, "model": "flux", "nologo": "true", "private": "true", "enhance": "false"})
    url = "https://image.pollinations.ai/prompt/" + urllib.parse.quote(prompt, safe="") + "?" + params
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=180) as r:
                return r.read(), r.headers.get("content-type")
        except urllib.error.HTTPError as e:
            log.append(f"HTTP {e.code} attempt {attempt}")
            time.sleep(20 + attempt * 20)
        except Exception as e:  # noqa: BLE001
            log.append(f"{type(e).__name__} {e} attempt {attempt}")
            time.sleep(20)
    raise RuntimeError("failed")


for key in keys:
    prompt = PROMPTS[key]["prompt"]
    for seed in SEEDS:
        t = time.time()
        try:
            data, ctype = fetch(prompt, seed)
            im = Image.open(io.BytesIO(data)).convert("RGB")
            w, h = im.size
            im.thumbnail((960, 720))
            im.save(f"{OUT}/{key}-{seed}.jpg", quality=85)
            print(f"{key} seed {seed}: {w}x{h} {ctype} {time.time() - t:.0f}s", flush=True)
        except Exception as e:  # noqa: BLE001
            print(f"{key} seed {seed}: FAILED {e} {log[-3:]}", flush=True)
        time.sleep(max(0, 17 - (time.time() - t)))
