"""Poses the mannequin (art/body.npz) with simple inverse kinematics. Pure numpy/scipy, no Blender.

World: metres, Z up. At yaw 0 the person faces -Y and their left side is +X.
"""
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
from scipy import sparse

_d = np.load(Path(__file__).with_name("body.npz"))
VERTS = _d["verts"].astype(float)
QUADS = _d["quads"]
WEIGHTS = _d["weights"].astype(float)
BONES = [str(b) for b in _d["bones"]]
IS_EYE = _d["is_eye"]
JOINT = {str(n): p.astype(float) for n, p in zip(_d["joint_names"], _d["joints"])}

X, Y, Z = np.eye(3)
SOLE = 0.022  # shoe sole thickness
ANKLE = JOINT["ankle.L"][2] + SOLE  # ankle height above the floor when standing in shoes


def vec(*a):
    return np.array(a[0] if len(a) == 1 else a, float)


def norm(v):
    v = np.asarray(v, float)
    return v / max(np.linalg.norm(v), 1e-9)


def perp(v, axis):
    return v - axis * np.dot(v, axis)


def rot(axis, deg):
    a = norm(axis)
    t = np.radians(deg)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K


def frame(a, b):
    """Rotation matrix whose columns are a, b (made perpendicular to a) and a x b."""
    a = norm(a)
    b = norm(perp(np.asarray(b, float), a))
    return np.stack([a, b, np.cross(a, b)], axis=1)


def mirror(v):
    return None if v is None else np.array([-v[0], v[1], v[2]], float)


def twist_angle(R, axis):
    """Angle (deg) of rotation R about axis (swing-twist decomposition)."""
    q = np.array([1 + np.trace(R), R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]])
    if q[0] < 1e-6:
        return 0.0
    return np.degrees(2 * np.arctan2(np.dot(q[1:], norm(axis)), q[0]))


@dataclass
class Hand:
    """Where a hand goes. Either a grip on a bar at `at` with `axis` pointing from the little finger to
    the thumb, or a flat/fist hand with the palm centre at `at`, fingers along `f`, palm facing `n`."""

    at: np.ndarray
    axis: np.ndarray | None = None
    f: np.ndarray | None = None
    n: np.ndarray | None = None
    pole: np.ndarray = field(default_factory=lambda: vec(0.3, 0.6, -0.8))
    grip: str = "bar"
    shrug: float = 0.0
    reach: float | None = None

    def mirrored(self):
        return Hand(mirror(self.at), mirror(self.axis), mirror(self.f), mirror(self.n), mirror(self.pole), self.grip, self.shrug, self.reach)


@dataclass
class Foot:
    ankle: np.ndarray
    toe: np.ndarray = field(default_factory=lambda: vec(0, -1, 0))
    up: np.ndarray = field(default_factory=lambda: vec(0, 0, 1))
    pole: np.ndarray = field(default_factory=lambda: vec(0.12, -1, 0.1))
    toes: float = 0.0

    def mirrored(self):
        return Foot(mirror(self.ankle), mirror(self.toe), mirror(self.up), mirror(self.pole), self.toes)


def on_floor(x, y, z=0.0, yaw=8.0, pole=None):
    """Foot flat on a horizontal surface at height z, ankle over (x, y), toes turned out by yaw."""
    t = rot(Z, yaw) @ vec(0, -1, 0)
    return Foot(vec(x, y, z + ANKLE), t, vec(0, 0, 1), vec(pole) if pole is not None else t + vec(0, 0, 0.1))


def on_plate(x, y, z, n, up, yaw=0.0, pole=None):
    """Foot flat on a tilted plate: sole point (x, y, z), plate normal n (towards the body), toes along up."""
    n = norm(n)
    toe = rot(n, yaw) @ norm(perp(vec(up), n))
    return Foot(vec(x, y, z) + n * ANKLE, toe, n, vec(pole) if pole is not None else toe)


CURL = {
    "bar": [(66, 74, 38), (68, 78, 40), (70, 80, 42), (72, 82, 44)],
    "thick": [(48, 58, 34), (50, 60, 36), (52, 62, 38), (54, 64, 40)],
    "fist": [(72, 88, 50)] * 4,
    "relaxed": [(16, 24, 14), (20, 28, 16), (24, 30, 18), (28, 32, 20)],
    "flat": [(-4, 4, 2)] * 4,
}
THUMB = {"bar": (34, 22, 26), "thick": (24, 18, 20), "fist": (36, 30, 34), "relaxed": (8, 8, 8), "flat": (-4, 0, 0)}


@dataclass
class Pose:
    hips: np.ndarray  # midpoint between the hip joints
    pitch: float = 0.0  # pelvis lean, + forwards, -90 lying on the back
    yaw: float = 0.0
    roll: float = 0.0
    flex: float = 0.0  # extra bend of the spine, + crunching forwards, spread over three joints
    side: float = 0.0
    twist: float = 0.0
    head: float | None = None  # world pitch of the head; None follows the chest gently
    head_yaw: float = 0.0
    left: Hand | None = None
    right: Hand | None = None  # None mirrors the left
    left_foot: Foot | None = None
    right_foot: Foot | None = None


def _two_bone(S, T, l1, l2, pole):
    d = T - S
    L = np.linalg.norm(d)
    L2 = min(max(L, abs(l1 - l2) + 0.02), (l1 + l2) * 0.999)
    u = d / max(L, 1e-9)
    x = (l1 * l1 - l2 * l2 + L2 * L2) / (2 * L2)
    h = np.sqrt(max(l1 * l1 - x * x, 0.0))
    p = perp(norm(pole), u)
    if np.linalg.norm(p) < 1e-3:
        p = perp(vec(0.1, -0.2, 1), u)
    return S + u * x + norm(p) * h, S + u * L2


def solve(pose: Pose):
    """Returns {bone: (R, rest_origin, posed_origin)} and the posed joints."""
    R, O, P = {}, {}, {}
    J = JOINT
    hip_mid = (J["hip.L"] + J["hip.R"]) / 2
    Rp = rot(Z, pose.yaw) @ rot(Y, pose.roll) @ rot(X, pose.pitch)
    R["pelvis"], O["pelvis"], P["pelvis"] = Rp, hip_mid, vec(pose.hips)

    def child(name, parent, extra, origin=None):
        o = J[origin or name]
        R[name] = R[parent] @ extra
        O[name] = o
        P[name] = R[parent] @ (o - O[parent]) + P[parent]

    seg = rot(Z, pose.twist / 3) @ rot(Y, pose.side / 3) @ rot(X, pose.flex / 3)
    child("spine1", "pelvis", seg)
    child("spine2", "spine1", seg)
    child("chest", "spine2", seg)
    chest_pitch = np.degrees(np.arctan2(-(R["chest"] @ Z)[1] if abs(pose.yaw) < 1 else np.linalg.norm(perp(R["chest"] @ Z, Z)), (R["chest"] @ Z)[2]))
    if pose.head is None:
        local = float(np.clip(-0.35 * chest_pitch, -28, 25)) if abs(chest_pitch) < 75 else 0.0
    else:
        local = float(np.clip(pose.head - chest_pitch, -60, 60))
    child("neck", "chest", rot(Z, pose.head_yaw * 0.4) @ rot(X, local * 0.5))
    child("head", "neck", rot(Z, pose.head_yaw * 0.6) @ rot(X, local * 0.5))

    hands = {"L": pose.left, "R": pose.right if pose.right is not None else (pose.left.mirrored() if pose.left else None)}
    feet = {"L": pose.left_foot, "R": pose.right_foot if pose.right_foot is not None else (pose.left_foot.mirrored() if pose.left_foot else None)}

    for s, sg in (("L", 1.0), ("R", -1.0)):
        hand = hands[s]
        if hand is None:  # hang naturally
            sh = R["chest"] @ (J[f"shoulder.{s}"] - O["chest"]) + P["chest"]
            hand = Hand(sh + vec(sg * 0.09, -0.06, -0.60), f=vec(0, -0.12, -1), n=vec(-sg, 0, 0), pole=vec(sg * 0.35, 1, 0), grip="relaxed")
        # shoulder girdle follows the arm
        S0 = R["chest"] @ (J[f"shoulder.{s}"] - O["chest"]) + P["chest"]
        dl = R["chest"].T @ norm(hand.at - S0)
        elev = np.degrees(np.arccos(np.clip(-dl[2], -1, 1)))
        far = np.clip(np.linalg.norm(hand.at - S0) / 0.62, 0, 1)
        up = np.clip((elev - 50) / 120, 0, 1) * 30 * (0.4 + 0.6 * far) + hand.shrug
        fwd = np.clip(-dl[1], -1, 1) * (14 if hand.reach is None else hand.reach) * far if hand.reach is None else hand.reach
        child(f"clav.{s}", "chest", rot(Y, -sg * up) @ rot(Z, -sg * fwd))
        S = R[f"clav.{s}"] @ (J[f"shoulder.{s}"] - O[f"clav.{s}"]) + P[f"clav.{s}"]

        ue, we = J[f"elbow.{s}"] - J[f"shoulder.{s}"], J[f"wrist.{s}"] - J[f"elbow.{s}"]
        l1, l2 = np.linalg.norm(ue), np.linalg.norm(we)
        f0 = norm(J[f"f31.{s}"] - J[f"wrist.{s}"])
        a0 = norm(perp(J[f"f21.{s}"] - J[f"f51.{s}"], f0))
        n0 = np.cross(f0, a0) * sg
        gripping = hand.axis is not None
        reach_f, reach_n = (0.088, 0.030) if gripping else (0.075, 0.018)

        def orient(E, W):
            if gripping:
                a = norm(hand.axis)
                f = norm(perp(W - E, a)) if hand.f is None else norm(perp(hand.f, a))
                return f, a, np.cross(f, a) * sg
            f = norm(hand.f if hand.f is not None else W - E)
            n = norm(perp(hand.n if hand.n is not None else vec(-sg, 0, 0), f))
            return f, np.cross(n, f) * sg, n

        W = np.array(hand.at, float)
        E = S + (W - S) / 2
        for _ in range(14):
            E, _w = _two_bone(S, W, l1, l2, hand.pole)
            f, a, n = orient(E, W)
            W = 0.5 * W + 0.5 * (hand.at - f * reach_f - n * reach_n)
        E, W = _two_bone(S, W, l1, l2, hand.pole)
        f, a, n = orient(E, W)

        u0, b0 = norm(ue), norm(perp(we, norm(ue)))
        u = norm(E - S)
        b = perp(W - E, u)
        b = norm(b) if np.linalg.norm(b) > 0.02 else norm(-perp(norm(hand.pole), u))
        Ru = frame(u, b) @ frame(u0, b0).T
        h0, h = np.cross(u0, b0), np.cross(u, b)
        w0, w = norm(we), norm(W - E)
        Rf = frame(w, h) @ frame(w0, h0).T
        Rh = np.stack([f, a, n], 1) @ np.stack([f0, a0, n0], 1).T
        rel = R[f"clav.{s}"].T @ Ru
        tw = twist_angle(rel, u0)
        R[f"uarm1.{s}"] = Ru @ rot(u0, -0.55 * tw)
        R[f"uarm2.{s}"] = Ru
        ft = twist_angle(Rf.T @ Rh, w0)
        R[f"farm1.{s}"] = Rf @ rot(w0, 0.18 * ft)
        R[f"farm2.{s}"] = Rf @ rot(w0, 0.68 * ft)
        for b_ in ("uarm1", "uarm2"):
            O[f"{b_}.{s}"], P[f"{b_}.{s}"] = J[f"shoulder.{s}"], S
        for b_ in ("farm1", "farm2"):
            O[f"{b_}.{s}"], P[f"{b_}.{s}"] = J[f"elbow.{s}"], E
        R[f"hand.{s}"], O[f"hand.{s}"], P[f"hand.{s}"] = Rh, J[f"wrist.{s}"], W
        curl_axis = np.cross(f0, n0)
        for i in range(2, 6):
            par = f"hand.{s}"
            for k in range(1, 4):
                child(f"f{i}{k}.{s}", par, rot(curl_axis, CURL[hand.grip][i - 2][k - 1]))
                par = f"f{i}{k}.{s}"
        t0 = norm(J[f"f13.{s}"] - J[f"f11.{s}"])
        t_axis = norm(np.cross(t0, n0 * 0.75 + f0 * 0.15 - a0 * 0.35))
        par = f"hand.{s}"
        for k in range(1, 4):
            child(f"f1{k}.{s}", par, rot(t_axis, THUMB[hand.grip][k - 1]))
            par = f"f1{k}.{s}"

        foot = feet[s]
        H = R["pelvis"] @ (J[f"hip.{s}"] - O["pelvis"]) + P["pelvis"]
        if foot is None:
            foot = on_floor(sg * 0.13, 0.0, 0.0, 8)
            if s == "R":
                foot = on_floor(0.13, 0.0).mirrored()
        te, se = J[f"knee.{s}"] - J[f"hip.{s}"], J[f"ankle.{s}"] - J[f"knee.{s}"]
        K, A = _two_bone(H, vec(foot.ankle), np.linalg.norm(te), np.linalg.norm(se), foot.pole)
        t0, kb0 = norm(te), norm(perp(Y, norm(te)))
        t = norm(K - H)
        kb = perp(A - K, t)
        kb = norm(kb) if np.linalg.norm(kb) > 0.02 else norm(-perp(norm(foot.pole), t))
        Rt = frame(t, kb) @ frame(t0, kb0).T
        kh0, kh = np.cross(t0, kb0), np.cross(t, kb)
        Rs = frame(norm(A - K), kh) @ frame(norm(se), kh0).T
        tw = twist_angle(R["pelvis"].T @ Rt, t0)
        R[f"thigh1.{s}"], R[f"thigh2.{s}"], R[f"shin.{s}"] = Rt @ rot(t0, -0.5 * tw), Rt, Rs
        for b_ in ("thigh1", "thigh2"):
            O[f"{b_}.{s}"], P[f"{b_}.{s}"] = J[f"hip.{s}"], H
        O[f"shin.{s}"], P[f"shin.{s}"] = J[f"knee.{s}"], K
        toe0 = norm(perp(J[f"ball.{s}"] - J[f"ankle.{s}"], Z))
        R[f"foot.{s}"] = frame(foot.up, foot.toe) @ frame(Z, toe0).T
        O[f"foot.{s}"], P[f"foot.{s}"] = J[f"ankle.{s}"], A
        child(f"toes.{s}", f"foot.{s}", rot(np.cross(toe0, Z), foot.toes), origin=f"ball.{s}")
    return R, O, P


def _smoother():
    n = len(VERTS)
    e = np.concatenate([QUADS[:, [0, 1]], QUADS[:, [1, 2]], QUADS[:, [2, 3]], QUADS[:, [3, 0]]])
    e = e[e[:, 0] != e[:, 1]]
    A = sparse.coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr()
    A.data[:] = 1
    deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)
    L = sparse.diags(1 / deg) @ A
    lam = np.where(IS_EYE, 0.0, 0.7)
    return sparse.diags(1 - lam) + sparse.diags(lam) @ L


_S = _smoother()
_ITER = 14


def _smooth(P):
    for _ in range(_ITER):
        P = _S @ P
    return P


def normals(P):
    n = np.zeros_like(P)
    q = P[QUADS]
    fn = np.cross(q[:, 2] - q[:, 0], q[:, 3] - q[:, 1])
    for k in range(4):
        np.add.at(n, QUADS[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def _neighbour():
    nb = np.zeros(len(VERTS), int)
    for k in range(4):
        nb[QUADS[:, k]] = QUADS[:, (k + 1) % 4]
    return nb


_NB = _neighbour()


def _frames(P):
    n = normals(P)
    t = P[_NB] - P
    t -= n * (t * n).sum(1, keepdims=True)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-12)
    return np.stack([n, t, np.cross(n, t)], axis=2)


_REST_S = _smooth(VERTS)
_DELTA = np.einsum("nji,nj->ni", _frames(_REST_S), VERTS - _REST_S)


def skin(pose: Pose):
    """Posed vertices (delta mush over linear blend skinning) and the posed joints."""
    R, O, P = solve(pose)
    out = np.zeros_like(VERTS)
    for i, b in enumerate(BONES):
        w = WEIGHTS[:, i : i + 1]
        if w.max() > 0:
            out += w * ((VERTS - O[b]) @ R[b].T + P[b])
    lbs = out.copy()
    sm = _smooth(lbs)
    out = sm + np.einsum("nij,nj->ni", _frames(sm), _DELTA)
    out[IS_EYE] = lbs[IS_EYE]
    return out, (R, O, P)
