"""One-time import of Everkinetic line drawings (CC BY-SA 4.0) into assets/machines.

Usage: python3 scripts/import-everkinetic.py <path-to-everkinetic-data-checkout>
Source: https://github.com/everkinetic/data (commit 446bb9a), drawings by Greg Priday / everkinetic.com.
Changes made: cropped to the drawing, padded to 4:3 on white, resized to 800x600, converted to greyscale.
"""
import json
import os
import sys

from PIL import Image

# catalog key -> (everkinetic exercise name, pose) ; pose: "relaxation" | "tension" | "web-1" | "web-2"
MAPPING = {
    "dumbbells": ("biceps-curl-with-dumbbell", "tension"),
    "barbell": ("barbell-dead-lifts", "relaxation"),
    "ez_bar": ("ez-bar-curl-with-barbell", "tension"),
    "adjustable_bench": ("incline-dumbbell-press", "relaxation"),
    "flat_bench": ("dumbbell-flys", "relaxation"),
    "preacher_bench": ("preacher-curl-with-barbell", "tension"),
    "ab_bench": ("decline-crunch", "relaxation"),
    "flat_bench_press": ("bench-press", "relaxation"),
    "incline_bench_press": ("incline-bench-press", "relaxation"),
    "decline_bench_press": ("decline-barbell-bench-press", "relaxation"),
    "smith_machine": ("smith-machine-squats", "relaxation"),
    "pullup_bar": ("pull-ups", "tension"),
    "dip_station": ("chest-dips", "tension"),
    "roman_chair": ("hyperextensions", "relaxation"),
    "floor": ("push-ups", "relaxation"),
    "cable_crossover": ("cable-crossover", "relaxation"),
    "lat_pulldown": ("wide-grip-lat-pull-down", "web-2"),
    "seated_cable_row": ("seated-cable-rows", "relaxation"),
    "chest_press_machine": ("machine-bench-press", "relaxation"),
    "pec_deck": ("butterfly-machine", "web-1"),
    "shoulder_press_machine": ("seated-shoulder-press-machine", "web-1"),
    "t_bar_row": ("t-bar-rows", "relaxation"),
    "biceps_curl_machine": ("biceps-curl-with-machine", "relaxation"),
    "triceps_machine": ("tricep-dips", "tension"),
    "overhead_triceps_machine": ("triceps-extensions-using-machine", "relaxation"),
    "incline_chest_press_machine": ("incline-chest-press", "web-1"),
    "decline_chest_press_machine": ("decline-chest-press", "relaxation"),
    "preacher_curl_machine": ("preacher-curl-with-machine", "relaxation"),
    "leg_press": ("leg-press", "relaxation"),
    "hack_squat": ("hack-squat-machine", "tension"),
    "leg_extension": ("leg-extensions", "relaxation"),
    "leg_curl_seated": ("seated-leg-curl", "relaxation"),
    "leg_curl_lying": ("lying-leg-curl-machine", "relaxation"),
    "hip_abductor": ("thigh-abductor", "relaxation"),
    "calf_raise": ("standing-calf-raises-using-machine", "relaxation"),
    "standing_leg_curl": ("standing-leg-curls", "relaxation"),
    "resistance_bands": ("squats-with-exercise-bands", "tension"),
    "stability_ball": ("stability-ball-abdominal-crunch", "relaxation"),
}

OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "machines")
W, H, MARGIN = 800, 600, 28


def source_path(root: str, by_name: dict, name: str, pose: str) -> str:
    if pose.startswith("web-"):
        return os.path.join(root, "src", "images-web", f"{name}-{pose[4:]}.png")
    return os.path.join(root, "dist", "png", f"{by_name[name]['id_num']}-{pose}.png")


def convert(src: str, dst: str) -> None:
    img = Image.open(src).convert("RGBA")
    white = Image.new("RGBA", img.size, (255, 255, 255, 255))
    white.alpha_composite(img)
    grey = white.convert("L")
    bbox = grey.point(lambda v: 255 if v < 200 else 0).getbbox() or (0, 0, grey.width, grey.height)
    grey = grey.crop(bbox)
    scale = min((W - 2 * MARGIN) / grey.width, (H - 2 * MARGIN) / grey.height)
    grey = grey.resize((max(1, round(grey.width * scale)), max(1, round(grey.height * scale))), Image.LANCZOS)
    canvas = Image.new("L", (W, H), 255)
    canvas.paste(grey, ((W - grey.width) // 2, (H - grey.height) // 2))
    canvas.save(dst, optimize=True)


def main() -> None:
    root = sys.argv[1]
    data = json.load(open(os.path.join(root, "exercises.json")))
    by_name = {}
    for item in data:
        by_name.setdefault(item["name"], item)
    os.makedirs(OUT, exist_ok=True)
    for key, (name, pose) in MAPPING.items():
        src = source_path(root, by_name, name, pose)
        convert(src, os.path.join(OUT, f"{key}.line.png"))
        print(f"{key:30} <- {name} ({pose})")


if __name__ == "__main__":
    main()
