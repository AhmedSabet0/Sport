"""Close-ups of each muscle group for the "What it works" pictures, one layer per head and level.

python muscle_maps.py check OUT.jpg VIEW    every head in its own colour, low quality
python muscle_maps.py final OUTDIR VIEW     <view>.webp, <view>--<head>-<1|2|3>.webp and its entry in spots.json
Set FINE to the entry of the view in the table below (as JSON) for a finer mesh there, and render one view per run.
"""
import json
import math
import os
import sys

import bpy
import numpy as np
from PIL import Image

import anatomy as A
import mesh as MS
import muscles as MU
from poses import *  # noqa: F401,F403
from scene import SKIN, Studio

LEVEL = {1: (0.90, 0.58, 0.035), 2: (0.85, 0.20, 0.012), 3: (0.50, 0.010, 0.010)}  # low, medium, high (linear)
SIZE = int(os.environ.get("SIZE", 720))
SAMPLES = int(os.environ.get("SAMPLES", 48))


def fist(x_, y_, z_, f, n, pole, grip="fist"):
    return Hand(vec(x_, y_, z_), f=vec(*f), n=vec(*n), pole=vec(*pole), grip=grip)


DOWN = fist(0.36, -0.04, 0.90, (0.1, -0.1, -1), (-1, 0, 0), (0.6, 1, 0.2), "relaxed")
AWAY = fist(0.60, -0.02, 1.02, (0.5, -0.1, -1), (-1, -0.2, 0), (0.4, 1, 0.1), "relaxed")
FLEX = fist(0.47, -0.10, 1.74, (-0.75, -0.05, 0.65), (-0.6, 0.1, -0.7), (1, 0.0, -0.25))
OFFER = fist(0.46, -0.30, 1.10, (0.25, -0.9, 0.15), (-0.1, 0.1, 1), (0.5, 1, -0.6), "relaxed")
BACKFLEX = fist(0.50, 0.16, 0.92, (0.3, 0.2, -1), (-0.2, 1, 0.0), (0.7, 0.8, 0.1))
SHOW_PALM = fist(0.36, -0.06, 0.90, (0, -0.05, -1), (0, -1, 0), (0.5, 1, 0.2), "relaxed")
SHOW_BACK = fist(-0.36, -0.06, 0.90, (0, -0.05, -1), (0, 1, 0), (-0.5, 1, 0.2), "relaxed")


def standing(left, right=None, stance=0.15, yaw=14):
    return Pose(hips=vec(0, 0, 1.0), head=0, left=left, right=right, left_foot=on_floor(stance, 0, 0, yaw))


VIEWS = {
    # name: (pose, azimuth, elevation, (x0, x1, z0, z1) that has to fit, heads shown)
    "chest": (standing(AWAY), 0, 4, (-0.36, 0.36, 1.18, 1.56), ["chest_upper", "chest_middle", "chest_lower", "delts_front"]),
    "back": (standing(AWAY), 180, 6, (-0.36, 0.36, 0.98, 1.66), ["traps_upper", "traps_middle", "traps_lower", "teres", "lats_upper", "lats_middle", "lats_lower", "lower_back", "delts_rear"]),
    "shoulders": (standing(DOWN), 68, 8, (0.02, 0.36, 1.18, 1.56), ["delts_front", "delts_side", "delts_rear"]),
    "biceps": (standing(OFFER), 30, 10, (0.16, 0.46, 1.08, 1.46), ["biceps_long", "biceps_short", "brachialis", "brachioradialis"]),
    "triceps": (standing(BACKFLEX), 146, 6, (0.18, 0.44, 1.14, 1.49), ["triceps_long", "triceps_lateral", "triceps_medial"]),
    "forearms": (standing(SHOW_PALM, SHOW_BACK), 0, 4, (-0.21, 0.21, 0.87, 1.27), ["forearm_inner", "forearm_outer", "brachioradialis"]),
    "abs": (standing(AWAY), 14, 4, (-0.24, 0.24, 0.96, 1.36), ["abs_upper", "abs_lower", "obliques"]),
    "quads": (standing(AWAY), 32, 4, (-0.25, 0.25, 0.48, 1.04), ["quads_middle", "quads_outer", "quads_inner", "adductors", "hip_flexors"]),
    "glutes": (standing(AWAY), 160, 6, (-0.27, 0.27, 0.46, 1.14), ["glutes_max", "glutes_side", "hams_outer", "hams_inner"]),
    "calves": (standing(AWAY), 168, 6, (-0.25, 0.25, 0.04, 0.54), ["calves_outer", "calves_inner", "soleus"]),
}
# Part of the rest pose that gets a finer mesh: |x| from-to, y from-to, z from-to (and 1 = only the left side).
FINE = {
    "chest": (0, 0.36, -1, 0.03, 1.27, 1.54),
    "back": (0, 0.36, -0.03, 1, 0.92, 1.60),
    "shoulders": (0.10, 0.44, -1, 1, 1.12, 1.56, 1),
    "biceps": (0.18, 0.60, -1, 1, 1.00, 1.47, 1),
    "triceps": (0.16, 0.56, -1, 1, 1.04, 1.50, 1),
    "forearms": (0.30, 0.68, -1, 1, 0.88, 1.32),
    "abs": (0, 0.22, -1, 0.05, 0.94, 1.32),
    "quads": (0, 0.30, -1, 0.06, 0.48, 1.06),
    "glutes": (0, 0.30, -0.04, 1, 0.46, 1.12),
    "calves": (0, 0.30, -1, 1, 0.08, 0.52),
}
RELIEF, ACROSS, ALONG, FIBRE, SEED = A.sculpt()
if "FINE" in os.environ:  # lines and relief need the finer mesh, so they fade towards its border
    box = json.loads(os.environ["FINE"])
    P = np.stack([MS.HI_REST[:, 0] if len(box) > 6 else np.abs(MS.HI_REST[:, 0]), MS.HI_REST[:, 1], MS.HI_REST[:, 2]], 1)
    lo = np.array([-9.0 if v in (0, -1) else v for v in box[:6:2]])
    hi = np.array([9.0 if v == 1 else v for v in box[1:6:2]])
    CLEAR = np.clip(np.minimum(P - lo, hi - P).min(1) / 0.02 - 0.2, 0, 1)
else:
    CLEAR = np.ones(len(RELIEF))
RELIEF, FIBRE = RELIEF * CLEAR, FIBRE * CLEAR


def material():
    m = bpy.data.materials.new("muscle")
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = 0.52
    b.inputs["Specular IOR Level"].default_value = 0.28

    def attr(name):
        n = nt.nodes.new("ShaderNodeAttribute")
        n.attribute_name = name
        return n

    paint, fib, mask = attr("paint"), attr("fib"), attr("fibre")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1.0
    noise.inputs["Detail"].default_value = 2.0
    nt.links.new(fib.outputs["Vector"], noise.inputs["Vector"])
    mul = nt.nodes.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    nt.links.new(noise.outputs[0], mul.inputs[0])
    nt.links.new(mask.outputs["Fac"], mul.inputs[1])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.55
    bump.inputs["Distance"].default_value = 0.0016
    nt.links.new(mul.outputs[0], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    nt.links.new(paint.outputs["Color"], b.inputs["Base Color"])
    return m


def flat():
    m = bpy.data.materials.new("flat")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.remove(nt.nodes["Principled BSDF"])
    e = nt.nodes.new("ShaderNodeEmission")
    a = nt.nodes.new("ShaderNodeAttribute")
    a.attribute_name = "paint"
    nt.links.new(a.outputs["Color"], e.inputs["Color"])
    nt.links.new(e.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    return m


class View:
    def __init__(self, name, size, samples):
        self.name = name
        pose, az, el, (x0, x1, z0, z1), self.heads = VIEWS[name]
        st = self.st = Studio(size, size, samples)
        low, (R, O, P) = H.skin(pose)
        hi = MS.SUB @ low
        hi = hi + MS.hi_normals(hi) * RELIEF[:, None]
        q = MS.HI_QUADS
        if name == "forearms":  # only the two arms, moved next to each other
            arm = MU.group("uarm1", "uarm2", "farm1", "farm2", "hand", *(f"f{a}{b}" for a in range(1, 6) for b in range(1, 4))) > 0.6
            q = q[arm[q].all(1)]
            side = np.where(MS.HI_REST[:, 0] > 0, 1, -1)
            hi[:, 0] -= side * 0.27
        me = self.me = bpy.data.meshes.new("body")
        me.vertices.add(len(hi))
        me.vertices.foreach_set("co", hi.astype("f").ravel())
        me.loops.add(q.size)
        me.loops.foreach_set("vertex_index", q.astype("i").ravel())
        me.polygons.add(len(q))
        me.polygons.foreach_set("loop_start", np.arange(0, q.size, 4, dtype="i"))
        me.update(calc_edges=True)
        me.shade_smooth()
        self.paint = me.attributes.new("paint", "FLOAT_COLOR", "POINT")
        me.attributes.new("fib", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", np.stack([ACROSS * 300, ALONG * 9, SEED], 1).astype("f").ravel())
        me.attributes.new("fibre", "FLOAT", "POINT").data.foreach_set("value", FIBRE.astype("f"))
        ob = bpy.data.objects.new("body", me)
        bpy.context.collection.objects.link(ob)
        self.looks = [material(), flat()]
        me.materials.append(self.looks[0])
        st.points = [np.array([[a, b, c] for a in (x0, x1) for b in (-0.03, 0.03) for c in (z0, z1)])]
        self.cam = (az, el)
        self.first = True
        self.pos = hi

    def colour(self, col):
        self.paint.data.foreach_set("color", np.c_[col, np.ones(len(col))].astype("f").ravel())
        self.me.update()

    def render(self, col, path="/tmp/mm-%d.png" % os.getpid()):
        self.colour(col)
        if self.first:
            self.st.finish(self.cam[0], self.cam[1], 1.0, 85, path, floor=False, power=(170, 60, 55))
            self.first = False
        else:
            self.st.scene.render.filepath = path
            bpy.ops.render.render(write_still=True)
        im = Image.open(path).convert("RGBA")
        if self.name == "forearms":  # the upper arms fade out
            a = np.array(im, float)
            rows = np.linspace(0, 1, im.height)
            a[..., 3] *= np.clip((rows - 0.02) / 0.16, 0, 1)[:, None]
            im = Image.fromarray(a.round().astype("uint8"), "RGBA")
        return im


    def masks(self):
        """Where each head is visible in the picture, 0..1."""
        s = self.st.scene
        self.me.materials[0] = self.looks[1]
        s.view_settings.view_transform = "Raw"
        s.cycles.use_denoising = False
        s.cycles.samples = 24
        s.render.image_settings.color_depth = "8"
        out = {}
        for i in range(0, len(self.heads), 3):
            part = self.heads[i : i + 3]
            col = np.zeros((len(self.pos), 3))
            for k, h in enumerate(part):
                col[:, k] = A.REGIONS[h]["core"]
            im = np.array(self.render(col), float) / 255
            for k, h in enumerate(part):
                out[h] = np.clip(im[..., k], 0, 1)
        return out


def spots(mask):
    """The middle of the largest visible patches (at most two), as fractions of the picture."""
    from scipy import ndimage

    lab, n = ndimage.label(mask)
    if not n:
        return []
    size = ndimage.sum(mask, lab, range(1, n + 1))
    keep = [i for i in np.argsort(-size)[:2] if size[i] > 0.0008 * mask.size and size[i] > 0.12 * size.max()]
    res = []
    for i in keep:
        d = ndimage.distance_transform_edt(np.pad(lab == i + 1, 1))[1:-1, 1:-1]
        r, c = np.unravel_index(d.argmax(), d.shape)
        res.append([round(float(c) / mask.shape[1], 3), round(float(r) / mask.shape[0], 3)])
    return sorted(res)


def skin():
    col = np.tile(np.array(SKIN) * 1.04, (len(RELIEF), 1))
    for m, c in ((MU.TRUNKS * 0, SKIN),):
        col = col * (1 - m[:, None]) + np.array(c) * m[:, None]
    return col * (1 - 0.32 * (1 - FIBRE) * np.clip(EDGE, 0, 1))[:, None]


# Slightly darker lines between neighbouring muscles.
EDGE = np.maximum.reduce([np.exp(-((r["d"] / 0.0030) ** 2)) * r["on"] for r in A.REGIONS.values()]) * CLEAR


def over(col, mask, c):
    return col * (1 - mask[:, None]) + np.array(c) * mask[:, None]


def main():
    mode, out, *names = sys.argv[1:]
    names = names or list(VIEWS)
    if mode == "check":
        wheel = [(0.55, 0.01, 0.01), (0.02, 0.25, 0.6), (0.05, 0.4, 0.05), (0.8, 0.45, 0.02), (0.35, 0.04, 0.5), (0.02, 0.45, 0.45), (0.7, 0.12, 0.3), (0.3, 0.2, 0.05), (0.85, 0.2, 0.01)]
        cells = []
        for n in names:
            v = View(n, 560, 10)
            base = skin()
            col = base
            for h, c in zip(v.heads, wheel):
                col = over(col, A.REGIONS[h]["mask"], c)
            for k in (base, col):
                im = v.render(k)
                bg = Image.new("RGB", im.size, (243, 245, 249))
                bg.paste(im, (0, 0), im)
                cells.append(bg)
            print(n, flush=True)
        cols = min(4, len(cells))
        sheet = Image.new("RGB", (cols * 560, -(-len(cells) // cols) * 560), "white")
        for i, im in enumerate(cells):
            sheet.paste(im, ((i % cols) * 560, (i // cols) * 560))
        sheet.save(out, quality=88)
        return
    if mode != "final":
        raise SystemExit("unknown mode")
    os.makedirs(out, exist_ok=True)
    for n in names:
        v = View(n, SIZE, SAMPLES)
        base = skin()
        v.render(base).save(f"{out}/{n}.webp", quality=86, method=6)
        painted = {}
        for level, c in LEVEL.items():
            col = base
            for h in v.heads:
                col = over(col, A.REGIONS[h]["mask"], c)
            painted[level] = v.render(col)
        areas = v.masks()
        points = {}
        for h in v.heads:
            a = areas[h]
            points[h] = spots(a > 0.5)
            for level, im in painted.items():
                alpha = np.minimum(np.array(im.getchannel("A"), float) / 255, a)
                layer = np.array(im)
                layer[..., 3] = (alpha * 255).round()
                layer[layer[..., 3] < 3] = 0
                Image.fromarray(layer, "RGBA").save(f"{out}/{n}--{h.replace('_', '-')}-{level}.webp", quality=84, method=6)
        table = json.load(open(f"{out}/spots.json")) if os.path.exists(f"{out}/spots.json") else {}
        table[n] = points
        rows = [' "%s": {\n%s\n }' % (k, ",\n".join(f'  "{p}": {json.dumps(s)}' for p, s in v.items())) for k, v in table.items()]
        open(f"{out}/spots.json", "w").write("{\n" + ",\n".join(rows) + "\n}\n")
        print(f"{n}: done", flush=True)


if __name__ == "__main__":
    main()
