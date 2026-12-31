"""Smith machine, landmine, leg machines, cardio and accessories."""
from poses import *  # noqa: F401,F403
from scenes_free import bridge, cross_bench, fixed_bar, hinge, mat, on_back, plank_line, squat, walk, deadlift  # noqa: F401
from scenes_upper import base, seat, side_stack, straight_bar  # noqa: F401

STAND = vec(0, 0, 1.005)
SEATED = vec(0, 0, 0.50 + SEAT)
ANK = H.ANKLE


# -- Smith machine ---------------------------------------------------------------------------------------------
def smith(s, bar, y=0.02, w=1.16, h=2.22, kgs=(20,)):
    """Barbell fixed on two vertical guide rods inside a frame."""
    b = vec(bar)
    for sg in (-1, 1):
        x = sg * w / 2
        s.cyl((x, b[1], 0.06), (x, b[1], h - 0.03), 0.016, "steel")
        s.beam((x, b[1] + 0.62, 0.0), (x, b[1] + 0.62, h), 0.08, 0.08, up=(0, 1, 0))
        s.beam((x, b[1] - 0.42, 0.04), (x, b[1] + 0.72, 0.04), 0.08, 0.08)
        s.beam((x, b[1] - 0.04, h - 0.04), (x, b[1] + 0.62, h - 0.04), 0.08, 0.08)
        s.box((x, b[1], b[2]), (0.07, 0.08, 0.13), "frame2")
        for k in range(9):
            s.cyl((x, b[1] + 0.58, 0.45 + 0.16 * k), (x, b[1] + 0.54, 0.45 + 0.16 * k), 0.009, "steel", n=12)
        s.cyl((x + sg * 0.02, b[1], b[2]), (x + sg * 0.32, b[1], b[2]), 0.025, "steel")
        s.discs((x + sg * 0.05, b[1], b[2]), (sg, 0, 0), kgs)
    s.cyl((-w / 2, b[1], b[2]), (w / 2, b[1], b[2]), 0.0145, "steel")
    s.beam((-w / 2, b[1] + 0.62, h - 0.04), (w / 2, b[1] + 0.62, h - 0.04), 0.08, 0.08)
    s.beam((-w / 2, b[1] + 0.62, 0.14), (w / 2, b[1] + 0.62, 0.14), 0.08, 0.08)


@scene("Smith Machine Squat", "quads glutes", "hamstrings", az=38, el=7, cover=1)
def _(s, t):
    c = L((0, 0.09, 1.505), (0, 0.09, 1.02), t)
    p = 14 * t
    h = c - (tp((0, 0, 0), p, 0, -0.095, 0.505))
    s.person(Pose(hips=h, pitch=p, head=0, left=Hand(c + vec(0.38, 0, 0), vec(-1, 0, 0), pole=vec(0.35, 0.8, -1)), left_foot=on_floor(0.19, -0.22 * 1.0, 0, 18, (0.4, -1, 0.25))), s.main, s.also)
    smith(s, c)


@scene("Smith Machine Shoulder Press", "shoulders", "triceps", az=38, el=7)
def _(s, t):
    h = vec(0, 0.10, 0.45 + BACK + 0.0)
    h, p = incline_pose(0.10, 80)
    c = vec(0, h[1] - 0.10, L(1.10, 1.60, t))
    s.person(Pose(hips=h, pitch=p, left=Hand(c + vec(0.36, 0, 0), vec(-1, 0, 0), pole=vec(1, -0.3, -1)), left_foot=feet(0.24, -0.38, 14, pole=(0.3, -1, 0.6))), s.main, s.also)
    smith(s, c)
    incline_bench(s, 0.10, 80)


@scene("Smith Machine Incline Press", "chest", "shoulders triceps", az=42, el=9)
def _(s, t):
    h, p = incline_pose(-0.16, 36)
    c = vec(0, h[1] + 0.33, L(1.00, 1.42, t))
    s.person(Pose(hips=h, pitch=p, left=Hand(c + vec(0.38, 0, 0), vec(-1, 0, 0), pole=vec(1, -0.3, -1)), left_foot=feet(0.25, -0.70, 14, pole=(0.3, -1, 0.6))), s.main, s.also)
    smith(s, c)
    incline_bench(s, -0.16, 36)


@scene("Smith Machine Hip Thrust", "glutes", "hamstrings", az=60, el=10, cover=1)
def _(s, t):
    h, p = bridge(t)
    h = vec(0, 0.02, h[2])
    p = lean(h, (0, 0.47, 0.52))
    c = vec(0, -0.03, h[2] + 0.145)
    s.person(Pose(hips=h, pitch=p, flex=8 * t, head=L(-30, -62, t), left=Hand(c + vec(0.33, 0, 0), vec(-1, 0, 0), pole=vec(1, 0.6, -0.1)), left_foot=feet(0.17, -0.50, pole=(0.15, -0.3, 1))), s.main, s.also)
    s.cyl(c - vec(0.17, 0, 0), c + vec(0.17, 0, 0), 0.045, "rubber")
    smith(s, c)
    cross_bench(s, w=0.96)


# -- landmine ------------------------------------------------------------------------------------------------------
def landmine(s, tip, foot=(0, -1.75, 0.10), length=2.1, kgs=(15,)):
    """Barbell with one end in a floor pivot; tip = the sleeve end in the hands."""
    a, b = vec(foot), vec(tip)
    d = norm(b - a)
    s.cyl(a, b - d * 0.30, 0.0145, "steel")
    s.cyl(b - d * 0.30, b + d * 0.05, 0.025, "steel")
    s.cyl(b - d * 0.32, b - d * 0.30, 0.038, "steel")
    s.discs(b - d * 0.29, d, kgs)
    s.cyl(a - d * 0.05, a + d * 0.22, 0.030, "frame2")
    s.cyl((a[0], a[1], 0.02), (a[0], a[1], 0.10), 0.04, "frame")
    s.box((a[0], a[1], 0.012), (0.34, 0.34, 0.024), "frame")


@scene("Landmine Press", "shoulders chest", "triceps", az=52, el=8, cover=1)
def _(s, t):
    tip = L((0.17, -0.24, 1.30), (0.10, -0.58, 1.72), t)
    d = norm(vec(tip) - vec(0, -1.95, 0.1))
    s.person(Pose(hips=vec(0, 0.02, 0.985), pitch=L(4, 14, t), head=0, left=Hand(tip, d, pole=vec(0.5, 0.3, -1), grip="thick"),
                  right=Hand(vec(-0.24, -0.10, 0.98), f=vec(0.5, -0.6, -0.3), n=vec(0.7, 0.5, 0), pole=vec(-1, 0.6, 0), grip="relaxed"),
                  left_foot=on_floor(0.13, 0.26, 0, 8), right_foot=on_floor(0.13, -0.24, 0, 4).mirrored()), s.main, s.also)
    landmine(s, tip, (0, -1.95, 0.10))


@scene("Landmine Row", "lats upper_back", "biceps lower_back", az=58, el=9, cover=1)
def _(s, t):
    """Straddling the bar, pivot behind, plates in front."""
    pv = vec(0, 1.35, 0.10)
    a = np.radians(L(13.5, 25.5, t))
    d = vec(0, -np.cos(a), np.sin(a))
    g = pv + d * 1.62
    h = vec(0, 0.22, 0.92)
    s.person(Pose(hips=h, pitch=58, head=32, left=Hand(g + vec(0.065, 0, 0.055), vec(0, -1, 0.1), pole=vec(0.5, 1, 0.5)), left_foot=feet(0.24, 0.02, 10)), s.main, s.also)
    e = pv + d * 2.02
    s.cyl(pv, e - d * 0.26, 0.0145, "steel")
    s.cyl(e - d * 0.26, e + d * 0.08, 0.025, "steel")
    s.discs(e - d * 0.25, d, (20, 10))
    s.cyl(pv, pv + d * 0.22, 0.030, "frame2")
    s.cyl((0, pv[1], 0.02), (0, pv[1], 0.10), 0.04, "frame")
    s.box((0, pv[1], 0.012), (0.34, 0.34, 0.024), "frame")
    for sg in (-1, 1):
        q = g + vec(sg * 0.065, 0, 0.055)
        s.grip(q + vec(0, -0.06, 0.012), q + vec(0, 0.06, -0.012))
    s.tube([g + vec(-0.065, -0.07, 0.065), g + vec(0, -0.07, -0.02), g + vec(0.065, -0.07, 0.065)], 0.008, "steel")
    s.tube([g + vec(-0.065, 0.07, 0.04), g + vec(0, 0.07, -0.03), g + vec(0.065, 0.07, 0.04)], 0.008, "steel")


@scene("Landmine Squat", "quads glutes", "core", az=48, el=8, cover=1)
def _(s, t):
    h, p, ft = squat(t, (0, 0.24, 0.50), 18)
    tip = tp(h, p, 0, 0.27, 0.36)
    s.person(Pose(hips=h, pitch=p, left=Hand(tip + vec(0.035, 0.01, -0.02), vec(0, 0.35, 1), f=vec(-0.4, -1, 0.1), pole=vec(0.4, -0.2, -1), grip="thick"), left_foot=ft), s.main, s.also)
    landmine(s, tip, (0, -1.85, 0.10))


# -- trap bar ---------------------------------------------------------------------------------------------------------
def trap_bar(s, c, kgs=(20, 20)):
    c = vec(c)
    pts = [(0.42, 0.0), (0.30, 0.34), (-0.30, 0.34), (-0.42, 0.0), (-0.30, -0.34), (0.30, -0.34), (0.42, 0.0)]
    s.tube([c + vec(x, y, 0) for x, y in pts], 0.017, "steel", fillet=0.05)
    for sg in (-1, 1):
        s.tube([c + vec(sg * 0.32, 0.27, 0), c + vec(sg * 0.32, 0.20, 0.0), c + vec(sg * 0.32, -0.20, 0.0), c + vec(sg * 0.32, -0.27, 0)], 0.015, "steel")
        s.grip(c + vec(sg * 0.32, -0.075, 0), c + vec(sg * 0.32, 0.075, 0))
        a = c + vec(sg * 0.42, 0, 0)
        s.cyl(a - vec(sg * 0.02, 0, 0), a + vec(sg * 0.40, 0, 0), 0.025, "steel")
        s.discs(a + vec(sg * 0.03, 0, 0), (sg, 0, 0), kgs)


@scene("Trap Bar Deadlift", "quads glutes", "hamstrings traps", az=46, el=11)
def _(s, t):
    h, p = L((0, 0.27, 0.62), STAND, t), L(38, 0, t)
    c = L((0, -0.05, 0.225), (0, -0.03, 0.855), t)
    s.person(Pose(hips=h, pitch=p, head=p * 0.4, left=Hand(c + vec(0.32, 0, 0), vec(0, -1, 0), pole=vec(0.4, 1, 0)), left_foot=feet(0.13)), s.main, s.also)
    trap_bar(s, c)


@scene("Trap Bar Farmer Carry", "forearms traps", "core", az=36, el=8)
def _(s, t):
    l, r = walk(t)
    c = vec(0, -0.03, 0.845)
    s.person(Pose(hips=vec(0, 0, 0.985), pitch=2, left=Hand(c + vec(0.32, 0, 0), vec(0, -1, 0), pole=vec(0.4, 1, 0)), left_foot=l, right_foot=r), s.main, s.also)
    trap_bar(s, c)


@scene("Trap Bar Shrug", "traps", "forearms", az=146, el=9, cover=1)
def _(s, t):
    c = vec(0, -0.03, 0.855 + 0.075 * t)
    s.person(Pose(hips=STAND, left=Hand(c + vec(0.32, 0, 0), vec(0, -1, 0), pole=vec(0.4, 1, 0), shrug=30 * t), left_foot=feet(0.13)), s.main, s.also)
    trap_bar(s, c)


# -- roman chair and GHD --------------------------------------------------------------------------------------------------
def roman(s, t, glute):
    a = np.radians(45)
    leg = vec(0, -np.sin(a), np.cos(a))  # ankles to hips, leaning forwards
    n = vec(0, np.cos(a), np.sin(a))     # out of the back of the body
    ank = vec(0, 0.46, 0.42)
    h = ank + leg * 0.90
    p = L(118, 47, t)
    s.person(Pose(hips=h, pitch=p, flex=L(20 if not glute else 34, 0 if not glute else 14, t), head=p + L(10, -6, t), left=Hand(tp(h, p + L(8, 0, t), 0.10, 0.17, 0.36), f=vec(-0.9, 0, 0.3), n=-fw(p), pole=up(p) * -1 + vec(0.6, 0, 0), grip="relaxed"),
                  left_foot=Foot(ank + vec(0.11, 0, 0), -n, leg, -n + vec(0, 0, 0.0))), s.main, s.also)
    k = ank + leg * 0.76 - n * 0.115
    for sg in (-1, 1):
        s.pad(k + vec(sg * 0.13, 0, 0) - n * 0.03, (0.19, 0.24, 0.07), np.stack([X * 1.0, norm(np.cross(n, X)), n], 1))
    s.beam((0, k[1] - 0.10, 0.05), k - n * 0.10, 0.07, 0.07, up=(0, 1, 0))
    s.beam((-0.18, k[1] - n[1] * 0.10, k[2] - n[2] * 0.10), (0.18, k[1] - n[1] * 0.10, k[2] - n[2] * 0.10), 0.05, 0.05)
    r = ank + leg * 0.03 + n * 0.115
    s.roller(r - vec(0.26, 0, 0), r + vec(0.26, 0, 0), 0.055)
    Rf = np.stack([X, norm(np.cross(leg, X)), leg], 1)
    s.pad(ank - leg * (ANK + 0.012) - n * 0.03, (0.46, 0.32, 0.024), Rf, "rubber", board=False)
    s.beam(ank - leg * 0.13, k - n * 0.10 - leg * 0.02, 0.06, 0.06, up=(0, 1, 1))
    for sg in (-1, 1):
        s.beam(ank - leg * 0.12 + vec(sg * 0.29, 0, 0), r + vec(sg * 0.29, 0, 0), 0.045, 0.045)
    s.beam(ank - leg * 0.12 - vec(0.29, 0, 0), ank - leg * 0.12 + vec(0.29, 0, 0), 0.05, 0.05)
    s.beam((0, k[1] - 0.10, 0.045), (0, 0.78, 0.045), 0.08, 0.08)
    s.beam((0, 0.62, 0.05), ank - leg * 0.13, 0.06, 0.06, up=(0, 1, 0))
    for y in (k[1] - 0.10, 0.78):
        s.beam((-0.32, y, 0.035), (0.32, y, 0.035), 0.08, 0.07)
    for sg in (-1, 1):
        g0 = k - n * 0.06 + vec(sg * 0.24, 0, 0)
        s.tube([k - n * 0.10 + vec(sg * 0.12, 0, 0), g0, g0 + leg * 0.05 + vec(0, -0.12, 0.10)], 0.014, "steel", fillet=0.04)
        s.grip(g0 + leg * 0.02 + vec(0, -0.04, 0.035), g0 + leg * 0.05 + vec(0, -0.12, 0.10))


@scene("Back Extension", "lower_back", "glutes hamstrings", az=108, el=9, cover=1)
def _(s, t):
    roman(s, t, False)


@scene("45-Degree Glute Extension", "glutes hamstrings", "lower_back", az=118, el=9, cover=1)
def _(s, t):
    roman(s, t, True)


def ghd(s, mode, t):
    z = 0.92
    ay = 0.92
    knee_y = ay - 0.46
    if mode == "raise":
        a = np.radians(L(4, 78, t))
        k = vec(0, knee_y - 0.02, z + 0.02)
        d = vec(0, -np.cos(a), np.sin(a))
        h = k + d * 0.452
        p = lean((0, 0, 0), d)
        foot = Foot(vec(0.12, ay, z + 0.01), vec(0, 0.1, -1), vec(0, -1, -0.1), vec(0, -0.5, -1))
        po = Pose(hips=h, pitch=p, head=p - 8, left_foot=foot)
    else:
        h = vec(0, ay - 0.90, z + 0.02)
        p = L(168, 88, t)
        foot = Foot(vec(0.12, ay, z + 0.02), vec(0, 0.1, -1), vec(0, -1, -0.1), vec(0, 0, -1))
        po = Pose(hips=h, pitch=p, flex=L(20, 0, t), head=p + 4, left_foot=foot)
    p_ = po.pitch
    po.left = Hand(tp(h, p_, 0.10, 0.17, 0.36), f=vec(-0.9, 0, 0.3), n=-fw(p_), pole=-up(p_) + vec(0.6, 0, 0), grip="relaxed")
    s.person(po, s.main, s.also)
    py = knee_y - (0.10 if mode == "raise" else 0.30)
    for sg in (-1, 1):
        s.cyl((sg * 0.03, py, z - 0.17), (sg * 0.30, py, z - 0.17), 0.13, "pad", bevel=0.03)
        for zz, yy in ((z + 0.075, ay - 0.075), (z - 0.065, ay - 0.075)):
            s.roller((sg * 0.03, yy, zz + 0.02), (sg * 0.27, yy, zz + 0.02 if zz > z else zz - 0.01), 0.055)
    s.box((0, ay + ANK + 0.012, z), (0.52, 0.024, 0.42), "rubber")
    s.beam((0, py, z - 0.24), (0, ay + 0.10, z - 0.24), 0.07, 0.07)
    s.beam((0, py + 0.02, 0.05), (0, py + 0.02, z - 0.22), 0.08, 0.08, up=(0, 1, 0))
    s.beam((0, ay + 0.13, 0.05), (0, ay + 0.13, z + 0.16), 0.08, 0.08, up=(0, 1, 0))
    s.beam((0, py - 0.10, 0.045), (0, ay + 0.24, 0.045), 0.08, 0.08)
    for y in (py - 0.10, ay + 0.24):
        s.beam((-0.40, y, 0.035), (0.40, y, 0.035), 0.08, 0.07)
    for sg in (-1, 1):
        s.tube([(sg * 0.31, py + 0.02, z - 0.17), (sg * 0.36, py + 0.02, z - 0.17), (sg * 0.36, py - 0.10, z + 0.02)], 0.014, "steel", fillet=0.04)


@scene("Glute-Ham Raise", "hamstrings glutes", "lower_back", az=112, el=9, cover=1)
def _(s, t):
    ghd(s, "raise", t)


@scene("GHD Back Extension", "lower_back", "glutes hamstrings", az=112, el=9, cover=1)
def _(s, t):
    ghd(s, "ext", t)


@scene("GHD Sit-up", "abs", "quads", az=62, el=9, cover=0)
def _(s, t):
    """Face up: the machine is turned round, feet in front."""
    z = 0.92
    ay = -0.86
    h = vec(0, 0.02, z + 0.06)
    p = L(-112, -6, t)
    foot = Foot(vec(0.12, ay, z + 0.02), vec(0, 0.1, 1), vec(0, 1, -0.1), vec(0, 0, 1))
    po = Pose(hips=h, pitch=p, flex=L(-18, 22, t), head=p + L(-14, 24, t), left_foot=foot)
    po.left = Hand(tp(h, p, 0.10, 0.17, 0.36), f=vec(-0.9, 0, 0.3), n=-fw(p), pole=-up(p) + vec(0.6, 0, 0), grip="relaxed")
    s.person(po, s.main, s.also)
    py = -0.06
    for sg in (-1, 1):
        s.cyl((sg * 0.03, py, z - 0.15), (sg * 0.30, py, z - 0.15), 0.13, "pad", bevel=0.03)
        s.roller((sg * 0.03, ay + 0.075, z + 0.10), (sg * 0.27, ay + 0.075, z + 0.10), 0.055)
        s.roller((sg * 0.03, ay + 0.075, z - 0.06), (sg * 0.27, ay + 0.075, z - 0.06), 0.055)
        s.tube([(sg * 0.31, py, z - 0.15), (sg * 0.36, py, z - 0.15), (sg * 0.36, py + 0.10, z + 0.02)], 0.014, "steel", fillet=0.04)
    s.box((0, ay - ANK - 0.012, z), (0.52, 0.024, 0.42), "rubber")
    s.beam((0, py, z - 0.22), (0, ay - 0.10, z - 0.22), 0.07, 0.07)
    s.beam((0, py, 0.05), (0, py, z - 0.20), 0.08, 0.08, up=(0, 1, 0))
    s.beam((0, ay - 0.13, 0.05), (0, ay - 0.13, z + 0.16), 0.08, 0.08, up=(0, 1, 0))
    s.beam((0, py + 0.12, 0.045), (0, ay - 0.24, 0.045), 0.08, 0.08)
    for y in (py + 0.12, ay - 0.24):
        s.beam((-0.40, y, 0.035), (0.40, y, 0.035), 0.08, 0.07)


# -- leg press, hack squat and other squat machines ----------------------------------------------------------------------------
def leg_press(s, t, calf=False):
    a = np.radians(45)
    d = vec(0, -np.cos(a), np.sin(a))  # push direction
    h = vec(0, 0.30, 0.42)
    p = -52
    reach = L(0.52, 0.93, t) if not calf else 0.93
    n = -d
    tilt = 0 if not calf else L(-16, 24, t)
    ank = h + d * reach + vec(0.17, 0, 0) + vec(0, 0.02, 0.02)
    if calf:
        toe = norm(vec(0, np.sin(a), np.cos(a)) * np.cos(np.radians(tilt)) + d * np.sin(np.radians(tilt)))
        upv = norm(n * np.cos(np.radians(tilt)) + vec(0, np.sin(a), np.cos(a)) * np.sin(np.radians(tilt)))
        ft = Foot(ank, toe, upv, vec(0.05, 0.6, 1), -tilt * 0.6 if tilt > 0 else 0)
        plate = ank + d * (ANK + 0.022) + d * (0.13 * np.sin(np.radians(tilt)))
    else:
        ft = Foot(ank, vec(0, np.sin(a), np.cos(a)), n, vec(0.25, 0.6, 1))
        plate = ank + d * (ANK + 0.012)
    s.person(Pose(hips=h, pitch=p, head=-34, left=Hand(vec(0.33, 0.24, 0.34), vec(0, -1, 0.2), pole=vec(0.5, 1, -0.2)), left_foot=ft), s.main, s.also)
    s.pad_between(tp(h, p, 0, -BACK, 0.02), tp(h, p, 0, -BACK, 0.74), 0.44, 0.08, face=fw(p))
    s.pad_between(tp(h, p, 0, -BACK + 0.01, -0.03), tp(h, p, 0, -BACK + 0.01, -0.03) + vec(0, -0.24, 0.05), 0.44, 0.08)
    R = np.stack([X, vec(0, np.sin(a), np.cos(a)), n], 1)
    c = vec(0, plate[1], plate[2]) + vec(0, np.sin(a), np.cos(a)) * 0.05
    s.box(c, (0.72, 0.56, 0.03), "frame", R)
    s.box(c + n * 0.017, (0.66, 0.50, 0.006), "rubber", R, 0.002)
    upv = vec(0, np.sin(a), np.cos(a))
    for sg in (-1, 1):
        r0, r1 = vec(sg * 0.40, 0.02, 0.18), vec(sg * 0.40, 0.02, 0.18) + d * 2.10
        off = upv * 0.0
        s.beam(r0, r1, 0.06, 0.06, "frame2")
        car = vec(sg * 0.40, 0, 0) + r0 * [0, 1, 1] + d * (np.dot(c - r0, d))
        s.beam(car, car + d * 0.62, 0.10, 0.10, "frame")
        s.beam(car + d * 0.03, vec(sg * 0.33, c[1], c[2]), 0.06, 0.06)
        q = car + d * 0.44
        s.cyl(q, q + vec(sg * 0.30, 0, 0), 0.025, "steel")
        s.discs(q + vec(sg * 0.06, 0, 0), (sg, 0, 0), (20, 20))
        s.beam((sg * 0.40, r1[1] + 0.03, 0.03), r1 - d * 0.04, 0.07, 0.07, up=(0, 1, 0))
        s.beam((sg * 0.40, 0.92, 0.035), (sg * 0.40, r1[1] - 0.05, 0.035), 0.08, 0.07)
        s.tube([(sg * 0.33, 0.36, 0.20), (sg * 0.33, 0.30, 0.34), (sg * 0.33, 0.14, 0.37)], 0.014, "steel", fillet=0.04)
        s.grip((sg * 0.33, 0.29, 0.335), (sg * 0.33, 0.15, 0.365))
    s.beam((-0.40, r1[1], r1[2] - 0.03), (0.40, r1[1], r1[2] - 0.03), 0.07, 0.07)
    m = tp(h, p, 0, -BACK - 0.10, 0.50)
    s.beam((0, 0.86, 0.05), m, 0.07, 0.07, up=(0, 1, 0))
    s.beam((-0.40, 0.90, 0.035), (0.40, 0.90, 0.035), 0.08, 0.07)
    s.beam((-0.40, 0.22, 0.20), (0.40, 0.22, 0.20), 0.07, 0.07)


@scene("Leg Press", "quads glutes", "hamstrings adductors", az=68, el=10)
def _(s, t):
    leg_press(s, t)


@scene("Leg Press Calf Raise", "calves", "", az=68, el=10, cover=1)
def _(s, t):
    leg_press(s, t, True)


def shoulder_pads(s, h, p, sg):
    c = tp(h, p, sg * 0.155, 0.005, 0.585)
    R = np.stack([X, fw(p), up(p)], 1)
    s.pad(c, (0.12, 0.24, 0.07), R, board=False)
    return c


@scene("Hack Squat", "quads glutes", "hamstrings", az=46, el=8, cover=1)
def _(s, t):
    p = -33
    u, f = up(p), fw(p)
    sole = vec(0, -0.46, 0.20)
    n = u
    h = sole + u * L(0.93 + ANK, 0.50 + ANK, t) - f * L(0.10, 0.12, t)
    s.person(Pose(hips=h, pitch=p, head=-18, left=Hand(tp(h, p, 0.24, 0.17, 0.60), u, pole=vec(0.8, 0, -1)), left_foot=on_plate(0.17, sole[1], sole[2], n, f, 12, pole=f + vec(0.3, 0, 0.2))), s.main, s.also)
    s.pad_between(tp(h, p, 0, -BACK, -0.02), tp(h, p, 0, -BACK, 0.80), 0.40, 0.08, face=f)
    R = np.stack([X, f, u], 1)
    for sg in (-1, 1):
        shoulder_pads(s, h, p, sg)
        g = tp(h, p, sg * 0.24, 0.17, 0.60)
        s.cyl(g - u * 0.09, g + u * 0.09, 0.013, "steel")
        s.grip(g - u * 0.075, g + u * 0.075)
        s.tube([g + u * 0.09, tp(h, p, sg * 0.24, -BACK - 0.10, 0.70)], 0.014, "steel")
        r0 = sole - f * 0.32 - u * 0.10 + vec(sg * 0.31, 0, 0)
        r1 = r0 + u * 1.86
        s.beam(r0, r1, 0.06, 0.06, "frame2", up=f)
        car = tp(h, p, sg * 0.31, 0, 0)
        k = np.dot(car - r0, u)
        s.beam(r0 + u * (k + 0.05), r0 + u * (k + 0.70), 0.09, 0.09, "frame", up=f)
        q = r0 + u * (k + 0.30)
        s.cyl(q, q + vec(sg * 0.32, 0, 0), 0.025, "steel")
        s.discs(q + vec(sg * 0.06, 0, 0), (sg, 0, 0), (20, 10))
        s.beam((sg * 0.31, r1[1], 0.03), r1 - u * 0.03, 0.07, 0.07, up=(0, 1, 0))
        s.beam((sg * 0.31, -0.62, 0.035), (sg * 0.31, r1[1] + 0.06, 0.035), 0.08, 0.07)
    s.beam(r1 - vec(0.62, 0, 0) - u * 0.03, r1 - u * 0.03, 0.07, 0.07)
    s.beam(tp(h, p, -0.31, -BACK - 0.12, 0.50), tp(h, p, 0.31, -BACK - 0.12, 0.50), 0.06, 0.06)
    s.pad(sole - n * 0.012 + f * 0.04, (0.66, 0.52, 0.024), R @ np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1]]), "rubber", board=False)
    s.pad(sole - n * 0.045 + f * 0.04, (0.70, 0.56, 0.05), R, "frame", board=False)
    s.beam((-0.31, -0.60, 0.035), (0.31, -0.60, 0.035), 0.08, 0.07)


@scene("Pendulum Squat", "quads glutes", "hamstrings", az=52, el=8, cover=1)
def _(s, t):
    pv = vec(0, 1.12, 1.78)
    # body rides on a pad carried by a long arm that swings about a high hinge behind
    p = L(-14, -30, t)
    sole = vec(0, -0.30, 0.16)
    n = norm(vec(0, 0.42, 1))
    h = L((0, 0.02, 1.13), (0, 0.24, 0.66), t)
    u, f = up(p), fw(p)
    s.person(Pose(hips=h, pitch=p, head=-8, left=Hand(tp(h, p, 0.24, 0.17, 0.60), u, pole=vec(0.8, 0, -1)), left_foot=on_plate(0.17, sole[1], sole[2], n, (0, -1, 0.4), 12, pole=vec(0.3, -1, 0.3))), s.main, s.also)
    s.pad_between(tp(h, p, 0, -BACK, -0.02), tp(h, p, 0, -BACK, 0.80), 0.40, 0.08, face=f)
    for sg in (-1, 1):
        shoulder_pads(s, h, p, sg)
        g = tp(h, p, sg * 0.24, 0.17, 0.60)
        s.cyl(g - u * 0.09, g + u * 0.09, 0.013, "steel")
        s.grip(g - u * 0.075, g + u * 0.075)
        s.tube([g + u * 0.09, tp(h, p, sg * 0.24, -BACK - 0.10, 0.70)], 0.014, "steel")
        a = tp(h, p, sg * 0.24, -BACK - 0.12, 0.62)
        b = tp(h, p, sg * 0.24, -BACK - 0.12, 0.02)
        top = vec(sg * 0.24, pv[1], pv[2])
        s.path([top, a, b], 0.06, "frame2")
        s.beam((sg * 0.40, pv[1], 0.0), (sg * 0.40, pv[1], pv[2] + 0.06), 0.08, 0.08, up=(0, 1, 0))
        s.beam((sg * 0.40, -0.52, 0.04), (sg * 0.40, pv[1] + 0.34, 0.04), 0.08, 0.08)
        s.beam((sg * 0.40, pv[1] - 0.5, 0.07), (sg * 0.40, pv[1], 0.75), 0.06, 0.06)
        back = top + norm(top - a) * 0.36
        s.beam(top, back, 0.06, 0.06, "frame2")
        s.cyl(back, back + vec(sg * 0.42, 0, 0), 0.025, "steel")
        s.discs(back + vec(sg * 0.24, 0, 0), (sg, 0, 0), (20, 10))
    s.cyl((-0.44, pv[1], pv[2]), (0.44, pv[1], pv[2]), 0.03, "steel")
    R = np.stack([X, norm(np.cross(n, X)), n], 1)
    s.pad(sole - n * 0.012 + vec(0, -0.03, 0.012), (0.66, 0.50, 0.024), R, "rubber", board=False)
    s.pad(sole - n * 0.045 + vec(0, -0.03, 0.012), (0.70, 0.54, 0.05), R, "frame", board=False)
    s.beam((-0.40, -0.48, 0.04), (0.40, -0.48, 0.04), 0.08, 0.08)
    s.beam((-0.40, pv[1] + 0.30, 0.04), (0.40, pv[1] + 0.30, 0.04), 0.08, 0.08)


@scene("Machine V-Squat", "quads glutes", "hamstrings", az=48, el=8, cover=1)
def _(s, t):
    pv = vec(0, 1.42, 0.62)
    p = L(-6, 14, t)
    h = L((0, 0.02, 1.10), (0, 0.26, 0.64), t)
    u, f = up(p), fw(p)
    s.person(Pose(hips=h, pitch=p, head=0, left=Hand(tp(h, p, 0.25, 0.19, 0.56), u, pole=vec(0.8, 0, -1)), left_foot=on_floor(0.19, -0.12, 0.10, 16, (0.4, -1, 0.2))), s.main, s.also)
    s.pad_between(tp(h, p, 0, -BACK, 0.08), tp(h, p, 0, -BACK, 0.62), 0.34, 0.075, face=f)
    for sg in (-1, 1):
        shoulder_pads(s, h, p, sg)
        g = tp(h, p, sg * 0.25, 0.19, 0.56)
        s.cyl(g - u * 0.09, g + u * 0.09, 0.013, "steel")
        s.grip(g - u * 0.075, g + u * 0.075)
        a = tp(h, p, sg * 0.25, -BACK - 0.11, 0.66)
        s.tube([g + u * 0.09, a], 0.014, "steel")
        piv = vec(sg * 0.25, pv[1], pv[2])
        s.path([piv, a], 0.065, "frame2")
        s.beam(a, tp(h, p, sg * 0.10, -BACK - 0.09, 0.35), 0.05, 0.05, "frame2")
        q = L(piv, a, 0.55)
        s.cyl(q, q + vec(sg * 0.34, 0, 0), 0.025, "steel")
        s.discs(q + vec(sg * 0.06, 0, 0), (sg, 0, 0), (20, 20))
        s.beam((sg * 0.25, pv[1], 0.03), piv + vec(0, 0, 0.04), 0.08, 0.08, up=(0, 1, 0))
        s.beam((sg * 0.25, -0.42, 0.04), (sg * 0.25, pv[1] + 0.12, 0.04), 0.08, 0.08)
    s.cyl((-0.30, pv[1], pv[2]), (0.30, pv[1], pv[2]), 0.03, "steel")
    s.box((0, -0.14, 0.075), (0.86, 0.62, 0.05), "frame")
    s.box((0, -0.14, 0.102), (0.82, 0.58, 0.006), "rubber", bevel=0.002)
    s.beam((-0.34, pv[1] + 0.08, 0.04), (0.34, pv[1] + 0.08, 0.04), 0.08, 0.08)


@scene("Belt Squat", "quads glutes", "hamstrings", az=42, el=9, cover=1)
def _(s, t):
    z = 0.22
    h = L((0, 0.02, 1.005 + z), (0, 0.25, 0.52 + z), t)
    p = 24 * t
    s.person(Pose(hips=h, pitch=p, head=0, left=Hand(vec(0.24, -0.52, 1.14 + z * 0.5), vec(0, 0, 1), pole=vec(0.5, 0.6, -1)), left_foot=on_floor(0.24, 0.0, z, 20, (0.45, -1, 0.25))), s.main, s.also)
    for sg in (-1, 1):
        s.box((sg * 0.29, -0.02, z / 2), (0.32, 0.66, z), "frame")
        s.box((sg * 0.29, -0.02, z + 0.002), (0.29, 0.62, 0.006), "rubber", bevel=0.002)
        s.beam((sg * 0.24, -0.62, 0.0), (sg * 0.24, -0.62, 1.36), 0.07, 0.07, up=(0, 1, 0))
        s.tube([(sg * 0.24, -0.60, 1.10), (sg * 0.24, -0.52, 1.10), (sg * 0.24, -0.52, 1.38), (sg * 0.24, -0.60, 1.38)], 0.015, "steel", fillet=0.03)
        s.grip((sg * 0.24, -0.52, 1.17), (sg * 0.24, -0.52, 1.33))
        b = tp(h, p, sg * 0.165, 0.02, 0.05)
        s.tube([b, vec(0, h[1] - 0.06, h[2] - 0.42)], 0.009, "band")
    # hip belt
    ring = [tp(h, p, 0.178 * np.cos(q), 0.150 * np.sin(q) + 0.022, 0.035) for q in np.linspace(0, 2 * np.pi, 33)]
    for dz in (-0.035, -0.012, 0.012, 0.035):
        s.tube([r + up(p) * dz for r in ring], 0.016, "band")
    link = vec(0, h[1] - 0.06, h[2] - 0.42)
    piv = vec(0, 1.20, 0.30)
    end = vec(0, link[1], 0.12 + 0.12 * (1 - t))
    s.cable(link, end)
    s.beam(piv, end, 0.06, 0.06, "frame2")
    q = L(piv, end, 0.52)
    for sg in (-1, 1):
        s.cyl(q, q + vec(sg * 0.36, 0, 0), 0.025, "steel")
        s.discs(q + vec(sg * 0.10, 0, 0), (sg, 0, 0), (15, 10))
        s.beam((sg * 0.30, 0.30, 0.04), (sg * 0.30, 1.28, 0.04), 0.08, 0.08)
    s.beam((-0.30, 1.20, 0.04), (0.30, 1.20, 0.04), 0.08, 0.08)
    s.beam((0, 1.20, 0.04), piv, 0.08, 0.08, up=(0, 1, 0))
    s.beam((-0.24, -0.62, 1.33), (0.24, -0.62, 1.33), 0.07, 0.07)


@scene("Seated Leg Press", "quads glutes", "hamstrings", az=54, el=10)
def _(s, t):
    h = vec(0, L(-0.10, 0.28, t), 0.52)
    p = -24
    n = norm(vec(0, 1, 0.10))
    s.person(Pose(hips=h, pitch=p, head=-8, left=Hand(vec(0.32, h[1] - 0.06, 0.52), vec(0, -1, 0), pole=vec(0.5, 1, -0.1)), left_foot=on_plate(0.16, -0.70, 0.56, n, (0, 0, 1), 6, pole=(0.2, -0.2, 1))), s.main, s.also)
    s.pad_between(tp(h, p, 0, -BACK, 0.03), tp(h, p, 0, -BACK, 0.76), 0.42, 0.08, face=fw(p))
    s.pad_between((0, h[1] + 0.10, h[2] - SEAT), (0, h[1] - 0.26, h[2] - SEAT + 0.03), 0.42, 0.08)
    s.box((0, h[1] + 0.06, h[2] - SEAT - 0.17), (0.30, 0.42, 0.12), "frame2")
    s.beam(tp(h, p, 0, -BACK - 0.10, 0.45), (0, h[1] + 0.22, h[2] - SEAT - 0.17), 0.06, 0.06, "frame2")
    for sg in (-1, 1):
        s.cyl((sg * 0.13, -0.70, 0.24), (sg * 0.13, 0.92, 0.24), 0.022, "steel")
        g = vec(sg * 0.32, h[1], 0.52)
        s.tube([(sg * 0.22, h[1] + 0.06, 0.36), (sg * 0.32, h[1] + 0.06, 0.36), (sg * 0.32, h[1] + 0.03, 0.52), (sg * 0.32, h[1] - 0.14, 0.52)], 0.014, "steel", fillet=0.04)
        s.grip((sg * 0.32, h[1] - 0.13, 0.52), (sg * 0.32, h[1] + 0.01, 0.52))
    Rm = np.stack([X, norm(np.cross(n, X)), n], 1)
    s.pad(vec(0, -0.70, 0.60) - n * 0.012, (0.62, 0.62, 0.024), Rm, "rubber", board=False)
    s.pad(vec(0, -0.70, 0.60) - n * 0.045, (0.66, 0.66, 0.05), Rm, "frame", board=False)
    s.beam((0, -0.80, 0.04), (0, -0.78, 0.62), 0.09, 0.09, up=(0, 1, 0))
    base(s, -0.86, 0.98, 0.80)
    s.beam((-0.18, 0.92, 0.24), (0.18, 0.92, 0.24), 0.07, 0.07)
    s.beam((0, 0.92, 0.04), (0, 0.92, 0.24), 0.08, 0.08, up=(0, 1, 0))
    s.stack(-0.62, -0.62, 1.62, 0.34 * t, face=(0, 1, 0), plates=15)
    s.beam((-0.62, -0.72, 0.04), (0, -0.80, 0.04), 0.08, 0.07)


# -- leg extension and curls ------------------------------------------------------------------------------------------------------------
def shin_foot(k, deg, x=0.13, point=0.0):
    """Ankle placed by the knee angle: 0 = shin straight down, 90 = straight out in front."""
    a = np.radians(deg)
    d = vec(0, -np.sin(a), -np.cos(a))
    toe = vec(0, -np.cos(a), np.sin(a))
    return Foot(vec(x, k[1], k[2]) + d * 0.462, norm(toe + d * point), norm(-d + toe * point), norm(toe + vec(0.05, 0, 0) - d * 0.3)), d, toe


@scene("Leg Extension", "quads", "", az=48, el=10, cover=1)
def _(s, t):
    h = vec(0, 0.06, 0.62 + SEAT)
    p = -14
    k = vec(0.13, h[1] - 0.452, h[2] + 0.02)
    ft, d, toe = shin_foot(k, L(-8, 82, t))
    s.person(Pose(hips=h, pitch=p, head=-4, left=Hand(vec(0.30, h[1] - 0.05, h[2] - 0.02), vec(0, -1, 0), pole=vec(0.4, 1, -0.1)), left_foot=ft), s.main, s.also)
    leg_unit(s, h, p, k, d, toe, 0.40, 0.34 * t, front=True)


def leg_unit(s, h, p, k, d, toe, along, lift, front):
    zseat = h[2] - SEAT
    s.pad_between((0, h[1] + 0.12, zseat), (0, k[1] + 0.05, zseat + 0.01), 0.42, 0.08)
    s.pad_between(tp(h, p, 0, -BACK, 0.05), tp(h, p, 0, -BACK, 0.70), 0.40, 0.08, face=fw(p))
    s.beam((0, h[1] + 0.02, 0.04), (0, h[1] + 0.02, zseat - 0.09), 0.09, 0.09, up=(0, 1, 0))
    m = tp(h, p, 0, -BACK - 0.10, 0.35)
    s.beam((0, h[1] + 0.30, 0.05), m, 0.07, 0.07, up=(0, 1, 0))
    s.beam((0, k[1] + 0.10, 0.04), (0, k[1] + 0.10, zseat - 0.09), 0.08, 0.08, up=(0, 1, 0))
    base(s, k[1] + 0.02, h[1] + 0.40, 0.74)
    c = vec(0, k[1], k[2]) + d * along + toe * (0.105 if front else -0.105)
    s.roller(c - vec(0.24, 0, 0), c + vec(0.24, 0, 0), 0.055)
    x = -0.30
    piv = vec(x, k[1], k[2])
    e = vec(x, c[1], c[2])
    s.cyl(piv - vec(0.05, 0, 0), piv + vec(0.05, 0, 0), 0.075, "frame")
    s.path([piv, piv + d * (along - 0.04), e], 0.05, "frame2")
    s.cyl(e, c, 0.016, "steel")
    s.beam(piv, (x, h[1] + 0.02, zseat - 0.13), 0.06, 0.06)
    s.beam((x, h[1] + 0.02, zseat - 0.13), (0, h[1] + 0.02, zseat - 0.13), 0.06, 0.06)
    for sg in (-1, 1):
        g = vec(sg * 0.30, h[1] - 0.05, h[2] - 0.02)
        s.tube([(sg * 0.18, g[1] + 0.02, zseat - 0.11), (sg * 0.30, g[1] + 0.02, zseat - 0.11), (sg * 0.30, g[1] + 0.09, g[2]), (sg * 0.30, g[1] - 0.09, g[2])], 0.013, "steel", fillet=0.03)
        s.grip(g + vec(0, -0.07, 0), g + vec(0, 0.07, 0))
    s.stack(-0.70, h[1] + 0.16, 1.62, lift, face=(0, -1, 0), plates=15)
    s.beam((-0.70, h[1] + 0.10, 0.04), (0, h[1] + 0.10, 0.04), 0.08, 0.07)


@scene("Seated Leg Curl", "hamstrings", "calves", az=62, el=8, cover=1)
def _(s, t):
    h = vec(0, 0.06, 0.66 + SEAT)
    p = -18
    k = vec(0.13, h[1] - 0.452, h[2] + 0.01)
    ft, d, toe = shin_foot(k, L(80, -16, t))
    s.person(Pose(hips=h, pitch=p, head=-4, left=Hand(vec(0.13, k[1] + 0.12, h[2] + 0.17), vec(-1, 0, 0), pole=vec(0.6, 0.6, -0.5)), left_foot=ft), s.main, s.also)
    leg_unit2(s, h, p, k, d, toe, 0.34 * t)


def leg_unit2(s, h, p, k, d, toe, lift):
    """Seated curl: roller under the ankles, second pad holding the thighs down."""
    zseat = h[2] - SEAT
    s.pad_between((0, h[1] + 0.12, zseat), (0, k[1] + 0.09, zseat + 0.01), 0.42, 0.08)
    s.pad_between(tp(h, p, 0, -BACK, 0.05), tp(h, p, 0, -BACK, 0.70), 0.40, 0.08, face=fw(p))
    s.beam((0, h[1] + 0.02, 0.04), (0, h[1] + 0.02, zseat - 0.09), 0.09, 0.09, up=(0, 1, 0))
    m = tp(h, p, 0, -BACK - 0.10, 0.35)
    s.beam((0, h[1] + 0.30, 0.05), m, 0.07, 0.07, up=(0, 1, 0))
    base(s, k[1] + 0.10, h[1] + 0.40, 0.74)
    c = vec(0, k[1], k[2]) + d * 0.42 - toe * 0.095
    s.roller(c - vec(0.24, 0, 0), c + vec(0.24, 0, 0), 0.055)
    x = -0.30
    piv, e = vec(x, k[1], k[2]), vec(x, c[1], c[2])
    s.cyl(piv - vec(0.05, 0, 0), piv + vec(0.05, 0, 0), 0.075, "frame")
    s.path([piv, e], 0.05, "frame2")
    s.cyl(e, c, 0.016, "steel")
    s.beam(piv, (x, h[1] + 0.02, zseat - 0.13), 0.06, 0.06)
    s.beam((x, h[1] + 0.02, zseat - 0.13), (0, h[1] + 0.02, zseat - 0.13), 0.06, 0.06)
    q = vec(0, k[1] + 0.05, k[2] + 0.115)
    s.roller(q - vec(0.24, 0, 0), q + vec(0.24, 0, 0), 0.055)
    s.path([(x, h[1] - 0.10, zseat - 0.10), (x, h[1] - 0.14, q[2] + 0.02), (x, q[1], q[2])], 0.045, "frame2")
    s.cyl((x, q[1], q[2]), q, 0.016, "steel")
    g = vec(0, k[1] + 0.12, h[2] + 0.17)
    s.tube([(-0.24, q[1], q[2] + 0.0), (-0.24, g[1], g[2]), (0.24, g[1], g[2]), (0.24, q[1], q[2])], 0.012, "steel", fillet=0.02)
    s.grip(g + vec(0.06, 0, 0), g + vec(0.20, 0, 0))
    s.grip(g - vec(0.20, 0, 0), g - vec(0.06, 0, 0))
    s.stack(-0.70, h[1] + 0.16, 1.62, lift, face=(0, -1, 0), plates=15)
    s.beam((-0.70, h[1] + 0.10, 0.04), (0, h[1] + 0.10, 0.04), 0.08, 0.07)


@scene("Lying Leg Curl", "hamstrings", "calves glutes", az=112, el=13, cover=1)
def _(s, t):
    z = 0.62
    h = vec(0, 0.0, z + 0.125)
    p = 82
    k = vec(0.11, 0.445, z + 0.055)
    a = np.radians(L(6, 112, t))
    d = vec(0, np.cos(a), np.sin(a))
    sole = d
    toe = vec(0, np.sin(a), -np.cos(a))
    s.person(Pose(hips=h, pitch=p, flex=6, head=70, left=Hand(vec(0.21, -0.74, z - 0.12), vec(-1, 0, 0), f=vec(0, -0.5, -1), pole=vec(0.8, 0.4, 0.1)),
                  left_foot=Foot(k + d * 0.462, toe, -d, vec(0, -0.3, -1))), s.main, s.also)
    s.pad_between((0, 0.36, z - 0.03), (0, -0.05, z), 0.42, 0.08)
    s.pad_between((0, -0.03, z), (0, -0.66, z - 0.07), 0.42, 0.08)
    c = vec(0, k[1], k[2]) + d * 0.40 + -toe * 0.10
    s.roller(c - vec(0.24, 0, 0), c + vec(0.24, 0, 0), 0.055)
    x = -0.30
    piv, e = vec(x, k[1], k[2]), vec(x, c[1], c[2])
    s.cyl(piv - vec(0.05, 0, 0), piv + vec(0.05, 0, 0), 0.07, "frame")
    s.path([piv, piv + d * 0.36, e], 0.05, "frame2")
    s.cyl(e, c, 0.016, "steel")
    s.beam(piv, (x, 0.20, z - 0.16), 0.06, 0.06)
    s.beam((x, 0.20, z - 0.16), (0, 0.20, z - 0.16), 0.06, 0.06)
    for y, zz in ((0.20, z - 0.11), (-0.50, z - 0.13)):
        s.beam((0, y, 0.04), (0, y, zz), 0.09, 0.09, up=(0, 1, 0))
    s.beam((0, -0.80, 0.04), (0, 0.46, 0.04), 0.09, 0.08)
    for y in (-0.80, 0.46):
        s.beam((-0.34, y, 0.035), (0.34, y, 0.035), 0.08, 0.07)
    s.tube([(0, -0.52, z - 0.14), (0, -0.74, z - 0.12)], 0.02, "frame2")
    s.cyl((-0.30, -0.74, z - 0.12), (0.30, -0.74, z - 0.12), 0.013, "steel")
    for sg in (-1, 1):
        s.grip((sg * 0.13, -0.74, z - 0.12), (sg * 0.29, -0.74, z - 0.12))
    s.stack(-0.02, -1.02, 1.50, 0.34 * t, face=(0, 1, 0), plates=14)


@scene("Standing Single-Leg Curl", "hamstrings", "glutes", az=116, el=9, cover=1)
def _(s, t):
    h = vec(0, 0.0, 1.03)
    p = 16
    k = vec(0.12, -0.06, 0.585)
    a = np.radians(L(4, 100, t))
    d = vec(0, np.sin(a), -np.cos(a))
    toe = vec(0, -np.cos(a), -np.sin(a))
    s.person(Pose(hips=h, pitch=p, head=8, left=Hand(vec(0.24, -0.50, 1.18), vec(0, 0.1, 1), pole=vec(0.6, 0.5, -0.8)), left_foot=Foot(k + d * 0.462, toe, -d, vec(0, -1, 0.1)),
                  right_foot=on_floor(0.13, 0.0, 0.05, 6).mirrored()), s.main, s.also)
    s.pad((0, -0.27, 1.10), (0.36, 0.34, 0.07), rot(X, -90 + 14) @ rot(Z, 180))
    s.pad((0.12, -0.185, 0.68), (0.22, 0.24, 0.07), rot(X, -90) @ rot(Z, 180))
    s.beam((0, -0.42, 0.04), (0, -0.42, 1.24), 0.09, 0.09, up=(0, 1, 0))
    s.beam((0, -0.42, 1.08), (0, -0.33, 1.08), 0.07, 0.07)
    s.beam((0, -0.42, 0.68), (0.12, -0.26, 0.68), 0.06, 0.06)
    for sg in (-1, 1):
        s.tube([(0, -0.44, 1.10), (sg * 0.24, -0.50, 1.10), (sg * 0.24, -0.50, 1.28)], 0.014, "steel", fillet=0.03)
        s.grip((sg * 0.24, -0.50, 1.11), (sg * 0.24, -0.50, 1.27))
    c = k + d * 0.38 + vec(0, np.cos(a), np.sin(a)) * 0.095
    s.roller(c - vec(0.10, 0, 0), c + vec(0.10, 0, 0), 0.055)
    x = 0.30
    piv, e = vec(x, k[1], k[2]), vec(x, c[1], c[2])
    s.cyl(piv - vec(0.05, 0, 0), piv + vec(0.05, 0, 0), 0.065, "frame")
    s.path([piv, e], 0.05, "frame2")
    s.cyl(e, c, 0.016, "steel")
    s.path([piv, (x, -0.42, 0.52), (0, -0.42, 0.52)], 0.06)
    s.box((-0.10, 0.04, 0.025), (0.36, 0.56, 0.05), "frame")
    s.box((-0.10, 0.04, 0.052), (0.33, 0.52, 0.006), "rubber", bevel=0.002)
    s.beam((0, -0.44, 0.04), (0, 0.36, 0.04), 0.09, 0.07)
    s.beam((-0.34, -0.44, 0.035), (0.34, -0.44, 0.035), 0.08, 0.07)
    s.beam((-0.34, 0.36, 0.035), (0.34, 0.36, 0.035), 0.08, 0.07)
    s.stack(0, -0.72, 1.62, 0.32 * t, face=(0, 1, 0), plates=15)


# -- hips, glutes and calves -----------------------------------------------------------------------------------------------------------------
def hip_machine(s, t, out):
    h = vec(0, 0.08, 0.50 + SEAT)
    p = -16
    w = L(6, 38, t) if out else L(38, 6, t)
    a = np.radians(w)
    kn = vec(0.113, h[1], h[2]) + 0.452 * vec(np.sin(a), -np.cos(a), 0.06)
    ank = kn + vec(0.02, -0.07, -0.455 + 0.0)
    s.person(Pose(hips=h, pitch=p, head=-4, left=Hand(vec(0.29, h[1] - 0.04, h[2] - 0.02), vec(0, -1, 0), pole=vec(0.4, 1, -0.1)), left_foot=Foot(ank, vec(np.sin(a), -np.cos(a), 0), vec(0, 0, 1), vec(np.sin(a), -np.cos(a), 0.5))), s.main, s.also)
    s.pad_between((0, h[1] + 0.12, 0.50), (0, h[1] - 0.20, 0.51), 0.40, 0.08)
    s.pad_between(tp(h, p, 0, -BACK, 0.05), tp(h, p, 0, -BACK, 0.74), 0.40, 0.08, face=fw(p))
    s.beam((0, h[1], 0.04), (0, h[1], 0.42), 0.09, 0.09, up=(0, 1, 0))
    s.beam((0, h[1] + 0.32, 0.05), tp(h, p, 0, -BACK - 0.10, 0.40), 0.07, 0.07, up=(0, 1, 0))
    base(s, -0.62, 0.48, 0.70)
    for sg in (-1, 1):
        dr = vec(sg * np.sin(a), -np.cos(a), 0)
        ot = vec(sg * np.cos(a), np.sin(a), 0) * (1 if out else -1)
        hip = vec(sg * 0.113, h[1], h[2] + 0.02)
        c = hip + dr * 0.36 + ot * 0.105
        R = np.stack([dr, np.cross(-ot, dr), -ot], 1)
        s.pad(c, (0.20, 0.17, 0.05), R)
        piv = vec(sg * 0.10, h[1] - 0.12, 0.36)
        e = vec(c[0], c[1], 0.36) + ot * 0.05
        s.beam(piv, e, 0.05, 0.05, "frame2", ext=0.03)
        s.beam(e, vec(e[0], e[1], c[2]), 0.045, 0.045, "frame2", up=(0, 1, 0))
        s.cyl(piv - vec(0, 0, 0.05), piv + vec(0, 0, 0.04), 0.045, "frame")
        fp = vec(sg * ank[0], ank[1] - 0.05, 0.0)
        s.beam(vec(e[0], e[1], 0.36), vec(fp[0] + ot[0] * 0.10, fp[1], 0.12 + 0.02), 0.04, 0.04, "frame2")
        zf = ank[2] - ANK
        s.box((fp[0], fp[1], zf - 0.012), (0.13, 0.28, 0.024), "rubber", rot(Z, sg * w))
        g = vec(sg * 0.29, h[1] - 0.04, h[2] - 0.02)
        s.tube([(sg * 0.18, g[1] + 0.02, 0.41), (sg * 0.29, g[1] + 0.02, 0.41), (sg * 0.29, g[1] + 0.09, g[2]), (sg * 0.29, g[1] - 0.09, g[2])], 0.013, "steel", fillet=0.03)
        s.grip(g + vec(0, -0.07, 0), g + vec(0, 0.07, 0))
    s.beam((-0.14, h[1] - 0.12, 0.33), (0.14, h[1] - 0.12, 0.33), 0.07, 0.06)
    s.stack(0, 0.66, 1.62, 0.30 * t, face=(0, -1, 0), plates=15)


@scene("Hip Abduction Machine", "glutes", "", az=30, el=16, cover=1)
def _(s, t):
    hip_machine(s, t, True)


@scene("Hip Adduction Machine", "adductors", "", az=26, el=16, cover=0)
def _(s, t):
    hip_machine(s, t, False)


@scene("Machine Hip Thrust", "glutes", "hamstrings", az=60, el=10, cover=1)
def _(s, t):
    zf = 0.12
    sh = vec(0, 0.50, 0.70)
    h = L((0, 0.08, 0.40), (0, 0.03, 0.665), t)
    p = lean(h, sh)
    s.person(Pose(hips=h, pitch=p, flex=6 * t, head=L(-28, -58, t), left=Hand(vec(0.36, 0.02, h[2] + 0.02), vec(0, -1, 0), pole=vec(1, 0.8, 0.0)), left_foot=on_floor(0.18, -0.46, zf, 8, (0.15, -0.3, 1))), s.main, s.also)
    s.pad_between((0, 0.46, 0.585), (0, 0.80, 0.66), 0.62, 0.09)
    s.beam((0, 0.64, 0.04), (0, 0.64, 0.52), 0.10, 0.10, up=(0, 1, 0))
    c = h + 0.155 * fw(p) + 0.03 * up(p)
    s.roller(c - vec(0.25, 0, 0), c + vec(0.25, 0, 0), 0.06)
    s.box((0, -0.48, zf - 0.03), (0.80, 0.50, 0.06), "frame")
    s.box((0, -0.48, zf + 0.002), (0.76, 0.46, 0.006), "rubber", bevel=0.002)
    for sg in (-1, 1):
        piv = vec(sg * 0.44, 0.86, 0.34)
        e = vec(sg * 0.44, c[1], c[2])
        s.beam(piv, e, 0.055, 0.055, "frame2", ext=0.03)
        s.cyl(e, c, 0.018, "steel")
        s.cyl(piv - vec(0.04, 0, 0), piv + vec(0.04, 0, 0), 0.06, "frame")
        s.beam((sg * 0.44, 0.86, 0.03), piv, 0.08, 0.08, up=(0, 1, 0))
        s.beam((sg * 0.44, -0.66, 0.035), (sg * 0.44, 0.96, 0.035), 0.08, 0.07)
        q = L(piv, e, 0.62)
        s.cyl(q, q + vec(sg * 0.26, 0, 0), 0.024, "steel")
        s.discs(q + vec(sg * 0.035, 0, 0), (sg, 0, 0), (20, 10))
        g = vec(sg * 0.36, 0.02, h[2] + 0.02)
        s.grip(g + vec(0, -0.07, 0.0), g + vec(0, 0.07, 0.0))
        s.cyl(g, vec(sg * 0.44, g[1], e[2]), 0.012, "steel")
    s.beam((-0.44, 0.92, 0.035), (0.44, 0.92, 0.035), 0.08, 0.07)
    s.beam((-0.44, 0.64, 0.05), (0.44, 0.64, 0.05), 0.08, 0.07)


@scene("Machine Glute Kickback", "glutes", "hamstrings", az=112, el=9, cover=1)
def _(s, t):
    h = vec(0, 0.06, 0.965)
    p = 48
    a = np.radians(L(-34, 46, t))
    d = vec(0, np.sin(a), -np.cos(a))
    ank = vec(0.113, h[1], h[2]) + d * L(0.74, 0.90, t)
    toe = vec(0, -np.cos(a) , -np.sin(a))
    s.person(Pose(hips=h, pitch=p, head=26, left=Hand(vec(0.22, -0.66, 1.06), vec(0, -0.5, 1), pole=vec(0.5, 0.6, -1)), left_foot=Foot(ank, toe, -d, vec(0, -1, L(0.1, -0.2, t))), right_foot=on_floor(0.13, 0.04, 0.05, 6).mirrored()), s.main, s.also)
    c0, c1 = tp(h, p, 0, 0.165, 0.10), tp(h, p, 0, 0.165, 0.48)
    s.pad_between(c1, c0, 0.32, 0.075, face=-fw(p))
    s.beam((0, -0.52, 0.04), (0, -0.52, 0.86), 0.09, 0.09, up=(0, 1, 0))
    s.beam((0, -0.52, 0.84), tp(h, p, 0, 0.26, 0.30), 0.07, 0.07)
    for sg in (-1, 1):
        g = vec(sg * 0.22, -0.66, 1.06)
        s.tube([(0, -0.54, 0.86), (sg * 0.22, -0.62, 0.92), g + vec(0, -0.04, 0.09)], 0.014, "steel", fillet=0.03)
        s.grip(g + vec(0, 0.035, -0.07), g + vec(0, -0.035, 0.07))
    piv = vec(0.34, h[1], h[2] - 0.02)
    e = ank + d * (ANK + 0.012)
    s.pad(e + vec(0, 0, 0), (0.20, 0.32, 0.024), np.stack([X, toe, -d], 1), "rubber", board=False)
    s.pad(e + d * 0.03, (0.22, 0.34, 0.04), np.stack([X, toe, -d], 1), "frame", board=False)
    s.path([piv, vec(0.34, e[1], e[2]) + d * 0.02, e + d * 0.02], 0.05, "frame2")
    s.cyl(piv - vec(0.05, 0, 0), piv + vec(0.05, 0, 0), 0.07, "frame")
    s.path([(0.34, piv[1], piv[2]), (0.34, -0.52, 0.70), (0, -0.52, 0.70)], 0.06)
    s.box((-0.12, 0.04, 0.025), (0.36, 0.60, 0.05), "frame")
    s.box((-0.12, 0.04, 0.052), (0.33, 0.56, 0.006), "rubber", bevel=0.002)
    s.beam((0, -0.60, 0.04), (0, 0.42, 0.04), 0.09, 0.07)
    s.beam((-0.36, -0.60, 0.035), (0.36, -0.60, 0.035), 0.08, 0.07)
    s.beam((-0.36, 0.42, 0.035), (0.36, 0.42, 0.035), 0.08, 0.07)
    s.stack(0, -0.86, 1.62, 0.32 * t, face=(0, 1, 0), plates=15)


def heel_foot(x, y, z, lift, pole=(0, -1, 0)):
    """Ball of the foot on an edge at (y, z); lift = heel angle, + raised."""
    a = np.radians(lift)
    toe = vec(0, -np.cos(a), -np.sin(a))
    upv = vec(0, -np.sin(a), np.cos(a))
    ball = vec(x, y, z)
    return Foot(ball - toe * 0.148 + upv * (ANK - 0.0), toe, upv, vec(*pole), lift if lift > 0 else 0)


@scene("Standing Calf Raise", "calves", "", az=128, el=8, cover=1)
def _(s, t):
    z = 0.16
    lift = L(-16, 34, t)
    ft = heel_foot(0.11, -0.16, z, lift)
    h = vec(0, 0.02, ft.ankle[2] + 0.905)
    s.person(Pose(hips=h, pitch=2, head=0, left=Hand(vec(0.27, -0.27, h[2] + 0.46), vec(0, 0.2, 1), pole=vec(0.8, 0.2, -1)), left_foot=ft), s.main, s.also)
    s.box((0, -0.22, z / 2), (0.60, 0.22, z), "frame")
    s.box((0, -0.22, z + 0.002), (0.58, 0.20, 0.006), "rubber", bevel=0.002)
    s.beam((0, -0.62, 0.04), (0, 0.46, 0.04), 0.09, 0.08)
    s.beam((-0.38, 0.44, 0.035), (0.38, 0.44, 0.035), 0.08, 0.07)
    s.beam((-0.38, -0.62, 0.035), (0.38, -0.62, 0.035), 0.08, 0.07)
    s.beam((0, -0.62, 0.04), (0, -0.62, 1.70), 0.10, 0.10, up=(0, 1, 0))
    top = h[2] + 0.585
    piv = vec(0, -0.62, 1.42)
    for sg in (-1, 1):
        c = vec(sg * 0.155, 0.03, top)
        s.pad(c, (0.12, 0.30, 0.08), board=False)
        s.path([(sg * 0.10, -0.62, 1.42), (sg * 0.155, -0.30, top + 0.09), (sg * 0.155, 0.12, top + 0.07)], 0.05, "frame2")
        g = vec(sg * 0.27, -0.27, h[2] + 0.46)
        s.tube([(sg * 0.155, -0.28, top + 0.07), (sg * 0.27, -0.28, top + 0.03), g + vec(0, 0.0, -0.09)], 0.013, "steel", fillet=0.03)
        s.grip(g - vec(0, 0, 0.08), g + vec(0, 0, 0.06))
    s.cyl(piv - vec(0.13, 0, 0), piv + vec(0.13, 0, 0), 0.05, "frame")
    s.stack(0, -0.88, 1.70, 0.16 * t, face=(0, 1, 0), plates=15)


@scene("Seated Calf Raise", "calves", "", az=70, el=10, cover=1)
def _(s, t):
    z = 0.14
    lift = L(-14, 32, t)
    ft = heel_foot(0.11, -0.44, z, lift, (0, -0.6, 1))
    h = vec(0, 0.10, 0.50 + SEAT)
    s.person(Pose(hips=h, pitch=6, head=4, left=Hand(vec(0.13, -0.42, 0.90 + 0.05 * t), vec(-1, 0, 0), pole=vec(0.6, 0.4, -1)), left_foot=ft), s.main, s.also)
    s.pad_between((0, 0.28, 0.50), (0, -0.08, 0.50), 0.36, 0.08)
    s.beam((0, 0.10, 0.04), (0, 0.10, 0.42), 0.09, 0.09, up=(0, 1, 0))
    s.box((0, -0.50, z / 2), (0.52, 0.22, z), "frame")
    s.box((0, -0.50, z + 0.002), (0.50, 0.20, 0.006), "rubber", bevel=0.002)
    s.beam((0, -1.06, 0.04), (0, 0.34, 0.04), 0.09, 0.08)
    for y in (-1.06, 0.34):
        s.beam((-0.32, y, 0.035), (0.32, y, 0.035), 0.08, 0.07)
    R, O, P = H.solve(Pose(hips=h, left_foot=ft))
    k = P["shin.L"]
    c = vec(0, k[1] + 0.06, k[2] + 0.095)
    s.pad(c + vec(0, 0, 0.01), (0.40, 0.17, 0.08), rot(X, -4), board=False)
    piv = vec(0, -1.02, 0.44)
    s.beam((0, -1.02, 0.04), piv, 0.08, 0.08, up=(0, 1, 0))
    s.path([piv, c + vec(0, 0.0, 0.09), c + vec(0, 0.10, 0.09)], 0.055, "frame2")
    s.cyl(piv - vec(0.07, 0, 0), piv + vec(0.07, 0, 0), 0.05, "frame")
    q = L(piv, c + vec(0, 0, 0.09), 0.45)
    s.cyl(q - vec(0.24, 0, 0), q + vec(0.24, 0, 0), 0.024, "steel")
    for sg in (-1, 1):
        s.discs(q + vec(sg * 0.05, 0, 0), (sg, 0, 0), (15,))
    g = vec(0, -0.42, 0.90 + 0.05 * t)
    s.path([c + vec(0, -0.10, 0.10), g], 0.035, "frame2")
    s.cyl(g - vec(0.22, 0, 0), g + vec(0.22, 0, 0), 0.013, "steel")
    for sg in (-1, 1):
        s.grip(g + vec(sg * 0.06, 0, 0), g + vec(sg * 0.21, 0, 0))


# -- cardio --------------------------------------------------------------------------------------------------------------------------------------
def console(s, c, tilt=30, w=0.42, h=0.26):
    R = rot(X, -(90 - tilt)) @ rot(Z, 180)
    s.box(c, (w, h, 0.045), "frame", R, 0.012)
    n = R @ Z
    s.box(vec(c) + n * 0.024, (w * 0.86, h * 0.74, 0.006), "screen", R, 0.003)
    s.box(vec(c) + n * 0.028 + R @ vec(-w * 0.2, h * 0.1, 0), (w * 0.24, h * 0.16, 0.002), "lit", R, 0.0005)
    s.box(vec(c) + n * 0.028 + R @ vec(w * 0.18, h * 0.1, 0), (w * 0.16, h * 0.16, 0.002), "blue", R, 0.0005)


@scene("Treadmill Incline Walk", "quads glutes calves", "hamstrings", az=52, el=9)
def _(s, t):
    a = np.radians(7)
    d = vec(0, -np.cos(a), np.sin(a))
    n = vec(0, np.sin(a), np.cos(a))
    deck = lambda y: 0.20 + (0.10 - y) * np.tan(a)  # noqa: E731
    l, r = walk(t, 0.10, 0.25)
    zs = []
    for f in (l, r):
        f.ankle = f.ankle + vec(0, 0, deck(f.ankle[1]))
        f.toe, f.up = rot(X, -7) @ f.toe, rot(X, -7) @ f.up
    sw = 1 if t < 0.5 else -1
    h = vec(0, 0.0, 0.985 + deck(0))
    arm = lambda k: Hand(h + vec(0.26, -0.24 * k - 0.02, 0.10 + 0.10 * max(k, 0)), f=vec(-0.15, -1, 0.5 * k + 0.1), n=vec(-1, 0, 0), pole=vec(0.4, 1, -0.6), grip="fist")  # noqa: E731
    s.person(Pose(hips=h, pitch=6, head=0, left=arm(-sw), right=arm(sw).mirrored(), left_foot=l, right_foot=r), s.main, s.also)
    y0, y1 = 0.80, -0.72
    m = vec(0, (y0 + y1) / 2, deck((y0 + y1) / 2))
    R = np.stack([X, -d, n], 1)
    ln = np.linalg.norm(vec(0, y0 - y1, 0)) / np.cos(a)
    s.box(m - n * 0.006, (0.50, ln, 0.012), "rubber", R, 0.003)
    s.box(m - n * 0.05, (0.50, ln - 0.06, 0.07), "frame", R)
    for sg in (-1, 1):
        s.box(m - n * 0.035 + vec(sg * 0.32, 0, 0), (0.12, ln, 0.10), "frame2", R, 0.02)
        s.beam((sg * 0.38, y1 + 0.04, 0.16), (sg * 0.38, y1 + 0.02, 1.36), 0.07, 0.10, up=(0, 1, 0))
        s.tube([(sg * 0.38, y1 + 0.02, 1.24), (sg * 0.38, y1 + 0.46, 1.20)], 0.022, "frame2")
        s.grip((sg * 0.38, y1 + 0.14, 1.231), (sg * 0.38, y1 + 0.46, 1.20), 0.025)
    s.box((0, y1 - 0.08, deck(y1) + 0.02), (0.74, 0.34, 0.22), "frame", R, 0.05)
    console(s, (0, y1 + 0.0, 1.42), 28, 0.62, 0.32)
    s.beam((-0.38, y1 + 0.02, 1.24), (0.38, y1 + 0.02, 1.24), 0.06, 0.08)
    s.box((0, y0 - 0.02, 0.05), (0.70, 0.10, 0.10), "rubber")
    s.box((0, y1, 0.03), (0.70, 0.10, 0.06), "rubber")


def pedals(crank, t, r=0.17, x=0.12, up_=(0, 0, 1), phase=50):
    """Left and right feet on a crank; t moves half a turn."""
    out = []
    for i, sg in enumerate((1, -1)):
        a = np.radians(phase + 180 * i + 180 * t)
        c = vec(crank) + r * vec(0, -np.cos(a), np.sin(a))
        toe = norm(vec(0, -1, -0.12 + 0.25 * np.sin(a)))
        upv = norm(perp(vec(*up_), toe))
        out.append((c, Foot(vec(x, 0, 0) + c + upv * (ANK + 0.012) - toe * 0.085, toe, upv, vec(0.05, -1, 0.5))))
    return out


def crank_parts(s, crank, ps, x=0.12, color="frame2"):
    s.cyl(vec(crank) - vec(0.10, 0, 0), vec(crank) + vec(0.10, 0, 0), 0.03, "steel")
    for (c, f), sg in zip(ps, (1, -1)):
        k = vec(sg * 0.065, 0, 0)
        s.beam(vec(crank) + k, c + k, 0.022, 0.034, color)
        R = np.stack([X, f.toe, np.cross(X, f.toe)], 1)
        s.box(c + vec(sg * x, 0, 0), (0.10, 0.10, 0.024), "rubber", R)


def cyclist(s, h, p, crank, t, hand, x=0.12, head=0, phase=50, r=0.17, pole=None):
    ps = pedals(crank, t, r, x, phase=phase)
    lf, rf = ps[0][1], ps[1][1].mirrored()
    if pole is not None:
        lf.pole, rf.pole = vec(*pole), mx(vec(*pole))
    s.person(Pose(hips=h, pitch=p, head=head, left=hand, left_foot=lf, right_foot=rf), s.main, s.also)
    crank_parts(s, crank, ps, x)


def saddle(s, c, tilt=0):
    c = vec(c)
    s.pad(c + vec(0, 0.05, -0.03), (0.24, 0.20, 0.06), board=False)
    s.pad(c + vec(0, -0.10, -0.034), (0.09, 0.20, 0.05), board=False)


@scene("Stationary Bike Intervals", "quads", "calves hamstrings glutes", az=56, el=8)
def _(s, t):
    crank = vec(0, -0.24, 0.34)
    h = vec(0, 0.10, 1.03)
    hd = Hand(vec(0.24, -0.56, 1.16), vec(0, -0.55, 0.85), pole=vec(0.5, 0.6, -0.8))
    cyclist(s, h, 16, crank, t, hd)
    saddle(s, h - vec(0, 0, 0.075))
    s.beam((0, 0.10, 0.10), (0, 0.13, 0.90), 0.06, 0.06, "frame2", up=(0, 1, 0))
    s.box((0, -0.34, 0.36), (0.16, 0.62, 0.42), "frame", bevel=0.07)
    s.beam((0, -0.58, 0.40), (0, -0.66, 1.18), 0.08, 0.10, up=(0, 1, 0))
    s.beam((0, -0.72, 0.06), (0, 0.42, 0.10), 0.10, 0.09)
    s.box((0, -0.74, 0.04), (0.52, 0.09, 0.08), "rubber")
    s.box((0, 0.42, 0.04), (0.52, 0.09, 0.08), "rubber")
    console(s, (0, -0.62, 1.30), 32, 0.36, 0.24)
    for sg in (-1, 1):
        s.tube([(0, -0.64, 1.12), (sg * 0.24, -0.62, 1.10), (sg * 0.24, -0.56, 1.10), (sg * 0.24, -0.62, 1.24)], 0.016, "frame2", fillet=0.05)
        s.grip((sg * 0.24, -0.52, 1.10), (sg * 0.24, -0.60, 1.225), 0.019)


@scene("Spin Bike Intervals", "quads glutes", "calves hamstrings", az=56, el=8)
def _(s, t):
    crank = vec(0, -0.16, 0.34)
    h = vec(0, 0.13, 1.03)
    hd = Hand(vec(0.17, -0.68, 1.10), vec(-0.5, -0.8, 0.1), pole=vec(0.6, 0.5, -0.8))
    cyclist(s, h, 44, crank, t, hd, head=14)
    saddle(s, h - vec(0, 0, 0.075))
    s.beam((0, 0.02, 0.30), (0, 0.14, 0.90), 0.05, 0.07, "frame2", up=(0, 1, 0))
    s.beam((0, 0.06, 0.52), (0, -0.62, 0.66), 0.06, 0.09)
    s.beam((0, -0.62, 0.30), (0, -0.62, 1.02), 0.06, 0.08, "frame2", up=(0, 1, 0))
    s.beam((0, 0.40, 0.10), (0, 0.02, 0.50), 0.06, 0.08)
    s.beam((0, -0.86, 0.10), (0, -0.62, 0.66), 0.06, 0.08)
    s.beam((0, -0.84, 0.10), (0, 0.42, 0.10), 0.07, 0.06)
    fw_ = vec(0, -0.62, 0.36)
    s.cyl(fw_ - vec(0.02, 0, 0), fw_ + vec(0.02, 0, 0), 0.25, "ring", n=80, bevel=0.008)
    s.ring(fw_, X, 0.235, 0.020, "frame", squash=1.3)
    s.box((0.055, -0.38, 0.35), (0.03, 0.62, 0.13), "frame", bevel=0.012)
    s.box((0, -0.86, 0.035), (0.56, 0.08, 0.07), "rubber")
    s.box((0, 0.42, 0.035), (0.56, 0.08, 0.07), "rubber")
    for sg in (-1, 1):
        s.tube([(0, -0.62, 1.05), (sg * 0.17, -0.60, 1.07), (sg * 0.17, -0.84, 1.12)], 0.016, "frame", fillet=0.04)
        s.grip((sg * 0.17, -0.62, 1.075), (sg * 0.17, -0.82, 1.117), 0.019)


@scene("Recumbent Bike Session", "quads", "calves glutes", az=60, el=9)
def _(s, t):
    crank = vec(0, -0.62, 0.52)
    h = vec(0, 0.12, 0.62)
    p = -24
    hd = Hand(vec(0.31, 0.06, 0.66), vec(0, -1, 0.05), pole=vec(0.4, 1, -0.1))
    ps = pedals(crank, t, 0.16, 0.12, up_=(0, 0.75, 0.65), phase=40)
    for c, f in ps:
        f.toe = norm(vec(0, -0.62, 0.78)); f.up = norm(vec(0, 0.78, 0.62))
        f.ankle = c + vec(0.12, 0, 0) + f.up * (ANK + 0.012) - f.toe * 0.085
        f.pole = vec(0.08, -0.2, 1)
    s.person(Pose(hips=h, pitch=p, head=-6, left=hd, left_foot=ps[0][1], right_foot=ps[1][1].mirrored()), s.main, s.also)
    crank_parts(s, crank, ps)
    s.pad_between((0, h[1] + 0.12, h[2] - SEAT), (0, h[1] - 0.26, h[2] - SEAT + 0.03), 0.42, 0.08)
    s.pad_between(tp(h, p, 0, -BACK, 0.06), tp(h, p, 0, -BACK, 0.62), 0.40, 0.08, face=fw(p))
    s.beam((0, h[1], 0.20), (0, h[1], h[2] - SEAT - 0.08), 0.12, 0.16, up=(0, 1, 0))
    s.beam(tp(h, p, 0, -BACK - 0.09, 0.30), (0, h[1] + 0.12, h[2] - SEAT - 0.12), 0.06, 0.06)
    s.beam((0, -0.90, 0.16), (0, 0.62, 0.16), 0.10, 0.10)
    s.box((0, -0.70, 0.50), (0.17, 0.52, 0.50), "frame", bevel=0.09)
    s.box((0, -0.92, 0.05), (0.56, 0.09, 0.10), "rubber")
    s.box((0, 0.64, 0.05), (0.56, 0.09, 0.10), "rubber")
    s.beam((0, -0.84, 0.62), (0, -0.78, 1.10), 0.07, 0.10, up=(0, 1, 0))
    console(s, (0, -0.75, 1.20), 24, 0.40, 0.26)
    for sg in (-1, 1):
        s.tube([(sg * 0.16, h[1] + 0.05, 0.50), (sg * 0.31, h[1] + 0.05, 0.50), (sg * 0.31, h[1] + 0.04, 0.66), (sg * 0.31, h[1] - 0.16, 0.67)], 0.015, "frame2", fillet=0.04)
        s.grip((sg * 0.31, h[1] - 0.15, 0.669), (sg * 0.31, h[1] + 0.02, 0.661), 0.019)


@scene("Air Bike Sprints", "quads shoulders", "glutes back core", az=54, el=8)
def _(s, t):
    crank = vec(0, -0.18, 0.34)
    h = vec(0, 0.14, 1.02)
    k = L(-1, 1, t)
    l = Hand(vec(0.25, -0.52 + 0.13 * k, 1.24), vec(0, -0.15, 1), pole=vec(0.6, 0.8, -0.7))
    r = Hand(vec(-0.25, -0.52 - 0.13 * k, 1.24), vec(0, -0.15, 1), pole=vec(-0.6, 0.8, -0.7))
    ps = pedals(crank, t)
    s.person(Pose(hips=h, pitch=14, head=2, left=l, right=r, left_foot=ps[0][1], right_foot=ps[1][1].mirrored()), s.main, s.also)
    crank_parts(s, crank, ps)
    saddle(s, h - vec(0, 0, 0.075))
    s.beam((0, 0.05, 0.16), (0, 0.15, 0.90), 0.05, 0.07, "frame2", up=(0, 1, 0))
    c = vec(0, -0.72, 0.42)
    for x in (-0.09, 0.09):
        for rr in (0.35, 0.27, 0.19, 0.11):
            s.ring(c + vec(x, 0, 0), X, rr, 0.006, "frame2", m=8)
        for q in range(12):
            a = np.radians(30 * q)
            s.cyl(c + vec(x, 0, 0) + 0.05 * vec(0, np.cos(a), np.sin(a)), c + vec(x, 0, 0) + 0.35 * vec(0, np.cos(a), np.sin(a)), 0.004, "frame2", n=8)
    s.ring(c, X, 0.355, 0.016, "frame", squash=5.6)
    for q in range(8):
        a = np.radians(45 * q + 10)
        d = vec(0, np.cos(a), np.sin(a))
        s.box(c + d * 0.17, (0.12, 0.26, 0.012), "frame", np.stack([X, d, np.cross(X, d)], 1), 0.003)
    s.cyl(c - vec(0.10, 0, 0), c + vec(0.10, 0, 0), 0.05, "frame")
    s.beam((0, -1.02, 0.09), (0, 0.44, 0.09), 0.08, 0.07)
    s.box((0, -1.04, 0.035), (0.60, 0.09, 0.07), "rubber")
    s.box((0, 0.44, 0.035), (0.60, 0.09, 0.07), "rubber")
    s.beam((0, -0.36, 0.10), (0, -0.40, 0.92), 0.07, 0.07, up=(0, 1, 0))
    for sg, hh in ((1, l), (-1, r)):
        low = vec(sg * 0.17, -0.44 - 0.06 * k * sg, 0.34)
        s.tube([low, vec(sg * 0.17, -0.45, 0.62), vec(sg * 0.25, hh.at[1] + 0.03, 1.05), hh.at + vec(0, -0.015, 0.10)], 0.017, "frame2", fillet=0.12)
        s.grip(hh.at - vec(0, -0.012, 0.08), hh.at + vec(0, -0.014, 0.09), 0.021)
    console(s, (0, -0.44, 1.02), 38, 0.26, 0.18)


@scene("Elliptical Session", "quads glutes", "hamstrings shoulders back", az=52, el=8)
def _(s, t):
    k = L(-1, 1, t)
    zl, zr = 0.36 + 0.06 * k, 0.36 - 0.06 * k
    yl, yr = 0.02 - 0.24 * k, 0.02 + 0.24 * k
    h = vec(0, 0.06, 1.27)
    mk = lambda x, y, z, q: Foot(vec(x, y, z + ANK), rot(X, 8 * q) @ vec(0, -1, 0), rot(X, 8 * q) @ Z, vec(0, -1, 0.1))  # noqa: E731
    lf, rf = mk(0.12, yl, zl, k), mk(0.12, yr, zr, -k).mirrored()
    l = Hand(vec(0.27, -0.48 + 0.15 * k, 1.62), vec(0, -0.2, 1), pole=vec(0.6, 0.8, -0.8))
    r = Hand(vec(-0.27, -0.48 - 0.15 * k, 1.62), vec(0, -0.2, 1), pole=vec(-0.6, 0.8, -0.8))
    s.person(Pose(hips=h, pitch=6, head=0, left=l, right=r, left_foot=lf, right_foot=rf), s.main, s.also)
    c = vec(0, 0.72, 0.40)
    s.cyl(c - vec(0.05, 0, 0), c + vec(0.05, 0, 0), 0.30, "frame", n=72, bevel=0.02)
    s.cyl(c - vec(0.055, 0, 0), c + vec(0.055, 0, 0), 0.19, "frame2", n=64)
    for sg, y, z, hh, q in ((1, yl, zl, l, k), (-1, yr, zr, r, -k)):
        s.box((sg * 0.12, y - 0.06, z - 0.02), (0.15, 0.40, 0.04), "rubber", rot(X, 8 * q), 0.015)
        an = np.radians(180 if q > 0 else 0)
        pin = c + vec(sg * 0.10, -0.19 * q, 0.02 * q)
        s.beam((sg * 0.12, y + 0.10, z - 0.05), pin, 0.045, 0.045, "frame2")
        s.cyl(pin - vec(sg * 0.05, 0, 0), pin + vec(sg * 0.03, 0, 0), 0.03, "steel")
        joint = vec(sg * 0.22, -0.60 - 0.10 * q, 0.40)
        s.beam((sg * 0.13, y - 0.22, z - 0.04), joint, 0.045, 0.045, "frame2")
        mid = vec(sg * 0.22, -0.62, 1.02)
        s.tube([joint, mid, vec(sg * 0.27, hh.at[1] - 0.03, 1.40), hh.at + vec(0, -0.02, 0.12)], 0.018, "frame2", fillet=0.12)
        s.grip(hh.at - vec(0, -0.018, 0.10), hh.at + vec(0, -0.018, 0.11), 0.021)
        s.cyl(mid - vec(sg * 0.10, 0, 0), mid + vec(sg * 0.02, 0, 0), 0.03, "frame")
    s.beam((0, -0.72, 0.10), (0, -0.62, 1.34), 0.10, 0.12, up=(0, 1, 0))
    s.beam((0, -0.86, 0.09), (0, 1.04, 0.09), 0.12, 0.10)
    s.box((0, -0.86, 0.04), (0.60, 0.10, 0.08), "rubber")
    s.box((0, 1.04, 0.04), (0.60, 0.10, 0.08), "rubber")
    console(s, (0, -0.58, 1.46), 28, 0.40, 0.26)


@scene("Rowing Machine Intervals", "back quads", "biceps hamstrings core", az=66, el=11, cover=1)
def _(s, t):
    ank_y = -0.62
    h = vec(0, L(-0.22, 0.26, t), 0.46)
    c = L((0, -0.92, 0.62), (0, h[1] - 0.22, 0.74), t)
    n = norm(vec(0, 0.80, 0.60))
    s.person(Pose(hips=h, pitch=L(22, -18, t), head=L(6, -6, t), left=Hand(vec(c[0] + 0.20, c[1], c[2]), vec(-1, 0, 0), pole=vec(0.7, 0.8, -0.4)), left_foot=on_plate(0.12, -0.66, 0.24, n, (0, -0.6, 0.8), 0, pole=(0.12, -0.3, 1))), s.main, s.also)
    s.beam((0, -0.86, 0.27), (0, 0.92, 0.33), 0.06, 0.08, "frame2")
    s.pad((0, h[1] + 0.02, h[2] - SEAT - 0.02), (0.32, 0.26, 0.05), board=False)
    s.box((0, h[1] + 0.02, h[2] - SEAT - 0.07), (0.12, 0.16, 0.05), "frame")
    Rm = np.stack([X, norm(np.cross(n, X)), n], 1)
    for sg in (-1, 1):
        s.pad(vec(sg * 0.12, -0.70, 0.27) - n * 0.012, (0.13, 0.34, 0.024), Rm, "rubber", board=False)
        q = vec(sg * 0.12, -0.70, 0.27) + n * 0.10
    s.beam((-0.18, -0.72, 0.24), (0.18, -0.72, 0.24), 0.05, 0.05)
    f = vec(0, -1.16, 0.46)
    s.cyl(f - vec(0.08, 0, 0), f + vec(0.08, 0, 0), 0.30, "frame", n=80, bevel=0.03)
    for x in (-0.082, 0.082):
        for rr in (0.25, 0.20, 0.15, 0.10):
            s.ring(f + vec(x, 0, 0), X, rr, 0.006, "frame2", m=8)
    s.beam((0, -1.16, 0.10), (0, -0.84, 0.30), 0.08, 0.10)
    s.beam((-0.30, -1.22, 0.04), (0.30, -1.22, 0.04), 0.08, 0.07)
    s.beam((-0.24, 0.92, 0.04), (0.24, 0.92, 0.04), 0.07, 0.06)
    s.beam((0, 0.92, 0.04), (0, 0.92, 0.32), 0.06, 0.06, up=(0, 1, 0))
    s.beam((0, -1.16, 0.12), (0, -1.16, 0.20), 0.10, 0.10, up=(0, 1, 0))
    s.cyl(c - vec(0.27, 0, 0), c + vec(0.27, 0, 0), 0.013, "steel")
    for sg in (-1, 1):
        s.grip(c + vec(sg * 0.12, 0, 0), c + vec(sg * 0.27, 0, 0))
    s.cable(c, (0, -0.90, 0.60))
    s.box((0, -0.92, 0.60), (0.08, 0.10, 0.07), "frame")
    s.beam((0, -1.12, 0.74), (0, -0.98, 1.02), 0.035, 0.05, "frame2")
    console(s, (0, -0.96, 1.08), 20, 0.20, 0.18)


@scene("Stair Climber Session", "glutes quads", "calves hamstrings", az=124, el=9)
def _(s, t):
    """Moving staircase with rails; the person climbs towards the console."""
    rise, run = 0.205, 0.245
    base_z = 0.40
    steps = [(0.44 - i * run, base_z + i * rise) for i in range(4)]
    sw = t < 0.5
    y1, z1 = steps[1]
    y2, z2 = steps[2]
    lf = on_floor(0.10, (y2 if sw else y1) - 0.02, z2 if sw else z1, 4)
    rf = on_floor(0.10, (y1 if sw else y2) - 0.02, z1 if sw else z2, 4).mirrored()
    for f, hi in ((lf, sw), (rf, not sw)):
        f.pole = vec(0.08 * np.sign(f.ankle[0]), -1, 0.5)
    h = vec(0, y1 - 0.05, z1 + 1.0)
    s.person(Pose(hips=h, pitch=10, head=0, left=Hand(vec(0.33, h[1] - 0.44, h[2] + 0.02), vec(0, -1, 0.1), f=vec(0, -0.3, -1), pole=vec(0.5, 1, -0.2)), left_foot=lf, right_foot=rf), s.main, s.also)
    for y, z in steps:
        s.box((0, y - run / 2 + 0.06, z - 0.02), (0.56, run + 0.02, 0.04), "rubber")
        s.box((0, y + 0.06 + 0.0, z - rise / 2 - 0.02), (0.56, 0.02, rise - 0.02), "frame")
    for sg in (-1, 1):
        x = sg * 0.33
        pts = [(0.62, 0.06), (0.62, base_z - 0.05), (0.50, base_z + 0.10), (0.44 - 3.4 * run, base_z + 3.4 * rise + 0.05), (-0.62, base_z + 3.4 * rise + 0.05), (-0.62, 0.06)]
        v = [(x - 0.03, y, z) for y, z in pts] + [(x + 0.03, y, z) for y, z in pts]
        n = len(pts)
        faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        s.add("side", v, [f[::-1] for f in faces], "frame", bevel=0.012)
        s.tube([(x, 0.52, base_z + 0.30), (x, 0.46, base_z + 1.02), (x, h[1] - 0.10, h[2] - 0.12), (x, h[1] - 0.44, h[2] + 0.02), (x, -0.62, h[2] + 0.14), (x, -0.62, base_z + 0.70)], 0.022, "frame2", fillet=0.12)
        s.grip((x, h[1] - 0.34, h[2] - 0.022), (x, h[1] - 0.52, h[2] + 0.055), 0.025)
    s.beam((0, -0.64, base_z + 0.70), (0, -0.62, h[2] + 0.20), 0.10, 0.10, up=(0, 1, 0))
    s.beam((-0.33, -0.62, h[2] + 0.12), (0.33, -0.62, h[2] + 0.12), 0.06, 0.06)
    console(s, (0, -0.58, h[2] + 0.32), 26, 0.50, 0.30)
    s.box((0, 0.66, 0.11), (0.60, 0.26, 0.22), "frame", bevel=0.02)
    s.box((0, 0.66, 0.222), (0.56, 0.22, 0.006), "rubber", bevel=0.002)


@scene("Ski Erg Intervals", "lats abs", "triceps core", az=58, el=7, cover=1)
def _(s, t):
    h, p = L((0, 0.0, 1.0), (0, 0.20, 0.86), t), L(4, 48, t)
    at = L((0.17, -0.34, 1.92), (0.22, -0.02, 0.80), t)
    s.person(Pose(hips=h, pitch=p, head=p * 0.5, left=Hand(at, norm(L((-0.2, -0.7, 0.8), (0, -1, 0.3), t)), pole=vec(0.5, 0.8, -0.3)), left_foot=feet(0.13, 0.02)), s.main, s.also)
    y = -0.78
    s.beam((0, y, 0.0), (0, y, 2.12), 0.13, 0.08, up=(0, 1, 0))
    s.box((0, y + 0.10, 0.02), (0.60, 0.42, 0.04), "frame")
    f = vec(0, y - 0.02, 2.10)
    s.cyl(f - vec(0, 0.09, 0), f + vec(0, 0.09, 0), 0.24, "frame", n=72, bevel=0.03)
    for rr in (0.20, 0.16, 0.12, 0.08):
        s.ring(f + vec(0, 0.092, 0), Y, rr, 0.005, "frame2", m=8)
    s.beam((-0.20, y + 0.10, 2.14), (0.20, y + 0.10, 2.14), 0.05, 0.05)
    for sg in (-1, 1):
        q = at if sg == 1 else mx(at)
        top = vec(sg * 0.19, y + 0.14, 2.10)
        s.pulley(top, X, 0.035)
        ax = norm(L((-0.2 * sg, -0.7, 0.8), (0, -1, 0.3), t))
        s.cable(top, q + ax * 0.10)
        s.grip(q - ax * 0.07, q + ax * 0.09)
    console(s, (0, y + 0.10, 1.36), 16, 0.22, 0.20)


@scene("Heavy Bag Rounds", "shoulders core", "triceps chest", az=58, el=6, cover=1)
def _(s, t):
    bag = vec(0.05, -0.98, 1.22)
    r = 0.18
    s.cyl(bag - vec(0, 0, 0.56), bag + vec(0, 0, 0.56), r, "band", n=72, bevel=0.03)
    for z in (-0.44, 0.44):
        s.cyl(bag + vec(0, 0, z - 0.02), bag + vec(0, 0, z + 0.02), r + 0.004, "rubber", n=72, bevel=0.003)
    top = bag + vec(0, 0, 0.98)
    for q in range(4):
        a = np.radians(45 + 90 * q)
        s.tube([bag + vec(r * 0.85 * np.cos(a), r * 0.85 * np.sin(a), 0.56), top], 0.006, "steel")
    s.beam((0.05, -0.98, 2.24), (0.05, -1.62, 2.24), 0.08, 0.08)
    s.beam((0.05, -1.62, 0.0), (0.05, -1.62, 2.28), 0.10, 0.10, up=(0, 1, 0))
    s.beam((0.05, -1.30, 2.22), (0.05, -1.62, 1.88), 0.06, 0.06)
    s.beam((-0.45, -1.62, 0.04), (0.55, -1.62, 0.04), 0.09, 0.08)
    s.beam((0.05, -1.90, 0.04), (0.05, -1.10, 0.04), 0.09, 0.08)
    h = vec(0.02, 0.02, 0.95)
    guard = lambda sg: Hand(vec(sg * 0.12, -0.32, 1.52), f=vec(-sg * 0.1, -0.5, 1), n=vec(-sg, 0.2, 0), pole=vec(sg * 0.4, -0.2, -1), grip="fist")  # noqa: E731
    punch = Hand(vec(-0.02, -0.72, 1.46), f=vec(0.05, -1, 0.05), n=vec(0, 0, -1), pole=vec(-0.7, 0.1, -0.7), grip="fist")
    lf = on_floor(0.16, -0.24, 0, 10)
    rf = Foot(vec(-0.17, 0.32, ANK + 0.05), vec(-0.45, -1, -0.45), vec(-0.1, -0.45, 1), vec(-0.3, -1, 0.1), 22)
    po = Pose(hips=h, pitch=8, twist=L(-14, 34, t), head=4, left=guard(1), right=guard(-1) if t < 0.5 else punch, left_foot=lf, right_foot=rf)
    s.person(po, s.main, s.also)
    R, O, P = H.solve(po)
    for sg, k in ((1, "L"), (-1, "R")):
        c = P[f"hand.{k}"] + R[f"hand.{k}"] @ (0.55 * (H.JOINT[f"f31.{k}"] - H.JOINT[f"wrist.{k}"]))
        d = norm(R[f"hand.{k}"] @ (H.JOINT[f"f31.{k}"] - H.JOINT[f"wrist.{k}"]))
        s.ball(c + d * 0.045, 0.082, "blue", 32, 16)
        s.cyl(c - d * 0.10, c, 0.052, "blue", bevel=0.01)


@scene("Jump Rope Intervals", "calves", "quads shoulders", az=28, el=6, cover=1)
def _(s, t):
    z = 0.09 * t
    h = vec(0, 0.0, 1.0 + z)
    at = vec(0.38, -0.10, 1.10 + z)
    ft = heel_foot(0.09, -0.12, z + 0.0, 24 + 14 * t)
    s.person(Pose(hips=h, pitch=2, left=Hand(at, vec(1, -0.2, 0.0), pole=vec(0.5, 1, -0.6)), left_foot=ft), s.main, s.also)
    s.grip(at - vec(0.05, 0, 0), at + vec(0.10, -0.02, 0))
    s.grip(mx(at) + vec(0.05, 0, 0), mx(at) + vec(-0.10, -0.02, 0))
    a = at + vec(0.10, -0.02, 0)
    pts = []
    for q in np.linspace(-1, 1, 41):
        w = 0.48 * np.sin(q * np.pi / 2) * (1 + 0.55 * (1 - q * q))
        if t < 0.5:  # over the head
            pts.append(vec(w, 0.12 * (1 - q * q), a[2] + (2.12 - a[2]) * (1 - q ** 4)))
        else:  # under the feet
            pts.append(vec(w, -0.10 * (1 - q * q), a[2] - (a[2] - 0.025) * (1 - q ** 4)))
    pts[0], pts[-1] = mx(a), a
    s.tube(pts, 0.006, "band")


# -- accessories ---------------------------------------------------------------------------------------------------------------------------------------
@scene("Band Pull-Apart", "shoulders upper_back", "", az=148, el=7, cover=1)
def _(s, t):
    at = L((0.20, -0.56, 1.42), (0.74, -0.14, 1.42), t)
    s.person(Pose(hips=STAND, left=Hand(at, vec(0, 0, 1), pole=vec(0.8, 0.5, -0.3)), left_foot=feet(0.14)), s.main, s.also)
    s.tube([mx(at), vec(0, at[1] - 0.02 * (1 - t), at[2] - 0.05 * (1 - t)), at], 0.012, "band", fillet=0.12)
    for q in (at, mx(at)):
        s.tube([q - vec(0, 0, 0.05), q + vec(0, 0, 0.05)], 0.013, "band")


@scene("Band Lateral Walk", "glutes", "quads", az=20, el=7, cover=1)
def _(s, t):
    x = L(0.13, 0.30, t)
    h = vec(0.05 * t, 0.14, 0.88)
    lf = on_floor(x, 0.0, 0, 6, (0.2, -1, 0.1))
    rf = on_floor(0.13, 0.0, 0, 6, (0.2, -1, 0.1)).mirrored()
    po = Pose(hips=h, pitch=22, head=4, left=Hand(vec(0.05, -0.30, 1.20), f=vec(-0.8, -0.3, 0.3), n=vec(0, 0.5, 0.5), pole=vec(0.6, -0.1, -1), grip="fist"), left_foot=lf, right_foot=rf)
    j = s.person(po, s.main, s.also)
    a, b = j["ankle.L"] + (j["knee.L"] - j["ankle.L"]) * 0.32, j["ankle.R"] + (j["knee.R"] - j["ankle.R"]) * 0.32
    pts = []
    for q in np.linspace(0, 2 * np.pi, 49):
        e = np.clip(1.6 * np.cos(q), -1, 1)
        m = L(b, a, (e + 1) / 2)
        pts.append(m + vec(0.058 * np.cos(q), 0.062 * np.sin(q) + 0.012, 0))
    for dz in (-0.024, -0.008, 0.008, 0.024):
        s.tube([p + vec(0, 0, dz) for p in pts], 0.0095, "band")


@scene("Ab Wheel Rollout", "abs", "lats shoulders", az=62, el=10, cover=1)
def _(s, t):
    kn = vec(0, 0.40, 0.055)
    if t < 0.5:
        h = kn + vec(0, -0.12, 0.44)
        sh = vec(0, -0.20, 0.72)
        w = vec(0, -0.44, 0.09)
    else:
        h = kn + vec(0, -0.40, 0.21)
        sh = vec(0, -0.44, 0.36)
        w = vec(0, -0.98, 0.09)
    p = lean(h, sh)
    s.person(Pose(hips=h, pitch=p - 6, flex=14, head=p - 6, left=Hand(w + vec(0.14, 0, 0), vec(-1, 0, 0), pole=vec(0.7, 0.4, 0.6)), left_foot=kneel(0.11, kn[1], 0.012)), s.main, s.also)
    mat(s, -1.25, 0.95)
    c = w + vec(0, 0, 0.012)
    s.cyl(c - vec(0.035, 0, 0), c + vec(0.035, 0, 0), 0.088, "rubber", n=56, bevel=0.012)
    s.cyl(c - vec(0.037, 0, 0), c + vec(0.037, 0, 0), 0.055, "band", n=40)
    s.cyl(c - vec(0.21, 0, 0), c + vec(0.21, 0, 0), 0.012, "steel")
    for sg in (-1, 1):
        s.grip(c + vec(sg * 0.07, 0, -0.0), c + vec(sg * 0.21, 0, 0), 0.018)


@scene("Medicine Ball Slam", "core lats", "shoulders glutes", az=48, el=7)
def _(s, t):
    h, p = L((0, 0, 1.0), (0, 0.24, 0.70), t), L(-4, 46, t)
    c = L((0, -0.10, 2.02), (0, -0.44, 0.34), t)
    n = L((-1, 0, 0.1), (-1, 0, 0.1), t)
    f = L((0, 0, 1), (0, -0.35, -1), t)
    s.person(Pose(hips=h, pitch=p, head=p * 0.7, left=Hand(c + vec(0.145, 0, -0.02 if t < 0.5 else 0.03), f=f, n=n, pole=vec(1, 0.2, -0.2), grip="relaxed"), left_foot=feet(0.20, yaw=14)), s.main, s.also)
    s.ball(c, 0.135, "blue")
    s.ring(c, Y, 0.134, 0.004, "frame", m=6)


@scene("Medicine Ball Russian Twist", "obliques abs", "", az=36, el=11, cover=1)
def _(s, t):
    h = vec(0, 0.10, 0.012 + 0.085)
    tw = L(38, -38, t)
    p = -36
    c = L((0.36, -0.10, 0.36), (-0.36, -0.10, 0.36), t)
    side = c / np.linalg.norm(c[:2])
    po = Pose(hips=h, pitch=p, flex=22, twist=tw, head=-6, head_yaw=tw * 0.5,
              left=Hand(c + vec(0.06, -0.10, 0.02), f=vec(0.3, -0.5, -0.4), n=vec(-0.4, 0.9, 0), pole=vec(0.6, 0.3, 0.4), grip="relaxed"),
              right=Hand(c + vec(-0.06, -0.10, 0.02), f=vec(-0.3, -0.5, -0.4), n=vec(0.4, 0.9, 0), pole=vec(-0.6, 0.3, 0.4), grip="relaxed"),
              left_foot=Foot(vec(0.10, -0.62, 0.22), vec(0, -0.9, 0.5), vec(0, 0.5, 0.9), vec(0.05, -0.2, 1)))
    s.person(po, s.main, s.also)
    s.ball(c, 0.115, "blue")
    s.ring(c, Z, 0.114, 0.004, "frame", m=6)
    mat(s, -0.85, 0.75)


@scene("Wall Ball Shot", "quads shoulders", "glutes triceps", az=82, el=7)
def _(s, t):
    h, p, ft = squat(1 - t, (0, 0.24, 0.52), 18)
    c = L(tp(h, p, 0, 0.27, 0.42), (0, -0.30, 2.06), t)
    s.person(Pose(hips=h, pitch=p, head=-8 - 10 * t, left=Hand(c + vec(0.10, 0.075, -0.075), f=L((-0.1, -0.2, 1), (-0.1, -0.3, 1), t), n=vec(-0.7, -0.6, 0.35), pole=vec(0.5, -0.4, -1), grip="relaxed"), left_foot=ft), s.main, s.also)
    s.ball(c, 0.15, "blue")
    s.ring(c, Y, 0.149, 0.004, "frame", m=6)
    s.box((0.0, -1.02, 1.25), (1.5, 0.05, 2.5), "frame2", bevel=0.004)
    for r in (0.20, 0.12):
        s.ring((0, -0.99, 2.18), Y, r, 0.010, "band", m=8)


def straps(s, anchor, hands, axes):
    a = vec(anchor)
    s.cyl(a - vec(0, 0, 0.05), a + vec(0, 0, 0.02), 0.022, "steel")
    m = a - vec(0, 0, 0.10)
    s.tube([a - vec(0, 0, 0.05), m], 0.010, "band")
    for q, ax in zip(hands, axes):
        ax = norm(ax)
        d = norm(m - q)
        j = q + d * 0.17
        s.tube([m, j], 0.011, "band")
        s.tube([q - ax * 0.062, j], 0.007, "frame")
        s.tube([q + ax * 0.062, j], 0.007, "frame")
        s.grip(q - ax * 0.062, q + ax * 0.062)


def strap_frame(s, y, z=2.36, w=1.5):
    for sg in (-1, 1):
        s.beam((sg * w / 2, y, 0.0), (sg * w / 2, y, z), 0.08, 0.08, up=(0, 1, 0))
        s.beam((sg * w / 2, y - 0.45, 0.04), (sg * w / 2, y + 0.45, 0.04), 0.08, 0.08)
    s.beam((-w / 2, y, z), (w / 2, y, z), 0.08, 0.08)


@scene("Suspension Row", "upper_back lats", "biceps", az=122, el=7, cover=1, lens=60)
def _(s, t):
    ank = vec(0, -0.62, ANK + 0.02)
    a = np.radians(L(44, 60, t))
    d = vec(0, np.cos(a), np.sin(a))
    h = ank + d * 0.905
    p = lean(h, h + d)
    sh = h + d * 0.476
    fr = fw(p)
    c = L(sh + norm(vec(0, -0.62, 0.42)) * 0.60, sh + fr * 0.19 - d * 0.10, t)
    q = c + vec(0.20 + 0.06 * t, 0, 0)
    ax = L((-1, 0, 0), (0, 0.1, 1), t)
    n = norm(vec(0, 0.35, 1))
    s.person(Pose(hips=h, pitch=p, head=p + 12, left=Hand(q, ax, pole=vec(0.5, 0.7, -0.9)), left_foot=Foot(ank + vec(0.11, 0, 0), vec(0, -1, 0.45), vec(0, 0.45, 1), vec(0, -0.5, 1))), s.main, s.also)
    straps(s, (0, -0.88, 2.32), (q, mx(q)), (ax, mx(vec(*ax))))
    strap_frame(s, -0.88)


@scene("Suspension Push-up", "chest", "triceps core", az=44, el=9, cover=1, lens=60)
def _(s, t):
    z = L(0.98, 0.70, t)
    h, p, d = plank_line((0, 0.92, 0.135), z)
    q = L((0.22, -0.42, 0.42), (0.40, -0.40, 0.46), t)
    sh = h + d * 0.476
    q = vec(q[0], sh[1] - 0.12, L(z - 0.58, z - 0.18, t))
    ax = vec(-1, 0, 0)
    s.person(Pose(hips=h, pitch=p, head=p - 14, left=Hand(q, ax, pole=vec(0.8, 0.8, 0.4)), left_foot=Foot(vec(0.09, 0.92, 0.135), vec(0, -0.55, -1), vec(0, -1, 0.55), vec(0, 0, -1), 50)), s.main, s.also)
    straps(s, (0, sh[1] - 0.05, 2.32), (q, mx(q)), (ax, -ax))
    strap_frame(s, sh[1] - 0.05)


@scene("Suspension Knee Tuck", "abs", "shoulders", az=56, el=9, cover=1, lens=60)
def _(s, t):
    zf = 0.46
    sh = vec(0, -0.52, 0.60)
    if t < 0.5:
        ank = vec(0.10, 0.90, zf)
        d = norm(vec(0, sh[1] - ank[1], sh[2] - ank[2]))
        h = vec(0, ank[1], ank[2]) + d * 0.905
        ft = Foot(ank, vec(0, 0.45, -1), vec(0, -1, -0.45), vec(0, 0, -1))
    else:
        h = vec(0, -0.14, 0.86)
        ank = vec(0.10, 0.16, zf)
        ft = Foot(ank, vec(0, 0.45, -1), vec(0, -1, -0.45), vec(0, -1, -0.3))
    p = lean(h, sh)
    s.person(Pose(hips=h, pitch=p, flex=10 * t, head=p - 10, left=Hand(vec(0.22, -0.56, 0.012), f=vec(0, -1, 0), n=vec(0, 0, -1), pole=vec(0.6, 1, 0.2), grip="flat"), left_foot=ft), s.main, s.also)
    y = 0.56
    a = vec(0, y, 2.32)
    m = a - vec(0, 0, 0.10)
    s.tube([a, m], 0.010, "band")
    for sg in (-1, 1):
        q = vec(sg * 0.10, ank[1] - 0.05, zf - 0.05)
        s.tube([m, q + vec(0, 0.02, 0.22)], 0.011, "band")
        s.tube([q + vec(-0.055, 0, 0), q + vec(0, 0.02, 0.22), q + vec(0.055, 0, 0), q + vec(0, 0, -0.03), q + vec(-0.055, 0, 0)], 0.009, "frame", fillet=0.03)
    strap_frame(s, y)
    mat(s, -0.98, 0.50)


@scene("Battle Rope Waves", "shoulders", "core back", az=36, el=10)
def _(s, t):
    h, p = vec(0, 0.20, 0.80), 28
    k = L(1, -1, t)
    l = Hand(vec(0.24, -0.34, 0.98 + 0.17 * k), vec(0, -1, 0.3 * k), pole=vec(0.5, 1, -0.5), grip="thick")
    r = Hand(vec(-0.24, -0.34, 0.98 - 0.17 * k), vec(0, -1, -0.3 * k), pole=vec(-0.5, 1, -0.5), grip="thick")
    s.person(Pose(hips=h, pitch=p, head=6, left=l, right=r, left_foot=on_floor(0.24, 0.0, 0, 16, (0.4, -1, 0.2))), s.main, s.also)
    an = vec(0, -2.55, 0.10)
    for hh, kk, sg in ((l, k, 1), (r, -k, -1)):
        a = hh.at + vec(0, 0.10, -0.02)
        pts = [a, hh.at - vec(0, 0.06, 0)]
        for q in np.linspace(0.08, 1, 40):
            base_ = L(hh.at - vec(0, 0.06, 0), an + vec(sg * 0.03, 0, -0.05), q)
            w = (1 - q) ** 0.55 * np.sin(q * 3.3 * np.pi) * 0.23 * kk
            z = base_[2] * (1 - q) ** 0.5 + w
            pts.append(vec(base_[0] + sg * 0.05 * np.sin(np.pi * q), base_[1], max(z, 0.022)))
        s.tube(pts, 0.021, "rubber", n=16)
        s.grip(hh.at + vec(0, 0.10, -0.0), hh.at - vec(0, 0.08, 0), 0.025)
    s.box((0, -2.62, 0.09), (0.20, 0.10, 0.18), "frame")
    s.ring((0, -2.55, 0.10), X, 0.05, 0.010, "steel", m=8)


def sled_parts(s, y, kgs=(20, 20)):
    for sg in (-1, 1):
        s.tube([(sg * 0.28, y + 0.46, 0.09), (sg * 0.28, y + 0.38, 0.025), (sg * 0.28, y - 0.38, 0.025), (sg * 0.28, y - 0.46, 0.09)], 0.026, "steel", fillet=0.06)
        s.beam((sg * 0.28, y - 0.34, 0.07), (sg * 0.28, y + 0.34, 0.07), 0.05, 0.05)
        s.cyl((sg * 0.28, y + 0.30, 0.05), (sg * 0.28, y + 0.30, 1.02), 0.024, "frame2")
        s.grip((sg * 0.28, y + 0.30, 0.62), (sg * 0.28, y + 0.30, 1.00), 0.028)
    for yy in (-0.28, 0.0, 0.28):
        s.beam((-0.28, y + yy, 0.08), (0.28, y + yy, 0.08), 0.07, 0.04)
    s.cyl((0, y, 0.08), (0, y, 0.48), 0.026, "steel")
    p = vec(0, y, 0.105)
    s.discs(p, (0, 0, 1), kgs)


@scene("Sled Push", "quads glutes", "calves chest", az=56, el=9)
def _(s, t):
    y = -1.12
    p = 52
    h = vec(0, 0.02, 0.78)
    q = vec(0.28, y + 0.30, 0.86)
    a = Foot(vec(0.11, -0.10, 0.22), vec(0, -1, -0.6), vec(0, -0.6, 1), vec(0, -1, 0.0), 26)
    b = Foot(vec(0.11, 0.70, 0.15), vec(0, -0.75, -0.9), vec(0, -0.9, 0.75), vec(0, -1, -0.4), 40)
    lf, rf = (a, b.mirrored()) if t < 0.5 else (b, a.mirrored())
    s.person(Pose(hips=h, pitch=p, head=34, left=Hand(q, vec(0, 0, 1), pole=vec(0.8, 0.2, -0.6)), left_foot=lf, right_foot=rf), s.main, s.also)
    sled_parts(s, y)


@scene("Sled Pull", "quads", "glutes calves lats forearms", az=58, el=9)
def _(s, t):
    y = -1.75
    h, p = vec(0, 0.10, 0.80), L(16, 0, t)
    c = L((0, -0.62, 0.92), (0, -0.20, 0.90), t)
    lf, rf = on_floor(0.13, -0.20 + 0.36 * t, 0, 6), on_floor(0.13, 0.16 - 0.36 * t, 0, 6).mirrored()
    s.person(Pose(hips=h, pitch=p, head=0, left=Hand(c + vec(0.09, 0, 0), vec(0, -0.2, 1), pole=vec(0.5, 0.9, -0.6)), left_foot=lf, right_foot=rf), s.main, s.also)
    for sg in (-1, 1):
        s.tube([c + vec(sg * 0.09, 0.02, -0.14), c + vec(sg * 0.09, 0, 0.09), c + vec(sg * 0.06, -0.10, 0.02), (sg * 0.02, y + 0.42, 0.14)], 0.012, "band", fillet=0.05)
    sled_parts(s, y)


def box(s, c, size, mat_="wood"):
    s.box(c, size, mat_, bevel=0.006)
    x, y, z = c
    for sg in (-1, 1):
        s.box((x + sg * size[0] / 2, y, z + size[2] * 0.22), (0.004, 0.13, 0.035), "frame", bevel=0.001)


@scene("Box Step-up", "quads glutes", "hamstrings", az=56, el=8, cover=1)
def _(s, t):
    z = 0.46
    yb = -0.42
    lf = on_floor(0.10, yb + 0.02, z, 4, (0.08, -1, 0.3))
    if t < 0.5:
        h = vec(0, 0.02, 1.0)
        p = 16
        rf = Foot(vec(-0.11, 0.12, ANK + 0.03), vec(0, -1, -0.3), vec(0, -0.3, 1), vec(0, -1, 0), 16)
    else:
        h = vec(0, yb + 0.05, 1.0 + z)
        p = 2
        rf = Foot(vec(-0.11, yb - 0.20, z + 0.50), vec(0, -1, -0.2), vec(0, -0.2, 1), vec(0, -1, 0.6))
    sw = L(1, -1, t)
    arm = lambda k: Hand(h + vec(0.26, -0.20 * k - 0.04, 0.10 + 0.08 * max(k, 0)), f=vec(-0.15, -1, 0.5 * k + 0.1), n=vec(-1, 0, 0), pole=vec(0.4, 1, -0.6), grip="fist")  # noqa: E731
    s.person(Pose(hips=h, pitch=p, head=0, left=arm(-sw), right=arm(sw).mirrored(), left_foot=lf, right_foot=rf), s.main, s.also)
    box(s, (0, yb - 0.04, z / 2), (0.66, 0.50, z))


@scene("Box Jump", "quads glutes", "calves", az=56, el=7, cover=1, lens=60)
def _(s, t):
    z = 0.50
    yb = -0.72
    if t < 0.5:
        h, p = vec(0, 0.22, 0.66), 44
        ft = on_floor(0.14, 0.0, 0, 10, (0.2, -1, 0.2))
        hd = Hand(vec(0.30, 0.46, 0.86), f=vec(0, 0.6, -0.6), n=vec(-1, 0, 0), pole=vec(0.4, 0.4, 1), grip="relaxed")
    else:
        h, p = vec(0, yb + 0.26, z + 0.66), 34
        ft = on_floor(0.14, yb + 0.06, z, 10, (0.2, -1, 0.2))
        hd = Hand(vec(0.24, h[1] - 0.62, h[2] + 0.40), f=vec(0, -1, 0.1), n=vec(-1, 0, 0), pole=vec(0.6, 0.2, -1), grip="relaxed")
    s.person(Pose(hips=h, pitch=p, head=8, left=hd, left_foot=ft), s.main, s.also)
    box(s, (0, yb - 0.02, z / 2), (0.76, 0.60, z))


@scene("Bulgarian Split Squat", "quads glutes", "hamstrings", az=62, el=8, cover=1)
def _(s, t):
    z = 0.42
    h = L((0, 0.02, 0.92), (0, 0.06, 0.58), t)
    rf = Foot(vec(-0.10, 0.74, z + 0.10), vec(0, 0.9, -0.3), vec(0, -0.2, -1), vec(0, -1, -0.8))
    s.person(Pose(hips=h, pitch=L(8, 16, t), head=4, left=Hand(h + vec(0.27, -0.05, -0.12), vec(0, -1, 0), pole=vec(0.3, 1, 0), grip="thick"), left_foot=on_floor(0.10, -0.36, 0, 4), right_foot=rf), s.main, s.also)
    for sg in (-1, 1):
        s.dumbbell(h + vec(sg * 0.27, -0.05, -0.12), (0, 1, 0), 0.9)
    box(s, (0, 0.86, z / 2), (0.66, 0.42, z))


@scene("Stability Ball Crunch", "abs", "", az=62, el=9, cover=1)
def _(s, t):
    r = 0.32
    c = vec(0, 0.16, r)
    h = vec(0, -0.12, 0.60)
    p = L(-98, -84, t)
    s.person(behind_head(Pose(hips=h, pitch=p, flex=L(-22, 42, t), head=L(-104, -28, t), left_foot=feet(0.17, -0.55, 8, pole=(0.05, -0.4, 1)))), s.main, s.also)
    s.ball(c, r, "blue", 64, 32)


@scene("Stability Ball Leg Curl", "hamstrings", "glutes", az=62, el=12, cover=1)
def _(s, t):
    r = 0.30
    sh = vec(0, 0.50, BACK + 0.012)
    h = L((0, 0.10, 0.36), (0, 0.085, 0.42), t)
    p = lean(h, sh)
    ank = L((0.10, -0.70, 2 * r + 0.055), (0.10, -0.30, 2 * r + 0.055), t)
    s.person(Pose(hips=h, pitch=p, flex=8, head=-84, left=Hand(vec(0.44, 0.24, 0.03), f=vec(0.7, -1, 0), n=vec(0, 0, -1), pole=vec(1, 0.2, 0.3), grip="flat"), left_foot=Foot(ank, vec(0, -0.55, 1), vec(0, 1, 0.55), vec(0.05, -0.1, 1))), s.main, s.also)
    s.ball((0, L(-0.62, -0.36, t), r), r, "blue", 64, 32)
    mat(s, -0.05, 0.95)


@scene("Foam Roll Quads", "quads", "", az=56, el=12)
def _(s, t):
    z = 0.075
    h = vec(0, L(0.16, -0.08, t), 0.225)
    p = 78
    ank = vec(0.10, h[1] + 0.88, 0.14)
    s.person(Pose(hips=h, pitch=p, flex=4, head=62, left=Hand(vec(0.19, h[1] - 0.72, 0.045), f=vec(-0.3, -1, 0), n=vec(-1, 0, 0), pole=vec(0.1, 0.2, -1), grip="fist"),
                  left_foot=Foot(ank, vec(0, 0.7, -0.7), vec(0, -0.7, -0.7), vec(0, 0, -1))), s.main, s.also)
    y = 0.34
    s.cyl((-0.32, y, z + 0.012), (0.32, y, z + 0.012), 0.075, "band", n=64, bevel=0.01)
    s.cyl((-0.322, y, z + 0.012), (0.322, y, z + 0.012), 0.045, "frame", n=40)
    for x in np.linspace(-0.28, 0.28, 9):
        s.ring((x, y, z + 0.012), X, 0.0745, 0.004, "frame", m=6)
    mat(s, -1.05, 1.25)
