"""hedgehogs.py — sculpts Chouriço and Casteiro in Blender.

  blender -b --factory-startup -P tools/hedgehogs.py -- OUT [who=01] [shots=stand,happy,sad,face] [scale=1] [samples=96] [bin=1] [turn=RADIANS]

Writes OUT/hedgehog-<i>.bin (light model for the 3D games, read by assets/js/hedgehog3d.js) and
OUT/<i>-<pose>.webp (pictures with real strand fur for the other pages).
Everything is computed in the games' space: x right, y up, z to the front; Blender gets (x, -z, y).
"""
import bpy, sys, json, math, os
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
from mathutils import Matrix, Vector
import openvdb as vdb

argv = sys.argv[sys.argv.index("--") + 1:]; OUT = argv[0]; os.makedirs(OUT, exist_ok=True)
opt = dict(a.split("=", 1) for a in argv[1:])
A = lambda *v: np.array(v, float)
lin = lambda h: np.array([((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 255 / 12.92 for c in ((h >> 16) & 255, (h >> 8) & 255, h & 255)])
sm = lambda a, b, v: (lambda k: k * k * (3 - 2 * k))(np.clip((v - a) / (b - a), 0, 1))
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
mix = lambda a, b, t: a + (b - a) * np.asarray(t)[..., None]

# ------------------------------------------------------------------ sculpting with distance fields
def ell(p, c, r):
    q = p - A(*c); r = A(*r); k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def cap(p, a, b, ra, rb):
    a, b = A(*a), A(*b); h = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); return np.linalg.norm(p - a - h[..., None] * (b - a), axis=-1) - (ra + (rb - ra) * h)
def join(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def cut(a, b, k): return -join(-a, b, k)
def grad(f, p, e=2e-3): return unit(np.stack([f(p + A(*d) * e) - f(p - A(*d) * e) for d in np.eye(3)], -1))
def snap(f, p, n=4):
    for _ in range(n): p = p - f(p)[:, None] * grad(f, p) * .9
    return p
def mesh_of(f, lo, hi, vox):
    lo, hi = A(*lo), A(*hi); n = np.ceil((hi - lo) / vox).astype(int) + 1; g = np.stack(np.meshgrid(*[np.arange(k) for k in n], indexing="ij"), -1) * vox + lo
    d = np.concatenate([f(s.reshape(-1, 3)).reshape(s.shape[:-1]) for s in g]).reshape(n); grid = vdb.FloatGrid(1.0); grid.copyFromArray(d.astype(np.float32)); v, q = grid.convertToQuads(0.0)
    v = snap(f, v * vox + lo); q = q.astype(int); fn = np.cross(v[q[:, 1]] - v[q[:, 0]], v[q[:, 2]] - v[q[:, 0]])
    if (np.einsum("ij,ij->i", fn, grad(f, v[q].mean(1)))).sum() < 0: q = q[:, ::-1]
    return v, np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])

# Cartoon proportions: a big head on a small pear body, standing up; big close eyes, a short snout, stubby arms and round feet.
EX, EY, NY = .152, .790, .715                                         # eyes and nose
MW = .070                                                             # half the smile
def smile_y(x): u = np.abs(x) / MW; return .618 + .030 * u ** 1.8
def skin(p):
    m = p.copy(); m[..., 0] = np.abs(m[..., 0])                      # both sides at once
    d = ell(p, (0, .335, -.03), (.315, .325, .285)); d = join(d, ell(p, (0, .770, -.02), (.385, .320, .320)), .10)
    d = join(d, ell(m, (.180, .665, .160), (.170, .135, .150)), .07); d = join(d, ell(p, (0, .690, .265), (.120, .085, .125)), .07); d = join(d, ell(p, (0, .625, .225), (.085, .055, .080)), .05)
    d = join(d, ell(m, (.135, .070, .0), (.120, .085, .150)), .06)
    return cut(d, ell(m, (EX, EY, .345), (.070, .082, .060)), .03)
def front(f, x, y, z0=.7):                                            # where a line from the front meets the shape
    p = np.stack([np.broadcast_to(x, np.shape(y)).astype(float), np.asarray(y, float), np.full(np.shape(y), z0)], -1).reshape(-1, 3)
    for _ in range(80): p[:, 2] -= f(p) * .6
    return p
def ear(p):                                                           # its own space: cup opening to +z
    return cut(ell(p, (0, .075, 0), (.098, .100, .046)), ell(p, (0, .080, .052), (.068, .070, .050)), .02)
def paw(p, foot):
    if foot:
        d = ell(p, (0, -.004, .045), (.088, .056, .125))
        for k in (-1, 0, 1): d = join(d, ell(p, (k * .048, -.010, .140 - abs(k) * .014), (.031, .034, .034)), .012)
        return np.maximum(d, -.048 - p[..., 1])
    d = join(cap(p, (0, .0, -.02), (-.055, -.125, .090), .072, .056), ell(p, (-.066, -.150, .112), (.062, .056, .056)), .03)
    for k in (-1, 0, 1): d = join(d, ell(p, (-.070 + k * .033, -.190 + abs(k) * .008, .128), (.021, .027, .024)), .010)
    return d
def nose(p): return join(ell(p, (0, .006, 0), (.060, .040, .040)), ell(p, (0, -.016, 0), (.036, .030, .032)), .03)

# ------------------------------------------------------------------ bones, shared with hedgehog3d.js
BONES = [("root", -1, (0, 0, 0)), ("body", 0, (0, 0, 0)), ("head", 1, (0, .52, 0)), ("arm0", 1, (-.250, .465, .130)), ("arm1", 1, (.250, .465, .130)), ("eye0", 2, (-EX, EY, .28)), ("eye1", 2, (EX, EY, .28)), ("foot0", 0, (-.150, .048, .085)), ("foot1", 0, (.150, .048, .085))]
PIV = [A(*b[2]) for b in BONES]
def rot(x, y, z):
    cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
    return np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
def pose_mats(p):
    bob = tilt = hx = hz = 0.; az = .0; ey = 1.
    if p == "happy": bob, az, ey, hz = .06, 2.2, 1.05, .07
    if p == "sad": tilt, hx, hz, az, ey = .02, .05, .1, .0, .74
    L = [(np.eye(3), A(0, 0, 0))] * 9; L[1] = (rot(tilt, 0, 0), A(0, bob, 0)); L[2] = (rot(hx, 0, hz), PIV[2])
    for k in (0, 1): s = 1 if k else -1; L[3 + k] = (rot(0, 0, s * az), PIV[3 + k]); L[5 + k] = (np.diag([1, ey, 1.]), PIV[5 + k] - PIV[2]); L[7 + k] = (np.eye(3), PIV[7 + k] + A(0, bob, 0))
    M = []
    for (R, t), b in zip(L, BONES):
        if b[1] >= 0: PR, Pt = M[b[1]]; R, t = PR @ R, PR @ t + Pt
        M.append((R, t))
    return [(R, t - R @ piv) for (R, t), piv in zip(M, PIV)]
def posed(M, v, J, W, vec=False):
    o = np.zeros_like(v)
    for k in range(2):
        for b in np.unique(J[:, k]): s = J[:, k] == b; R, t = M[b]; o[s] += (v[s] @ R.T + (0 if vec else t)) * W[s, k][:, None]
    return o
def head_w(p): n = len(p); w = sm(.44, .60, p[:, 1]); return np.tile([1, 2], (n, 1)), np.stack([1 - w, w], 1)
def one(b): return lambda p: (np.tile([b, b], (len(p), 1)), np.tile([1., 0.], (len(p), 1)))

# ------------------------------------------------------------------ colours
CREAM, PALE, PEACH, BLUSH, UNDER, LINE = lin(0xffdcae), lin(0xfff1d9), lin(0xf2b184), lin(0xff8f86), lin(0x5b3420), lin(0x5a2e20)
def hairline(p):                                                      # > 0: quills. A hood with a soft peak over the forehead
    x, y, z = p[:, 0], p[:, 1], p[:, 2]; back = .015 - .07 * sm(.50, .30, y) - .10 * sm(.22, .06, y)
    return back + .40 * sm(.885, 1.02, y + .30 * x ** 2 + .055 * np.exp(-(x / .085) ** 2)) - z
def coat(p, dark=True):
    ax = np.abs(p[:, 0]); y, z = p[:, 1], p[:, 2]; c = np.tile(CREAM, (len(p), 1)); f = (z > 0) * 1.
    c = mix(c, PALE, f * sm(.21, .12, np.hypot(ax, (y - .34) * .80)))                                   # tummy
    c = mix(c, PALE, f * sm(.17, .09, np.hypot(ax, (y - .655) * 1.25)))                                 # muzzle
    c = mix(c, PALE, f * .8 * sm(.135, .095, np.hypot(ax - EX, (y - EY) * .85)))
    c = mix(c, BLUSH, f * .62 * sm(.085, .025, np.hypot(ax - .262, (y - .672) * 1.25)))
    c = mix(c, PEACH, .7 * sm(.12, .03, y))
    return mix(c, UNDER, sm(-.025, .025, hairline(p))) if dark else c
# ------------------------------------------------------------------ parts
rng = np.random.default_rng(7)
class Part:
    def __init__(s, mat, v, f, c, bones, n=None):
        s.mat, s.v, s.f = mat, np.asarray(v, float), np.asarray(f, int); s.c = np.tile(c, (len(s.v), 1)) if np.ndim(c) == 1 else c; s.J, s.W = bones(s.v)
        if n is None:
            n = np.zeros_like(s.v); fn = np.cross(s.v[s.f[:, 1]] - s.v[s.f[:, 0]], s.v[s.f[:, 2]] - s.v[s.f[:, 0]])
            for k in range(3): np.add.at(n, s.f[:, k], fn)
        s.n = unit(n)
def sphere(c, r, nu=20, nv=14, R=None):
    a, b = np.meshgrid(np.linspace(0, 2 * np.pi, nu, endpoint=False), np.linspace(0, np.pi, nv)); v = np.stack([np.sin(b) * np.cos(a), np.cos(b), np.sin(b) * np.sin(a)], -1).reshape(-1, 3) * A(*r)
    i = np.arange(nu * (nv - 1)).reshape(nv - 1, nu); j = np.roll(i, -1, 1); return (v @ R.T if R is not None else v) + A(*c), np.concatenate([np.stack([i, j, i + nu], -1).reshape(-1, 3), np.stack([j, j + nu, i + nu], -1).reshape(-1, 3)])
def tube(path, r, sides=6):
    P = np.asarray(path, float); n = len(P); r = np.broadcast_to(r, n); t = unit(np.gradient(P, axis=0)); u = np.cross(t, A(.13, .2, 1)); u = unit(u); w = np.cross(t, u); a = np.arange(sides) / sides * 2 * np.pi
    v = (P[:, None] + r[:, None, None] * (np.cos(a)[None, :, None] * u[:, None] + np.sin(a)[None, :, None] * w[:, None])).reshape(-1, 3); i = np.arange((n - 1) * sides).reshape(n - 1, sides); j = np.roll(i, -1, 1)
    return v, np.concatenate([np.stack([i, j, i + sides], -1).reshape(-1, 3), np.stack([j, j + sides, i + sides], -1).reshape(-1, 3)])
def spline(pts, n):
    P = np.asarray(pts, float); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); o = []
    for t in np.linspace(0, len(P) - 3 - 1e-6, n): k = int(t); u = t - k; a, b, c, d = P[k:k + 4]; o.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return np.array(o)
def scatter(v, f, n, f_sdf):
    ar = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1); k = rng.choice(len(f), n, p=ar / ar.sum()); a, b = np.sqrt(rng.random(n)), rng.random(n)
    return snap(f_sdf, v[f[k, 0]] * (1 - a)[:, None] + v[f[k, 1]] * (a * (1 - b))[:, None] + v[f[k, 2]] * (a * b)[:, None], 2)
def thin(p, d):                                                       # keep points at least d apart
    seen, keep = {}, []
    for i, q in enumerate(p):
        c = tuple((q // d).astype(int)); ok = True
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    for j in seen.get((c[0] + dx, c[1] + dy, c[2] + dz), ()):
                        if ((p[j] - q) ** 2).sum() < d * d: ok = False; break
        if ok: seen.setdefault(c, []).append(i); keep.append(i)
    return p[keep]
def bow(w, h, col, dots, place, bones, n):
    P = []
    for s in (-1, 1):
        for face in (-1, 1):
            u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(-1, 1, n), indexing="ij"); H = h * (.26 + .74 * u ** .75) * (1 - .06 * np.sin(u * np.pi)); puff = (1 - np.abs(v) ** 3.5) * (.35 + .65 * np.sin(np.clip(u * 1.12, 0, 1) * np.pi * .94)) * .30 * w
            pleat = np.cos(v * np.pi * 2.6) * (1 - u) ** 1.6 * .055 * w + np.cos(v * np.pi * 1.1 + 1) * u * .03 * w
            p = np.stack([s * (w * (.06 + .94 * u) - .05 * w * v * v * u), v * H + .06 * h * u, face * puff + pleat], -1).reshape(-1, 3); c = np.tile(col, (len(p), 1)) * (1 - .35 * ((1 - u) ** 3).reshape(-1, 1))
            if dots:
                X, Y = (u * w / .040).ravel(), (v * H / .040).ravel(); r = np.floor(Y + .5); dx = (X + .5 * (r % 2)) % 1 - .5; c = mix(c, lin(0xfff6f0), 1 - sm(.24, .31, np.hypot(dx, Y - r)))
            i = np.arange(n * n).reshape(n, n); a, b, d, e = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel(); f = np.concatenate([np.stack([a, b, d], 1), np.stack([a, d, e], 1)]); P.append(Part("cloth", place(p), f if s * face > 0 else f[:, ::-1], c, bones))
    v, f = sphere((0, 0, 0), (1, 1, 1), 20, 14); v = np.sign(v) * np.abs(v) ** .7 * A(w * .17, h * .44, w * .22); P.append(Part("cloth", place(v), f, col * .92, bones)); return P

QT = np.array([0, .18, .42, .66, .86, 1.]); QR = np.array([.80, 1, .92, .70, .40, .07])
def quills(base, d, L, r, shade, sides, bones):
    n = len(base); d = unit(d); u = unit(np.cross(d, A(.3, .2, 1))); w = np.cross(d, u); a = np.arange(sides) / sides * 2 * np.pi; k = len(QT)
    ring = np.cos(a)[:, None, None] * u[None] + np.sin(a)[:, None, None] * w[None]                        # sides, n, 3
    v = base[:, None, None] + d[:, None, None] * (L[:, None] * QT)[:, :, None, None] + (r[:, None] * QR)[:, :, None, None] * ring.transpose(1, 0, 2)[:, None]
    nn = unit(.65 * np.broadcast_to(ring.transpose(1, 0, 2)[:, None], v.shape) + .5 * d[:, None, None]); band = np.array([0x3f2116, 0x5d3422, 0x7d4a2d, 0xad7143, 0xf3cf98, 0xfff0d0]); c = np.array([lin(x) for x in band])[None] * shade[:, None, None]
    i = np.arange((k - 1) * sides).reshape(k - 1, sides); j = np.roll(i, -1, 1); f = np.concatenate([np.stack([i, j, i + sides], -1).reshape(-1, 3), np.stack([j, j + sides, i + sides], -1).reshape(-1, 3)])
    P = Part("soft", v.reshape(-1, 3), (f[None] + (np.arange(n) * k * sides)[:, None, None]).reshape(-1, 3), np.repeat(c, sides, 1).reshape(-1, 3), bones, nn.reshape(-1, 3)); J, W = bones(base); P.J, P.W = np.repeat(J, k * sides, 0), np.repeat(W, k * sides, 0); return P

def fur_field(p, n):                                                  # a short plush coat
    down = np.tile(A(0, -1, .10), (len(p), 1)); down[:, 0] += p[:, 0] * 1.1; face = unit(p - A(0, NY, .40)); fl = mix(down, face, sm(.52, .62, p[:, 1])); fl -= n * np.einsum("ij,ij->i", fl, n)[:, None]
    eye = np.hypot(np.abs(p[:, 0]) - EX, p[:, 1] - EY); near = np.hypot(p[:, 0], p[:, 1] - .68)
    return unit(unit(fl) * .8 + n * .7 + rng.normal(0, .16, p.shape)), (.010 + .020 * sm(.08, .26, near)) * (.4 + .6 * sm(.08, .14, eye)) * rng.uniform(.6, 1.2, len(p))
def fur_ok(p, i=0):
    eye = np.hypot(np.abs(p[:, 0]) - EX, (p[:, 1] - EY) * .88); ns = np.hypot(p[:, 0], p[:, 1] - NY); f = p[:, 2] > .15
    return (hairline(p) < .02) & ~(f & (eye < .076)) & ~(f & (ns < .050)) & ~(f & (np.abs(p[:, 0]) < MW + .01) & (np.abs(p[:, 1] - smile_y(p[:, 0])) < .006))
def clump(pts, L, amount):                                            # tips lean together, so the coat falls in locks
    m = len(pts); g = np.flatnonzero(rng.random(m) < 1 / 26); kd = KDTree(len(g))
    for a, b in enumerate(g): kd.insert(pts[b, 0], a)
    kd.balance(); near = g[[kd.find(q)[1] for q in pts[:, 0]]]; t = np.linspace(0, 1, pts.shape[1])[None, :, None] ** 1.4
    tip = pts[near, 0][:, None] + (pts[near] - pts[near, 0][:, None]) * np.clip(L / np.maximum(L[near], 1e-4), 0, 1.3)[:, None, None]; return pts + (tip - pts) * t * (amount * rng.uniform(.3, 1, m))[:, None, None]

def build(i, fine):
    """list of parts + list of strand sets (points n×k×3, colours, bones, radius)"""
    P, H = [], []; vox = .011 if fine else .0165
    v, f = mesh_of(skin, (-.52, -.06, -.50), (.52, 1.16, .52), vox); S = Part("soft", v, f, coat(v), head_w, grad(skin, v)); P.append(S)
    # quills: few, fat and soft, in rows that lean back
    EARS = lambda p: np.linalg.norm((np.abs(p) * A(1, 1, 0) + p * A(0, 0, 1) - A(.285, 1.03, .06)) * A(1, .9, .9), axis=1) > .105
    BOW = lambda p: (i == 1) | (np.linalg.norm((p - A(.205, 1.05, .17)) * A(.75, 1, 1), axis=1) > .105)
    q = thin((lambda p: p[(hairline(p) > .0) & (p[:, 1] > .11) & (grad(skin, p)[:, 1] > -.70) & EARS(p) & BOW(p)])(scatter(v, f, 40000, skin)), .052 if fine else .056); n = grad(skin, q); e = hairline(q); up = sm(.80, 1.05, q[:, 1])
    d = n + A(0, .10, -.18) + A(0, .22, -.16) * up[:, None] + A(0, -.22, 0) * sm(.55, .2, q[:, 1])[:, None] + rng.normal(0, .07, q.shape)
    P.append(quills(q - n * .02, d, (.125 + .055 * sm(0, .16, e)) * (1 - .25 * sm(.35, .12, q[:, 1])) * rng.uniform(.9, 1.1, len(q)), np.full(len(q), .0335) * rng.uniform(.92, 1.08, len(q)), rng.uniform(.88, 1.10, len(q)), 14 if fine else 7, head_w))
    def strands(p, n, d, L, c, bones, r, k=4):
        t = np.linspace(0, 1, k)[None, :, None]; pts = p[:, None] - n[:, None] * .003 + d[:, None] * L[:, None, None] * t; J, W = bones(p); H.append((clump(pts, L, .35), c, J, W, r, n, L))
    if fine: p = scatter(v, f, 230000, skin); p = p[fur_ok(p)]; n = grad(skin, p); d, L = fur_field(p, n); strands(p, n, d, L, coat(p, False) * rng.uniform(.90, 1.08, (len(p), 1)), head_w, .0010)
    # ears
    for s in (-1, 1):
        R = rot(-.05, s * .30, -s * .42); o = A(s * .262, .985, .055); ev, ef = mesh_of(ear, (-.13, -.05, -.08), (.13, .20, .08), .006 if fine else .011); n = grad(ear, ev); inner = sm(.080, .062, np.hypot(ev[:, 0], ev[:, 1] - .080)) * (ev[:, 2] > .0)
        P.append(Part("soft", ev @ R.T + o, ef, mix(np.tile(lin(0xc98a5e), (len(ev), 1)), lin(0xff9f94), inner), one(2), n @ R.T))
        if fine: p = scatter(ev, ef, 9000, ear); n = grad(ear, p); inn = (np.hypot(p[:, 0], p[:, 1] - .08) < .072) & (p[:, 2] > 0); p, n = p[~inn], n[~inn]; strands(p @ R.T + o, n @ R.T, unit(n * .6 + A(0, .8, 0) + rng.normal(0, .2, p.shape)) @ R.T, rng.uniform(.008, .016, len(p)), np.tile(lin(0xd1925f), (len(p), 1)) * rng.uniform(.88, 1.12, (len(p), 1)), one(2), .0009)
    # arms and feet
    for s in (-1, 1):
        F = A(s, 1, 1); b = 4 if s > 0 else 3; fn = lambda p: paw(p, False); av, af = mesh_of(fn, (-.19, -.26, -.13), (.12, .12, .21), .0055 if fine else .0105); n = grad(fn, av); far = lambda q: sm(-.085, -.150, q[:, 1]); ac = lambda q: mix(np.tile(CREAM, (len(q), 1)), PEACH, far(q))
        P.append(Part("soft", av * F + PIV[b], af if s > 0 else af[:, ::-1], ac(av), one(b), n * F))
        if fine: p = scatter(av, af, 22000, fn); p = p[p[:, 1] > -.165]; n = grad(fn, p); dn = A(-.3, -1, .4); dn = dn - n * (n @ dn)[:, None]; strands(p * F + PIV[b], n * F, unit(unit(dn) + n * .6 + rng.normal(0, .14, p.shape)) * F, .020 * (1 - .6 * far(p)) * rng.uniform(.6, 1.2, len(p)), ac(p) * rng.uniform(.90, 1.08, (len(p), 1)), one(b), .0010)
        b = 8 if s > 0 else 7; fn2 = lambda p: paw(p, True); fv, ff = mesh_of(fn2, (-.13, -.08, -.12), (.13, .09, .21), .006 if fine else .0115); Y = rot(0, .26, 0); P.append(Part("soft", fv @ Y.T * F + PIV[b], ff if s > 0 else ff[:, ::-1], np.tile(PEACH, (len(fv), 1)), one(b), (grad(fn2, fv) @ Y.T) * F))
    # eyes: big, dark and wet, with a warm glow below and two lights
    r = .080
    for s in (-1, 1):
        b = 6 if s > 0 else 5; c = PIV[b] * A(1, 1, 0) + A(0, 0, front(skin, s * EX, EY)[0, 2] - .030); R = rot(-.02, s * .26, 0); sh = A(.90, 1.10, .62); ev, ef = sphere((0, 0, 0), (r, r, r), 44 if fine else 26, 30 if fine else 18, rot(math.pi / 2, 0, 0)); u = unit(ev)
        col = mix(np.tile(lin(0x0d0607), (len(ev), 1)), lin(0x7a3b1c), sm(-.18, -.72, u[:, 1]) * sm(.30, .62, u[:, 2]) * .9); P.append(Part("gloss", ev * sh @ R.T + c, ef, col, one(b)))
        for (dx, dy, z) in ((-.027, .034, .0245), (.022, -.022, .0115)): h = unit(A(dx, dy, .058)) * r * sh * 1.0; w, wf = sphere((0, 0, 0), (z, z * 1.15, z * .35), 16, 10); P.append(Part("light", (w + h) @ R.T + c, wf, A(1, 1, 1), one(b)))
        a = np.linspace(.25, np.pi - .25, 24); lid = np.stack([np.cos(a) * r * .97, np.sin(a) * r * 1.17, np.full(24, .012)], -1); P.append(Part("soft", *tube(lid @ R.T + c, .0085 * np.sin(np.linspace(.2, np.pi - .2, 24)) + .001, 7), LINE * .6, one(b)))
        if not i:
            for k in range(3): a = np.pi / 2 - s * (.62 + k * .33); o = A(math.cos(a) * r * .95, math.sin(a) * r * 1.13, .012); d = A(math.cos(a) * 1.0 + s * .25, math.sin(a) * .9 + .1, .15); t = np.linspace(0, 1, 9)[:, None]; P.append(Part("soft", *tube((o + d * .052 * t + A(0, .022, 0) * t * t) @ R.T + c, np.linspace(.0085, .0015, 9), 7), LINE * .5, one(b)))
        a = np.linspace(-.9, .9, 14); br = np.stack([s * EX * 1.02 + np.sin(a) * .042, .915 + np.cos(a) * .016 + (.0 if i else .006), 0 * a], -1); br[:, 2] = front(skin, br[:, 0], br[:, 1])[:, 2] + .012; P.append(Part("soft", *tube(br, (.0105 if i else .0065) * np.cos(a * 1.35) + .0015, 7), lin(0x7a4a2c), one(2)))
    nv, nf = mesh_of(nose, (-.09, -.07, -.06), (.09, .07, .06), .004 if fine else .0075); z = front(skin, 0., NY)[0, 2]; P.append(Part("nose", nv + A(0, NY, z + .006), nf, mix(np.tile(lin(0x3a1d1c), (len(nv), 1)), lin(0x6b3a36), sm(.012, .035, nv[:, 1]) * .5), one(2), grad(nose, nv)))
    x = np.linspace(-MW, MW, 31); m = front(skin, x, smile_y(x)); m[:, 2] += .006 if fine else .004; P.append(Part("soft", *tube(m, .0062 * (1 - np.abs(x / MW) ** 4 * .55), 8), LINE, head_w)); sad = np.stack([x, 1.262 - smile_y(x), 0 * x], -1); sad[:, 2] = front(skin, x, sad[:, 1])[:, 2] + .008; P[-1].mouth = tube(sad, .0062 * (1 - np.abs(x / MW) ** 4 * .55), 8)[0]
    phil = np.linspace(smile_y(0.), NY - .03, 8); m = front(skin, 0., phil); m[:, 2] += .004; P.append(Part("soft", *tube(m, .0045, 7), LINE, head_w))
    if fine:                                                          # an open, laughing mouth for the happy picture
        x, k = np.meshgrid(np.linspace(-1, 1, 33), np.linspace(0, 1, 15), indexing="ij"); y = smile_y(x * MW) - .062 * k * np.sqrt(np.maximum(0, 1 - x ** 2)); m = front(skin, (x * MW).ravel(), y.ravel()); m[:, 2] += .0065; g = np.arange(33 * 15).reshape(33, 15); a, b, c, e = g[:-1, :-1].ravel(), g[1:, :-1].ravel(), g[1:, 1:].ravel(), g[:-1, 1:].ravel()
        P.append(Part("soft", m, np.concatenate([np.stack([a, c, b], 1), np.stack([a, e, c], 1)]), mix(np.tile(lin(0x6b1420), (len(m), 1)), lin(0xff7f86), sm(.044, .034, np.hypot(m[:, 0], (m[:, 1] - .566) * 1.25))), head_w)); P[-1].laugh = 1
    # what they wear, laid on the neck
    a = np.linspace(-1.05, 1.05, 111 if fine else 61); y = .515 - (.085 if not i else .030) * np.exp(-(a / .55) ** 2); rad = np.full(len(a), .8); u = np.stack([np.sin(a), np.zeros(len(a)), np.cos(a)], -1); base = np.stack([0 * a, y, 0 * a], -1)
    for _ in range(80): rad -= skin(base + u * rad[:, None]) * .7
    neck = base + u * (rad + .022 - .05 * sm(.80, 1.05, np.abs(a)))[:, None]; mid = neck[len(a) // 2]
    if not i:
        gold = lin(0xf7bd3c); P.append(Part("gold", *tube(neck, .0070 + .0028 * np.abs(np.sin(np.arange(len(a)) * np.pi / 2 * (1 if fine else 1))), 8), gold, one(1))); P.append(Part("gold", *sphere(mid + A(0, -.050, .016), (.036, .036, .036), 28, 18), gold, one(1))); P.append(Part("gold", *sphere(mid + A(0, -.012, .010), (.011, .014, .011), 10, 8), gold, one(1)))
        R = rot(-.30, .20, -.36); o = A(.205, 1.085, .205); P += bow(.165, .098, lin(0xff6f98), True, lambda p: p @ R.T + o, one(2), 46 if fine else 26)
    else:
        red = lin(0xd3142f); tv, tf = tube(neck, .014, 8); P.append(Part("cloth", tv, tf, red * .8, one(1))); R = rot(-.10, 0, 0); P += bow(.155, .082, red, False, lambda p: p @ R.T + mid + A(0, -.012, .045), one(1), 40 if fine else 18)
    # hidden corners get darker
    allv = np.concatenate([q.v for q in P if len(q.v) > 300 and q.mat == "soft" and q is not P[1]]); off = 0; allf = []
    for q in P:
        if len(q.v) > 300 and q.mat == "soft" and q is not P[1]: allf.append(q.f + off); off += len(q.v)
    tree = BVHTree.FromPolygons([tuple(x) for x in allv], [tuple(map(int, x)) for x in np.concatenate(allf)]); g = (np.arange(18) + .5) / 18; D = np.stack([np.sqrt(1 - (1 - 2 * g) ** 2) * np.cos(np.arange(18) * 2.39996), 1 - 2 * g, np.sqrt(1 - (1 - 2 * g) ** 2) * np.sin(np.arange(18) * 2.39996)], -1)
    def ao(p, n): return np.array([1 - .8 * np.mean([0. if (dd := unit(D + b * 1.02))[k] is None else float(tree.ray_cast(Vector(a + b * .006), Vector(dd[k]), .28)[0] is not None) for k in range(18)]) for a, b in zip(p, n)])
    if not fine:
        for q in (S, *[q for q in P if q.mat == "soft" and q is not S and q is not P[1] and len(q.v) > 300]): q.c = q.c * mix(np.tile(A(1, .86, .78), (len(q.v), 1)), A(1, 1, 1), ao(q.v, q.n)) * ao(q.v, q.n)[:, None] ** .45
    return P, H, (ao if not fine else None)

# ------------------------------------------------------------------ light model for the games
def export(i):
    P, H, ao = build(i, False)
    for pts, c, J, W, r, n, L in H:                                    # each tuft: a thin blade lit like the skin under it
        m = len(pts); c = c * (ao(pts[:, 0], n)[:, None] ** .8); side = unit(np.cross(pts[:, 4] - pts[:, 0], n)) * (np.minimum(.0085, L * .16 + .002))[:, None]; v = np.stack([pts[:, 0] - side, pts[:, 0] + side, pts[:, 2] + side * .7, pts[:, 2] - side * .7, pts[:, 4]], 1); f = np.array([[0, 1, 2], [0, 2, 3], [3, 2, 4]]); q = Part("hair", v.reshape(-1, 3), (f[None] + np.arange(m)[:, None, None] * 5).reshape(-1, 3), (c[:, None] * A(.86, .86, 1, 1, 1.12)[None, :, None]).reshape(-1, 3), one(1), np.repeat(n, 5, 0)); q.J, q.W = np.repeat(J, 5, 0), np.repeat(W, 5, 0); P.append(q)
    pack(f"{OUT}/hedgehog-{i}.bin", [("", P)], BONES)

def pack(path, parts, bones=None, scale=1.6):
    """one file for a set of models: JSON header, then quantised arrays (read by Hedgehog3D.read)"""
    head, blob = {"scale": scale, "prims": []}, b""
    if bones: head["bones"] = bones
    for part, P in parts:
        for mat in ("soft", "hair", "cloth", "gloss", "nose", "gold", "light"):
            Q = [q for q in P if q.mat == mat]
            if not Q: continue
            off = np.cumsum([0] + [len(q.v) for q in Q]); cat = lambda k: np.concatenate([getattr(q, k) for q in Q]); idx = np.concatenate([q.f + o for q, o in zip(Q, off)]); nv = off[-1]
            srgb = np.clip(np.where(cat("c") <= .0031308, cat("c") * 12.92, 1.055 * np.maximum(cat("c"), 1e-9) ** (1 / 2.4) - .055), 0, 1)
            assert np.abs(cat("v")).max() < scale, (part, np.abs(cat("v")).max())
            fields = [("p", np.round(cat("v") / scale * 32767).astype("<i2")), ("n", np.round(cat("n") * 127).astype(np.int8)), ("c", np.round(srgb * 255).astype(np.uint8)), ("i", idx.astype("<u4"))]; e = {"mat": mat, "nv": int(nv), "ni": int(idx.size)}
            if part: e["part"] = part
            if bones: fields += [("j", cat("J").astype(np.uint8)), ("w", np.round(cat("W")[:, 1] * 255).astype(np.uint8))]
            for name, arr in fields: blob += b"\0" * (-len(blob) % 4); e[name] = len(blob); blob += arr.tobytes()
            head["prims"].append(e)
    j = json.dumps(head, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4); open(path, "wb").write(len(j).to_bytes(4, "little") + j + blob); print("BIN", os.path.basename(path), len(blob) // 1024, "KB", {(e.get("part", "") + ":" + e["mat"]): e["ni"] // 3 for e in head["prims"]})

# ------------------------------------------------------------------ pictures with real fur
def material(name, rough, metal=0., coat_=0., emit=0., sss=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, K = m.node_tree.nodes, m.node_tree.links; b = N["Principled BSDF"]; a = N.new("ShaderNodeAttribute"); a.attribute_name = "Col"; K.new(a.outputs["Color"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = rough; b.inputs["Specular IOR Level"].default_value = .5 if rough < .7 else .08; b.inputs["Metallic"].default_value = metal; b.inputs["Coat Weight"].default_value = coat_; b.inputs["Subsurface Weight"].default_value = sss; b.inputs["Subsurface Scale"].default_value = .02
    if emit: K.new(a.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = emit
    return m
def hair_material():
    m = bpy.data.materials.new("hair"); m.use_nodes = True; N, K = m.node_tree.nodes, m.node_tree.links; N.clear(); o = N.new("ShaderNodeOutputMaterial"); a = N.new("ShaderNodeAttribute"); a.attribute_name = "Col"; h = N.new("ShaderNodeBsdfHairPrincipled"); h.parametrization = "COLOR"; h.inputs["Roughness"].default_value = .42; h.inputs["Radial Roughness"].default_value = .5; K.new(a.outputs["Color"], h.inputs["Color"]); d = N.new("ShaderNodeBsdfDiffuse"); K.new(a.outputs["Color"], d.inputs["Color"]); x = N.new("ShaderNodeMixShader"); x.inputs[0].default_value = .45; K.new(h.outputs[0], x.inputs[1]); K.new(d.outputs[0], x.inputs[2]); K.new(x.outputs[0], o.inputs["Surface"]); return m
bl = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1).astype(np.float32)
def pictures(i, shots, made=None, span=None):                         # made = another model (parts, strands), framed `span` high (tools/pets.py)
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    P, H = made or build(i, True)[:2]; sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = int(opt.get("samples", 96)); sc.cycles.use_denoising = True; sc.render.film_transparent = True; sc.view_settings.view_transform = "Standard"; sc.view_settings.look = "None"; sc.view_settings.exposure = float(opt.get('exp', .48))
    try:
        pr = bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type = "METAL"; pr.get_devices()
        for dv in pr.devices: dv.use = dv.type == "METAL"
        sc.cycles.device = "GPU"
    except Exception as ex: print("cpu", ex)
    mats = {"soft": material("soft", .75, sss=.08), "cloth": material("cloth", .6), "gloss": material("gloss", .10), "nose": material("nose", .34), "gold": material("gold", .2, 1.), "light": material("light", .5, emit=1.6)}; hm = hair_material()
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, .90, .78, 1); w.node_tree.nodes["Background"].inputs[1].default_value = float(opt.get('amb', .34))
    def area(loc, size, power, col):
        l = bpy.data.lights.new("l", "AREA"); l.size, l.energy, l.color = size, power, col; o = bpy.data.objects.new("l", l); o.location = bl(A(*loc)).tolist(); o.rotation_euler = (Vector(bl(A(0, .6, 0)).tolist()) - o.location).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(o)
    area((-1.8, 2.6, 2.8), 1.6, 95, (1, .95, .88)); area((2.6, 1.4, 2.2), 2.4, 38, (1, .93, .86)); area((1.6, 2.4, -2.6), 1.4, 90, (.86, .93, 1)); area((-2.4, 1.6, -2.), 1.4, 50, (1, .9, .8))
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam; objs = []
    for shot in shots:
        for o in objs: bpy.data.objects.remove(o, do_unlink=True)
        objs = []; face = shot == "face"; ref = shot == "ref"; M = pose_mats("stand" if face or ref or made else shot); turn = float(opt.get("turn", 0 if ref else .12 if face else .22)); T = rot(0, turn, 0)
        for mat in mats:
            Q = [q for q in P if q.mat == mat and (shot == "happy" or not hasattr(q, "laugh"))]
            if not Q: continue
            face_v = lambda q: q.mouth if shot == "sad" and hasattr(q, "mouth") else q.v      # the smile upside down
            off = np.cumsum([0] + [len(q.v) for q in Q]); v = bl(np.concatenate([posed(M, face_v(q), q.J, q.W) for q in Q]) @ T.T); f = np.concatenate([q.f + o for q, o in zip(Q, off)]); me = bpy.data.meshes.new(mat); me.from_pydata(v.tolist(), [], f.tolist()); me.polygons.foreach_set("use_smooth", np.ones(len(f), bool)); at = me.attributes.new("Col", "FLOAT_COLOR", "POINT"); at.data.foreach_set("color", np.concatenate([np.concatenate([q.c for q in Q]), np.ones((len(v), 1))], 1).astype(np.float32).ravel()); me.materials.append(mats[mat]); o = bpy.data.objects.new(mat, me); sc.collection.objects.link(o); objs.append(o)
        for pts, c, J, W, r, n, L in H:
            m, k = pts.shape[:2]; v = bl(posed(M, pts.reshape(-1, 3), np.repeat(J, k, 0), np.repeat(W, k, 0)) @ T.T); cu = bpy.data.hair_curves.new("fur"); cu.add_curves([k] * m); cu.attributes["position"].data.foreach_set("vector", v.ravel()); ra = cu.attributes.get("radius") or cu.attributes.new("radius", "FLOAT", "POINT"); ra.data.foreach_set("value", np.tile(r * np.linspace(1, .12, k), m).astype(np.float32)); at = cu.attributes.new("Col", "FLOAT_COLOR", "POINT"); at.data.foreach_set("color", np.concatenate([np.clip(c[:, None] * mix(A(.80, .70, .66), A(1.10, 1.10, 1.10), np.linspace(0, 1, k) ** .8)[None], 0, .97), np.ones((m, k, 1))], 2).reshape(-1, 4).astype(np.float32).ravel()); cu.materials.append(hm); o = bpy.data.objects.new("fur", cu); sc.collection.objects.link(o); objs.append(o)
        z = float(opt.get("scale", 1)); W_, H_ = (256, 256) if face else (640, 640) if ref else (600, 660); sc.render.resolution_x, sc.render.resolution_y = int(W_ * z), int(H_ * z); cam.data.sensor_fit = "VERTICAL"; cam.data.angle = math.radians(12.5 if face else 18.5); at_, tg = (A(.0, .80, 4.8), A(0, .70, 0)) if face else (A(0, .80, 4.8), A(0, .605, 0))
        if span: sc.render.resolution_x = sc.render.resolution_y = int(480 * z); cam.data.angle = 2 * math.atan(span / 9.6); tg = A(0, span / 2 - .03, 0); at_ = tg + A(0, .35, 4.79)
        cam.location = bl(at_).tolist(); cam.rotation_euler = (Vector(bl(tg).tolist()) - cam.location).to_track_quat("-Z", "Y").to_euler()
        sc.render.image_settings.file_format = opt.get("fmt", "WEBP"); sc.render.image_settings.color_mode = "RGBA"; sc.render.image_settings.quality = 88; sc.render.filepath = f"{OUT}/{i}" if made else f"{OUT}/{i}-{shot}"; bpy.ops.render.render(write_still=True)

if __name__ == "__main__":
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    for i in map(int, opt.get("who", "01")):
        if opt.get("bin", "1") == "1": export(i)
        if opt.get("shots", "stand,happy,sad,face"): pictures(i, opt.get("shots", "stand,happy,sad,face").split(","))
