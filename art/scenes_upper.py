"""Cable stations and upper-body machines."""
from poses import *  # noqa: F401,F403

STAND = vec(0, 0, 1.005)
SEATED = vec(0, 0, 0.50 + SEAT)


# -- cable parts --------------------------------------------------------------------------------------------
def tower(s, x, y, pz, lift, face=(0, 1, 0), height=2.12):
    """Cable column: weight stack with a pulley carriage at height pz. Returns the pulley exit point."""
    f = norm(face)
    lat = np.cross(f, Z)
    c = vec(x, y, 0)
    s.stack(x, y, height, lift, face=f, w=0.26, plates=16)
    front = c + f * 0.17
    s.beam(front + vec(0, 0, 0.02), front + vec(0, 0, height), 0.055, 0.055, "frame2", up=f)
    s.box(front + vec(0, 0, 0.03), np.abs(lat) * 0.55 + np.abs(f) * 0.20 + Z * 0.05, "frame")
    s.box(front + vec(0, 0, pz), np.abs(lat) * 0.10 + np.abs(f) * 0.10 + Z * 0.17, "frame")
    p = front + f * 0.115 + vec(0, 0, pz)
    s.pulley(p, lat, 0.045)
    s.box(p - f * 0.04, np.abs(lat) * 0.05 + np.abs(f) * 0.08 + Z * 0.05, "frame2")
    return p + f * 0.045


def rope(s, joint, a, b):
    """Rope attachment from the carabiner to both hands, with stopper balls."""
    for h in (vec(a), vec(b)):
        d = norm(h - vec(joint))
        s.tube([joint, h - d * 0.03, h + d * 0.065], 0.0135, "grip")
        s.ball(h + d * 0.075, 0.026, "rubber", 24, 12)
    s.cyl(vec(joint) - vec(0, 0, 0.012), vec(joint) + vec(0, 0, 0.012), 0.018, "steel")


def straight_bar(s, c, w=0.27):
    c = vec(c)
    s.cyl(c - vec(w, 0, 0), c + vec(w, 0, 0), 0.013, "steel")
    for sg in (-1, 1):
        s.grip(c + vec(sg * w * 0.42, 0, 0), c + vec(sg * w, 0, 0))
    s.cyl(c + vec(0, 0, 0.0), c + vec(0, 0, 0.05), 0.012, "steel")


def dhandle(s, at, axis, pull):
    """Single stirrup handle at the hand; pull = point the cable comes from."""
    at, a = vec(at), norm(axis)
    d = norm(vec(pull) - at)
    s.grip(at - a * 0.055, at + a * 0.055, 0.0165)
    s.tube([at - a * 0.062, at - a * 0.060 + d * 0.05, at + d * 0.125, at + a * 0.060 + d * 0.05, at + a * 0.062], 0.0055, "steel", fillet=0.02)
    return at + d * 0.125


# -- single column --------------------------------------------------------------------------------------------
def pushdown(s, t, ropeb):
    p = tower(s, 0, -0.92, 2.0, 0.42 * t)
    e = vec(0.215, -0.06, 1.19)
    deg = L(118, 12, t)
    a = np.radians(deg)
    at = e + vec(0, -np.sin(a), -np.cos(a)) * FOREARM
    x = L(0.045, 0.13, t) if ropeb else 0.16
    at[0] = x
    ax = norm(vec(0, -np.cos(a), np.sin(a)) + vec(-0.25, 0, 0)) if ropeb else vec(-1, 0, 0)
    s.person(Pose(hips=STAND + vec(0, 0.03, -0.01), pitch=9, left=Hand(at, ax, pole=vec(0.15, 1, -0.4)), left_foot=feet(0.13)), s.main, s.also)
    if ropeb:
        j = vec(0, at[1] - 0.02, at[2] + 0.17)
        rope(s, j, at, mx(at))
        s.cable(p, j)
    else:
        straight_bar(s, (0, at[1], at[2]), 0.22)
        s.cable(p, (0, at[1], at[2] + 0.05))


@scene("Cable Triceps Pushdown", "triceps", "", az=122, el=6, cover=1)
def _(s, t):
    pushdown(s, t, False)


@scene("Cable Rope Pushdown", "triceps", "", az=122, el=6, cover=1)
def _(s, t):
    pushdown(s, t, True)


@scene("Cable Overhead Triceps Extension", "triceps", "", az=58, el=6, cover=1)
def _(s, t):
    p = tower(s, 0, 0.95, 1.55, 0.38 * t, face=(0, -1, 0))
    h, pt = vec(0, 0.02, 0.97), 24
    sh = tp(h, pt, 0, 0, 0.476)
    at = sh + L((0.05, 0.16, 0.24), (0.12, -0.44, 0.44), t)
    d = norm(at - (sh + vec(0, -0.12, 0.25)))
    s.person(Pose(hips=h, pitch=pt, head=8, left=Hand(at, norm(vec(-0.3, 0, 0) + np.cross(X, d) * -1), pole=vec(0.35, -0.9, 0.7)),
                  left_foot=on_floor(0.10, -0.34, 0, 4), right_foot=Foot(vec(-0.10, 0.34, 0.15), vec(0, -1, -0.6), vec(0, -0.6, 1), vec(0, -1, 0), 25)), s.main, s.also)
    j = L(vec(0, at[1], at[2]), p, 0.16)
    rope(s, j, at, mx(at))
    s.cable(p, j)


@scene("Cable Curl", "biceps", "forearms", az=52, el=6, cover=1)
def _(s, t):
    p = tower(s, 0, -0.95, 0.22, 0.42 * t)
    hd = curl((0.23, -0.02, 1.19), L(22, 128, t), x=0.16)
    s.person(Pose(hips=STAND + vec(0, 0.02, 0), pitch=-2, left=hd), s.main, s.also)
    straight_bar(s, (0, hd.at[1], hd.at[2]), 0.22)
    s.cable(p, (0, hd.at[1], hd.at[2]))


@scene("Cable Face Pull", "shoulders upper_back", "biceps", az=138, el=8, cover=1)
def _(s, t):
    p = tower(s, 0, -1.25, 1.62, 0.36 * t)
    at = L((0.05, -0.60, 1.52), (0.27, -0.13, 1.60), t)
    s.person(Pose(hips=STAND + vec(0, 0.02, -0.01), pitch=-3, left=Hand(at, L((0, -0.3, 1), (-0.5, -0.4, 1), t) * 1.0, pole=vec(1, 0.35, 0.05)), left_foot=feet(0.14, -0.10), right_foot=on_floor(0.14, 0.16).mirrored()), s.main, s.also)
    j = vec(0, at[1] - L(0.17, 0.20, t), at[2] + 0.01)
    rope(s, j, at, mx(at))
    s.cable(p, j)


def side_raise(s, t, both_towers=False):
    p = tower(s, -1.0, -0.10, 0.22, 0.38 * t, face=(1, 0, 0))
    at = L((0.06, -0.24, 0.90), (0.79, -0.14, 1.42), t)
    s.person(Pose(hips=STAND, left=Hand(at, L((0.2, -1, 0.2), (0, -1, 0), t) * 1.0, pole=L((0.8, 1, 0), (0.1, 0.8, 0.8), t)),
                  right=Hand(vec(-0.80, -0.08, 1.18), vec(0, 0, 1), pole=vec(-0.4, 0.8, -1)), left_foot=feet(0.13)), s.main, s.also)
    e = dhandle(s, at, (0, 1, 0), p)
    s.cable(p, e)
    s.cyl((-0.83, -0.08, 1.02), (-0.83, -0.08, 1.34), 0.014, "steel")


@scene("Cable Lateral Raise", "shoulders", "traps", az=18, el=8, cover=1)
def _(s, t):
    side_raise(s, t)


@scene("Cable Crunch", "abs", "obliques", az=64, el=8, cover=1)
def _(s, t):
    p = tower(s, 0, -0.95, 2.0, 0.36 * t)
    h = vec(0, 0.16, 0.50)
    po = Pose(hips=h, pitch=L(8, 30, t), flex=L(4, 66, t), head=L(20, 105, t))
    R, O, P = H.solve(po)
    c = P["head"] + R["head"] @ (vec(0.10, -0.12, 1.66) - O["head"])
    ax = norm(R["head"] @ vec(-0.2, 0.1, 1))
    po.left = Hand(c, ax, pole=R["chest"] @ vec(0.4, -0.5, -1))
    po.left_foot = kneel(0.13, 0.02, 0.0)
    s.person(po, s.main, s.also)
    j = vec(0, c[1] - 0.05, c[2] + 0.17)
    rope(s, j, c, mx(c))
    s.cable(p, j)
    s.box((0, 0.24, 0.006), (0.62, 0.75, 0.012), "blue", bevel=0.005)


# -- crossover and functional trainer -----------------------------------------------------------------------------
def crossover(s, pz, lift, x=1.32, y=0.12):
    ps = []
    for sg in (-1, 1):
        ps.append(tower(s, sg * x, y, pz, lift, face=(-sg, 0, 0), height=2.20))
    s.beam((-x, y, 2.22), (x, y, 2.22), 0.07, 0.07)
    return ps[1], ps[0]


def fly(s, t, pz, a0, a1, pole0=(0.8, 0.4, -0.5), yaw=None, **kw):
    pl, pr = crossover(s, pz, 0.40 * t)
    at = L(a0, a1, t)
    s.person(Pose(hips=vec(0, -0.10, 0.985), pitch=kw.get("pitch", 10), left=Hand(at, kw.get("axis", vec(-0.2, -0.3, 1)), pole=vec(*pole0)),
                  left_foot=on_floor(0.11, -0.38, 0, 4), right_foot=Foot(vec(-0.11, 0.26, 0.13), vec(0, -1, -0.45), vec(0, -0.45, 1), vec(0, -1, 0), 22)), s.main, s.also)
    for q, p in ((at, pl), (mx(at), pr)):
        a = kw.get("axis", vec(-0.2, -0.3, 1))
        a = a if q[0] > 0 else mx(a)
        s.cable(p, dhandle(s, q, a, p))


@scene("Cable Crossover Fly", "chest", "shoulders", az=24, el=8)
def _(s, t):
    fly(s, t, 1.98, (0.74, -0.14, 1.34), (0.06, -0.62, 1.02), axis=vec(-0.35, -0.5, 1))


@scene("Low-to-High Cable Fly", "chest", "shoulders", az=24, el=8)
def _(s, t):
    fly(s, t, 0.30, (0.60, -0.10, 0.92), (0.06, -0.62, 1.42), axis=vec(-0.4, -0.6, 0.8), pitch=4)


@scene("Cable Fly", "chest", "shoulders", az=24, el=8)
def _(s, t):
    functional(s, t, "fly")


@scene("Cable Reverse Fly", "shoulders upper_back", "", az=158, el=8, cover=1)
def _(s, t):
    pl, pr = crossover(s, 1.46, 0.36 * t, y=-0.42)
    at = L((-0.10, -0.62, 1.40), (0.76, -0.06, 1.44), t)
    s.person(Pose(hips=vec(0, 0.06, 1.0), pitch=3, left=Hand(at, vec(0, 0, 1), pole=vec(0.9, 0.5, -0.1)), left_foot=feet(0.14)), s.main, s.also)
    for q, p in ((at, pr), (mx(at), pl)):
        s.cable(p, dhandle(s, q, (0, 0, 1), p))


def functional(s, t, mode):
    """Two narrow columns side by side, each with its own arm."""
    x, y, face = 0.60, 0.52, (0, -1, 0)
    if mode in ("row", "chop"):
        y, face = -0.92, (0, 1, 0)
    pz = {"press": 1.18, "fly": 1.35, "row": 1.10, "chop": 1.95}[mode]
    lift = 0.36 * t
    ps = {}
    for sg in (-1, 1):
        l = lift if (mode in ("press", "fly") or sg == 1) else 0.0
        ps[sg] = tower(s, sg * x, y, pz, l, face=face, height=2.15)
    s.beam((-x, y, 2.17), (x, y, 2.17), 0.08, 0.08)
    s.cyl((-x, y - 0.17 * np.sign(y), 2.10), (x, y - 0.17 * np.sign(y), 2.10), 0.017, "steel")
    split = dict(left_foot=on_floor(0.11, -0.52, 0, 4), right_foot=Foot(vec(-0.11, 0.10, 0.13), vec(0, -1, -0.45), vec(0, -0.45, 1), vec(0, -1, 0), 22))
    if mode in ("press", "fly"):
        h = vec(0, -0.24, 0.985)
        if mode == "press":
            at, ax, pole = L((0.36, -0.36, 1.30), (0.13, -0.86, 1.36), t), vec(-1, 0, 0.1), vec(1, 0.4, -0.5)
        else:
            at, ax, pole = L((0.74, -0.30, 1.38), (0.07, -0.84, 1.36), t), vec(-0.1, -0.2, 1), vec(0.8, 0.5, -0.4)
        s.person(Pose(hips=h, pitch=8, left=Hand(at, ax, pole=pole), **split), s.main, s.also)
        for sg in (-1, 1):
            q = at if sg == 1 else mx(at)
            s.cable(ps[sg], dhandle(s, q, ax if sg == 1 else mx(ax), ps[sg]))
    elif mode == "row":
        h = vec(0, 0.10, 0.94)
        at = L((0.30, -0.52, 1.18), (0.30, -0.02, 1.08), t)
        s.person(Pose(hips=h, pitch=L(14, 4, t), twist=L(-10, 8, t), left=Hand(at, vec(0, -0.3, 1), pole=vec(0.3, 1, -0.4)), right=Hand(vec(-0.22, -0.08, 0.96), f=vec(0.2, -0.6, -0.5), n=vec(0.6, 0.6, 0), pole=vec(-1, 0.6, 0), grip="relaxed"),
                      left_foot=on_floor(0.13, 0.20, 0, 8), right_foot=on_floor(0.12, -0.22, 0, 4).mirrored()), s.main, s.also)
        s.cable(ps[1], dhandle(s, at, (0, 0, 1), ps[1]))
    else:
        h = vec(-0.35, 0.02, 0.95)
        c = L((0.18, -0.38, 1.62), (-0.86, -0.30, 0.86), t)
        ax = norm(L((0.7, 0, 0.7), (0.6, 0, 0.8), t))
        s.person(Pose(hips=h, pitch=6, twist=L(28, -32, t), left=Hand(c + ax * 0.03, ax, pole=vec(0.6, 0, -1)), right=Hand(c - ax * 0.03, ax, pole=vec(-0.6, 0, -1)),
                      left_foot=Foot(h + vec(0.24, -0.02, -0.95 + ANKLE_), vec(0.2, -1, 0), vec(0, 0, 1), vec(0.3, -1, 0.1)), right_foot=Foot(h + vec(-0.24, -0.02, -0.95 + ANKLE_), vec(-0.2, -1, 0), vec(0, 0, 1), vec(-0.3, -1, 0.1))), s.main, s.also)
        s.cable(ps[1], dhandle(s, c, ax, ps[1]))


ANKLE_ = H.ANKLE


@scene("Standing Cable Chest Press", "chest", "triceps shoulders", az=36, el=8)
def _(s, t):
    functional(s, t, "press")


@scene("Single-Arm Cable Row", "lats upper_back", "biceps", az=128, el=8, cover=1)
def _(s, t):
    functional(s, t, "row")


@scene("Cable Woodchop", "obliques abs", "shoulders", az=24, el=8, cover=1)
def _(s, t):
    functional(s, t, "chop")


# -- pulldowns and rows ----------------------------------------------------------------------------------------------
def pulldown_station(s, lift, seat_z=0.50, top=2.18):
    s.stack(0, -0.72, top - 0.02, lift, face=(0, 1, 0), plates=16)
    s.beam((0, -0.72, top), (0, -0.02, top), 0.08, 0.08)
    s.pulley((0, -0.14, top - 0.075), X, 0.05)
    s.pulley((0, -0.66, top - 0.075), X, 0.05)
    s.cable((0, -0.66, top - 0.025), (0, -0.14, top - 0.025))
    seat(s, seat_z, 0.16, -0.24, 0.38)
    s.beam((0, -0.42, 0.05), (0, -0.42, seat_z + 0.22), 0.07, 0.07, up=(0, 1, 0))
    s.beam((0, -0.42, seat_z + 0.20), (0, -0.30, seat_z + 0.20), 0.05, 0.05)
    s.roller((-0.30, -0.27, seat_z + 0.205), (0.30, -0.27, seat_z + 0.205), 0.052)
    base(s, -0.60, 0.34)
    return vec(0, -0.09, top - 0.075)


def lat_bar(s, c, wide=True):
    c = vec(c)
    if wide:
        s.tube([c + vec(-0.60, 0, -0.085), c + vec(-0.40, 0, 0), c + vec(0.40, 0, 0), c + vec(0.60, 0, -0.085)], 0.014, "steel", fillet=0.06)
        for sg in (-1, 1):
            s.grip(c + vec(sg * 0.44, 0, -0.017), c + vec(sg * 0.60, 0, -0.085))
    s.cyl(c, c + vec(0, 0, 0.055), 0.013, "steel")
    return c + vec(0, 0, 0.055)


def pulldown(s, t, station=True):
    h = SEATED
    p = L(2, -14, t)
    c = L((0, -0.13, 1.665), (0, -0.21, 1.16), t)
    s.person(Pose(hips=h, pitch=p, head=-6, left=Hand(c + vec(0.50, 0, -0.043), norm(vec(-0.16, 0, 0.085)), pole=vec(0.75, 0.25, -1)), left_foot=feet(0.17, -0.40, 8, pole=(0.05, -1, 0.5))), s.main, s.also)
    q = lat_bar(s, c)
    if station:
        s.cable(pulldown_station(s, 0.50 * t), q)
    return q


@scene("Lat Pulldown", "lats upper_back", "biceps", az=138, el=8)
def _(s, t):
    pulldown(s, t)


def vhandle(s, c, pull, along=(0, 0, 1)):
    """Close neutral grip: two parallel handles joined to the cable."""
    c, a = vec(c), norm(along)
    d = norm(vec(pull) - c)
    j = c + d * 0.13
    for sg in (-1, 1):
        o = c + vec(sg * 0.055, 0, 0)
        s.grip(o - a * 0.06, o + a * 0.06)
        s.tube([o - a * 0.064, j - a * 0.02], 0.007, "steel")
        s.tube([o + a * 0.064, j + a * 0.02], 0.007, "steel")
    s.cyl(j - a * 0.03, j + a * 0.03, 0.011, "steel")
    return j


@scene("Close-Grip Lat Pulldown", "lats", "biceps upper_back", az=138, el=8)
def _(s, t):
    h = SEATED
    c = L((0, -0.18, 1.66), (0, -0.25, 1.10), t)
    pull = vec(0, -0.09, 2.1)
    s.person(Pose(hips=h, pitch=L(4, -16, t), head=-6, left=Hand(c + vec(0.055, 0, 0), vec(0, 1, 0.1), pole=vec(0.35, -0.2, -1)), left_foot=feet(0.17, -0.40, 8, pole=(0.05, -1, 0.5))), s.main, s.also)
    s.cable(pulldown_station(s, 0.52 * t), vhandle(s, c, pull, (0, 1, 0)))


@scene("Straight-Arm Pulldown", "lats", "triceps", az=118, el=8, cover=1)
def _(s, t):
    p = tower(s, 0, -1.0, 1.98, 0.42 * t)
    h = vec(0, 0.14, 0.98)
    c = L((0, -0.66, 1.66), (0, -0.20, 0.86), t)
    s.person(Pose(hips=h, pitch=L(26, 12, t), head=8, left=Hand(c + vec(0.24, 0, 0), vec(-1, 0, 0), pole=vec(1, 0.4, 0.3)), left_foot=feet(0.14, 0.05)), s.main, s.also)
    straight_bar(s, c, 0.36)
    s.cable(p, c + vec(0, 0, 0.05))


def row_station(s, lift, seat_z=0.44, py=0.62):
    s.stack(0, -1.42, 1.62, lift, face=(0, 1, 0), plates=15)
    s.beam((0, -1.28, 0.05), (0, -1.28, py + 0.08), 0.07, 0.07, up=(0, 1, 0))
    s.pulley((0, -1.18, py), X, 0.05)
    s.beam((0, -1.30, 0.10), (0, 0.24, 0.10), 0.09, 0.09)
    seat(s, seat_z, 0.24, -0.34, 0.34, post=False)
    for y in (0.12, -0.24):
        s.beam((0, y, 0.10), (0, y, seat_z - 0.08), 0.07, 0.07, up=(0, 1, 0))
    s.beam((-0.26, 0.20, 0.035), (0.26, 0.20, 0.035), 0.08, 0.07)
    n = norm(vec(0, 0.92, 0.38))
    for sg in (-1, 1):
        s.pad((sg * 0.16, -0.88, 0.28), (0.14, 0.26, 0.022), np.stack([X, norm(np.cross(n, X)), n], 1), "rubber", board=False)
    s.beam((-0.20, -0.91, 0.24), (0.20, -0.91, 0.24), 0.05, 0.05)
    s.beam((0, -0.91, 0.10), (0, -0.91, 0.24), 0.06, 0.06, up=(0, 1, 0))
    return vec(0, -1.13, py), n


def low_row(s, t, wide):
    h = vec(0, 0.02, 0.44 + SEAT)
    pull, n = row_station(s, 0.44 * t)
    c = L((0, -0.66, 0.80), (0, -0.20 if not wide else -0.19, 0.72 if not wide else 0.82), t)
    ft = on_plate(0.16, -0.865, 0.27, n, (0, -0.4, 1), 0, pole=(0.05, -0.2, 1))
    if wide:
        hd = Hand(c + vec(0.36, 0, 0), vec(-1, 0, 0), pole=vec(1, 0.6, -0.25))
    else:
        hd = Hand(c + vec(0.055, 0, 0), vec(0, -0.15, 1), pole=vec(0.25, 0.7, -1))
    s.person(Pose(hips=h, pitch=L(17, -5, t), head=0, left=hd, left_foot=ft), s.main, s.also)
    if wide:
        straight_bar(s, c, 0.50)
        s.cable(pull, c)
    else:
        s.cable(pull, vhandle(s, c, pull))


@scene("Seated Cable Row", "lats upper_back", "biceps", az=112, el=12, cover=1)
def _(s, t):
    low_row(s, t, False)


@scene("Wide-Grip Cable Row", "upper_back lats", "biceps shoulders", az=125, el=14, cover=1)
def _(s, t):
    low_row(s, t, True)


@scene("cover:lat_row_combo", "lats upper_back", "biceps", az=128, el=9)
def _(s, t):
    pulldown(s, 0.0)
    s.pulley((0, -0.50, 0.30), X, 0.05)
    s.beam((0, -0.62, 0.30), (0, -0.52, 0.30), 0.05, 0.05)
    n = norm(vec(0, 0.92, 0.38))
    for sg in (-1, 1):
        s.pad((sg * 0.27, -0.56, 0.22), (0.12, 0.24, 0.022), np.stack([X, norm(np.cross(n, X)), n], 1), "rubber", board=False)
    s.beam((-0.31, -0.60, 0.16), (0.31, -0.60, 0.16), 0.05, 0.05)
    c = vec(0, -0.40, 0.33)
    straight_bar(s, c, 0.22)
    s.cable((0, -0.46, 0.33), c)


# -- seated machines with a weight stack ---------------------------------------------------------------------------------
def side_stack(s, lift, x=-0.66, y=0.42, height=1.62):
    s.stack(x, y, height, lift, face=(0, -1, 0), plates=15)
    s.beam((x, y, 0.04), (0, y, 0.04), 0.08, 0.07)


def press_machine(s, t, p=-8, p0=(0.34, -0.17, 0.92), pivot=(0, -0.20, 1.98), deg=-24, axis=(-1, 0, 0), pole=(1, 0.4, -0.45), foot_y=-0.44, post_y=0.34):
    h = SEATED
    at = swing(p0, pivot, deg * t)
    s.person(Pose(hips=h, pitch=p, head=0, left=Hand(at, vec(*axis), pole=vec(*pole)), left_foot=feet(0.20, foot_y, 12, pole=(0.2, -1, 0.5))), s.main, s.also)
    seat(s, 0.50, tilt=3)
    backrest(s, h, p, 0.10, 0.74, post=False)
    side_stack(s, 0.34 * t)
    base(s, -0.36, 0.44)
    pv = vec(pivot)
    s.beam((0, post_y, 0.04), (0, post_y, pv[2]), 0.09, 0.09, up=(0, 1, 0))
    s.beam((0, post_y, pv[2]), (0, pv[1], pv[2]), 0.08, 0.08)
    s.beam((0, post_y, 0.95), tp(h, p, 0, -BACK - 0.09, 0.42), 0.06, 0.06)
    s.cyl((-0.50, pv[1], pv[2]), (0.50, pv[1], pv[2]), 0.026, "steel")

    def arm(sg, a):
        top = vec(sg * 0.50, pv[1], pv[2])
        low = vec(sg * 0.50, a[1], a[2])
        k = swing((sg * 0.50, p0[1] - 0.16, p0[2] + 0.42), pivot, deg * t)
        s.path([top, k, low], 0.05, "frame2")
        s.cyl(low + vec(sg * 0.02, 0, 0), vec(sg * 0.24, a[1], a[2]), 0.014, "steel")
        s.grip((sg * 0.25, a[1], a[2]), (sg * 0.43, a[1], a[2]))
        s.cyl(vec(sg * 0.50, pv[1], pv[2]) - vec(0.035, 0, 0), vec(sg * 0.50, pv[1], pv[2]) + vec(0.035, 0, 0), 0.045, "frame")
    both(arm, at)


@scene("Machine Chest Press", "chest", "triceps shoulders", az=42, el=9)
def _(s, t):
    press_machine(s, t)


@scene("Machine Incline Chest Press", "chest", "shoulders triceps", az=44, el=9)
def _(s, t):
    rear_press(s, t, p=-26, p0=(0.33, -0.10, 1.04), pivot=(0, 1.05, 0.98), deg=-27, plates=False)


@scene("Machine Decline Chest Press", "chest", "triceps", az=44, el=9)
def _(s, t):
    press_machine(s, t, p=-14, p0=(0.35, -0.10, 0.84), pivot=(0, 0.16, 1.98), deg=-22, post_y=0.44)


def rear_press(s, t, p, p0, pivot, deg, plates, axis=(-1, 0, 0), pole=(1, 0.1, -1), pad=(0.08, 0.76), seat_z=0.50, kgs=(20,), foot_y=-0.44):
    """Press with lever arms hinged behind the backrest: incline and shoulder presses."""
    h = vec(0, 0, seat_z + SEAT)
    at = swing(p0, pivot, deg * t)
    s.person(Pose(hips=h, pitch=p, head=max(p, -16), left=Hand(at, vec(*axis), pole=vec(*pole)), left_foot=feet(0.20, foot_y, 12, pole=(0.2, -1, 0.5))), s.main, s.also)
    seat(s, seat_z, tilt=4)
    backrest(s, h, p, *pad, post=False)
    pv = vec(pivot)
    base(s, -0.36, pv[1] + 0.12, 0.80)
    s.beam((0, pv[1], 0.04), (0, pv[1], pv[2] + 0.05), 0.09, 0.09, up=(0, 1, 0))
    m = tp(h, p, 0, -BACK - 0.09, 0.45)
    s.beam((0, m[1] + 0.10, 0.05), m, 0.07, 0.07, up=(0, 1, 0))
    s.beam((0, m[1] + 0.06, 0.55), (0, pv[1], 0.55), 0.06, 0.06)
    w = 0.52
    s.cyl((-w, pv[1], pv[2]), (w, pv[1], pv[2]), 0.028, "steel")

    def arm(sg, a):
        piv = vec(sg * w, pv[1], pv[2])
        end = vec(sg * w, a[1], a[2])
        s.beam(piv, end, 0.055, 0.055, "frame2", ext=0.02)
        s.cyl(piv - vec(0.04, 0, 0), piv + vec(0.04, 0, 0), 0.05, "frame")
        s.cyl(end, vec(sg * 0.23, a[1], a[2]), 0.014, "steel")
        s.grip((sg * 0.24, a[1], a[2]), (sg * 0.43, a[1], a[2]))
        if plates:
            q = L(piv, end, 0.62)
            s.cyl(q, q + vec(sg * 0.24, 0, 0), 0.024, "steel")
            s.discs(q + vec(sg * 0.035, 0, 0), (sg, 0, 0), kgs)
    both(arm, at)
    if not plates:
        s.stack(0, pv[1] + 0.02, 1.62, 0.30 * t, face=(0, -1, 0), plates=15)


@scene("cover:chest_press_machine", "chest", "triceps shoulders", az=42, el=9)
def _(s, t):
    press_machine(s, t)


@scene("Machine Shoulder Press", "shoulders", "triceps", az=40, el=9)
def _(s, t):
    rear_press(s, t, p=-6, p0=(0.33, -0.10, 1.12), pivot=(0, 1.02, 1.32), deg=-25, plates=False)


@scene("Pec Deck Fly", "chest", "shoulders", az=34, el=12)
def _(s, t):
    h = SEATED
    a = np.radians(L(8, 104, t))
    piv = vec(0.24, -0.02, 1.0)
    at = piv + 0.55 * vec(np.cos(a), -np.sin(a), 0)
    s.person(Pose(hips=h, pitch=-4, head=0, left=Hand(at, vec(0, 0, 1), pole=vec(0.7, 0.8, -0.3)), left_foot=feet(0.20, -0.42, 12, pole=(0.2, -1, 0.5))), s.main, s.also)
    pec_frame(s, t, at, piv, h, -4, True)


def pec_frame(s, t, at, piv, h, p, front):
    """Overhead arms on vertical shafts, one each side."""
    seat(s, 0.50)
    ztop = 1.72
    yb = 0.42 if front else -0.62
    if front:
        backrest(s, h, p, 0.10, 0.72, post=False)
    else:
        s.pad((0, -0.20, 1.0), (0.26, 0.42, 0.075), rot(X, -90) @ rot(Z, 180))
        s.beam((0, -0.27, 0.98), (0, yb, 0.98), 0.06, 0.06)
    s.beam((0, yb, 0.04), (0, yb, ztop + 0.06), 0.10, 0.10, up=(0, 1, 0))
    s.beam((0, yb, ztop + 0.05), (0, piv[1], ztop + 0.05), 0.08, 0.08)
    s.beam((-0.34, piv[1], ztop + 0.05), (0.34, piv[1], ztop + 0.05), 0.08, 0.08)
    s.stack(0, yb + (0.20 if front else -0.20), 1.62, 0.32 * t, face=(0, -1, 0) if front else (0, 1, 0), plates=15)
    base(s, min(-0.36, yb), max(yb, 0.26), 0.80)

    def arm(sg, a, q):
        top = vec(q[0], q[1], ztop - 0.03)
        s.cyl(top - vec(0, 0, 0.03), top + vec(0, 0, 0.05), 0.045, "frame")
        out = vec(a[0], a[1], ztop - 0.03)
        s.beam(top, out, 0.05, 0.05, "frame2", ext=0.02)
        s.beam(out, vec(a[0], a[1], a[2] + 0.12), 0.045, 0.045, "frame2", up=(0, 1, 0))
        s.cyl(vec(a[0], a[1], a[2] + 0.14), vec(a[0], a[1], a[2] - 0.11), 0.014, "steel")
        s.grip((a[0], a[1], a[2] - 0.10), (a[0], a[1], a[2] + 0.10))
    both(arm, at, piv)


@scene("Reverse Pec Deck", "shoulders upper_back", "", az=148, el=12, cover=1)
def _(s, t):
    a = np.radians(L(98, 4, t))
    piv = vec(0.24, -0.02, 1.0)
    at = piv + 0.55 * vec(np.cos(a), -np.sin(a), 0)
    s.person(Pose(hips=SEATED, pitch=2, head=0, left=Hand(at, vec(0, 0, 1), pole=vec(0.8, 0.8, -0.2)), left_foot=feet(0.22, -0.22, 12, pole=(0.4, -1, 0.5))), s.main, s.also)
    pec_frame(s, t, at, piv, SEATED, 0, False)


@scene("Machine Lateral Raise", "shoulders", "traps", az=30, el=10, cover=1)
def _(s, t):
    h = SEATED
    p = -2
    sh = vec(0.215, 0.0, 1.045)
    a = np.radians(L(14, 84, t))
    e = sh + 0.275 * vec(np.sin(a), 0, -np.cos(a))
    at = e + vec(0.02, -0.355, 0.03)
    s.person(Pose(hips=h, pitch=p, head=0, left=Hand(at, norm(vec(-np.cos(a) * 0.0 - 0.0, 0.0, 1)), pole=norm(e - (sh + at) / 2), grip="bar"), left_foot=feet(0.20, -0.42, 12, pole=(0.2, -1, 0.5))), s.main, s.also)
    seat(s, 0.50)
    backrest(s, h, p, 0.10, 0.72, post=False)
    yb = 0.36
    s.beam((0, yb, 0.04), (0, yb, 1.30), 0.10, 0.10, up=(0, 1, 0))
    s.beam((-0.26, yb - 0.02, 1.05), (0.26, yb - 0.02, 1.05), 0.08, 0.08)
    s.stack(0, yb + 0.24, 1.62, 0.30 * t, face=(0, -1, 0), plates=15)
    base(s, -0.36, yb + 0.1, 0.80)

    def arm(sg, sh_, e_, a_):
        pv = vec(sh_[0], yb - 0.09, sh_[2])
        out = norm(vec(e_[0] - sh_[0], 0, e_[2] - sh_[2]))
        side = vec(out[2], 0, -out[0]) * -sg
        q = vec(e_[0], yb - 0.09, e_[2]) + side * 0.105 + out * 0.02
        s.cyl(pv, pv - vec(0, 0.06, 0), 0.05, "frame")
        s.path([pv, pv + side * 0.105, q], 0.045, "frame2")
        s.beam(q, vec(q[0], a_[1] + 0.02, q[2]), 0.04, 0.04, "frame2")
        c = vec(e_[0], 0, e_[2]) + side * 0.105
        s.roller(vec(c[0], -0.13, c[2]) - out * 0.02, vec(c[0], 0.10, c[2]) - out * 0.02, 0.052, core=False)
        s.cyl(vec(q[0], a_[1], q[2]), a_, 0.012, "steel")
        s.grip(a_ - vec(0, 0, 0.06), a_ + vec(0, 0, 0.06))
    both(arm, sh, e, at)


def chest_pad(s, z=0.98, y=-0.165, yb=-0.55, hgt=0.40):
    s.pad((0, y - 0.0375, z), (0.26, hgt, 0.075), rot(X, -90) @ rot(Z, 180))
    s.beam((0, y - 0.075, z - 0.02), (0, yb, z - 0.02), 0.06, 0.06)


def row_machine(s, t, p0, pivot, deg, axis, pole, plates=False, kgs=(20,), wide=0.46, grip="h", pitch=4, pad=True, z=0.98):
    at = swing(p0, pivot, deg * t)
    s.person(Pose(hips=SEATED, pitch=pitch, head=0, left=Hand(at, vec(*axis), pole=vec(*pole)), left_foot=feet(0.20, -0.42, 10, pole=(0.25, -1, 0.5))), s.main, s.also)
    seat(s, 0.50, 0.14, -0.24, 0.36)
    pv = vec(pivot)
    yb = -0.62
    if pad:
        chest_pad(s, z, yb=yb)
    s.beam((0, yb, 0.04), (0, yb, max(pv[2] + 0.04, 1.15)), 0.09, 0.09, up=(0, 1, 0))
    if abs(pv[1] - yb) > 0.05:
        s.beam((0, yb, pv[2]), (0, pv[1], pv[2]), 0.08, 0.08)
    s.cyl((-wide, pv[1], pv[2]), (wide, pv[1], pv[2]), 0.026, "steel")
    base(s, min(yb - 0.1, pv[1]), 0.24, 0.80)
    if not plates:
        s.stack(0, yb - 0.36, 1.62, 0.34 * t, face=(0, 1, 0), plates=15)
        s.beam((0, yb - 0.36, 0.04), (0, yb, 0.04), 0.09, 0.08)

    def arm(sg, a):
        piv = vec(sg * wide, pv[1], pv[2])
        end = vec(sg * wide, a[1], a[2])
        s.beam(piv, end, 0.05, 0.05, "frame2", ext=0.02)
        s.cyl(piv - vec(0.035, 0, 0), piv + vec(0.035, 0, 0), 0.045, "frame")
        if grip == "h":
            s.cyl(end, vec(sg * (abs(a[0]) - 0.09), a[1], a[2]), 0.013, "steel")
            s.grip(vec(a[0] - 0.075, a[1], a[2]), vec(a[0] + 0.075, a[1], a[2]))
        else:
            s.cyl(end, a, 0.013, "steel")
            ax = norm(vec(*axis))
            s.grip(a - ax * 0.07, a + ax * 0.07)
        if plates:
            q = L(piv, end, plates)
            s.cyl(q, q + vec(sg * 0.22, 0, 0), 0.024, "steel")
            s.discs(q + vec(sg * 0.035, 0, 0), (sg, 0, 0), kgs)
    both(arm, at)
    return at


@scene("Machine Row", "lats upper_back", "biceps", az=128, el=12, cover=1)
def _(s, t):
    row_machine(s, t, (0.24, -0.62, 0.90), (0, -0.52, 0.10), -33, (0, -0.1, 1), (0.35, 1, -0.4), grip="v", wide=0.36)


@scene("Machine High Row", "lats upper_back", "biceps", az=130, el=10, cover=1)
def _(s, t):
    row_machine(s, t, (0.34, -0.62, 1.50), (0, -0.816, 0.686), -45.3, (-1, 0, 0), (0.7, 0.8, -0.8), wide=0.50)


@scene("Machine Biceps Curl", "biceps", "forearms", az=50, el=12, cover=1)
def _(s, t):
    curl_machine(s, t, flat=True)


@scene("Machine Preacher Curl", "biceps", "forearms", az=56, el=12, cover=1)
def _(s, t):
    curl_machine(s, t, flat=False)


def curl_machine(s, t, flat):
    tilt = 18 if flat else 50
    a = np.radians(tilt)
    d = vec(0, -np.cos(a), -np.sin(a))
    n = vec(0, -np.sin(a), np.cos(a))
    top = vec(0, -0.10, 0.94 if flat else 0.96)
    s.pad_between(top, top + d * 0.34, 0.60, 0.075, face=n)
    h = vec(0, 0.15, 0.50 + SEAT)
    elbow = top + d * 0.24 + n * 0.048
    e0 = np.degrees(np.arctan2(-d[1], -d[2]))
    ang = np.radians(L(e0 + 6, 148, t))
    f = vec(0, -np.sin(ang), -np.cos(ang))
    at = elbow + f * FOREARM
    at[0] = 0.17
    s.person(Pose(hips=h, pitch=12, flex=10, head=6, left=Hand(at, vec(1, 0, 0), pole=vec(0.05, -0.9, -1), reach=24), left_foot=feet(0.24, -0.24, 14, pole=(0.4, -1, 0.5))), s.main, s.also)
    seat(s, 0.50, 0.32, -0.06, 0.36)
    piv = vec(0, elbow[1], elbow[2])
    s.beam((0, -0.30, 0.04), (0, -0.30, top[2] - 0.22), 0.09, 0.09, up=(0, 1, 0))
    base(s, -0.80, 0.30, 0.80)
    s.stack(0, -0.86, 1.50, 0.30 * t, face=(0, 1, 0), plates=14)

    def arm(sg, q):
        pv = vec(sg * 0.36, piv[1], piv[2])
        end = vec(sg * 0.36, at[1], at[2])
        s.cyl(pv - vec(0.03, 0, 0), pv + vec(0.03, 0, 0), 0.05, "frame")
        s.beam(pv, end, 0.045, 0.045, "frame2", ext=0.02)
        s.cyl(end, vec(sg * 0.02, at[1], at[2]), 0.013, "steel")
        s.grip((sg * 0.09, at[1], at[2]), (sg * 0.25, at[1], at[2]))
        s.beam(vec(sg * 0.36, piv[1], piv[2]), vec(sg * 0.30, -0.30, 0.50), 0.05, 0.05)
        s.beam(vec(sg * 0.30, -0.30, 0.50), vec(0, -0.30, 0.50), 0.05, 0.05)
    both(arm, at)


@scene("Machine Triceps Extension", "triceps", "", az=52, el=12, cover=1)
def _(s, t):
    h = vec(0, 0.12, 0.50 + SEAT)
    elbow = vec(0.19, -0.27, 0.93)
    ang = np.radians(L(146, 48, t))
    f = vec(0, -np.sin(ang), -np.cos(ang))
    at = elbow + f * FOREARM
    at[0] = 0.17
    ax = norm(vec(0, np.cos(ang) * -1, np.sin(ang)))
    s.person(Pose(hips=h, pitch=2, head=4, left=Hand(at, ax, pole=vec(0.1, -0.3, -1), reach=18), left_foot=feet(0.24, -0.28, 14, pole=(0.4, -1, 0.5))), s.main, s.also)
    seat(s, 0.50, 0.24, -0.12, 0.38)
    backrest(s, h, 2, 0.12, 0.62, foot=0.34)
    s.pad_between((0, -0.10, 0.92), (0, -0.40, 0.84), 0.58, 0.07)
    s.beam((0, -0.27, 0.04), (0, -0.27, 0.80), 0.09, 0.09, up=(0, 1, 0))
    base(s, -0.84, 0.36, 0.80)
    s.stack(0, -0.90, 1.50, 0.30 * t, face=(0, 1, 0), plates=14)

    def arm(sg, q):
        pv = vec(sg * 0.35, elbow[1], elbow[2])
        end = vec(sg * 0.35, at[1], at[2])
        s.cyl(pv - vec(0.03, 0, 0), pv + vec(0.03, 0, 0), 0.05, "frame")
        s.beam(pv, end, 0.045, 0.045, "frame2", ext=0.02)
        s.cyl(end, q, 0.013, "steel")
        s.grip(q - ax * 0.07, q + ax * 0.07)
        s.beam(pv, vec(sg * 0.30, -0.27, 0.60), 0.05, 0.05)
        s.beam(vec(sg * 0.30, -0.27, 0.60), vec(0, -0.27, 0.60), 0.05, 0.05)
    both(arm, at)


@scene("Seated Dip Machine", "triceps", "chest", az=46, el=10, cover=1)
def _(s, t):
    h = SEATED
    pv = vec(0, 0.80, 0.80)
    at = swing((0.31, -0.13, 0.88), pv, 18 * t)
    s.person(Pose(hips=h, pitch=2, head=2, left=Hand(at, vec(0, -1, 0), f=vec(0, -0.1, -1), pole=vec(0.3, 1, 0.3)), left_foot=feet(0.20, -0.44, 12, pole=(0.2, -1, 0.5))), s.main, s.also)
    seat(s, 0.50)
    backrest(s, h, 0, 0.08, 0.62, post=False)
    s.beam((0, 0.24, 0.04), (0, 0.24, 1.0), 0.08, 0.08, up=(0, 1, 0))
    s.beam((0, pv[1], 0.04), (0, pv[1], pv[2] + 0.05), 0.09, 0.09, up=(0, 1, 0))
    base(s, -0.36, 0.84, 0.80)
    s.stack(0, pv[1] + 0.16, 1.50, 0.30 * t, face=(0, -1, 0), plates=14)
    s.cyl((-0.42, pv[1], pv[2]), (0.42, pv[1], pv[2]), 0.026, "steel")

    def arm(sg, q):
        a, b = vec(sg * 0.42, pv[1], pv[2]), vec(sg * 0.42, q[1] + 0.10, q[2])
        s.path([a, b, vec(sg * 0.31, q[1] + 0.10, q[2])], 0.05, "frame2")
        s.cyl(vec(sg * 0.31, q[1] + 0.11, q[2]), vec(sg * 0.31, q[1] - 0.08, q[2]), 0.013, "steel")
        s.grip(q - vec(0, 0.08, 0), q + vec(0, 0.07, 0), 0.02)
    both(arm, at)


@scene("Machine Pullover", "lats", "chest triceps", az=64, el=9, cover=1)
def _(s, t):
    h = SEATED
    p = -6
    sh = tp(h, p, 0.21, 0.026, 0.49)
    a = np.radians(L(196, 42, t))
    d = vec(0, -np.sin(a), -np.cos(a))
    e = sh + 0.27 * d
    at = sh + 0.50 * d + vec(0, 0, 0) + 0.13 * np.cross(X, d) * -1
    at[0] = 0.13
    s.person(Pose(hips=h, pitch=p, head=-2, left=Hand(at, vec(-1, 0, 0), pole=norm(np.cross(X, d)) + vec(0.35, 0, 0)), left_foot=feet(0.20, -0.44, 12, pole=(0.2, -1, 0.5))), s.main, s.also)
    seat(s, 0.50)
    backrest(s, h, p, 0.10, 0.60, 0.26, post=False)
    s.beam((0, 0.30, 0.04), (0, 0.30, 1.0), 0.09, 0.09, up=(0, 1, 0))
    base(s, -0.36, 0.52, 0.90)
    s.stack(0, 0.58, 1.62, 0.34 * t, face=(0, -1, 0), plates=15)

    def arm(sg, q):
        pv = vec(sg * 0.40, sh[1], sh[2])
        end = vec(sg * 0.40, q[1], q[2])
        s.cyl(pv - vec(0.04, 0, 0), pv + vec(0.04, 0, 0), 0.075, "frame")
        s.beam((sg * 0.40, 0.30, sh[2] - 0.25), (sg * 0.40, sh[1] + 0.02, sh[2] - 0.02), 0.06, 0.06)
        s.beam((sg * 0.40, 0.30, 0.10), (sg * 0.40, 0.30, sh[2] - 0.22), 0.07, 0.07, up=(0, 1, 0))
        s.beam(pv, end, 0.05, 0.05, "frame2", ext=0.02)
        s.cyl(end, vec(0, q[1], q[2]), 0.014, "steel")
        s.grip((sg * 0.05, q[1], q[2]), (sg * 0.21, q[1], q[2]))
        c = sh + 0.30 * d + 0.075 * np.cross(X, d)
        s.pad(vec(sg * 0.24, c[1], c[2]), (0.13, 0.17, 0.05), np.stack([np.cross(d, -np.cross(X, d)), d, -np.cross(X, d)], 1))
        s.cyl(vec(sg * 0.40, c[1], c[2]), vec(sg * 0.24, c[1], c[2]), 0.014, "steel")
    both(arm, at)
    s.beam((-0.40, 0.30, 0.12), (0.40, 0.30, 0.12), 0.07, 0.07)


@scene("Machine Overhead Triceps Extension", "triceps", "", az=58, el=9, cover=1)
def _(s, t):
    h = SEATED
    p = -4
    e = vec(0.17, -0.02, 1.34)
    ang = np.radians(L(236, 168, t))
    f = vec(0, -np.sin(ang), -np.cos(ang))
    at = e + f * FOREARM * 0.97
    at[0] = 0.13
    ax = norm(vec(0, -np.cos(ang), np.sin(ang)))
    s.person(Pose(hips=h, pitch=p, head=6, left=Hand(at, ax * -1.0, pole=vec(0.25, -1, 0.8)), left_foot=feet(0.20, -0.44, 12, pole=(0.2, -1, 0.5))), s.main, s.also)
    seat(s, 0.50)
    backrest(s, h, p, 0.08, 0.56, post=False)
    s.beam((0, 0.36, 0.04), (0, 0.36, 1.36), 0.09, 0.09, up=(0, 1, 0))
    s.beam((0, 0.36, 0.86), (0, 0.17, 0.86), 0.06, 0.06)
    base(s, -0.36, 0.60, 0.90)
    s.stack(0, 0.66, 1.62, 0.32 * t, face=(0, -1, 0), plates=15)

    def arm(sg, q):
        pv = vec(sg * 0.36, e[1], e[2])
        s.path([(sg * 0.36, 0.36, 1.10), (sg * 0.36, 0.20, e[2]), pv], 0.055)
        s.cyl(pv - vec(0.035, 0, 0), pv + vec(0.035, 0, 0), 0.055, "frame")
        end = vec(sg * 0.36, q[1], q[2])
        s.beam(pv, end, 0.045, 0.045, "frame2", ext=0.02)
        s.cyl(end, q, 0.013, "steel")
        s.grip(q - ax * 0.07, q + ax * 0.07)
    both(arm, at)
    s.beam((-0.36, 0.36, 1.10), (0.36, 0.36, 1.10), 0.06, 0.06)


@scene("Machine Crunch", "abs", "obliques", az=58, el=9, cover=1)
def _(s, t):
    h = SEATED
    po = Pose(hips=h, pitch=L(-4, 12, t), flex=L(0, 58, t), head=L(0, 60, t))
    R, O, P = H.solve(po)
    c = P["chest"] + R["chest"] @ (vec(0.17, -0.20, 1.60) - O["chest"])
    ax = norm(R["chest"] @ vec(-0.15, -0.5, 1))
    po.left = Hand(c, ax, pole=R["chest"] @ vec(0.4, -0.7, -1))
    po.left_foot = feet(0.16, -0.40, 6, pole=(0.1, -1, 0.5))
    s.person(po, s.main, s.also)
    seat(s, 0.50)
    backrest(s, h, -4, 0.06, 0.42, post=False)
    s.beam((0, 0.40, 0.04), (0, 0.40, 1.62), 0.10, 0.10, up=(0, 1, 0))
    s.beam((0, 0.40, 0.78), (0, 0.17, 0.78), 0.06, 0.06)
    base(s, -0.44, 0.62, 0.80)
    s.stack(0, 0.68, 1.62, 0.32 * t, face=(0, -1, 0), plates=15)
    s.roller((-0.24, -0.50, 0.24), (0.24, -0.50, 0.24), 0.055)
    s.beam((0, -0.36, 0.05), (0, -0.52, 0.23), 0.05, 0.05)
    pv = vec(0, 0.20, 1.10)
    s.beam((0, 0.40, 1.10), pv, 0.07, 0.07)

    def arm(sg, q):
        hub = pv + vec(sg * 0.24, 0, 0)
        s.cyl(hub - vec(0.03, 0, 0), hub + vec(0.03, 0, 0), 0.055, "frame")
        b = P["chest"] + R["chest"] @ (vec(sg * 0.24, 0.13, 1.60) - O["chest"])
        f_ = P["chest"] + R["chest"] @ (vec(sg * 0.17, -0.08, 1.66) - O["chest"])
        s.path([hub, b], 0.05, "frame2")
        s.tube([b, f_, q + ax * [sg, 1, 1] * 0.08, q - ax * [sg, 1, 1] * 0.07], 0.014, "steel", fillet=0.05)
        s.grip(q - ax * [sg, 1, 1] * 0.07, q + ax * [sg, 1, 1] * 0.06)
        sp = P["chest"] + R["chest"] @ (vec(sg * 0.15, 0.02, 1.60) - O["chest"])
    both(arm, c)
    s.cyl(pv - vec(0.24, 0, 0), pv + vec(0.24, 0, 0), 0.026, "steel")


@scene("Machine Torso Rotation", "obliques", "abs", az=20, el=12, cover=1)
def _(s, t):
    h = SEATED
    w = L(-42, 42, t)
    po = Pose(hips=h, pitch=0, twist=w, head=0, head_yaw=-w * 0.3)
    R, O, P = H.solve(po)
    C = lambda v: P["chest"] + R["chest"] @ (vec(*v) - O["chest"])  # noqa: E731
    po.left = Hand(C((0.27, -0.30, 1.36)), R["chest"] @ Z, pole=R["chest"] @ vec(1, 0.6, -0.6))
    po.right = Hand(C((-0.27, -0.30, 1.36)), R["chest"] @ Z, pole=R["chest"] @ vec(-1, 0.6, -0.6))
    po.left_foot = feet(0.17, -0.40, 6, pole=(0.12, -1, 0.5))
    s.person(po, s.main, s.also)
    seat(s, 0.50, post=False)
    s.cyl((0, -0.05, 0.04), (0, -0.05, 0.42), 0.055, "frame")
    base(s, -0.50, 0.60, 0.80)
    Rm = R["chest"]
    for sg in (-1, 1):
        s.pad(C((sg * 0.13, -0.185, 1.33)), (0.11, 0.30, 0.06), Rm @ rot(X, -90) @ rot(Z, 180))
        g = C((sg * 0.27, -0.30, 1.36))
        s.cyl(g - Rm @ Z * 0.10, g + Rm @ Z * 0.10, 0.013, "steel")
        s.grip(g - Rm @ Z * 0.07, g + Rm @ Z * 0.07)
        s.tube([g - Rm @ Z * 0.10, C((sg * 0.13, -0.27, 1.26))], 0.013, "steel")
        s.pad((sg * 0.255, -0.34, 0.60), (0.30, 0.16, 0.05), np.stack([Y, Z, X], 1) if sg < 0 else np.stack([-Y, Z, -X], 1))
    hub = C((0, -0.27, 1.26))
    s.beam(C((-0.16, -0.27, 1.26)), C((0.16, -0.27, 1.26)), 0.05, 0.05, "frame2")
    top = vec(0, -0.05, 1.86)
    s.path([hub, C((0, -0.33, 1.42)), C((0, -0.36, 1.80)), top], 0.05, "frame2")
    s.beam((0, 0.52, 0.04), (0, 0.52, 1.92), 0.10, 0.10, up=(0, 1, 0))
    s.beam((0, 0.52, 1.90), (0, -0.05, 1.90), 0.08, 0.08)
    s.cyl(top - vec(0, 0, 0.05), top + vec(0, 0, 0.03), 0.05, "frame")
    s.stack(0, 0.72, 1.62, 0.30 * abs(t - 0.5) * 2, face=(0, -1, 0), plates=15)
    s.beam((-0.26, -0.34, 0.36), (0.26, -0.34, 0.36), 0.05, 0.05)
    for sg in (-1, 1):
        s.beam((sg * 0.29, -0.34, 0.36), (sg * 0.29, -0.34, 0.60), 0.04, 0.04, up=(0, 1, 0))
    s.beam((0, -0.34, 0.05), (0, -0.34, 0.36), 0.06, 0.06, up=(0, 1, 0))


@scene("Machine Back Extension", "lower_back", "glutes", az=122, el=10, cover=1)
def _(s, t):
    h = SEATED
    p = L(44, -16, t)
    s.person(Pose(hips=h, pitch=p, flex=L(16, 0, t), head=p * 0.7, left=Hand(tp(h, p + 6 * (1 - t), 0.10, 0.17, 0.36), f=vec(-0.9, 0, 0.35), n=-fw(p), pole=vec(0.6, -0.4, -1), grip="relaxed"), left_foot=feet(0.16, -0.46, 6, 0.10, pole=(0.1, -1, 0.5))), s.main, s.also)
    seat(s, 0.50)
    s.pad((0, 0.135, 0.63), (0.36, 0.18, 0.07), rot(X, 90))
    q = p + 10 * (1 - t)
    a, b = tp(h, q, -0.20, -BACK - 0.055, 0.40), tp(h, q, 0.20, -BACK - 0.055, 0.40)
    s.roller(a, b, 0.065)
    pv = vec(0, 0.10, h[2] + 0.02)
    for sg in (-1, 1):
        s.path([(sg * 0.29, pv[1], pv[2]), tp(h, q, sg * 0.29, -BACK - 0.055, 0.40), tp(h, q, sg * 0.19, -BACK - 0.055, 0.40)], 0.045, "frame2")
        s.cyl((sg * 0.29 - 0.03, pv[1], pv[2]), (sg * 0.29 + 0.03, pv[1], pv[2]), 0.05, "frame")
        s.beam((sg * 0.29, pv[1], 0.05), (sg * 0.29, pv[1], pv[2]), 0.05, 0.05, up=(0, 1, 0))
        s.box((sg * 0.16, -0.52, 0.088), (0.18, 0.30, 0.024), "rubber")
    s.beam((-0.29, 0.10, 0.05), (0.29, 0.10, 0.05), 0.07, 0.07)
    s.beam((-0.24, -0.52, 0.055), (0.24, -0.52, 0.055), 0.06, 0.05)
    base(s, -0.60, 0.72, 0.70)
    s.stack(-0.60, 0.10, 1.50, 0.30 * t, face=(0, 1, 0), plates=14)


# -- plate-loaded -----------------------------------------------------------------------------------------------------------
@scene("Plate-Loaded Chest Press", "chest", "triceps shoulders", az=44, el=9)
def _(s, t):
    iso_press(s, t, p=-10, p0=(0.36, -0.15, 0.92), pivot=(0, 0.02, 2.02), deg=-24, kgs=(20, 10))


@scene("Plate-Loaded Decline Press", "chest", "triceps", az=44, el=9)
def _(s, t):
    iso_press(s, t, p=-20, p0=(0.35, -0.04, 0.84), pivot=(0, 0.42, 1.92), deg=-23, kgs=(20,))


def iso_press(s, t, p, p0, pivot, deg, kgs):
    """Independent arms hanging from an overhead hinge, plates on horns at the top."""
    h = SEATED
    at = swing(p0, pivot, deg * t)
    s.person(Pose(hips=h, pitch=p, head=0, left=Hand(at, vec(-1, 0, 0), pole=vec(1, 0.4, -0.45)), left_foot=feet(0.20, -0.44, 12, pole=(0.2, -1, 0.5))), s.main, s.also)
    seat(s, 0.50, tilt=3)
    backrest(s, h, p, 0.10, 0.74, post=False)
    pv = vec(pivot)
    yb = max(0.44, pv[1] + 0.16)
    base(s, -0.36, yb + 0.06, 0.90)
    s.beam((0, yb, 0.04), (0, yb, pv[2] + 0.02), 0.09, 0.09, up=(0, 1, 0))
    s.beam((0, yb, pv[2]), (0, pv[1], pv[2]), 0.09, 0.09)
    s.beam((0, yb, 0.92), tp(h, p, 0, -BACK - 0.09, 0.42), 0.06, 0.06)
    s.cyl((-0.54, pv[1], pv[2]), (0.54, pv[1], pv[2]), 0.028, "steel")

    def arm(sg, a):
        x = sg * 0.54
        top = vec(x, pv[1], pv[2])
        low = vec(x, a[1], a[2])
        k = swing((x, p0[1] - 0.20, p0[2] + 0.40), pivot, deg * t)
        s.path([top, k, low], 0.055, "frame2")
        s.cyl(top - vec(0.04, 0, 0), top + vec(0.04, 0, 0), 0.05, "frame")
        s.cyl(low, vec(sg * 0.26, a[1], a[2]), 0.014, "steel")
        s.grip((sg * 0.27, a[1], a[2]), (sg * 0.45, a[1], a[2]))
        q = L(top, k, 0.62)
        s.cyl(q, q + vec(sg * 0.24, 0, 0), 0.024, "steel")
        s.discs(q + vec(sg * 0.035, 0, 0), (sg, 0, 0), kgs)
    both(arm, at)


@scene("Plate-Loaded Incline Press", "chest", "shoulders triceps", az=46, el=9)
def _(s, t):
    rear_press(s, t, p=-28, p0=(0.34, -0.08, 1.02), pivot=(0, 1.05, 0.96), deg=-27, plates=True)


@scene("Plate-Loaded Shoulder Press", "shoulders", "triceps", az=42, el=9)
def _(s, t):
    rear_press(s, t, p=-6, p0=(0.33, -0.10, 1.12), pivot=(0, 0.98, 1.30), deg=-26, plates=True)


@scene("Plate-Loaded Lat Pulldown", "lats", "biceps upper_back", az=134, el=8)
def _(s, t):
    h = SEATED
    pv = vec(0, -1.02, 1.62)
    at = swing((0.40, -0.10, 1.66), pv, -33 * t)
    s.person(Pose(hips=h, pitch=L(2, -8, t), head=-4, left=Hand(at, vec(-1, 0, 0), pole=vec(0.75, 0.25, -1)), left_foot=feet(0.18, -0.40, 8, pole=(0.05, -1, 0.5))), s.main, s.also)
    seat(s, 0.50, 0.16, -0.24, 0.38)
    s.beam((0, -0.42, 0.05), (0, -0.42, 0.72), 0.07, 0.07, up=(0, 1, 0))
    s.roller((-0.30, -0.28, 0.705), (0.30, -0.28, 0.705), 0.052)
    s.beam((0, -0.42, 0.70), (0, -0.30, 0.70), 0.05, 0.05)
    base(s, -1.10, 0.34, 0.90)
    s.beam((0, pv[1], 0.04), (0, pv[1], pv[2] + 0.05), 0.10, 0.10, up=(0, 1, 0))
    s.cyl((-0.54, pv[1], pv[2]), (0.54, pv[1], pv[2]), 0.028, "steel")

    def arm(sg, a):
        x = sg * 0.54
        piv, end = vec(x, pv[1], pv[2]), vec(x, a[1], a[2])
        s.beam(piv, end, 0.055, 0.055, "frame2", ext=0.02)
        s.cyl(piv - vec(0.04, 0, 0), piv + vec(0.04, 0, 0), 0.05, "frame")
        s.cyl(end, vec(sg * 0.30, a[1], a[2]), 0.014, "steel")
        s.grip((sg * 0.31, a[1], a[2]), (sg * 0.49, a[1], a[2]))
        back = piv - norm(end - piv) * 0.30
        s.beam(piv, back, 0.055, 0.055, "frame2", ext=0.02)
        s.cyl(back, back + vec(sg * 0.24, 0, 0), 0.024, "steel")
        s.discs(back + vec(sg * 0.035, 0, 0), (sg, 0, 0), (20, 10))
    both(arm, at)


@scene("Plate-Loaded High Row", "lats upper_back", "biceps", az=130, el=9, cover=1)
def _(s, t):
    row_machine(s, t, (0.32, -0.62, 1.50), (0, -0.816, 0.686), -45.3, (-1, 0, 0), (0.7, 0.8, -0.8), plates=0.45, wide=0.48)


@scene("Plate-Loaded Low Row", "lats", "biceps upper_back", az=128, el=11, cover=1)
def _(s, t):
    row_machine(s, t, (0.26, -0.64, 0.80), (0, -0.62, 1.86), 26, (0, -0.35, 1), (0.35, 1, -0.4), plates=0.55, wide=0.42, grip="v")


@scene("Machine Shrug", "traps", "forearms", az=146, el=9, cover=1)
def _(s, t):
    pv = vec(0, -1.05, 0.62)
    at = swing((0.31, -0.02, 0.855), pv, -4.4 * t)
    s.person(Pose(hips=STAND, left=Hand(at, vec(0, -1, 0), pole=vec(0.3, 1, 0), shrug=30 * t)), s.main, s.also)
    for sg in (-1, 1):
        x = sg * 0.44
        piv, end = vec(x, pv[1], pv[2]), vec(x, at[1] + 0.10, at[2])
        s.beam(piv, end, 0.055, 0.055, "frame2", ext=0.06)
        s.cyl(piv - vec(0.04, 0, 0), piv + vec(0.04, 0, 0), 0.05, "frame")
        s.beam((x, pv[1], 0.04), piv, 0.07, 0.07, up=(0, 1, 0))
        s.tube([(x, at[1] + 0.10, at[2]), (sg * 0.31, at[1] + 0.10, at[2]), (sg * 0.31, at[1] - 0.12, at[2]), (x, at[1] - 0.12, at[2])], 0.014, "steel", fillet=0.03)
        s.grip((sg * 0.31, at[1] - 0.09, at[2]), (sg * 0.31, at[1] + 0.07, at[2]))
        q = L(piv, end, 0.55)
        s.cyl(q, q + vec(sg * 0.24, 0, 0), 0.024, "steel")
        s.discs(q + vec(sg * 0.035, 0, 0), (sg, 0, 0), (20, 20))
        s.beam((x, pv[1] - 0.1, 0.035), (x, 0.42, 0.035), 0.07, 0.07)
        s.beam((x, -0.40, 0.04), (x, -0.40, 0.70), 0.06, 0.06, up=(0, 1, 0))
    s.beam((-0.44, pv[1], 0.30), (0.44, pv[1], 0.30), 0.07, 0.07)
    s.beam((-0.44, 0.38, 0.035), (0.44, 0.38, 0.035), 0.07, 0.07)
    s.cyl((-0.44, pv[1], pv[2]), (0.44, pv[1], pv[2]), 0.026, "steel")


def tbar(s, t, chest):
    """Bar hinged on the floor behind the lifter, plates in front, handles across it."""
    pv = vec(0, 1.05, 0.12)
    a0, a1 = (14.5, 29.5) if not chest else (19.5, 32.5)
    a = np.radians(L(a0, a1, t))
    d = vec(0, -np.cos(a), np.sin(a))
    grip_at = pv + d * (1.40 if not chest else 1.44) + rot(X, -np.degrees(a)) @ vec(0, 0, 0.05)
    end = pv + d * 1.72
    return pv, d, grip_at, end


def tbar_parts(s, pv, d, g, end, x=0.22, kgs=(20, 20)):
    s.beam(pv, end - d * 0.18, 0.055, 0.055, "frame2")
    s.cyl(end - d * 0.18, end + d * 0.14, 0.024, "steel")
    s.cyl(end - d * 0.18, end - d * 0.165, 0.045, "steel")
    s.discs(end - d * 0.16, d, kgs)
    s.cyl(pv - vec(0.09, 0, 0), pv + vec(0.09, 0, 0), 0.04, "frame")
    s.cyl(g - vec(0.33, 0, 0), g + vec(0.33, 0, 0), 0.014, "steel")
    for sg in (-1, 1):
        s.grip(g + vec(sg * (x - 0.07), 0, 0), g + vec(sg * (x + 0.09), 0, 0))


@scene("T-Bar Row", "lats upper_back", "biceps lower_back", az=60, el=11, cover=1)
def _(s, t):
    pv, d, g, end = tbar(s, t, False)
    h = vec(0, 0.24, 0.90 + 0.05)
    s.person(Pose(hips=h, pitch=56, head=30, left=Hand(g + vec(0.23, 0, 0), vec(-1, 0, 0), pole=vec(0.45, 1, 0.5)), left_foot=feet(0.27, 0.03, 10, 0.05)), s.main, s.also)
    tbar_parts(s, pv, d, g, end)
    for sg in (-1, 1):
        s.box((sg * 0.28, -0.02, 0.025), (0.28, 0.62, 0.05), "frame")
        s.box((sg * 0.28, -0.02, 0.052), (0.25, 0.58, 0.006), "rubber", bevel=0.002)
    s.beam((-0.40, 0.30, 0.03), (0.40, 0.30, 0.03), 0.07, 0.06)
    s.beam((0, 0.30, 0.03), (0, 1.15, 0.03), 0.09, 0.06)
    s.beam((-0.30, 1.10, 0.03), (0.30, 1.10, 0.03), 0.08, 0.06)


@scene("Chest-Supported T-Bar Row", "upper_back lats", "biceps", az=128, el=12, cover=1)
def _(s, t):
    pv, d, g, end = tbar(s, t, True)
    p = 46
    h = vec(0, 0.30, 0.92)
    s.person(Pose(hips=h, pitch=p, head=30, left=Hand(g + vec(0.27, 0, 0), vec(-1, 0, 0), pole=vec(0.6, 1, 0.4)), left_foot=Foot(vec(0.20, 0.44, 0.24), vec(0, -0.94, -0.34), vec(0, -0.34, 0.94), vec(0.1, -1, 0.1))), s.main, s.also)
    a, b = tp(h, p, 0, 0.165, 0.12), tp(h, p, 0, 0.165, 0.50)
    s.pad_between(b, a, 0.26, 0.075, face=-fw(p))
    m = tp(h, p, 0, 0.27, 0.30)
    for sg in (-1, 1):
        s.beam((sg * 0.12, m[1] - 0.05, 0.05), (sg * 0.12, m[1], m[2]), 0.05, 0.05, up=(0, 1, 0))
        n = norm(vec(0, -0.34, 0.94))
        s.pad((sg * 0.20, 0.38, 0.115), (0.20, 0.34, 0.024), np.stack([X, norm(np.cross(n, X)), n], 1), "rubber", board=False)
    s.beam((-0.12, m[1], m[2]), (0.12, m[1], m[2]), 0.05, 0.05)
    s.beam((-0.30, 0.42, 0.06), (0.30, 0.42, 0.06), 0.06, 0.06)
    tbar_parts(s, pv, d, g, end, 0.26, (20, 10))
    s.beam((0, m[1] - 0.05, 0.03), (0, 1.15, 0.03), 0.09, 0.06)
    s.beam((-0.34, m[1] - 0.05, 0.03), (0.34, m[1] - 0.05, 0.03), 0.08, 0.06)
    s.beam((-0.30, 1.10, 0.03), (0.30, 1.10, 0.03), 0.08, 0.06)


# -- assisted pull-up / dip, multi gym ------------------------------------------------------------------------------------------
def assisted(s, t, dip):
    if dip:
        h = L((0, -0.02, 1.02), (0, -0.06, 1.30), t)
        hd = Hand(vec(0.28, -0.23, 1.22), vec(0, -1, 0), pole=vec(0.35, 1, 0.2), f=vec(0, -0.15, -1))
        p = L(16, 4, t)
    else:
        h = vec(0, 0.03 * t, 2.30 - L(1.07, 0.64, t))
        hd = Hand(vec(0.40, 0, 2.30), vec(-1, 0, 0), pole=vec(0.7, 0.2, -1))
        p = L(2, -8, t)
    kz = h[2] - 0.452
    ft = Foot(vec(0.10, h[1] + 0.46, kz + 0.02), vec(0, 1, -0.15), vec(0, 0.1, -1), vec(0, -0.4, -1))
    s.person(Pose(hips=h, pitch=p, head=-4, left=hd, left_foot=ft), s.main, s.also)
    s.pad((0, h[1] + 0.10, kz - 0.055 - 0.035), (0.42, 0.40, 0.07))
    yb = -0.62
    s.beam((0, h[1] + 0.05, kz - 0.14), (0, yb, kz - 0.14), 0.07, 0.07, "frame2")
    s.box((0, yb, kz - 0.14), (0.14, 0.12, 0.20), "frame2")
    for sg in (-1, 1):
        s.beam((sg * 0.40, yb, 0.0), (sg * 0.40, yb, 2.34), 0.08, 0.08, up=(0, 1, 0))
        s.beam((sg * 0.40, yb, 2.30), (sg * 0.40, 0.0, 2.30), 0.06, 0.06)
        s.beam((sg * 0.40, yb - 0.2, 0.035), (sg * 0.40, 0.55, 0.035), 0.08, 0.07)
        s.tube([(sg * 0.40, yb, 1.22), (sg * 0.28, yb + 0.12, 1.22), (sg * 0.28, -0.32, 1.22)], 0.018, "frame2", fillet=0.05)
        s.grip((sg * 0.28, -0.32, 1.22), (sg * 0.28, -0.14, 1.22), 0.020)
        s.cyl((sg * 0.05, yb, 0.0), (sg * 0.05, yb, 2.30), 0.013, "steel")
        s.grip((sg * 0.32, 0, 2.30), (sg * 0.50, 0, 2.30))
    s.cyl((-0.56, 0, 2.30), (0.56, 0, 2.30), 0.015, "steel")
    s.beam((-0.40, yb, 2.30), (0.40, yb, 2.30), 0.08, 0.08)
    s.beam((-0.40, yb, 0.05), (0.40, yb, 0.05), 0.08, 0.08)
    s.box((0, 0.18, 0.16), (0.70, 0.22, 0.03), "rubber")
    for sg in (-1, 1):
        s.beam((sg * 0.40, 0.18, 0.03), (sg * 0.36, 0.18, 0.15), 0.05, 0.05, up=(0, 1, 0))
    s.stack(0, yb - 0.24, 1.75, 0.30 * (1 - t), face=(0, 1, 0), plates=15)


@scene("Assisted Pull-up", "lats upper_back", "biceps", az=138, el=6, cover=0, lens=60)
def _(s, t):
    assisted(s, t, False)


@scene("Assisted Dip", "triceps chest", "shoulders", az=130, el=6, lens=60)
def _(s, t):
    assisted(s, t, True)


@scene("cover:multi_gym", "chest", "triceps", az=48, el=10, lens=62)
def _(s, t):
    h = SEATED
    p = -4
    at = swing((0.34, -0.17, 0.92), (0, -0.02, 1.72), -20)
    s.person(Pose(hips=h, pitch=p, head=0, left=Hand(at, vec(-1, 0, 0), pole=vec(1, 0.4, -0.45)), left_foot=Foot(vec(0.13, -0.50, 0.15), vec(0.05, -1, 0), vec(0, 0, 1), vec(0.1, -1, 0.5))), s.main, s.also)
    seat(s, 0.50, tilt=2)
    backrest(s, h, p, 0.10, 0.74, post=False)
    s.beam((0, 0.26, 0.04), (0, 0.26, 2.16), 0.09, 0.09, up=(0, 1, 0))
    s.beam((0, 0.62, 2.14), (0, -0.24, 2.14), 0.08, 0.08)
    s.stack(0, 0.60, 2.10, 0.24, face=(0, -1, 0), plates=16)
    base(s, -0.60, 0.62, 0.90)
    s.pulley((0, -0.20, 2.07), X, 0.05)
    c = vec(0, -0.26, 1.84)
    q = lat_bar(s, c)
    s.cable((0, -0.25, 2.07), q)
    s.cyl((-0.50, -0.02, 1.72), (0.50, -0.02, 1.72), 0.026, "steel")
    s.beam((0, 0.26, 1.72), (0, -0.02, 1.72), 0.07, 0.07)

    def arm(sg, a):
        s.path([vec(sg * 0.50, -0.02, 1.72), swing((sg * 0.50, -0.33, 1.26), (0, -0.02, 1.72), -20), vec(sg * 0.50, a[1], a[2])], 0.05, "frame2")
        s.cyl(vec(sg * 0.50, a[1], a[2]), vec(sg * 0.24, a[1], a[2]), 0.014, "steel")
        s.grip((sg * 0.25, a[1], a[2]), (sg * 0.43, a[1], a[2]))
    both(arm, at)
    s.beam((0, -0.36, 0.44), (0, -0.47, 0.44), 0.06, 0.06)
    s.beam((0, -0.47, 0.44), (0, -0.40, 0.15), 0.05, 0.05, "frame2")
    s.roller((-0.23, -0.40, 0.20), (-0.04, -0.40, 0.20), 0.05)
    s.roller((0.04, -0.40, 0.20), (0.23, -0.40, 0.20), 0.05)
    s.pulley((0, -0.62, 0.16), X, 0.045)
