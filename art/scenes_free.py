"""Free weights, benches, racks and bodyweight exercises."""
from poses import *  # noqa: F401,F403

STAND = vec(0, 0, 1.005)


def lying(s, y=-0.25, z=0.45, foot_y=-0.66, foot_x=0.25, flex=0):
    h = vec(0, y, z + BACK)
    return dict(hips=h, pitch=-90, flex=flex, head=-86, left_foot=feet(foot_x, foot_y, 14, pole=(0.3, -0.7, 1)))


# -- dumbbells ----------------------------------------------------------------------------------------
@scene("Dumbbell Bench Press", "chest", "triceps shoulders", az=52, el=20)
def _(s, t):
    at = L((0.43, 0.13, 0.83), (0.19, 0.19, 1.135), t)
    s.person(Pose(**lying(s), left=Hand(at, vec(-1, 0, 0), pole=vec(1, -0.55, -0.9), grip="thick")), s.main, s.also)
    for x in (-1, 1):
        s.dumbbell((x * at[0], at[1], at[2]), (1, 0, 0), 1.1)
    flat_bench(s)


@scene("Flat Dumbbell Fly", "chest", "shoulders", az=48, el=20)
def _(s, t):
    at = L((0.70, 0.17, 0.74), (0.10, 0.19, 1.15), t)
    s.person(Pose(**lying(s), left=Hand(at, vec(0, 1, 0), pole=L((1, 0, -1), (1, -0.1, -0.2), t), grip="thick")), s.main, s.also)
    for x in (-1, 1):
        s.dumbbell((x * at[0], at[1], at[2]), (0, 1, 0), 0.9)
    flat_bench(s)


@scene("Dumbbell Pullover", "chest lats", "triceps", az=70, el=16)
def _(s, t):
    at = L((0.03, 0.78, 0.66), (0.03, 0.24, 1.14), t)
    d = norm(at - vec(0.03, 0.23, 0.56))
    s.person(Pose(**lying(s), left=Hand(at, d, f=norm(perp(vec(-0.4, 0, 0) + rot(X, 90) @ d, d)), pole=vec(1, 0.1, 0.4), grip="thick")), s.main, s.also)
    s.dumbbell(vec(0, at[1], at[2]) + d * 0.02, d, 1.15)
    flat_bench(s)


@scene("One-Arm Dumbbell Row", "lats rhomboids".replace("rhomboids", "upper_back"), "biceps", az=62, el=12)
def _(s, t):
    h = vec(0, 0.20, 0.915)
    at = L((0.24, -0.27, 0.42), (0.29, 0.02, 0.88), t)
    rh = Hand(vec(-0.12, -0.34, 0.45), f=vec(0, -1, 0), n=vec(0, 0, -1), pole=vec(-0.4, 0.3, 0.2), grip="flat")
    s.person(Pose(hips=h, pitch=78, head=62, left=Hand(at, vec(0, -1, 0), pole=vec(0.35, 1, 0.6), grip="thick"), right=rh,
                  left_foot=feet(0.24, 0.36, 10), right_foot=kneel(-0.12, 0.14, 0.45)), s.main, s.also)
    s.dumbbell(at, (0, 1, 0), 1.2)
    flat_bench(s, -0.52, 0.72, x=-0.10)


def shoulder_press(s, t, h, at0=(0.36, -0.06, 0.52), at1=(0.19, -0.03, 1.025)):
    at = h + L(at0, at1, t)
    return at, Hand(at, vec(-1, 0, 0), pole=vec(1, -0.35, -1), grip="thick")


@scene("Dumbbell Shoulder Press", "shoulders", "triceps", az=28, el=6)
def _(s, t):
    at, hd = shoulder_press(s, t, STAND)
    s.person(Pose(hips=STAND, left=hd, left_foot=feet(0.16)), s.main, s.also)
    for x in (-1, 1):
        s.dumbbell((x * at[0], at[1], at[2]), (1, 0, 0), 1.0)


@scene("Dumbbell Lateral Raise", "shoulders", "traps", az=22, el=8, cover=1)
def _(s, t):
    at = L((0.27, -0.07, 0.86), (0.79, -0.12, 1.45), t)
    s.person(Pose(hips=STAND, left=Hand(at, vec(0, -1, 0), pole=L((0.4, 1, 0), (0.1, 0.7, 0.8), t), grip="thick")), s.main, s.also)
    for x in (-1, 1):
        s.dumbbell((x * at[0], at[1], at[2]), (0, 1, 0), 0.8)


@scene("Dumbbell Curl", "biceps", "forearms", az=35, el=8, cover=1)
def _(s, t):
    hd = curl((0.26, 0.0, 1.20), L(12, 138, t))
    s.person(Pose(hips=STAND, left=hd), s.main, s.also)
    for x in (-1, 1):
        s.dumbbell((x * hd.at[0], hd.at[1], hd.at[2]), (1, 0, 0), 0.9)


@scene("Hammer Curl", "biceps forearms", "", az=35, el=8, cover=1)
def _(s, t):
    hd = curl((0.26, 0.0, 1.20), L(12, 135, t), "neutral")
    s.person(Pose(hips=STAND, left=hd), s.main, s.also)
    for x in (-1, 1):
        s.dumbbell((x * hd.at[0], hd.at[1], hd.at[2]), hd.axis, 0.9)


@scene("Overhead Dumbbell Triceps Extension", "triceps", "", az=62, el=6)
def _(s, t):
    at = STAND + L((0.03, 0.27, 0.66), (0.03, 0.02, 1.06), t)
    d = L((0, 0.5, 1), (0, 0.1, 1), t)
    s.person(Pose(hips=STAND, left=Hand(at, norm(d), f=vec(-0.75, 0.55, 0.1), pole=vec(0.45, -0.7, 0.9), grip="thick"), head=8), s.main, s.also)
    s.dumbbell(vec(0, at[1], at[2]), d, 1.1)


def hinge(t, bottom=(0, 0.25, 0.90), pitch=72):
    return L(STAND, bottom, t), pitch * t


@scene("Dumbbell Romanian Deadlift", "hamstrings glutes", "lower_back", az=118, el=8, cover=1)
def _(s, t):
    h, p = hinge(t)
    at = L((0.20, -0.14, 0.86), (0.20, -0.17, 0.46), t)
    s.person(Pose(hips=h, pitch=p, head=p * 0.75, left=Hand(at, vec(-1, 0, 0), pole=vec(0.5, 0.6, 0.2), grip="thick"), left_foot=feet(0.12, 0.0, pole=(0.1, -1, 0.1))), s.main, s.also)
    for x in (-1, 1):
        s.dumbbell((x * at[0], at[1], at[2]), (1, 0, 0), 1.1)


def squat(t, bottom=(0, 0.27, 0.47), pitch=30, x=0.21, yaw=22):
    return L(STAND, bottom, t), pitch * t, on_floor(x, 0.0, 0, yaw, (0.5, -1, 0.25))


@scene("Goblet Squat", "quads glutes", "adductors", az=42, el=8, cover=1)
def _(s, t):
    h, p, ft = squat(t, pitch=20)
    c = tp(h, p, 0, 0.24, 0.33)
    s.person(Pose(hips=h, pitch=p, left=Hand(c + vec(0.045, 0, 0.03), up(p), f=vec(-0.5, -1, 0.2), pole=vec(0.35, -0.2, -1), grip="thick"), left_foot=ft), s.main, s.also)
    s.dumbbell(c, up(p), 1.15)


@scene("Dumbbell Shrug", "traps", "forearms", az=150, el=8, cover=1)
def _(s, t):
    at = vec(0.30, -0.02, 0.865 + 0.075 * t)
    s.person(Pose(hips=STAND, left=Hand(at, vec(0, -1, 0), pole=vec(0.3, 1, 0), grip="thick", shrug=30 * t)), s.main, s.also)
    for x in (-1, 1):
        s.dumbbell((x * at[0], at[1], at[2]), (0, 1, 0), 1.25)


@scene("cover:dumbbells", az=24, el=16)
def _(s, t):
    rack_dumbbells(s, y=0.0, x0=-0.80, n=5, tiers=3)


@scene("cover:barbell", az=32, el=20)
def _(s, t):
    s.barbell((0, 0, 0.225), (1, 0, 0), (20, 10, 5))
    s.cyl((0.35, -0.55, 0.0), (0.35, -0.55, 0.036), 0.225, "plate", n=64, bevel=0.007)
    s.ring((0.35, -0.55, 0.036), (0, 0, 1), 0.187, 0.0045, "ring", m=8)
    s.cyl((0.35, -0.55, 0.036), (0.35, -0.55, 0.040), 0.068, "ring")
    s.cyl((0.42, -0.50, 0.040), (0.42, -0.50, 0.068), 0.165, "plate", n=64, bevel=0.007)
    s.ring((0.42, -0.50, 0.068), (0, 0, 1), 0.137, 0.0045, "ring", m=8)
    s.cyl((0.42, -0.50, 0.068), (0.42, -0.50, 0.072), 0.05, "ring")


@scene("cover:ez_bar", az=20, el=24)
def _(s, t):
    s.ezbar((0, 0, 0.165), (1, 0, 0), (0, 0.6, 0.8), (10, 5))


@scene("cover:fixed_barbells", az=30, el=14)
def _(s, t):
    for x in (-0.46, 0.46):
        s.beam((x, 0.30, 0.0), (x, 0.30, 1.45), 0.07, 0.07, up=(0, 1, 0))
        s.beam((x, -0.18, 0.035), (x, 0.55, 0.035), 0.07, 0.06)
        for k in range(5):
            z = 0.36 + k * 0.25
            s.beam((x, 0.30, z - 0.04), (x, 0.10, z - 0.015), 0.045, 0.04)
            s.beam((x, 0.095, z - 0.02), (x, 0.085, z + 0.03), 0.045, 0.02, up=(0, 1, 0))
    s.beam((-0.46, 0.30, 0.18), (0.46, 0.30, 0.18), 0.06, 0.06)
    s.beam((-0.46, 0.30, 1.42), (0.46, 0.30, 1.42), 0.06, 0.06)
    for k in range(5):
        z, r = 0.36 + k * 0.25, 0.115 - 0.010 * k
        s.cyl((-0.56, 0.13, z), (0.56, 0.13, z), 0.0145, "steel")
        for sg in (-1, 1):
            s.cyl((sg * 0.56, 0.13, z), (sg * 0.74, 0.13, z), r, "rubber", bevel=0.014)
            s.cyl((sg * 0.74, 0.13, z), (sg * 0.744, 0.13, z), r * 0.6, "ring")


# -- barbell --------------------------------------------------------------------------------------------
@scene("Barbell Bent-Over Row", "lats upper_back", "biceps lower_back", az=62, el=9, cover=1)
def _(s, t):
    h, p = vec(0, 0.22, 0.92), 62
    c = L((0, -0.25, 0.50), (0, -0.03, 0.82), t)
    s.person(Pose(hips=h, pitch=p, head=40, left=Hand(c + vec(0.31, 0, 0), vec(-1, 0, 0), pole=vec(0.55, 1, 0.5)), left_foot=feet(0.16)), s.main, s.also)
    s.barbell(c, kgs=(20,))


def deadlift(s, t, h0=(0, 0.33, 0.62), p0=52, bar0=(0, -0.10, 0.225), bar1=(0, -0.145, 0.845), x=0.29, ft=None):
    h, p = L(h0, STAND, t), L(p0, 0, t)
    c = L(bar0, bar1, t)
    s.person(Pose(hips=h, pitch=p, head=p * 0.55, left=Hand(c + vec(x, 0, 0), vec(-1, 0, 0), pole=vec(0.5, 1, 0)), left_foot=ft or feet(0.13)), s.main, s.also)
    return c


@scene("Barbell Deadlift", "hamstrings glutes lower_back", "quads traps", az=58, el=9)
def _(s, t):
    s.barbell(deadlift(s, t), kgs=(20, 20))


@scene("Barbell Romanian Deadlift", "hamstrings glutes", "lower_back", az=118, el=8)
def _(s, t):
    s.barbell(deadlift(s, t, (0, 0.27, 0.90), 74, (0, -0.10, 0.52)), kgs=(20,))


@scene("Barbell Curl", "biceps", "forearms", az=32, el=8, cover=1)
def _(s, t):
    hd = curl((0.25, 0.0, 1.20), L(14, 138, t), x=0.23)
    s.person(Pose(hips=STAND, left=hd), s.main, s.also)
    s.barbell((0, hd.at[1], hd.at[2]), kgs=(10,), length=1.8, collar=0.5)


def bridge(t, z0=0.22, z1=0.515, bench=0.42, by=0.47):
    """Hip thrust: shoulder blades on a bench edge, hips from low to level."""
    h = L((0, 0.10, z0), (0, 0.0, z1), t)
    sh = vec(0, by, bench + 0.10)
    return h, lean(h, sh)


def cross_bench(s, y=0.52, z=0.42, w=1.0, d=0.32):
    s.pad((0, y, z - 0.04), (w, d, 0.08))
    for x in (-w * 0.36, w * 0.36):
        s.beam((x, y, 0.03), (x, y, z - 0.09), 0.07, 0.07, up=(0, 1, 0))
        s.beam((x, y - 0.2, 0.03), (x, y + 0.2, 0.03), 0.07, 0.06)


@scene("Barbell Hip Thrust", "glutes", "hamstrings", az=66, el=12, cover=1)
def _(s, t):
    h, p = bridge(t)
    c = h + 0.135 * fw(p) + 0.02 * up(p)
    s.person(Pose(hips=h, pitch=p, flex=8 * t, head=L(-30, -62, t), left=Hand(c + vec(0.33, 0, 0), vec(-1, 0, 0), pole=vec(1, 0.6, -0.1)), left_foot=feet(0.17, -0.50, pole=(0.15, -0.3, 1))), s.main, s.also)
    s.barbell(c, kgs=(20,), length=1.9)
    s.cyl(c - vec(0.17, 0, 0), c + vec(0.17, 0, 0), 0.045, "rubber")
    cross_bench(s)


@scene("cover:hip_thrust_bench", "glutes", "hamstrings", az=66, el=12, cover=1)
def _(s, t):
    SCENES["Barbell Hip Thrust"]["fn"](s, t)


@scene("Single-Leg Hip Thrust", "glutes", "hamstrings", az=66, el=12, cover=1)
def _(s, t):
    h, p = bridge(t)
    lift = Foot(h + L((0.13, -0.62, 0.22), (0.13, -0.72, 0.30), t), vec(0, -0.5, 1), vec(0, 1, 0.5), vec(0, -0.3, 1))
    s.person(Pose(hips=h, pitch=p, flex=8 * t, head=L(-30, -62, t), left=Hand(vec(0.62, 0.50, 0.44), f=vec(1, 0, 0), n=vec(0, 0, -1), pole=vec(0.3, 0.2, -1), grip="flat"),
                  right_foot=on_floor(0.10, -0.50, pole=(0.05, -0.3, 1)).mirrored(), left_foot=lift), s.main, s.also)
    cross_bench(s, w=1.3)


# -- EZ bar and fixed barbells ---------------------------------------------------------------------------
@scene("EZ-Bar Curl", "biceps", "forearms", az=32, el=8, cover=1)
def _(s, t):
    hd = curl((0.24, 0.0, 1.20), L(14, 138, t), x=0.17)
    s.person(Pose(hips=STAND, left=hd), s.main, s.also)
    f = norm(vec(0, hd.at[1], hd.at[2]) - vec(0, 0, 1.20))
    s.ezbar((0, hd.at[1], hd.at[2]), up=np.cross(X, f), kgs=(10,))


@scene("EZ-Bar Reverse Curl", "forearms", "biceps", az=32, el=8, cover=1)
def _(s, t):
    hd = curl((0.24, 0.0, 1.20), L(14, 128, t), False, x=0.17)
    s.person(Pose(hips=STAND, left=hd), s.main, s.also)
    f = norm(vec(0, hd.at[1], hd.at[2]) - vec(0, 0, 1.20))
    s.ezbar((0, hd.at[1], hd.at[2]), up=np.cross(X, f), kgs=(5,))


def skull(s, t, bar):
    at = L((0.13, 0.50, 0.80), (0.13, 0.27, 1.17), t)
    s.person(Pose(**lying(s), left=Hand(at, vec(-1, 0, 0), pole=vec(0.25, -0.5, 1))), s.main, s.also)
    bar(vec(0, at[1], at[2]))
    flat_bench(s)


@scene("EZ-Bar Skull Crusher", "triceps", "", az=62, el=16)
def _(s, t):
    skull(s, t, lambda c: s.ezbar(c, up=(0, 1, 0), kgs=(10,)))


def fixed_bar(s, c, r=0.11, w=0.42):
    c = vec(c)
    s.cyl(c - vec(w, 0, 0), c + vec(w, 0, 0), 0.0145, "steel")
    for sg in (-1, 1):
        s.cyl(c + vec(sg * w, 0, 0), c + vec(sg * (w + 0.17), 0, 0), r, "rubber", bevel=0.014)
        s.cyl(c + vec(sg * (w + 0.17), 0, 0), c + vec(sg * (w + 0.174), 0, 0), r * 0.6, "ring")


@scene("Fixed Barbell Skull Crusher", "triceps", "", az=62, el=16)
def _(s, t):
    skull(s, t, lambda c: fixed_bar(s, c, 0.09))


@scene("Fixed Barbell Curl", "biceps", "forearms", az=32, el=8, cover=1)
def _(s, t):
    hd = curl((0.25, 0.0, 1.20), L(14, 138, t), x=0.22)
    s.person(Pose(hips=STAND, left=hd), s.main, s.also)
    fixed_bar(s, (0, hd.at[1], hd.at[2]))


@scene("Fixed Barbell Upright Row", "shoulders traps", "biceps", az=28, el=8, cover=1)
def _(s, t):
    at = L((0.17, -0.15, 0.86), (0.17, -0.20, 1.36), t)
    s.person(Pose(hips=STAND, left=Hand(at, vec(-1, 0, 0), pole=vec(1, 0.1, 0.55), shrug=10 * t)), s.main, s.also)
    fixed_bar(s, (0, at[1], at[2]), 0.10)


# -- kettlebells -----------------------------------------------------------------------------------------
@scene("Kettlebell Swing", "glutes hamstrings", "lower_back shoulders", az=62, el=8, cover=1)
def _(s, t):
    h, p = L((0, 0.24, 0.80), STAND, t), L(56, -3, t)
    at = L((0.03, 0.02, 0.62), (0.03, -0.62, 1.38), t)
    d = L((0, 0.55, -1), (0, -1, 0.05), t)
    s.person(Pose(hips=h, pitch=p, head=p * 0.4, left=Hand(at, vec(-1, 0, 0), f=norm(d), pole=vec(0.6, 0.4, -0.6)), left_foot=feet(0.24, yaw=16)), s.main, s.also)
    s.kettlebell(vec(0, at[1], at[2]), (1, 0, 0), norm(d), 1.1)


@scene("Kettlebell Goblet Squat", "quads glutes", "adductors", az=42, el=8, cover=1)
def _(s, t):
    h, p, ft = squat(t, pitch=20)
    c = tp(h, p, 0, 0.25, 0.42)
    s.person(Pose(hips=h, pitch=p, left=Hand(c + vec(0.075, 0.0, -0.06), -up(p), f=vec(-0.35, -1, 0.5), pole=vec(0.35, -0.2, -1)), left_foot=ft), s.main, s.also)
    s.kettlebell(c, (1, 0, 0), -up(p), 1.15)


def walk(t, x=0.10, d=0.24):
    """Alternating stride: which foot leads swaps with t."""
    a = Foot(vec(x, -d, ANK), vec(0.05, -1, 0), vec(0, 0, 1), vec(0, -1, 0.1))
    b = Foot(vec(x, d + 0.08, ANK + 0.085), vec(0.05, -1, -0.75), vec(0, -0.6, 1), vec(0, -1, -0.1), 32)
    return (a, b.mirrored()) if t < 0.5 else (b, a.mirrored())


ANK = H.ANKLE


@scene("Kettlebell Farmer Carry", "forearms traps", "core", az=36, el=8)
def _(s, t):
    l, r = walk(t)
    at = vec(0.33, -0.02, 0.85)
    s.person(Pose(hips=vec(0, 0, 0.985), pitch=2, left=Hand(at, vec(0, -1, 0), pole=vec(0.3, 1, 0)), left_foot=l, right_foot=r), s.main, s.also)
    for x in (-1, 1):
        s.kettlebell((x * at[0], at[1], at[2]), (0, 1, 0), size=1.15)


@scene("cover:kettlebells", az=24, el=16)
def _(s, t):
    x = -0.55
    for size in (0.85, 1.0, 1.15, 1.3):
        s.kettlebell((x, 0.05 * (size - 1), 0.257 * size), (1, 0, 0), size=size)
        x += 0.27 * size + 0.05


# -- adjustable bench ---------------------------------------------------------------------------------------
@scene("Incline Dumbbell Press", "chest", "shoulders triceps", az=50, el=14)
def _(s, t):
    h, p = incline_pose(-0.08, 38)
    at = tp(h, p, 0, 0, 0) + L(0.42 * X + 0.24 * fw(p) + 0.36 * up(p), 0.15 * X + 0.50 * vec(0, 0, 1) + 0.40 * vec(0, 0.45, 0.6), t)
    if t == 1:
        at = h + 0.19 * X + 0.476 * up(p) + 0.60 * norm(vec(0, 0.02, 1))
    s.person(Pose(hips=h, pitch=p, left=Hand(at, vec(-1, 0, 0), pole=vec(1, -0.2, -1), grip="thick"), left_foot=feet(0.24, -0.62, 14, pole=(0.3, -1, 0.6))), s.main, s.also)
    for x in (-1, 1):
        s.dumbbell((x * at[0], at[1], at[2]), (1, 0, 0), 1.1)
    incline_bench(s, -0.08, 38)


@scene("Seated Dumbbell Shoulder Press", "shoulders", "triceps", az=36, el=8)
def _(s, t):
    h, p = incline_pose(0.0, 82)
    at, hd = shoulder_press(s, t, h + vec(0, 0.02, 0))
    s.person(Pose(hips=h, pitch=p, left=hd, left_foot=feet(0.22, -0.46, 14, pole=(0.3, -1, 0.6))), s.main, s.also)
    for x in (-1, 1):
        s.dumbbell((x * at[0], at[1], at[2]), (1, 0, 0), 1.0)
    incline_bench(s, 0.0, 82)


@scene("Incline Dumbbell Curl", "biceps", "forearms", az=58, el=10)
def _(s, t):
    h, p = incline_pose(-0.04, 55)
    sh = h + 0.476 * up(p) + 0.03 * fw(p)
    e = sh + vec(0.27 - 0.0, 0.01, -0.262)
    e[0] = 0.27
    hd = curl(e, L(4, 128, t))
    s.person(Pose(hips=h, pitch=p, left=hd, left_foot=feet(0.22, -0.56, 14, pole=(0.3, -1, 0.6))), s.main, s.also)
    for x in (-1, 1):
        s.dumbbell((x * hd.at[0], hd.at[1], hd.at[2]), (1, 0, 0), 0.9)
    incline_bench(s, -0.04, 55)


@scene("Chest-Supported Dumbbell Row", "lats upper_back", "biceps", az=132, el=12, cover=1)
def _(s, t):
    a = 34
    d, n = vec(0, -np.cos(np.radians(a)), np.sin(np.radians(a))), vec(0, np.sin(np.radians(a)), np.cos(np.radians(a)))
    hinge_y = 0.10
    h = vec(0, hinge_y, 0.45) + d * 0.02 + n * 0.135
    p = lean(h, h + d)
    at = L((0.27, h[1] - 0.44, h[2] - 0.30), (0.33, h[1] - 0.12, h[2] + 0.12), t)
    s.person(Pose(hips=h, pitch=p, head=48, left=Hand(at, vec(0, -1, 0), pole=vec(0.45, 1, 1), grip="thick"),
                  left_foot=Foot(vec(0.20, 0.86, 0.15), vec(0.1, -0.5, -1), vec(0, -1, 0.4), vec(0.1, -0.2, -1), 40)), s.main, s.also)
    for x in (-1, 1):
        s.dumbbell((x * at[0], at[1], at[2]), (0, 1, 0), 1.0)
    # the same adjustable bench, turned to face the person
    s.pad_between(vec(0, hinge_y, 0.45) + d * 0.02, vec(0, hinge_y, 0.45) + d * 0.80, 0.28, 0.07, face=n)
    s.pad_between(vec(0, hinge_y + 0.03, 0.45), vec(0, hinge_y + 0.44, 0.49), 0.30, 0.07)
    s.beam((0, hinge_y - 0.62, 0.05), (0, hinge_y + 0.36, 0.05), 0.07, 0.07)
    s.beam((0, hinge_y + 0.02, 0.05), (0, hinge_y + 0.02, 0.37), 0.07, 0.07, up=(0, 1, 0))
    s.beam((0, hinge_y - 0.50, 0.06), vec(0, hinge_y, 0.45) + d * 0.5 - n * 0.09, 0.05, 0.05, "frame2", up=(0, 1, 0.2))
    for y in (hinge_y - 0.62, hinge_y + 0.36):
        s.beam((-0.25, y, 0.035), (0.25, y, 0.035), 0.07, 0.06)


@scene("Bench Dip", "triceps", "chest shoulders", az=62, el=10)
def _(s, t):
    h = L((0, -0.20, 0.30), (0, -0.17, 0.565), t)
    s.person(Pose(hips=h, pitch=L(8, 0, t), left=Hand(vec(0.23, 0.06, 0.45), f=vec(0, -1, -0.25), n=vec(0, 0, -1), pole=vec(0.15, 1, 0.1), grip="flat"),
                  left_foot=Foot(vec(0.10, -0.95, 0.09), vec(0, -0.55, 1), vec(0, 1, 0.55), vec(0, 0, 1))), s.main, s.also)
    s.pad((0, 0.16, 0.415), (1.15, 0.30, 0.07))
    for x in (-0.42, 0.42):
        s.beam((x, 0.16, 0.03), (x, 0.16, 0.37), 0.06, 0.06, up=(0, 1, 0))
        s.beam((x, -0.05, 0.03), (x, 0.38, 0.03), 0.06, 0.055)


# -- preacher bench, ab bench ---------------------------------------------------------------------------------
def preacher(s, seat_z=0.50, pad_top=0.93, y=-0.20, tilt=48, width=0.62):
    a = np.radians(tilt)
    top = vec(0, y, pad_top)
    d = vec(0, -np.cos(a), -np.sin(a))
    s.pad_between(top, top + d * 0.36, width, 0.07, face=(0, -np.sin(a), np.cos(a)))
    s.pad_between((0, 0.28, seat_z), (0, -0.06, seat_z), 0.34, 0.07)
    s.beam((0, 0.10, 0.05), (0, 0.10, seat_z - 0.08), 0.07, 0.07, up=(0, 1, 0))
    m = top + d * 0.18 + vec(0, 0.10, -0.10)
    s.beam((0, m[1], 0.05), m, 0.07, 0.07, up=(0, 1, 0))
    s.beam((0, -0.66, 0.045), (0, 0.42, 0.045), 0.08, 0.08)
    for yy in (-0.66, 0.42):
        s.beam((-0.28, yy, 0.035), (0.28, yy, 0.035), 0.08, 0.06)
    return top, d


def preacher_pose(s, t, top, d, x=0.16, one=False, axis=(1, 0, 0), deg=(20, 122), grip="bar"):
    h = vec(0, 0.13, 0.50 + SEAT)
    elbow = vec(x + 0.03, 0, 0) + top + d * 0.22 + vec(0, -0.04, 0.052)
    base = np.degrees(np.arctan2(-d[1], -d[2]))
    a = np.radians(L(base + 2, 142, t))
    f = vec(0, -np.sin(a), -np.cos(a))
    at = elbow + f * FOREARM
    at[0] = x
    hd = Hand(at, vec(*axis), pole=vec(0.05, -0.9, -1), grip=grip, reach=24)
    rest = Hand(top + d * 0.10 + vec(-0.10, 0, 0.02), f=vec(0.8, -0.5, -0.2), n=vec(0, -0.3, -1), pole=vec(-1, 0, -0.4), grip="relaxed")
    s.person(Pose(hips=h, pitch=17, flex=14, head=22, left=hd, right=rest if one else None, left_foot=feet(0.25, -0.22, 16, pole=(0.4, -1, 0.5))), s.main, s.also)
    return at, f


@scene("EZ-Bar Preacher Curl", "biceps", "forearms", az=58, el=14, cover=1)
def _(s, t):
    top, d = preacher(s)
    at, f = preacher_pose(s, t, top, d)
    s.ezbar((0, at[1], at[2]), up=np.cross(X, f), kgs=(10,))


@scene("Dumbbell Preacher Curl", "biceps", "forearms", az=58, el=14, cover=1)
def _(s, t):
    top, d = preacher(s)
    at, f = preacher_pose(s, t, top, d, x=0.10, one=True, grip="thick")
    s.dumbbell(at, (1, 0, 0), 1.0)


def decline_bench(s, foot=(0, -0.62, 0.86), head=(0, 0.62, 0.36), w=0.30, bend=None):
    f, hd = vec(foot), vec(head)
    s.pad_between(f, hd, w, 0.07)
    s.beam((0, f[1], 0.04), (0, f[1], f[2] - 0.08), 0.07, 0.07, up=(0, 1, 0))
    s.beam((0, hd[1] - 0.12, 0.04), (0, hd[1] - 0.12, hd[2] - 0.04), 0.07, 0.07, up=(0, 1, 0))
    s.beam((0, f[1] - 0.05, 0.045), (0, hd[1], 0.045), 0.08, 0.08)
    for y in (f[1] - 0.05, hd[1]):
        s.beam((-0.30, y, 0.035), (0.30, y, 0.035), 0.08, 0.06)


def leg_rollers(s, y, zs, x=0.30, post=None):
    for i, (yy, z) in enumerate(zs):
        for sg in (-1, 1):
            s.roller((sg * 0.05, yy, z), (sg * x, yy, z), 0.055)
    a, b = zs[0], zs[-1]
    s.beam((0, a[0], a[1]), (0, b[0], b[1]), 0.05, 0.05, "frame2")


def decline_pose(t, lift, **kw):
    """Lying head-down on decline_bench, knees over the top rollers; lift = degrees the trunk rises."""
    d = norm(vec(0, 1.24, -0.50))
    h = vec(0, -0.42, 0.779) + vec(0, 0.37, 0.93) * BACK
    base = lean(h, h + d)
    return h, base, d


@scene("Decline Sit-up", "abs", "obliques", az=70, el=12, cover=0)
def _(s, t):
    h, base, d = decline_pose(t, 0)
    p = base + 78 * t
    s.person(Pose(hips=h, pitch=p, flex=30 * t, head=p + 40 * t + 6, left=Hand(tp(h, p + 22 * t, 0.10, 0.13, 0.40), f=vec(-0.8, 0.2, 0.6), n=-fw(p + 22 * t), pole=vec(0.5, -0.2, -1), grip="relaxed"),
                  left_foot=Foot(vec(0.13, -0.93, 0.52), vec(0, -1, -0.1), vec(0, 0.1, 1), vec(0, -0.5, 1))), s.main, s.also)
    decline_bench(s)
    leg_rollers(s, 0, [(-0.68, 0.80), (-0.86, 0.62)])


@scene("Decline Crunch", "abs", "", az=70, el=12, cover=1)
def _(s, t):
    h, base, d = decline_pose(t, 0)
    p = base + 6 * t
    q = base + 48 * t
    s.person(behind_head(Pose(hips=h, pitch=p, flex=62 * t, head=q + 22 * t + 4,
                              left_foot=Foot(vec(0.13, -0.93, 0.52), vec(0, -1, -0.1), vec(0, 0.1, 1), vec(0, -0.5, 1)))), s.main, s.also)
    decline_bench(s)
    leg_rollers(s, 0, [(-0.68, 0.80), (-0.86, 0.62)])


@scene("Lying Leg Raise", "abs", "quads", az=70, el=12, cover=1)
def _(s, t):
    z = 0.45
    h = vec(0, -0.02, z + BACK)
    a = np.radians(L(4, 84, t))
    ank = h + vec(0.06, -np.cos(a) * 0.905, np.sin(a) * 0.905)
    s.person(Pose(hips=h, pitch=-90 + 0 * t, head=-88, left=Hand(vec(0.13, 0.60, z - 0.04), vec(0, -1, 0), f=vec(-0.4, 0, -1), pole=vec(0.8, 0.2, 1), grip="thick"),
                  left_foot=Foot(ank, vec(0, -np.cos(a) * 0.5 - np.sin(a) * 0.9, np.sin(a) * 0.5 + np.cos(a) * 0.9), vec(0, np.cos(a), -np.sin(a)), vec(0, -np.sin(a), np.cos(a)))), s.main, s.also)
    flat_bench(s, -0.30, 0.86, z)


# -- bench press stations --------------------------------------------------------------------------------------
def uprights(s, y, z, x=0.56, base=(None, None), lean_=0.0):
    y0, y1 = base[0] if base[0] is not None else y - 0.35, base[1] if base[1] is not None else y + 0.28
    for sg in (-1, 1):
        s.beam((sg * x, y + lean_, 0.03), (sg * x, y, z + 0.13), 0.075, 0.075, up=(0, 1, 0))
        s.beam((sg * x, y0, 0.035), (sg * x, y1, 0.035), 0.075, 0.07)
        for zz in (z - 0.055, z - 0.26):
            s.box((sg * x, y - 0.075, zz), (0.08, 0.10, 0.03), "frame2")
            s.box((sg * x, y - 0.118, zz + 0.035), (0.08, 0.018, 0.07), "frame2")
    s.beam((-x, y1 - 0.06, 0.12), (x, y1 - 0.06, 0.12), 0.07, 0.07)


@scene("Barbell Bench Press", "chest", "triceps shoulders", az=48, el=18)
def _(s, t):
    c = L((0, 0.13, 0.735), (0, 0.21, 1.155), t)
    s.person(Pose(**lying(s), left=Hand(c + vec(0.38, 0, 0), vec(-1, 0, 0), pole=vec(1, -0.75, -0.9))), s.main, s.also)
    s.barbell(c, kgs=(20, 10))
    flat_bench(s, -0.42, 0.74, w=0.30)
    uprights(s, 0.52, 1.02)


@scene("Close-Grip Bench Press", "triceps", "chest", az=48, el=18)
def _(s, t):
    c = L((0, 0.08, 0.74), (0, 0.20, 1.17), t)
    s.person(Pose(**lying(s), left=Hand(c + vec(0.17, 0, 0), vec(-1, 0, 0), pole=vec(0.5, -1, -0.6))), s.main, s.also)
    s.barbell(c, kgs=(20,))
    flat_bench(s, -0.42, 0.74, w=0.30)
    uprights(s, 0.52, 1.02)


@scene("Incline Barbell Bench Press", "chest", "shoulders triceps", az=48, el=14)
def _(s, t):
    h, p = incline_pose(-0.08, 36)
    lo = tp(h, p, 0, 0.165, 0.40)
    hi = h + 0.476 * up(p) + vec(0, 0.03, 0.615)
    c = L(lo, hi, t)
    s.person(Pose(hips=h, pitch=p, left=Hand(c + vec(0.37, 0, 0), vec(-1, 0, 0), pole=vec(1, -0.3, -1)), left_foot=feet(0.25, -0.62, 14, pole=(0.3, -1, 0.6))), s.main, s.also)
    s.barbell(c, kgs=(20,))
    incline_bench(s, -0.08, 36, w=0.30)
    uprights(s, 0.70, 1.30, base=(-0.2, 0.98))


@scene("Decline Barbell Bench Press", "chest", "triceps", az=52, el=16)
def _(s, t):
    foot, head = vec(0, -0.50, 0.72), vec(0, 0.72, 0.42)
    d = norm(head - foot)
    n = norm(vec(0, -d[2], d[1]))
    h = foot + d * 0.16 + n * BACK
    p = lean(h, h + d)
    lo = tp(h, p, 0, 0.17, 0.33)
    hi = h + 0.45 * up(p) + 0.61 * norm(vec(0, -0.12, 1))
    c = L(lo, hi, t)
    s.person(Pose(hips=h, pitch=p, head=p + 3, left=Hand(c + vec(0.37, 0, 0), vec(-1, 0, 0), pole=vec(1, -0.5, -0.8)),
                  left_foot=Foot(vec(0.13, -0.83, 0.43), vec(0, -1, -0.1), vec(0, 0.1, 1), vec(0, -0.5, 1))), s.main, s.also)
    s.barbell(c, kgs=(20,))
    decline_bench(s, foot, head)
    leg_rollers(s, 0, [(-0.58, 0.70), (-0.75, 0.52)])
    uprights(s, 0.56, 0.98)


# -- rack ---------------------------------------------------------------------------------------------------------
def on_back(h, p):
    return tp(h, p, 0, -0.095, 0.505)


@scene("Barbell Back Squat", "quads glutes", "hamstrings adductors", az=40, el=8, cover=1)
def _(s, t):
    h, p, ft = squat(t, (0, 0.24, 0.50), 34)
    c = on_back(h, p)
    s.person(Pose(hips=h, pitch=p, head=p * 0.4, left=Hand(c + vec(0.40, 0, 0), vec(-1, 0, 0), pole=vec(0.35, 0.8, -1)), left_foot=ft), s.main, s.also)
    s.barbell(c, kgs=(20, 10))
    power_rack(s, 0.44, 1.35, hooks=(0.44, 1.42))


@scene("Barbell Front Squat", "quads", "glutes core", az=40, el=8, cover=1)
def _(s, t):
    h, p, ft = squat(t, (0, 0.22, 0.48), 16)
    c = tp(h, p, 0, 0.105, 0.475)
    s.person(Pose(hips=h, pitch=p, head=0, left=Hand(c + vec(0.24, 0, 0.0), vec(-1, 0, 0), f=vec(0, 0.35, 1), pole=vec(0.35, -1, 0.05), grip="relaxed"), left_foot=ft), s.main, s.also)
    s.barbell(c, kgs=(20,))
    power_rack(s, 0.44, 1.35, hooks=(0.44, 1.42))


@scene("Barbell Overhead Press", "shoulders", "triceps", az=34, el=6)
def _(s, t):
    c = STAND + L((0, -0.155, 0.46), (0, -0.02, 1.07), t)
    s.person(Pose(hips=STAND, left=Hand(c + vec(0.27, 0, 0), vec(-1, 0, 0), pole=vec(0.5, -0.6, -1)), left_foot=feet(0.15)), s.main, s.also)
    s.barbell(c, kgs=(10,))


@scene("Barbell Split Squat", "quads glutes", "hamstrings", az=60, el=8, cover=1)
def _(s, t):
    h = L((0, 0.02, 0.93), (0, 0.06, 0.58), t)
    c = on_back(h, 6)
    s.person(Pose(hips=h, pitch=6, left=Hand(c + vec(0.38, 0, 0), vec(-1, 0, 0), pole=vec(0.35, 0.8, -1)),
                  left_foot=on_floor(0.10, -0.40, 0, 4), right_foot=Foot(vec(-0.10, 0.56, 0.19), vec(0, -1, -1.1), vec(0, -1, 1), vec(0, -1, -0.4), 45)), s.main, s.also)
    s.barbell(c, kgs=(10,))


# -- bodyweight ------------------------------------------------------------------------------------------------------
def pullup_frame(s, y=0.0, z=2.32, w=1.25, back=0.62):
    s.cyl((-w / 2, y, z), (w / 2, y, z), 0.016, "steel")
    for sg in (-1, 1):
        s.tube([(sg * w / 2, y, z), (sg * (w / 2 + 0.0), back, z)], 0.024, "frame")
        s.beam((sg * w / 2, back, 0.0), (sg * w / 2, back, z + 0.03), 0.07, 0.07, up=(0, 1, 0))
        s.beam((sg * w / 2, back - 0.62, 0.035), (sg * w / 2, back + 0.45, 0.035), 0.07, 0.07)
        s.beam((sg * w / 2, back - 0.40, 0.05), (sg * w / 2, back, 0.55), 0.05, 0.05)
    s.beam((-w / 2, back, z), (w / 2, back, z), 0.07, 0.07)
    s.beam((-w / 2, back, 0.2), (w / 2, back, 0.2), 0.07, 0.07)


def hang(t, x, z=2.32, top=0.62, bottom=1.07, y=0.05):
    """Hips of a pull-up: bottom = distance bar to hips at full hang, top at chin over the bar."""
    return vec(0, y + 0.03 * t, z - L(bottom, top, t))


def tucked(h, bend=70):
    return Foot(h + vec(0.09, 0.32, -0.62), vec(0, 0.35, -1), vec(0, -1, -0.35), vec(0.05, -1, 0))


@scene("Pull-up", "lats upper_back", "biceps", az=150, el=2, cover=1, lens=60)
def _(s, t):
    h = hang(t, 0.4)
    p = L(2, -10, t)
    s.person(Pose(hips=h, pitch=p, head=-8, left=Hand(vec(0.42, 0, 2.32), vec(-1, 0, 0), pole=vec(0.7, 0.2, -1)), left_foot=tucked(h)), s.main, s.also)
    pullup_frame(s, back=-0.62)


@scene("Chin-up", "lats biceps", "upper_back", az=40, el=2, cover=1, lens=60)
def _(s, t):
    h = hang(t, 0.2)
    p = L(2, -10, t)
    s.person(Pose(hips=h, pitch=p, head=-8, left=Hand(vec(0.20, 0, 2.32), vec(1, 0, 0), pole=vec(0.35, -0.7, -1)), left_foot=tucked(h)), s.main, s.also)
    pullup_frame(s)


@scene("Hanging Knee Raise", "abs", "forearms", az=52, el=2, cover=1, lens=60)
def _(s, t):
    h = hang(0, 0.2) + vec(0, -0.04 * t, 0.02 * t)
    ft = Foot(h + L((0.09, 0.05, -0.90), (0.09, -0.42, -0.34), t), vec(0, -1, L(-0.8, -0.3, t)), vec(0, L(-0.8, -0.3, t), 1), vec(0, -1, L(0.2, 0.9, t)))
    s.person(Pose(hips=h, pitch=-12 * t, flex=26 * t, left=Hand(vec(0.27, 0, 2.32), vec(-1, 0, 0), pole=vec(0.7, 0.2, -1)), left_foot=ft), s.main, s.also)
    pullup_frame(s)


def dip_bars(s, z=1.22, x=0.28, y0=-0.30, y1=0.34, tower=True, height=1.55):
    for sg in (-1, 1):
        s.tube([(sg * x, y0, z), (sg * x, y1 + 0.02, z), (sg * x, y1 + 0.02, z - 0.02)], 0.018, "frame2")
        s.grip((sg * x, y0, z), (sg * x, y0 + 0.17, z), 0.021)
        s.beam((sg * x, y1, 0.0), (sg * x, y1, z + (0.02 if not tower else height - z)), 0.07, 0.07, up=(0, 1, 0))
        s.beam((sg * (x + 0.10), y0 - 0.12, 0.035), (sg * (x + 0.10), y1 + 0.34, 0.035), 0.07, 0.07)
        s.beam((sg * x, y1, 0.10), (sg * (x + 0.10), y1, 0.035), 0.07, 0.06)
        s.beam((sg * x, y1 - 0.02, z - 0.34), (sg * x, y0 + 0.24, z - 0.02), 0.045, 0.045)
    s.beam((-x - 0.10, y1 + 0.30, 0.035), (x + 0.10, y1 + 0.30, 0.035), 0.07, 0.07)
    s.beam((-x, y1, 0.45), (x, y1, 0.45), 0.07, 0.07)


@scene("Parallel Bar Dip", "triceps chest", "shoulders", az=48, el=5)
def _(s, t):
    h = L((0, 0.02, 1.02), (0, -0.04, 1.30), t)
    p = L(24, 6, t)
    s.person(Pose(hips=h, pitch=p, left=Hand(vec(0.28, -0.21, 1.22), vec(0, -1, 0), pole=vec(0.35, 1, 0.2), f=vec(0, -0.15, -1)), left_foot=tucked(h)), s.main, s.also)
    dip_bars(s)


def captain(s, t, z=1.20, y1=0.26):
    h = vec(0, y1 - 0.075 - BACK, z - 0.265)
    ft = Foot(h + L((0.08, -0.06, -0.905), (0.08, -0.88, 0.10), t), vec(0, L(-1, -0.4, t), L(-0.6, 1, t)), vec(0, L(-0.6, 1, t), L(1, 0.4, t)), vec(0, L(-1, -0.2, t), L(0.05, 1, t)))
    s.person(Pose(hips=h, pitch=-1, flex=10 * t, left=Hand(vec(0.30, h[1] - 0.29, z + 0.10), vec(0, -0.15, 1), pole=vec(0.35, 1, -0.6)), left_foot=ft), s.main, s.also)
    s.pad((0, y1 - 0.035, z + 0.12), (0.34, 0.68, 0.07), rot(X, 90))
    for sg in (-1, 1):
        s.pad((sg * 0.30, y1 - 0.24, z - 0.045), (0.115, 0.36, 0.06))
        s.tube([(sg * 0.30, y1 + 0.02, z - 0.09), (sg * 0.30, y1 - 0.46, z - 0.09), (sg * 0.30, y1 - 0.46, z + 0.17)], 0.018, "frame2", fillet=0.06)
        s.grip((sg * 0.30, y1 - 0.46, z + 0.02), (sg * 0.30, y1 - 0.46, z + 0.17), 0.021)
        s.beam((sg * 0.30, y1 + 0.05, 0.0), (sg * 0.30, y1 + 0.05, z + 0.42), 0.07, 0.07, up=(0, 1, 0))
        s.beam((sg * 0.38, y1 - 0.55, 0.035), (sg * 0.38, y1 + 0.42, 0.035), 0.07, 0.07)
        s.beam((sg * 0.30, y1 + 0.05, 0.08), (sg * 0.38, y1 + 0.05, 0.04), 0.07, 0.06)
    s.beam((-0.30, y1 + 0.05, z + 0.38), (0.30, y1 + 0.05, z + 0.38), 0.07, 0.07)
    s.beam((-0.30, y1 + 0.05, 0.42), (0.30, y1 + 0.05, 0.42), 0.07, 0.07)
    s.beam((-0.38, y1 + 0.38, 0.035), (0.38, y1 + 0.38, 0.035), 0.07, 0.07)


@scene("Captain Chair Leg Raise", "abs", "quads", az=52, el=6, cover=1)
def _(s, t):
    captain(s, t)


@scene("cover:power_tower", "abs", "lats", az=42, el=4, lens=60)
def _(s, t):
    captain(s, 1.0)
    for sg in (-1, 1):
        s.beam((sg * 0.30, 0.31, 1.5), (sg * 0.30, 0.31, 2.28), 0.07, 0.07, up=(0, 1, 0))
        s.tube([(sg * 0.30, 0.31, 2.26), (sg * 0.30, -0.12, 2.26)], 0.02, "frame2")
        s.tube([(sg * 0.30, -0.12, 2.26), (sg * 0.62, -0.12, 2.24)], 0.016, "steel")
        s.grip((sg * 0.42, -0.12, 2.256), (sg * 0.60, -0.12, 2.242), 0.019)
    s.cyl((-0.30, -0.12, 2.26), (0.30, -0.12, 2.26), 0.016, "steel")
    s.beam((-0.30, 0.31, 2.24), (0.30, 0.31, 2.24), 0.07, 0.07)


def mat(s, y0=-0.95, y1=0.95, w=0.68):
    s.box((0, (y0 + y1) / 2, 0.006), (w, y1 - y0, 0.012), "blue", bevel=0.005)


def plank_line(ankle, sh_z, length=0.988 + 0.476):
    """Hips and pitch of a straight body from the ankles to the shoulders."""
    a = vec(ankle)
    dz = sh_z - a[2]
    dy = np.sqrt(max(length ** 2 - dz ** 2, 0.01))
    d = norm(vec(0, -dy, dz))
    return a + d * 0.915, lean((0, 0, 0), d), d


@scene("Push-up", "chest", "triceps shoulders", az=46, el=12, cover=1)
def _(s, t):
    z = L(0.56, 0.215, t)
    h, p, d = plank_line((0, 0.86, 0.135), z)
    s.person(Pose(hips=h, pitch=p, head=p - 14, left=Hand(vec(0.29, -0.50, 0.012), f=vec(0, -1, 0), n=vec(0, 0, -1), pole=vec(0.7, 1, 0.3), grip="flat"),
                  left_foot=Foot(vec(0.09, 0.86, 0.135), vec(0, -0.55, -1), vec(0, -1, 0.55), vec(0, 0, -1), 50)), s.main, s.also)
    mat(s, -0.80, 1.02)


@scene("Plank", "core", "shoulders", az=48, el=12)
def _(s, t):
    h, p, d = plank_line((0, 0.86, 0.135), 0.345 + 0.0 * t)
    s.person(Pose(hips=h + vec(0, 0, 0.02), pitch=p, head=p - 8, left=Hand(vec(0.17, -0.90, 0.045), f=vec(-0.25, -1, 0), n=vec(-1, 0, 0), pole=vec(0.1, 0.2, -1), grip="fist"),
                  left_foot=Foot(vec(0.09, 0.86, 0.135), vec(0, -0.55, -1), vec(0, -1, 0.55), vec(0, 0, -1), 50)), s.main, s.also)
    mat(s, -1.05, 1.02)


@scene("Bodyweight Walking Lunge", "quads glutes", "hamstrings", az=60, el=8, cover=1)
def _(s, t):
    h = L((0, 0.0, 0.98), (0, 0.04, 0.56), t)
    l0, r0 = walk(0)
    lf = on_floor(0.10, L(-0.12, -0.42, t), 0, 4)
    rf = Foot(L((-0.10, 0.20, 0.13), (-0.10, 0.56, 0.20), t), vec(0, -1, L(-0.4, -1.2, t)), vec(0, L(-0.4, -1.2, t), 1), vec(0, -1, L(0, -0.5, t)), L(20, 45, t))
    s.person(Pose(hips=h, pitch=5, left=Hand(h + vec(0.24, -0.02, 0.0), f=vec(0, -0.7, 0.2), n=vec(-1, 0, 0), pole=vec(1, 0.7, 0.1), grip="fist"), left_foot=lf, right_foot=rf), s.main, s.also)


@scene("Glute Bridge", "glutes", "hamstrings", az=64, el=12, cover=1)
def _(s, t):
    sh = vec(0, 0.42, BACK + 0.012)
    h = L((0, -0.05, BACK + 0.012), (0, -0.015, 0.31), t)
    p = lean(h, sh)
    s.person(Pose(hips=h, pitch=p, flex=10 * t, head=-86, left=Hand(vec(0.30, 0.02, 0.03), f=vec(0.1, -1, 0), n=vec(0, 0, -1), pole=vec(1, 0.2, 0.3), grip="flat"),
                  left_foot=feet(0.15, -0.45, 6, 0.012, pole=(0.05, -0.3, 1))), s.main, s.also)
    mat(s, -0.75, 0.90)


@scene("Crunch", "abs", "", az=64, el=12, cover=1)
def _(s, t):
    h = vec(0, -0.05, BACK + 0.012)
    s.person(behind_head(Pose(hips=h, pitch=-90 + 4 * t, flex=54 * t, head=-86 + 62 * t,
                              left_foot=feet(0.13, -0.50, 6, 0.012, pole=(0.05, -0.3, 1)))), s.main, s.also)
    mat(s, -0.80, 0.90)
