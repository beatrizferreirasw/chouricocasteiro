/* ==========================================================================
   gfx.js — shared look of the 3D games (ES module, needs the import map that
   maps "three" and "three/addons/").

     stage(canvas, scene, cam, opts) -> { renderer, resize(w, h), render(dt) }
         reflections, soft shadows, glow (bloom) and an automatic quality drop
         when the phone cannot keep up
     canvasTex, normalTex, snowNormal, waterNormal, rounded, bake, props, facade, backdrop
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
  let tier = 0, odd = false, W = 4, H = 4, sum = 0, n = 0; const ratio = () => Math.min([2, 1.5, 1.1][tier], devicePixelRatio || 1);
  function resize(w, h) { W = w; H = h; renderer.setPixelRatio(ratio()); renderer.setSize(w, h, false); composer.setPixelRatio(ratio()); composer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  function render(dt) {
    if (tier) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = (odd = !odd); }      // slow device: shadows every other frame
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
    for (const [name, size] of [["position", 3], ["normal", 3], ["uv", 2], ["color", 3]].filter(([n]) => n in geos[0].attributes)) {
      const arr = new Float32Array(geos.reduce((n, g) => n + g.attributes[name].count * size, 0)); let at = 0;
      for (const g of geos) { const a = g.attributes[name]; if (a.normalized) for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) arr[at + i * size + k] = a.getComponent(i, k); else arr.set(a.array, at); at += a.count * size; }
      out.setAttribute(name, new THREE.BufferAttribute(arr, size));
    }
    const m = new THREE.Mesh(out, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = true; root.add(m);
  }
  used.forEach((o) => o.parent.remove(o));
}

// Things sculpted in Blender (tools/props.py): const prop = await props(); prop("fir") -> a new Group sharing geometry and materials.
export async function props() {
  const { prims } = await window.Hedgehog3D.read(THREE, new URL("../models/props.bin" + new URL(import.meta.url).search, import.meta.url)), S = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  const mats = { soft: S({ roughness: 0.85 }), cloth: S({ roughness: 0.55, side: THREE.DoubleSide }), gloss: S({ roughness: 0.25 }), gold: S({ roughness: 0.25, metalness: 0.8 }), light: new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.6, 2.6, 2.6) }) };
  return (name) => { const g = new THREE.Group(); for (const p of prims) if (p.part === name) { const m = new THREE.Mesh(p.geo, mats[p.mat]); m.castShadow = p.mat !== "light"; m.receiveShadow = true; g.add(m); } return g; };
}

// Pictures rendered in Blender (tools/art.py), in assets/img/city/.
const loader = new THREE.TextureLoader();
function city(name) { const t = loader.load(new URL("../img/city/" + name + ".webp" + new URL(import.meta.url).search, import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
// A Budapest house front, "facade-0" to "facade-4" or "palace": the walls, plus the lit windows that glow at night.
export function facade(name) { return new THREE.MeshStandardMaterial({ map: city(name), emissiveMap: city(name + "-lit"), emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.9 }); }
// A cut-out picture for the far distance, already lit.
export function backdrop(name, w, h) { return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: city(name), transparent: true, alphaTest: 0.02, fog: false })); }
