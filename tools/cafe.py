"""cafe.py — the Zoo Café rendered in Blender, for zoocafe/.

  blender -b --factory-startup -P tools/cafe.py -- OUT room|table [samples=64]

room    room.webp, the café seen from the front. Prints SPOTS: where each hiding place's front edge is, in % of the picture (used in zoocafe.js)
table   table.webp, one guest's table, cut out
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from art import *
from art import MATS
EL = math.radians(10); W, H, V0 = 10., 12., -1.25                     # picture size in units, and its bottom edge
scr = lambda x, y, z: (x, z * math.cos(EL) + y * math.sin(EL))
rnd = random.Random(5)
def leaf(m, b, a, up, L, w, bend=.6):                                  # a curved leaf: from b, heading a (radians, 0 = right), rising by up
    V, F = [], []; n = 8; d = (math.cos(a), math.sin(a))
    for i in range(n + 1): t = i / n; r = L * t; z = b[2] + up * L * (t - bend * t * t); q = w * math.sin(math.pi * min(1, t * .92 + .06)) ** .8; c = (b[0] + d[0] * r, b[1] + d[1] * r, z); V += [(c[0] - d[1] * q, c[1] + d[0] * q, z + q * .25), c, (c[0] + d[1] * q, c[1] - d[0] * q, z + q * .25)]
    for i in range(n): k = i * 3; F += [(k, k + 1, k + 4, k + 3), (k + 1, k + 2, k + 5, k + 4)]
    geo(m, V, F)
def bush(x, y, z, L, n, w=.16, up=1.2):
    for k in range(n): leaf(rnd.choice(("leaf", "leaf2")), (x, y, z), k * 2.4 + rnd.random(), up * rnd.uniform(.5, 1.5), L * rnd.uniform(.65, 1.1), L * w * rnd.uniform(.8, 1.2))
def cake(x, y, z, r, h, body, icing, top):
    spin(body, [(r, 0), (r, h * .72)], x, y, 72, z); spin(icing, [(r * 1.03, h * .60), (r * 1.05, h * .75), (r * .98, h), (0, h)], x, y, 72, z)
    for k in range(8): a = k * math.pi / 4; spin(top, [(0, 0), (r * .15, r * .05), (r * .15, r * .18), (0, r * .28)], x + r * .74 * math.cos(a), y + r * .74 * math.sin(a), 10, z + h)
def mats():
    mat("wall", 0x3f7f74, .9, bump=.05, scale=2, vary=.06); mat("wains", 0xf3e6cf, .6, vary=.04); mat("wood", 0x9a5d2f, .5, bump=.12, scale=2.2, vary=.25); mat("wood2", 0x6e3d1f, .5, bump=.12, scale=2.5, vary=.25); mat("floor", 0xb07a48, .45, bump=.10, scale=1.2, vary=.22)
    mat("leaf", 0x4d9a3f, .5, vary=.25, scale=4); mat("leaf2", 0x2f7a3c, .5, vary=.25, scale=4); mat("terra", 0xc8683c, .8, vary=.1); mat("wick", 0xc99455, .8, bump=.5, scale=14, vary=.3); mat("china", 0xfffaf0, .2, vary=.02); mat("red", 0xc92a3c, .5, vary=.08); mat("sofa", 0xd8667a, .95, bump=.15, scale=22, vary=.07); mat("cush", 0xf3b94a, .95, bump=.15, scale=22, vary=.07); mat("cush2", 0x4aa3b5, .95, bump=.15, scale=22, vary=.07)
    mat("choc", 0x5a2f1c, .5); mat("cream", 0xfff0d8, .5, vary=.03); mat("pink", 0xf59ab0, .5, vary=.04); mat("berry", 0xd01f3a, .25); mat("steel", 0xd5d8dc, .25, metal=.9); mat("gold", 0xe8b04a, .3, metal=.8); mat("dark", 0x2b1c18, .6); mat("lit", 0xffd79a, .5, emit=1.5, vary=.02); mat("bulb", 0xffd27a, .5, emit=6., vary=0); mat("bulbr", 0xff5a4a, .5, emit=4., vary=0); mat("bulbg", 0x6adf6a, .5, emit=3.5, vary=0); mat("snow", 0xf4f8ff, .8, vary=.02); mat("blue", 0x3f6fb5, .7); mat("marble", 0xf6f1ea, .2, vary=.05, scale=3)
    m = mat("view", 0xffffff, 1.); q = MATS["view"]; N, K = q.node_tree.nodes, q.node_tree.links; N.clear(); o = N.new("ShaderNodeOutputMaterial"); e = N.new("ShaderNodeEmission"); e.inputs[1].default_value = .9; t = N.new("ShaderNodeTexImage"); t.image = D.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../assets/img/city/budapest.webp")); u = N.new("ShaderNodeUVMap"); K.new(u.outputs[0], t.inputs[0]); K.new(t.outputs[0], e.inputs[0]); K.new(e.outputs[0], o.inputs[0])
    g = mat("glass", 0xffffff, .05); b = MATS["glass"].node_tree.nodes["Principled BSDF"]; b.inputs["Alpha"].default_value = .12
def room():
    mats(); S = {}
    def spot(name, x, y, z, w, curve=0.): sx, sy = scr(x, y, z); S[name] = [round((sx + W / 2) / W * 100, 2), round((1 - (sy - V0) / H) * 100, 2), round(w / W * 100, 1), curve]
    # shell
    box("wall", 0, 0, 12, 14, 0, .2); box("wains", 0, 0, 12, 3.6, -.08, 0); box("wood", 0, 3.6, 12, .16, -.2, 0); box("wood", 0, 0, 12, .3, -.16, 0)
    for k in range(-6, 7): box("wains", k * .95, .5, .72, 2.8, -.14, -.08, .03)
    for k in range(17): box("floor", 0, -.12, 12, .12, -.62 * (k + 1) + .012, -.62 * k - .012)
    # window with the city behind
    x, z, w, h = -2.95, 6.3, 3.0, 2.5; me = D.meshes.new("v"); a = arch(x, z, w - .1, h); me.from_pydata([(p, -.02, q) for p, q in a], [], [tuple(range(len(a)))]); uv = me.uv_layers.new(name="UVMap")
    for i, l in enumerate(me.loops): p, q = a[l.vertex_index]; uv.data[i].uv = (.5 + (p - x) / w * .40, .16 + (q - z) / 4.0 * .80)
    me.materials.append(MATS["view"]); bpy.context.scene.collection.objects.link(D.objects.new("v", me))
    o, i_ = arch(x, z - .12, w + .3, h + .12), arch(x, z, w - .1, h); n = len(o); geo("wood2", [(p, -.22, q) for p, q in o] + [(p, -.22, q) for p, q in i_] + [(p, -.02, q) for p, q in o] + [(p, -.02, q) for p, q in i_], [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)] + [(n + k, n + (k + 1) % n, 3 * n + (k + 1) % n, 3 * n + k) for k in range(n)] + [((k + 1) % n, k, 2 * n + k, 2 * n + (k + 1) % n) for k in range(n)])
    box("wood2", x, z, .09, h + 1.4, -.14, -.04); box("wood2", x, z + h - .05, w, .09, -.14, -.04); box("wood2", x, z + 1.15, w, .07, -.14, -.04)
    box("wood", x, z - .3, w + .7, .18, -.95, 0); box("red", x, z - .12, 2.5, .62, -.86, -.24, -.05); box("snow", x, z + .47, 2.62, .07, -.92, -.18); spot("sill", x, -.92, z + .54, 2.3)
    for k in (-1.25, 1.25): bush(x + k * .82, -.5, z + .4, .55, 9)
    # shelves
    for zz in (8.35, 5.65): box("wood", 2.75, zz, 4.2, .16, -2.05, 0); [box("wood2", xx, zz - .5, .12, .5, -1.5, 0) for xx in (1.1, 4.4)]
    prof = lambda r, h: [(0, 0), (r * .82, 0)] + [(r * (.84 + .16 * k / 18) + (.028 if k % 2 else 0), h * k / 18) for k in range(19)] + [(r * 1.05, h * 1.0), (r * 1.05, h * 1.07), (r * .9, h * 1.07), (r * .8, h * .3), (0, h * .3)]
    spin("wick", prof(.98, .85), 1.95, -1.08, 64, 8.51); spot("basket", 1.95, -2.06, 9.42, 1.9, 1)
    spin("china", [(0, 0), (.45, 0), (.5, .06), (.85, .30), (1.02, .78), (1.04, .88), (.97, .88), (.8, .35), (0, .2)], 3.6, -1.10, 64, 5.81); spin("red", [(1.0, .56), (1.03, .66), (1.02, .67), (.9, .6)], 3.6, -1.105, 64, 5.81); spot("cup", 3.6, -2.12, 6.69, 2.0, 1)
    P = [(3.6 - 1.0 - .30 * math.sin(t) * 1.3, -1.1, 6.33 + .30 * math.cos(t)) for t in [math.pi * k / 50 for k in range(51)]]; [spin("china", [(0, 0), (.075, .03), (.075, .12), (0, .15)], p[0], p[1], 10, p[2] - .07) for p in P]
    xx = 3.35
    for c, hh in (("blue", .95), ("red", .85), ("cush", 1.0), ("leaf2", .8), ("cream", .92), ("sofa", .86)): box(c, xx, 8.51, .17, hh, -1.5, -.8); xx += .19
    spin("terra", [(0, 0), (.25, 0), (.33, .42), (.28, .42), (0, .36)], 4.62, -1.1, 20, 8.51); bush(4.62, -1.1, 8.85, .75, 16)
    spin("terra", [(0, 0), (.25, 0), (.33, .42), (.28, .42), (0, .36)], 1.75, -1.1, 20, 5.81); bush(1.75, -1.1, 6.15, .85, 18)
    # counter with the cake display
    cx = -2.55; box("wood2", cx, 0, 4.7, 3.25, -2.1, -1.0); box("dark", cx, .85, 4.2, 2.05, -2.13, -2.0); box("lit", cx, .92, 4.1, 1.9, -2.14, -2.12); box("wood", cx, 3.25, 5.0, .2, -2.45, -.9)
    for zz in (.88, 1.88): box("wood", cx, zz, 4.2, .07, -2.75, -2.1)
    for xx_ in (-4.68, -.42): box("wood", xx_, .8, .12, 2.45, -2.8, -2.1)
    box("wood", cx, .7, 4.4, .14, -2.8, -2.1)
    for k, (b, i, t) in enumerate((("choc", "pink", "berry"), ("cream", "cream", "berry"), ("choc", "choc", "cream"), ("pink", "cream", "gold"))): cake(-4.1 + k * 1.04, -2.42, 1.95, .38, .50, b, i, t)
    for k, (b, i, t) in enumerate((("cream", "choc", "cream"), ("pink", "pink", "cream"), ("cream", "gold", "choc"), ("choc", "cream", "berry"))): cake(-4.1 + k * 1.04, -2.42, .95, .38, .46, b, i, t)
    spot("counter1", -3.75, -2.45, 3.45, 2.2); spot("counter2", -1.35, -2.45, 3.45, 2.2)
    # sofa
    sx = 2.75; box("sofa", sx, .35, 4.3, 2.75, -2.3, -1.6, .10); box("sofa", sx, .35, 4.3, .75, -3.9, -1.7, .08); [box("sofa", sx + s * 2.05, .35, .55, 1.65, -3.9, -1.6, .10) for s in (-1, 1)]; [box("sofa", sx + s * .87, 1.05, 1.68, .36, -3.95, -2.3, .09) for s in (-1, 1)]
    [box("wood2", sx + s * 1.9, 0, .16, .4, -3.7, -3.5) for s in (-1, 1)]; box("cush", sx - 1.25, 1.42, .95, .9, -2.75, -2.4, .12); box("cush2", sx + 1.25, 1.42, .95, .9, -2.75, -2.4, .12); spot("sofa1", 1.75, -2.3, 3.09, 2.1); spot("sofa2", 3.85, -2.3, 3.09, 2.1)
    # gift box on the floor
    box("leaf2", .02, 0, 1.55, 1.05, -5.3, -3.9); box("gold", .02, 0, .24, 1.06, -5.32, -3.88); box("snow", .02, 1.0, 1.66, .12, -5.36, -3.84); spot("box", .02, -5.36, 1.12, 1.7)
    # rug, paw picture, lamps, garland
    a = [(4.2 * math.cos(t) + .2, 1.25 * math.sin(t) - 5.6) for t in [math.pi * k / 24 for k in range(48)]]; geo("cush2", [(p, q, .01) for p, q in a], [tuple(range(48))]); a = [(3.9 * math.cos(t) + .2, 1.08 * math.sin(t) - 5.6) for t in [math.pi * k / 24 for k in range(48)]]; geo("cream", [(p, q, .02) for p, q in a], [tuple(range(48))])
    def disc(m, x, z, rx, rz, y): geo(m, [(x + rx * math.cos(t), y, z + rz * math.sin(t)) for t in [math.pi * k / 14 for k in range(28)]], [tuple(range(28))])
    box("wood2", -.1, 4.5, 1.35, 1.5, -.1, 0); box("cream", -.1, 4.6, 1.15, 1.3, -.12, -.1); disc("choc", -.1, 5.05, .27, .22, -.13); [disc("choc", -.1 + p, q, .095, .125, -.13) for p, q in ((-.33, 5.30), (-.12, 5.48), (.12, 5.48), (.33, 5.30))]
    for lx in (-.45,): spin("dark", [(.02, 0), (.02, 3.5)], lx, -1.9, 6, 9.5); spin("gold", [(.05, .5), (.18, .42), (.44, .02), (.42, 0), (.15, .38)], lx, -1.9, 28, 9.05); spin("bulb", [(0, 0), (.13, .08), (.13, .2), (0, .3)], lx, -1.9, 14, 9.0); light("POINT", (lx, -1.9, 8.9), (0, 0, 0), 60, (1, .78, .5))
    for k in range(60): t = k / 59; gx = -5.1 + 10.2 * t; gz = 4.15 - .30 * abs(math.sin(t * math.pi * 4)); [leaf(rnd.choice(("leaf", "leaf2")), (gx, -.22, gz), rnd.random() * 6.28, rnd.uniform(-.6, .8), .26, .035) for _ in range(5)]; k % 4 == 1 and spin(("bulb", "bulbr", "bulbg")[k // 4 % 3], [(0, 0), (.055, .04), (.055, .09), (0, .14)], gx, -.42, 10, gz - .12)
    flush(.035, smooth=("china", "wick", "terra", "bulb", "bulbr", "bulbg", "gold", "leaf", "leaf2", "berry")); world((.75, .82, 1.), .28); light("AREA", (-3, -9, 13), (0, 0, 3), 900, (1, .9, .76), 5); light("AREA", (6, -10, 6), (0, 0, 3), 330, (1, .84, .7), 5); light("AREA", (-2.5, -3.3, 3.3), (-2.5, -2.4, 0), 25, (1, .85, .6), 2)
    c = (V0 + H / 2) ; aim = (0, 0, c / math.cos(EL)); camera((0, aim[1] - 40 * math.cos(EL), aim[2] + 40 * math.sin(EL)), aim, H); shoot("room", 1200, 1440, q=84, glow=.5); print("SPOTS", S)
def table():
    mats(); spin("dark", [(0, 0), (.62, 0), (.60, .06), (.10, .14), (.07, .3), (.07, 1.5), (.3, 1.6)], 0, 0, 36, 0); spin("marble", [(0, 1.6), (1.42, 1.6), (1.5, 1.64), (1.5, 1.72), (1.42, 1.76), (0, 1.76)], 0, 0, 72, 0); spin("gold", [(1.5, 1.62), (1.53, 1.66), (1.53, 1.70), (1.5, 1.74)], 0, 0, 72, 0)
    spin("china", [(0, 0), (.24, 0), (.40, .05), (.38, .07), (0, .03)], .98, -.55, 32, 1.76); spin("china", [(0, .05), (.13, .05), (.22, .18), (.24, .34), (.21, .34), (.19, .28)], .98, -.55, 32, 1.76); spin("choc", [(.20, .30), (0, .30)], .98, -.55, 24, 1.76)
    spin("china", [(0, 0), (.24, 0), (.42, .05), (.40, .07), (0, .03)], -.98, -.55, 32, 1.76); cake(-.98, -.55, 1.80, .23, .26, "choc", "pink", "berry")
    flush(.01, smooth=tuple(MATS)); world((1, .93, .84), .6); light("AREA", (-3, -4, 6), (0, 0, 1.6), 330, (1, .93, .82), 3); light("AREA", (4, -3, 3), (0, 0, 1.6), 90, (1, .85, .7), 3); e = math.radians(24); camera((0, -12 * math.cos(e), 1.12 + 12 * math.sin(e)), (0, 0, 1.12), 3.2); shoot("table", 480, 360, alpha=True, q=88)
reset(); {"room": room, "table": table}[WHAT]()
