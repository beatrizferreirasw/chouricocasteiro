/* ==========================================================================
   hedgehog3d.js — the two hedgehogs as 3D models, built from primitives with
   three.js. Classic script: the caller passes its THREE module in.

     Hedgehog3D.build(THREE, i)        -> THREE.Group (i = 0: Chouriço, 1: Casteiro)
         feet at y = 0, about 1.1 units tall, facing +z
     Hedgehog3D.pose(group, pose, t)   -> animate: "stand" | "walk" | "jump" | "happy" | "sad"
         t = time in seconds, group.userData.walk = distance walked (for "walk")

   Like the painting: she has a red bow and a red scarf, he has a green scarf.
   ========================================================================== */
(function () {
  "use strict";

  const LOOKS = [
    { name: "Chouriço", spikes: [0x6e4a2c, 0x8a5f3a, 0x4f331e], fur: 0x8a613d, face: 0xf1d6b3, scarf: 0xd7263d, scarf2: 0xf6f0e6, bow: 0xd7263d },
    { name: "Casteiro", spikes: [0x5a3b22, 0x74502f, 0x3e2815], fur: 0x6f4b2d, face: 0xe9cba5, scarf: 0x2f7a43, scarf2: 0xf2c14e, bow: null },
  ];

  function build(THREE, i) {
    const L = LOOKS[i] || LOOKS[0];
    const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0, ...o });
    const root = new THREE.Group();
    const body = new THREE.Group(); root.add(body);       // everything that bobs
    const add = (geo, m, x, y, z, sx = 1, sy = 1, sz = 1, parent = body) => {
      const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
      mesh.castShadow = true; parent.add(mesh); return mesh;
    };
    const S = (r, w = 24, h = 18) => new THREE.SphereGeometry(r, w, h);

    const furM = mat(L.fur), faceM = mat(L.face, { roughness: 0.85 }), dark = mat(0x1b1210, { roughness: 0.3 });

    // round body and the cream face/belly
    add(S(0.5, 32, 24), furM, 0, 0.55, -0.04, 0.98, 0.9, 1.04);
    add(S(0.28), faceM, 0, 0.36, 0.28, 1, 1.1, 0.55);              // belly
    const head = new THREE.Group(); head.position.set(0, 0.75, 0.24); body.add(head);
    add(S(0.27), faceM, 0, 0, 0.08, 1, 0.92, 0.9, head);             // face
    add(S(0.14), faceM, 0, -0.06, 0.3, 0.9, 0.75, 1.45, head);       // snout
    add(S(0.06, 16, 12), dark, 0, -0.04, 0.5, 1.1, 0.9, 1, head);    // nose
    const eyes = [];
    for (const sx of [-1, 1]) {
      const e = add(S(0.055, 16, 12), dark, sx * 0.12, 0.07, 0.29, 1, 1.25, 0.8, head); eyes.push(e);
      add(S(0.02, 8, 6), mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.6 }), sx * 0.12 + 0.018, 0.1, 0.335, 1, 1, 1, head);
      add(S(0.06, 12, 8), mat(0xff8a9a, { roughness: 1 }), sx * 0.2, -0.05, 0.25, 1, 0.7, 0.35, head).rotation.y = sx * 0.6;    // cheeks
      add(S(0.07, 12, 10), faceM, sx * 0.21, 0.2, 0.02, 1, 1, 0.6, head);                                                   // ears
    }
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 16, Math.PI), dark);
    mouth.position.set(0, -0.14, 0.41); mouth.rotation.set(0.25, 0, Math.PI); head.add(mouth);

    // spikes: instanced cones on the back and top of the body
    const spikeGeo = new THREE.ConeGeometry(0.06, 0.26, 6); spikeGeo.translate(0, 0.13, 0);
    const pts = [];
    const N = 420;
    for (let k = 0; k < N; k++) {
      const y = 1 - (k / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = k * 2.39996;
      const d = new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r);
      if ((d.z > 0.16 && d.y < 0.8) || (d.z > -0.1 && d.y < -0.15) || d.y < -0.5) continue;   // keep the face and belly clear
      pts.push(d);
    }
    const spikes = new THREE.InstancedMesh(spikeGeo, new THREE.MeshStandardMaterial({ roughness: 0.8 }), pts.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    pts.forEach((d, k) => {
      const dir = d.clone(); dir.y = dir.y * 0.9 + 0.12; dir.z -= 0.25; dir.normalize();   // spines sweep backwards
      q.setFromUnitVectors(up, dir);
      const len = 0.85 + ((k * 37) % 10) / 30;
      m4.compose(new THREE.Vector3(d.x * 0.47, 0.55 + d.y * 0.43, -0.04 + d.z * 0.5), q, new THREE.Vector3(1, len, 1));
      spikes.setMatrixAt(k, m4);
      spikes.setColorAt(k, c.setHex(L.spikes[k % 3]));
    });
    spikes.castShadow = true; body.add(spikes);

    // little arms and feet
    const arms = [], feet = [];
    for (const sx of [-1, 1]) {
      const arm = new THREE.Group(); arm.position.set(sx * 0.36, 0.48, 0.2); body.add(arm);
      add(S(0.085, 12, 10), faceM, 0, -0.08, 0.02, 0.8, 1.3, 0.8, arm); arms.push(arm);
      const foot = add(S(0.1, 14, 10), mat(0x4a3020), sx * 0.19, 0.06, 0.2, 1, 0.6, 1.4, root); feet.push(foot);
    }

    // scarf: a ring around the neck and a tail hanging in front
    const scarfM = mat(L.scarf, { roughness: 0.9 }), stripeM = mat(L.scarf2, { roughness: 0.9 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.08, 10, 32), scarfM);
    ring.rotation.x = Math.PI / 2 + 0.12; ring.position.set(0, 0.43, 0.05); ring.scale.set(1, 1.05, 1); ring.castShadow = true; body.add(ring);
    const tail = new THREE.Group(); tail.position.set(-0.2, 0.42, 0.52); tail.rotation.set(0.25, 0, 0.18); body.add(tail);
    add(new THREE.BoxGeometry(0.15, 0.32, 0.05), scarfM, 0, -0.16, 0, 1, 1, 1, tail);
    for (let k = 0; k < 2; k++) add(new THREE.BoxGeometry(0.152, 0.03, 0.054), stripeM, 0, -0.12 - k * 0.1, 0, 1, 1, 1, tail);

    // the other end flies behind, so the scarf also shows from the back
    const back = new THREE.Group(); back.position.set(0.12, 0.72, -0.5); back.rotation.set(0.9, 0, -0.25); body.add(back);
    add(new THREE.BoxGeometry(0.2, 0.52, 0.06), scarfM, 0, -0.2, -0.12, 1, 1, 1, back);
    for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry(0.204, 0.045, 0.066), stripeM, 0, -0.12 - k * 0.12, -0.12, 1, 1, 1, back);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.085, 10, 36), scarfM);
    collar.rotation.x = Math.PI / 2 + 0.2; collar.position.set(0, 0.53, -0.03); collar.scale.set(0.95, 1, 0.95); collar.castShadow = true; body.add(collar);

    // her bow
    if (L.bow) {
      const bm = mat(L.bow, { roughness: 0.55 });
      const bow = new THREE.Group(); bow.position.set(0.14, 0.42, -0.06); bow.scale.setScalar(1.5); bow.rotation.set(-0.2, 0.2, -0.45); head.add(bow);
      for (const sx of [-1, 1]) {
        const loop = add(S(0.1, 16, 12), bm, sx * 0.11, 0, 0, 1.2, 0.75, 0.45, bow); loop.rotation.z = sx * 0.35;
        const ribbon = add(new THREE.BoxGeometry(0.05, 0.13, 0.03), bm, sx * 0.05, -0.1, 0, 1, 1, 1, bow); ribbon.rotation.z = sx * 0.45;
      }
      add(S(0.05, 12, 10), bm, 0, 0, 0.01, 1, 1, 1, bow);
    }

    root.userData = { body, head, eyes, arms, feet, tail, back, walk: 0, name: L.name };
    return root;
  }

  function pose(g, p, t = 0) {
    const u = g.userData; if (!u.body) return;
    const { body, head, eyes, arms, feet, tail, back } = u;
    let bob = 0, tilt = 0, headX = 0, headZ = 0, armZ = 0.2, eyeY = 1.25, sway = 0;
    const footY = [0.06, 0.06], footZ = [0.2, 0.2];
    if (p === "walk") {
      const w = u.walk * 3.2;
      bob = Math.abs(Math.sin(w)) * 0.07; sway = Math.sin(w) * 0.06;
      footZ[0] = 0.2 + Math.sin(w) * 0.16; footZ[1] = 0.2 - Math.sin(w) * 0.16;
      footY[0] = 0.06 + Math.max(0, Math.cos(w)) * 0.08; footY[1] = 0.06 + Math.max(0, -Math.cos(w)) * 0.08;
      armZ = 0.3; tilt = 0.08;
    } else if (p === "jump") {
      armZ = 1.9; tilt = -0.12; footY[0] = footY[1] = 0.14;
    } else if (p === "happy") {
      bob = Math.abs(Math.sin(t * 7)) * 0.18; armZ = 2.4 + Math.sin(t * 14) * 0.3; eyeY = 1.4; headZ = Math.sin(t * 7) * 0.1;
    } else if (p === "sad") {
      tilt = 0.22; headX = 0.25; headZ = 0.15; armZ = 0.05; eyeY = 0.8;
    } else {
      bob = Math.sin(t * 2.4) * 0.015; headZ = Math.sin(t * 1.3) * 0.04;
    }
    // blink now and then
    if (p !== "happy" && p !== "sad" && (t % 3.7) < 0.12) eyeY = 0.15;
    body.position.y = bob; body.rotation.x = tilt; body.rotation.z = sway;
    head.rotation.x = headX; head.rotation.z = headZ;
    eyes.forEach((e) => { e.scale.y = eyeY; });
    arms.forEach((a, k) => { a.rotation.z = (k ? 1 : -1) * armZ; });
    feet.forEach((f, k) => { f.position.y = footY[k]; f.position.z = footZ[k]; });
    back.rotation.x = 0.75 + Math.sin(t * 9) * (p === "walk" ? 0.16 : 0.03) + (p === "walk" ? 0.35 : 0) + (p === "jump" ? 0.8 : 0);
    if (tail) tail.rotation.x = 0.25 + Math.sin(t * 3) * 0.06 + (p === "walk" ? 0.2 : 0) + (p === "jump" ? -0.5 : 0);
  }

  window.Hedgehog3D = { build, pose, LOOKS };
})();
