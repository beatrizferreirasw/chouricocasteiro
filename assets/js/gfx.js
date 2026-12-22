/* ==========================================================================
   gfx.js — shared look of the 3D games (ES module, needs the import map that
   maps "three" and "three/addons/").

     stage(canvas, scene, cam, opts) -> { renderer, resize(w, h), render(dt) }
         reflections, soft shadows, glow (bloom) and an automatic quality drop
         when the phone cannot keep up
     canvasTex, normalTex, snowNormal, waterNormal, rounded, bake, facade
   ========================================================================== */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
export { THREE };

export function stage(canvas, scene, cam, { exposure = 1, env = 0.4, bloom = 0.5, threshold = 1 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = exposure; renderer.info.autoReset = false;
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = env; pm.dispose();
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
  const glow = new UnrealBloomPass(new THREE.Vector2(4, 4), bloom, 0.55, threshold);
  composer.addPass(new RenderPass(scene, cam)); composer.addPass(glow); composer.addPass(new OutputPass());
  let tier = 0, W = 4, H = 4, sum = 0, n = 0; const ratio = () => Math.min([2, 1.5, 1.1][tier], devicePixelRatio || 1);
  function resize(w, h) { W = w; H = h; renderer.setPixelRatio(ratio()); renderer.setSize(w, h, false); composer.setPixelRatio(ratio()); composer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  function render(dt) {
    if (dt > 0 && dt < 0.12) { sum += dt; if (++n === 100) { if (sum / n > 1 / 40 && tier < 2) { tier++; glow.enabled = tier < 2; resize(W, H); } sum = n = 0; } }
    renderer.info.reset(); composer.render(dt);
  }
  return { renderer, resize, render, get tier() { return tier; } };
}

export function canvasTex(w, h, draw, repeat, srgb = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const x = new THREE.CanvasTexture(c); if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; if (repeat) x.wrapS = x.wrapT = THREE.RepeatWrapping; return x;
}
// normal map from a height function on a wrapping [0,1)² tile
export function normalTex(n, height, k) {
  const a = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) a[y * n + x] = height(x / n, y / n);
  return canvasTex(n, n, (g) => {
    const im = g.createImageData(n, n), at = (x, y) => a[((y + n) % n) * n + (x + n) % n];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = (at(x - 1, y) - at(x + 1, y)) * k, dy = (at(x, y - 1) - at(x, y + 1)) * k, l = Math.hypot(dx, dy, 1), i = (y * n + x) * 4; im.data[i] = (dx / l * 0.5 + 0.5) * 255; im.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; im.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0);
  }, true, false);
}
const waves = (list) => (u, v) => list.reduce((s, [a, b, p, k]) => s + Math.sin((u * a + v * b) * Math.PI * 2 + p) * k, 0);
export const waterNormal = () => normalTex(256, waves([[2, 3, 0, 1], [-3, 2, 1, 0.8], [5, -1, 2, 0.5], [1, 6, 4, 0.45], [-7, 4, 3, 0.25], [8, 7, 5, 0.18], [-4, -9, 1, 0.16]]), 9);
export const snowNormal = () => { const w = waves([[1, 2, 0, 1], [-3, 1, 1, 0.6], [4, 5, 2, 0.35], [-6, 5, 3, 0.25]]); return normalTex(128, (u, v) => w(u, v) + Math.random() * 0.5, 1.6); };
export const rounded = (w = 1, h = 1, d = 1, r = 0.08, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

// Merge still meshes, one per material: far fewer draw calls on phones.
export function bake(root, skip = []) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), sets = new Map(), used = [];
  const visit = (o) => {
    if (skip.includes(o)) return;
    if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material)) { const k = o.material.uuid + o.castShadow; if (!sets.has(k)) sets.set(k, []); sets.get(k).push(o); used.push(o); }
    o.children.forEach(visit);
  };
  root.children.forEach(visit);
  for (const list of sets.values()) {
    const geos = list.map((o) => { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); return g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); });
    const out = new THREE.BufferGeometry();
    for (const [name, size] of [["position", 3], ["normal", 3], ["uv", 2]]) {
      const arr = new Float32Array(geos.reduce((n, g) => n + g.attributes[name].count * size, 0)); let at = 0;
      for (const g of geos) { arr.set(g.attributes[name].array, at); at += g.attributes[name].array.length; }
      out.setAttribute(name, new THREE.BufferAttribute(arr, size));
    }
    const m = new THREE.Mesh(out, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = true; root.add(m);
  }
  used.forEach((o) => o.parent.remove(o));
}

// A Budapest apartment-house front: arched shops, tall framed windows, balconies, cornices.
export function facade(wall, trim, seed, floors = 4, bays = 5) {
  const W = 512, H = 640, lights = [], rnd = (i) => { const x = Math.sin(seed * 91.7 + i * 37.3) * 43758.5; return x - Math.floor(x); };
  const map = canvasTex(W, H, (g) => {
    const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, wall); s.addColorStop(1, "#4b3a4a"); g.fillStyle = wall; g.fillRect(0, 0, W, H); g.globalAlpha = 0.4; g.fillStyle = s; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    const base = 150, fh = (H - base - 26) / floors, bw = W / bays;
    g.fillStyle = "rgba(0,0,0,.18)"; for (let y = H - base; y < H; y += 19) g.fillRect(0, y, W, 2);
    const band = (y, h) => { g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(0, y + h, W, 5); g.fillStyle = trim; g.fillRect(0, y, W, h); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(0, y, W, 3); };
    for (let f = 0; f < floors; f++) for (let b = 0; b < bays; b++) {
      const x = b * bw + bw / 2, y = 26 + f * fh, w = bw * 0.4, h = fh * 0.62, on = rnd(f * 11 + b) > 0.38, c = on ? ["#ffd98a", "#ffc766", "#ffe9b8", "#ffb95c"][Math.floor(rnd(f + b * 7) * 4)] : "#27305c";
      g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(x - w / 2 - 7, y + 13, w + 20, h + 14); g.fillStyle = trim; g.fillRect(x - w / 2 - 8, y + 10, w + 16, h + 12);
      g.beginPath(); if (f % 2) { g.moveTo(x - w / 2 - 13, y + 11); g.lineTo(x, y - 5); g.lineTo(x + w / 2 + 13, y + 11); } else g.rect(x - w / 2 - 12, y + 3, w + 24, 8); g.fill();
      g.fillStyle = c; g.fillRect(x - w / 2, y + 16, w, h); if (on) lights.push([x - w / 2, y + 16, w, h, c]);
      g.fillStyle = "#3a2c30"; g.fillRect(x - 1.5, y + 16, 3, h); g.fillRect(x - w / 2, y + 16 + h * 0.32, w, 3);
      if (f === floors - 2 && b % 2 === seed % 2) { g.fillStyle = trim; g.fillRect(x - w / 2 - 16, y + h + 12, w + 32, 7); g.fillStyle = "#1d1a2c"; for (let k = 0; k <= 8; k++) g.fillRect(x - w / 2 - 14 + k * (w + 26) / 8, y + h - 14, 2.5, 26); g.fillRect(x - w / 2 - 15, y + h - 15, w + 30, 3); }
    }
    band(0, 20); band(H - base - 12, 12);
    for (let b = 0; b < bays; b++) { const x = b * bw + bw / 2, w = bw * 0.68, y = H - base + 58, c = b % 3 === seed % 3 ? "#ff9f5a" : "#ffd98a"; const arch = (q, o) => { q.beginPath(); q.arc(x, y, w / 2 - o, Math.PI, 0); q.rect(x - w / 2 + o, y, w - o * 2, H - y); q.fill(); }; g.fillStyle = trim; arch(g, -6); g.fillStyle = c; arch(g, 0); lights.push([x, y, w, 0, c, arch]); g.fillStyle = "#3a2c30"; g.fillRect(x - 2, y - w / 2, 4, H); g.fillRect(x - w / 2, y, w, 4); }
  });
  const emi = canvasTex(W, H, (g) => { g.fillStyle = "#000"; g.fillRect(0, 0, W, H); for (const [x, y, w, h, c, arch] of lights) { g.fillStyle = c; if (arch) arch(g, 0); else { g.fillRect(x, y, w, h); g.fillStyle = "#000"; g.fillRect(x + w / 2 - 1.5, y, 3, h); g.fillRect(x, y + h * 0.32, w, 3); } } });
  return new THREE.MeshStandardMaterial({ map, emissiveMap: emi, emissive: 0xffffff, emissiveIntensity: 1.15, roughness: 0.9 });
}
