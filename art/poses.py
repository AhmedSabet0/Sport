"""Small vocabulary shared by all scenes: body-relative points, common stands and gym furniture."""
import numpy as np

import human as H
from human import Foot, Hand, Pose, X, Y, Z, norm, on_floor, on_plate, perp, rot, vec

SEAT = 0.066  # hip joints above the seat surface
BACK = 0.088  # spine line in front of the backrest surface
FOREARM = 0.366  # elbow to the middle of the grip


def L(a, b, t):
    return (1 - t) * np.asarray(a, float) + t * np.asarray(b, float)


def up(p):
    return rot(X, p) @ Z


def fw(p):
    return rot(X, p) @ -Y


def tp(h, p, x=0.0, f=0.0, u=0.0):
    """Point relative to the torso: x sideways, f in front of it, u up the spine from the hips."""
    return vec(h) + x * X + f * fw(p) + u * up(p)


def lean(h, target):
    """Pelvis pitch so the spine points from the hips to the target (in the side view)."""
    d = vec(target) - vec(h)
    return float(np.degrees(np.arctan2(-d[1], d[2])))


def feet(x=0.13, y=0.0, yaw=8, z=0.0, pole=None):
    return on_floor(x, y, z, yaw, pole)


def neutral(forearm):
    """Thumb direction of a neutral (hammer) grip for a forearm direction in the side plane."""
    f = norm(forearm)
    return norm(np.cross(X, f))


def curl(elbow, deg, sup=True, x=None):
    """Hand of a curl: forearm raised by deg from hanging straight down."""
    a = np.radians(deg)
    d = vec(0, -np.sin(a), -np.cos(a))
    e = vec(elbow)
    at = e + d * FOREARM
    if x is not None:
        at[0] = x
    axis = vec(1, 0, 0) if sup is True else (vec(-1, 0, 0) if sup is False else norm(vec(0, -np.cos(a), np.sin(a))))
    return Hand(at, axis, pole=vec(0.25, 0.5, -1) if deg < 100 else vec(0.2, 0.25, -1))


def kneel(x, y, z=0.0, toe_down=False):
    """Shin lying on a surface at height z, knee at (x, y); used with hips above the knee."""
    return Foot(vec(x, y + 0.455, z + 0.075), vec(0, 1, -0.15), vec(0, 0.1, -1), vec(0, -0.4, -1))


def behind_head(pose, side=0.085, back=0.045, height=1.685):
    """Same pose with the fingertips at the sides of the head, elbows out."""
    R, O, P = H.solve(pose)
    at = P["head"] + R["head"] @ (vec(side + 0.03, back, height) - O["head"])
    f = R["head"] @ vec(-0.35, 0.75, 0.45)
    n = R["head"] @ vec(-1, -0.2, 0)
    e = R["chest"] @ vec(1, 0.35, 0.1)
    pose.left = Hand(at, f=f, n=n, pole=e, grip="relaxed")
    return pose


# -- furniture -----------------------------------------------------------------------------------------
def flat_bench(s, y0=-0.42, y1=0.72, z=0.45, w=0.28, x=0.0):
    s.pad((x, (y0 + y1) / 2, z - 0.035), (w, y1 - y0, 0.07))
    s.beam((x, y0 + 0.10, z - 0.10), (x, y1 - 0.10, z - 0.10), 0.06, 0.06)
    for y in (y0 + 0.14, y1 - 0.14):
        s.beam((x, y, 0.03), (x, y, z - 0.10), 0.06, 0.06, up=(0, 1, 0))
        s.beam((x - 0.23, y, 0.03), (x + 0.23, y, 0.03), 0.06, 0.055)
        s.foot_cap((x - 0.22, y)); s.foot_cap((x + 0.22, y))


def incline_bench(s, hinge, angle, seat=0.44, z=0.45, length=0.80, w=0.28, seat_tilt=6):
    """Adjustable bench. `hinge` = y of the seat/back joint, angle = backrest from horizontal; head towards +Y."""
    a = np.radians(angle)
    h = vec(0, hinge, z)
    d = vec(0, np.cos(a), np.sin(a))
    s.pad_between(h + d * 0.02, h + d * length, w, 0.07, face=(0, -np.sin(a), np.cos(a)))
    b = np.radians(seat_tilt)
    s.pad_between(h - vec(0, 0.02, 0), h + vec(0, -np.cos(b) * seat, np.sin(b) * seat), w + 0.02, 0.07)
    base_y0, base_y1 = hinge - 0.36, hinge + 0.62
    s.beam((0, base_y0, 0.05), (0, base_y1, 0.05), 0.07, 0.07)
    s.beam((0, hinge - 0.02, 0.05), (0, hinge - 0.02, z - 0.08), 0.07, 0.07, up=(0, 1, 0))
    m = h + d * length * 0.62 - vec(0, -np.sin(a), np.cos(a)) * 0.09
    s.beam((0, min(base_y1 - 0.08, m[1] + 0.05), 0.06), m, 0.05, 0.05, "frame2", up=(0, 1, 0.2))
    for y in (base_y0, base_y1):
        s.beam((-0.25, y, 0.035), (0.25, y, 0.035), 0.07, 0.06)
        s.foot_cap((-0.24, y)); s.foot_cap((0.24, y))


def incline_pose(hinge, angle, z=0.45, **kw):
    """Person lying back on incline_bench. Returns (hips, pitch)."""
    a = np.radians(angle)
    d = vec(0, np.cos(a), np.sin(a))
    n = vec(0, -np.sin(a), np.cos(a))
    return vec(0, hinge, z) + d * 0.10 + n * (BACK + 0.004) + (vec(0, 0, 0.0)), angle - 90


def rack_dumbbells(s, y=0.95, x0=-0.75, n=5, tiers=2):
    for k in range(tiers):
        z = 0.42 + 0.42 * k
        yy = y + 0.10 * k
        for dy in (-0.09, 0.09):
            s.beam((x0 - 0.12, yy + dy, z), (x0 + n * 0.32 - 0.10, yy + dy, z - 0.02 * np.sign(dy)), 0.035, 0.05)
        for i in range(n):
            s.dumbbell((x0 + 0.06 + i * 0.32, yy, z + 0.09), (0, 1, 0), 0.72 + 0.09 * i + 0.05 * (1 - k))
    for x in (x0 - 0.14, x0 + n * 0.32 - 0.08):
        s.beam((x, y - 0.05, 0.0), (x, y + 0.16, 0.42 * tiers + 0.12), 0.06, 0.06, up=(0, 1, 0))
        s.beam((x, y - 0.25, 0.035), (x, y + 0.32, 0.035), 0.07, 0.06)


def power_rack(s, y0=0.05, y1=1.05, w=1.18, h=2.25, hooks=None, back=True):
    xs = (-w / 2, w / 2)
    for x in xs:
        ys = (y0, y1) if back else (y1,)
        for y in ys:
            s.beam((x, y, 0.0), (x, y, h), 0.07, 0.07, up=(0, 1, 0))
            for k in range(14):
                s.cyl((x - np.sign(x) * 0.0355, y, 0.5 + k * 0.115), (x - np.sign(x) * 0.0375, y, 0.5 + k * 0.115), 0.011, "ring", n=12, bevel=0.0005)
        s.beam((x, y0 - (0 if back else -0.2), 0.04), (x, y1 + 0.1, 0.04), 0.07, 0.07)
        if back:
            s.beam((x, y0, h - 0.035), (x, y1, h - 0.035), 0.07, 0.07)
    s.beam((xs[0], y1, h - 0.035), (xs[1], y1, h - 0.035), 0.07, 0.07)
    s.beam((xs[0], y1, 0.20), (xs[1], y1, 0.20), 0.07, 0.07)
    if back:
        s.cyl((xs[0], y0, h - 0.02), (xs[1], y0, h - 0.02), 0.017, "steel")
    if hooks:
        hy, hz = hooks
        for x in xs:
            s.box((x, hy - 0.06, hz - 0.03), (0.075, 0.13, 0.03), "frame2")
            s.box((x, hy - 0.115, hz + 0.01), (0.075, 0.02, 0.07), "frame2")


def low_row_foot(s, y, z=0.22, x=0.13, tilt=30):
    n = norm(vec(0, np.cos(np.radians(tilt)), np.sin(np.radians(tilt))))
    R = np.stack([X, norm(np.cross(n, X)), n], 1)
    for sg in (-1, 1):
        s.box(vec(sg * x, y, z) - n * 0.012, (0.14, 0.27, 0.024), "rubber", R)
    s.beam((-x - 0.06, y - 0.02, z - 0.04), (x + 0.06, y - 0.02, z - 0.04), 0.05, 0.05)
    return n


# -- machine building blocks ---------------------------------------------------------------------------
def swing(p, pivot, deg):
    """Rotates p about the X axis through pivot (+ moves the front down, the top forwards)."""
    p, c = vec(p), vec(pivot)
    q = c + rot(X, deg) @ (p - c)
    q[0] = p[0]
    return q


def mx(p):
    return vec(-p[0], p[1], p[2])


def both(fn, *pts):
    """Calls fn for the left side and mirrored for the right side."""
    fn(1, *[vec(p) for p in pts])
    fn(-1, *[mx(p) for p in pts])


def seat(s, z=0.50, y0=0.10, y1=-0.33, w=0.40, tilt=0, post=True):
    b = np.radians(tilt)
    s.pad_between((0, y0, z), (0, y1, z + np.sin(b) * (y0 - y1)), w, 0.07)
    if post:
        s.beam((0, (y0 + y1) / 2, 0.05), (0, (y0 + y1) / 2, z - 0.08), 0.08, 0.08, up=(0, 1, 0))


def backrest(s, h, p, u0=0.08, u1=0.70, w=0.34, post=True, foot=None):
    a, b = tp(h, p, 0, -BACK, u0), tp(h, p, 0, -BACK, u1)
    s.pad_between(a, b, w, 0.075, face=fw(p))
    if post:
        m = tp(h, p, 0, -BACK - 0.11, (u0 + u1) / 2)
        yb = foot if foot is not None else m[1] + 0.10
        s.beam((0, yb, 0.05), m, 0.07, 0.07, up=(0, 1, 0))


def base(s, y0, y1, w=0.62, spine=True):
    if spine:
        s.beam((0, y0, 0.04), (0, y1, 0.04), 0.09, 0.08)
    for y in (y0, y1):
        s.beam((-w / 2, y, 0.035), (w / 2, y, 0.035), 0.08, 0.07)
        s.foot_cap((-w / 2 + 0.01, y)); s.foot_cap((w / 2 - 0.01, y))


SCENES = {}


def scene(name, main="", also="", az=38, el=12, cover=0, lens=70, margin=1.07, figure=False):
    """Registers a scene: an exercise name, 'cover:<catalog key>' (machine) or 'body:<muscle>' (figure=True)."""
    def deco(fn):
        if name in SCENES:
            raise ValueError(f"duplicate scene {name}")
        SCENES[name] = dict(fn=fn, main=main.split(), also=also.split(), az=az, el=el, cover=cover, lens=lens, margin=margin, figure=figure)
        return fn
    return deco
