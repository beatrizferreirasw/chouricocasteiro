/* ==========================================================================
   hedgehog3d.js — the two hedgehogs as 3D models, built in code with three.js.
   Classic script: the caller passes its THREE module in.

     Hedgehog3D.build(THREE, i)        -> THREE.Group (i = 0: Chouriço, 1: Casteiro)
         feet at y = 0, about 1.2 units tall, facing +z
     Hedgehog3D.pose(group, pose, t)   -> animate: "stand" | "walk" | "jump" | "happy" | "sad"
         t = time in seconds, group.userData.walk = distance walked (for "walk")

   Both: cream fur, banded quills, big brown ears, pink paws. She has a pink
   polka-dot bow, lashes and a gold necklace; he has a red bow tie.
   ========================================================================== */
(function () {
  "use strict";

  const LOOKS = [
    { name: "Chouriço", fur: 0xf2d8ae, mask: 0xb98f80, blush: 0xf0aa92, band: 0x4a2f22 },
    { name: "Casteiro", fur: 0xe9cb9c, mask: 0xa98170, blush: 0xe2ac8c, band: 0x35221a },
  ];
  const BODY = { c: [0, 0.46, 0], r: [0.42, 0.42, 0.37] }, HEAD = { c: [0, 0, 0], r: [0.365, 0.3, 0.32] };
  const smooth = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
  // where quills grow, for a direction d on the head or body
  const quillEdge = (d, head) => (head ? Math.max(-0.12, (d.y - 0.62) * 1.75) : d.y > -0.72 ? 0.02 - Math.max(0, -d.y - 0.3) * 0.7 : -9) - d.z;

  function build(THREE, i) {
    const L = LOOKS[i] || LOOKS[0], C = (h) => new THREE.Color(h);
    const mats = {}, mat = (color, o = {}) => (mats[new THREE.Color(color).getHexString() + JSON.stringify(o)] ||= new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o }));
    const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(); root.add(body); head.position.set(0, 0.81, 0.06); body.add(head);
    const add = (parent, geo, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; parent.add(o); return o; };
    const ball = new THREE.SphereGeometry(1, 20, 14), tiny = new THREE.SphereGeometry(1, 10, 8);
    const rnd = (k) => { const x = Math.sin(k * 127.1 + i * 31.7) * 43758.5453; return x - Math.floor(x); };

    /* colour of the coat at a point: cream, mauve mask round eyes and snout, rosy cheeks, dark under the quills */
    const fur = C(L.fur), mask = C(L.mask), blush = C(L.blush), pale = C(0xfbebd0), under = C(0x4b3225);
    function coat(d, isHead, out) {
      out.copy(fur);
      if (isHead) {
        const ax = Math.abs(d.x), snout = Math.hypot(d.x * 1.1, (d.y + 0.16) * 1.35), eye = Math.hypot(ax - 0.43, (d.y - 0.12) * 1.1);
        out.lerp(pale, smooth(0.15, 0.6, d.y) * 0.7);
        if (d.z > 0) { out.lerp(blush, (1 - smooth(0.08, 0.3, Math.hypot(ax - 0.66, d.y + 0.2))) * 0.6); out.lerp(mask, (1 - smooth(0.16, 0.5, snout)) * 0.95); out.lerp(mask, (1 - smooth(0.12, 0.32, eye)) * 0.6); }
      } else out.lerp(pale, smooth(0.4, 1, d.z) * 0.4);
      return out.lerp(under, smooth(-0.05, 0.08, quillEdge(d, isHead)));
    }
    const skinM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    const hairM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
    const up = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(), v3 = () => new THREE.Vector3();

    // quill: cream at the root and the tip, a dark band between
    const quillGeo = new THREE.ConeGeometry(1, 1, 3, 4, true).translate(0, 0.5, 0);
    { const p = quillGeo.attributes.position, a = new Float32Array(p.count * 3), root_ = C(0xb99a74), band = C(L.band), tip = C(0xfff0d2); for (let k = 0; k < p.count; k++) { const y = p.getY(k); col.copy(root_).lerp(band, smooth(0.05, 0.3, y)).lerp(tip, smooth(0.5, 0.75, y)); a.set([col.r, col.g, col.b], k * 3); } quillGeo.setAttribute("color", new THREE.BufferAttribute(a, 3)); }
    const quillM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
    const furGeo = new THREE.ConeGeometry(1, 1, 3, 1, true).translate(0, 0.5, 0), hairs3 = new THREE.ConeGeometry(1, 1, 3, 1, true).translate(0, 0.5, 0).toNonIndexed().attributes.position;

    function part(parent, S, isHead, nQuill, nFur) {
      const geo = new THREE.SphereGeometry(1, 56, 40), p = geo.attributes.position, a = new Float32Array(p.count * 3), d = v3();
      for (let k = 0; k < p.count; k++) { d.fromBufferAttribute(p, k); coat(d, isHead, col); a.set([col.r, col.g, col.b], k * 3); }
      geo.setAttribute("color", new THREE.BufferAttribute(a, 3)); add(parent, geo, skinM, ...S.c, ...S.r);
      const each = (n, fn) => { for (let k = 0; k < n; k++) { const y = 1 - (k + 0.5) / n * 2, r = Math.sqrt(1 - y * y), th = k * 2.399963; d.set(Math.cos(th) * r, y, Math.sin(th) * r); fn(d.clone(), k); } };
      const at = (e, sink) => new THREE.Vector3(S.c[0] + e.x * S.r[0] * sink, S.c[1] + e.y * S.r[1] * sink, S.c[2] + e.z * S.r[2] * sink), normal = (e) => new THREE.Vector3(e.x / S.r[0], e.y / S.r[1], e.z / S.r[2]).normalize();
      const make = (list, g, m, shadow) => { const o = new THREE.InstancedMesh(g, m, list.length); list.forEach((e, k) => { q.setFromUnitVectors(up, e.dir.normalize()); o.setMatrixAt(k, m4.compose(e.pos, q, new THREE.Vector3(e.w, e.len, e.w))); o.setColorAt(k, e.col); }); o.castShadow = shadow; o.frustumCulled = false; parent.add(o); };
      const quills = [], hairs = [];
      each(nQuill, (e, k) => {
        const edge = quillEdge(e, isHead) + (rnd(k) - 0.5) * 0.08; if (edge < 0 || (isHead && e.y < -0.45)) return;
        const dir = normal(e); dir.x += (rnd(k + 9) - 0.5) * 0.34; dir.y += (isHead ? 0.18 : 0.02) + (rnd(k + 5) - 0.5) * 0.3; dir.z -= 0.28;
        quills.push({ pos: at(e, 0.95), dir, len: (0.17 + rnd(k + 3) * 0.07) * (0.62 + 0.38 * smooth(0, 0.3, edge)), w: 0.019, col: C(0xffffff).multiplyScalar(0.82 + rnd(k + 2) * 0.24) });
      });
      each(nFur, (e, k) => {
        if (quillEdge(e, isHead) > 0.06) return; const nose = isHead && e.z > 0.3 ? smooth(0.2, 0.62, Math.hypot(e.x, (e.y + 0.1) * 1.2)) : 1; if (nose < 0.12) return; if (isHead && e.z > 0 && Math.hypot(Math.abs(e.x) - 0.43, e.y - 0.12) < 0.25) return;
        // hair lies outwards from the nose on the face, downwards on the body
        const n = normal(e), n0 = n.clone(), flow = isHead ? new THREE.Vector3(e.x * 1.3, e.y * 1.1 + 0.1, -0.25) : new THREE.Vector3(e.x * 0.5, -0.9, 0.1); flow.addScaledVector(n, -flow.dot(n)).normalize(); flow.x += (rnd(k) - 0.5) * 0.5; flow.y += (rnd(k + 7) - 0.5) * 0.5; const dir = flow.addScaledVector(n, 0.42);
        coat(e, isHead, col); hairs.push({ pos: at(e, 0.985), dir, n: n0, len: (0.055 + rnd(k + 1) * 0.055) * (0.45 + 0.55 * nose), w: 0.0085, col: col.clone().multiplyScalar(0.9 + rnd(k + 4) * 0.2) });
      });
      make(quills, quillGeo, quillM, true);
      // the hairs are one mesh lit like the skin under them, so the coat looks soft
      const N = hairs3.count, P = new Float32Array(hairs.length * N * 3), Q = new Float32Array(P.length), K = new Float32Array(P.length), v = v3();
      hairs.forEach((h, j) => { q.setFromUnitVectors(up, h.dir.normalize()); m4.compose(h.pos, q, new THREE.Vector3(h.w, h.len, h.w)); for (let k = 0; k < N; k++) { const o = (j * N + k) * 3, tip = hairs3.getY(k) > 0.5 ? 1.05 : 0.9; v.fromBufferAttribute(hairs3, k).applyMatrix4(m4).toArray(P, o); h.n.toArray(Q, o); K[o] = h.col.r * tip; K[o + 1] = h.col.g * tip; K[o + 2] = h.col.b * tip; } });
      const coatGeo = new THREE.BufferGeometry(); [["position", P], ["normal", Q], ["color", K]].forEach(([name, a2]) => coatGeo.setAttribute(name, new THREE.BufferAttribute(a2, 3))); const cm = new THREE.Mesh(coatGeo, hairM); cm.receiveShadow = true; parent.add(cm);
    }
    part(body, BODY, false, 1500, 2600); part(head, HEAD, true, 1050, 2600);

    /* face */
    const maskM = mat(L.mask, { roughness: 0.9 }), dark = mat(0x21161a, { roughness: 0.22 }), line = mat(0x4a2c28), white = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.9 });
    add(head, ball, maskM, 0, -0.06, 0.275, 0.14, 0.1, 0.15); add(head, ball, mat(0x4b3436, { roughness: 0.3 }), 0, -0.012, 0.415, 0.058, 0.046, 0.045);
    for (const s of [-1, 1]) add(head, tiny, dark, s * 0.026, -0.018, 0.452, 0.012, 0.012, 0.008);
    const tube = (pts, r, m, parent, n = 24) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((a) => new THREE.Vector3(...a))), n, r, 6), m); o.castShadow = true; parent.add(o); return o; };
    tube([[-0.175, -0.07, 0.29], [-0.12, -0.12, 0.345], [-0.05, -0.128, 0.398], [0, -0.112, 0.418], [0.05, -0.128, 0.398], [0.12, -0.12, 0.345], [0.175, -0.07, 0.29]], 0.0075, line, head, 32);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) tube([[s * 0.12, -0.045 - k * 0.022, 0.335], [s * 0.24, -0.05 - k * 0.045, 0.35], [s * 0.37, -0.035 - k * 0.085, 0.3]], 0.0018, line, head, 8);
    const eyes = [];
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(s * 0.152, 0.036, 0.262); e.rotation.set(-0.08, s * 0.32, 0); head.add(e); eyes.push(e); const r = i ? 0.062 : 0.068;
      add(e, ball, mat(0xfff8f0, { roughness: 0.25 }), 0, 0, 0, r, r, r * 0.8); add(e, ball, mat(0x2a1512, { roughness: 0.08 }), -s * 0.004, 0, 0.0125, r * 0.9, r * 0.92, r * 0.8);
      add(e, tiny, white, 0.02, 0.025, 0.058, 0.0125, 0.0145, 0.008); add(e, tiny, white, -0.018, -0.022, 0.06, 0.006, 0.006, 0.005);
      if (!i) for (let k = 0; k < 5; k++) { const a = Math.PI / 2 - s * (0.05 + k * 0.27), l = add(e, furGeo, dark, Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98, 0.022, 0.0065, 0.05, 0.0065); l.rotation.set(0.5, 0, a - Math.PI / 2); }
      const ear = new THREE.Group(); ear.position.set(s * 0.315, 0.185, 0.045); ear.rotation.set(0.05, s * 0.45, -s * 0.5); head.add(ear);
      add(ear, ball, mat(0x7b574c, { roughness: 0.95 }), 0, 0.03, 0, 0.108, 0.132, 0.036); add(ear, ball, mat(0xa87b6e, { roughness: 1 }), 0, 0.02, 0.021, 0.078, 0.1, 0.022);
    }

    /* paws */
    const armM = mat(new THREE.Color(L.fur).lerp(C(L.mask), 0.4)), pawM = mat(0xcf9a8c, { roughness: 0.7 }), limb = new THREE.CapsuleGeometry(0.062, 0.13, 6, 14), arms = [], feet = [];
    for (const s of [-1, 1]) {
      const arm = new THREE.Group(), in_ = new THREE.Group(); arm.position.set(s * 0.315, 0.53, 0.2); in_.rotation.x = -0.55; arm.add(in_); body.add(arm); arms.push(arm);
      add(in_, limb, armM, 0, -0.1, 0); add(in_, ball, pawM, 0, -0.215, 0.012, 0.05, 0.05, 0.045); for (let k = -1.5; k <= 1.5; k++) add(in_, tiny, pawM, k * 0.024, -0.262, 0.022, 0.014, 0.027, 0.016);
      const foot = new THREE.Group(); foot.position.set(s * 0.19, 0.06, 0.2); root.add(foot); feet.push(foot);
      add(foot, ball, pawM, 0, -0.005, 0.03, 0.088, 0.055, 0.135); for (let k = -1.5; k <= 1.5; k++) add(foot, tiny, pawM, k * 0.042, -0.022, 0.155 - Math.abs(k) * 0.012, 0.024, 0.026, 0.036);
    }

    /* what they wear */
    const collar = []; for (let k = -8; k <= 8; k++) { const a = k / 8 * 1.45; collar.push([Math.sin(a) * 0.425, 0.505 + (1 - Math.cos(a)) * 0.13, Math.cos(a) * 0.405]); }
    const loopGeo = new THREE.SphereGeometry(1, 24, 16); { const p = loopGeo.attributes.position; for (let k = 0; k < p.count; k++) { const u = (p.getX(k) + 1) / 2, f = 0.3 + 0.75 * Math.pow(u, 0.8); p.setY(k, p.getY(k) * f); p.setZ(k, p.getZ(k) * (0.6 + 0.4 * u)); } loopGeo.computeVertexNormals(); }
    function bow(parent, m, w, h, dots) {
      const g = new THREE.Group(); parent.add(g);
      for (const s of [-1, 1]) { const l = new THREE.Group(); l.rotation.y = s < 0 ? Math.PI : 0; g.add(l); add(l, loopGeo, m, w * 0.5, 0, 0, w * 0.52, h, w * 0.27);
        if (dots) for (const z of [-1, 1]) for (const [u, v] of [[0.2, 0], [0.5, 0.42], [0.5, -0.42], [0.72, 0.02], [0.86, 0.5], [0.86, -0.5]]) { const x = u * 2 - 1, f = 0.3 + 0.75 * Math.pow(u, 0.8), zz = Math.sqrt(Math.max(0.02, 1 - x * x - v * v)) * (0.6 + 0.4 * u); add(l, tiny, dots, w * 0.5 + x * w * 0.52, v * f * h, z * zz * w * 0.27, w * 0.07, w * 0.07, w * 0.03); } }
      add(g, ball, m, 0, 0, 0.004, w * 0.16, h * 0.42, w * 0.2); return g;
    }
    if (!i) {
      const b = bow(head, mat(0xf0708f, { roughness: 0.6 }), 0.165, 0.098, mat(0xfff6f2, { roughness: 0.7 })); b.position.set(0.17, 0.275, 0.2); b.rotation.set(-0.35, 0.3, -0.3);
      const gold = mat(0xffc93d, { roughness: 0.22, metalness: 0.75, emissive: 0x7a4e00, emissiveIntensity: 0.45 }); tube(collar, 0.0085, gold, body, 48); add(body, ball, gold, 0, 0.455, 0.425, 0.031, 0.031, 0.031); add(body, tiny, gold, 0, 0.49, 0.415, 0.011, 0.014, 0.011);
    } else {
      const red = mat(0xc4162f, { roughness: 0.5 }); tube(collar, 0.017, red, body, 48); const b = bow(body, red, 0.17, 0.1); b.position.set(0, 0.5, 0.435); b.rotation.x = -0.12;
    }

    // join the small still parts of each moving piece, one mesh per material
    const fuse = (g, keep = []) => {
      const sets = new Map(), used = [], base = new THREE.Matrix4(); g.updateWorldMatrix(true, true); base.copy(g.matrixWorld).invert();
      const visit = (o) => { if (keep.includes(o)) return; if (o.isMesh && !o.isInstancedMesh && !o.material.vertexColors) { if (!sets.has(o.material)) sets.set(o.material, []); sets.get(o.material).push(o); used.push(o); } o.children.forEach(visit); }; g.children.forEach(visit);
      for (const [m, list] of sets) {
        const geos = list.map((o) => (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(base, o.matrixWorld))), out = new THREE.BufferGeometry();
        for (const name of ["position", "normal"]) { const a = new Float32Array(geos.reduce((n, x) => n + x.attributes[name].array.length, 0)); let at = 0; for (const x of geos) { a.set(x.attributes[name].array, at); at += x.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(a, 3)); }
        const o = new THREE.Mesh(out, m); o.castShadow = g !== head && !eyes.includes(g); g.add(o);
      }
      used.forEach((o) => o.parent.remove(o));
    };
    eyes.forEach((e) => fuse(e)); arms.forEach((a) => fuse(a)); feet.forEach((f) => fuse(f)); fuse(head, eyes); fuse(body, [head, ...arms]);

    root.userData = { body, head, eyes, arms, feet, walk: 0, name: L.name };
    return root;
  }

  function pose(g, p, t = 0) {
    const u = g.userData; if (!u.body) return;
    const { body, head, eyes, arms, feet } = u;
    let bob = 0, tilt = 0, headX = 0, headZ = 0, armZ = 0.12, eyeY = 1, sway = 0;
    const footY = [0.06, 0.06], footZ = [0.2, 0.2];
    if (p === "walk") {
      const w = u.walk * 3.2;
      bob = Math.abs(Math.sin(w)) * 0.07; sway = Math.sin(w) * 0.06;
      footZ[0] = 0.2 + Math.sin(w) * 0.16; footZ[1] = 0.2 - Math.sin(w) * 0.16;
      footY[0] = 0.06 + Math.max(0, Math.cos(w)) * 0.08; footY[1] = 0.06 + Math.max(0, -Math.cos(w)) * 0.08;
      armZ = 0.25; tilt = 0.08;
    } else if (p === "jump") {
      armZ = 1.9; tilt = -0.12; footY[0] = footY[1] = 0.14; eyeY = 1.08;
    } else if (p === "happy") {
      bob = Math.abs(Math.sin(t * 7)) * 0.18; armZ = 2.3 + Math.sin(t * 14) * 0.3; eyeY = 1.08; headZ = Math.sin(t * 7) * 0.1; footY[0] = footY[1] = 0.06 + bob;
    } else if (p === "sad") {
      tilt = 0.12; headX = 0.2; headZ = 0.12; armZ = 0.02; eyeY = 0.7;
    } else {
      bob = Math.sin(t * 2.4) * 0.015; headZ = Math.sin(t * 1.3) * 0.04;
    }
    // blink now and then
    if (p !== "happy" && p !== "sad" && (t % 3.7) < 0.12) eyeY = 0.12;
    body.position.y = bob; body.rotation.x = tilt; body.rotation.z = sway;
    head.rotation.x = headX; head.rotation.z = headZ;
    eyes.forEach((e) => { e.scale.y = eyeY; });
    arms.forEach((a, k) => { a.rotation.z = (k ? 1 : -1) * armZ; a.rotation.x = p === "walk" ? Math.sin(u.walk * 3.2) * (k ? 0.5 : -0.5) : 0; });
    feet.forEach((f, k) => { f.position.y = footY[k]; f.position.z = footZ[k]; });
  }

  window.Hedgehog3D = { build, pose, LOOKS };
})();
