/* ==========================================================================
   hedgehog3d.js — the two hedgehogs for the 3D games. The models are sculpted
   in Blender by tools/hedgehogs.py and stored in assets/models/*.bin.
   Classic script: the caller passes its THREE module in.

     await Hedgehog3D.load(THREE)      -> fetch both models (call once, before build)
     Hedgehog3D.build(THREE, i)        -> THREE.Group (i = 0: Chouriço, 1: Casteiro)
         feet at y = 0, about 1.2 units tall, facing +z
     Hedgehog3D.pose(group, pose, t)   -> animate: "stand" | "walk" | "jump" | "happy" | "sad"
         t = time in seconds, group.userData.walk = distance walked (for "walk")
     Hedgehog3D.read(THREE, url)       -> Promise of { bones, prims: [{ mat, part, geo }] } for any .bin model

   One skinned mesh per material; the bones have no rotation at rest, so `pose`
   can set plain angles.
   ========================================================================== */
(function () {
  "use strict";

  const LOOKS = [{ name: "Chouriço" }, { name: "Casteiro" }], data = [];
  const src = (document.currentScript && document.currentScript.src) || "assets/js/hedgehog3d.js";
  const base = src.replace(/js\/hedgehog3d\.js.*$/, "models/"), ver = (src.match(/\?.*$/) || [""])[0];

  // .bin = length of the JSON (uint32), the JSON, then the arrays it points to
  async function read(THREE, url) {
    const r = await fetch(url); if (!r.ok) throw new Error(url + " " + r.status);
    const buf = await r.arrayBuffer(), n = new DataView(buf).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n;
    const lut = new Float32Array(256).map((_, k) => { const c = k / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
    const prims = info.prims.map((e) => {
      const geo = new THREE.BufferGeometry(), B = THREE.BufferAttribute, rgb = new Uint8Array(buf, o + e.c, e.nv * 3), col = new Uint16Array(e.nv * 3), q = new Int16Array(buf, o + e.p, e.nv * 3), pos = new Float32Array(e.nv * 3), k = info.scale / 32767;
      for (let j = 0; j < pos.length; j++) { pos[j] = q[j] * k; col[j] = lut[rgb[j]] * 65535; }
      geo.setAttribute("position", new B(pos, 3)); geo.setAttribute("normal", new B(new Int8Array(buf, o + e.n, e.nv * 3), 3, true)); geo.setAttribute("color", new B(col, 3, true));
      geo.setIndex(new B(new Uint32Array(buf, o + e.i, e.ni), 1));
      if (e.j != null) {
        const j2 = new Uint8Array(buf, o + e.j, e.nv * 2), w1 = new Uint8Array(buf, o + e.w, e.nv), J = new Uint8Array(e.nv * 4), W = new Uint8Array(e.nv * 4);
        for (let v = 0; v < e.nv; v++) { J[v * 4] = j2[v * 2]; J[v * 4 + 1] = j2[v * 2 + 1]; W[v * 4] = 255 - w1[v]; W[v * 4 + 1] = w1[v]; }
        geo.setAttribute("skinIndex", new B(J, 4)); geo.setAttribute("skinWeight", new B(W, 4, true));
      }
      return { mat: e.mat, part: e.part, geo };
    });
    return { bones: info.bones, prims };
  }
  let loading;
  const load = (THREE) => (loading ||= Promise.all([0, 1].map((i) => read(THREE, base + "hedgehog-" + i + ".bin" + ver))).then((d) => { data.push(...d); }));

  function build(THREE, i) {
    const d = data[i]; if (!d) throw new Error("Hedgehog3D.load first");
    const S = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), mats = d.mats ||= {
      soft: S({ roughness: 0.95, side: THREE.DoubleSide }), hair: S({ roughness: 1, side: THREE.DoubleSide }), cloth: S({ roughness: 0.6, side: THREE.DoubleSide }), gloss: S({ roughness: 0.12 }), nose: S({ roughness: 0.38 }), gold: S({ roughness: 0.25, metalness: 0.8, emissive: 0x6b4300, emissiveIntensity: 0.5 }), light: new THREE.MeshBasicMaterial({ vertexColors: true }),
    };
    const root = new THREE.Group(), bones = d.bones.map(([name]) => { const b = new THREE.Bone(); b.name = name; return b; });
    d.bones.forEach(([, up, at], k) => { const from = up < 0 ? [0, 0, 0] : d.bones[up][2]; bones[k].position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]); (up < 0 ? root : bones[up]).add(bones[k]); });
    root.updateMatrixWorld(true); const sk = new THREE.Skeleton(bones);
    for (const { mat, geo } of d.prims) { const m = new THREE.SkinnedMesh(geo, mats[mat]); m.frustumCulled = false; m.castShadow = mat === "soft" || mat === "cloth"; root.add(m); m.bind(sk, new THREE.Matrix4()); }
    const by = (n) => bones[d.bones.findIndex((b) => b[0] === n)];
    root.userData = { body: by("body"), head: by("head"), eyes: [by("eye0"), by("eye1")], arms: [by("arm0"), by("arm1")], feet: [by("foot0"), by("foot1")], rest: ["foot0", "foot1"].map((n) => by(n).position.clone()), walk: 0, name: LOOKS[i].name };
    return root;
  }

  function pose(g, p, t = 0) {
    const u = g.userData; if (!u.body) return;
    const { body, head, eyes, arms, feet, rest } = u;
    let bob = 0, tilt = 0, headX = 0, headZ = 0, armZ = 0, eyeY = 1, sway = 0;
    const footY = [0, 0], footZ = [0, 0];                                   // from where they stand
    if (p === "walk") {
      const w = u.walk * 3.2;
      bob = Math.abs(Math.sin(w)) * 0.07; sway = Math.sin(w) * 0.06;
      footZ[0] = Math.sin(w) * 0.13; footZ[1] = -Math.sin(w) * 0.13;
      footY[0] = Math.max(0, Math.cos(w)) * 0.08; footY[1] = Math.max(0, -Math.cos(w)) * 0.08;
      tilt = 0.04;
    } else if (p === "jump") {
      armZ = 1.7; tilt = -0.16; footY[0] = footY[1] = 0.08; eyeY = 1.08;
    } else if (p === "happy") {
      bob = Math.abs(Math.sin(t * 7)) * 0.18; armZ = 2.3 + Math.sin(t * 14) * 0.3; eyeY = 1.08; headZ = Math.sin(t * 7) * 0.1; footY[0] = footY[1] = bob;
    } else if (p === "sad") {
      tilt = 0.03; headX = 0.07; headZ = 0.12; armZ = 0; eyeY = 0.7;
    } else {
      bob = Math.sin(t * 2.4) * 0.015; headZ = Math.sin(t * 1.3) * 0.04;
    }
    // blink now and then
    if (p !== "happy" && p !== "sad" && (t % 3.7) < 0.12) eyeY = 0.12;
    body.position.y = bob; body.rotation.x = tilt; body.rotation.z = sway;
    head.rotation.x = headX; head.rotation.z = headZ;
    eyes.forEach((e) => { e.scale.y = eyeY; });
    arms.forEach((a, k) => { a.rotation.z = (k ? 1 : -1) * armZ; a.rotation.x = p === "walk" ? Math.sin(u.walk * 3.2) * (k ? 0.55 : -0.55) : 0; });
    feet.forEach((f, k) => { f.position.y = rest[k].y + footY[k]; f.position.z = rest[k].z + footZ[k]; });
  }

  window.Hedgehog3D = { load, read, build, pose, LOOKS };
})();
