"""props.py — sculpts the things of the 3D games in Blender (same method as hedgehogs.py) into one file.

  blender -b --factory-startup -P tools/props.py -- OUT          -> OUT/props.bin, read by props() in assets/js/gfx.js
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hedgehogs import *

Z0 = one(0)
def body(f, lo, hi, vox, col, mat="soft"): v, q = mesh_of(f, lo, hi, vox); n = grad(f, v); return Part(mat, v, q, col(v, n) if callable(col) else lin(col), Z0, n)
def ball(c, r, col, mat="soft", nu=14, nv=9): v, f = sphere(c, r, nu, nv); return Part(mat, v, f, lin(col), Z0)
def rod(pts, r, col, mat="soft", sides=8, n=None):
    if n and np.ndim(r) and len(r) != n: r = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(r)), r)
    return Part(mat, *tube(spline(pts, n) if n else np.array(pts, float), r, sides), lin(col), Z0)
def lathe(prof, col, mat="soft", n=16, at=(0, 0, 0)):
    a = np.arange(n) / n * 2 * np.pi; P = np.array(prof, float); v = np.stack([P[:, None, 0] * np.sin(a), np.repeat(P[:, None, 1], n, 1), P[:, None, 0] * np.cos(a)], -1).reshape(-1, 3) + A(*at); i = np.arange((len(P) - 1) * n).reshape(-1, n); j = np.roll(i, -1, 1)
    f = np.concatenate([np.stack([i, j, i + n], -1).reshape(-1, 3), np.stack([j, j + n, i + n], -1).reshape(-1, 3)]); q = Part(mat, v, f, lin(col) if np.ndim(col) == 0 else np.repeat([lin(c) for c in col], n, 0), Z0)
    rad = q.v - A(*at); rad[:, 1] = 0
    if (q.n * unit(rad)).sum() < 0: q.f, q.n = q.f[:, ::-1], -q.n      # profile drawn from the top down
    return q
def turn(P, R, at=(0, 0, 0)):
    for q in P: q.v = q.v @ R.T + A(*at); q.n = q.n @ R.T
    return P
def occlude(P, reach=.35, floor=True):
    S = [q for q in P if q.mat in ("soft", "cloth", "hair")]
    if not S: return P
    off = np.cumsum([0] + [len(q.v) for q in S]); V = np.concatenate([q.v for q in S]); tree = BVHTree.FromPolygons([tuple(x) for x in V], [tuple(map(int, x)) for q, o in zip(S, off) for x in q.f + o]); k = np.arange(20) + .5; D = np.stack([np.sqrt(1 - (1 - k / 10) ** 2) * np.cos(k * 2.39996), 1 - k / 10, np.sqrt(1 - (1 - k / 10) ** 2) * np.sin(k * 2.39996)], -1)
    for q in S:
        o = []
        for a, b in zip(q.v, q.n): dd = unit(D + b * 1.02); o.append(np.mean([tree.ray_cast(Vector(a + b * .008), Vector(x), reach)[0] is not None for x in dd]))
        q.c = q.c * (1 - .72 * np.array(o))[:, None] * (.86 + .14 * q.n[:, 1:2])
    return P
noise = lambda p, k: (np.sin(p[:, 0] * k + 1.3 * np.sin(p[:, 1] * k * .8)) + np.sin(p[:, 1] * k * 1.1 + 1.7 * np.sin(p[:, 2] * k * .7)) + np.sin(p[:, 2] * k * .9 + 1.1 * np.sin(p[:, 0] * k * 1.2))) / 3
SNOW, SHADE = lin(0xeef3ff), lin(0xb9c8ea)
def snowy(v, n): return mix(np.tile(SNOW, (len(v), 1)), SHADE, sm(.2, -.8, n[:, 1]) * .8)

def toon_eye(x, y, z, r, yaw=.25, brow=None):                         # big, dark, two lights
    o = []
    for s in (-1, 1):
        R = rot(0, s * yaw, 0); c = A(s * x, y, z); v, f = sphere((0, 0, 0), (r * .88, r * 1.1, r * .6), 16, 11); o.append(Part("gloss", v @ R.T + c, f, lin(0x0d0709), Z0))
        for dx, dy, k in ((-.32, .42, .30), (.30, -.34, .15)): v, f = sphere(A(dx * r, dy * r, r * .55), (r * k, r * k * 1.15, r * .14), 9, 6); o.append(Part("light", v @ R.T + c, f, A(1, 1, 1), Z0))
        if brow: o.append(rod([(s * (x - r * .9), y + r * brow[0], z + r * .45), (s * (x + r * .9), y + r * brow[1], z + r * .1)], r * .22, 0x3a2433, "soft", 7))
    return o
blush = lambda c, v, x, y, r=.07, k=.7: mix(c, lin(0xff8f95), k * sm(r, r * .3, np.hypot(np.abs(v[:, 0]) - x, (v[:, 1] - y) * 1.3)) * (v[:, 2] > 0))
def pigeon():                                                         # a round, plump one
    def f(p):
        d = join(ell(p, (0, .33, -.02), (.285, .265, .33)), ell(p, (0, .66, .13), (.225, .215, .215)), .13); d = join(d, ell(p, (0, .40, -.42), (.13, .045, .17)), .09); return d
    def col(v, n):
        c = np.tile(lin(0x8fa6d6), (len(v), 1)); c = mix(c, lin(0xe9eefc), sm(.24, .14, np.hypot(v[:, 0], (v[:, 1] - .30) * .9)) * (v[:, 2] > .05)); k = sm(.44, .49, v[:, 1]) * sm(.60, .55, v[:, 1]); c = mix(c, mix(np.tile(lin(0x35b896), (len(v), 1)), lin(0xa86ad0), sm(-.2, .2, v[:, 0])), k * .85); c = mix(c, lin(0x7088c0), sm(.60, .68, v[:, 1]) * .7); c = blush(c, v, .135, .625, .062, .75); return mix(c, lin(0x4b5c92), sm(-.38, -.46, v[:, 2]))
    P = [body(f, (-.42, 0, -.72), (.42, .98, .5), .023, col), body(lambda p: join(ell(p, (0, .655, .355), (.062, .036, .085)), ell(p, (0, .630, .335), (.045, .022, .06)), .01), (-.1, .57, .22), (.1, .72, .48), .014, 0xffae3b, "gloss")] + toon_eye(.098, .735, .305, .062, .32, (1.75, 1.35))
    P.append(rod([(0, .86, .10), (0, .95, .06), (.02, .99, -.02)], np.array([.03, .024, .006]), 0x7088c0, "soft", 7, 8))
    for s in (-1, 1):
        P.append(rod([(s * .10, .13, .02), (s * .11, .02, .04)], .024, 0xff8a4a, "soft", 7)); P += [rod([(s * .11, .024, .04), (s * .11 + x, .018, .04 + z)], np.array([.024, .017]), 0xff8a4a, "soft", 6) for x, z in ((0, .12), (.075, .085), (-.075, .085))]
    w = lambda p: ell(p + A(0, .10, 0) * np.maximum(0, -p[..., 2:3]), (0, .02, 0), (.055, .16, .26))
    def wc(v, n): c = np.tile(lin(0x7d95cc), (len(v), 1)); return mix(c, lin(0x4b5c92), sm(-.08, -.11, v[:, 2] + v[:, 1] * .3) * (.55 + .45 * np.sign(np.sin((v[:, 2] + v[:, 1] * .3) * 62))))
    w0 = body(w, (-.1, -.3, -.4), (.1, .25, .4), .026, wc); w0.v = w0.v + A(0, -.02, 0); return P, [w0]
def snowball():
    f = lambda p: np.linalg.norm(p, axis=-1) - .42 - .010 * (np.sin(p[..., 0] * 13 + 2 * np.sin(p[..., 1] * 9)) + np.sin(p[..., 1] * 15 + p[..., 2] * 11))
    face = [rod([(0, .42, .38), (0, .425, .49), (.01, .42, .60)], np.array([.062, .046, .014]), 0xff8a2b, "soft", 10)] + toon_eye(.150, .535, .345, .078, .38, (1.05, 1.75))
    face.append(rod([(-.10, .265, .375), (-.05, .295, .40), (0, .28, .41), (.05, .295, .40), (.10, .265, .375)], .015, 0x3a2433, "soft", 7, 14))
    for s in (-1, 1): v, q = sphere((0, 0, 0), (.062, .040, .014), 14, 8); face.append(Part("soft", v @ rot(0, s * .72, 0).T + A(s * .272, .395, .322), q, lin(0xff9aa5), Z0))
    return [body(f, (-.5, -.5, -.5), (.5, .5, .5), .034, snowy)], face
def kurtos():
    n, m = 22, 30; a = np.arange(n) / n * 2 * np.pi; y = np.linspace(-.34, .34, m); P = []
    for inner in (0, 1):
        AA, Y = np.meshgrid(a, y); ph = (Y / .115 + AA / (2 * np.pi)) % 1; ridge = np.sin(np.pi * ph) ** .5; r = .155 if inner else .178 + .058 * ridge; v = np.stack([r * np.sin(AA), Y, r * np.cos(AA)], -1).reshape(-1, 3); c = mix(np.tile(lin(0x8a4512), (n * m, 1)), lin(0xe39a45), ridge.ravel()); g = np.sin(np.arange(n * m) * 78.233) * 43758.5; g -= np.floor(g); c = mix(c, lin(0xfff0cf), (g > .74) * .75) if not inner else np.tile(lin(0x7a4518), (n * m, 1))
        i = np.arange((m - 1) * n).reshape(-1, n); j = np.roll(i, -1, 1); f = np.concatenate([np.stack([i, j, i + n], -1).reshape(-1, 3), np.stack([j, j + n, i + n], -1).reshape(-1, 3)]); P.append(Part("soft", v, f if not inner else f[:, ::-1], c, Z0))
    for s in (-1, 1): P.append(rod([(math.sin(t) * .186, s * .34, math.cos(t) * .186) for t in np.linspace(0, 2 * np.pi, 25)], .03, 0xd98d3c, "soft", 6))
    return P
def dough(r=.42):
    n, m = 40, 14; a = np.arange(n) / n * 2 * np.pi; k = np.linspace(0, 1, m); K, AA = np.meshgrid(k, a, indexing="ij"); R = r * (1 + .05 * np.sin(AA * 3 + 1) + .035 * np.sin(AA * 5)); x, z = K * R * np.sin(AA), K * R * np.cos(AA); P = []
    for s in (1, -1):
        h = (.055 + .06 * np.exp(-((K - .82) / .13) ** 2) + .018 * np.sin(x * 32) * np.sin(z * 29) * (1 - K)) * np.sqrt(np.maximum(0, 1 - K ** 9)) if s > 0 else -.035 * np.sqrt(np.maximum(0, 1 - K ** 9)); v = np.stack([x, h * np.ones_like(x), z], -1).reshape(-1, 3); c = mix(np.tile(lin(0xeeb35a), (len(v), 1)), lin(0xc57a28), np.exp(-((K.ravel() - .86) / .12) ** 2) * .8); i = np.arange((m - 1) * n).reshape(-1, n); j = np.roll(i, -1, 1); f = np.concatenate([np.stack([i, i + n, j], -1).reshape(-1, 3), np.stack([j, i + n, j + n], -1).reshape(-1, 3)]); P.append(Part("soft", v, f if s > 0 else f[:, ::-1], c, Z0))
    P.append(body(lambda p: ell(p, (.01, .06, 0), (.25, .055, .23)) - .012 * np.sin(p[..., 0] * 21) * np.sin(p[..., 2] * 23), (-.32, -.05, -.32), (.32, .16, .32), .026, 0xfff8ea, "gloss")); q = np.random.default_rng(3)
    for _ in range(34): t, d, b = q.random() * 6.28, math.sqrt(q.random()) * .24, q.random() * 6.28; o = A(math.cos(t) * d, .125, math.sin(t) * d); e = A(math.cos(b), 0, math.sin(b)) * .05; P.append(rod([o - e, o + A(0, .02, 0), o + e], .009, [0xffd23f, 0xf7bd2a, 0xffe58a][_ % 3], "soft", 4))
    return P
def fir(lights):                                                      # four plump skirts with scalloped hems, each under its own snow
    P = [lathe([(.17, 0), (.15, .3), (.13, .8)], 0x7a4e2e, "soft", 12)]; nu, nv = 60, 14; T = [(.50, 1.62, 1.36), (1.42, 1.50, 1.10), (2.30, 1.38, .82), (3.12, 1.28, .54)]
    for t, (y, h, R) in enumerate(T):
        k, a = np.meshgrid(np.linspace(0, 1, nv), np.arange(nu) / nu * 2 * np.pi, indexing="ij"); m = 11 - 2 * t; lob = np.abs(np.cos(a * m / 2 + t)) ** .8; prof = R * (np.sin(k * np.pi / 2) ** 1.15) * (1 + .11 * (lob - .5) * k ** 2); yy = y + h * (1 - k ** 1.35) - .13 * R * lob * k ** 4 + .02
        for top in (1, 0):
            pr = prof * (1 if top else .86); v = np.stack([pr * np.sin(a), yy + (0 if top else -.02 + .12 * R * k), pr * np.cos(a)], -1).reshape(-1, 3); i = np.arange((nv - 1) * nu).reshape(-1, nu); j = np.roll(i, -1, 1); f = np.concatenate([np.stack([i, i + nu, j], -1).reshape(-1, 3), np.stack([j, i + nu, j + nu], -1).reshape(-1, 3)])
            g = mix(np.tile(lin(0x1f8a57), (nu * nv, 1)), lin(0x46bd78), sm(.55, 1, k.ravel()) * .8) * (1 if top else .45)
            if top: g = mix(g, SNOW, sm(.02, -.02, (k - .50 - .17 * np.sin(a * (m - 3) + t * 2) - .05 * np.sin(a * 2 * m)).ravel()))
            P.append(Part("soft", v, f if top else f[:, ::-1], g, Z0))
        if lights:
            for q in range(m): b = (q * 2 + 1) * np.pi / m - 2 * t / m + (np.pi / m if t % 2 else 0); rr = R * 1.02; P.append(ball((math.sin(b) * rr, y + .17 * h, math.cos(b) * rr), (.125, .125, .125), [0xff4d6d, 0xffc24e, 0x5cc8ff, 0xff8be0][(t + q) % 4], "light", 10, 7))
    P.append(ball((0, 4.44, 0), (.11, .13, .11), 0xf2f6ff, "soft", 12, 8)); return P
def snowman():
    f = lambda p: join(join(ell(p, (0, .50, 0), (.66, .56, .62)), ell(p, (0, 1.18, 0), (.46, .40, .44)), .07), ell(p, (0, 1.78, 0), (.40, .36, .37)), .05) - .006 * np.sin(p[..., 0] * 11 + 2 * np.sin(p[..., 1] * 7)) * np.sin(p[..., 2] * 10)
    P = [body(f, (-.8, -.1, -.8), (.8, 2.2, .8), .062, lambda v, n: blush(snowy(v, n), v, .24, 1.70, .085, .8)), rod([(0, 1.76, .34), (0, 1.76, .48), (.01, 1.75, .62)], np.array([.075, .058, .02]), 0xff8a2b, "soft", 10), lathe([(.0, 2.62), (.26, 2.62), (.285, 2.58), (.25, 2.12), (.46, 2.10), (.46, 2.04), (.0, 2.03)], 0x2a2a44, "soft", 20), lathe([(.262, 2.27), (.272, 2.26), (.262, 2.13), (.255, 2.12)], 0xe8274b, "cloth", 20)] + toon_eye(.145, 1.90, .325, .070, .34)
    for s in (-1, 1): P += [rod([(s * .40, 1.26, .05), (s * .66, 1.50, .1), (s * .84, 1.66, .06)], np.array([.042, .034, .024]), 0x7a4e2e, "soft", 7), rod([(s * .68, 1.51, .1), (s * .80, 1.46, .2)], np.array([.026, .018]), 0x7a4e2e, "soft", 6)]
    x = np.linspace(-.13, .13, 9); P += [rod([(a, 1.615 + 3.2 * a * a, .372 - abs(a) * .35) for a in x], .017, 0x3a2433, "soft", 7)] + [ball((0, y, z), (.058, .058, .035), 0x2a2a44, "gloss", 10, 7) for y, z in ((1.28, .425), (1.04, .44), (.74, .60))]
    P += [rod([(math.sin(t) * .37, 1.475 + .03 * math.sin(t * 2), math.cos(t) * .36) for t in np.linspace(0, 2 * np.pi, 26)], .088, 0xe8274b, "soft", 9), rod([(.20, 1.45, .34), (.28, 1.22, .46), (.27, .98, .52)], np.array([.08, .095, .095]), 0xe8274b, "soft", 9)]; return P
def hero():                                                           # a bronze prince for Heroes' Square: cloak, crown, sword
    G = lambda v, n: mix(np.tile(lin(0x5fae92), (len(v), 1)), lin(0x2f7a66), sm(.3, -.7, n[:, 1]))
    def f(p): m = p.copy(); m[..., 0] = np.abs(m[..., 0]); d = join(ell(p, (0, .62, -.02), (.40, .80, .30)), ell(p, (0, 1.25, 0), (.36, .30, .26)), .12); d = np.maximum(d, -p[..., 1]); d = join(d, cap(m, (.32, 1.30, .02), (.20, .92, .32), .12, .09), .06); return join(d, ell(p, (0, 1.80, .02), (.25, .27, .25)), .05)
    return [body(f, (-.6, -.05, -.5), (.6, 2.15, .55), .05, G), lathe([(.20, 1.96), (.23, 1.98), (.26, 2.16), (.21, 2.10), (.18, 2.0)], 0xf2c14e, "gold", 10), rod([(0, .98, .40), (0, .06, .42)], np.array([.045, .022]), 0xd9e4f2, "gloss", 7), rod([(-.17, .90, .40), (.17, .90, .40)], .034, 0xf2c14e, "gold", 7), ball((0, 1.72, .27), (.05, .045, .04), 0x5fae92, "soft"), rod([(-.13, 1.60, .22), (0, 1.56, .26), (.13, 1.60, .22)], .055, 0x3d8f78, "soft", 8, 8)]
def lamp():
    I, G = 0x23293a, 0xb8862f; P = [lathe([(.22, 0), (.22, .10), (.15, .16), (.17, .24), (.11, .34), (.075, .5), (.06, 1.2), (.075, 1.24), (.055, 1.3), (.045, 2.9), (.08, 2.96), (.045, 3.02), (.035, 3.4), (.0, 3.42)], I, "soft", 10)]
    for s in (-1, 1): P += [rod([(0, 2.75, 0), (0, 3.05, s * .28), (0, 2.98, s * .56), (0, 3.10, s * .64)], .028, I, "soft", 5, 12), rod([(0, 2.62, 0), (0, 2.7, s * .2), (0, 2.88, s * .22), (0, 2.86, s * .1)], .016, G, "soft", 4, 9)]
    for y, z in ((3.42, 0), (3.12, -.64), (3.12, .64)): P += [lathe([(.05, 0), (.10, .03), (.11, .06)], I, "soft", 8, (0, y, z)), lathe([(.10, .06), (.155, .20), (.16, .34), (.12, .38)], 0xffcf86, "light", 8, (0, y, z)), lathe([(.19, .36), (.17, .41), (.09, .49), (.03, .53), (.03, .57), (.0, .62)], I, "soft", 8, (0, y, z)), lathe([(.185, .385), (.16, .44), (.08, .52), (.0, .54)], 0xeaf0ff, "soft", 8, (0, y, z))]
    return P
def lion():
    def f(p):
        m = p.copy(); m[..., 2] = np.abs(m[..., 2]); d = ell(p, (-.25, .42, 0), (.85, .36, .34)); d = join(d, ell(m, (-.75, .32, .22), (.36, .32, .20)), .1); d = join(d, ell(p, (.55, .62, 0), (.36, .48, .34)), .15); mane = ell(p, (.70, 1.0, 0), (.42, .47, .40)) - .022 * np.sin(p[..., 1] * 17 + 4 * np.abs(p[..., 2])) * np.sin(p[..., 0] * 13); d = join(d, mane, .1)
        d = join(d, ell(p, (.98, 1.05, 0), (.22, .25, .23)), .06); d = join(d, ell(p, (1.17, .95, 0), (.13, .11, .14)), .05); d = join(d, cap(m, (.45, .15, .22), (1.18, .11, .22), .13, .11), .06); d = join(d, ell(m, (.76, 1.42, .23), (.08, .11, .07)), .04); d = cut(d, ell(m, (1.17, 1.10, .11), (.06, .045, .05)), .03); return join(d, cap(p, (-1.05, .3, .1), (-.75, .1, .5), .07, .06), .05)
    st = lambda v, n: mix(np.tile(lin(0xd8c69a), (len(v), 1)) * (1 + .12 * noise(v, 14))[:, None], SNOW, sm(.62, .85, n[:, 1] + .08 * noise(v, 11)))
    return [body(f, (-1.4, -.1, -.7), (1.5, 1.7, .7), .058, st)]
def bear(fur, muzzle, arms):
    def f(p):
        m = p.copy(); m[..., 0] = np.abs(m[..., 0]); d = join(ell(p, (0, .02, 0), (.46, .42, .36)), ell(p, (0, .68, .02), (.37, .335, .33)), .10); d = join(d, ell(m, (.16, .60, .16), (.17, .15, .17)), .06); d = join(d, ell(p, (0, .60, .30), (.17, .125, .14)), .04); e = cut(ell(m, (.285, .965, -.01), (.125, .125, .07)), ell(m, (.285, .965, .07), (.075, .075, .05)), .02); d = join(d, e, .03)
        return join(d, cap(m, (.38, .16, .05), (.30, .14, .50), .12, .105), .05) if arms else d
    def col(v, n): ax = np.abs(v[:, 0]); c = np.tile(lin(fur), (len(v), 1)) * (1 + .13 * noise(v, 30))[:, None]; c = blush(c, v, .245, .600, .075, .6); c = mix(c, lin(muzzle), sm(.20, .14, np.hypot(v[:, 0], (v[:, 1] - .585) * 1.25)) * (v[:, 2] > .2)); return mix(c, lin(muzzle) * .8, sm(.085, .06, np.hypot(ax - .285, v[:, 1] - .965)) * (v[:, 2] > .0))
    P = [body(f, (-.65, -.45, -.5), (.65, 1.2, .75), .037, col), ball((0, .655, .425), (.062, .044, .04), 0x120d10, "gloss"), rod([(0, .62, .44), (0, .565, .435)], .008, 0x3a2420, "soft", 5), rod([(-.085, .56, .405), (-.04, .535, .428), (0, .565, .436), (.04, .535, .428), (.085, .56, .405)], .009, 0x3a2420, "soft", 5, 13)]
    return P + toon_eye(.150, .755, .300, .064, .30)
def cap_(col): return [body(lambda p: np.maximum(ell(p, (0, .70, -.01), (.40, .40, .37)), .80 - p[..., 1] + p[..., 2] * .12), (-.5, .7, -.5), (.5, 1.2, .5), .045, col, "gloss"), rod([(math.sin(t) * .385, .815 + .115 * math.cos(t) * .36, math.cos(t) * .355 - .01) for t in np.linspace(0, 2 * np.pi, 25)], .022, 0xffffff, "cloth", 6)]
def cook(): return [lathe([(.0, 1.36), (.15, 1.36), (.27, 1.30), (.30, 1.20), (.25, 1.13), (.235, 1.0), (.24, .96)], 0xffffff, "soft", 18, (0, 0, 0))]
def duck():
    def f(p): d = ell(p, (0, .19, -.02), (.33, .245, .42)); d = join(d, ell(p, (0, .33, -.42), (.12, .09, .13)), .13); d = join(d, ell(p, (0, .57, .19), (.235, .225, .235)), .09); m = p.copy(); m[..., 0] = np.abs(m[..., 0]); return join(d, ell(m, (.31, .25, -.06), (.06, .13, .22)), .035)
    P = [body(f, (-.5, -.15, -.7), (.5, .9, .6), .030, lambda v, n: mix(np.tile(lin(0xffcf1c), (len(v), 1)), lin(0xf59a12), sm(.12, -.02, v[:, 1]) * .7), "gloss"), body(lambda p: join(ell(p, (0, .545, .44), (.125, .030, .115)), ell(p, (0, .505, .42), (.10, .025, .09)), .012), (-.2, .4, .25), (.2, .65, .6), .02, 0xff7418, "gloss")]
    return P + toon_eye(.105, .645, .375, .056, .28)

if __name__ == "__main__":
    pb, pw = pigeon(); sb, sf = snowball(); S = [("pigeon", pb, .2), ("wing", pw, .1), ("snowball", sb, .1), ("snowface", sf, .05), ("kurtos", kurtos(), .12), ("langos", dough(), .1), ("fir", fir(False), .9), ("xmas", fir(True), .9), ("snowman", snowman(), .4), ("lamp", lamp(), .3), ("lion", lion(), .5), ("hero", hero(), .3), ("duck", duck(), .25), ("cook", cook(), .2), ("capY", cap_(0xf2b632), .1), ("capR", cap_(0xd7263d), .1)]
    S += [(f"bear{k}", bear(c, m, k < 4), .3) for k, (c, m) in enumerate([(0x9a6438, 0xf0d9b4), (0x71809a, 0xe6e4e0), (0xe8e0d2, 0xfff6e8), (0x6b432a, 0xdcb98e), (0xb98a5e, 0xf4e2c4), (0x8f9bb0, 0xeeeae2), (0xe0a24a, 0xfff0d0)])]
    red = lin(0xd7263d); S.append(("giftbow", bow(.30, .15, red, False, lambda p: p @ rot(-1.15, 0, 0).T + A(0, .60, 0), Z0, 14), .1)); pack(f"{OUT}/props.bin", [(n, occlude(P, r)) for n, P, r in S], None, 5.)
