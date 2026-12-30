"""Muscle areas painted on the mannequin, computed once on the rest pose. Values are 0..1 per vertex."""
import numpy as np

import human as H
from mesh import HI_EYE, HI_REST, HI_WEIGHTS, hi_normals

V = HI_REST
N = hi_normals(V)
W = {b: HI_WEIGHTS[:, i] for i, b in enumerate(H.BONES)}
SIDE = np.where(V[:, 0] >= 0, 1.0, -1.0)
AX = np.abs(V[:, 0])


def group(*names):
    return sum(W[b] for b in H.BONES if b.split(".")[0] in names)


TORSO = np.clip(group("pelvis", "spine1", "spine2", "chest", "neck", "clav") * 1.6 - 0.15, 0, 1)
ARM = group("uarm1", "uarm2")
FARM = group("farm1", "farm2")
THIGH = group("thigh1", "thigh2")


def smooth(d, w):
    """1 inside (d < 0), falling to 0 over the width w."""
    t = np.clip(0.5 - d / w, 0, 1)
    return t * t * (3 - 2 * t)


def poly(u, v, pts, width=0.012):
    """Smooth mask of the points (u, v) inside a polygon."""
    p = np.array(pts, float)
    q = np.roll(p, -1, axis=0)
    P = np.stack([u, v], 1)
    d2 = np.full(len(P), 1e9)
    inside = np.zeros(len(P), bool)
    for a, b in zip(p, q):
        e = b - a
        w = P - a
        t = np.clip((w @ e) / (e @ e), 0, 1)
        d2 = np.minimum(d2, ((w - t[:, None] * e) ** 2).sum(1))
        cond = (a[1] > P[:, 1]) != (b[1] > P[:, 1])
        with np.errstate(divide="ignore", invalid="ignore"):
            x = (b[0] - a[0]) * (P[:, 1] - a[1]) / (b[1] - a[1]) + a[0]
        inside ^= cond & (P[:, 0] < x)
    d = np.sqrt(d2) * np.where(inside, -1, 1)
    return smooth(d, width)


def facing(direction, lo=0.05, hi=0.35):
    d = np.array(direction, float)
    n = N.copy()
    n[:, 0] *= SIDE
    return np.clip((n @ (d / np.linalg.norm(d)) - lo) / (hi - lo), 0, 1)


def limb(j0, j1, front):
    """Coordinates along (t) and around (degrees, 0 = front, + = outwards) a limb of the rest pose."""
    t, ang = np.zeros(len(V)), np.zeros(len(V))
    for s, sg in (("L", 1.0), ("R", -1.0)):
        a, b = H.JOINT[f"{j0}.{s}"], H.JOINT[f"{j1}.{s}"]
        ax = b - a
        L = np.linalg.norm(ax)
        ax = ax / L
        f = np.array(front, float) * [sg, 1, 1]
        f = H.norm(H.perp(f, ax))
        o = np.cross(ax, f)
        o = o if o[0] * sg > 0 or abs(o[0]) < 0.2 else -o
        if o[0] * sg < 0:
            o = -o
        m = SIDE == sg
        r = V[m] - a
        t[m] = r @ ax / L
        ang[m] = np.degrees(np.arctan2(r @ o, r @ f))
    return t, ang


def wrap(a):
    return (a + 180) % 360 - 180


at, aa = limb("shoulder", "elbow", (0, -1, 0))
ft, fa = limb("elbow", "wrist", (0, 0, -1))
tt, ta = limb("hip", "knee", (0, -1, 0))
st, sa = limb("knee", "ankle", (0, -1, 0))
x, y, z = AX, V[:, 1], V[:, 2]


def around(t, ang, centre, pts, k=1 / 260.0, width=0.03):
    """Polygon in (t, angle) space, with the angle scaled so widths are similar both ways."""
    return poly(t, wrap(ang - centre) * k, [(p[0], p[1] * k) for p in pts], width)


CHEST = poly(x, z, [(0.010, 1.470), (0.09, 1.500), (0.165, 1.485), (0.235, 1.435), (0.225, 1.395), (0.175, 1.345), (0.115, 1.315), (0.04, 1.318), (0.010, 1.345)]) * facing((0.1, -1, 0.1)) * np.clip(TORSO + ARM * 0.7, 0, 1)
rectus = poly(x, z, [(0.006, 1.305), (0.075, 1.290), (0.085, 1.20), (0.078, 1.08), (0.045, 0.985), (0.006, 0.965)], 0.010)
for cut in (1.245, 1.185, 1.120):
    rectus = rectus * (1 - 0.75 * np.exp(-(((z - cut - 0.06 * (x - 0.04)) / 0.006) ** 2)))
ABS = rectus * facing((0, -1, 0)) * TORSO
OBLIQUES = poly(x, z, [(0.098, 1.275), (0.16, 1.300), (0.20, 1.25), (0.20, 1.09), (0.15, 1.05), (0.10, 1.07)]) * facing((0.8, -0.7, 0), -0.1, 0.25) * TORSO
LATS = poly(x, z, [(0.012, 1.10), (0.035, 1.24), (0.085, 1.31), (0.165, 1.385), (0.225, 1.385), (0.21, 1.27), (0.165, 1.15), (0.10, 1.07), (0.03, 1.03)]) * facing((0.5, 1, 0), -0.15, 0.15) * np.clip(TORSO + ARM * 0.3, 0, 1)
TRAPS = poly(x, z, [(0.0, 1.66), (0.045, 1.60), (0.10, 1.535), (0.185, 1.505), (0.165, 1.462), (0.10, 1.425), (0.05, 1.33), (0.0, 1.23)]) * facing((0, 1, 0.5), -0.05, 0.25) * TORSO
RHOMBOIDS = poly(x, z, [(0.012, 1.44), (0.09, 1.43), (0.13, 1.405), (0.10, 1.33), (0.05, 1.29), (0.012, 1.26)]) * facing((0, 1, 0)) * TORSO
ERECTORS = poly(x, z, [(0.008, 1.24), (0.045, 1.25), (0.062, 1.13), (0.055, 1.03), (0.012, 0.985)]) * facing((0, 1, 0)) * TORSO
delt = around(at, aa, 90, [(-0.42, -100), (-0.42, 100), (0.02, 118), (0.20, 85), (0.44, 18), (0.47, 0), (0.44, -18), (0.20, -85), (0.02, -118)])
DELTS = delt * np.clip(ARM + group("clav") * 1.2, 0, 1) * np.clip((x - 0.135) / 0.03, 0, 1) * facing((1, 0, 0.55), -0.75, -0.35)
BICEPS = around(at, aa, 10, [(0.30, -20), (0.36, 42), (0.62, 58), (0.86, 46), (0.97, 14), (0.97, -14), (0.86, -52), (0.62, -62), (0.36, -50)]) * np.clip(ARM * 1.3, 0, 1)
TRICEPS = around(at, aa, 180, [(0.10, -10), (0.24, 62), (0.55, 74), (0.74, 56), (0.90, 14), (0.90, -14), (0.74, -60), (0.55, -80), (0.24, -66)]) * np.clip(ARM * 1.3, 0, 1)
FOREARMS = smooth(np.maximum(0.03 - ft, ft - 0.68), 0.12) * np.clip(FARM * 1.4 - 0.2, 0, 1)
quad = around(tt, ta, 8, [(0.12, -4), (0.16, 50), (0.45, 74), (0.80, 70), (0.93, 48), (0.90, 14), (0.89, -10), (0.97, -34), (0.92, -66), (0.70, -72), (0.42, -50), (0.18, -20)])
QUADS = quad * np.clip(THIGH * 1.5, 0, 1)
HAMS = around(tt, ta, 180, [(0.24, -8), (0.28, 50), (0.55, 62), (0.88, 52), (1.0, 34), (0.86, 6), (0.86, -6), (1.0, -34), (0.88, -54), (0.55, -62), (0.28, -50)]) * np.clip(THIGH * 1.5, 0, 1)
ADDUCTORS = around(tt, ta, -82, [(0.06, -30), (0.10, 34), (0.40, 34), (0.62, 6), (0.62, -8), (0.40, -34)]) * np.clip(THIGH * 1.5, 0, 1)
GLUTES = poly(x, z, [(0.010, 1.075), (0.05, 1.125), (0.115, 1.130), (0.175, 1.085), (0.205, 1.00), (0.190, 0.925), (0.12, 0.888), (0.03, 0.895), (0.010, 0.93)]) * facing((0.35, 1, 0), 0.0, 0.3)
CALVES = around(st, sa, 180, [(0.05, 0), (0.08, 52), (0.26, 82), (0.46, 70), (0.60, 26), (0.54, 0), (0.60, -26), (0.46, -70), (0.26, -82), (0.08, -52)]) * np.clip(group("shin") * 1.3, 0, 1)

AREAS = {
    "chest": CHEST,
    "back": np.maximum.reduce([LATS, TRAPS * 0.9, RHOMBOIDS]),
    "lats": LATS,
    "upper_back": np.maximum(TRAPS, RHOMBOIDS),
    "traps": TRAPS,
    "lower_back": ERECTORS,
    "shoulders": DELTS,
    "biceps": BICEPS,
    "triceps": TRICEPS,
    "forearms": FOREARMS,
    "abs": ABS,
    "obliques": OBLIQUES,
    "core": np.maximum(ABS, OBLIQUES),
    "quads": QUADS,
    "hamstrings": HAMS,
    "adductors": ADDUCTORS,
    "glutes": GLUTES,
    "calves": CALVES,
}
AREAS = {k: np.where(HI_EYE, 0, v) for k, v in AREAS.items()}

# Fitted trunks: painted as a darker area, muscles are painted over them.
TRUNKS = smooth(np.maximum(z - 1.045 - 0.02 * np.clip(y / 0.1, -1, 1), np.where(THIGH > 0.5, tt - 0.27, -1.0)), 0.006) * np.clip(1.4 * (group("pelvis", "spine1") + THIGH), 0, 1)
TRUNKS = np.where(z < 0.6, 0, TRUNKS)
WAISTBAND = TRUNKS * smooth(1.022 + 0.02 * np.clip(y / 0.1, -1, 1) - z, 0.006)


def mask(names):
    return np.maximum.reduce([AREAS[n] for n in names]) if names else np.zeros(len(V))
