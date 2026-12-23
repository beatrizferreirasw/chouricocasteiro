"""pets.py — the animals of the Zoo Café, sculpted in Blender with the hedgehogs' tools (real strand fur), for zoocafe/zoocafe.js.

  blender -b --factory-startup -P tools/pets.py -- OUT [who=bunny,guinea,cat,parrot,snake,turtle,chameleon] [samples=96]    -> OUT/<name>.webp
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hedgehogs import *
import hedgehogs as HG
from props import body, rod, noise, Z0
WHO = opt.get("who", "bunny,guinea,cat,parrot,snake,turtle,chameleon").split(",")
ab = lambda p: np.concatenate([np.abs(p[..., :1]), p[..., 1:]], -1)
def pl(p, pts, ra, rb, k=.02):                                        # a limb through several points
    d = None; n = len(pts) - 1
    for i in range(n): r = lambda t: ra + (rb - ra) * t / n; e = cap(p, pts[i], pts[i + 1], r(i), r(i + 1)); d = e if d is None else join(d, e, k)
    return d
def fur(f, S, n, flow, L, col, ok=None, r=.0011, lift=.45, clumpy=.6, jit=.16):
    p = scatter(S.v, S.f, n, f); p = p[ok(p)] if ok else p; nn = grad(f, p); d = flow(p); d = d - nn * np.einsum("ij,ij->i", d, nn)[:, None]; d = unit(unit(d) + nn * lift + rng.normal(0, jit, p.shape)); ln = (L(p) if callable(L) else np.full(len(p), L)) * rng.uniform(.65, 1.2, len(p)); t = np.linspace(0, 1, 5)[None, :, None]
    pts = p[:, None] - nn[:, None] * .004 + d[:, None] * ln[:, None, None] * t + (A(0, -.2, 0) - nn[:, None] * .15) * ln[:, None, None] * t * t; J, W = Z0(p); return (clump(pts, ln, clumpy), col(p, nn) * rng.uniform(.84, 1.12, (len(p), 1)), J, W, r, nn, ln)
def eye(c, r, look, iris, pupil=.62, slit=False, lid=0x2a1a14):
    look = unit(A(*look)); v, f = sphere((0, 0, 0), (r, r, r), 48, 32, rot(math.pi / 2, 0, 0)); u = unit(v); side = unit(np.cross(A(0, 1, 0), look)); up = np.cross(look, side); g = np.arccos(np.clip(u @ look, -1, 1)); x, y = u @ side, u @ up; k = np.hypot(x * (3.2 if slit else 1), y) if slit else g
    c0 = mix(np.tile(lin(iris), (len(v), 1)), lin(iris) * .35, sm(.55, .95, g)); c0 = mix(c0, lin(0x050304), sm(pupil + .05, pupil - .03, k)); c0 = mix(c0, lin(0x1a100c), sm(.98, 1.05, g)); h = unit(look + side * .28 + up * .42) * r * .96; h2 = unit(look - side * .3 - up * .35) * r * .97; R = np.stack([side, up, look], 1)
    a = np.linspace(0, 2 * np.pi, 40); ring_ = (np.stack([np.cos(a) * r, np.sin(a) * r, 0 * a + r * .30], -1)) @ R.T + A(*c); o = [Part("gloss", v + A(*c), f, c0, Z0), Part("soft", *tube(ring_, r * .10, 6), lin(lid), Z0)]
    for q, s in ((h, .17), (h2, .07)): w, e = sphere((0, 0, 0), (r * s, r * s, r * s * .4), 12, 8); o.append(Part("light", w @ R.T + A(*c) + q, e, A(1, 1, 1), Z0))
    return o
def eyes(x, y, z, r, look, iris, **k): return eye((x, y, z), r, look, iris, **k) + eye((-x, y, z), r, (-look[0], *look[1:]), iris, **k)
def whisk(x, y, z, n=4, l=.2, col=0xf5efe6): return [Part("soft", *tube(A(s * x, y - k * .014, z) + unit(A(s, .22 - k * .17, .35)) * l * u + A(0, -.05, -.08) * u * u, np.linspace(.0016, .0005, 9), 4), lin(col), Z0) for s in (-1, 1) for k in range(n) for u in [np.linspace(0, 1, 9)[:, None]]]
def mouth(f, y, w=.035, col=0x5a3632, r=.0032):
    o = []
    for s in (-1, 1): a = np.linspace(0, np.pi, 12); m = front(f, s * w * (1 - np.cos(a)) / 2, y - np.sin(a) * w * .55); m[:, 2] += .004; o.append(Part("soft", *tube(m, r, 6), lin(col), Z0))
    return o
face_out = lambda c: (lambda p: np.where((p[:, 1:2] > c[1] - .22) & (p[:, 2:] > c[2] - .45), unit(p - A(*c)) + A(0, .1, 0), A(0, -1, .1) + p * A(.6, 0, 0)))
tile = lambda v, h: np.tile(lin(h), (len(v), 1))

def bunny():
    def f(p):
        m = ab(p); d = ell(p, (0, .30, -.04), (.27, .30, .27)); d = join(d, ell(p, (0, .23, .05), (.25, .22, .22)), .06); d = join(d, ell(p, (0, .66, .08), (.205, .195, .20)), .06); d = join(d, ell(m, (.055, .605, .235), (.075, .062, .065)), .05); d = join(d, ell(m, (.12, .61, .15), (.10, .09, .10)), .05)
        d = join(d, ell(m, (.20, .13, .12), (.115, .12, .16)), .05); d = join(d, cap(m, (.095, .25, .20), (.085, .05, .27), .06, .045), .03); d = join(d, ell(m, (.085, .035, .30), (.052, .036, .065)), .02); d = join(d, ell(m, (.215, .035, .27), (.062, .038, .10)), .03); return cut(d, ell(m, (.135, .70, .235), (.055, .055, .05)), .02)
    ER = rot(-.10, 0, -.16)
    def e(p): m = ab(p); q = (m - A(.085, .80, .02)) @ ER; return cut(ell(q, (0, .22, 0), (.078, .25, .04)), ell(q, (0, .22, .045), (.052, .205, .045)), .02)
    def base(v): m = ab(v); c = tile(v, 0xd9a066); c = mix(c, lin(0xfff6ea), sm(.075, .03, m[:, 0] - .05 * sm(.72, .60, v[:, 1])) * (v[:, 2] > .05) * sm(.45, .5, v[:, 1])); c = mix(c, lin(0xfff6ea), sm(.19, .10, np.hypot(m[:, 0], (v[:, 1] - .585) * 1.3)) * (v[:, 2] > .1)); c = mix(c, lin(0xfff6ea), sm(.20, .11, m[:, 0]) * sm(.03, .10, v[:, 2]) * (v[:, 1] < .5)); c = mix(c, lin(0xfff6ea), sm(.10, .05, v[:, 1])); return mix(c, lin(0xb97a45), sm(.09, .05, np.hypot(m[:, 0] - .135, v[:, 1] - .70)) * .6 * (v[:, 2] > .1))
    S = body(f, (-.4, -.03, -.4), (.4, .92, .45), .010, lambda v, n: base(v) * .9); E = body(e, (-.25, .74, -.12), (.25, 1.32, .16), .006, lambda v, n: mix(tile(v, 0xcf9560), lin(0xf0a99c), sm(.0, .02, -e(v + n * 0) + (n[:, 2] > .2) * (((ab(v) - A(.085, .80, .02)) @ ER)[:, 2] > -.004) * (np.abs(((ab(v) - A(.085, .80, .02)) @ ER)[:, 0]) < .055) * .03)))
    P = [S, E, *eyes(.133, .70, .205, .046, (.55, .06, 1), 0x3b1d10, pupil=.8), *whisk(.075, .615, .27)]; z = front(f, 0., .640)[0, 2]; P.append(body(lambda p: join(ell(p, (0, .648, z), (.030, .017, .018)), ell(p, (0, .636, z), (.014, .016, .016)), .012), (-.05, .60, z - .04), (.05, .68, z + .04), .004, 0xe08a8c, "nose")); P += mouth(f, .612)
    ok = lambda p: np.hypot(np.abs(p[:, 0]) - .135, p[:, 1] - .70) + (p[:, 2] < .1) > .05; L = lambda p: .022 + .035 * sm(.10, .28, np.hypot(p[:, 0], p[:, 1] - .64) + (p[:, 2] < .1) * .3)
    return P, [fur(f, S, 230000, face_out((0, .64, .30)), L, lambda p, n: base(p), ok), fur(e, E, 40000, lambda p: np.tile(A(0, 1, 0), (len(p), 1)), .016, lambda p, n: mix(tile(p, 0xd9a066), lin(0xf3b8a8), (n[:, 2] > .55) * .75), r=.0008)], 1.36

def guinea():
    def f(p):
        m = ab(p); d = ell(p, (0, .27, -.14), (.335, .27, .40)); d = join(d, ell(p, (0, .335, .14), (.265, .245, .26)), .10); d = join(d, ell(p, (0, .245, .345), (.125, .10, .10)), .08); d = join(d, ell(m, (.14, .21, .20), (.13, .13, .15)), .06)
        return cut(join(d, ell(m, (.13, .03, .30), (.052, .034, .075)), .03), ell(m, (.165, .37, .33), (.05, .05, .05)), .02)
    def e(p): q = (ab(p) - A(.235, .46, .12)) @ rot(.15, .35, -1.0); return cut(ell(q, (0, .05, 0), (.075, .075, .022)), ell(q, (0, .05, .03), (.055, .055, .03)), .012)
    def base(v): x = v[:, 0] + .025 * np.sin(v[:, 1] * 17); c = mix(tile(v, 0xc8702c), lin(0x2f211c), sm(-.01, .01, x) * 1.); c = mix(c, lin(0xfff5e6), sm(.075, .055, np.abs(x) + .10 * sm(.36, .60, v[:, 1]) * (v[:, 2] > 0) - .06 * sm(.33, .20, v[:, 1]))); z = v[:, 2] + .03 * np.sin(v[:, 0] * 19); c = mix(c, lin(0xfff5e6), sm(-.02, -.05, z) * sm(-.24, -.20, z)); return mix(c, lin(0xf0b9a8), sm(.055, .03, v[:, 1]))
    S = body(f, (-.42, -.03, -.6), (.42, .66, .5), .010, lambda v, n: base(v) * .9); E = body(e, (-.42, .38, -.02), (.42, .62, .26), .005, lambda v, n: mix(tile(v, 0x9c6a58), lin(0x4a322c), (v[:, 0] > 0) * .8))
    P = [S, E, *eyes(.165, .375, .305, .042, (.6, .05, 1), 0x2a130b, pupil=.85), *whisk(.08, .25, .41)]; z = front(f, 0., .285)[0, 2]; P.append(body(lambda p: join(ell(p, (0, .292, z), (.034, .018, .016)), ell(p, (0, .278, z), (.016, .018, .015)), .012), (-.06, .24, z - .04), (.06, .33, z + .04), .004, 0xd98f86, "nose")); P += mouth(f, .252, .03)
    def flow(p): q = p - A(0, .33, .30); fc = p[:, 2] > .05; return np.where(fc[:, None], unit(q) + A(0, .12, 0), A(0, -.55, -.5) + p * A(1, 0, 0) + .35 * np.stack([np.sin(p[:, 1] * 15), 0 * p[:, 0], np.sin(p[:, 0] * 14)], -1))
    ok = lambda p: (np.hypot(np.abs(p[:, 0]) - .165, p[:, 1] - .37) + (p[:, 2] < .1) > .046) & (p[:, 1] > .045); L = lambda p: .025 + .075 * sm(.08, .28, np.hypot(p[:, 0], p[:, 1] - .29) + (p[:, 2] < .05) * .3)
    return P, [fur(f, S, 230000, flow, L, lambda p, n: base(p), ok)], .92

def cat():
    def f(p):
        m = ab(p); d = ell(p, (0, .30, -.06), (.245, .31, .25)); d = join(d, ell(p, (0, .42, .03), (.19, .20, .17)), .08); d = join(d, ell(p, (0, .755, .06), (.235, .195, .195)), .05); d = join(d, ell(m, (.045, .685, .225), (.065, .048, .050)), .035); d = join(d, ell(m, (.13, .70, .12), (.10, .09, .10)), .05); d = join(d, ell(p, (0, .645, .20), (.045, .03, .04)), .03)
        d = join(d, cap(m, (.085, .33, .10), (.080, .06, .19), .068, .050), .04); d = join(d, ell(m, (.080, .037, .225), (.060, .040, .070)), .02); d = join(d, ell(m, (.205, .13, .03), (.105, .13, .17)), .05); d = join(d, ell(m, (.215, .035, .17), (.062, .036, .085)), .03)
        t = pl(p, [(.10, .06, -.25), (.33, .06, -.16), (.38, .08, .04), (.31, .06, .20)], .050, .040); return cut(join(d, t, .02), ell(m, (.098, .765, .245), (.052, .052, .05)), .02)
    def e(p):
        q = ab(p) - A(.145, .875, .04); q = q @ rot(-.05, .25, -.22); y = q[..., 1]; r = .088 * np.clip(1 - y / .185, 0, 1); d = np.maximum(np.hypot(q[..., 0], q[..., 2] * 1.7) - r, -y - .06) * .6; h = np.hypot(q[..., 0], (q[..., 2] - .035) * 1.4) - r * .80; return cut(d, h * .6, .008)
    def base(v):
        c = tile(v, 0xe8913a); t = np.arctan2(v[:, 0], v[:, 2] + .02); s = np.sin(v[:, 1] * 52 + 2.2 * np.cos(t * 2) + .7 * np.sin(v[:, 0] * 23)); hd = v[:, 1] > .62; c = mix(c, lin(0xb4551a), sm(.35, .75, s) * (~hd) * sm(.10, .16, np.abs(v[:, 0]) + (v[:, 2] < 0) * .2)); c = mix(c, lin(0xb4551a), hd * sm(.3, .8, np.sin(v[:, 0] * 88 + np.pi / 2)) * sm(.80, .86, v[:, 1]) * (np.abs(v[:, 0]) < .10)); c = mix(c, lin(0xb4551a), hd * sm(.35, .8, np.sin(v[:, 1] * 80 + np.abs(v[:, 0]) * 14)) * sm(.15, .19, np.abs(v[:, 0])))
        c = mix(c, lin(0xfff4e4), sm(.12, .07, np.hypot(v[:, 0], (v[:, 1] - .67) * 1.5)) * (v[:, 2] > .1)); c = mix(c, lin(0xfff4e4), sm(.13, .07, np.abs(v[:, 0])) * (v[:, 2] > .05) * sm(.14, .24, v[:, 1]) * (~hd)); return mix(c, lin(0xfff4e4), sm(.085, .06, v[:, 1]) * (v[:, 2] > .1))
    S = body(f, (-.46, -.03, -.36), (.48, 1.0, .36), .010, lambda v, n: base(v) * .9); E = body(e, (-.30, .80, -.08), (.30, 1.10, .16), .006, lambda v, n: mix(tile(v, 0xdf8836), lin(0xf3b3a2), (n[:, 2] > .15) * sm(.012, .03, -(np.hypot(((ab(v) - A(.145, .875, .04)) @ rot(-.05, .25, -.22))[:, 0], 0) - .075 * np.clip(1 - (v[:, 1] - .875) / .185, 0, 1)))))
    P = [S, E, *eyes(.098, .765, .205, .049, (.22, .02, 1), 0x9ccf4a, pupil=.62), *whisk(.07, .69, .26, l=.24)]; z = front(f, 0., .715)[0, 2]; P.append(body(lambda p: join(ell(p, (0, .722, z), (.024, .013, .014)), ell(p, (0, .712, z), (.011, .013, .013)), .01), (-.04, .69, z - .03), (.04, .75, z + .03), .0035, 0xd9797a, "nose")); P += mouth(f, .690, .036)
    ok = lambda p: np.hypot(np.abs(p[:, 0]) - .098, p[:, 1] - .765) + (p[:, 2] < .1) > .050; L = lambda p: .015 + .034 * sm(.08, .24, np.hypot(p[:, 0], p[:, 1] - .72) + (p[:, 2] < .1) * .3)
    return P, [fur(f, S, 260000, face_out((0, .71, .28)), L, lambda p, n: base(p), ok, r=.0010), fur(e, E, 26000, lambda p: np.tile(A(0, 1, 0), (len(p), 1)), .016, lambda p, n: mix(tile(p, 0xe8913a), lin(0xffe0cc), (n[:, 2] > .4) * .5), r=.0008)], 1.14

def parrot():
    def f(p): m = ab(p); d = ell(p, (0, .44, -.02), (.20, .30, .19)); d = join(d, ell(p, (0, .82, .02), (.165, .165, .165)), .12); d = join(d, ell(m, (.205, .43, -.06), (.055, .27, .15)), .02); d = join(d, pl(p, [(0, .25, -.10), (0, .04, -.22)], .10, .05), .06); return cut(d, ell(m, (.105, .845, .15), (.035, .035, .04)), .015)
    def base(v):
        m = np.abs(v[:, 0]); c = tile(v, 0xd8202a); w = sm(.175, .19, m) * sm(.72, .66, v[:, 1]); y = v[:, 1] + .02 * np.sin(v[:, 2] * 40); c = mix(c, mix(mix(tile(v, 0xd8202a), lin(0xffc21f), sm(.60, .56, y)), lin(0x1f6fd0), sm(.42, .38, y)), w); c = mix(c, lin(0x1f6fd0), sm(.18, .12, v[:, 1]))
        return mix(c, lin(0xfff6ee), sm(.085, .07, np.hypot(m - .095, (v[:, 1] - .82) * .9)) * (v[:, 2] > .06))
    S = body(f, (-.32, -.03, -.32), (.32, 1.02, .24), .009, lambda v, n: base(v) * .85)
    up = body(lambda p: cut(np.maximum(join(pl(p, [(0, .835, .13), (0, .83, .235), (0, .76, .285), (0, .69, .270)], .070, .012, .03), ell(p, (0, .80, .16), (.060, .065, .07)), .03), np.abs(p[..., 0]) - .055), ell(p, (0, .70, .17), (.2, .055, .065)), .01), (-.09, .64, .02), (.09, .94, .34), .006, lambda v, n: mix(tile(v, 0xf6e7c8), lin(0x2a211f), sm(.74, .69, v[:, 1])), "nose"); lo = body(lambda p: ell(p, (0, .715, .165), (.042, .045, .055)), (-.07, .65, .08), (.07, .78, .24), .006, 0x2a211f, "nose")
    P = [S, up, lo, *eyes(.108, .845, .118, .036, (.75, .03, 1), 0xf2d44a, pupil=.6)]
    for s in (-1, 1):
        for k in (-1, 0, 1): P.append(rod([(s * .085 + k * .026, .13, .06), (s * .085 + k * .032, .055, .15), (s * .085 + k * .036, .03, .19), (s * .085 + k * .036, -.005, .185)], np.linspace(.019, .009, 14), 0x5b5150, "nose", 8, 14))
        for k in range(3): m = np.linspace(-.05, .05, 12); y = .855 - k * .022; q = front(f, s * (.085 + .0 * m) + m * .5, np.full(12, y - .03)); q[:, 2] += .012; P.append(Part("soft", *tube(q, .0022, 4), lin(0xc22a30), Z0))
    def ok(p): return ~((np.hypot(np.abs(p[:, 0]) - .095, p[:, 1] - .82) < .078) & (p[:, 2] > .06))
    return P, [fur(f, S, 120000, lambda p: np.tile(A(0, -1, -.12), (len(p), 1)), lambda p: .030 + .055 * sm(.75, .45, p[:, 1]), lambda p, n: base(p), ok, r=.0034, lift=.16, clumpy=.95, jit=.07)], 1.06

def snake():
    t = np.linspace(0, 1, 260); a = t * 2 * np.pi * 2.45 + .5; R = .36 - .11 * t; path = np.stack([R * np.cos(a), .085 + .27 * t, R * np.sin(a) * .85 - .03], -1); end = path[-1]; tx = path[-1] - path[-2]; neck = spline([end, end + unit(tx) * .12 + A(0, .02, 0), (-.05, .52, .10), (.0, .66, .16), (0, .74, .24)], 70); P0 = np.vstack([path, neck[1:]]); s = np.linspace(0, 1, len(P0)); rad = .092 * sm(-.02, .30, s) * (1 - .52 * sm(.70, .93, s)) + .004
    v, f = tube(P0, rad, 40); k = np.repeat(np.arange(len(P0)), 40); ang = np.tile(np.arange(40) / 40 * 2 * np.pi, len(P0)); T = np.gradient(P0, axis=0); T = unit(T); U = unit(np.cross(T, A(.13, .2, 1))); W = np.cross(T, U); nn = np.cos(ang)[:, None] * U[k] + np.sin(ang)[:, None] * W[k]; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P0, axis=0), axis=1))])[k]
    pat = np.sin(L * 27 + 1.1 * np.sin(L * 9)) + .55 * np.cos(ang * 2) + .35 * np.sin(L * 61 + ang * 3); c = mix(tile(v, 0x3b2413), lin(0xd9a24a), sm(.0, .25, pat)); c = mix(c, lin(0xf3d79a), sm(.7, 1.3, pat) * .6); c = mix(c, lin(0xfaeed2), sm(-.35, -.75, nn[:, 1])); sc = .5 + .5 * np.sin(L * 330 + (np.arange(40) % 2)[np.tile(np.arange(40), len(P0))] * np.pi); c = c * (.82 + .22 * sc)[:, None]
    hd = lambda p: cut(join(join(ell(p, (0, .755, .25), (.098, .066, .115)), ell(p, (0, .742, .335), (.072, .046, .075)), .04), ell(ab(p), (.055, .785, .29), (.035, .03, .045)), .02), np.maximum(np.abs(p[..., 1] - .732 - .10 * np.abs(p[..., 0]) ** 1.2) - .002, .22 - p[..., 2]), .008)
    H_ = body(hd, (-.16, .64, .08), (.16, .86, .46), .006, lambda v, n: mix(mix(tile(v, 0xd9a24a), lin(0x3b2413), sm(.018, .034, np.abs(np.abs(v[:, 0]) - .062) * -1 + .05) * sm(.735, .75, v[:, 1]) * .92), lin(0xfaeed2), sm(.742, .730, v[:, 1])), "nose")
    tg = [rod([(0, .728, .40), (0, .722, .46), (s * .012, .722, .485), (s * .026, .728, .505)], .0045, 0xe0304a, "nose", 6, 16) for s in (-1, 1)]; no = [rod([(s * .024, .757, .395), (s * .027, .757, .403)], .006, 0x1c100a, "soft", 8) for s in (-1, 1)]
    return [Part("nose", v, f, c, Z0), H_, *tg, *no, *eyes(.078, .778, .315, .027, (.8, .05, 1), 0xd98a2a, pupil=.55)], [], .94

def turtle():
    c0 = A(0, .30, -.10); pts = [A(0, 1, 0)] + [unit(A(math.sin(a) * .72, .70, math.cos(a) * .72)) for a in np.arange(6) / 6 * 2 * np.pi] + [unit(A(math.sin(a), .22, math.cos(a))) for a in (np.arange(12) + .5) / 12 * 2 * np.pi]; pts = np.array(pts)
    def cell(p): u = unit((p - c0) / A(.42, .33, .42)); g = np.sort(np.arccos(np.clip(u @ pts.T, -1, 1)), -1); return g[..., 1] - g[..., 0], g[..., 0]
    def sh(p): e, i = cell(p); d = np.maximum(ell(p, (0, .26, -.10), (.41, .36, .42)), .20 - p[..., 1]); d = join(d, ell(p, (0, .20, -.10), (.445, .055, .455)), .02); return d + (.022 * np.exp(-(e / .045) ** 2) - .012 * sm(.25, .0, i)) * (p[..., 1] > .235)
    def sc(v, n): e, i = cell(v); c = mix(tile(v, 0x9a6a34), lin(0x4c3219), sm(.10, .28, i + .05 * np.sin(i * 90))); c = mix(c, lin(0xd3a557), sm(.10, .03, i) * .8); c = mix(c, lin(0x2c1c10), sm(.055, .02, e)); return mix(c, mix(tile(v, 0xb98944), lin(0x5a3c1e), sm(.2, .6, np.sin(np.arctan2(v[:, 0], v[:, 2] + .1) * 22))), sm(.245, .23, v[:, 1]))
    def bd(p):
        m = ab(p); d = ell(p, (0, .19, -.10), (.36, .10, .38)); d = join(d, cap(p, (0, .23, .18), (0, .42, .38), .085, .075), .05); d = join(d, ell(p, (0, .475, .41), (.125, .115, .125)), .05); d = join(d, ell(p, (0, .445, .48), (.095, .070, .070)), .04); d = join(d, cap(m, (.27, .17, .14), (.31, .05, .22), .080, .072), .03); d = join(d, cap(m, (.27, .15, -.36), (.31, .05, -.40), .075, .07), .03); s = np.abs(p[..., 0]); g = np.hypot(p[..., 1] - (.418 + 2.2 * s ** 2), np.maximum(0, s - .085)) - .003
        d = np.where((p[..., 2] > .3) & (p[..., 1] > .36) & (p[..., 1] < .50), cut(d, np.maximum(g, np.abs(d) - .012), .012), d); return np.maximum(cut(d, ell(m, (.085, .50, .50), (.034, .034, .04)), .015), -p[..., 1])
    def bc(v, n): c = mix(tile(v, 0x8aa84e), lin(0x5d7a34), sm(.0, .6, noise(v, 42))); c = mix(c, lin(0xdfe08c), sm(.40, .33, v[:, 1]) * sm(.25, .33, v[:, 2]) * .55); return mix(c, lin(0xe89a7a), .45 * sm(.05, .02, np.hypot(np.abs(v[:, 0]) - .095, v[:, 1] - .445)) * (v[:, 2] > .35))
    P = [body(sh, (-.48, .1, -.6), (.48, .7, .40), .009, sc, "nose"), body(bd, (-.44, -.02, -.52), (.44, .64, .60), .008, bc), *eyes(.085, .500, .470, .034, (.55, .05, 1), 0x3a2412, pupil=.7, lid=0x4a6028)]
    for s in (-1, 1):
        for z, w in ((.285, 1), (-.33, 1)):
            for k in (-1, 0, 1): q, g = sphere((s * .315 + k * .036, .018, z + .0 - abs(k) * .008), (.015, .016, .020), 10, 8); P.append(Part("nose", q, g, lin(0xe9dcc0), Z0))
    return P, [], .98

def chameleon():
    YW = rot(0, -.95, 0)                                              # it sits on its branch, three quarters on
    def f0(p):
        m = p.copy(); m[..., 0] = np.abs(m[..., 0]); d = ell(p, (0, .50, -.05), (.115, .185, .30)); d = join(d, ell(p, (0, .60, .30), (.105, .115, .165)), .07); d = join(d, pl(p, [(0, .66, .25), (0, .80, .14)], .070, .022), .05); d = join(d, ell(p, (0, .555, .42), (.070, .055, .09)), .05); d = join(d, ell(m, (.092, .615, .345), (.062, .062, .062)), .012)
        a = np.linspace(0, 1, 26); th = a * 4.6 * np.pi / 2 + .3; r = .175 * (1 - .78 * a); tl = np.stack([0 * a + .0, .27 - r * np.cos(th) * 1.0 + .0, -.40 - r * np.sin(th)], -1); d = join(d, pl(p, [(0, .47, -.28), (0, .40, -.42), tuple(tl[0] * A(1, 1, 1))], .080, .046), .04)
        for i in range(25): d = np.minimum(d, cap(p, tl[i], tl[i + 1], .046 - .026 * a[i], .046 - .026 * a[i + 1]))
        for z0, z1 in ((.13, .20), (-.18, -.13)): d = join(d, cap(m, (.07, .44, z0), (.15, .32, (z0 + z1) / 2 + .03), .045, .032), .03); d = join(d, cap(m, (.15, .32, (z0 + z1) / 2 + .03), (.05, .235, z1), .032, .034), .02)
        s = np.abs(p[..., 0]); g = np.maximum(np.abs(p[..., 1] - .545 - .25 * np.maximum(0, .42 - p[..., 2]) ** 1.4) - .003, .27 - p[..., 2]); d = np.where((p[..., 2] > .24) & (p[..., 1] > .48) & (p[..., 1] < .66), cut(d, np.maximum(g, np.abs(d) - .012), .010), d); cr = np.abs(p[..., 0]) + .5 * np.abs(p[..., 1] - .66 + .9 * (p[..., 2] + .05) ** 2); return d - .0035 * np.maximum(0, np.sin(p[..., 1] * 150) * np.sin(p[..., 2] * 150)) - .012 * np.maximum(0, np.sin(p[..., 2] * 70)) * np.exp(-(cr / .03) ** 2)
    def col(v, n): c = mix(tile(v, 0x57b83a), lin(0x2f8a34), sm(-.2, .6, noise(v, 14))); b = np.sin(v[:, 2] * 30 + v[:, 1] * 7); bdy = (v[:, 2] < .16) * (v[:, 2] > -.36) * (v[:, 1] > .33); c = mix(c, lin(0x1f7f8c), sm(.35, .8, b) * bdy * .85); c = mix(c, lin(0xf2c93a), sm(.05, .02, np.abs(v[:, 1] - .50)) * sm(-.1, .5, np.sin(v[:, 2] * 45)) * bdy); c = mix(c, lin(0xf2c93a), sm(.4, .9, np.sin(v[:, 2] * 40 + v[:, 1] * 40)) * (v[:, 1] < .36) * .55); c = mix(c, lin(0xef7d35), .8 * sm(.07, .045, np.hypot(v[:, 1] - .615, v[:, 2] - .345)) * (np.abs(v[:, 0]) > .10) * (.5 + .5 * np.sin(np.arctan2(v[:, 1] - .615, v[:, 2] - .345) * 10))); return c
    P = [body(f0, (-.24, .02, -.68), (.24, .88, .54), .0075, col, "nose")]
    for s in (-1, 1): P += [q for q in eye((s * .134, .620, .358), .024, (s * 1, .05, .45), 0xe9b23a, pupil=.75)]
    P.append(rod([(0, .185, -.75), (.01, .20, -.3), (0, .195, .15), (.01, .17, .62)], np.linspace(.050, .040, 40), 0x7a5230, "soft", 14, 40)); lf = lambda x, z, a: body(lambda p: np.maximum(ell((p - A(x, .26, z)) @ rot(.5, a, .3), (0, 0, .07), (.045, .012, .10)), -1), (x - .16, .1, z - .16), (x + .16, .42, z + .16), .007, 0x3f9a45); P += [lf(.02, .56, .6), lf(-.02, .52, -1.2), lf(.03, -.62, 2.4)]
    for q in P: q.v = q.v @ YW.T; q.n = q.n @ YW.T
    return P, [], .98

if __name__ == "__main__":
    for w in WHO: P, H, span = globals()[w](); pictures(w, ["pet"], (P, H), span); print("PET", w)
