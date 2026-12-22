"""art.py — pictures of Budapest rendered in Blender.

  blender -b --factory-startup -P tools/art.py -- OUT facades|parliament|castle|city [samples=64]

facades     facade-0..4 and palace: colour (…webp) and lit windows (…-lit.webp), for assets/js/gfx.js
parliament  the river front, cut out, for the end of the race          castle  Buda Castle on its hill, cut out
city        the night panorama behind the hub, the quiz and the Hungarian game
Units: x right, z up, the camera looks along +y.
"""
import bpy, bmesh, sys, math, random, os
import numpy as np
from mathutils import Vector
argv = sys.argv[sys.argv.index("--") + 1:]; OUT, WHAT = argv[0], argv[1]; opt = dict(a.split("=", 1) for a in argv[2:]); os.makedirs(OUT, exist_ok=True)
D = bpy.data
lin = lambda h: tuple(((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 255 / 12.92 for c in ((h >> 16) & 255, (h >> 8) & 255, h & 255))
def reset():
    for c in (D.objects, D.meshes, D.lights, D.cameras, D.materials, D.worlds):
        for o in list(c): c.remove(o)
    MESH.clear(); MATS.clear(); sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = int(opt.get("samples", 64)); sc.cycles.use_denoising = True; sc.view_settings.view_transform = "Standard"; sc.view_settings.look = "None"; sc.view_settings.exposure = 0
    pr = bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type = "METAL"; pr.get_devices(); [setattr(d, "use", d.type == "METAL") for d in pr.devices]; sc.cycles.device = "GPU"; return sc
MESH, MATS = {}, {}
def mat(name, col, rough=.8, emit=0., metal=0., bump=0., scale=9., vary=.12):
    m = D.materials.new(name); MATS[name] = m; m.use_nodes = True; N, K = m.node_tree.nodes, m.node_tree.links; b = N["Principled BSDF"]; b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal; c = lin(col)
    g = N.new("ShaderNodeNewGeometry"); n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = 6; K.new(g.outputs["Position"], n.inputs["Vector"]); r = N.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].position = .3; r.color_ramp.elements[1].position = .7; r.color_ramp.elements[0].color = (*[x * (1 - vary) for x in c], 1); r.color_ramp.elements[1].color = (*[min(1, x * (1 + vary)) for x in c], 1); K.new(n.outputs["Fac"], r.inputs["Fac"]); K.new(r.outputs["Color"], b.inputs["Base Color"])
    if emit: K.new(r.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = emit
    if bump: q = N.new("ShaderNodeBump"); q.inputs["Strength"].default_value = bump; q.inputs["Distance"].default_value = .02; K.new(n.outputs["Fac"], q.inputs["Height"]); K.new(q.outputs["Normal"], b.inputs["Normal"])
    return name
def geo(m, V, F): v, f = MESH.setdefault(m, ([], [])); o = len(v); v += V; f += [tuple(i + o for i in q) for q in F]
def box(m, x, z, w, h, y0, y1, taper=0.):        # x centre, z bottom
    a, b = w / 2, w / 2 - taper; yt = taper if y1 - y0 > taper * 2 else 0
    geo(m, [(x - a, y0, z), (x + a, y0, z), (x + a, y1, z), (x - a, y1, z), (x - b, y0 + yt, z + h), (x + b, y0 + yt, z + h), (x + b, y1 - yt, z + h), (x - b, y1 - yt, z + h)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)])
def slab(m, pts, y0, y1):                        # an outline (x, z), counter-clockwise, given depth
    n = len(pts); geo(m, [(x, y0, z) for x, z in pts] + [(x, y1, z) for x, z in pts], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [((i + 1) % n, i, i + n, (i + 1) % n + n) for i in range(n)])
def arch(x, z, w, h, pointed=False, n=10):       # outline of a door or window with a round or gothic top; h to the springing
    a = w / 2; top = [(x + a * math.cos(t), z + h + a * math.sin(t)) for t in [math.pi * k / n for k in range(n + 1)]] if not pointed else [(x + a - w * (1 - math.cos(t)), z + h + w * math.sin(t)) for t in [math.pi / 3 * k / 6 for k in range(7)]] + [(x - a + w * (1 - math.cos(t)), z + h + w * math.sin(t)) for t in [math.pi / 3 * k / 6 for k in range(5, -1, -1)]]
    return [(x - a, z), (x + a, z)] + top
def spin(m, prof, x, y, n=16, z=0., turn=0.):    # turned shape: (radius, height)
    V = [(x + r * math.cos(2 * math.pi * k / n + turn), y + r * math.sin(2 * math.pi * k / n + turn), z + h) for r, h in prof for k in range(n)]; geo(m, V, [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(prof) - 1) for k in range(n)])
def flush(bevel=0., smooth=()):
    for m, (v, f) in MESH.items():
        me = D.meshes.new(m); me.from_pydata(v, [], f); me.validate(); b = bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free(); me.materials.append(MATS[m]); o = D.objects.new(m, me); bpy.context.scene.collection.objects.link(o)
        if m in smooth: me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        elif bevel: q = o.modifiers.new("b", "BEVEL"); q.width = bevel; q.segments = 2; q.limit_method = "ANGLE"
    MESH.clear()
def light(kind, loc, aim, power, col, size=1.):
    l = D.lights.new("l", kind); l.energy = power; l.color = col
    if kind == "AREA": l.size = size
    if kind == "SUN": l.angle = size
    o = D.objects.new("l", l); o.location = loc; o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); bpy.context.scene.collection.objects.link(o); return o
def world(col, k): w = D.worlds.new("w"); bpy.context.scene.world = w; w.use_nodes = True; b = w.node_tree.nodes["Background"]; b.inputs[0].default_value = (*col, 1); b.inputs[1].default_value = k; return w
def camera(loc, aim, ortho=0., fov=40.):
    c = D.cameras.new("c"); o = D.objects.new("c", c); o.location = loc; o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); c.clip_end = 2000; bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera = o
    if ortho: c.type = "ORTHO"; c.ortho_scale = ortho
    else: c.angle = math.radians(fov)
def shoot(name, w, h, alpha=False, q=84, glow=0.):
    sc = bpy.context.scene; sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.film_transparent = alpha; s = sc.render.image_settings; path = f"{OUT}/{name}.webp"
    if glow:                                     # soft halo round the lights
        s.file_format = "OPEN_EXR"; s.color_mode = "RGBA"; sc.render.filepath = f"{OUT}/{name}.exr"; bpy.ops.render.render(write_still=True); im = D.images.load(f"{OUT}/{name}.exr"); p = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(p); p = p.reshape(h, w, 4); hot = np.clip(p[..., :3] - .75, 0, 4); acc = 0
        fy, fx = np.meshgrid(np.fft.fftfreq(h), np.fft.rfftfreq(w), indexing="ij")
        for sig, k in ((w / 420, .5), (w / 130, .3), (w / 36, .16)): acc = acc + k * np.stack([np.fft.irfft2(np.fft.rfft2(hot[..., c]) * np.exp(-2 * (math.pi * sig) ** 2 * (fx ** 2 + fy ** 2)), (h, w)) for c in range(3)], -1)
        c = np.maximum(p[..., :3] + glow * acc, 0); c = np.where(c > .7, .7 + .3 * (1 - np.exp(-(c - .7) / .3)), c); c = np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055); out = D.images.new("o", w, h, alpha=True); out.pixels.foreach_set(np.concatenate([c, p[..., 3:]], -1).astype(np.float32).ravel()); out.filepath_raw = path; out.file_format = "WEBP"; out.save(quality=q); os.remove(f"{OUT}/{name}.exr"); D.images.remove(im); D.images.remove(out)
    else: s.file_format = "WEBP"; s.color_mode = "RGBA" if alpha else "RGB"; s.quality = q; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
    print("ART", name)

# ------------------------------------------------------------------ apartment houses
def facade(name, wall, trim, seed, floors, bays, palace=False):
    sc = reset(); rnd = random.Random(seed); W, H, B = 5., 6.25, 1.5; mat("wall", wall, .9, bump=.35, scale=5, vary=.14); mat("trim", trim, .8, bump=.2, scale=12, vary=.07); mat("dark", 0x15182a, .1); mat("frame", 0x3b2a26, .6); mat("iron", 0x14141d, .5, metal=.5); mat("snow", 0xeaf1ff, .8, bump=.4, scale=14, vary=.03); mat("base", wall, .9, bump=.5, scale=8, vary=.2)
    for k, c in enumerate((0xffc862, 0xffb04a, 0xffdf9a)): mat(f"lit{k}", c, .4, emit=.62, scale=3, vary=.35)
    mat("curtain", 0xfff0d0, .9, emit=.25)
    box("wall", 0, B, W + 1, H - B + .5, 0, .4); box("base", 0, -.2, W + 1, B + .2, -.03, .4)
    for k in range(6): box("iron", 0, .12 + k * .235, W + 1, .016, -.034, 0)
    bw, fh = W / bays, (H - B - .30) / floors
    for b in range(bays):
        x = -W / 2 + (b + .5) * bw; w = bw * .62; slab("trim", arch(x, -.2, w + .15, B - .30 - w / 2 + .05), -.09, 0); slab(f"lit{rnd.randrange(3)}", arch(x, -.2, w, B - .30 - w / 2 + .05), -.095, -.02); box("trim", x, B - .30, .13, .2, -.13, 0)
        for t in (-.25, 0, .25): box("frame", x + t * w, -.2, .022, B - .12 - (.05 if t else 0), -.115, -.09)
        box("frame", x, B - .30 - w / 2 - .12, w, .03, -.12, -.09); box("frame", x, -.2, w, .32, -.12, -.09)
        for f in range(floors):
            z = B + .16 + f * fh; w1, h = bw * .40, fh * .60; on = rnd.random() > .36; pane = f"lit{rnd.randrange(3)}" if on else "dark"; top = palace or (f + seed) % 3 == 0; o = (lambda g: arch(x, z + .06 - g, w1 + 2 * g, h - (w1 / 2) + g)) if top else (lambda g: [(x - w1 / 2 - g, z + .06 - g), (x + w1 / 2 + g, z + .06 - g), (x + w1 / 2 + g, z + .06 + h + g), (x - w1 / 2 - g, z + .06 + h + g)])
            slab("trim", o(.065), -.055, 0); slab(pane, o(0), -.058, -.01); box("frame", x, z + .06, .026, h, -.078, -.05); box("frame", x, z + .06 + h * .62, w1, .024, -.078, -.05)
            for s in (-1, 1): box("frame", x + s * (w1 / 2 - .012), z + .06, .024, h - (w1 / 2 if top else 0), -.075, -.05)
            if on and rnd.random() > .35:
                for s in (-1, 1): slab("curtain", [(x + s * w1 * .48, z + .08), (x + s * w1 * .30, z + .08), (x + s * w1 * .16, z + h * .60), (x + s * w1 * .48, z + h * .60)][::s], -.064, -.058)
            box("trim", x, z - .045, w1 + .24, .05, -.13, 0); box("snow", x, z + .004, w1 + .22, .032, -.125, -.03)
            if top: box("trim", x, z + .06 + h + .0, .09, .13, -.11, 0)
            elif f % 2: slab("trim", [(x - w1 / 2 - .13, z + h + .12), (x + w1 / 2 + .13, z + h + .12), (x, z + h + .30)], -.12, 0); slab("snow", [(x - w1 / 2 - .10, z + h + .16), (x, z + h + .30), (x + w1 / 2 + .10, z + h + .16), (x, z + h + .335)][::-1], -.115, -.01)
            else: box("trim", x, z + h + .12, w1 + .24, .06, -.13, 0); box("snow", x, z + h + .18, w1 + .22, .03, -.12, -.01)
            if not palace and f == floors - 2 and b % 2 == seed % 2:
                box("trim", x, z - .08, w1 + .34, .07, -.36, 0); box("snow", x, z - .01, w1 + .30, .02, -.34, -.1); box("iron", x, z + .24, w1 + .34, .022, -.36, -.335)
                for k in range(9): box("iron", x - (w1 + .32) / 2 + k * (w1 + .32) / 8, z - .01, .013, .26, -.354, -.341)
                for s in (-1, 1): slab("trim", [(x + s * w1 * .45, z - .08), (x + s * w1 * .45 - .05, z - .08), (x + s * w1 * .45 - .025, z - .26)], -.24, 0)
    for z, d, h in ((B, .16, .09), (B + .09, .10, .04), (H - .20, .12, .06), (H - .14, .24, .14)): box("trim", 0, z, W + 1, h, -d, 0)
    box("snow", 0, B + .13, W + 1, .035, -.14, 0); n = bays * 4
    for k in range(n): box("trim", -W / 2 + (k + .5) * W / n, H - .27, .07, .10, -.18, 0)
    for b in range(bays + 1): box("trim", -W / 2 + b * bw, B + .13, .085, H - B - .33, -.035, 0) if palace or seed % 2 else None
    flush(.008); camera((0, -20, H / 2), (0, 0, H / 2), H); world((.62, .72, 1.), .75); L = light("SUN", (-3, -6, 7), (0, 0, 2.4), 2.3, (1., .90, .76), .12); w, h = 640, 800; shoot(name, w, h); L.data.energy = 0; sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.
    for k in range(3): MATS[f"lit{k}"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = .95
    shoot(name + "-lit", w, h, q=76)

# ------------------------------------------------------------------ Parliament
def parliament_mats(): mat("wall", 0xf0d9a4, .8, bump=.3, scale=3, vary=.12, emit=.05); mat("trim", 0xfbecc4, .75, scale=4, vary=.06, emit=.07); mat("roof", 0x8a4236, .6, scale=6, vary=.25, emit=.05); mat("lit", 0xffa238, .5, emit=1.0, scale=1.5, vary=.3); mat("dark", 0x241c28, .3); mat("gold", 0xf6c65a, .3, metal=.8, emit=.5); mat("snow", 0xeef3ff, .8, vary=.03)
def pinnacle(x, y, z, h, w=.13): box("trim", x, z, w, h * .5, y - w / 2, y + w / 2); box("trim", x, z + h * .5, w * 1.5, h * .05, y - w * .75, y + w * .75); spin("trim", [(w * .62, h * .55), (w * .12, h * .97), (0, h)], x, y, 4, z, math.pi / 4)
def windows(x0, x1, z, h, y, n, m="lit"):
    for k in range(n): x = x0 + (k + .5) * (x1 - x0) / n; w = (x1 - x0) / n * .46; slab("trim", arch(x, z - .04, w + .10, h + .03, True), y - .05, y); slab(m if (k * 7 + int(z * 10)) % 5 else "dark", arch(x, z, w, h, True), y - .055, y - .02); box("trim", x, z, .02, h + w * .7, y - .075, y - .05)
def wing(x0, x1, y, H, n, roof=.95):
    c, w = (x0 + x1) / 2, x1 - x0; box("wall", c, 0, w, H, y, y + 1.6); windows(x0, x1, .14, .34, y, n); windows(x0, x1, .88, .50, y, n)
    if H > 2.1: windows(x0, x1, 1.72, .34, y, n)
    for z in (.72, 1.58, H - .06): box("trim", c, z, w + .05, .07, y - .09, y + 1.65)
    for k in range(n + 1): x = x0 + k * w / n; box("trim", x, 0, .075, H, y - .10, y); pinnacle(x, y - .02, H, .62, .085)
    slab("roof", [(x0, H), (x1, H), (x1 - .25, H + roof), (x0 + .25, H + roof)], y + .25, y + 1.35); box("snow", c, H + roof - .02, w - .5, .05, y + .22, y + 1.38)
    for k in range(int(w / .9)): x = x0 + (k + .5) * w / int(w / .9); box("wall", x, H + .1, .2, .3, y + .1, y + .5); slab("roof", [(x - .14, H + .4), (x + .14, H + .4), (x, H + .68)], y + .08, y + .6); box("lit", x, H + .16, .10, .18, y + .09, y + .12)
def tower(x, y, w, H, spire):
    box("wall", x, 0, w, H, y, y + w)
    for z in (1.58, 2.4, H - .08): box("trim", x, z, w + .12, .09, y - .07, y + w + .06)
    windows(x - w / 2 + .05, x + w / 2 - .05, H - .85, .42, y, 2); windows(x - w / 2 + .05, x + w / 2 - .05, .88, .50, y, 2); windows(x - w / 2 + .05, x + w / 2 - .05, .14, .34, y, 2)
    for a in (-1, 1):
        for b in (0, 1): pinnacle(x + a * w / 2, y + b * w, H - .5, 1.25, .12)
    spin("roof", [(w * .52, 0), (w * .30, spire * .3), (w * .10, spire * .75), (.015, spire)], x, y + w / 2, 8, H, math.pi / 8); spin("gold", [(.0, 0), (.05, .05), (.0, .10), (.012, .11), (.0, .36)], x, y + w / 2, 6, H + spire - .03)
def parliament():
    for s in (-1, 1): wing(*sorted((s * 1.9, s * 4.3)), 0, 2.45, 5); wing(*sorted((s * 5.6, s * 10.9)), .12, 2.25, 11); tower(s * 4.95, -.15, 1.25, 3.2, 1.7); tower(s * 11.5, -.15, 1.25, 3.0, 1.6); tower(s * 1.95, -.30, .78, 4.6, 2.3); wing(*sorted((s * 11.9, s * 13.2)), .12, 2.0, 3, .7)
    box("wall", 0, 0, 3.4, 3.1, -.45, 1.8); windows(-1.55, 1.55, .14, .34, -.45, 5); windows(-1.55, 1.55, .92, .72, -.45, 5); windows(-1.55, 1.55, 2.1, .42, -.45, 5); slab("trim", [(-1.0, 3.1), (1.0, 3.1), (0, 4.0)], -.5, -.2); windows(-.4, .4, 3.2, .16, -.5, 2)
    for z in (.76, 1.95, 3.04): box("trim", 0, z, 3.5, .08, -.55, 1.8)
    for k in range(6): pinnacle(-1.65 + k * .66, -.48, 3.1, .85 if k in (0, 5) else .6, .11)
    y = 1.5; spin("wall", [(1.62, 2.6), (1.62, 4.45), (1.70, 4.5), (1.70, 4.6), (1.5, 4.62)], 0, y, 32)
    for k in range(16):
        a = 2 * math.pi * (k + .5) / 16; pinnacle(1.72 * math.cos(a), y + 1.72 * math.sin(a), 3.4, 2.0, .13); b = 2 * math.pi * k / 16; X, Y = 1.63 * math.cos(b), y + 1.63 * math.sin(b)
        if math.sin(b) < .3: n = len(arch(0, 0, .3, .6, True)); P = arch(0, 3.45, .30, .55, True); t = (-math.sin(b), math.cos(b)); geo("lit", [(X * 1.012 + t[0] * u, y + (Y - y) * 1.012 + t[1] * u, z) for u, z in P], [tuple(range(n))])
        prof = [(1.52, 4.6), (1.52, 5.0), (1.42, 5.5), (1.18, 6.0), (.85, 6.45), (.50, 6.8), (.36, 6.95)]
        for (r0, z0), (r1, z1) in zip(prof, prof[1:]): d = .028; c, s = math.cos(a), math.sin(a); geo("trim", [((r + e) * c + s * u, y + (r + e) * s - c * u, z) for r, z in ((r0, z0), (r1, z1)) for e, u in ((0, -d), (.055, -d), (.055, d), (0, d))], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    spin("roof", prof, 0, y, 32); spin("trim", [(.36, 6.93), (.40, 6.98), (.30, 7.02), (.30, 7.5), (.38, 7.54), (.30, 7.6), (.05, 8.9), (0, 8.95)], 0, y, 8); spin("lit", [(.31, 7.08), (.31, 7.44)], 0, y, 8, 0, .2); spin("gold", [(0, 8.85), (.08, 8.95), (0, 9.05), (.02, 9.06), (0, 9.5)], 0, y, 6)
    for k in range(38): x = -13.3 + k * .72; slab("dark", arch(x, -.62, .5, .24), -1.06, -1.0)
    box("wall", 0, -.75, 27.4, .75, -1.02, 0); box("trim", 0, -.06, 27.5, .07, -1.1, 0); box("snow", 0, .01, 27.4, .04, -1.05, -.6)
def floodlight(y0=-1.0):
    for x in range(-13, 14, 2): light("AREA", (x, y0 - 2.6, -.2), (x * .97, .6, 3.0), 20, (1., .74, .38), 1.2)
    for s in (-1, 1): light("AREA", (s * 3.5, -3, 3.5), (0, 1.5, 6.0), 85, (1., .76, .42), .8)

def castle():
    mat("wall", 0xe9d2a0, .85, bump=.3, scale=2, emit=.05); mat("trim", 0xfaedc8, .8, emit=.07); mat("copper", 0x5d9c86, .5, scale=5, vary=.25, emit=.06); mat("lit", 0xffa840, .5, emit=.95, vary=.3); mat("dark", 0x241c28, .3); mat("gold", 0xf6c65a, .3, metal=.8, emit=.5); mat("snow", 0xdfe8ff, .9, bump=.6, scale=2, vary=.05); mat("rock", 0x4c5270, .95, bump=1., scale=1.2, vary=.35)
    for c, w, H, y in ((-8.2, 6.2, 2.2, .3), (8.2, 6.2, 2.2, .3), (-3.6, 3.6, 2.5, 0), (3.6, 3.6, 2.5, 0), (0, 3.8, 3.0, -.4)):
        box("wall", c, 0, w, H, y, y + 2); n = round(w / .42); windows(c - w / 2 + .08, c + w / 2 - .08, .2, .32, y, n); windows(c - w / 2 + .08, c + w / 2 - .08, .95, .44, y, n); windows(c - w / 2 + .08, c + w / 2 - .08, 1.72, .22, y, n)
        for z in (.75, 1.58, H - .08): box("trim", c, z, w + .1, .08, y - .08, y + 2)
        slab("copper", [(c - w / 2, H), (c + w / 2, H), (c + w / 2 - .35, H + .7), (c - w / 2 + .35, H + .7)], y + .2, y + 1.8); box("snow", c, H + .68, w - .7, .06, y + .18, y + 1.8)
    spin("wall", [(1.15, 2.9), (1.15, 4.3), (1.25, 4.35), (1.25, 4.45), (1.1, 4.5)], 0, .7, 32); spin("copper", [(1.16, 4.45), (1.2, 4.9), (1.05, 5.4), (.7, 5.85), (.3, 6.1), (.28, 6.5), (.34, 6.55), (.0, 7.1)], 0, .7, 32); spin("gold", [(0, 7.0), (.07, 7.1), (0, 7.2), (0, 7.6)], 0, .7, 6)
    for k in range(24): a = 2 * math.pi * k / 24; box("trim", 1.2 * math.cos(a), 2.95, .09, 1.35, .7 + 1.2 * math.sin(a) - .05, .7 + 1.2 * math.sin(a) + .05)
    rnd = random.Random(4); n, m = 90, 16; V, F = [], []
    for j in range(m):
        for i in range(n): u, t = i / (n - 1) * 2 - 1, j / (m - 1); bump_ = .18 * math.sin(i * 1.7 + j * 2.1) + .15 * math.sin(i * .6 - j) + rnd.uniform(-.12, .12); V.append((u * (12.5 + 5 * t), -.4 - 6 * t + bump_, -5.2 * t ** 1.05 * (1 if abs(u) < .75 else 1) - max(0, abs(u) - .72) * 8 * (1 - t) + bump_ * .7 - .02))
    F = [(j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1, j * n + i + 1) for j in range(m - 1) for i in range(n - 1)]; geo("rock", V, F)
    box("rock", 0, -1.0, 22.5, 1.02, .45, 2)
    mat("fir", 0x2c5a4e, .9, scale=6, vary=.35)
    for k in range(900):                         # a wooded, snowy slope
        i, j = rnd.randrange(3, n - 3), rnd.randrange(1, m - 1); x, y, z = V[j * n + i]; x += rnd.uniform(-.15, .15); h = rnd.uniform(.55, 1.0) * (.6 + .05 * j)
        for q in range(3): r = h * (.34 - .09 * q); b = h * .27 * q; spin("fir", [(r, 0), (r * .25, h * .42)], x, y, 7, z + b, k); spin("snow", [(r * .72, h * .13), (r * .2, h * .45)], x, y - .015, 7, z + b + .012, k)
    for z, w, y in ((-1.0, 13.5, -1.7), (-2.7, 17, -3.6)): box("wall", 0, z - .5, w, .75, y, y + .8); box("snow", 0, z + .25, w, .07, y - .02, y + .8); [box("lit", -w / 2 + (k + .5) * w / 9, z - .2, .10, .2, y - .02, y) for k in range(9)]
    for x in range(-11, 12, 2): light("AREA", (x, -2.4, .1), (x, .6, 2.4), 17, (1., .76, .42), 1.)

def city():
    sc = bpy.context.scene; sc.cycles.samples = int(opt.get("samples", 160)); parliament_mats(); parliament(); mat("hill", 0x101638, 1.); mat("town", 0x3a3154, .9, vary=.3); mat("deck", 0xd9c9a0, .8, emit=.06, vary=.1); mat("steel", 0x2b3350, .5, metal=.5); mat("bulb", 0xffd890, .5, emit=9.); mat("quay", 0x7a7690, .9, bump=.6, scale=4, vary=.25); rnd = random.Random(2)
    for s in (-1, 1):                            # the town on both sides
        x = 14.2
        while x < 46: w, h = rnd.uniform(1.4, 2.6), rnd.uniform(1.5, 2.7); y = rnd.uniform(.8, 2.4); box("town", s * (x + w / 2), -.7, w, h + .7, y, y + 2); slab("roof", [(s * (x + w / 2) - w / 2, h), (s * (x + w / 2) + w / 2, h), (s * (x + w / 2) + w * .3, h + .6), (s * (x + w / 2) - w * .3, h + .6)], y + .1, y + 1.8); box("snow", s * (x + w / 2), h + .58, w * .62, .06, y + .1, y + 1.8); n = int(w / .26); [box("lit", s * (x + w / 2) - w / 2 + (k + .5) * w / n, z0, .10, .19, y - .02, y) for k in range(n) for z0 in (.15, .6, 1.05, 1.5) if z0 < h - .3 and rnd.random() > .45]; x += w + .05
        box("wall", s * 30, -.75, 33, .75, -.9, 1); box("snow", s * 30, 0, 33, .05, -.95, .5)
    for k in range(80): x = -39 + k; box("steel", x, 0, .035, .42, -.92, -.88); spin("bulb", [(0, .40), (.06, .46), (0, .53)], x, -.9, 6)
    for c, y, r, h in ((-26, 34, 26, 7), (24, 40, 30, 9), (2, 46, 30, 6)): spin("hill", [(r, -1), (r * .8, h * .5), (r * .45, h * .85), (0, h)], c, y, 40)
    # ripples on the Danube
    m = D.materials.new("water"); MATS["water"] = m; m.use_nodes = True; N, K = m.node_tree.nodes, m.node_tree.links; b = N["Principled BSDF"]; b.inputs["Base Color"].default_value = (.006, .016, .055, 1); b.inputs["Roughness"].default_value = .09; g = N.new("ShaderNodeNewGeometry"); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.55, 1.9, 1); K.new(g.outputs["Position"], mp.inputs["Vector"]); n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 1.7; n.inputs["Detail"].default_value = 5; K.new(mp.outputs["Vector"], n.inputs["Vector"]); q = N.new("ShaderNodeBump"); q.inputs["Strength"].default_value = .32; q.inputs["Distance"].default_value = .12; K.new(n.outputs["Fac"], q.inputs["Height"]); K.new(q.outputs["Normal"], b.inputs["Normal"]); geo("water", [(-90, -40, -.75), (90, -40, -.75), (90, 3, -.75), (-90, 3, -.75)], [(0, 1, 2, 3)])
    # the snowy bank in front
    V, F = [], []; n1, m1 = 120, 10
    for j in range(m1):
        for i in range(n1): x = -12 + i * .2017; V.append((x, -18.6 - j * .55, .62 - .10 * math.exp(-j) + .03 * math.sin(i * .5 + j) + .025 * math.sin(i * .23 - j * 1.7)))
    geo("snow", V, [(j * n1 + i, (j + 1) * n1 + i, (j + 1) * n1 + i + 1, j * n1 + i + 1) for j in range(m1 - 1) for i in range(n1 - 1)]); box("quay", 0, -1, 26, 1.56, -24, -18.62)
    # fireworks
    for k, (x, y, z, r, c) in enumerate(((-7.2, 6, 10.6, 2.7, 0xff5a86), (6.6, 7, 11.6, 3.1, 0xffc24a), (-1.6, 9, 13.6, 2.3, 0x6fd0ff), (11.6, 8, 8.6, 1.9, 0x8affb0), (-12.2, 8, 8.0, 1.8, 0xc79aff))):
        mat(f"fw{k}", c, .5, emit=6., vary=.1)
        for q_ in range(120): t, p = q_ * 2.39996, math.acos(1 - 2 * (q_ + .5) / 120); d = Vector((math.sin(p) * math.cos(t), math.sin(p) * math.sin(t), math.cos(p))); R = r * rnd.uniform(.82, 1.05); pt = lambda u: Vector((x, y, z)) + d * R * u - Vector((0, 0, .32 * r * u * u)); a, b_ = rnd.uniform(.3, .62), 1.; P = [pt(a + (b_ - a) * i / 5) for i in range(6)]; side = d.cross(Vector((0, 1, 0))); side = side.normalized() if side.length > .01 else Vector((1, 0, 0)); geo(f"fw{k}", [tuple(v + side * s * .022 * (.15 + i / 5)) for i, v in enumerate(P) for s in (-1, 1)], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(5)]); spin(f"fw{k}", [(0, -.045), (.045, 0), (0, .045)], P[-1].x, P[-1].y, 5, P[-1].z)
    flush(smooth=("snow", "hill")); floodlight()
    for x in (-6, 0, 6): light("AREA", (x, -16, 5), (x, -20, .6), 60, (1., .80, .55), 2.)
    w = world((0, 0, 0), 1.); N, K = w.node_tree.nodes, w.node_tree.links; t = N.new("ShaderNodeTexCoord"); s = N.new("ShaderNodeSeparateXYZ"); K.new(t.outputs["Generated"], s.inputs[0]); r = N.new("ShaderNodeValToRGB"); e = r.color_ramp.elements; e[0].position = 0; e[0].color = (*lin(0x6b4a86), 1); e[1].position = .5; e[1].color = (*lin(0x070c2a), 1); x = e.new(.09); x.color = (*lin(0x453a80), 1); x = e.new(.24); x.color = (*lin(0x182258), 1); K.new(s.outputs["Z"], r.inputs[0])
    v = N.new("ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value = 90; K.new(t.outputs["Generated"], v.inputs["Vector"]); mth = N.new("ShaderNodeMath"); mth.operation = "LESS_THAN"; mth.inputs[1].default_value = .045; K.new(v.outputs["Distance"], mth.inputs[0]); ad = N.new("ShaderNodeMixRGB"); ad.blend_type = "ADD"; ad.inputs[2].default_value = (.7, .75, 1, 1); K.new(mth.outputs[0], ad.inputs[0]); K.new(r.outputs[0], ad.inputs[1]); K.new(ad.outputs[0], N["Background"].inputs[0])
    camera((0, -27.5, 2.2), (0, 0, 4.55), fov=54); shoot("budapest", 1920, 1200, q=82, glow=1.)

if WHAT == "facades":
    for k, (w, t, f, b) in enumerate(((0xd9a050, 0xf7e8c4, 4, 5), (0xc0604e, 0xf6e0cc, 5, 6), (0x7488b8, 0xe9eefa, 4, 5), (0x7fa27c, 0xf0f2de, 5, 6), (0xd6ac90, 0xfff3e0, 4, 5))): facade(f"facade-{k}", w, t, k + 1, f, b)
    facade("palace", 0xeeb034, 0xfff2cc, 2, 2, 3, True)
if WHAT == "parliament": reset(); parliament_mats(); parliament(); flush(); floodlight(); light("AREA", (0, -30, 26), (0, 0, 3), 5200, (.5, .6, 1.), 14); world((.3, .36, .8), .22); camera((0, -60, 4.35), (0, 0, 4.35), 28.4); shoot("parliament", 2048, 768, True, glow=.5)
if WHAT == "castle": reset(); castle(); flush(smooth=("rock",)); light("AREA", (-14, -26, 22), (0, 0, 0), 5200, (.55, .66, 1.), 10); world((.3, .36, .8), .3); camera((0, -60, 1.1), (0, 0, 1.1), 27); shoot("castle", 1536, 768, True, glow=.5)
if WHAT == "city": reset(); city()
