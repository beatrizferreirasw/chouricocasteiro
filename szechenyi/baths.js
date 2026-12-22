/* ==========================================================================
   Banhos Széchenyi — float around the steaming outdoor pool for 90 seconds.
   Bubbles keep you warm and score (chain them for a multiplier); ice and
   snowballs cool you down; the chess players must not be disturbed.

   Everything moves on the water plane (x, z), y = 0. The pool is portrait on
   phones and landscape on wide screens (`arena`), and the camera backs away
   until all of it fits.
   ========================================================================== */
import { THREE, stage, canvasTex, snowNormal, waterNormal, rounded, bake, facade } from "../assets/js/gfx.js?v=20261222";

const { sfx, fx, store } = window.Jam;
const I18n = window.I18n, H3 = window.Hedgehog3D, Hedgehog = window.Hedgehog, { t } = I18n;
const $ = (id) => document.getElementById(id);

I18n.add({
  "b.title": { pt: "Banhos Széchenyi", en: "Széchenyi Baths" },
  "b.story": { pt: "Neva lá fora, mas a água das termas está a 38 °C! {a} e {b} têm 90 segundos de boia. Não deixem arrefecer!", en: "It's snowing, but the thermal water is 38 °C! {a} and {b} have 90 seconds on their swim rings. Don't let them get cold!" },
  "b.hBubble": { pt: "apanhem bolhas quentes; seguidas valem mais", en: "catch warm bubbles; chains are worth more" },
  "b.hDuck": { pt: "o patinho de borracha vale 50 pontos", en: "the rubber duck is worth 50 points" },
  "b.hJet": { pt: "o jato quente aquece-vos depressa", en: "the hot jet warms you up fast" },
  "b.hIce": { pt: "fujam do gelo e das bolas de neve que caem", en: "dodge the ice and the falling snowballs" },
  "b.hChess": { pt: "não choquem com os jogadores de xadrez!", en: "don't bump into the chess players!" },
  "b.controls": { pt: "Arrastem o dedo em qualquer sítio. No PC: rato ou setas.", en: "Drag your finger anywhere. On a computer: mouse or arrow keys." },
  "b.start": { pt: "♨️ Entrar na água", en: "♨️ Get in the water" },
  "b.pause": { pt: "Pausa", en: "Paused" }, "b.resume": { pt: "▶ Continuar", en: "▶ Continue" },
  "b.go": { pt: "Que quentinho!", en: "So warm!" }, "b.jet": { pt: "♨️ Jato quente!", en: "♨️ Hot jet!" }, "b.snow": { pt: "❄️ Cuidado com a neve!", en: "❄️ Watch out for snow!" },
  "b.chess": { pt: "Sakk! ♟️ (xeque!)", en: "Sakk! ♟️ (check!)" }, "b.brr": { pt: "Brrr! 🥶", en: "Brrr! 🥶" },
  "b.best": { pt: "Recorde: {n} pontos", en: "Record: {n} points" },
  "b.winH": { pt: "Que relaxante! ♨️", en: "So relaxing! ♨️" },
  "b.winT": { pt: "{a} e {b} saem da água quentinhos, com {n} pontos e {k} bolhas.", en: "{a} and {b} leave the water nice and warm, with {n} points and {k} bubbles." },
  "b.coldH": { pt: "Que gelo! 🥶", en: "Freezing! 🥶" },
  "b.coldT": { pt: "Arrefeceram ao fim de {s} segundos, com {n} pontos. Dica: quando a temperatura baixar, procurem o jato quente.", en: "They got cold after {s} seconds, with {n} points. Tip: when the temperature drops, look for the hot jet." },
});

const ROUND = 90, T_MAX = 40, T_START = 38, T_MIN = 30, BEST = "szechenyi-best";
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ------------------------------------------------------------- scene */
const canvas = $("scene");
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, 0.5, 200);
const view = stage(canvas, scene, cam, { exposure: 0.95, env: 0.35, bloom: 0.36, threshold: 1.6 });
scene.fog = new THREE.Fog(0x2b3270, 40, 110); const tex = canvasTex;
scene.background = tex(4, 256, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, "#0a1038"); s.addColorStop(0.6, "#2b3270"); s.addColorStop(1, "#5c4f98"); g.fillStyle = s; g.fillRect(0, 0, w, h); });
scene.add(new THREE.HemisphereLight(0xb9c8ff, 0x3f8fa0, 0.95));
const sun = new THREE.DirectionalLight(0xffd2a0, 2.5); sun.position.set(9, 13, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 45 }); scene.add(sun);

const cache = {}, M = (color, o = {}) => (cache[color + JSON.stringify(o)] ||= new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o }));
const glow = (c, k = 1.4) => M(c, { emissive: c, emissiveIntensity: k });
const G = { box: new THREE.BoxGeometry(1, 1, 1), rbox: rounded(1, 1, 1, 0.09), sph: new THREE.SphereGeometry(1, 22, 16), low: new THREE.SphereGeometry(1, 8, 6), cyl: new THREE.CylinderGeometry(1, 1, 1, 20), cone: new THREE.ConeGeometry(1, 1, 18), dome: new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), ico: new THREE.IcosahedronGeometry(1, 0), ring: new THREE.TorusGeometry(1, 0.3, 12, 36), disc: new THREE.CircleGeometry(1, 36) };
function add(parent, geo, m, x, y, z, sx = 1, sy = 1, sz = 1, shadow = true) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o; }
const sn = snowNormal(); sn.repeat.set(6, 6);
const white = M(0xf4f8ff, { roughness: 0.6 }), snowM = new THREE.MeshStandardMaterial({ color: 0xbccbed, roughness: 0.85, normalMap: sn, normalScale: new THREE.Vector2(0.5, 0.5) }), wood = M(0x9a6236), cream = M(0xf0dcaa), dark = M(0x17131c, { roughness: 0.35 });
const soft = tex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.5, "rgba(255,255,255,.4)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });

/* pool, terrace and the yellow palace — rebuilt when the screen turns */
const arena = { w: 9, l: 13 };
let place = new THREE.Group(), portrait = null; scene.add(place);
const tiles = tex(128, 128, (g) => { g.fillStyle = "#1fa6bd"; g.fillRect(0, 0, 128, 128); for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { g.fillStyle = ["#2cc0d2", "#27b4c9", "#36cbd9"][(r * 5 + c * 3) % 3]; g.fillRect(c * 16 + 1, r * 16 + 1, 14, 14); } }, true);
const caustic = (() => {
  const n = 256, pts = Array.from({ length: 34 }, () => [Math.random(), Math.random()]), wrap = (d) => { d = Math.abs(d); return d > 0.5 ? 1 - d : d; };
  return tex(n, n, (g) => { const im = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = 9, b = 9; const u = x / n + Math.sin(y / n * 12.566) * 0.02, v = y / n + Math.sin(x / n * 12.566) * 0.02; for (const q of pts) { const dx = wrap((u - q[0]) % 1), dy = wrap((v - q[1]) % 1), d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; } const k = Math.pow(Math.max(0, 1 - (b - a) * 13), 3), i = (y * n + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = k * 255; } g.putImageData(im, 0, 0); }, true);
})();
const caustic2 = caustic.clone(); caustic2.needsUpdate = true;
const palace = facade("#f0b93c", "#fff0c4", 2, 2, 3), wn = waterNormal();
function wall(parent, x, y, z, w, h, d, side) {      // yellow palace wing; `side` also dresses the short ends
  add(parent, G.box, M(0xd9a236), x, y + h / 2, z, w - 0.06, h, d - 0.06); const n = Math.max(1, Math.round(w / 5));
  for (let i = 0; i < n; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(w / n, h), palace); f.position.set(x - w / 2 + (i + 0.5) * w / n, y + h / 2, z + d / 2); f.receiveShadow = true; parent.add(f); }
  if (side) for (let i = 0, k = Math.round(d / 5); i < k; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(d / k, h), palace); f.rotation.y = side * Math.PI / 2; f.position.set(x + side * w / 2, y + h / 2, z - d / 2 + (i + 0.5) * d / k); f.receiveShadow = true; parent.add(f); }
  add(parent, G.rbox, cream, x, y + h, z, w + 0.6, 0.45, d + 0.6); add(parent, G.rbox, snowM, x, y + h + 0.3, z, w + 0.3, 0.34, d + 0.3); for (let i = 0; i <= w / 1.6; i++) add(parent, G.cyl, cream, x - w / 2 + i * 1.6 * (w / (Math.floor(w / 1.6) * 1.6)), y + h + 0.5, z + d / 2 + 0.1, 0.12, 0.7, 0.12);
}
function tree(p, x, z, s) { const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); p.add(g); add(g, G.cyl, wood, 0, 0.4, 0, 0.16, 0.9, 0.16); for (let i = 0; i < 4; i++) { add(g, G.cone, M(0x1f7a55), 0, 1.2 + i * 0.72, 0, 1.3 - i * 0.27, 1.3, 1.3 - i * 0.27); add(g, G.cone, white, 0, 1.42 + i * 0.72, 0, 1.06 - i * 0.24, 0.98, 1.06 - i * 0.24, false); for (let k = 0; k < 5; k++) { const a = k * 1.2566 + i, r = 1.2 - i * 0.26; add(g, G.low, glow([0xff4d6d, 0xffc24e, 0x5cc8ff][(k + i) % 3], 3), Math.cos(a) * r, 0.75 + i * 0.72, Math.sin(a) * r, 0.07, 0.07, 0.07, false); } } }
function lounger(p, x, z, r, c) { const g = new THREE.Group(); g.position.set(x, 0.15, z); g.rotation.y = r; p.add(g); for (const k of [-0.4, 0.4]) add(g, G.rbox, wood, k, 0.25, 0.1, 0.1, 0.12, 1.9); for (let i = 0; i < 6; i++) add(g, G.rbox, wood, 0, 0.33, 0.95 - i * 0.24, 0.92, 0.06, 0.18); const b = add(g, G.rbox, wood, 0, 0.58, -0.75, 0.92, 0.07, 0.95); b.rotation.x = 0.7; add(g, G.rbox, M(c, { roughness: 0.95 }), 0, 0.4, 0.35, 0.8, 0.09, 1.2); const t2 = add(g, G.rbox, M(c, { roughness: 0.95 }), 0, 0.64, -0.7, 0.8, 0.08, 0.9); t2.rotation.x = 0.7; add(g, G.rbox, white, 0, 0.42, 0.7, 0.82, 0.09, 0.14, false); }
const brolly = new THREE.ConeGeometry(1, 1, 8, 1).toNonIndexed(); brolly.computeVertexNormals();
function parasol(p, x, z, c) { add(p, G.cyl, wood, x, 1.3, z, 0.06, 2.6, 0.06); add(p, brolly, M(c, { roughness: 0.8 }), x, 2.55, z, 1.5, 0.7, 1.5); add(p, brolly, snowM, x, 2.74, z, 1.1, 0.52, 1.1, false); }
function dome(parent, x, y, z, r) {
  add(parent, G.cyl, cream, x, y + r * 0.25, z, r, r * 0.6, r); add(parent, G.dome, M(0x5fa08a, { roughness: 0.5 }), x, y + r * 0.5, z, r * 1.02, r * 1.05, r * 1.02);
  add(parent, G.cyl, cream, x, y + r * 1.68, z, r * 0.2, r * 0.4, r * 0.2); add(parent, G.cone, M(0xf2c14e, { metalness: 0.5, roughness: 0.3 }), x, y + r * 2.1, z, r * 0.16, r * 0.6, r * 0.16);
}
function build() {
  scene.remove(place); place = new THREE.Group(); scene.add(place); const { w, l } = arena, W = w / 2, L = l / 2;
  tiles.repeat.set(w / 2, l / 2); add(place, G.box, new THREE.MeshStandardMaterial({ map: tiles, emissive: 0x0d6d80, emissiveIntensity: 0.55 }), 0, -1.35, 0, w + 0.6, 0.5, l + 0.6, false);
  for (const [tx, op] of [[caustic, 0.2], [caustic2, 0.12]]) { tx.repeat.set(w / 5, l / 5); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); m.rotation.x = -Math.PI / 2; m.position.y = op === 0.2 ? -0.03 : -0.05; place.add(m); }
  wn.repeat.set(w / 4.5, l / 4.5); const surf = add(place, G.box, new THREE.MeshStandardMaterial({ color: 0x149fc4, transparent: true, opacity: 0.55, roughness: 0.08, metalness: 0.15, normalMap: wn, normalScale: new THREE.Vector2(0.14, 0.14), envMapIntensity: 2 }), 0, -0.12, 0, w, 0.1, l, false); surf.renderOrder = -1;
  // stone rim, then a snowy terrace
  for (const s of [-1, 1]) { add(place, G.rbox, cream, s * (W + 0.35), -0.2, 0, 0.7, 1.1, l + 1.4); add(place, G.rbox, cream, 0, -0.2, s * (L + 0.35), w + 1.4, 1.1, 0.7); add(place, G.box, snowM, s * (W + 15.7), -0.35, 0, 30, 1, 90, false); add(place, G.box, snowM, 0, -0.35, s * (L + 20.7), w + 1.5, 1, 40, false); }
  for (const s of [-1, 1]) for (const z of [-L * 0.55, L * 0.55]) {      // lamps
    const x = s * (W + 1.5); add(place, G.cyl, dark, x, 1.5, z, 0.07, 3, 0.07); for (const k of [-0.35, 0, 0.35]) add(place, G.sph, glow(0xffd48a, 3), x + k, 3.05 + (k ? 0 : 0.3), z, 0.2, 0.2, 0.2, false);
  }
  for (const s of [-1, 1]) { const x = s * (W - 1.2); for (const k of [-0.28, 0.28]) { const a = add(place, new THREE.TorusGeometry(0.35, 0.05, 8, 16, Math.PI), M(0xdfe6f2, { metalness: 0.8, roughness: 0.25 }), x + k, 0.3, L + 0.1, 1, 1, 1); a.rotation.y = Math.PI / 2; } }   // ladders
  // blue mosaic line, loungers with towels, parasols and fir trees around the pool
  for (const s of [-1, 1]) { add(place, G.box, M(0x1f7fae, { roughness: 0.25 }), s * (W - 0.01), -0.12, 0, 0.06, 0.3, l, false); add(place, G.box, M(0x1f7fae, { roughness: 0.25 }), 0, -0.12, s * (L - 0.01), w, 0.3, 0.06, false);
    for (let k = -1; k <= 1; k++) if (portrait || k) lounger(place, s * (W + 2.3), k * l * 0.26, s * -1.57, [0xe2394f, 0x2f9e5b, 0xf2c14e][k + 1]); for (let k = 0; k < Math.floor(w / 4); k++) if (s > 0) lounger(place, (k - (Math.floor(w / 4) - 1) / 2) * 4, L + 2.5, Math.PI, [0x3f8ff0, 0xe2394f, 0xf2c14e, 0x2f9e5b][k % 4]); parasol(place, s * (W + 2.6), l * 0.13, s > 0 ? 0xf2c14e : 0xe2394f); tree(place, s * (W + 1.9), -L - 1.6, 1); tree(place, s * (W + 3.6), L + 2.4, 1.1); }
  const z = -L - 7.5, B = Math.max(w + 12, 24);
  wall(place, 0, 0, z, B, 5.6, 4); wall(place, 0, 0, z + 0.7, 7.4, 7, 4.8); dome(place, 0, 7.2, z, 2.7); for (const s of [-1, 1]) { wall(place, s * (B / 2 - 1.5), 0, z + 0.6, 5, 6.2, 5.2); dome(place, s * (B / 2 - 1.5), 6.4, z + 0.4, 1.6); wall(place, s * (W + 8), 0, z + 12, 4, 4.6, 18, -s); }
  for (let i = -2; i <= 2; i++) add(place, G.cyl, cream, i * 1.35, 2.2, z + 4, 0.24, 4.4, 0.24); add(place, G.rbox, cream, 0, 4.6, z + 3.8, 6.8, 0.6, 1.6); add(place, G.rbox, snowM, 0, 4.95, z + 3.8, 6.8, 0.26, 1.6);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.9), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.3, 1.3), map: tex(512, 77, (g) => { g.fillStyle = "#7a4a12"; g.fillRect(0, 0, 512, 77); g.fillStyle = "#ffe9ae"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "800 50px 'Baloo 2', sans-serif"; g.fillText("SZÉCHENYI FÜRDŐ", 256, 42); }) })); sg.position.set(0, 5.75, z + 3.2); place.add(sg); bake(place, [surf]);
}
function resize() {
  const w = innerWidth, h = innerHeight, p = h > w * 1.05;
  view.resize(w, h);
  if (p !== portrait) { portrait = p; Object.assign(arena, p ? { w: 9, l: 13.5 } : { w: 17, l: 8.5 }); build(); if (state !== "intro") { layout(); for (const q of [me, mate, aim]) keepIn(q, 0.8); for (const q of [...bubbles, ...ducks, ...jets]) { keepIn(q, 0.8); q.m.position.x = q.x; q.m.position.z = q.z; } } }
  const W = arena.w / 2 + 0.5, L = arena.l / 2 + 0.5, dir = new THREE.Vector3(0, Math.sin(p ? 0.98 : 0.86), Math.cos(p ? 0.98 : 0.86)), v = new THREE.Vector3(), top = p ? 0.5 : 0.4;
  for (let d = 10; d < 60; d += 0.5) { const look = new THREE.Vector3(0, 0, -d * (p ? 0.075 : 0.1)); cam.position.copy(dir).multiplyScalar(d).add(look); cam.lookAt(look); cam.updateMatrixWorld(); if ([[-W, -L], [W, -L], [-W, L], [W, L]].every(([x, z]) => { v.set(x, 0, z).project(cam); return Math.abs(v.x) < 0.99 && v.y > -0.95 && v.y < top; })) break; }
}

/* ------------------------------------------------------------ actors */
const swimmers = Hedgehog.load().map(({ idx: i }) => {
  const g = new THREE.Group(), hog = H3.build(THREE, i); hog.position.y = -0.22; g.add(hog);
  const ring = new THREE.Group(); ring.position.y = 0.1; g.add(ring);
  for (let k = 0; k < 8; k++) { const seg = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.2, 12, 8, Math.PI / 4 + 0.01), k % 2 ? white : M(i ? 0x2f9e5b : 0xe2394f, { roughness: 0.4 })); seg.rotation.set(-Math.PI / 2, 0, k * Math.PI / 4); seg.castShadow = true; ring.add(seg); }
  g.userData = { hog, ring }; scene.add(g); return g;
});
const me = { x: 0, z: 1, vx: 0, vz: 0, face: 0 }, mate = { x: -1.5, z: 2, vx: 0, vz: 0, face: 0 }, aim = { x: 0, z: 1 };
const live = new THREE.Group(); scene.add(live);
let state = "intro";
let bubbles = [], ices = [], snows = [], ducks = [], jets = [], tables = [], rings = [], drops = [];
const bubbleM = new THREE.MeshPhysicalMaterial({ color: 0xffb040, emissive: 0xff8a1a, emissiveIntensity: 0.85, roughness: 0.05, transparent: true, opacity: 0.78, clearcoat: 1 }), iceM = new THREE.MeshPhysicalMaterial({ color: 0xcfeeff, emissive: 0x3f8fd0, emissiveIntensity: 0.35, roughness: 0.12, transparent: true, opacity: 0.88, flatShading: true });
function duck() { const g = new THREE.Group(), y = M(0xffd21f, { roughness: 0.35, emissive: 0x6b4a00, emissiveIntensity: 0.6 }); add(g, G.sph, y, 0, 0.2, 0, 0.36, 0.28, 0.46); add(g, G.sph, y, 0, 0.58, 0.2, 0.25, 0.25, 0.25); add(g, G.cone, y, 0, 0.36, -0.46, 0.14, 0.26, 0.1).rotation.x = -0.8; add(g, G.sph, M(0xff7a1a), 0, 0.54, 0.46, 0.13, 0.05, 0.12); for (const s of [-1, 1]) add(g, G.low, dark, s * 0.11, 0.66, 0.4, 0.04, 0.05, 0.03, false); return g; }
function bather(col, cap) {     // a bear up to the shoulders in the water, thinking
  const g = new THREE.Group(), f = M(col, { roughness: 0.9 }); add(g, G.sph, f, 0, 0.05, 0, 0.5, 0.42, 0.4); add(g, G.sph, f, 0, 0.72, 0.03, 0.4, 0.37, 0.37); add(g, G.sph, M(0xf1ddc0), 0, 0.62, 0.34, 0.19, 0.14, 0.14); add(g, G.sph, dark, 0, 0.68, 0.47, 0.065, 0.05, 0.05, false);
  for (const s of [-1, 1]) { add(g, G.sph, f, s * 0.3, 1.0, 0, 0.12, 0.12, 0.08); add(g, G.low, dark, s * 0.15, 0.78, 0.36, 0.045, 0.055, 0.03, false); add(g, G.sph, f, s * 0.4, 0.12, 0.35, 0.13, 0.12, 0.3); }
  add(g, G.dome, M(cap, { roughness: 0.4 }), 0, 0.84, -0.01, 0.38, 0.28, 0.36); return g;
}
const board = tex(128, 128, (g) => { for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { g.fillStyle = (r + c) % 2 ? "#6b4226" : "#f5e3c0"; g.fillRect(c * 16, r * 16, 16, 16); } });
function chess(i) {
  const g = new THREE.Group(); add(g, G.box, M(0x8a5a35), 0, 0.14, 0, 0.95, 0.12, 0.95); const top = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.84), new THREE.MeshStandardMaterial({ map: board })); top.rotation.x = -Math.PI / 2; top.position.y = 0.205; g.add(top);
  for (let k = 0; k < 10; k++) { const m = k % 2 ? white : dark, x = -0.36 + ((k * 3) % 8) * 0.105, z = -0.36 + ((k * 5 + i) % 8) * 0.105; add(g, G.cyl, m, x, 0.28, z, 0.035, 0.15, 0.035); add(g, G.low, m, x, 0.38, z, 0.045, 0.045, 0.045, false); }
  const a = bather([0x9a6a42, 0x6f7f95][i % 2], 0xf2c14e), b = bather([0xe9e4da, 0x8a5a3a][i % 2], 0xd7263d); a.position.x = -1; a.rotation.y = Math.PI / 2; b.position.x = 1; b.rotation.y = -Math.PI / 2; g.add(a, b); g.rotation.y = i ? 0.5 : -0.35; g.userData = { a, b }; return g;
}
function layout() {
  tables.forEach((q) => live.remove(q.m)); const { w, l } = arena;
  tables = (portrait ? [[-w * 0.22, -l * 0.24], [w * 0.22, l * 0.2]] : [[-w * 0.26, -l * 0.12], [w * 0.26, l * 0.14]]).map(([x, z], i) => { const m = chess(i); m.position.set(x, 0, z); live.add(m); return { x, z, r: 1.15, m, cool: 0 }; });
}
const keepIn = (q, r) => { q.x = clamp(q.x, -arena.w / 2 + r, arena.w / 2 - r); q.z = clamp(q.z, -arena.l / 2 + r, arena.l / 2 - r); };
const near = (a, b, r) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < r * r;
const free = (x, z, r = 1.9) => tables.every((q) => Math.hypot(q.x - x, q.z - z) > r) && Math.abs(x) < arena.w / 2 - 0.7 && Math.abs(z) < arena.l / 2 - 0.7;
function spot(r, away = 0) { for (let i = 0; i < 40; i++) { const x = rnd(-0.5, 0.5) * (arena.w - 1.6), z = rnd(-0.5, 0.5) * (arena.l - 1.6); if (free(x, z, r) && Math.hypot(x - me.x, z - me.z) > away) return { x, z }; } return { x: 0, z: 0 }; }

/* -------------------------------------------------------------- state */
let time = 0, clock = 0, temp = T_START, score = 0, chain = 0, chainT = 0, got = 0, hurt = 0, next = {}, last = null, told = false;
function wipe() { for (const list of [bubbles, ices, snows, ducks, jets, rings, drops]) { list.forEach((q) => { live.remove(q.m); if (q.mark) live.remove(q.mark); }); list.length = 0; } }
function startGame() {
  sfx.unlock(); sfx.click(); wipe(); layout(); Object.assign(me, { x: 0, z: 0, vx: 0, vz: 0, face: 0 }); Object.assign(mate, { x: -0.6, z: 1.4, vx: 0, vz: 0, face: 0 }); Object.assign(aim, { x: 0, z: 0 });
  clock = 0; temp = T_START; score = 0; chain = 0; chainT = 0; got = 0; hurt = 0; last = null; told = false; next = { bubble: 0.2, ice: 9, snow: 22, duck: 10, jet: 14 };
  ["start", "paused", "end"].forEach((id) => { $(id).hidden = true; }); $("hud").hidden = $("pause-btn").hidden = false; state = "play"; sfx.plop(); say(t("b.go"));
}
function pause(on) { if (on && state === "play") { state = "paused"; $("paused").hidden = false; } else if (!on && state === "paused") { state = "play"; $("paused").hidden = true; } }
let sayT = 0; function say(s) { const p = $("pop"); p.textContent = s; p.classList.add("show"); clearTimeout(sayT); sayT = setTimeout(() => p.classList.remove("show"), 1100); }
const mult = () => Math.min(5, 1 + Math.floor(chain / 4));
function ripple(x, z, r = 0.5) { const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); live.add(m); rings.push({ m, r, life: 0.7 }); }
function splash(x, z, n = 8, m = white) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), k = rnd(1, 3.2); drops.push({ m: add(live, G.low, m, x, 0.1, z, 0.09, 0.09, 0.09, false), vx: Math.cos(a) * k, vy: rnd(2, 4.5), vz: Math.sin(a) * k, life: 0.7 }); } }
function chill(d) { temp -= d; chain = 0; hurt = 1.1; sfx.bad(); say(t("b.brr")); }

function play(dt) {
  clock += dt; const hard = clock / ROUND; temp -= (0.3 + hard * 0.26) * dt; hurt -= dt; chainT -= dt; if (chainT <= 0) chain = 0;
  // steering
  const kx = (keys.r || 0) - (keys.l || 0), kz = (keys.d || 0) - (keys.u || 0); if (kx || kz) { const k = Math.hypot(kx, kz); aim.x = me.x + kx / k * 2.2; aim.z = me.z + kz / k * 2.2; keyed = true; } else if (keyed) { aim.x = me.x; aim.z = me.z; keyed = false; }
  keepIn(aim, 0.8); drift(me, aim, 7.5, dt); const back = Math.hypot(mate.x - me.x, mate.z - me.z) || 1; drift(mate, back > 1.55 ? { x: me.x + (mate.x - me.x) / back * 1.5, z: me.z + (mate.z - me.z) / back * 1.5 } : mate, 7.5, dt);
  for (const [q, r] of [[me, 0], [mate, 1]]) { for (const s of tables) { const d = Math.hypot(q.x - s.x, q.z - s.z) || 0.01, R = s.r + 0.75; if (d < R) { const nx = (q.x - s.x) / d, nz = (q.z - s.z) / d, hit = -(q.vx * nx + q.vz * nz); q.x = s.x + nx * R; q.z = s.z + nz * R; if (hit > 0) { q.vx += nx * hit * 1.5; q.vz += nz * hit * 1.5; } if (!r && s.cool <= 0 && hit > 1.5) { s.cool = 1.6; chain = 0; sfx.bonk(); say(t("b.chess")); ripple(s.x, s.z, 1.6); } } } keepIn(q, 0.8); }
  tables.forEach((s) => { s.cool -= dt; });

  if ((next.bubble -= dt) <= 0) {      // little trails that are fun to follow
    next.bubble = rnd(1.5, 2.1); if (bubbles.length < 16) { const c = spot(1.9, 1.5), a = rnd(0, 6.28), bend = rnd(-0.5, 0.5); let x = c.x, z = c.z, d = a; for (let i = 0, n = 3 + Math.floor(Math.random() * 3); i < n; i++) { if (free(x, z, 1.9)) { const m = add(live, G.sph, bubbleM, x, 0.2, z, 0.01, 0.01, 0.01); bubbles.push({ x, z, m, age: -i * 0.13, life: rnd(6, 7.5) }); } d += bend; x += Math.cos(d) * 1.05; z += Math.sin(d) * 1.05; } }
  }
  if ((next.ice -= dt) <= 0) { next.ice = rnd(3.4, 4.6) - hard * 1.8; const side = Math.random() < 0.5 ? -1 : 1, horiz = Math.random() < 0.5, v = rnd(1.5, 2.2) + hard * 1.5, r = rnd(0.42, 0.62), x = horiz ? side * arena.w / 2 : rnd(-0.42, 0.42) * arena.w, z = horiz ? rnd(-0.42, 0.42) * arena.l : side * arena.l / 2; const m = add(live, G.ico, iceM, x, 0.1, z, 0.01, 0.01, 0.01); ices.push({ x, z, vx: horiz ? -side * v : rnd(-0.5, 0.5), vz: horiz ? rnd(-0.5, 0.5) : -side * v, r, m, age: 0 }); }
  if ((next.snow -= dt) <= 0) { next.snow = rnd(2.8, 4) - hard * 1.5; if (!told) { told = true; say(t("b.snow")); } const s = Math.random() < 0.65 ? { x: clamp(me.x + me.vx * 0.5 + rnd(-1, 1), -arena.w / 2 + 0.8, arena.w / 2 - 0.8), z: clamp(me.z + me.vz * 0.5 + rnd(-1, 1), -arena.l / 2 + 0.8, arena.l / 2 - 0.8) } : spot(1.9); const mark = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 32), new THREE.MeshBasicMaterial({ color: 0xff3b57, transparent: true, opacity: 0.9, depthWrite: false })); mark.rotation.x = -Math.PI / 2; mark.position.set(s.x, 0.04, s.z); live.add(mark); snows.push({ ...s, mark, m: add(live, G.sph, white, s.x, 14, s.z, 0.6, 0.6, 0.6), left: 1.5 }); }
  if ((next.duck -= dt) <= 0) { next.duck = rnd(12, 16); const s = spot(1.9, 3), m = duck(); m.position.set(s.x, 0, s.z); live.add(m); ducks.push({ ...s, m, a: rnd(0, 6), life: 10 }); }
  if ((next.jet -= dt) <= 0) { next.jet = rnd(15, 18); const s = spot(2.6, 2), m = new THREE.Group(); m.position.set(s.x, 0.03, s.z); for (const [r, o] of [[1.5, 0.35], [1, 0.4]]) { const c = new THREE.Mesh(G.disc, new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: o, depthWrite: false })); c.rotation.x = -Math.PI / 2; c.position.y = r === 1 ? 0.01 : 0; c.scale.setScalar(r); m.add(c); } live.add(m); jets.push({ ...s, m, life: 7 }); sfx.shimmer(); say(t("b.jet")); }

  bubbles = bubbles.filter((b) => { b.age += dt; const k = clamp(b.age / 0.35, 0, 1) * clamp((b.life - b.age) / 0.5, 0, 1); b.m.scale.setScalar(Math.max(0.001, 0.34 * k)); b.m.position.y = 0.2 + Math.sin(time * 4 + b.x * 3) * 0.06; if (k > 0.3 && (near(b, me, 1.05) || near(b, mate, 0.95))) { got++; chain++; chainT = 2; score += 10 * mult(); temp = Math.min(T_MAX, temp + 0.45); sfx.coin(); splash(b.x, b.z, 4, M(0xffd98a)); live.remove(b.m); return false; } if (b.age > b.life) { live.remove(b.m); return false; } return true; });
  ices = ices.filter((c) => { c.age += dt; c.x += c.vx * dt; c.z += c.vz * dt; for (const s of tables) { const d = Math.hypot(c.x - s.x, c.z - s.z), R = s.r + c.r; if (d < R) { const nx = (c.x - s.x) / d, nz = (c.z - s.z) / d, k = c.vx * nx + c.vz * nz; c.x = s.x + nx * R; c.z = s.z + nz * R; if (k < 0) { c.vx -= 2 * k * nx; c.vz -= 2 * k * nz; } } } c.m.position.set(c.x, 0.1 + Math.sin(time * 2 + c.r * 9) * 0.05, c.z); c.m.rotation.y += dt * 0.7; c.m.scale.setScalar(c.r * Math.min(1, c.age * 2.5)); if (c.age > 0.35 && hurt <= 0 && near(c, me, c.r + 0.68)) { chill(1.7); splash(c.x, c.z, 10, iceM); me.vx += c.vx * 1.5; me.vz += c.vz * 1.5; live.remove(c.m); return false; } if (Math.abs(c.x) > arena.w / 2 + 0.1 || Math.abs(c.z) > arena.l / 2 + 0.1) { live.remove(c.m); return false; } return true; });
  snows = snows.filter((s) => { s.left -= dt; s.m.position.y = 0.3 + Math.max(0, s.left) * 10; s.mark.scale.setScalar(1 + Math.max(0, s.left) * 0.45); if (s.left > 0) return true; splash(s.x, s.z, 14); ripple(s.x, s.z, 1.5); sfx.plop(); if (hurt <= 0 && near(s, me, 1.35)) chill(1.7); live.remove(s.m); live.remove(s.mark); return false; });
  ducks = ducks.filter((d) => { d.life -= dt; d.a += dt * 0.6; const px = d.x, pz = d.z; d.x += Math.cos(d.a) * dt * 1.1; d.z += Math.sin(d.a) * dt * 1.1; if (!free(d.x, d.z, 1.7)) { d.x = px; d.z = pz; d.a += 2; } d.m.position.set(d.x, Math.sin(time * 3) * 0.05, d.z); d.m.rotation.y = Math.PI / 2 - d.a; d.m.scale.setScalar(clamp(d.life * 2, 0.01, 1)); if (near(d, me, 1.15) || near(d, mate, 1)) { score += 50; sfx.good(); say("🦆 +50"); splash(d.x, d.z, 10, M(0xffd21f)); live.remove(d.m); return false; } if (d.life <= 0) { live.remove(d.m); return false; } return true; });
  jets = jets.filter((j) => { j.life -= dt; j.m.scale.setScalar(clamp(j.life, 0.01, 1) * (1 + Math.sin(time * 6) * 0.05)); if (near(j, me, 1.6)) temp = Math.min(T_MAX, temp + 2.4 * dt); if (Math.random() < dt * 14) { const a = rnd(0, 6.28), r = rnd(0, 1.2); drops.push({ m: add(live, G.low, bubbleM, j.x + Math.cos(a) * r, 0, j.z + Math.sin(a) * r, 0.1, 0.1, 0.1, false), vx: 0, vy: rnd(2, 3.5), vz: 0, life: 0.6 }); } if (j.life <= 0) { live.remove(j.m); return false; } return true; });
  if (temp <= T_MIN) finish(false); else if (clock >= ROUND) finish(true);
}
function drift(q, to, max, dt) {
  const dx = to.x - q.x, dz = to.z - q.z, d = Math.hypot(dx, dz), want = Math.min(max, d * 4.5), k = Math.min(1, dt * 7), tx = d > 0.02 ? dx / d * want : 0, tz = d > 0.02 ? dz / d * want : 0;
  q.vx += (tx - q.vx) * k; q.vz += (tz - q.vz) * k; q.x += q.vx * dt; q.z += q.vz * dt; if (Math.hypot(q.vx, q.vz) > 0.7) { const f = Math.atan2(q.vx, q.vz), df = Math.atan2(Math.sin(f - q.face), Math.cos(f - q.face)); q.face += df * Math.min(1, dt * 6); }
}
function finish(won) {
  temp = Math.max(T_MIN, temp); state = "end"; $("pause-btn").hidden = true; if (won) score += 100; const prev = store.get(BEST, null), record = score > 0 && (prev == null || score > prev); if (record) store.set(BEST, score);
  last = { won, record, score, got, s: Math.floor(clock) }; if (won) { sfx.fanfare(); fx.burst({ y: innerHeight * 0.3 }); } else sfx.bad(); endText(); setTimeout(() => { if (state === "end") $("end").hidden = false; }, 700);
}
const pair = Hedgehog.load(), duo = (p) => Hedgehog.svg(pair[0], { pose: p, label: false }) + Hedgehog.svg(pair[1], { pose: p, flip: true, label: false });
function endText() { if (!last) return; const o = { a: pair[0].name, b: pair[1].name, n: last.score, k: last.got, s: last.s }; $("end-duo").innerHTML = duo(last.won ? "happy" : "sad"); $("end-h").textContent = t(last.won ? "b.winH" : "b.coldH"); $("end-text").textContent = t(last.won ? "b.winT" : "b.coldT", o) + (last.record ? t("common.record") : ""); }
function labels() { document.title = `${t("b.title")} · ${I18n.lang === "pt" ? "Ouriços em Budapeste" : "Hedgehogs in Budapest"}`; $("story").textContent = t("b.story", { a: pair[0].name, b: pair[1].name }); const b = store.get(BEST, null); $("best-line").textContent = b != null ? t("b.best", { n: b }) : ""; endText(); }

/* -------------------------------------------------------------- input */
const keys = {}, MAP = { ArrowLeft: "l", KeyA: "l", ArrowRight: "r", KeyD: "r", ArrowUp: "u", KeyW: "u", ArrowDown: "d", KeyS: "d" }; let keyed = false;
addEventListener("keydown", (e) => { if (MAP[e.code]) { keys[MAP[e.code]] = 1; if (state === "play") e.preventDefault(); } else if (e.code === "Escape" || e.code === "KeyP") pause(state === "play"); });
addEventListener("keyup", (e) => { if (MAP[e.code]) keys[MAP[e.code]] = 0; }); addEventListener("blur", () => { for (const k in keys) keys[k] = 0; });
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), nd = new THREE.Vector2();
const toWater = (x, y) => { nd.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(nd, cam); return ray.ray.intersectPlane(plane, hit) ? { x: hit.x, z: hit.z } : null; };
let finger = null;
canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); if (e.pointerType === "mouse") return; const w = toWater(e.clientX, e.clientY); finger = { id: e.pointerId, w, ax: me.x, az: me.z }; aim.x = me.x; aim.z = me.z; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* */ } });
canvas.addEventListener("pointermove", (e) => {
  const w = toWater(e.clientX, e.clientY); if (!w || state !== "play") return;
  if (e.pointerType === "mouse") { aim.x = w.x; aim.z = w.z; return; }
  if (!finger || finger.id !== e.pointerId || !finger.w) return;       // touch: move by how far the finger moved, so it never hides them
  aim.x += (w.x - finger.w.x) * 1.5; aim.z += (w.z - finger.w.z) * 1.5; keepIn(aim, 0.8); finger.w = w;
});
["pointerup", "pointercancel"].forEach((n) => canvas.addEventListener(n, (e) => { if (finger && finger.id === e.pointerId) finger = null; }));
["gesturestart", "dblclick", "contextmenu"].forEach((n) => document.addEventListener(n, (e) => e.preventDefault()));
$("start-btn").addEventListener("click", startGame); $("again-btn").addEventListener("click", startGame); $("pause-btn").addEventListener("click", () => pause(true)); $("resume-btn").addEventListener("click", () => pause(false));
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(true); }); document.addEventListener("langchange", labels); document.addEventListener("playerchange", () => swimmers.reverse());

/* ------------------------------------------------------ steam and snow */
function cloud(n, size, opacity, color = 0xffffff) { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([rnd(-0.5, 0.5), Math.random(), rnd(-0.5, 0.5)], i * 3); const m = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(a, 3)), new THREE.PointsMaterial({ map: soft, size, color, transparent: true, opacity, depthWrite: false })); m.frustumCulled = false; scene.add(m); return m; }
const steam = cloud(46, 3.6, 0.13), snow = cloud(260, 0.18, 0.9); steam.renderOrder = 5;
function weather(dt) {
  steam.scale.set(arena.w, 3, arena.l); snow.scale.set(arena.w + 16, 14, arena.l + 18);
  for (const [m, v] of [[steam, 0.16], [snow, -0.11]]) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + v * dt * (0.7 + (i % 5) * 0.15); y -= Math.floor(y); p.setY(i, y); } p.needsUpdate = true; }
}

/* --------------------------------------------------------------- loop */
let hud = "";
function draw(dt) {
  weather(dt); wn.offset.set(time * 0.02, time * 0.015); caustic.offset.set(time * 0.03, time * 0.02); caustic2.offset.set(-time * 0.025, time * 0.034);
  [me, mate].forEach((q, i) => { const g = swimmers[i], u = g.userData, v = Math.hypot(q.vx, q.vz), pose = state === "end" ? (last.won ? "happy" : "sad") : hurt > 0 || temp < 32.5 ? "sad" : "stand"; g.position.set(q.x, Math.sin(time * 2.2 + i * 2) * 0.05, q.z); g.rotation.set(0, 0, 0); g.rotation.order = "YXZ"; g.rotation.y = state === "play" ? q.face : i ? -0.3 + 0.6 : -0.2; g.rotation.x = Math.min(0.16, v * 0.02); u.ring.rotation.y = time * 0.25; H3.pose(u.hog, pose, time + i); if (hurt > 0 && !i) g.position.x += Math.sin(time * 45) * 0.05; if (v > 2.5 && Math.random() < dt * 5) ripple(q.x, q.z, 0.8); });
  tables.forEach((s, i) => { s.m.position.y = Math.sin(time * 1.4 + i) * 0.03; s.m.userData.a.rotation.z = Math.sin(time * 0.9 + i) * 0.06; s.m.userData.b.rotation.z = Math.sin(time * 0.8 + 2 + i) * 0.06; if (s.cool > 0) s.m.position.y += Math.sin(time * 20) * 0.05; });
  rings = rings.filter((r) => { r.life -= dt; r.m.scale.setScalar(r.r * (1.7 - r.life)); r.m.material.opacity = Math.max(0, r.life * 0.7); if (r.life <= 0) { live.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); return false; } return true; });
  drops = drops.filter((d) => { d.life -= dt; d.vy -= 11 * dt; d.m.position.x += d.vx * dt; d.m.position.y += d.vy * dt; d.m.position.z += d.vz * dt; if (d.life <= 0 || d.m.position.y < -0.2) { live.remove(d.m); return false; } return true; });
  const k = [Math.ceil(ROUND - clock), score, mult(), temp.toFixed(1)].join("|"); if (k !== hud) { hud = k; $("time").textContent = Math.max(0, Math.ceil(ROUND - clock)); $("score").textContent = score; $("mult").textContent = mult() > 1 ? "×" + mult() : ""; $("fill").style.transform = `scaleX(${clamp((temp - T_MIN) / (T_MAX - T_MIN), 0, 1)})`; $("deg").textContent = temp.toFixed(1) + " °C"; $("thermo").classList.toggle("cold", temp < 33 && state === "play"); }
  view.render(dt); 
}
resize(); layout(); addEventListener("resize", resize); labels(); $("start-duo").innerHTML = duo("happy");
if (document.fonts) document.fonts.ready.then(build);     // the palace sign needs the web font
if (/debug/.test(location.search)) window.__bath = { me, aim, tick: (dt) => { time += dt; if (state === "play") play(dt); }, things: () => ({ bubbles, ices, snows, ducks, jets, tables }), info: () => ({ state, clock: +clock.toFixed(1), temp: +temp.toFixed(1), score, got, calls: view.renderer.info.render.calls }) };
let prev = performance.now();
requestAnimationFrame(function frame(now) { requestAnimationFrame(frame); const dt = Math.min(0.05, Math.max(0, (now - prev) / 1000)); prev = now; if (state === "paused" || window.Jam.paused) return; time += dt; if (state === "play") play(dt); draw(dt); });
