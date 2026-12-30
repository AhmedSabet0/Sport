"""Builds art/body.npz: the mannequin used in the machine renders.

Source: MakeHuman core assets (base mesh, targets, default rig and weights), released under CC0 1.0.
Usage: python build_body.py <path to makehuman/data>
Output units are metres, Z up, the body faces -Y, its left side is +X.
"""
import json
import sys
from pathlib import Path

import numpy as np

DATA = Path(sys.argv[1])
OUT = Path(__file__).with_name("body.npz")


def load_obj(path):
    verts, faces, groups, group = [], [], [], None
    for line in open(path):
        if line.startswith("v "):
            verts.append([float(x) for x in line.split()[1:4]])
        elif line.startswith("g "):
            group = line.split()[1]
        elif line.startswith("f "):
            idx = [int(p.split("/")[0]) - 1 for p in line.split()[1:]]
            faces.append(idx)
            groups.append(group)
    return np.array(verts), faces, np.array(groups)


def load_target(name):
    idx, off = [], []
    for line in open(DATA / "targets/macrodetails" / name):
        p = line.split()
        if len(p) == 4 and not line.startswith("#"):
            idx.append(int(p[0]))
            off.append([float(x) for x in p[1:]])
    return np.array(idx, int), np.array(off, float).reshape(-1, 3)


verts, faces, groups = load_obj(DATA / "3dobjs/base.obj")
TARGETS = [
    ("caucasian-male-young.target", 1.0),
    ("universal-male-young-maxmuscle-averageweight.target", 1.0),
    ("proportions/male-young-maxmuscle-averageweight-idealproportions.target", 0.7),
    ("height/male-young-averagemuscle-averageweight-maxheight.target", 0.10),
]
for name, weight in TARGETS:
    i, o = load_target(name)
    verts[i] += o * weight

rig = json.load(open(DATA / "rigs/default.mhskel"))
joint = lambda n: verts[rig["joints"][n]].mean(axis=0)  # noqa: E731
weights = json.load(open(DATA / "rigs/default_weights.mhw"))["weights"]

# Merge the 163 rig bones into the few the renders pose.
MERGE = {
    "pelvis": ["root", "pelvis.L", "pelvis.R", "spine05"],
    "spine1": ["spine04"],
    "spine2": ["spine03"],
    "chest": ["spine02", "spine01", "breast.L", "breast.R"],
    "neck": ["neck01", "neck02"],
    "head": ["neck03", "head"],
}
for s in "LR":
    MERGE[f"clav.{s}"] = [f"clavicle.{s}", f"shoulder01.{s}"]
    MERGE[f"uarm1.{s}"] = [f"upperarm01.{s}"]
    MERGE[f"uarm2.{s}"] = [f"upperarm02.{s}"]
    MERGE[f"farm1.{s}"] = [f"lowerarm01.{s}"]
    MERGE[f"farm2.{s}"] = [f"lowerarm02.{s}"]
    MERGE[f"hand.{s}"] = [f"wrist.{s}"] + [f"metacarpal{i}.{s}" for i in range(1, 5)]
    for f in range(1, 6):
        for k in range(1, 4):
            MERGE[f"f{f}{k}.{s}"] = [f"finger{f}-{k}.{s}"]
    MERGE[f"thigh1.{s}"] = [f"upperleg01.{s}"]
    MERGE[f"thigh2.{s}"] = [f"upperleg02.{s}"]
    MERGE[f"shin.{s}"] = [f"lowerleg01.{s}", f"lowerleg02.{s}"]
    MERGE[f"foot.{s}"] = [f"foot.{s}"]
    MERGE[f"toes.{s}"] = [f"toe{f}-{k}.{s}" for f in range(1, 6) for k in range(1, 4)]
bones = list(MERGE)
owner = {b: m for m, bs in MERGE.items() for b in bs}

W = np.zeros((len(verts), len(bones)))
for b, pairs in weights.items():
    target = owner.get(b, "head")  # face, jaw, tongue and eye bones all follow the head
    for vi, w in pairs:
        W[vi, bones.index(target)] += w

body_faces = [f for f, g in zip(faces, groups) if g == "body"]
eye_faces = [f for f, g in zip(faces, groups) if g in ("helper-l-eye", "helper-r-eye")]
used = np.unique(np.concatenate([np.array(f) for f in body_faces + eye_faces]))
remap = -np.ones(len(verts), int)
remap[used] = np.arange(len(used))
is_eye = np.zeros(len(verts), bool)
is_eye[np.unique(np.concatenate([np.array(f) for f in eye_faces]))] = True


def convert(p):
    p = np.asarray(p) * 0.1
    return np.stack([p[..., 0], -p[..., 2], p[..., 1]], axis=-1)


head_of = lambda b: joint(f"{b}____head")  # noqa: E731
tail_of = lambda b: joint(f"{b}____tail")  # noqa: E731
J = {
    "pelvis": head_of("root"),
    "spine1": head_of("spine04"),
    "spine2": head_of("spine03"),
    "chest": head_of("spine02"),
    "neck": head_of("neck01"),
    "head": head_of("neck03"),
    "head_top": tail_of("head"),
}
for s in "LR":
    J[f"clav.{s}"] = head_of(f"clavicle.{s}")
    J[f"shoulder.{s}"] = head_of(f"upperarm01.{s}")
    J[f"elbow.{s}"] = head_of(f"lowerarm01.{s}")
    J[f"wrist.{s}"] = head_of(f"wrist.{s}")
    for f in range(1, 6):
        for k in range(1, 4):
            J[f"f{f}{k}.{s}"] = head_of(f"finger{f}-{k}.{s}")
        J[f"f{f}4.{s}"] = tail_of(f"finger{f}-3.{s}")
    J[f"hip.{s}"] = head_of(f"upperleg01.{s}")
    J[f"knee.{s}"] = head_of(f"lowerleg01.{s}")
    J[f"ankle.{s}"] = head_of(f"foot.{s}")
    J[f"ball.{s}"] = np.mean([head_of(f"toe{f}-1.{s}") for f in range(1, 6)], axis=0)
    J[f"toe.{s}"] = tail_of(f"toe1-2.{s}")

V = convert(verts[used])
ground = V[:, 2].min()
V[:, 2] -= ground
names = list(J)
JP = np.array([convert(J[n]) for n in names])
JP[:, 2] -= ground
Wb = W[used]
Wb = Wb / np.maximum(Wb.sum(axis=1, keepdims=True), 1e-9)

all_faces = body_faces + eye_faces
quads = np.array([[remap[i] for i in (f if len(f) == 4 else f + [f[-1]])] for f in all_faces])
np.savez_compressed(
    OUT, verts=V.astype(np.float32), quads=quads.astype(np.int32), weights=Wb.astype(np.float32),
    bones=np.array(bones), joint_names=np.array(names), joints=JP.astype(np.float32), is_eye=is_eye[used],
)
print("verts", V.shape, "faces", quads.shape, "height", V[:, 2].max().round(3))
for n in ["pelvis", "chest", "neck", "shoulder.L", "elbow.L", "wrist.L", "f31.L", "hip.L", "knee.L", "ankle.L", "ball.L"]:
    print(n, JP[names.index(n)].round(3))
