"""Catmull-Clark subdivision of the mannequin as one sparse matrix, so rest and posed meshes match."""
import json
import os

import numpy as np
from scipy import sparse

import human as H


def _clark(faces, nv, keep_border=False):
    """faces: (n, 4) with triangles stored as [a, b, c, c]. Returns new quads and the vertex matrix."""
    F = np.asarray(faces)
    tri = F[:, 2] == F[:, 3]
    size = np.where(tri, 3, 4)
    nf = len(F)
    corners = [(i, F[:, i]) for i in range(4)]
    rows, cols, vals = [], [], []
    for i, c in corners:
        ok = ~(tri & (i == 3))
        rows.append(np.arange(nf)[ok]); cols.append(c[ok]); vals.append(1.0 / size[ok])
    face_pt = sparse.coo_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), (nf, nv)).tocsr()
    e_a, e_b, e_f, e_i = [], [], [], []
    for i in range(4):
        j = np.where(tri & (i == 2), 0, (i + 1) % 4)
        ok = ~(tri & (i == 3))
        e_a.append(F[ok, i]); e_b.append(F[np.arange(nf)[ok], j[ok]]); e_f.append(np.arange(nf)[ok]); e_i.append(np.full(ok.sum(), i))
    a, b, f, ci = map(np.concatenate, (e_a, e_b, e_f, e_i))
    lo, hi = np.minimum(a, b), np.maximum(a, b)
    key, inv, cnt = np.unique(lo.astype(np.int64) * nv + hi, return_inverse=True, return_counts=True)
    ne = len(key)
    lo_, hi_ = (key // nv).astype(int), (key % nv).astype(int)
    border = cnt == 1
    mid = sparse.coo_matrix((np.full(2 * ne, 0.5), (np.r_[np.arange(ne), np.arange(ne)], np.r_[lo_, hi_])), (ne, nv)).tocsr()
    ef = sparse.coo_matrix((1.0 / cnt[inv], (inv, f)), (ne, nf)).tocsr()
    inner = sparse.diags((~border).astype(float))
    edge_pt = sparse.diags(np.where(border, 1.0, 0.5)) @ mid + inner @ (0.5 * ef @ face_pt)
    val = np.bincount(np.r_[lo_, hi_], minlength=nv).astype(float)
    fcount = np.bincount(np.concatenate([c[~(tri & (i == 3))] for i, c in corners]), minlength=nv).astype(float)
    vf = sparse.coo_matrix((np.ones(sum((~(tri & (i == 3))).sum() for i in range(4))),
                            (np.concatenate([c[~(tri & (i == 3))] for i, c in corners]),
                             np.concatenate([np.arange(nf)[~(tri & (i == 3))] for i in range(4)]))), (nv, nf)).tocsr()
    ve = sparse.coo_matrix((np.ones(2 * ne), (np.r_[lo_, hi_], np.r_[np.arange(ne), np.arange(ne)])), (nv, ne)).tocsr()
    on_border = np.zeros(nv, bool)
    on_border[lo_[border]] = on_border[hi_[border]] = True
    n = np.maximum(val, 3)
    I = sparse.identity(nv, format="csr")
    smooth = sparse.diags(1 / n) @ (sparse.diags(1 / np.maximum(fcount, 1)) @ vf @ face_pt) + sparse.diags(2 / n) @ (sparse.diags(1 / np.maximum(val, 1)) @ ve @ mid) + sparse.diags((n - 3) / n) @ I
    vb = sparse.diags(border.astype(float))
    bsum = ve @ vb @ mid
    bcnt = np.maximum(np.asarray((ve @ vb).sum(1)).ravel(), 1)
    border_rule = 0.5 * I + 0.5 * sparse.diags(1 / bcnt) @ bsum
    if keep_border:  # stays on the straight edges of the coarser mesh next to it
        border_rule = I
    vert_pt = sparse.diags((~on_border).astype(float)) @ smooth + sparse.diags(on_border.astype(float)) @ border_rule
    M = sparse.vstack([vert_pt, edge_pt, face_pt]).tocsr()
    edge_of = np.full((nf, 4), -1)
    edge_of[f, ci] = inv
    out = []
    for i in range(4):
        ok = ~(tri & (i == 3))
        prev = np.where(tri & (i == 0), 2, (i - 1) % 4)
        r = np.arange(nf)[ok]
        out.append(np.stack([F[ok, i], nv + edge_of[r, i], nv + ne + r, nv + edge_of[r, prev[ok]]], 1))
    return np.concatenate(out), M


def build(levels=2, fine=None):
    """Subdivides everything `levels` times. `fine` = (|x| from, to, y from, to, z from, to) on the rest pose gets two levels more.
    A seventh value of 1 keeps that to the left side of the body."""
    q, nv = H.QUADS, len(H.VERTS)
    M = sparse.identity(nv, format="csr")
    for _ in range(levels):
        q, m = _clark(q, nv)
        M = (m @ M).tocsr()
        nv = M.shape[0]
    if fine is None:
        return q, M
    P = M @ H.VERTS
    if len(fine) < 7:
        P[:, 0] = np.abs(P[:, 0])
    lo, hi = np.array(fine[:6:2]), np.array(fine[1:6:2])
    inside = ((P > lo) & (P < hi)).all(1)[q].all(1)
    parts, mats, n = [], [], 0
    for keep, again in ((~inside, False), (inside, True)):
        used, inv = np.unique(q[keep], return_inverse=True)
        qq, MM = inv.reshape(-1, 4), M[used]
        for _ in range(2 * again):
            qq, m = _clark(qq, MM.shape[0], keep_border=True)
            MM = (m @ MM).tocsr()
        parts.append(qq + n)
        mats.append(MM)
        n += MM.shape[0]
    return np.concatenate(parts), sparse.vstack(mats).tocsr()


HI_QUADS, SUB = build(int(os.environ.get("SUBDIV", 2)), json.loads(os.environ["FINE"]) if "FINE" in os.environ else None)
HI_REST = SUB @ H.VERTS
HI_WEIGHTS = SUB @ H.WEIGHTS
HI_EYE = (SUB @ H.IS_EYE.astype(float)) > 0.5


def hi_normals(P):
    q = P[HI_QUADS]
    fn = np.cross(q[:, 2] - q[:, 0], q[:, 3] - q[:, 1])
    n = np.zeros_like(P)
    for k in range(3):
        n[:, k] = np.bincount(HI_QUADS.ravel(), weights=np.repeat(fn[:, k], 4), minlength=len(P))
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
