"""props.py — sculpts the things of the 3D games in Blender (same method as hedgehogs.py) into one file.

  blender -b --factory-startup -P tools/props.py -- OUT          -> OUT/props.bin, read by props() in assets/js/gfx.js
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hedgehogs import *

Z0 = one(0)
def body(f, lo, hi, vox, col, mat="soft"): v, q = mesh_of(f, lo, hi, vox); n = grad(f, v); return Part(mat, v, q, col(v, n) if callable(col) else lin(col), Z0, n)
def ball(c, r, col, mat="soft", nu=14, nv=9): v, f = sphere(c, r, nu, nv); return Part(mat, v, f, lin(col), Z0)
def rod(pts, r, col, mat="soft", sides=8, n=None): return Part(mat, *tube(spline(pts, n) if n else np.array(pts, float), r, sides), lin(col), Z0)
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

def pigeon():
    R = rot(-.22, 0, 0)
    def f(p):
        q = p @ R; d = join(ell(q, (0, .30, .02), (.215, .205, .33)), ell(p, (0, .50, .20), (.125, .20, .13)), .12); d = join(d, ell(p, (0, .72, .25), (.125, .115, .135)), .05); d = join(d, ell(q, (0, .28, -.36), (.15, .035, .24)), .09)
        return join(d, ell(p, (0, .40, .22), (.17, .17, .15)), .08)
    def col(v, n):
        c = np.tile(lin(0x98a2ba), (len(v), 1)); k = sm(.42, .52, v[:, 1]) * sm(.70, .60, v[:, 1]) * sm(-.02, .1, v[:, 2]); c = mix(c, mix(np.tile(lin(0x2f9474), (len(v), 1)), lin(0x8a4aa0), .5 + .5 * np.sin(v[:, 1] * 42 + v[:, 0] * 9)), k * .9); c = mix(c, lin(0x5d6880), sm(.62, .70, v[:, 1])); return mix(c, lin(0x3b4258), sm(-.40, -.52, v[:, 2]))
    P = [body(f, (-.4, 0, -.75), (.4, .95, .6), .023, col), rod([(0, .705, .36), (0, .69, .43), (0, .655, .475)], np.array([.034, .026, .006]), 0xf0a23a, "gloss", 8), ball((0, .725, .378), (.036, .024, .03), 0xf4f0ea)]
    for s in (-1, 1):
        P += [ball((s * .088, .755, .335), (.042, .042, .03), 0xff8a2a), ball((s * .094, .755, .352), (.026, .028, .02), 0x0a0508, "gloss"), ball((s * .100, .766, .369), (.008, .008, .006), 0xffffff, "light", 8, 5), rod([(s * .04, .775, .375), (s * .13, .815, .325)], .013, 0x2b2f42, "soft", 6), rod([(s * .09, .2, .02), (s * .10, .02, .03)], .02, 0xe0604a, "soft", 6)]
        P += [rod([(s * .10, .022, .03), (s * .10 + x, .012, .03 + z)], np.array([.018, .009]), 0xe0604a, "soft", 5) for x, z in ((0, .13), (.07, .10), (-.07, .10), (0, -.08))]
    w = lambda p: ell(p + A(0, .10, 0) * np.maximum(0, -p[..., 2:3]), (0, 0, 0), (.05, .15, .31))
    def wc(v, n): c = np.tile(lin(0x8791ab), (len(v), 1)); c = mix(c, lin(0x2e3346), sm(.022, .012, np.abs(v[:, 2] + .06 + v[:, 1] * .3)) + sm(.022, .012, np.abs(v[:, 2] + .15 + v[:, 1] * .3))); return mix(c, lin(0x4a5168), sm(-.2, -.27, v[:, 2]))
    return P, [body(w, (-.1, -.3, -.4), (.1, .25, .4), .026, wc)]
def snowball():
    f = lambda p: np.linalg.norm(p, axis=-1) - .41 - .014 * (np.sin(p[..., 0] * 17 + 2 * np.sin(p[..., 1] * 11)) + np.sin(p[..., 1] * 19 + p[..., 2] * 13))
    face = [rod([(0, .42, .37), (0, .425, .5), (.01, .41, .66)], np.array([.062, .045, .008]), 0xf0822a, "soft", 8)]
    for s in (-1, 1): face += [ball((s * .145, .54, .345), (.058, .072, .045), 0x11131e, "gloss"), ball((s * .145 + .018, .565, .385), (.016, .018, .01), 0xffffff, "light", 8, 5), rod([(s * .05, .615, .38), (s * .23, .69, .30)], .024, 0x2a2233, "soft", 6)]
    face.append(rod([(-.13, .265, .36), (-.06, .30, .395), (0, .275, .40), (.06, .30, .395), (.13, .265, .36)], .014, 0x2a2233, "soft", 6, 14)); return [body(f, (-.5, -.5, -.5), (.5, .5, .5), .034, snowy)], face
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
def fir(lights):
    P = [rod([(0, 0, 0), (0, 4.1, 0)], np.array([.13, .03]), 0x5a3a22, "soft", 7)]; q = np.random.default_rng(5); T = 9; V, F, C, N = [], [], [], []; o = 0
    for t in range(T):
        k = t / (T - 1); y, L, m = .62 + 3.45 * k ** .93, 1.36 * (1 - k) ** .82 + .16, int(15 - 9 * k)
        for j in range(m):
            a = (j + .5 * (t % 2) + q.uniform(-.15, .15)) / m * 2 * np.pi; l = L * q.uniform(.86, 1.12); w = .19 * l + .12; u, s = np.meshgrid(np.linspace(0, 1, 6), np.linspace(-1, 1, 5), indexing="ij"); wid = w * np.sin(np.pi * np.clip(.12 + u * .88, 0, 1)) ** .7 * (1 + .25 * np.cos(u * 26)); R = rot(0, a, 0)
            for top in (1, -1):
                h = -.42 * l * u ** 1.7 + .10 * l * u + (.075 if top > 0 else -.02) * (1 - s ** 2) * np.sin(np.pi * np.clip(u + .1, 0, 1)) - .10 * np.abs(s) ** 1.5 * w; v = np.stack([s * wid, h + y, u * l], -1).reshape(-1, 3) @ R.T; i = np.arange(30).reshape(6, 5); aa, b, c, d = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel(); f = np.concatenate([np.stack([aa, b, c], 1), np.stack([aa, c, d], 1)]); g = np.tile(lin(0x1e6b46) * q.uniform(.75, 1.2), (30, 1)); g = mix(g, lin(0x3f9a68), (u.ravel() > .8) * .5)
                if top > 0: g = mix(g, SNOW, sm(.72, .34, np.abs(s.ravel()) + .3 * np.sin(u.ravel() * 19 + j * 2.4)) * sm(.15, .5, u.ravel()) * .96)
                V.append(v); F.append((f if top > 0 else f[:, ::-1]) + o); C.append(g); o += 30
            if lights and j % 2 == t % 2: tip = A(0, y - .30 * l, l * .96) @ R.T; P.append(ball(tip, (.065, .075, .065), [0xff4d6d, 0xffc24e, 0x5cc8ff, 0x4fe08d][(t + j // 2) % 4], "light", 8, 6))
    P.append(Part("soft", np.concatenate(V), np.concatenate(F), np.concatenate(C), Z0)); P.append(lathe([(.0, 4.62), (.05, 4.4), (.13, 4.1), (.02, 4.0)], 0xe8efff, "soft", 8)); return P
def snowman():
    f = lambda p: join(join(ell(p, (0, .46, 0), (.60, .54, .58)), ell(p, (0, 1.20, 0), (.43, .41, .42)), .08), ell(p, (0, 1.80, 0), (.31, .30, .30)), .06) - .008 * np.sin(p[..., 0] * 15 + 2 * np.sin(p[..., 1] * 9)) * np.sin(p[..., 2] * 13)
    P = [body(f, (-.7, -.1, -.7), (.7, 2.2, .7), .062, snowy), rod([(0, 1.80, .28), (0, 1.80, .42), (.02, 1.77, .62)], np.array([.06, .045, .006]), 0xf0822a, "soft", 8), lathe([(.0, 2.53), (.245, 2.53), (.255, 2.5), (.225, 2.12), (.40, 2.10), (.40, 2.06), (.0, 2.05)], 0x20202e, "soft", 16), lathe([(.236, 2.24), (.243, 2.23), (.238, 2.13), (.232, 2.12)], 0xc4162f, "cloth", 16)]
    for s in (-1, 1): P += [ball((s * .115, 1.90, .265), (.04, .048, .03), 0x0d0d14, "gloss", 8, 6), rod([(s * .38, 1.28, .05), (s * .66, 1.50, .1), (s * .86, 1.62, .06)], np.array([.03, .022, .012]), 0x5a3a22, "soft", 5), rod([(s * .68, 1.51, .1), (s * .80, 1.44, .2)], np.array([.018, .008]), 0x5a3a22, "soft", 5)]
    P += [ball((x, 1.68 + .7 * x * x * 4 - .02, .27 + -abs(x) * .3), (.022, .022, .015), 0x0d0d14, "soft", 6, 5) for x in (-.13, -.07, 0, .07, .13)] + [ball((0, y, z), (.045, .045, .03), 0x0d0d14, "soft", 8, 6) for y, z in ((1.36, .38), (1.18, .415), (1.0, .43))]
    P += [rod([(math.sin(t) * .335, 1.55 + .03 * math.sin(t * 2), math.cos(t) * .335) for t in np.linspace(0, 2 * np.pi, 22)], .068, 0xc4162f, "soft", 7), rod([(.18, 1.53, .30), (.25, 1.30, .42), (.24, 1.05, .47)], np.array([.06, .075, .07]), 0xc4162f, "soft", 7)]; return P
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
    def col(v, n): ax = np.abs(v[:, 0]); c = np.tile(lin(fur), (len(v), 1)) * (1 + .13 * noise(v, 30))[:, None]; c = mix(c, lin(muzzle), sm(.20, .14, np.hypot(v[:, 0], (v[:, 1] - .585) * 1.25)) * (v[:, 2] > .2)); return mix(c, lin(muzzle) * .8, sm(.085, .06, np.hypot(ax - .285, v[:, 1] - .965)) * (v[:, 2] > .0))
    P = [body(f, (-.65, -.45, -.5), (.65, 1.2, .75), .037, col), ball((0, .655, .425), (.062, .044, .04), 0x120d10, "gloss"), rod([(0, .62, .44), (0, .565, .435)], .008, 0x3a2420, "soft", 5), rod([(-.085, .56, .405), (-.04, .535, .428), (0, .565, .436), (.04, .535, .428), (.085, .56, .405)], .009, 0x3a2420, "soft", 5, 13)]
    for s in (-1, 1): P += [ball((s * .15, .755, .305), (.043, .050, .034), 0x0b0708, "gloss", 12, 8), ball((s * .15 + .012, .775, .335), (.013, .014, .008), 0xffffff, "light", 7, 5)]
    return P
def cap_(col): return [body(lambda p: np.maximum(ell(p, (0, .70, -.01), (.40, .40, .37)), .80 - p[..., 1] + p[..., 2] * .12), (-.5, .7, -.5), (.5, 1.2, .5), .045, col, "gloss"), rod([(math.sin(t) * .385, .815 + .115 * math.cos(t) * .36, math.cos(t) * .355 - .01) for t in np.linspace(0, 2 * np.pi, 25)], .022, 0xffffff, "cloth", 6)]
def cook(): return [lathe([(.0, 1.36), (.15, 1.36), (.27, 1.30), (.30, 1.20), (.25, 1.13), (.235, 1.0), (.24, .96)], 0xffffff, "soft", 18, (0, 0, 0))]
def duck():
    def f(p): d = ell(p, (0, .19, -.02), (.33, .245, .42)); d = join(d, ell(p, (0, .33, -.42), (.12, .09, .13)), .13); d = join(d, ell(p, (0, .57, .19), (.235, .225, .235)), .09); m = p.copy(); m[..., 0] = np.abs(m[..., 0]); return join(d, ell(m, (.31, .25, -.06), (.06, .13, .22)), .035)
    P = [body(f, (-.5, -.15, -.7), (.5, .9, .6), .030, lambda v, n: mix(np.tile(lin(0xffcf1c), (len(v), 1)), lin(0xf59a12), sm(.12, -.02, v[:, 1]) * .7), "gloss"), body(lambda p: join(ell(p, (0, .545, .44), (.125, .030, .115)), ell(p, (0, .505, .42), (.10, .025, .09)), .012), (-.2, .4, .25), (.2, .65, .6), .02, 0xff7418, "gloss")]
    for s in (-1, 1): P += [ball((s * .105, .645, .375), (.045, .055, .035), 0xffffff, "gloss", 10, 7), ball((s * .107, .645, .398), (.030, .040, .022), 0x0b0708, "gloss", 10, 7), ball((s * .107 + .01, .665, .416), (.010, .011, .006), 0xffffff, "light", 6, 5)]
    return P

if __name__ == "__main__":
    pb, pw = pigeon(); sb, sf = snowball(); S = [("pigeon", pb, .2), ("wing", pw, .1), ("snowball", sb, .1), ("snowface", sf, .05), ("kurtos", kurtos(), .12), ("langos", dough(), .1), ("fir", fir(False), .9), ("xmas", fir(True), .9), ("snowman", snowman(), .4), ("lamp", lamp(), .3), ("lion", lion(), .5), ("duck", duck(), .25), ("cook", cook(), .2), ("capY", cap_(0xf2b632), .1), ("capR", cap_(0xd7263d), .1)]
    S += [(f"bear{k}", bear(c, m, k < 4), .3) for k, (c, m) in enumerate([(0x9a6438, 0xf0d9b4), (0x71809a, 0xe6e4e0), (0xe8e0d2, 0xfff6e8), (0x6b432a, 0xdcb98e), (0xb98a5e, 0xf4e2c4), (0x8f9bb0, 0xeeeae2), (0xe0a24a, 0xfff0d0)])]
    red = lin(0xd7263d); S.append(("giftbow", bow(.30, .15, red, False, lambda p: p @ rot(-1.15, 0, 0).T + A(0, .60, 0), Z0, 14), .1)); pack(f"{OUT}/props.bin", [(n, occlude(P, r)) for n, P, r in S], None, 5.)
