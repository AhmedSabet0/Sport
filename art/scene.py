"""Blender scene helpers for the machine renders: materials, gym parts, lights and camera."""
import math

import bpy
import numpy as np
from mathutils import Matrix, Vector

import human as H
import mesh as MS
import muscles as MU
from human import norm, rot, vec

RED = (0.56, 0.014, 0.012)
PINK = (0.66, 0.20, 0.14)
SKIN = (0.36, 0.385, 0.42)
TRUNK = (0.030, 0.036, 0.046)
BAND = (0.10, 0.11, 0.13)

PALETTE = {
    # name: (colour, metallic, roughness)
    "frame": ((0.055, 0.062, 0.074), 0.35, 0.42),
    "frame2": ((0.42, 0.45, 0.49), 0.75, 0.34),
    "steel": ((0.62, 0.64, 0.67), 1.0, 0.24),
    "pad": ((0.020, 0.022, 0.027), 0.0, 0.52),
    "grip": ((0.030, 0.42, 0.13), 0.0, 0.45),
    "rubber": ((0.028, 0.030, 0.034), 0.0, 0.70),
    "plate": ((0.036, 0.040, 0.047), 0.1, 0.46),
    "ring": ((0.50, 0.53, 0.57), 0.9, 0.30),
    "stack": ((0.115, 0.125, 0.145), 0.5, 0.38),
    "cable": ((0.012, 0.013, 0.016), 0.0, 0.5),
    "wood": ((0.46, 0.30, 0.16), 0.0, 0.6),
    "shoe": ((0.045, 0.052, 0.065), 0.0, 0.6),
    "sole": ((0.75, 0.77, 0.80), 0.0, 0.6),
    "screen": ((0.010, 0.016, 0.022), 0.0, 0.18),
    "lit": ((0.03, 0.55, 0.20), 0.0, 0.5),
    "blue": ((0.030, 0.15, 0.42), 0.0, 0.5),
    "band": ((0.75, 0.16, 0.03), 0.0, 0.55),
    "white": ((0.80, 0.82, 0.85), 0.0, 0.5),
}


_foot = MU.group("foot", "toes") > 0.5
_inside_shoe = _foot & (MS.HI_REST[:, 2] < 0.066)
BARE_QUADS = MS.HI_QUADS[~_inside_shoe[MS.HI_QUADS].all(axis=1)]


class Studio:
    def __init__(self, width=960, height=720, samples=64, dry=False):
        self.dry = dry
        self.grips = 0
        self.objs, self.points, self.mats = [], [], {}
        if dry:  # only collects points, to frame both positions of an exercise the same way
            return
        bpy.ops.wm.read_factory_settings(use_empty=True)
        import addon_utils

        addon_utils.enable("cycles", default_set=True)
        self.scene = s = bpy.context.scene
        s.render.engine = "CYCLES"
        c = s.cycles
        c.device, c.samples, c.use_denoising, c.denoiser = "CPU", samples, True, "OPENIMAGEDENOISE"
        c.use_adaptive_sampling, c.adaptive_threshold = True, 0.03
        c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces = 4, 2, 2, 0
        c.caustics_reflective = c.caustics_refractive = False
        s.render.resolution_x, s.render.resolution_y = width, height
        s.render.use_persistent_data = True
        s.view_settings.view_transform = "Standard"
        s.view_settings.look = "None"
        s.render.image_settings.file_format = "PNG"
        w = bpy.data.worlds.new("world")
        s.world = w
        w.use_nodes = True
        bg = w.node_tree.nodes["Background"]
        bg.inputs[0].default_value = (0.93, 0.95, 1.0, 1)
        bg.inputs[1].default_value = 0.50

    # -- materials ---------------------------------------------------------------------------------
    def mat(self, name):
        if name in self.mats:
            return self.mats[name]
        color, metal, rough = PALETTE[name]
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*color, 1)
        b.inputs["Metallic"].default_value = metal
        b.inputs["Roughness"].default_value = rough
        self.mats[name] = m
        return m

    def _skin(self):
        m = bpy.data.materials.new("body")
        m.use_nodes = True
        nt = m.node_tree
        b = nt.nodes["Principled BSDF"]
        a = nt.nodes.new("ShaderNodeAttribute")
        a.attribute_name = "paint"
        nt.links.new(a.outputs["Color"], b.inputs["Base Color"])
        b.inputs["Roughness"].default_value = 0.50
        b.inputs["Specular IOR Level"].default_value = 0.35
        return m

    # -- objects -----------------------------------------------------------------------------------
    def add(self, name, verts, faces, mat, smooth=True, bevel=0.0, segments=3):
        if self.dry:
            self.points.append(np.asarray(verts, float))
            return None
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(f) for f in faces])
        me.validate()
        if smooth:
            me.shade_smooth()
        ob = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(ob)
        me.materials.append(self.mat(mat))
        if bevel > 0:
            mod = ob.modifiers.new("bevel", "BEVEL")
            mod.width, mod.segments, mod.limit_method, mod.angle_limit = bevel, segments, "ANGLE", math.radians(40)
            mod.harden_normals = False
            wn = ob.modifiers.new("wn", "WEIGHTED_NORMAL")
            wn.keep_sharp = False
        self.objs.append(ob)
        self.points.append(np.asarray(verts, float))
        return ob

    def person(self, pose, primary=(), secondary=(), shoes=True):
        low, (R, O, P) = H.skin(pose)
        self.points.append(low[::25])
        joints = {}
        for nme, bone in (("shoulder", "uarm2"), ("elbow", "farm1"), ("wrist", "hand"), ("hip", "thigh2"), ("knee", "shin"), ("ankle", "foot")):
            for s in "LR":
                joints[f"{nme}.{s}"] = P[f"{bone}.{s}"]
        joints["chest"], joints["neck"], joints["head"], joints["pelvis"] = P["chest"], P["neck"], P["head"], P["pelvis"]
        self.R, self.J = R, joints
        if shoes:
            for s in "LR":
                self.shoe(R, O, P, s)
        if self.dry:
            return joints
        hi = MS.SUB @ low
        n = MS.hi_normals(hi)
        p1 = MU.mask(primary)
        p2 = np.clip(MU.mask(secondary) - p1, 0, 1)
        hi = hi + n * (0.0035 * p1 + 0.002 * p2)[:, None]
        col = np.tile(np.array(SKIN), (len(hi), 1))
        for m, c in ((MU.TRUNKS, TRUNK), (MU.WAISTBAND, BAND), (p2, PINK), (p1, RED)):
            col = col * (1 - m[:, None]) + np.array(c) * m[:, None]
        me = bpy.data.meshes.new("person")
        q = BARE_QUADS if shoes else MS.HI_QUADS
        me.vertices.add(len(hi))
        me.vertices.foreach_set("co", hi.astype("f").ravel())
        me.loops.add(q.size)
        me.loops.foreach_set("vertex_index", q.astype("i").ravel())
        me.polygons.add(len(q))
        me.polygons.foreach_set("loop_start", np.arange(0, q.size, 4, dtype="i"))
        me.update(calc_edges=True)
        me.shade_smooth()
        at = me.attributes.new("paint", "FLOAT_COLOR", "POINT")
        at.data.foreach_set("color", np.c_[col, np.ones(len(col))].astype("f").ravel())
        ob = bpy.data.objects.new("person", me)
        bpy.context.collection.objects.link(ob)
        me.materials.append(self._skin())
        self.objs.append(ob)
        return joints

    def shoe(self, R, O, P, s):
        """A simple trainer lofted around the foot, following the foot bone."""
        J = H.JOINT
        a, ball = J[f"ankle.{s}"], J[f"ball.{s}"]
        fwd = norm(H.perp(ball - a, H.Z))
        lat = np.cross(fwd, H.Z)
        L0, L1 = -0.075, 0.215
        prof = [(0.00, 0.026, 0.050), (0.06, 0.036, 0.085), (0.20, 0.041, 0.098), (0.36, 0.043, 0.098), (0.52, 0.048, 0.078), (0.68, 0.053, 0.062), (0.84, 0.050, 0.052), (0.95, 0.038, 0.042), (1.00, 0.020, 0.030)]
        side = 1 if s == "L" else -1

        def ring(t, w, h, z0, bulge):
            c = a + fwd * (L0 + (L1 - L0) * t)
            c = c + lat * (-side * 0.010 * math.sin(min(t, 1) * math.pi * 0.9))
            pts = []
            for k in range(20):
                an = 2 * math.pi * k / 20
                cx, cz = math.cos(an), math.sin(an)
                ex = abs(cx) ** 0.75 * np.sign(cx) * w
                ez = (abs(cz) ** 0.8 * np.sign(cz) * 0.5 + 0.5) * h
                pts.append(np.array([c[0], c[1], 0]) + lat * ex + vec(0, 0, z0 + ez))
            return pts

        for nm, mat, z0, hs, ws in (("upper", "shoe", -0.004, 1.0, 1.0), ("sole", "sole", -H.SOLE, 0.0, 1.08)):
            verts, faces = [], []
            rows = [ring(t, w * ws, h * hs + (0.0 if hs else 0.026), z0, 0) for t, w, h in prof]
            for r in rows:
                verts += r
            n = 20
            for i in range(len(rows) - 1):
                for k in range(n):
                    faces.append((i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k))
            faces.append(tuple(range(n))[::-1])
            faces.append(tuple(range((len(rows) - 1) * n, len(rows) * n)))
            V = np.array(verts)
            foot = (V - O[f"foot.{s}"]) @ R[f"foot.{s}"].T + P[f"foot.{s}"]
            toe = (V - O[f"toes.{s}"]) @ R[f"toes.{s}"].T + P[f"toes.{s}"]
            t = np.clip(((V - ball) @ fwd + 0.02) / 0.04, 0, 1)[:, None]
            ob = self.add(f"shoe-{nm}", foot * (1 - t) + toe * t, faces, mat)
            if ob is None:
                continue
            m = ob.modifiers.new("s", "SUBSURF")
            m.levels = m.render_levels = 1

    # -- basic shapes --------------------------------------------------------------------------------
    def box(self, center, size, mat="frame", R=None, bevel=0.006, segments=3):
        R = np.eye(3) if R is None else R
        sx, sy, sz = np.array(size) / 2
        v = [vec(center) + R @ vec(a * sx, b * sy, c * sz) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
        f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        return self.add("box", v, f, mat, bevel=min(bevel, min(size) * 0.45), segments=segments)

    def beam(self, a, b, w=0.06, h=None, mat="frame", up=(0, 0, 1), bevel=0.007, ext=0.0):
        """Rectangular tube from a to b."""
        a, b = vec(a), vec(b)
        d = norm(b - a)
        a, b = a - d * ext, b + d * ext
        u = vec(up)
        if abs(np.dot(norm(u), d)) > 0.98:
            u = vec(0, 1, 0) if abs(d[1]) < 0.9 else vec(1, 0, 0)
        z = norm(H.perp(u, d))
        x = np.cross(d, z)
        R = np.stack([x, d, z], 1)
        return self.box((a + b) / 2, (w, np.linalg.norm(b - a), h or w), mat, R, bevel)

    def path(self, pts, w=0.06, mat="frame", h=None):
        for a, b in zip(pts[:-1], pts[1:]):
            self.beam(a, b, w, h, mat, ext=w / 2 * 0.98)

    def tube(self, pts, r=0.014, mat="steel", n=14, closed=False, fillet=0.0):
        """Round bar through the points, with rounded corners."""
        P = [vec(p) for p in pts]
        if fillet > 0 and len(P) > 2:
            out = [P[0]]
            for a, b, c in zip(P[:-2], P[1:-1], P[2:]):
                f1 = min(fillet, np.linalg.norm(a - b) * 0.49)
                f2 = min(fillet, np.linalg.norm(c - b) * 0.49)
                s, e = b + norm(a - b) * f1, b + norm(c - b) * f2
                for t in np.linspace(0, 1, 9):
                    out.append((1 - t) ** 2 * s + 2 * t * (1 - t) * b + t * t * e)
            out.append(P[-1])
            P = out
        verts, faces = [], []
        prev = None
        for i, p in enumerate(P):
            t = norm((P[min(i + 1, len(P) - 1)] - p) + (p - P[max(i - 1, 0)]) if len(P) > 1 else H.Z)
            if prev is None:
                ref = vec(0, 0, 1) if abs(t[2]) < 0.9 else vec(1, 0, 0)
                u = norm(H.perp(ref, t))
            else:
                u = norm(H.perp(prev, t))
            prev = u
            v = np.cross(t, u)
            for k in range(n):
                an = 2 * math.pi * k / n
                verts.append(p + (u * math.cos(an) + v * math.sin(an)) * r)
        m = len(P)
        for i in range(m - 1):
            for k in range(n):
                faces.append((i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k))
        base = len(verts)
        verts += [P[0], P[-1]]
        for k in range(n):
            faces.append((base, (k + 1) % n, k))
            faces.append((base + 1, (m - 1) * n + k, (m - 1) * n + (k + 1) % n))
        ob = self.add("tube", verts, faces, mat)
        if ob is not None:
            ob.data.set_sharp_from_angle(angle=math.radians(50))
        return ob

    def cyl(self, a, b, r, mat="steel", n=48, bevel=0.004):
        a, b = vec(a), vec(b)
        t = norm(b - a)
        ref = vec(0, 0, 1) if abs(t[2]) < 0.9 else vec(1, 0, 0)
        u = norm(H.perp(ref, t))
        v = np.cross(t, u)
        ring = [(u * math.cos(2 * math.pi * k / n) + v * math.sin(2 * math.pi * k / n)) * r for k in range(n)]
        verts = [a + q for q in ring] + [b + q for q in ring]
        faces = [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
        return self.add("cyl", verts, faces, mat, bevel=min(bevel, r * 0.4, np.linalg.norm(b - a) * 0.4), segments=2)

    def ring(self, c, axis, R, r, mat="rubber", n=56, m=12, squash=1.0):
        axis = norm(axis)
        ref = vec(0, 0, 1) if abs(axis[2]) < 0.9 else vec(1, 0, 0)
        u = norm(H.perp(ref, axis))
        v = np.cross(axis, u)
        verts, faces = [], []
        for i in range(n):
            an = 2 * math.pi * i / n
            d = u * math.cos(an) + v * math.sin(an)
            for k in range(m):
                b = 2 * math.pi * k / m
                verts.append(vec(c) + d * (R + r * math.cos(b)) + axis * r * squash * math.sin(b))
        for i in range(n):
            for k in range(m):
                faces.append((i * m + k, ((i + 1) % n) * m + k, ((i + 1) % n) * m + (k + 1) % m, i * m + (k + 1) % m))
        return self.add("ring", verts, faces, mat)

    # -- gym parts -------------------------------------------------------------------------------------
    def pad(self, center, size, R=None, mat="pad", board=True):
        """Upholstered pad: size = (width, length, thickness); its face is local +Z."""
        R = np.eye(3) if R is None else R
        ob = self.box(center, size, mat, R, bevel=min(size[2] * 0.48, 0.032), segments=6)
        if board:
            self.box(vec(center) - R @ vec(0, 0, size[2] / 2 + 0.006), (size[0] * 0.86, size[1] * 0.9, 0.014), "frame", R, 0.004)
        return ob

    def pad_between(self, a, b, width, thick=0.07, face=(0, 0, 1), mat="pad"):
        """Pad whose FACE surface runs from a to b, facing `face`."""
        a, b = vec(a), vec(b)
        y = norm(b - a)
        z = norm(H.perp(vec(face), y))
        R = np.stack([np.cross(y, z), y, z], 1)
        self.pad((a + b) / 2 - z * thick / 2, (width, np.linalg.norm(b - a), thick), R, mat)
        return R

    def roller(self, a, b, r=0.055, mat="pad", core=True):
        """Foam roller pad on a steel axle."""
        a, b = vec(a), vec(b)
        self.cyl(a, b, r, mat, bevel=0.016)
        if core:
            d = norm(b - a)
            self.cyl(a - d * 0.012, b + d * 0.012, 0.014, "steel")

    def grip(self, a, b, r=0.017):
        """The part you hold: always green, so it is easy to spot."""
        self.grips += 1
        a, b = vec(a), vec(b)
        self.cyl(a, b, r, "grip", n=24, bevel=0.004)
        d = norm(b - a)
        for p, q in ((a, a - d * 0.006), (b, b + d * 0.006)):
            self.cyl(p, q, r * 1.12, "grip", n=24, bevel=0.002)

    def disc(self, c, axis, kg=20):
        """Weight plate centred at c."""
        r, t = {25: (0.225, 0.045), 20: (0.225, 0.036), 15: (0.20, 0.032), 10: (0.165, 0.028), 5: (0.125, 0.024), 2: (0.09, 0.02)}[kg]
        axis = norm(axis)
        c = vec(c)
        self.cyl(c - axis * t / 2, c + axis * t / 2, r, "plate", n=64, bevel=0.007)
        for s in (-1, 1):
            f = c + axis * s * t / 2
            self.ring(f, axis, r * 0.83, 0.0045, "ring", m=8)
            self.cyl(f, f + axis * s * 0.004, r * 0.30, "ring", bevel=0.002)
        return t

    def discs(self, start, axis, kgs=(20,)):
        """Plates loaded one after another from `start` outwards along axis."""
        axis = norm(axis)
        p = vec(start)
        for kg in kgs:
            t = {25: 0.045, 20: 0.036, 15: 0.032, 10: 0.028, 5: 0.024, 2: 0.02}[kg]
            self.disc(p + axis * t / 2, axis, kg)
            p = p + axis * (t + 0.003)
        return p

    def barbell(self, c, axis=(1, 0, 0), kgs=(20,), length=2.2, collar=0.655, clip=True):
        c, axis = vec(c), norm(axis)
        self.cyl(c - axis * collar, c + axis * collar, 0.0145, "steel", n=20)
        for s in (-1, 1):
            a = c + axis * s * collar
            self.cyl(a, a + axis * s * 0.02, 0.034, "steel")
            self.cyl(a + axis * s * 0.02, c + axis * s * length / 2, 0.025, "steel", n=28)
            e = self.discs(a + axis * s * 0.02, axis * s, kgs)
            if clip:
                self.cyl(e, e + axis * s * 0.022, 0.036, "frame")

    def ezbar(self, c, axis=(1, 0, 0), up=(0, 0, 1), kgs=(10,), w=0.36):
        """Zig-zag curl bar; `up` is the direction its waves point."""
        c, a, u = vec(c), norm(axis), norm(up)
        pts = [(-w - 0.16, 0), (-w + 0.02, 0), (-0.24, -0.028), (-0.10, 0.028), (0, 0.0), (0.10, 0.028), (0.24, -0.028), (w - 0.02, 0), (w + 0.16, 0)]
        self.tube([c + a * x + u * z for x, z in pts], 0.0145, "steel", fillet=0.03)
        for s in (-1, 1):
            p = c + a * s * (w + 0.06)
            self.cyl(p, p + a * s * 0.018, 0.032, "steel")
            self.cyl(p, p + a * s * 0.20, 0.024, "steel", n=28)
            e = self.discs(p + a * s * 0.018, a * s, kgs)
            self.cyl(e, e + a * s * 0.02, 0.034, "frame")

    def dumbbell(self, c, axis, size=1.0):
        c, a = vec(c), norm(axis)
        self.cyl(c - a * 0.062, c + a * 0.062, 0.0165, "steel", n=20)
        for s in (-1, 1):
            p = c + a * s * 0.062
            self.cyl(p, p + a * s * 0.016, 0.040 * size, "steel", n=32)
            q = p + a * s * 0.016
            self.cyl(q, q + a * s * 0.070 * size, 0.064 * size, "rubber", n=40, bevel=0.012)
            self.cyl(q + a * s * 0.070 * size, q + a * s * (0.070 * size + 0.003), 0.040 * size, "ring", n=32, bevel=0.001)

    def kettlebell(self, grip_c, axis, down=(0, 0, -1), size=1.0):
        g, a, d = vec(grip_c), norm(axis), norm(down)
        ball = g + d * 0.155 * size
        self.ball(ball, 0.098 * size, "rubber")
        self.tube([ball - d * 0.055 * size + a * 0.062 * size, g + d * 0.02 + a * 0.070 * size, g + a * 0.052 * size, g - a * 0.052 * size, g + d * 0.02 - a * 0.070 * size, ball - d * 0.055 * size - a * 0.062 * size], 0.0165 * size, "steel", fillet=0.035)
        self.cyl(ball + d * 0.088 * size, ball + d * 0.101 * size, 0.058 * size, "rubber")

    def ball(self, c, r, mat="blue", n=48, m=24):
        verts = [vec(c) + r * vec(math.sin(math.pi * i / m) * math.cos(2 * math.pi * k / n), math.sin(math.pi * i / m) * math.sin(2 * math.pi * k / n), math.cos(math.pi * i / m)) for i in range(1, m) for k in range(n)]
        verts += [vec(c) + vec(0, 0, r), vec(c) - vec(0, 0, r)]
        faces = [(i * n + k, (i + 1) * n + k, (i + 1) * n + (k + 1) % n, i * n + (k + 1) % n) for i in range(m - 2) for k in range(n)]
        t = len(verts) - 2
        faces += [(t, k, (k + 1) % n) for k in range(n)] + [(t + 1, (m - 2) * n + (k + 1) % n, (m - 2) * n + k) for k in range(n)]
        return self.add("ball", verts, faces, mat)

    def cable(self, *pts):
        self.tube(pts, 0.0042, "cable", n=8)

    def pulley(self, c, axis, r=0.05):
        axis = norm(axis)
        self.cyl(vec(c) - axis * 0.011, vec(c) + axis * 0.011, r, "rubber", n=36, bevel=0.004)
        self.cyl(vec(c) - axis * 0.018, vec(c) + axis * 0.018, r * 0.35, "steel", n=20, bevel=0.002)

    def stack(self, x, y, height=1.55, lifted=0.0, w=0.30, d=0.13, plates=15, used=6, face=(0, -1, 0), top=None, shroud=True, z0=0.0):
        """Weight stack tower standing at (x, y). `lifted` raises the used plates."""
        f = norm(face)
        lat = np.cross(f, H.Z)
        R = np.stack([lat, -f, H.Z], 1)
        base = vec(x, y, z0)
        self.box(base + vec(0, 0, 0.035), (w + 0.12, d + 0.12, 0.07), "frame", R)
        self.box(base + vec(0, 0, height), (w + 0.12, d + 0.09, 0.07), "frame", R)
        t = 0.036
        z = 0.10
        for i in range(plates):
            up = lifted if i >= plates - used else 0.0
            self.box(base + vec(0, 0, z + t / 2 + up), (w, d, t - 0.004), "stack", R, 0.003, 2)
            if i == plates - used:
                p = base + vec(0, 0, z + t / 2 + up) + f * (d / 2)
                self.cyl(p, p + f * 0.045, 0.009, "band", n=16)
            z += t
        topz = z + lifted
        self.box(base + vec(0, 0, topz + 0.022), (w * 0.5, d * 0.8, 0.045), "frame2", R, 0.005)
        for s in (-1, 1):
            g = base + lat * s * w * 0.32
            self.cyl(g + vec(0, 0, 0.06), g + vec(0, 0, height), 0.0105, "steel", n=16)
            q = base + lat * s * (w / 2 + 0.035)
            self.beam(q + vec(0, 0, 0.03), q + vec(0, 0, height), 0.05, 0.06, "frame", up=f)
        self.cable(base + vec(0, 0, topz + 0.04), base + vec(0, 0, height))
        return base + vec(0, 0, height)

    def foot_cap(self, p, w=0.07):
        self.box(vec(p[0], p[1], 0.012), (w + 0.02, w + 0.02, 0.024), "rubber")

    # -- camera, light, render -------------------------------------------------------------------------
    def light(self, loc, target, energy, size, color=(1, 1, 1)):
        l = bpy.data.lights.new("light", "AREA")
        l.energy, l.size, l.color = energy, size, color
        o = bpy.data.objects.new("light", l)
        bpy.context.collection.objects.link(o)
        o.location = tuple(loc)
        o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    def finish(self, az=35, el=12, margin=1.07, lens=70, path="/tmp/out.png", floor=True, focus=None, extra=None, power=(215, 45, 150)):
        """Frames everything from azimuth `az` (0 = in front of the person, + = towards their left)."""
        pts = np.concatenate([p.reshape(-1, 3) for p in self.points] + ([np.array(extra, float)] if extra is not None else []))
        lo, hi = pts.min(0), pts.max(0)
        mid = (lo + hi) / 2
        a, e = math.radians(az), math.radians(el)
        d = vec(math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))
        right = norm(np.cross(-d, H.Z))
        up = np.cross(right, -d)
        cam = bpy.data.cameras.new("cam")
        cam.lens = lens
        cam.sensor_width = 36
        W, HH = self.scene.render.resolution_x, self.scene.render.resolution_y
        tx = 18 / lens
        ty = tx * HH / W
        # exact fit: find the closest camera position that keeps every point inside the frame
        r, u, f = pts @ right, pts @ up, pts @ d
        cx = cy = None
        lo_d, hi_d = 0.5, 40.0
        for _ in range(40):
            dist = (lo_d + hi_d) / 2
            depth = dist - f
            if (depth <= 0.1).any():
                lo_d = dist
                continue
            x0, x1 = (r - tx * depth / margin).max(), (r + tx * depth / margin).min()
            y0, y1 = (u - ty * depth / margin).max(), (u + ty * depth / margin).min()
            if x0 <= x1 and y0 <= y1:
                hi_d, cx, cy = dist, (x0 + x1) / 2, (y0 + y1) / 2
            else:
                lo_d = dist
        pos = right * cx + up * cy + d * hi_d
        o = bpy.data.objects.new("cam", cam)
        bpy.context.collection.objects.link(o)
        o.matrix_world = Matrix(((right[0], up[0], d[0], pos[0]), (right[1], up[1], d[1], pos[1]), (right[2], up[2], d[2], pos[2]), (0, 0, 0, 1)))
        self.scene.camera = o
        size = float(np.linalg.norm(hi - lo))
        k = max(size / 2.6, 0.7)
        key = mid + (d * 2.6 - right * 2.4 + H.Z * 2.9) * k
        fill = mid + (d * 2.4 + right * 3.0 + H.Z * 0.8) * k
        rim = mid + (-d * 2.6 + right * 1.6 + H.Z * 2.6) * k
        self.light(key, mid, power[0] * k * k, 1.9 * k, (1.0, 0.98, 0.95))
        self.light(fill, mid, power[1] * k * k, 3.0 * k, (0.92, 0.96, 1.0))
        self.light(rim, mid, power[2] * k * k, 1.6 * k, (0.95, 0.98, 1.0))
        self.scene.render.film_transparent = True
        if floor:
            self._floor(mid, d)
        self.scene.render.filepath = path
        bpy.ops.render.render(write_still=True)

    def _floor(self, mid, d):
        """Seamless light studio: floor and backdrop share one emissive-lit colour."""
        me = bpy.data.meshes.new("floor")
        s = 30.0
        me.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [(0, 1, 2, 3)])
        ob = bpy.data.objects.new("floor", me)
        bpy.context.collection.objects.link(ob)
        ob.is_shadow_catcher = True
        self.scene.render.film_transparent = True
