"""Heads and parts of each muscle on the mannequin: outline, sculpted relief and direction of the fibres.

Everything is defined on the rest pose. Import with SUBDIV=3 set, the outlines need a fine mesh.
"""
import numpy as np

import human as H
import muscles as M
from muscles import V, facing, group, smooth, wrap, x, y, z

TORSO, ARM, FARM, THIGH = M.TORSO, M.ARM, M.FARM, M.THIGH
SHIN = np.clip(group("shin") * 1.5, 0, 1)

REGIONS = {}  # name -> dict(d=signed distance in metres (inside < 0), on=0..1 where it may show, across, along, h)


def outline(u, v, pts):
    """Signed distance from the points (u, v) to a closed polygon, negative inside."""
    p = np.array(pts, float)
    q = np.roll(p, -1, axis=0)
    d2 = np.full(len(u), 1e9)
    inside = np.zeros(len(u), bool)
    for a, b in zip(p, q):
        e = b - a
        wu, wv = u - a[0], v - a[1]
        t = np.clip((wu * e[0] + wv * e[1]) / max(e @ e, 1e-12), 0, 1)
        d2 = np.minimum(d2, (wu - t * e[0]) ** 2 + (wv - t * e[1]) ** 2)
        cond = (a[1] > v) != (b[1] > v)
        with np.errstate(divide="ignore", invalid="ignore"):
            xx = (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1]) + a[0]
        inside ^= cond & (u < xx)
    return np.sqrt(d2) * np.where(inside, -1, 1)


def curve(pts, n=6):
    """Closed Catmull-Rom curve through the points, so outlines are round like real muscles."""
    p = np.array(pts, float)
    out = []
    for i in range(len(p)):
        a, b, c, d = p[i - 1], p[i], p[(i + 1) % len(p)], p[(i + 2) % len(p)]
        for t in np.arange(n) / n:
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - 3 * c + d - a) * t**3))
    return np.array(out)


def region(name, u, v, pts, on, across, along, h=0.005, rounded=True, minus=()):
    """`pts` may be one outline or a list of outlines."""
    many = pts if isinstance(pts[0][0], (list, tuple)) else [pts]
    d = np.minimum.reduce([outline(u, v, curve(p) if rounded else p) for p in many])
    for other in minus:  # leaves the space of a neighbour that lies on top
        d = np.maximum(d, -REGIONS[other]["d"])
    REGIONS[name] = {"d": d, "on": np.clip(on, 0, 1), "across": across, "along": along, "h": h}


def fan(u, v, centre, r=0.16):
    """Fibres that all run to one point: returns (across, along)."""
    du, dv = u - centre[0], v - centre[1]
    return np.arctan2(dv, du) * r, np.hypot(du, dv)


def tube(t, ang, length, radius):
    """Unrolled limb: (around, along) in metres."""
    return np.radians(ang) * radius, t * length


# -- chest -----------------------------------------------------------------------------------------
on = facing((0.1, -1, 0.1), -0.1, 0.15) * np.clip(TORSO + ARM * 0.8, 0, 1)
ac, al = fan(x, z, (0.262, 1.418))
region("chest_upper", x, z, [(0.012, 1.468), (0.09, 1.500), (0.165, 1.488), (0.232, 1.440), (0.226, 1.428), (0.13, 1.434), (0.012, 1.430)], on, ac, al, 0.006)
region("chest_middle", x, z, [(0.012, 1.426), (0.13, 1.430), (0.224, 1.424), (0.222, 1.406), (0.13, 1.378), (0.012, 1.372)], on, ac, al, 0.008)
region("chest_lower", x, z, [(0.012, 1.368), (0.13, 1.374), (0.218, 1.402), (0.178, 1.345), (0.115, 1.314), (0.04, 1.316), (0.012, 1.340)], on, ac, al, 0.008)

# -- abdomen ---------------------------------------------------------------------------------------
on = facing((0, -1, 0), -0.05, 0.2) * TORSO
packs_u = [[(0.007, a), (0.068, a + 0.004), (0.074, (a + b) / 2), (0.066, b + 0.002), (0.007, b)] for a, b in ((1.300, 1.262), (1.255, 1.216), (1.209, 1.170))]
region("abs_upper", x, z, packs_u, on, x, z, 0.006)
region("abs_lower", x, z, [(0.007, 1.156), (0.066, 1.154), (0.072, 1.10), (0.055, 1.03), (0.030, 0.985), (0.007, 0.970)], on, x, z, 0.005)
region("obliques", x, z, [(0.088, 1.262), (0.125, 1.280), (0.160, 1.250), (0.175, 1.16), (0.175, 1.075), (0.135, 1.045), (0.088, 1.055), (0.084, 1.16)], facing((0.8, -0.7, 0), -0.1, 0.2) * TORSO, (x * 0.55 + z * 0.83), x * 0.83 - z * 0.55, 0.004)

# -- back ------------------------------------------------------------------------------------------
on = facing((0.25, 1, 0.25), -0.05, 0.2) * TORSO
ac, al = fan(x, z, (0.215, 1.500), 0.14)
region("traps_upper", x, z, [(0.006, 1.655), (0.036, 1.60), (0.085, 1.540), (0.160, 1.512), (0.158, 1.500), (0.085, 1.496), (0.006, 1.504)], on, x * 0.75 + z * 0.6, z, 0.006)
region("traps_middle", x, z, [(0.006, 1.499), (0.085, 1.491), (0.158, 1.494), (0.150, 1.466), (0.095, 1.436), (0.006, 1.426)], on, z, x, 0.006)
region("traps_lower", x, z, [(0.006, 1.421), (0.092, 1.430), (0.070, 1.375), (0.036, 1.300), (0.006, 1.235)], on, *fan(x, z, (0.13, 1.50), 0.16), 0.006)
region("teres", x, z, [(0.104, 1.432), (0.150, 1.460), (0.190, 1.448), (0.200, 1.405), (0.165, 1.385), (0.100, 1.335), (0.080, 1.365)], on, x * 0.7 - z * 0.7, x, 0.006)
on = facing((0.5, 1, 0), -0.25, 0.05) * np.clip(TORSO + ARM * 0.3, 0, 1)
ac, al = fan(x, z, (0.215, 1.420), 0.20)
region("lats_upper", x, z, [(0.208, 1.396), (0.165, 1.380), (0.098, 1.328), (0.052, 1.300), (0.020, 1.232), (0.050, 1.220), (0.115, 1.264), (0.204, 1.350)], on, ac, al, 0.006)
region("lats_middle", x, z, [(0.206, 1.346), (0.117, 1.259), (0.050, 1.215), (0.030, 1.205), (0.052, 1.146), (0.092, 1.158), (0.145, 1.212), (0.208, 1.306)], on, ac, al, 0.007)
region("lats_lower", x, z, [(0.212, 1.302), (0.149, 1.208), (0.095, 1.154), (0.055, 1.138), (0.074, 1.106), (0.110, 1.090), (0.152, 1.120), (0.196, 1.200)], on, ac, al, 0.007)
region("lower_back", x, z, [(0.008, 1.225), (0.022, 1.212), (0.046, 1.155), (0.070, 1.085), (0.062, 1.060), (0.036, 1.040), (0.008, 1.005)], facing((0, 1, 0), -0.05, 0.2) * TORSO, x, z, 0.006)

# -- shoulder --------------------------------------------------------------------------------------
LA = np.linalg.norm(H.JOINT["elbow.L"] - H.JOINT["shoulder.L"])
RA = 0.052
u, v = tube(M.at, wrap(M.aa - 90), LA, RA)
P = lambda pts: [(np.radians(a) * RA, t * LA) for t, a in pts]  # noqa: E731
on = np.clip((x - 0.135) / 0.015, 0, 1) * np.clip((z - 1.24) / 0.02, 0, 1)
ac, al = fan(u, v, (0.0, 0.62 * LA), 0.14)
region("delts_front", u, v, P([(-0.30, -88), (-0.28, -36), (0.0, -34), (0.26, -16), (0.46, -4), (0.36, -30), (0.18, -82), (0.0, -108)]), on, ac, al, 0.006)
region("delts_side", u, v, P([(-0.30, -30), (-0.30, 30), (0.0, 30), (0.26, 13), (0.47, 0), (0.26, -13), (0.0, -30)]), on, ac, al, 0.007)
region("delts_rear", u, v, P([(-0.28, 36), (-0.30, 88), (0.0, 112), (0.18, 84), (0.36, 30), (0.46, 4), (0.26, 16), (0.0, 34)]), on, ac, al, 0.006)

# -- upper arm -------------------------------------------------------------------------------------
u, v = tube(M.at, wrap(M.aa - 8), LA, RA)
on = np.clip((ARM + FARM) * 1.4, 0, 1)
region("biceps_long", u, v, P([(0.28, 2), (0.34, 34), (0.52, 50), (0.74, 48), (0.90, 22), (0.96, 4), (0.74, 1), (0.50, 1)]), on, u * (1 + 0.8 * (2 * M.at - 1.2) ** 2), v, 0.008)
region("biceps_short", u, v, P([(0.28, -4), (0.50, -4), (0.74, -4), (0.96, -1), (0.90, -26), (0.74, -50), (0.52, -52), (0.34, -38)]), on, u * (1 + 0.8 * (2 * M.at - 1.2) ** 2), v, 0.008)
region("brachialis", u, v, [P([(0.52, 58), (0.64, 78), (0.76, 82), (0.85, 64), (0.84, 46), (0.76, 50), (0.64, 56)]), P([(0.62, -58), (0.80, -56), (0.94, -34), (0.99, -44), (0.86, -72), (0.70, -74)])], on, u, v, 0.005)
u, v = tube(M.at, wrap(M.aa - 180), LA, RA)
region("triceps_long", u, v, P([(0.02, 14), (0.06, 50), (0.24, 72), (0.48, 76), (0.64, 58), (0.72, 28), (0.62, 8), (0.36, 0), (0.14, 0)]), np.clip((ARM - 0.42) / 0.10, 0, 1), u + v * 0.10, v, 0.008)
region("triceps_lateral", u, v, P([(0.16, -8), (0.22, -46), (0.42, -76), (0.60, -72), (0.72, -44), (0.70, -22), (0.56, -6), (0.36, -5)]), on, u - v * 0.35, v, 0.008)
region("triceps_medial", u, v, [P([(0.68, 62), (0.76, 34), (0.90, 22), (0.95, 34), (0.90, 62), (0.78, 82)]), P([(0.66, -72), (0.77, -46), (0.90, -26), (0.95, -36), (0.90, -58), (0.78, -78)])], on, u, v, 0.005)

# -- forearm ---------------------------------------------------------------------------------------
LF = np.linalg.norm(H.JOINT["wrist.L"] - H.JOINT["elbow.L"])
RF = 0.040
u, v = tube(M.ft, M.fa, LF, RF)
P = lambda pts: [(np.radians(a) * RF, t * LF) for t, a in pts]  # noqa: E731
on = np.clip(FARM * 1.5 - 0.1, 0, 1)
REG_F = dict(u=u, v=v, P=P, on=on)

# -- thigh -----------------------------------------------------------------------------------------
LT = np.linalg.norm(H.JOINT["knee.L"] - H.JOINT["hip.L"])
RT = 0.082
P = lambda pts: [(np.radians(a) * RT, t * LT) for t, a in pts]  # noqa: E731
u, v = tube(M.tt, M.ta, LT, RT)
on = np.clip(THIGH * 1.6, 0, 1)
sp = u - v * 0.06
region("quads_middle", u, v, P([(0.10, 14), (0.22, 32), (0.46, 34), (0.68, 26), (0.82, 12), (0.82, 0), (0.66, -10), (0.44, -14), (0.22, 0)]), on, (u - np.radians(8) * RT) * (1 + 0.6 * (2 * M.tt - 0.9) ** 2), v, 0.009)
region("quads_outer", u, v, P([(0.16, 48), (0.22, 82), (0.46, 96), (0.70, 84), (0.88, 50), (0.87, 32), (0.70, 32), (0.46, 40), (0.26, 40)]), on, u + v * 0.35, v, 0.008)
region("quads_inner", u, v, P([(0.44, -20), (0.66, -15), (0.84, -6), (0.92, -14), (0.97, -34), (0.92, -58), (0.80, -64), (0.64, -50)]), on, u - v * 0.55, v, 0.010)
region("adductors", u, v, P([(0.10, -36), (0.20, -26), (0.40, -32), (0.62, -58), (0.62, -78), (0.42, -112), (0.18, -118), (0.12, -84)]), on * np.clip((x - 0.008) / 0.008, 0, 1), u + v * 0.45, v, 0.006)
u, v = tube(M.tt, wrap(M.ta - 180), LT, RT)
region("hams_outer", u, v, P([(0.26, -4), (0.32, -44), (0.52, -58), (0.80, -56), (1.02, -46), (1.02, -34), (0.86, -14), (0.66, -4), (0.44, -3)]), on, u - v * 0.12, v, 0.008)
region("hams_inner", u, v, P([(0.26, 3), (0.44, 3), (0.66, 4), (0.86, 14), (1.02, 34), (1.02, 46), (0.80, 54), (0.52, 52), (0.32, 40)]), on, u + v * 0.12, v, 0.008)

# -- hips ------------------------------------------------------------------------------------------
on = facing((0.35, 1, 0), -0.1, 0.15) * np.clip(1.4 * (group("pelvis", "spine1") + THIGH), 0, 1)
region("glutes_max", x, z, [(0.012, 0.985), (0.034, 1.030), (0.075, 1.055), (0.115, 1.040), (0.155, 0.990), (0.182, 0.935), (0.170, 0.895), (0.130, 0.872), (0.080, 0.868), (0.030, 0.885), (0.012, 0.92)], on, x * 0.62 + z * 0.78, x * 0.78 - z * 0.62, 0.006)
HANG = np.degrees(np.arctan2(x, -(y - 0.01)))  # around the hips: 0 front, 90 side, 180 back
region("glutes_side", np.radians(HANG) * 0.15, z, [(np.radians(a) * 0.15, b) for a, b in [(76, 1.045), (92, 1.078), (118, 1.082), (142, 1.074), (147, 1.050), (130, 0.985), (112, 0.930), (94, 0.930), (80, 0.985)]], np.clip(1.4 * (group("pelvis", "spine1") + THIGH), 0, 1), *fan(np.radians(HANG) * 0.15, z, (np.radians(100) * 0.15, 0.90), 0.13), 0.006, minus=["glutes_max", "lower_back"])
region("hip_flexors", x, z, [(0.060, 1.010), (0.115, 1.040), (0.140, 1.010), (0.128, 0.955), (0.100, 0.900), (0.082, 0.905), (0.070, 0.955)], facing((0.2, -1, 0), -0.05, 0.2) * np.clip(1.4 * (group("pelvis", "spine1") + THIGH), 0, 1), x + z * 0.2, z, 0.004)

# -- lower leg -------------------------------------------------------------------------------------
LS = np.linalg.norm(H.JOINT["ankle.L"] - H.JOINT["knee.L"])
RS = 0.054
P = lambda pts: [(np.radians(a) * RS, t * LS) for t, a in pts]  # noqa: E731
u, v = tube(M.st, wrap(M.sa - 180), LS, RS)
region("calves_outer", u, v, P([(0.02, -8), (0.08, -46), (0.24, -80), (0.40, -72), (0.50, -40), (0.52, -10), (0.36, -3), (0.16, -3)]), SHIN, u, v, 0.009)
region("calves_inner", u, v, P([(0.02, 8), (0.16, 3), (0.36, 3), (0.54, 6), (0.58, 28), (0.50, 62), (0.34, 86), (0.18, 74), (0.06, 44)]), SHIN, u, v, 0.010)
region("soleus", u, v, P([(0.36, -84), (0.48, -56), (0.55, -14), (0.60, 14), (0.60, 40), (0.50, 78), (0.44, 96), (0.60, 82), (0.78, 40), (0.84, 0), (0.78, -40), (0.60, -76)]), SHIN, u, v, 0.005, minus=["calves_outer", "calves_inner"])


def forearm():
    """Angles of the rest pose: thumb side -129, palm -38, back of the hand 142."""
    v, on = REG_F["v"], REG_F["on"]
    PF = REG_F["P"]
    u = tube(M.ft, wrap(M.fa + 129), LF, RF)[0]
    region("brachioradialis", u, v, PF([(-0.22, -50), (-0.10, -24), (0.10, -4), (0.32, 12), (0.56, 14), (0.72, 6), (0.72, -6), (0.52, -22), (0.26, -34), (0.06, -42), (-0.10, -46), (-0.19, -52)]), np.clip(on + np.clip(ARM * 1.5, 0, 1), 0, 1), u - v * 0.15, v, 0.007)
    u = tube(M.ft, wrap(M.fa + 38), LF, RF)[0]
    region("forearm_inner", u, v, PF([(0.10, -58), (0.02, -20), (0.02, 24), (0.12, 66), (0.34, 80), (0.60, 56), (0.74, 18), (0.74, -20), (0.56, -58), (0.32, -68)]), on, u + v * 0.12, v, 0.007)
    u = tube(M.ft, wrap(M.fa - 142), LF, RF)[0]
    region("forearm_outer", u, v, PF([(0.02, 4), (0.08, -40), (0.20, -74), (0.38, -80), (0.60, -52), (0.74, -18), (0.74, 22), (0.58, 50), (0.36, 52), (0.18, 38), (0.06, 18)]), on, u, v, 0.006)


forearm()

REGIONS["brachialis"]["d"] = np.maximum(REGIONS["brachialis"]["d"], -REGIONS["brachioradialis"]["d"] * (M.ft > -0.3))
for name in ("triceps_medial", "biceps_long"):
    REGIONS["brachioradialis"]["d"] = np.maximum(REGIONS["brachioradialis"]["d"], np.where(REGIONS[name]["on"] > 0.3, -REGIONS[name]["d"], -1))
REGIONS["triceps_lateral"]["d"] = np.maximum(REGIONS["triceps_lateral"]["d"], -REGIONS["delts_rear"]["d"])
# it wraps around the outside of the elbow, never around the back of the arm
REGIONS["brachioradialis"]["on"] = REGIONS["brachioradialis"]["on"] * np.where(M.at < 1.0, np.clip((np.abs(wrap(M.aa - 180)) - 74) / 8, 0, 1), 1)
GAP = 0.0010
for r in REGIONS.values():
    r["mask"] = smooth(r["d"] + GAP, 0.0042) * np.where(M.HI_EYE, 0, r["on"])
    r["core"] = smooth(r["d"] - 0.0010, 0.0034) * r["on"]
    inside = np.clip(-r["d"] - GAP, 0, None)
    r["relief"] = r["h"] * (1 - np.exp(-inside / 0.010)) * r["on"]


def sculpt():
    """Relief of all muscles together, plus fibre coordinates and where fibres show."""
    n = len(V)
    relief, across, along, fibre, seed = (np.zeros(n) for _ in range(5))
    for i, r in enumerate(REGIONS.values()):
        relief = np.maximum(relief, r["relief"])
        m = r["mask"] > fibre
        across[m], along[m], seed[m] = r["across"][m], r["along"][m], i * 3.7
        fibre = np.maximum(fibre, r["mask"])
    return relief, across, along, fibre, seed
