"""Body figures for the muscle and workout cards: no machine, transparent background, one frame."""
from poses import *  # noqa: F401,F403

FULL, UPPER, MID, LOWER = (0.0, 1.86), (0.98, 1.86), (0.78, 1.66), (0.0, 1.06)


def figure(name, main, az, window, stance="open", also="", el=5, half=None):
    @scene(f"body:{name}", main, also, az=az, el=el, margin=1.02, figure=True)
    def _(s, t):
        lf = on_floor(0.15, 0.0, 0, 14)
        rf = None
        hips, pitch = vec(0, 0, 1.0), 0
        right = None
        if stance == "open":
            left = Hand(vec(0.36, -0.04, 0.90), vec(-0.35, -1, 0), pole=vec(0.6, 1, 0.2), grip="fist")
        elif stance == "flex":
            left = Hand(vec(0.47, -0.10, 1.74), f=vec(-0.75, -0.05, 0.65), n=vec(-0.6, 0.1, -0.7), pole=vec(1, 0.0, -0.25), grip="fist")
        elif stance == "curl":
            left = Hand(vec(0.27, -0.34, 1.33), f=vec(-0.05, -0.35, 1), n=vec(0, 1, 0.3), pole=vec(0.3, 0.6, -1), grip="fist")
        else:  # running
            hips, pitch = vec(0, 0, 0.98), 10
            left = Hand(vec(0.24, 0.20, 1.10), f=vec(-0.1, -0.6, -0.5), n=vec(-1, 0, 0), pole=vec(0.3, 1, 0.3), grip="fist")
            right = Hand(vec(-0.20, -0.34, 1.34), f=vec(0.15, -0.6, 0.8), n=vec(1, 0, 0), pole=vec(-0.3, 0.6, -1), grip="fist")
            lf = Foot(vec(0.10, -0.30, 0.36), vec(0, -1, 0.15), vec(0, 0.15, 1), vec(0, -1, 0.5))
            rf = Foot(vec(-0.10, 0.42, 0.22), vec(0, -0.6, -0.9), vec(0, -0.9, 0.6), vec(0, -1, 0), 30)
        s.person(Pose(hips=hips, pitch=pitch, head=0, left=left, right=right, left_foot=lf, right_foot=rf), s.main, s.also)
        lo, hi = window
        w = half or (0.44 if stance in ("open", "curl", "run") else 0.56)
        s.points = [np.array([[x, y, z] for x in (-w, w) for y in (-0.12, 0.12) for z in (lo, hi)])]


figure("chest", "chest", 26, UPPER)
figure("back", "lats upper_back traps lower_back", 158, UPPER)
figure("shoulders", "shoulders", 28, UPPER)
figure("biceps", "biceps", 24, UPPER, "flex")
figure("triceps", "triceps", 142, UPPER)
figure("forearms", "forearms", 24, UPPER, "curl")
figure("quads", "quads", 24, LOWER)
figure("hamstrings", "hamstrings", 154, LOWER)
figure("glutes", "glutes", 148, LOWER)
figure("calves", "calves", 150, LOWER)
figure("abs", "abs obliques", 18, MID)
figure("full-body", "chest shoulders quads abs biceps", 26, FULL, also="forearms calves triceps adductors", half=0.5)
figure("cardio", "quads calves", 58, FULL, "run", also="glutes hamstrings", half=0.5)
figure("other", "", 26, FULL, half=0.5)
figure("push", "chest shoulders triceps", 40, UPPER)
figure("pull", "lats upper_back traps biceps forearms", 162, UPPER, "flex")
figure("legs", "quads hamstrings calves glutes adductors", 62, LOWER)
figure("arms", "biceps triceps forearms", 20, UPPER, "flex")
figure("upper", "chest shoulders biceps triceps lats", 22, UPPER, "flex", also="abs")
figure("lower", "quads calves adductors", 22, LOWER, also="abs")
