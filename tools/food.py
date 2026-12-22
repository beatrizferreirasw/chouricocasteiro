"""food.py — the lángos stall rendered in Blender, for langos/langos.js.

  blender -b --factory-startup -P tools/food.py -- OUT dough|toppings|icons|kitchen|stall [samples=64]

dough     dough-0..4 (raw to burnt, on the plate) and fry-0..4 (the same dough seen low, in the pot)
toppings  top-<name>: one see-through layer each, with its shadow, that fits exactly on dough-*
icons     ico-<name> for the ingredient buttons          kitchen  pot, plate and till          stall  back wall, awning and counter
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from art import *
from art import MESH, MATS
C = bpy.context
def put(name, V, F, col=None, rough=.6, smooth=True, coat=0., sss=0., alpha=1.):
    me = D.meshes.new(name); me.from_pydata([tuple(v) for v in V], [], [tuple(map(int, f)) for f in F]); me.validate(); b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()
    m = D.materials.new(name); m.use_nodes = True; N, K = m.node_tree.nodes, m.node_tree.links; p = N["Principled BSDF"]; p.inputs["Roughness"].default_value = rough; p.inputs["Coat Weight"].default_value = coat; p.inputs["Coat Roughness"].default_value = .15; p.inputs["Alpha"].default_value = alpha
    if sss: p.inputs["Subsurface Weight"].default_value = sss; p.inputs["Subsurface Radius"].default_value = (.12, .06, .03); p.inputs["Subsurface Scale"].default_value = .5
    if np.ndim(col) == 2: a = me.color_attributes.new("c", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.concatenate([col, np.ones((len(col), 1))], 1).astype(np.float32).ravel()); q = N.new("ShaderNodeVertexColor"); q.layer_name = "c"; K.new(q.outputs[0], p.inputs["Base Color"])
    else: p.inputs["Base Color"].default_value = (*lin(col), 1)
    me.materials.append(m); me.polygons.foreach_set("use_smooth", [smooth] * len(me.polygons)); o = D.objects.new(name, me); C.scene.collection.objects.link(o); return o
L3 = lambda h: np.array(lin(h)); mixc = lambda a, b, k: a + (b - a) * np.clip(k, 0, 1)[:, None]; sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
class Bag:                                       # many small pieces in one mesh
    def __init__(s): s.V, s.F, s.C, s.n = [], [], [], 0
    def add(s, V, F, c): V = np.asarray(V, float); s.V.append(V); s.F += [tuple(i + s.n for i in f) for f in F]; s.C.append(np.tile(L3(c), (len(V), 1)) if np.ndim(c) == 0 else c); s.n += len(V)
    def put(s, name, **k): return put(name, np.concatenate(s.V), s.F, np.concatenate(s.C), **k)
def tubeq(P, r, sides=8):
    P = np.array(P, float); r = np.broadcast_to(r, len(P)); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; U = np.cross(T, [.13, .21, 1.]); U /= np.linalg.norm(U, axis=1)[:, None] + 1e-9; W = np.cross(T, U); a = np.arange(sides) / sides * 2 * np.pi; V = (P[:, None] + r[:, None, None] * (np.cos(a)[None, :, None] * U[:, None] + np.sin(a)[None, :, None] * W[:, None])).reshape(-1, 3); n = len(P)
    return V, [(i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k) for i in range(n - 1) for k in range(sides)] + [tuple(range(sides)), tuple(range((n - 1) * sides, n * sides))]
def ballq(c, r, n=16, m=10, R=None):
    r = np.broadcast_to(r, 3); t = np.linspace(0, np.pi, m); V = np.array([[math.sin(a) * math.cos(2 * math.pi * k / n), math.sin(a) * math.sin(2 * math.pi * k / n), math.cos(a)] for a in t for k in range(n)]) * r; V = V @ R.T if R is not None else V; return V + np.array(c), [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(m - 1) for k in range(n)]
def polar(R, H, n=160, m=70, thick=.05):         # a disc with height H(x, y); R(angle) is its outline
    a = np.arange(n) / n * 2 * np.pi; k = np.linspace(0, 1, m); K, A_ = np.meshgrid(k, a, indexing="ij"); r = R(A_); x, y = K * r * np.cos(A_), K * r * np.sin(A_); z = H(x, y, K); V = np.concatenate([np.stack([x, y, z], -1).reshape(-1, 3), np.stack([x, y, np.minimum(z - .002, -thick * np.sqrt(np.maximum(0, 1 - K ** 8)))], -1).reshape(-1, 3)]); q = n * m
    F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n)]; return V, F + [tuple(i + q for i in f[::-1]) for f in F] + [((m - 1) * n + j, (m - 1) * n + (j + 1) % n, q + (m - 1) * n + (j + 1) % n, q + (m - 1) * n + j) for j in range(n)], K.ravel()
rg = np.random.default_rng(11); BUB = [(math.cos(t) * d, math.sin(t) * d, r) for t, d, r in zip(rg.random(26) * 6.283, np.sqrt(rg.random(26)) * .88, rg.uniform(.05, .13, 26))]
edge = lambda a: 1 + .05 * np.sin(3 * a + .6) + .035 * np.sin(5 * a + 2) + .018 * np.sin(9 * a)
wob = lambda x, y, k: (np.sin(x * k + 1.3 * np.sin(y * k * .9)) + np.sin(y * k * 1.1 + 1.7 * np.sin(x * k * .7 + 2))) / 2
def top(x, y, K=None):                           # height of the fried dough
    if K is None: K = np.hypot(x, y) / edge(np.arctan2(y, x))
    z = .10 + .13 * np.exp(-((K - .84) / .11) ** 2) + .022 * wob(x, y, 9) + .008 * wob(x, y, 24)
    for bx, by, r in BUB: d2 = ((x - bx) ** 2 + (y - by) ** 2) / r ** 2; z = z + r * .62 * np.maximum(0, 1 - d2) ** .8
    return z * np.sqrt(np.maximum(0, 1 - K ** 10))
STAGE = [(0xf6e6c2, 0xeed9ac, 0xf9edd0), (0xf0cb80, 0xd9a24c, 0xf6dc9c), (0xeaa838, 0xc2701a, 0xf6c768), (0xa85f22, 0x6e3812, 0xc07a34), (0x3a2416, 0x1c100a, 0x54341e)]
def dough(k):
    V, F, K = polar(edge, top); n = len(K); x, y = V[:, 0], V[:, 1]; K = np.concatenate([K, K]); b, rim, hi = map(L3, STAGE[k]); c = np.tile(b, (2 * n, 1)); c = mixc(c, rim, np.exp(-((K - .84) / .12) ** 2) * .85); bub = np.zeros(2 * n)
    for bx, by, r in BUB: d = np.hypot(x - bx, y - by) / r; bub = np.maximum(bub, sst(1.0, .35, d)); c = mixc(c, hi, .5 * np.exp(-((d - 1.05) / .16) ** 2))
    c = mixc(c, rim, bub * .55 + .22 * sst(.1, .8, wob(x, y, 15)) + .18 * sst(.2, .8, wob(x + 3, y, 33))); return put("dough", V, F, c, rough=.56 if k else .8, coat=.10 * (k > 0), sss=.12)
def studio(el, dist, aim=(0, 0, .02), ortho=2.27, warm=1.):
    e = math.radians(el); camera((0, -dist * math.cos(e), aim[2] + dist * math.sin(e)), aim, ortho); C.scene.render.film_transparent = True; world((.85, .9, 1.), .55 * warm); light("AREA", (-2.6, 1.6, 4.2), (0, 0, 0), 190 * warm, (1., .94, .84), 1.6); light("AREA", (3.2, -2.6, 2.4), (0, 0, 0), 46 * warm, (1., .82, .6), 2.5); light("AREA", (0, 3.6, 1.2), (0, 0, .1), 45 * warm, (.8, .88, 1.), 2.)
PLATE_EL = 46.7
def spots(n, pad, sep=0., seed=1):
    q = np.random.default_rng(seed); P = []
    for _ in range(n * 60):
        a, d = q.random() * 6.283, math.sqrt(q.random()) * (.80 - pad); p = (math.cos(a) * d, math.sin(a) * d)
        if all(math.dist(p, o) > sep for o in P): P.append(p)
        if len(P) == n: break
    return P
def drape(V, x, y, lift=0.): V = np.array(V, float); V[:, 0] += x; V[:, 1] += y; V[:, 2] += np.median(top(V[:, 0], V[:, 1])) + lift; return V
def tilt(rx, ry, rz): a = [np.array(m) for m in ([[1, 0, 0], [0, math.cos(rx), -math.sin(rx)], [0, math.sin(rx), math.cos(rx)]], [[math.cos(ry), 0, math.sin(ry)], [0, 1, 0], [-math.sin(ry), 0, math.cos(ry)]], [[math.cos(rz), -math.sin(rz), 0], [math.sin(rz), math.cos(rz), 0], [0, 0, 1]])]; return a[2] @ a[1] @ a[0]
def shred(B, x, y, z, q, s=1., flat=False):
    a, l = q.random() * 6.283, q.uniform(.07, .15) * s; c = q.uniform(-.05, .05) * s; h = q.uniform(.01, .05) * s; d = np.array([math.cos(a), math.sin(a), 0]); e = np.array([-d[1], d[0], 0]); t = np.linspace(-1, 1, 7); P = np.array([x, y, z]) + t[:, None] * d * l + (1 - t ** 2)[:, None] * (e * c + np.array([0, 0, h])); B.add(*tubeq(P, .0125 * s, 6), [0xffcf33, 0xf8bb1c, 0xffe07a, 0xffd850][int(q.integers(4))])
def ham(B, x, y, z, s, q, R=None):
    n = 13; u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n)); ph = q.random() * 6; r = np.hypot(u, v); k = np.maximum(np.abs(u), np.abs(v)) / np.maximum(r, 1e-6); X, Y = u * np.minimum(1, k * 1.15), v * np.minimum(1, k * 1.15); Z = .20 * np.sin(u * 2.6 + ph) + .10 * np.sin(v * 3.4 + ph * 2); V = np.stack([X, Y, Z], -1).reshape(-1, 3) * s; R = R if R is not None else tilt(q.uniform(-.25, .25), q.uniform(-.25, .25), q.random() * 6.28); c = np.tile(L3(0xf08a9a), (n * n, 1)); c = mixc(c, L3(0xffd3d3), .7 * sst(.25, .8, wob(u.ravel() + ph, v.ravel(), 4))); c = mixc(c, L3(0xc4485c), sst(.84, 1, np.maximum(np.abs(u), np.abs(v)).ravel())); F = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(n - 1) for j in range(n - 1)]; V = V @ R.T; W = np.concatenate([V, V - R[:, 2] * .018]); B.add(W + np.array([x, y, z]), F + [tuple(i + n * n for i in f[::-1]) for f in F], np.concatenate([c, c * .85]))
def coin(B, x, y, z, r, h, q, R=None):           # a slice of sausage
    n, m = 28, 9; V, c = [], []; fat = [(q.uniform(-.8, .8), q.uniform(-.8, .8), q.uniform(.07, .17)) for _ in range(20)]; R = R if R is not None else tilt(q.uniform(-.22, .22), q.uniform(-.22, .22), 0)
    for i in range(m):
        for k in range(n): a = 2 * math.pi * k / n; t = i / (m - 2) if i < m - 1 else 1.; X, Y = t * math.cos(a), t * math.sin(a); V.append((X * r, Y * r, h * (1 - .25 * max(0, t - .8) * 5 * .3) if i < m - 1 else 0)); col = L3(0xb5331c); [col := L3(0xf3c9b4) for fx, fy, fr in fat if math.hypot(X - fx, Y - fy) < fr]; c.append(L3(0x6a1a0e) if t > .93 else col)
    B.add(np.array(V) @ R.T + np.array([x, y, z]), [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(m - 1) for k in range(n)], np.array(c))
def ring(B, x, y, z, rx, ry, R, t=.022): a = np.linspace(0, 2 * np.pi, 30); P = np.stack([rx * np.cos(a), ry * np.sin(a), 0 * a], -1); B.add(*[f if i else f @ R.T + np.array([x, y, z]) for i, f in enumerate(tubeq(P, t, 8))], 0x8c2a80); B.add(*[f if i else f @ R.T + np.array([x, y, z + .010]) for i, f in enumerate(tubeq(P * .93, t * .72, 8))], 0xf2d3ef)
def cream(cx, cy, z, R, h, name="cream"):
    ed_ = lambda a: R * (1 + .13 * np.sin(3 * a + 1) + .08 * np.sin(5 * a + .3)); hf = lambda x, y, K: h * np.maximum(0, 1 - K ** 3.2) ** .6 * (1 + .26 * np.sin(np.hypot(x, y) / R * 11 - np.arctan2(y, x)) * (1 - K)); V, F, K = polar(ed_, hf, 120, 50, .03); V[:, 0] += cx; V[:, 1] += cy; V[:, 2] += (top(V[:, 0], V[:, 1]) * .5 + .06 if z is None else z); return put(name, V, F, 0xfffaf0, rough=.28, coat=.3, sss=.2)
def bits(B, P, z, s, cols, q):
    for x, y in P: r = s * q.uniform(.6, 1.2); R = tilt(*(q.random(3) * 6)); V = np.array([(a, b, c) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]) * np.array([r, r * .8, r * .6]); B.add(V @ R.T + np.array([x, y, (float(top(np.array(x), np.array(y))) if z is None else z) + r * .5]), [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], cols[int(q.integers(len(cols)))])
def topping(k):
    q = np.random.default_rng(len(k) * 7 + 3); B = Bag()
    if k == "tejfol": return cream(.0, .02, None, .60, .13)
    if k == "sajt": [shred(B, x, y, float(top(np.array(x), np.array(y))) + q.uniform(.02, .11), q, 1.6) for x, y in spots(270, .06, seed=4)]; return B.put(k, rough=.5, coat=.1, sss=.25)
    if k == "fokhagyma": bits(B, spots(110, .0, seed=5), None, .026, [0xfff6da, 0xf4e6bc, 0xfffdf2], q); bits(B, spots(70, .0, seed=6), None, .020, [0x3f8f3a, 0x2f7430, 0x62ad4a], q); return B.put(k, smooth=False, rough=.4, coat=.4)
    if k == "sonka": [ham(B, x, y, float(top(np.array(x), np.array(y))) + .07, .17, q) for x, y in spots(9, .12, .36, 8)]; return B.put(k, rough=.35, coat=.35, sss=.15)
    if k == "hagyma": [ring(B, x, y, float(top(np.array(x), np.array(y))) + .06, r := q.uniform(.12, .19), r * q.uniform(.7, 1), tilt(q.uniform(-.3, .3), q.uniform(-.3, .3), q.random() * 6)) for x, y in spots(11, .12, .28, 9)]; return B.put(k, rough=.3, coat=.4)
    if k == "kolbasz": [coin(B, x, y, float(top(np.array(x), np.array(y))) + .03, .145, .05, q) for x, y in spots(9, .12, .36, 12)]; return B.put(k, rough=.32, coat=.5)
    bits(B, spots(800, -.02, seed=13), None, .0095, [0xe8301c, 0xd4200f, 0xf5562a], q); return B.put(k, smooth=False, rough=.8)
KEYS = ["fokhagyma", "tejfol", "sajt", "sonka", "hagyma", "kolbasz", "paprika"]

# ------------------------------------------------------------------ ingredient buttons
def bowl(col, stripe):
    prof = [(.30, 0), (.34, .03), (.55, .16), (.74, .36), (.82, .52), (.84, .55), (.80, .56), (.72, .40), (.5, .2), (0, .14)]; n = 72; V, F, c = [], [], []
    P = []
    for (a, b), (a2, b2) in zip(prof, prof[1:]): P += [(a + (a2 - a) * t / 5, b + (b2 - b) * t / 5) for t in range(5)]
    P.append(prof[-1])
    for i, (r, z) in enumerate(P):
        for k in range(n):
            a = 2 * math.pi * k / n; V.append((r * math.cos(a), r * math.sin(a), z)); q = L3(0xfbfcff)
            if i < 25 and .40 < z < .47: q = L3(col)
            if i < 25 and .20 < z < .35 and math.hypot((k % 9 - 4) / 3.2, (z - .28) / .055) < 1: q = L3(stripe)
            c.append(q)
    put("bowl", V, [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(P) - 1) for k in range(n)], np.array(c), rough=.15, coat=.6)
def board(): mat("board", 0xb8793f, .5, bump=.3, scale=3, vary=.3); box("board", 0, -.09, 1.9, .10, -.62, .62); flush(.03)
def icon(k):
    q = np.random.default_rng(5); B = Bag()
    if k in ("fokhagyma", "tejfol", "sonka", "paprika"): bowl(*{"fokhagyma": (0x2f5fae, 0xd7263d), "tejfol": (0x2a9d5c, 0xf2a83e), "sonka": (0xd7263d, 0x2f5fae), "paprika": (0x2a9d5c, 0xd7263d)}[k])
    else: board()
    if k == "dough":
        V, F, K = polar(lambda a: .60 * (1 + .03 * np.sin(3 * a)), lambda x, y, K: .42 * np.sqrt(np.maximum(0, 1 - K ** 2.6)) + .012 * wob(x, y, 9), 90, 40, .02); put("d", V, F, 0xf8e8c2, rough=.75, sss=.25); bits(B, [(q.uniform(-.9, .9), q.uniform(-.6, .5)) for _ in range(160)], .012, .010, [0xffffff], q); B.put("flour", rough=1)
    if k == "fokhagyma":
        for x, y, s, a in ((-.27, .05, .36, .2), (.30, .12, .33, -.3), (.04, -.28, .30, .1)):
            n = 60; V, c = [], []
            for i in range(26):
                t = i / 25; r = s * (math.sin(math.pi * min(1, t * 1.16)) ** .62 if t < .80 else .20 * (1 - t) / .2 + .05); r = max(r, .05 * s)
                for j in range(n): b = 2 * math.pi * j / n; rr = r * (1 + .07 * abs(math.sin(b * 4)) * (t < .8)); V.append((rr * math.cos(b), rr * math.sin(b), s * 1.5 * t - .02)); c.append(L3(0xfcf6ea) * (1 - .22 * (abs(math.sin(b * 4)) < .16)) * (np.array([.96, .82, .94]) if j % 5 == 0 else 1))
            B.add(np.array(V) @ tilt(.15, a, 0).T + np.array([x, y, .36]), [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(25) for j in range(n)], np.array(c))
        B.put("garlic", rough=.45, sss=.15)
    if k == "tejfol": cream(0, 0, .36, .72, .30); mat("steel", 0xc9d0dc, .25, metal=1.); flush(); B.add(*tubeq([(.18, .1, .62), (.5, .3, .95), (.86, .5, 1.32)], np.array([.04, .032, .045])), 0xd9b27a); B.put("spoon", rough=.5)
    if k == "sajt":
        Z = .46; pts = [(-.75, -.30), (.62, -.42), (.70, .12), (-.60, .46)]; put("cheese", [(x, y, 0) for x, y in pts] + [(x, y, Z) for x, y in pts], [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 0xffcb2e, rough=.42, smooth=False, sss=.2, coat=.2)
        for x, z, r in ((-.42, .30, .07), (-.05, .16, .095), (.30, .31, .06), (.02, .36, .04), (-.58, .13, .045)): y = -.30 - .12 * (x + .75) / 1.37; B.add(*ballq((x, y - .004, z), (r, .012, r)), 0xd9920f)
        for x, y, r in ((-.35, .06, .09), (.15, -.08, .07), (.42, -.2, .05)): B.add(*ballq((x, y, Z), (r, r, .008)), 0xe5a017)
        B.put("holes", rough=.6); B = Bag(); [shred(B, q.uniform(-.1, .85), q.uniform(-.62, -.46), q.uniform(.03, .10), q, .95) for _ in range(34)]; B.put("shred", rough=.4)
    if k == "sonka": [ham(B, x, y, z, .40, q, tilt(rx, ry, rz)) for x, y, z, rx, ry, rz in ((-.32, .10, .62, .9, .25, .3), (.02, .16, .68, .95, -.05, -.1), (.34, .08, .62, .9, -.3, -.4), (-.14, -.18, .56, .55, .2, .2), (.20, -.20, .54, .5, -.2, -.3))]; B.put("ham", rough=.35, coat=.35, sss=.15)
    if k == "hagyma":
        n = 48
        def onion(at, s, cut_, R):
            V, c = [], []
            for i in range(24):
                t = i / 23; r = s * (max(0, 1 - (2 * min(t, .86) / .86 - 1) ** 2)) ** .5 if t < .86 else 0; r = max(r, .06 * s if t > .8 else 0)
                for j in range(n): V.append((r * math.cos(2 * math.pi * j / n), r * math.sin(2 * math.pi * j / n), s * 2 * t * .95 - s * .8)); c.append(L3(0x8c2a7c) * (1 + .22 * math.sin(j * math.pi / 4)))
            B.add(np.array(V) @ R.T + np.array(at), [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(23) for j in range(n)], np.array(c))
        onion((.40, .10, .36), .40, 0, tilt(.1, .25, 0)); R = tilt(.95, 0, .25); m = 26; V, c = [], []
        for i in range(m):
            for j in range(n): t = i / (m - 1); a = 2 * math.pi * j / n; V.append((.42 * t * math.cos(a), .42 * t * math.sin(a), 0)); c.append(L3(0x7d2470) if t > .93 else L3(0xa9509d) if (t * 6.2) % 1 < .24 else L3(0xf7e4f4))
        B.add(np.array(V) @ R.T + np.array([-.38, -.18, .36]), [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n)], np.array(c)); H, F = ballq((0, 0, 0), .42, n, 24); H[:, 2] = np.minimum(H[:, 2], -.004); B.add(H @ R.T + np.array([-.38, -.18, .36]), F, 0x8c2a7c); B.put("onion", rough=.25, coat=.5)
    if k == "kolbasz":
        t = np.linspace(0, 1, 26); P = np.stack([-.80 + 1.45 * t, .02 + .34 * np.sin(t * 2.6), .17 + 0 * t], -1); r = .165 * np.minimum(1, np.minimum(t, 1 - t) * 9 + .25) ** .5; V, F = tubeq(P, r, 20); c = np.tile(L3(0xa82a18), (len(V), 1)); c = mixc(c, L3(0xd8694a), .7 * sst(.45, .8, wob(V[:, 0] + V[:, 2], V[:, 1] - V[:, 2], 26))); B.add(V, F, c)
        for x, y, a in ((-.42, -.36, .5), (-.02, -.40, .35), (.38, -.36, .45), (.70, -.28, .3)): coin(B, x, y, .05, .20, .07, q, tilt(a, 0, 0))
        B.put("sausage", rough=.3, coat=.6)
    if k == "paprika":
        V, F, K = polar(lambda a: .74 + 0 * a, lambda x, y, K: .38 + .30 * (1 - K) ** 1.1 + .012 * wob(x, y, 22), 100, 50, .0); V[:, 2] = np.maximum(V[:, 2], .36); put("powder", V, F, 0xc9200f, rough=1.)
        t = np.linspace(0, 1, 20); P = np.stack([.10 + .78 * t, -.12 + .1 * np.sin(t * 3), .86 - .34 * t + .10 * np.sin(t * 5)], -1); B.add(*tubeq(P, .15 * (1 - t ** 1.8) ** .8 + .006, 18), 0xe0140f); B.add(*tubeq([P[0] + A for A in (np.array([.03, 0, 0]), np.array([-.10, .02, .06]), np.array([-.20, .03, .18]))], np.array([.085, .035, .028]), 10), 0x3c8a34); B.put("pepper", rough=.18, coat=.8)

if WHAT == "dough":
    for pre, el, w, h, orth in (("dough", PLATE_EL, 480, 384, 2.2727), ("fry", 17.5, 480, 240, 2.2727)):
        for k in range(5): reset(); dough(k); studio(el, 9, (0, 0, .06), orth); shoot(f"{pre}-{k}", w, h, True)
if WHAT == "toppings":
    for k in KEYS: reset(); d = dough(2); d.is_shadow_catcher = k != "paprika"; d.is_holdout = k == "paprika"; topping(k); studio(PLATE_EL, 9, (0, 0, .06), 2.2727); shoot(f"top-{k}", 480, 384, True)
if WHAT == "icons":
    for k in ["dough"] + KEYS: reset(); icon(k); studio(34, 9, (0, 0, .33), 2.05, 1.05); shoot(f"ico-{k}", 256, 192, True)
if WHAT == "kitchen":
    # pot seen from 17°, 200×150 units, rim centre at (100, 50), rim radius 91
    reset(); e = math.radians(17.3); mat("iron", 0x2a3048, .32, metal=.6, vary=.1); mat("rim", 0xaab4cc, .22, metal=.9); mat("brass", 0xd9a23c, .25, metal=.9)
    spin("iron", [(0, -1.0), (.72, -1.0), (.80, -.94), (.84, -.80), (.95, -.05), (.96, 0), (.90, 0), (.88, -.2)], 0, 0, 96); spin("rim", [(.945, -.05), (.985, -.03), (.995, 0), (.985, .03), (.94, .035), (.90, .02), (.89, -.02)], 0, 0, 96); spin("brass", [(.875, -.66), (.892, -.64), (.90, -.58), (.89, -.55)], 0, 0, 96)
    for s in (-1, 1): a = np.linspace(-1, 1, 16); V, F = tubeq(np.stack([s * (.93 + .15 * np.sqrt(np.maximum(0, 1 - a ** 2))), a * .26, -.22 + 0 * a], -1), .035, 10); put("handle", V, F, 0xd9a23c, rough=.25)
    flush(smooth=("iron", "rim", "brass")); V, F, K = polar(lambda a: .905 + 0 * a, lambda x, y, K: -.10 + .006 * wob(x, y, 8) + .003 * wob(x, y, 21), 120, 50, .3); put("oil", V, F, mixc(np.tile(L3(0xffc23c), (len(V), 1)), L3(0xd88a1e), sst(.55, 1, np.concatenate([K, K]))), rough=.16, coat=.35)
    zc = -(75 - 50) / 91 / math.cos(e); camera((0, -9 * math.cos(e), zc + 9 * math.sin(e)), (0, 0, zc), 200 / 91); world((.8, .86, 1.), .5); light("AREA", (-2.6, -1.4, 3.6), (0, 0, 0), 150, (1., .95, .86), 1.4); light("AREA", (3, -3, .6), (0, 0, -.4), 60, (1., .68, .36), 1.6); light("AREA", (-3, -2.5, -.2), (0, 0, -.4), 26, (.7, .82, 1.), 1.6); shoot("pot", 520, 390, True)
    # plate with a folk rim
    reset(); n, m = 1100, 260; V, c = [], []
    for i in range(m):
        for k in range(n):
            t = i / (m - 1); a = 2 * math.pi * k / n; z = .02 + .10 * float(sst(.58, .74, np.array(t))) + .05 * max(0, t - .74) - .10 * max(0, t - .97) * 10; V.append((1.14 * t * math.cos(a), 1.14 * t * math.sin(a), z)); q = L3(0xfbfcff); u = (a / (2 * math.pi) * 14) % 1 - .5; r = t - .865; P = math.hypot(u * .42, r)
            if t > .965 or .735 < t < .75: q = L3(0x2f5fae)
            pet = math.hypot(u * .42, r) / (.052 * (1 + .35 * math.cos(5 * math.atan2(r, u * .42 + 1e-9)))); L = min(math.hypot((abs(u) - .24) * .42 / .055, (r - .012) / .020), math.hypot((abs(u) - .24) * .42 / .055, (r + .022) / .016))
            if L < 1: q = L3(0x3c9a52)
            if pet < 1: q = L3(0xd7263d)
            if P < .016: q = L3(0xf7c63e)
            if abs(abs(u) - .5) * .42 < .014 and abs(r) < .014: q = L3(0x2f5fae)
            c.append(q)
    put("plate", V, [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(m - 1) for k in range(n)], np.array(c), rough=.14, coat=.7); g = put("floor", [(-6, -6, -.06), (6, -6, -.06), (6, 6, -.06), (-6, 6, -.06)], [(0, 1, 2, 3)], 0xffffff); g.is_shadow_catcher = True; studio(PLATE_EL, 9, (0, 0, .0), 2.56, .95); shoot("plate", 560, 420, True)
    # till
    reset(); mat("red", 0xc4202e, .25, vary=.05); mat("brass", 0xe0aa40, .22, metal=.9); mat("cream", 0xfff2dc, .4); mat("screen", 0x7dffb0, .4, emit=1.6); mat("black", 0x10141c, .3); mat("wood", 0x7a4a26, .5, vary=.3)
    box("wood", 0, 0, 1.9, .30, -.7, .7); box("brass", 0, .11, .34, .07, -.75, -.7); slab("red", [(-.86, .30), (.86, .30), (.80, .95), (-.80, .95)], -.55, .6); slab("red", [(-.62, .95), (.62, .95), (.55, 1.45), (-.55, 1.45)], .05, .55); box("black", 0, 1.06, .86, .27, .02, .06); box("screen", -.12, 1.12, .10, .15, .0, .03); box("screen", .08, 1.12, .10, .15, .0, .03); box("brass", 0, 1.44, 1.2, .06, .0, .6)
    for r in range(3):
        for k in range(6): spin("cream", [(.085, 0), (.085, .05), (.0, .06)], -.55 + k * .22, -.42 + r * .24, 14, .95)
    V, F = tubeq([(.88, .1, .6), (1.02, .05, .85), (1.02, .0, 1.25)], .035, 10); put("arm", V, F, 0xe0aa40, rough=.25); put("knob", *ballq((1.02, 0, 1.3), .09), 0x1a1a22, rough=.2, coat=1); flush(.02, smooth=("cream",)); studio(20, 9, (.05, 0, .72), 2.35); shoot("till", 280, 224, True)
if WHAT == "stall":
    W = 11.2; rnd = random.Random(6)              # back wall, 1120 × 580
    sc = reset(); mat("plank", 0x8a5630, .7, bump=.5, scale=2.2, vary=.34); mat("dark", 0x4a2a16, .7, vary=.3); mat("shelf", 0xb57c45, .55, bump=.3, scale=3, vary=.25); mat("copper", 0xe08a50, .22, metal=1.); mat("brass", 0xe0aa40, .25, metal=.9); mat("clothr", 0xc81e32, .8); mat("clothw", 0xfff4e0, .8); mat("green", 0x2f6b3a, .8, vary=.4); mat("bulb", 0xffc870, .4, emit=5.)
    for k in range(17): box("plank", -5.6 + k * .7, -.2, .672, 6.4, 0 + rnd.uniform(-.01, .02), .3)
    box("dark", 0, -.2, 12, 6.4, .2, .4)
    for z, x, w in ((1.62, 3.2, 4.4), (3.6, -3.6, 3.6)):
        box("shelf", x, z, w, .12, -.62, 0); [box("shelf", x + s * w * .38, z - .32, .1, .32, -.45, 0) for s in (-1, 1)]; B, i = Bag(), 0; q = x - w / 2 + .35
        while q < x + w / 2 - .2:
            h, r, col = rnd.uniform(.38, .60), rnd.uniform(.15, .22), [0xd8301c, 0xf2b632, 0x5c9a3c, 0xf6ead2, 0x9b3f8c, 0xe07a2a][i % 6]; V, F = ballq((0, 0, 0), 1, 24, 14); V = np.sign(V) * np.abs(V) ** .55; B.add(V * np.array([r, r, h / 2]) + np.array([q, -.32, z + .12 + h / 2]), F, col); mat(f"lid{i}{z}{x}", [0xe8edf6, 0xd7263d, 0xf2c14e][i % 3], .4, metal=.3); spin(f"lid{i}{z}{x}", [(r * .9, 0), (r * .92, .09), (0, .1)], q, -.32, 20, z + .10 + h); B.add(*ballq((q, -.32 - r * .93, z + .12 + h * .5), (r * .6, .02, h * .2)), 0xfff8ea); q += r * 2 + rnd.uniform(.08, .2); i += 1
        B.put("jars", rough=.12, coat=1.)
    B = Bag(); q = np.random.default_rng(2)        # strings of paprika and garlic, copper pans
    for x, kind in ((-5.05, 0), (.62, 0), (-1.35, 1), (.15, 1), (-.95, 0)):
        B.add(*tubeq([(x, -.12, 2.5), (x, -.12, .9)], .015, 6), 0xd9c39a)
        for j in range(15 if not kind else 9):
            z = 2.42 - j * (.095 if not kind else .16); a = q.uniform(-1, 1) if not kind else (j % 2 - .5) * 1.4
            if not kind: t = np.linspace(0, 1, 9); P = np.stack([x + math.sin(a) * .34 * t, -.16 - .12 * np.sin(t * 2), z - .16 * t ** 2 - .05 * t], -1); B.add(*tubeq(P, .062 * (1 - t ** 2) ** .7 + .004, 10), [0xc4120c, 0xa80d0a, 0xe0301a][j % 3])
            else: B.add(*ballq((x + math.sin(a) * .13, -.2, z), (.135, .12, .12)), 0xfbf3e4); B.add(*tubeq([(x + math.sin(a) * .13, -.2, z + .1), (x, -.14, z + .2)], .02, 6), 0xe6d6b4)
    B.put("strings", rough=.25, coat=.4)
    for x, r in ((-2.35, .36), (-3.25, .30), (-4.05, .25)): V, F = ballq((x, -.12, 1.55), (r, .10, r), 40, 16); put("pan", V, F, 0xd9763c, rough=.2, coat=.6); D.materials[-1]; box("copper", x, 1.55 + r - .02, .06, .55, -.12, -.08); spin("brass", [(.05, 0), (.05, .05), (0, .05)], x, -.1, 10, 1.55 + r + .5)
    flush(.012, smooth=("copper",)); [setattr(p.node_tree.nodes["Principled BSDF"].inputs["Metallic"], "default_value", .9) for p in D.materials if p.name.startswith("pan")]
    for x in (-3.4, 0, 3.4): light("AREA", (x, -2.2, 5.2), (x, 0, 2.2), 120, (1., .74, .42), .8)
    world((.6, .7, 1.), .25); camera((0, -20, 2.9), (0, 0, 2.9), W); shoot("wall", 1120, 580, q=80)
    # awning, 1120 × 100, with snow on top and scalloped valance
    reset(); mat("r", 0xc81e32, .8, scale=20, vary=.08); mat("w", 0xfff1dc, .8, scale=20, vary=.05); V, F = [], []; n = 28
    for k in range(n):
        x0, x1 = -5.6 + k * .4, -5.2 + k * .4; m = "rw"[k % 2]; P = [(-.0, .84), (-.5, .68), (-.95, .40)]; [geo(m, [(x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1)], [(0, 1, 2, 3)]) for (y0, z0), (y1, z1) in zip(P, P[1:])]; slab(m, [(x1, .42), (x0, .42)] + [(x0 + .2 - .2 * math.cos(t), .20 - .17 * math.sin(t)) for t in np.linspace(0, math.pi, 12)], -.97, -.94)
    V, F = [], []; N = 260
    for j in range(9):
        for i in range(N): x = -5.7 + i * 11.4 / (N - 1); t = j / 8; lump = .5 + .5 * math.sin(x * 2.3 + 1.2 * math.sin(x * 1.1)); V.append((x, -.62 * t * (.55 + .45 * lump) - .02, .88 - .30 * t * (.55 + .45 * lump) + .13 * math.sin(math.pi * min(1, t * .92 + .08)) * (.7 + .3 * lump)))
    put("snow", V, [(j * N + i, j * N + i + 1, (j + 1) * N + i + 1, (j + 1) * N + i) for j in range(8) for i in range(N - 1)], 0xf4f8ff, rough=.8, sss=.1); flush(); world((.7, .8, 1.), .5); light("SUN", (-2, -5, 6), (0, 0, 0), 2.6, (1., .93, .82), .2); camera((0, -20, .5), (0, 0, .5), W); shoot("awning", 1120, 100, True)
    # counter, 1120 × 100: worktop, panels and a fir garland
    reset(); mat("top", 0xc98d52, .4, bump=.3, scale=3, vary=.25); mat("panel", 0x7d4a28, .6, bump=.4, scale=2.4, vary=.3); mat("frame", 0x5c341a, .6, vary=.25); mat("ball", 0xd7263d, .12, metal=.3); mat("gold", 0xf6c65a, .15, metal=.9); mat("lamp", 0xffd890, .4, emit=5.); box("top", 0, .82, 12, .18, -.35, .5); box("panel", 0, -.1, 12, .95, 0, .3)
    for k in range(9): box("frame", -5.6 + k * 1.4, -.1, .10, .95, -.05, 0)
    box("frame", 0, -.02, 12, .12, -.05, 0); B = Bag(); q = np.random.default_rng(4)
    for i in range(5200): u = q.random() * 11.6 - 5.8; s = abs(math.sin((u + 5.6) / 1.4 * math.pi)); z = .74 - .26 * s; p = np.array([u, -.16, z]); d = q.normal(size=3) * np.array([1, .8, 1]); d /= np.linalg.norm(d); B.add(*tubeq([p, p + d * .13], np.array([.010, .003]), 3), [0x1f6b3a, 0x2f8a4c, 0x17502c][i % 3])
    B.put("fir", rough=.8, smooth=False)
    for k in range(9): x = -5.6 + k * 1.4; spin("ball", [(.11 * math.sin(t), -.11 * math.cos(t)) for t in np.linspace(0, math.pi, 10)], x, -.28, 20, .64); x += .7; spin("gold", [(.09 * math.sin(t), -.09 * math.cos(t)) for t in np.linspace(0, math.pi, 10)], x, -.28, 20, .40)
    for k in range(32): u = -5.55 + k * .357; spin("lamp", [(0, -.03), (.03, 0), (0, .03)], u, -.33, 8, .74 - .26 * abs(math.sin((u + 5.6) / 1.4 * math.pi)) + .04 * (k % 2))
    flush(.012, smooth=("ball", "gold")); world((.6, .7, 1.), .35); light("SUN", (-2, -5, 5), (0, 0, 0), 2.2, (1., .84, .62), .2); camera((0, -20, .5), (0, 0, .5), W); shoot("counter", 1120, 100, q=82)
