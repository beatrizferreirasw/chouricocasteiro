"""hedgehogs.py — sculpts Chouriço and Casteiro in Blender.

  blender -b --factory-startup -P tools/hedgehogs.py -- OUT [who=01] [shots=stand,happy,sad,face] [scale=1] [samples=96] [bin=1] [turn=RADIANS]

Writes OUT/hedgehog-<i>.bin (light model for the 3D games, read by assets/js/hedgehog3d.js) and
OUT/<i>-<pose>.webp (pictures with real strand fur for the other pages).
Everything is computed in the games' space: x right, y up, z to the front; Blender gets (x, -z, y).
"""
import bpy, sys, json, math, os
import numpy as np
from mathutils.bvhtree import BVHTree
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

def smile_y(x): u = np.abs(x) / .17; return .728 + .062 * u ** 2.1 + .008 * np.exp(-(u / .14) ** 2)
def skin(p):
    m = p.copy(); m[..., 0] = np.abs(m[..., 0])                      # both sides at once
    d = ell(p, (0, .44, -.03), (.40, .42, .36)); d = join(d, ell(p, (0, .31, .03), (.375, .29, .33)), .1); d = join(d, ell(p, (0, .72, -.09), (.365, .40, .31)), .12)
    d = join(d, ell(p, (0, .845, .06), (.335, .27, .275)), .08); d = join(d, ell(m, (.165, .765, .155), (.165, .135, .15)), .07)
    d = join(d, ell(p, (0, .80, .29), (.145, .105, .15)), .09); d = join(d, ell(p, (0, .812, .385), (.082, .066, .085)), .06); d = join(d, ell(p, (0, .725, .29), (.10, .045, .09)), .05)
    d = join(d, ell(m, (.135, .945, .255), (.09, .035, .05)), .05); d = join(d, ell(m, (.21, .17, .15), (.15, .15, .17)), .07)
    d = cut(d, ell(m, (.148, .885, .335), (.062, .062, .06)), .03)
    s = np.abs(p[..., 0]); groove = np.hypot(p[..., 1] - smile_y(p[..., 0]), np.maximum(0, s - .17)) - .003
    return np.where((p[..., 2] > .2) & (p[..., 1] > .6) & (p[..., 1] < .86), cut(d, np.maximum(groove, np.abs(d) - .012), .016), d)
def front(f, x, y, z0=.7):                                            # where a line from the front meets the shape
    p = np.stack([np.broadcast_to(x, np.shape(y)).astype(float), np.asarray(y, float), np.full(np.shape(y), z0)], -1).reshape(-1, 3)
    for _ in range(80): p[:, 2] -= f(p) * .6
    return p
def ear(p):                                                           # its own space: cup opening to +z
    return cut(ell(p, (0, .085, 0), (.105, .125, .045)), ell(p, (0, .09, .05), (.082, .10, .05)), .02)
def paw(p, foot):
    if foot:
        d = join(ell(p, (0, .0, .0), (.07, .05, .10)), ell(p, (0, -.018, .055), (.075, .035, .07)), .04)
        for k in range(5): x = (k - 2) * .033; d = join(d, cap(p, (x * .8, -.022, .09), (x * 1.25, -.034, .15 - abs(k - 2) * .013), .019, .0165), .012)
        return np.maximum(d, -.0585 - p[..., 1])
    d = join(cap(p, (0, .02, -.04), (.055, -.14, .055), .078, .056), cap(p, (.055, -.14, .055), (-.035, -.205, .155), .054, .036), .035)
    h = A(-.05, -.215, .175); d = join(d, ell(p, h, (.040, .036, .036)), .03)
    for k in range(4): a = (k - 1.5) * .42; b = h + A(-.036, -.030 + -.012 * abs(k - 1.5), .026) + A(math.sin(a) * .018, -math.sin(a) * .032, math.sin(a) * .018); d = join(d, cap(p, h + (b - h) * .4 + A(0, -math.sin(a) * .02, 0), b, .0145, .0105), .01)
    return d
def nose(p):
    m = p.copy(); m[..., 0] = np.abs(m[..., 0]); d = join(ell(p, (0, .006, 0), (.056, .036, .036)), ell(p, (0, -.018, .0), (.030, .026, .028)), .02)
    return cut(d, cap(m, (.024, -.008, .04), (.044, -.004, .022), .009, .006), .008)

# ------------------------------------------------------------------ bones, shared with hedgehog3d.js
BONES = [("root", -1, (0, 0, 0)), ("body", 0, (0, 0, 0)), ("head", 1, (0, .66, 0)), ("arm0", 1, (-.285, .575, .17)), ("arm1", 1, (.285, .575, .17)), ("eye0", 2, (-.148, .885, .27)), ("eye1", 2, (.148, .885, .27)), ("foot0", 0, (-.19, .06, .2)), ("foot1", 0, (.19, .06, .2))]
PIV = [A(*b[2]) for b in BONES]
def rot(x, y, z):
    cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
    return np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
def pose_mats(p):
    bob = tilt = hx = hz = 0.; az = .0; ey = 1.
    if p == "happy": bob, az, ey, hz = .06, 2.2, 1.05, .07
    if p == "sad": tilt, hx, hz, az, ey = .06, .16, .1, .0, .72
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
def head_w(p): n = len(p); w = sm(.58, .80, p[:, 1] + .12 * p[:, 2]); return np.tile([1, 2], (n, 1)), np.stack([1 - w, w], 1)
def one(b): return lambda p: (np.tile([b, b], (len(p), 1)), np.tile([1., 0.], (len(p), 1)))

# ------------------------------------------------------------------ colours
CREAM, PALE, MAUVE, BLUSH, UNDER, TAN = lin(0xf5d6a0), lin(0xffeccb), lin(0x7f5a4e), lin(0xe39a78), lin(0x3c261a), lin(0xbf906c)
def hairline(p): return -.015 + .33 * sm(.90, 1.13, p[:, 1]) - .10 * sm(.22, .05, p[:, 1]) + .02 * np.sin(p[:, 0] * 31 + p[:, 1] * 19) - p[:, 2]     # > 0: quills
EYE = lambda: A(.148, .885, .30)
def coat(p, dark=True):
    ax = np.abs(p[:, 0]); y, z = p[:, 1], p[:, 2]; c = np.tile(CREAM, (len(p), 1)); h = sm(.62, .72, y) * (z > 0)
    c = mix(c, PALE, sm(.80, 1.0, y) * h * .8); c = mix(c, PALE, sm(.12, .34, z) * (1 - h) * .45)
    c = mix(c, BLUSH, h * .55 * (1 - sm(.02, .10, np.hypot(ax - .215, (y - .785) * 1.1))))
    c = mix(c, TAN, h * .55 * (1 - sm(.06, .16, np.hypot(ax - .13, (y - .87) * .9))))
    c = mix(c, MAUVE, h * .97 * (1 - sm(.075, .185, np.hypot(ax * .95, (y - .815) * 1.25) + .10 * sm(.36, .24, z))))
    c = mix(c, MAUVE * .55, h * .9 * (1 - sm(.058, .108, np.hypot(ax - .148, y - .885))))
    c = mix(c, PALE, h * .35 * (1 - sm(.01, .05, np.abs(y - .70))) * (1 - sm(.05, .16, ax)))
    c = mix(c, TAN, .6 * sm(.12, .03, y))
    return mix(c, UNDER, sm(-.01, .05, hairline(p))) if dark else c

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
                X, Y = (u * w / .046).ravel(), (v * H / .046).ravel(); r = np.floor(Y + .5); dx = (X + .5 * (r % 2)) % 1 - .5; c = mix(c, lin(0xfff6f0), 1 - sm(.24, .31, np.hypot(dx, Y - r)))
            i = np.arange(n * n).reshape(n, n); a, b, d, e = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel(); f = np.concatenate([np.stack([a, b, d], 1), np.stack([a, d, e], 1)]); P.append(Part("cloth", place(p), f if s * face > 0 else f[:, ::-1], c, bones))
    v, f = sphere((0, 0, 0), (1, 1, 1), 20, 14); v = np.sign(v) * np.abs(v) ** .7 * A(w * .15, h * .36, w * .24); P.append(Part("cloth", place(v), f, col * .92, bones)); return P

QT = np.array([0, .2, .42, .58, .70, 1.]); QR = np.array([.75, 1, .95, .82, .62, .04])
def quills(base, d, L, r, shade, sides, bones):
    n = len(base); d = unit(d); u = unit(np.cross(d, A(.3, .2, 1))); w = np.cross(d, u); a = np.arange(sides) / sides * 2 * np.pi; k = len(QT)
    ring = np.cos(a)[:, None, None] * u[None] + np.sin(a)[:, None, None] * w[None]                        # sides, n, 3
    v = base[:, None, None] + d[:, None, None] * (L[:, None] * QT)[:, :, None, None] + (r[:, None] * QR)[:, :, None, None] * ring.transpose(1, 0, 2)[:, None]
    nn = unit(.65 * np.broadcast_to(ring.transpose(1, 0, 2)[:, None], v.shape) + .5 * d[:, None, None]); band = np.array([0x8a6a4c, 0x3a2418, 0x3d2619, 0x8f6d4c, 0xf7dfb2, 0xffeecb]); c = np.array([lin(x) for x in band])[None] * shade[:, None, None]
    i = np.arange((k - 1) * sides).reshape(k - 1, sides); j = np.roll(i, -1, 1); f = np.concatenate([np.stack([i, j, i + sides], -1).reshape(-1, 3), np.stack([j, j + sides, i + sides], -1).reshape(-1, 3)])
    P = Part("soft", v.reshape(-1, 3), (f[None] + (np.arange(n) * k * sides)[:, None, None]).reshape(-1, 3), np.repeat(c, sides, 1).reshape(-1, 3), bones, nn.reshape(-1, 3)); J, W = bones(base); P.J, P.W = np.repeat(J, k * sides, 0), np.repeat(W, k * sides, 0); return P

def fur_field(p, n):                                                  # direction and length of the coat
    h = sm(.62, .74, p[:, 1]) * (p[:, 2] > -.05); face = p - A(0, .80, .42); face[:, 2] *= .8; down = np.tile(A(0, -1, .05), (len(p), 1)); down[:, 0] += p[:, 0] * .7
    fl = mix(down, unit(face) + A(0, .12, 0), h); fl -= n * np.einsum("ij,ij->i", fl, n)[:, None]; fl = unit(fl); q = p * 23
    fl = fl + .28 * np.stack([np.sin(q[:, 1] + 2 * np.sin(q[:, 0] * .7)), np.sin(q[:, 0] * 1.3 + q[:, 2]), np.sin(q[:, 1] * .9 + q[:, 0])], -1) + rng.normal(0, .16, p.shape)
    near = np.hypot(p[:, 0] * .9, (p[:, 1] - .81) * 1.2) + .5 * np.maximum(0, .40 - p[:, 2]); eye = np.hypot(np.abs(p[:, 0]) - .148, p[:, 1] - .885)
    L = np.where(h > .5, .010 + .062 * sm(.06, .30, near), .066); L = L * (.35 + .65 * sm(.06, .12, eye)) * np.where(h > .5, .3 + .7 * sm(.012, .06, np.abs(p[:, 1] - smile_y(p[:, 0])) + np.maximum(0, np.abs(p[:, 0]) - .17)), 1); return unit(fl * .9 + n * .42), L * rng.uniform(.65, 1.2, len(p))
def fur_ok(p):
    eye = np.hypot(np.abs(p[:, 0]) - .148, p[:, 1] - .885); ns = np.hypot(p[:, 0], p[:, 1] - .815); lip = np.abs(p[:, 1] - smile_y(p[:, 0]))
    return (hairline(p) < .035) & ~((p[:, 2] > .2) & (eye < .060)) & ~((p[:, 2] > .4) & (ns < .05)) & ~((p[:, 2] > .2) & (np.abs(p[:, 0]) < .17) & (p[:, 1] - smile_y(p[:, 0]) > -.008) & (p[:, 1] - smile_y(p[:, 0]) < .017))

def build(i, fine):
    """list of parts + list of strand sets (points n×k×3, colours, bones, radius)"""
    P, H = [], []; vox = .011 if fine else .0165
    v, f = mesh_of(skin, (-.52, -.06, -.52), (.52, 1.24, .56), vox); S = Part("soft", v, f, coat(v), head_w, grad(skin, v)); P.append(S)
    # quills
    q = thin((lambda p: p[(hairline(p) > .0) & (p[:, 1] > .07)])(scatter(v, f, 40000, skin)), .0225 if fine else .033); n = grad(skin, q); e = hairline(q)
    cl = np.stack([np.sin(q[:, 1] * 27 + 3 * np.sin(q[:, 0] * 11)), np.sin(q[:, 0] * 29 + q[:, 2] * 17), np.sin(q[:, 2] * 25 + q[:, 1] * 13)], -1); d = n * .85 + A(0, .10, -.42) + A(0, -.38, 0) * sm(.75, .3, q[:, 1])[:, None] + cl * .16 + rng.normal(0, .13, q.shape)
    P.append(quills(q - n * .012, d, (.115 + .08 * sm(0, .16, e)) * rng.uniform(.82, 1.15, len(q)), np.full(len(q), .0098 if fine else .0118) * rng.uniform(.85, 1.15, len(q)), rng.uniform(.72, 1.08, len(q)), 8 if fine else 3, head_w))
    # coat
    def strands(p, n, d, L, c, bones, r, k=5):
        t = np.linspace(0, 1, k)[None, :, None]; pts = p[:, None] - n[:, None] * .004 + d[:, None] * L[:, None, None] * t + (A(0, -.22, 0) - n[:, None] * .12) * L[:, None, None] * t * t; J, W = bones(p); H.append((pts, c, J, W, r, n, L))
    p = scatter(v, f, 150000 if fine else 12000, skin); p = p[fur_ok(p)]; n = grad(skin, p); d, L = fur_field(p, n); under = L.copy(); c = coat(p, False) * rng.uniform(.82, 1.12, (len(p), 1)); c = mix(c, TAN * .8, (rng.random(len(p)) < .12) * .5); strands(p, n, d, L, c, head_w, .0016)
    # ears
    for s in (-1, 1):
        R = rot(.02, s * .42, -s * .42); o = A(s * .262, .985, .045); ev, ef = mesh_of(ear, (-.14, -.06, -.08), (.14, .24, .08), .006 if fine else .011); inner = (ev[:, 2] > .001) & (np.hypot(ev[:, 0] / .088, (ev[:, 1] - .09) / .106) < 1); n = grad(ear, ev); c = mix(np.tile(lin(0x6b483c), (len(ev), 1)), lin(0x87604f), inner * 1.); c = mix(c, lin(0x5f4238), inner * (1 - sm(.0, .07, ev[:, 1])) * .8)
        P.append(Part("soft", ev @ R.T + o, ef, c, one(2), n @ R.T))
        if fine: p = scatter(ev, ef, 9000, ear); n = grad(ear, p); strands(p @ R.T + o, n @ R.T, unit(n * .5 + A(0, .8, 0) + rng.normal(0, .25, p.shape)) @ R.T, rng.uniform(.006, .015, len(p)), np.tile(lin(0x6e4c40), (len(p), 1)) * rng.uniform(.8, 1.2, (len(p), 1)), one(2), .0008)
    # paws
    PINK, NAIL = lin(0xb67a6c), lin(0xe8cdb8)
    for s in (-1, 1):
        F = A(s, 1, 1); b = 4 if s > 0 else 3; fn = lambda p: paw(p, False); av, af = mesh_of(fn, (-.16, -.30, -.16), (.16, .14, .26), .0055 if fine else .0105); n = grad(fn, av); far = sm(.235, .29, np.linalg.norm(av - A(0, .02, -.04), axis=1)); c = mix(mix(np.tile(CREAM, (len(av), 1)), TAN, sm(.0, .16, np.linalg.norm(av - A(0, .02, -.04), axis=1)) * .75), PINK, far)
        P.append(Part("soft", av * F + PIV[b], af if s > 0 else af[:, ::-1], c, one(b), n * F)); h = A(-.05, -.215, .175)
        for k in range(4): a = (k - 1.5) * .42; t = h + A(-.036, -.030 - .012 * abs(k - 1.5), .026) + A(math.sin(a) * .018, -math.sin(a) * .032, math.sin(a) * .018); dd = unit(A(-.6, -.6, .4)); tv, tf = tube(t + dd * np.linspace(.004, .026, 5)[:, None], np.linspace(.0062, .0010, 5), 6); P.append(Part("cloth", tv * F + PIV[b], tf if s > 0 else tf[:, ::-1], NAIL, one(b)))
        p = scatter(av, af, 26000 if fine else 900, fn); far = np.linalg.norm(p - A(0, .02, -.04), axis=1); p, far = p[far < .285], far[far < .285]; n = grad(fn, p); dn = A(-.2, -.8, .5); dn = dn - n * (n @ dn)[:, None]; c = mix(np.tile(CREAM, (len(p), 1)), TAN, sm(0, .16, far) * .7) * rng.uniform(.82, 1.12, (len(p), 1)); strands(p * F + PIV[b], n * F, unit(unit(dn) + n * .3 + rng.normal(0, .15, p.shape)) * F, .044 * (1 - .75 * sm(.10, .285, far)) * rng.uniform(.6, 1.2, len(p)), c, one(b), .0013)
        b = 8 if s > 0 else 7; fn2 = lambda p: paw(p, True); fv, ff = mesh_of(fn2, (-.14, -.08, -.14), (.14, .08, .20), .006 if fine else .0115); P.append(Part("soft", fv * F + PIV[b], ff if s > 0 else ff[:, ::-1], mix(np.tile(PINK, (len(fv), 1)), MAUVE, sm(.0, .05, fv[:, 1]) * .4), one(b), grad(fn2, fv) * F))
        for k in range(5): x = (k - 2) * .033 * 1.25; tv, tf = tube(A(x, -.032, .16 - abs(k - 2) * .013) + A(x * .15, -.35, 1) * np.linspace(0, .024, 5)[:, None], np.linspace(.0066, .001, 5), 6); P.append(Part("cloth", tv * F + PIV[b], tf if s > 0 else tf[:, ::-1], NAIL, one(b)))
    # eyes, nose, mouth, whiskers
    r = .054 if i else .060
    for s in (-1, 1):
        b = 6 if s > 0 else 5; c = PIV[b] * A(1, 1, 0) + A(0, 0, front(skin, s * .148, .885)[0, 2] + .010 - r * .30); R = rot(-.05, s * .22, 0); ev, ef = sphere((0, 0, 0), (r, r, r), 40 if fine else 22, 28 if fine else 16, rot(math.pi / 2, 0, 0)); look = unit(A(-s * .16, .02, 1)); g = np.arccos(np.clip(unit(ev) @ look, -1, 1)); col = mix(np.tile(lin(0x050304), (len(ev), 1)), lin(0x2a130b), sm(.50, .66, g)); col = mix(col, lin(0x120808), sm(.86, .96, g)); col = mix(col, lin(0xf4ece6), sm(.98, 1.03, g)); P.append(Part("gloss", ev @ R.T + c, ef, col, one(b)))
        for (dx, dy, z) in ((.017, .022, .0125), (-.016, -.020, .0055)): h = unit(A(dx, dy, .052)) * r * 1.0; P.append(Part("light", *[(sphere(h @ R.T + c, (z, z * 1.12, z * .45), 12, 8))[k] for k in (0, 1)], A(1, 1, 1), one(b)))
        a = np.linspace(-.35, np.pi + .35, 26); lid = np.stack([np.cos(a) * r * 1.03, np.sin(a) * r * 1.0, np.full(26, .022) - .012 * np.cos(a) ** 2], -1); P.append(Part("soft", *tube(lid @ R.T + c, .0062 * np.sin(np.linspace(.25, np.pi - .25, 26)), 6), MAUVE * .42, one(2)))
        if not i:
            for k in range(8): a = np.pi / 2 - s * (.0 + k * .165); l = .022 + .012 * math.sin(k / 7 * 2.4); o = A(math.cos(a) * r * .98, math.sin(a) * r * .95, .030); d = A(math.cos(a) * .75 + s * .25, math.sin(a) * .75, .75); u = np.linspace(0, 1, 7)[:, None]; P.append(Part("soft", *tube((o + d * l * u + A(s * .1, .55, -.35) * l * u * u) @ R.T + c, np.linspace(.0030, .0005, 7), 4), lin(0x120b0b), one(b)))
    nv, nf = mesh_of(nose, (-.08, -.06, -.06), (.08, .06, .06), .004 if fine else .0075); z = front(skin, 0., .818)[0, 2]; P.append(Part("gloss", nv + A(0, .826, z - .004), nf, mix(np.tile(lin(0x221516), (len(nv), 1)), lin(0x070405), (1 - sm(.007, .013, np.hypot(np.abs(nv[:, 0]) - .028, nv[:, 1] + .006))) * (nv[:, 2] > .012)), one(2), grad(nose, nv)))
    x = np.linspace(-.170, .170, 45); m = front(skin, x, smile_y(x)); m[:, 2] += .003 + .013 * (np.abs(x) / .17) ** 1.5; P.append(Part("soft", *tube(m, .0048 * (1 - np.abs(x / .172) ** 3) + .0010, 6), lin(0x3f2320), head_w))
    phil = np.linspace(smile_y(0.) + .002, .80, 8); m = front(skin, 0., phil); P.append(Part("soft", *tube(m, .0022, 5), lin(0x4a2c28), head_w))
    for s in (-1, 1):
        for k in range(5): o = front(skin, s * (.085 + .012 * (k % 2)), .795 - k * .013)[0]; l = .20 + .03 * ((k * 7) % 3); d = unit(A(s * 1, .16 - k * .13, .28)); u = np.linspace(0, 1, 10)[:, None]; P.append(Part("soft", *tube(o + d * l * u + A(0, -.05, -.10) * u * u, np.linspace(.0016, .0005, 10), 4), lin(0x4a3630), one(2)))
    # what they wear, laid on the neck
    a = np.linspace(-1.75, 1.75, 211 if fine else 121); y = .672 - (.105 if not i else .065) * np.cos(a / 1.75 * np.pi / 2) ** 2; rad = np.full(len(a), .8); u = np.stack([np.sin(a), np.zeros(len(a)), np.cos(a)], -1); base = np.stack([0 * a, y, 0 * a], -1)
    for _ in range(80): rad -= skin(base + u * rad[:, None]) * .7
    neck = base + u * (rad + (.030 if not i else .022))[:, None]; mid = neck[len(a) // 2]
    if not i:
        gold = lin(0xf2b63a); P.append(Part("gold", *tube(neck, .0046 + .0024 * np.abs(np.sin(np.arange(len(a)) * np.pi / 2 * (1 if fine else 1))), 6), gold, head_w)); P.append(Part("gold", *sphere(mid + A(0, -.046, .012), (.026, .026, .026), 28, 18), gold, one(1))); P.append(Part("gold", *sphere(mid + A(0, -.014, .008), (.007, .011, .007), 10, 8), gold, one(1)))
        R = rot(-.55, .22, -.33); o = front(skin, .13, 1.055)[0] + A(.02, .045, .055); P += bow(.115, .066, lin(0xee7f98), True, lambda p: p @ R.T + o, one(2), 46 if fine else 26)
    else:
        red = lin(0xb0142c); w = .016; tv, tf = tube(neck, .010, 8); P.append(Part("cloth", tv, tf, red * .85, head_w)); R = rot(-.12, 0, 0); P += bow(.135, .072, red, False, lambda p: p @ R.T + mid + A(0, -.006, .022), one(1), 40 if fine else 18)
    # hidden corners get darker
    allv = np.concatenate([q.v for q in P if len(q.v) > 300 and q.mat == "soft" and q is not P[1]]); off = 0; allf = []
    for q in P:
        if len(q.v) > 300 and q.mat == "soft" and q is not P[1]: allf.append(q.f + off); off += len(q.v)
    tree = BVHTree.FromPolygons([tuple(x) for x in allv], [tuple(map(int, x)) for x in np.concatenate(allf)]); g = (np.arange(18) + .5) / 18; D = np.stack([np.sqrt(1 - (1 - 2 * g) ** 2) * np.cos(np.arange(18) * 2.39996), 1 - 2 * g, np.sqrt(1 - (1 - 2 * g) ** 2) * np.sin(np.arange(18) * 2.39996)], -1)
    def ao(p, n): return np.array([1 - .8 * np.mean([0. if (dd := unit(D + b * 1.02))[k] is None else float(tree.ray_cast(Vector(a + b * .006), Vector(dd[k]), .28)[0] is not None) for k in range(18)]) for a, b in zip(p, n)])
    if not fine:
        for q in (S, *[q for q in P if q.mat == "soft" and q is not S and q is not P[1] and len(q.v) > 300]): q.c = q.c * ao(q.v, q.n)[:, None] ** 1.15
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
        for mat in ("soft", "hair", "cloth", "gloss", "gold", "light"):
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
def pictures(i, shots):
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    P, H, _ = build(i, True); sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = int(opt.get("samples", 96)); sc.cycles.use_denoising = True; sc.render.film_transparent = True; sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Punchy"; sc.view_settings.exposure = .6
    try:
        pr = bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type = "METAL"; pr.get_devices()
        for dv in pr.devices: dv.use = dv.type == "METAL"
        sc.cycles.device = "GPU"
    except Exception as ex: print("cpu", ex)
    mats = {"soft": material("soft", .75, sss=.08), "cloth": material("cloth", .6), "gloss": material("gloss", .16, coat_=1.), "gold": material("gold", .2, 1.), "light": material("light", .5, emit=1.6)}; hm = hair_material()
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, .95, .88, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .55
    def area(loc, size, power, col):
        l = bpy.data.lights.new("l", "AREA"); l.size, l.energy, l.color = size, power, col; o = bpy.data.objects.new("l", l); o.location = bl(A(*loc)).tolist(); o.rotation_euler = (Vector(bl(A(0, .6, 0)).tolist()) - o.location).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(o)
    area((-1.8, 2.6, 2.8), 1.6, 95, (1, .95, .88)); area((2.6, 1.4, 2.2), 2.4, 38, (1, .93, .86)); area((1.6, 2.4, -2.6), 1.4, 90, (.86, .93, 1)); area((-2.4, 1.6, -2.), 1.4, 50, (1, .9, .8))
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam; objs = []
    for shot in shots:
        for o in objs: bpy.data.objects.remove(o, do_unlink=True)
        objs = []; face = shot == "face"; M = pose_mats("stand" if face else shot); turn = float(opt.get("turn", .2 if face else .34)); T = rot(0, turn, 0)
        for mat in mats:
            Q = [q for q in P if q.mat == mat]
            if not Q: continue
            off = np.cumsum([0] + [len(q.v) for q in Q]); v = bl(np.concatenate([posed(M, q.v, q.J, q.W) for q in Q]) @ T.T); f = np.concatenate([q.f + o for q, o in zip(Q, off)]); me = bpy.data.meshes.new(mat); me.from_pydata(v.tolist(), [], f.tolist()); me.polygons.foreach_set("use_smooth", np.ones(len(f), bool)); at = me.attributes.new("Col", "FLOAT_COLOR", "POINT"); at.data.foreach_set("color", np.concatenate([np.concatenate([q.c for q in Q]), np.ones((len(v), 1))], 1).astype(np.float32).ravel()); me.materials.append(mats[mat]); o = bpy.data.objects.new(mat, me); sc.collection.objects.link(o); objs.append(o)
        for pts, c, J, W, r, n, L in H:
            m, k = pts.shape[:2]; v = bl(posed(M, pts.reshape(-1, 3), np.repeat(J, k, 0), np.repeat(W, k, 0)) @ T.T); cu = bpy.data.hair_curves.new("fur"); cu.add_curves([k] * m); cu.attributes["position"].data.foreach_set("vector", v.ravel()); ra = cu.attributes.get("radius") or cu.attributes.new("radius", "FLOAT", "POINT"); ra.data.foreach_set("value", np.tile(r * np.linspace(1, .12, k), m).astype(np.float32)); at = cu.attributes.new("Col", "FLOAT_COLOR", "POINT"); at.data.foreach_set("color", np.repeat(np.concatenate([np.clip(c, 0, .97), np.ones((m, 1))], 1), k, 0).astype(np.float32).ravel()); cu.materials.append(hm); o = bpy.data.objects.new("fur", cu); sc.collection.objects.link(o); objs.append(o)
        z = float(opt.get("scale", 1)); W_, H_ = (256, 256) if face else (480, 624); sc.render.resolution_x, sc.render.resolution_y = int(W_ * z), int(H_ * z); cam.data.sensor_fit = "VERTICAL"; cam.data.angle = math.radians(16 if face else 26.5); at_, tg = (A(.5, .98, 3.6), A(0, .86, 0)) if face else (A(.55, 1.0, 3.6), A(0, .625, 0)); cam.location = bl(at_).tolist(); cam.rotation_euler = (Vector(bl(tg).tolist()) - cam.location).to_track_quat("-Z", "Y").to_euler()
        sc.render.image_settings.file_format = opt.get("fmt", "WEBP"); sc.render.image_settings.color_mode = "RGBA"; sc.render.image_settings.quality = 88; sc.render.filepath = f"{OUT}/{i}-{shot}"; bpy.ops.render.render(write_still=True)

if __name__ == "__main__":
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    for i in map(int, opt.get("who", "01")):
        if opt.get("bin", "1") == "1": export(i)
        if opt.get("shots", "stand,happy,sad,face"): pictures(i, opt.get("shots", "stand,happy,sad,face").split(","))
