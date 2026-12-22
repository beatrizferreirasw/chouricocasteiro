/* ==========================================================================
   Corrida para o Barco — side-scrolling platformer drawn in 3D (three.js).
   Airport → Heroes' Square → Christmas market → Chain Bridge → Danube bank →
   boat, countdown and fireworks.

   The hedgehogs run from left to right. World units: a hedgehog is about 1 unit
   tall. d = distance from the start, z = -d; the camera looks from +x, so the
   screen's right is -z. Everything playable is at x = 0 and every solid thing is
   a box in `solids`; scenery stands behind, at x < 0.
   ========================================================================== */
import { THREE, stage, canvasTex, snowNormal, waterNormal, rounded, bake, facade } from "../assets/js/gfx.js?v=20261222";

const { sfx, store } = window.Jam;
const I18n = window.I18n, H3 = window.Hedgehog3D, Hedgehog = window.Hedgehog;
const { t } = I18n;
const $ = (id) => document.getElementById(id);

I18n.add({
  "r.title": { pt: "Corrida para o Barco", en: "Race to the Boat" },
  "r.story": { pt: "{a} e {b} aterraram em Budapeste e são 23:50 de 31 de dezembro! O barco no Danúbio sai à meia-noite para o fogo de artifício. Atravessem a cidade a correr!", en: "{a} and {b} just landed in Budapest and it's 23:50 on New Year's Eve! The boat on the Danube leaves at midnight for the fireworks. Run across the city!" },
  "r.hMove": { pt: "andar", en: "walk" }, "r.space": { pt: "Espaço", en: "Space" },
  "r.hJump": { pt: "saltar (carregar mais = mais alto)", en: "jump (hold longer = higher)" },
  "r.hStomp": { pt: "saltem em cima dos pombos e das bolas de neve", en: "stomp on pigeons and snowballs" },
  "r.hBox": { pt: "batam com a cabeça nos presentes", en: "head-bump the gift boxes" },
  "r.hLangos": { pt: "um lángos dá mais um coração", en: "a lángos gives an extra heart" },
  "r.touch": { pt: "No telemóvel: setas à esquerda, saltar à direita. Deitem o telemóvel para ver mais longe!", en: "On a phone: arrows on the left, jump on the right. Turn it sideways to see further!" },
  "r.left": { pt: "Andar para a esquerda", en: "Walk left" }, "r.right": { pt: "Andar para a direita", en: "Walk right" }, "r.flag": { pt: "🚩 Bandeira! +{n} 🥐", en: "🚩 Flag! +{n} 🥐" },
  "r.start": { pt: "▶ Correr!", en: "▶ Run!" }, "r.go": { pt: "Já!", en: "Go!" },
  "r.pause": { pt: "Pausa", en: "Pause" }, "r.paused": { pt: "Pausa", en: "Paused" },
  "r.pausedP": { pt: "O relógio também parou.", en: "The clock stopped too." },
  "r.resume": { pt: "▶ Continuar", en: "▶ Continue" },
  "r.jump": { pt: "Saltar", en: "Jump" }, "r.jumpS": { pt: "Saltar", en: "Jump" },
  "r.best": { pt: "Recorde: {n} kürtőskalács 🥐", en: "Record: {n} chimney cakes 🥐" },
  "r.left2": { pt: "faltam {n} min", en: "{n} min to go" },
  "r.aboard": { pt: "🛥️ A bordo!", en: "🛥️ All aboard!" }, "r.justInTime": { pt: "Mesmo a tempo", en: "Just in time" },
  "r.winH": { pt: "Boldog új évet! 🎆", en: "Boldog új évet! 🎆" },
  "r.winT": { pt: "{a} e {b} apanharam o barco com {m} min {s} s de folga e {c} kürtőskalács na mão.", en: "{a} and {b} caught the boat with {m} min {s} s to spare and {c} chimney cakes in hand." },
  "r.lateH": { pt: "O barco partiu… 🥲", en: "The boat has left… 🥲" },
  "r.lateT": { pt: "Deu a meia-noite antes de chegarem ao cais. Ao menos o fogo de artifício vê-se bem daqui!", en: "Midnight struck before you reached the pier. At least the fireworks look great from here!" },
  "r.overH": { pt: "Sem energia! 😵", en: "Out of hearts! 😵" },
  "r.overT": { pt: "Os pombos de Budapeste são duros. Tentem outra vez — dica: os presentes às vezes têm lángos.", en: "Budapest pigeons are tough. Try again — tip: gift boxes sometimes hide a lángos." },
  "r.sec0": { pt: "Aeroporto Liszt Ferenc", en: "Liszt Ferenc Airport" }, "r.sec1": { pt: "Praça dos Heróis", en: "Heroes' Square" },
  "r.sec2": { pt: "Mercado de Natal", en: "Christmas Market" }, "r.sec3": { pt: "Ponte das Correntes", en: "Chain Bridge" },
  "r.sec4": { pt: "Margem do Danúbio", en: "Danube Bank" },
});

/* -------------------------------------------------------------- tuning */
const GRAV = 30, JUMP_V = 11.8, JUMP_CUT = 0.45, MAX_FALL = 18, SPEED = 6.8, ACC_G = 44, ACC_A = 30;
const COYOTE = 0.12, BUFFER = 0.14, STOMP_V = 8, SPRING_V = 17.5, HW = 0.34, PH = 0.95, WATER = -1.7;
const CLOCK_START = 23 * 3600 + 50 * 60, MIDNIGHT = 24 * 3600, CLOCK_RATE = 6, MAX_HEARTS = 5;
const now0 = new Date(), NEXT_YEAR = now0.getMonth() === 0 && now0.getDate() < 8 ? now0.getFullYear() : now0.getFullYear() + 1;
const ICONS = ["✈️", "🏛️", "🎄", "🌉", "🏰"], BEST = "race-best4";

/* ------------------------------------------------------------- scene */
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x3a3a80, 38, 175);
const cam = new THREE.PerspectiveCamera(40, 1, 0.5, 320);
const view = stage($("scene"), scene, cam, { exposure: 0.92, env: 0.3, bloom: 0.34, threshold: 1.7 });
let portrait = false, DIST = 20;
function resize() { const w = innerWidth, h = innerHeight; portrait = h > w * 1.1; cam.fov = portrait ? 46 : 34; DIST = portrait ? 23 : 18.5; view.resize(w, h); }
addEventListener("resize", resize); resize();
scene.background = canvasTex(4, 512, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); [[0, "#060b2b"], [0.35, "#1a2468"], [0.58, "#51449a"], [0.7, "#a45f9f"], [1, "#e08a86"]].forEach(([k, c]) => s.addColorStop(k, c)); g.fillStyle = s; g.fillRect(0, 0, w, h); });
scene.add(new THREE.HemisphereLight(0x9fb4ff, 0x4a3b66, 0.8));
const sun = new THREE.DirectionalLight(0xffd6a4, 2.3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 15, bottom: -13, near: 1, far: 60 }); scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight(0x7f9dff, 1.3); scene.add(rim, rim.target);

/* ------------------------------------------------- shared shapes/materials */
const matCache = {};
const M = (color, o = {}) => (matCache[color + JSON.stringify(o)] ||= new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o }));
const glow = (color, k = 1) => M(color, { emissive: color, emissiveIntensity: k });
const mansard = new THREE.CylinderGeometry(0.52, 0.7071, 1, 4).rotateY(Math.PI / 4).toNonIndexed(); mansard.computeVertexNormals();
const G = {
  box: new THREE.BoxGeometry(1, 1, 1), rbox: rounded(1, 1, 1, 0.09), sph: new THREE.SphereGeometry(1, 22, 16), low: new THREE.SphereGeometry(1, 8, 6), dome: new THREE.SphereGeometry(1, 24, 12, 0, 6.2832, 0, 1.5708),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 20), cone: new THREE.ConeGeometry(1, 1, 20), cone4: new THREE.ConeGeometry(1, 1, 4), mansard,
};
function mesh(parent, geo, m, x, y, z, sx = 1, sy = 1, sz = 1, shadow = true) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz);
  o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o;
}
const shade = (hex, k) => "#" + new THREE.Color(hex).multiplyScalar(k).getHexString();
const stoneTex = (base, rows = 4) => canvasTex(256, 256, (g) => {
  g.fillStyle = shade(base, 0.42); g.fillRect(0, 0, 256, 256); const h = 256 / rows;
  for (let r = 0; r < rows; r++) for (let c = -1; c < 3; c++) { const x = c * 128 + (r % 2) * 64 + 4, y = r * h + 4, k = 0.82 + ((r * 7 + ((c + 2) % 2) * 5) % 6) * 0.06; g.fillStyle = shade(base, k); g.beginPath(); g.roundRect(x, y, 120, h - 8, 9); g.fill(); g.fillStyle = "rgba(255,255,255,.22)"; g.fillRect(x + 8, y + 3, 104, 5); g.fillStyle = "rgba(0,0,0,.2)"; g.fillRect(x + 8, y + h - 16, 104, 6); }
  for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? "rgba(255,255,255,.07)" : "rgba(0,0,0,.09)"; g.fillRect((i * 97) % 256, (i * 57) % 256, 5, 4); }
}, true);
const sn = snowNormal(); sn.repeat.set(2, 2);
const white = new THREE.MeshStandardMaterial({ color: 0xc3d0ee, roughness: 0.82, normalMap: sn, normalScale: new THREE.Vector2(0.55, 0.55) });
const softSnow = M(0xc9d5f0, { roughness: 0.7 });
const SIDES = ["#7a86ab", "#c2a47c", "#a9714c", "#9aa3b8", "#c0ad8c"].map((c) => new THREE.MeshStandardMaterial({ map: stoneTex(c), roughness: 0.85 }));
function tiledBox(w, h, d, m) {      // texture repeats every 2.5 units whatever the size
  const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
  [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]].forEach(([a, b], f) => { for (let i = f * 4; i < f * 4 + 4; i++) uv.setXY(i, uv.getX(i) * a / 2.5, 1 - (1 - uv.getY(i)) * b / 2.5); });
  return new THREE.Mesh(geo, m);
}
const brickM = new THREE.MeshStandardMaterial({ map: stoneTex("#d2573c", 3), roughness: 0.7 });
const giftM = new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (g) => {
  const s = g.createLinearGradient(0, 0, 256, 256); s.addColorStop(0, "#ffd45e"); s.addColorStop(1, "#f0a02c"); g.fillStyle = s; g.fillRect(0, 0, 256, 256); g.fillStyle = "#fff0b8"; for (let i = 0; i < 25; i++) { g.beginPath(); g.arc(26 + (i % 5) * 51, 26 + Math.floor(i / 5) * 51, 8, 0, 7); g.fill(); }
  g.fillStyle = "#d7263d"; g.fillRect(100, 0, 56, 256); g.fillRect(0, 100, 256, 56); g.fillStyle = "#ff6b7d"; g.fillRect(106, 0, 7, 256); g.fillRect(0, 106, 256, 7); }), roughness: 0.35, emissive: 0x7a4a00, emissiveIntensity: 0.7 });
const usedM = M(0x8a6a4a), red = M(0xd7263d, { roughness: 0.4 }), wood = new THREE.MeshStandardMaterial({ roughness: 0.75, map: canvasTex(128, 128, (g) => { for (let i = 0; i < 4; i++) { g.fillStyle = shade("#a06a3e", 0.85 + (i % 3) * 0.12); g.fillRect(0, i * 32, 128, 30); g.fillStyle = "rgba(60,30,10,.35)"; for (let k = 0; k < 4; k++) g.fillRect((k * 41 + i * 17) % 110, i * 32 + 6 + k * 6, 40, 2); g.fillStyle = "#4b2c15"; g.fillRect(0, i * 32 + 30, 128, 2); } }) });
const darkM = M(0x1b1826, { roughness: 0.35, metalness: 0.4 }), stone = M(0xe0cfa6), copper = M(0x5fa58a, { roughness: 0.45, metalness: 0.25 }), goldM = M(0xf2c14e, { roughness: 0.25, metalness: 0.75 });
const LIGHTS = [0xff4d6d, 0xffc24e, 0x5cc8ff, 0x4fe08d], FRONTS = [["#d9a354", "#f7e8c4"], ["#c96f5e", "#f3dcc8"], ["#7f93bd", "#e7ecf8"], ["#8aa885", "#eef0dc"], ["#d8b9a0", "#fff4e2"]].map(([a, b], i) => facade(a, b, i + 1, i % 2 ? 4 : 5, i % 2 ? 5 : 6));

/* -------------------------------------------------------------- level */
const world = new THREE.Group(); scene.add(world);
let dyn = new THREE.Group(); scene.add(dyn);
const statics = [], specs = { blocks: [], movers: [], cakes: [], enemies: [] }, sections = [], decor = [];
let solids = [], movers = [], cakesA = [], enemies = [], langosA = [], bits = [];
let flagD = 0, theme = 0, deco, seed = 7;
const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;     // same city every time

const solid = (d0, d1, y0, y1, o = {}) => ({ x0: -2.4, x1: 2, y0, y1, z0: -d1, z1: -d0, ...o });
function snowcap(d0, d1, y, x0, x1, thick = 0.34) {
  const len = d1 - d0, m = new THREE.Mesh(rounded(x1 - x0 + 0.3, thick, len + 0.16, thick * 0.48), white); m.position.set((x0 + x1) / 2, y - thick / 2 + 0.02, -(d0 + d1) / 2); m.castShadow = m.receiveShadow = true; world.add(m);
  for (let d = d0 + 0.25; d < d1 - 0.1; d += 0.42 + R() * 0.5) mesh(world, G.sph, softSnow, x1 + 0.06, y - thick * 0.75, -d, 0.1, thick * (0.4 + R() * 0.8), 0.24 + R() * 0.2, false);   // drips
}
function ground(d0, d1, y = 0, deep = 12) {
  statics.push(solid(d0, d1, y - 4, y)); const m = tiledBox(4.4, deep, d1 - d0, SIDES[theme]); m.position.set(-0.2, y - deep / 2 - 0.06, -(d0 + d1) / 2); m.receiveShadow = m.castShadow = true; world.add(m); snowcap(d0, d1, y, -2.4, 2);
}
function slab(d0, d1, y) {     // floating wooden platform, can be jumped through from below
  statics.push(solid(d0, d1, y - 0.4, y, { x0: -1.2, x1: 1.2, thin: true })); mesh(world, G.rbox, wood, 0, y - 0.3, -(d0 + d1) / 2, 2.2, 0.4, d1 - d0); snowcap(d0, d1, y, -1.1, 1.1, 0.2);
  for (const d of [d0 + 0.25, d1 - 0.25]) mesh(world, G.low, glow(0xffc24e, 2.4), 1.15, y - 0.5, -d, 0.1, 0.1, 0.1, false);
}
const mover = (d0, d1, y, axis, amp, sp) => specs.movers.push({ d0, d1, y, axis, amp, sp });
const row = (d, str, langosAt = -1, y = 2.15) => [...str].forEach((c, i) => { if (c !== " ") specs.blocks.push({ y, d: d + i, kind: c, langos: i === langosAt }); });
const cakes = (d, n, y = 0.7, dd = 1.1, dy = 0) => { for (let i = 0; i < n; i++) specs.cakes.push([0, y + dy * i, d + dd * i]); };
const arc = (d0, d1, y, h, n = 4) => { for (let i = 0; i < n; i++) { const k = i / (n - 1); specs.cakes.push([0, y + Math.sin(k * Math.PI) * h, d0 + (d1 - d0) * k]); } };
const enemy = (type, d, amp = 2, sp = 1, y = 0) => specs.enemies.push({ type, x: 0, d, y, axis: "z", amp, sp });
function crate(d, h, kind) {
  for (let i = 0; i < h; i++) {
    const g = new THREE.Group(), k3 = (Math.round(d) + i) % 3; g.position.set(0, i + 0.5, -d); world.add(g);
    if (kind === "suitcase") {
      mesh(g, G.rbox, M([0x3f8ff0, 0xe8506a, 0x2fb573][k3], { roughness: 0.3 }), 0, -0.02, 0, 0.95, 0.94, 1.02); for (const k of [-0.3, 0, 0.3]) mesh(g, G.rbox, M(0xffffff, { roughness: 0.4 }), 0.02, -0.02, k, 0.97, 0.9, 0.05, false);
      mesh(g, G.rbox, darkM, 0, 0.5, 0, 0.1, 0.12, 0.4, false);
    } else if (kind === "gift") {
      mesh(g, G.rbox, M([0x2fa566, 0xc4334f, 0x3f7ed6][k3], { roughness: 0.35 }), 0, 0, 0, 1.06, 1, 1.04); mesh(g, G.rbox, goldM, 0, 0, 0, 1.1, 1.02, 0.2, false); mesh(g, G.rbox, goldM, 0, 0.02, 0, 1.1, 0.2, 1.08, false);
    } else if (kind === "barrel") { mesh(g, G.cyl, wood, 0, 0, 0, 0.5, 1, 0.5); mesh(g, G.sph, wood, 0, 0, 0, 0.55, 0.62, 0.55); for (const k of [-0.32, 0.32]) mesh(g, G.cyl, darkM, 0, k, 0, 0.54, 0.09, 0.54, false); }
    else mesh(g, G.rbox, SIDES[1], 0, 0, 0, 1.7, 1, 1.02);
    if (i === h - 1) mesh(g, G.rbox, white, 0, 0.47, 0, kind === "stone" ? 1.76 : 1.02, 0.14, 1.04, false);
  }
  statics.push(solid(d - 0.51, d + 0.51, 0, h, { x0: -0.7, x1: 0.7 }));
}
function spring(d) {        // a drum full of lángos dough: bounces them up high
  mesh(world, G.cyl, M(0x8fa0c4, { metalness: 0.7, roughness: 0.25 }), 0, 0.28, -d, 0.72, 0.56, 0.72); mesh(world, G.sph, M(0xffe2a8, { roughness: 0.5 }), 0, 0.56, -d, 0.66, 0.24, 0.66); mesh(world, G.cyl, red, 0, 0.3, -d, 0.74, 0.14, 0.74, false);
  statics.push(solid(d - 0.7, d + 0.7, 0, 0.7, { x0: -0.7, x1: 0.7, thin: true, spring: true }));
}
function section(d) { theme = sections.length; sections.push(d); deco = new THREE.Group(); decor.push(deco); world.add(deco); }

/* scenery (all at x < 0) */
function prom(d0, d1) {       // the snowy street behind, across a canal
  const m = tiledBox(40, 8, d1 - d0, SIDES[theme]); m.position.set(-25.2, -4.5, -(d0 + d1) / 2); m.receiveShadow = true; deco.add(m); const s = new THREE.Mesh(rounded(40.4, 0.4, d1 - d0, 0.18), white); s.position.set(-25.1, -0.6, -(d0 + d1) / 2); s.receiveShadow = true; deco.add(s);
  for (let d = d0 + 0.5; d < d1; d += 1.5) mesh(deco, G.cyl, darkM, -5.3, 0, -d, 0.045, 1, 0.045, false); for (const y of [0.1, 0.5]) mesh(deco, G.box, darkM, -5.3, y, -(d0 + d1) / 2, 0.06, 0.06, d1 - d0, false);
}
function lamp(d, x = -6.1) {
  mesh(deco, G.cyl, darkM, x, 1.4, -d, 0.07, 3.8, 0.07); mesh(deco, G.cyl, darkM, x, -0.2, -d, 0.17, 0.5, 0.17); mesh(deco, G.box, darkM, x, 3.1, -d, 0.06, 0.06, 1.3, false);
  for (const k of [-0.62, 0, 0.62]) { mesh(deco, G.sph, glow(0xffd48a, 3), x, k ? 3.35 : 3.75, -d + k, 0.2, 0.24, 0.2, false); mesh(deco, G.cone, darkM, x, k ? 3.65 : 4.05, -d + k, 0.2, 0.18, 0.2, false); }
}
function tree(d, x, s = 1) { const g = new THREE.Group(); g.position.set(x, -0.5, -d); g.scale.setScalar(s); deco.add(g); mesh(g, G.cyl, wood, 0, 0.4, 0, 0.16, 0.9, 0.16); for (let i = 0; i < 4; i++) { mesh(g, G.cone, M(0x1f7a55), 0, 1.2 + i * 0.72, 0, 1.3 - i * 0.27, 1.3, 1.3 - i * 0.27); mesh(g, G.cone, white, 0, 1.42 + i * 0.72, 0, 1.08 - i * 0.24, 0.98, 1.08 - i * 0.24, false); } }
function house(d, w, h, x, k) {
  const g = new THREE.Group(); g.position.set(x, -0.5, -d); deco.add(g); const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), FRONTS[k % 5]); f.rotation.y = Math.PI / 2; f.position.set(3.02, h / 2, 0); f.receiveShadow = true; g.add(f);
  mesh(g, G.box, M([0xa87a44, 0x99544a, 0x5f6f94, 0x68805f, 0xa58b78][k % 5]), 0, h / 2, 0, 6, h, w - 0.02); mesh(g, G.rbox, stone, 0.2, h, 0, 6.6, 0.4, w + 0.4); mesh(g, G.mansard, M(0x59506e), 0, h + 1.2, 0, 6, 2.2, w); mesh(g, G.rbox, white, 0, h + 2.35, 0, 4.7, 0.3, w * 0.77);
  for (let i = -1; i <= 1; i++) { mesh(g, G.rbox, stone, 2.5, h + 1.05, i * w * 0.27, 0.9, 1.3, 1); mesh(g, G.box, glow(0xffd48a, 1.5), 2.97, h + 1, i * w * 0.27, 0.03, 0.8, 0.55, false); mesh(g, G.rbox, white, 2.55, h + 1.75, i * w * 0.27, 1.05, 0.2, 1.2, false); }
  mesh(g, G.box, M(0x99544a), -1, h + 3, w * 0.25, 0.7, 1.6, 0.9); if (k % 3 === 0) { mesh(g, G.cyl, stone, 2.3, h + 0.8, w / 2 - 1, 1.2, 2.6, 1.2); mesh(g, G.dome, copper, 2.3, h + 2.1, w / 2 - 1, 1.3, 1.9, 1.3); mesh(g, G.cone, goldM, 2.3, h + 4.6, w / 2 - 1, 0.12, 1.5, 0.12); }
}
function street(d0, d1, x = -15) { let d = d0, k = Math.round(d0); while (d < d1 - 4) { const w = 6.5 + R() * 2.5; house(d + w / 2, w, 7.5 + R() * 3.5, x, k++); d += w + 0.25; } }
function garland(d0, d1, x, y, sag = 0.9, n = 16) { for (let i = 0; i <= n; i++) { const k = i / n; mesh(deco, G.low, glow(LIGHTS[i % 4], 2.6), x, y - Math.sin(k * Math.PI) * sag, -(d0 + (d1 - d0) * k), 0.1, 0.12, 0.1, false); } }
function snowman(d, x) { const g = new THREE.Group(); g.position.set(x, -0.4, -d); deco.add(g); [[0.4, 0.6], [1.2, 0.44], [1.8, 0.31]].forEach(([y, r]) => mesh(g, G.sph, white, 0, y, 0, r, r, r)); mesh(g, G.cone, M(0xff8a2b), 0.4, 1.8, 0, 0.07, 0.4, 0.07).rotation.z = -1.57; for (const k of [-0.11, 0.11]) mesh(g, G.low, darkM, 0.28, 1.9, k, 0.04, 0.05, 0.04, false); mesh(g, G.cyl, darkM, 0, 2.08, 0, 0.36, 0.05, 0.36); mesh(g, G.cyl, darkM, 0, 2.28, 0, 0.23, 0.4, 0.23); mesh(g, G.cyl, red, 0, 1.54, 0, 0.34, 0.12, 0.34); }
function sign(parent, text, w, h, x, y, z, bg = "#13204a", fg = "#f2c14e", k = 1.3) {
  const tx = canvasTex(512, Math.round(512 * h / w), (g, W, Hh) => { g.fillStyle = bg; g.fillRect(0, 0, W, Hh); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(7, 7, W - 14, Hh - 14); g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `800 ${Math.round(Math.min(Hh * 0.62, W / text.length * 1.45))}px 'Baloo 2', sans-serif`; g.fillText(text, W / 2, Hh * 0.54); });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: k })); o.position.set(x, y, z); parent.add(o); return o;
}
const facing = (x, y, d) => { const g = new THREE.Group(); g.position.set(x, y, -d); g.rotation.y = Math.PI / 2; deco.add(g); return g; };    // local +z looks at the camera, +x is screen right
function stall(d, k) {
  const g = facing(-7.6, -0.5, d); mesh(g, G.rbox, wood, 0, 0.7, 0.4, 4, 1.4, 1.4); mesh(g, G.box, M(0x6a4528), 0, 1.6, -1, 4, 3.2, 0.2); mesh(g, G.box, glow(0xffb455, 1.1), 0, 2, -0.86, 3.7, 1.5, 0.05, false);
  for (const p of [-1.9, 1.9]) mesh(g, G.rbox, wood, p, 1.6, 1, 0.18, 3.2, 0.18);
  for (let i = 0; i < 8; i++) { mesh(g, G.rbox, i % 2 ? M(0xfff6ea) : [red, M(0x2a8a55)][k % 2], -2.03 + i * 0.58, 3.35, 0.95, 0.58, 0.16, 1.9).rotation.x = 0.42; mesh(g, G.sph, i % 2 ? M(0xfff6ea) : [red, M(0x2a8a55)][k % 2], -2.03 + i * 0.58, 2.93, 1.82, 0.29, 0.2, 0.06, false); }
  mesh(g, G.rbox, white, 0, 3.62, 0.3, 4.8, 0.34, 1.5); for (let i = 0; i < 6; i++) { mesh(g, G.low, glow(LIGHTS[i % 4], 2.8), -1.9 + i * 0.76, 2.72, 1.9, 0.09, 0.11, 0.09, false); mesh(g, G.sph, M([0xd98a2f, 0xf0b45a, 0xd7263d][(i + k) % 3], { roughness: 0.35 }), -1.6 + i * 0.64, 1.52, 0.6, 0.24, 0.18, 0.24); }
  sign(g, ["LÁNGOS", "KÜRTŐS", "FORRALT BOR"][k % 3], 3, 0.72, 0, 4.25, 1.1, "#5a2413", "#ffe3a0"); const c = [0xb98a5e, 0x8f9bb0, 0xe0a24a][k % 3];    // the seller
  mesh(g, G.sph, M(c), 0.2, 2.02, -0.2, 0.4, 0.38, 0.36); for (const s of [-1, 1]) { mesh(g, G.sph, M(c), 0.2 + s * 0.29, 2.32, -0.2, 0.13, 0.13, 0.08); mesh(g, G.low, darkM, 0.2 + s * 0.14, 2.08, 0.13, 0.045, 0.055, 0.03, false); } mesh(g, G.sph, M(0xf6e4c8), 0.2, 1.94, 0.12, 0.17, 0.13, 0.12); mesh(g, G.low, darkM, 0.2, 1.99, 0.24, 0.055, 0.04, 0.04, false); mesh(g, G.cyl, M(0xffffff), 0.2, 2.46, -0.2, 0.26, 0.28, 0.26);
}

function buildLevel() {
  /* 0 · Airport */
  section(0); prom(-30, 57);
  ground(-16, 25.4); cakes(4, 3); row(9, "BGB"); enemy("pigeon", 14.5, 1.8); crate(18.2, 1, "suitcase"); crate(19.24, 2, "suitcase"); cakes(18.2, 2, 1.7, 1.05, 1); arc(24.4, 28.4, 1.6, 1.3);
  ground(27.4, 56); row(31, "GBGB", 2); row(33, "BG", -1, 5.3); enemy("pigeon", 36, 2.6); slab(40, 43.4, 1.7); cakes(40.5, 3, 2.4); enemy("pigeon", 42.5, 2, 1.2); crate(48, 1, "suitcase"); enemy("pigeon", 51.6, 2, 1.3);
  { const g = facing(-17, -0.5, 12), glass = new THREE.MeshStandardMaterial({ color: 0x8fc4ff, emissive: 0x3f7ed6, emissiveIntensity: 0.55, roughness: 0.08, metalness: 0.6 });
    mesh(g, G.box, glass, 0, 3.6, 0, 34, 7, 8); for (let i = -8; i <= 8; i++) mesh(g, G.rbox, M(0xf4f7ff), i * 2.12, 3.6, 4.05, 0.2, 7, 0.3); for (const y of [2.4, 4.8]) mesh(g, G.rbox, M(0xf4f7ff), 0, y, 4.05, 34, 0.16, 0.26); for (let i = 0; i < 16; i++) if (i % 3) mesh(g, G.rbox, glow(0xffdca0, 1.3), -15.9 + i * 2.12, i % 2 ? 1.2 : 3.6, 4.02, 1.4, 1.5, 0.05, false);
    mesh(g, G.rbox, M(0xf4f7ff), 0, 7.4, 0.8, 36, 0.7, 11); mesh(g, G.rbox, white, 0, 7.85, 0.8, 36, 0.4, 11); sign(g, "BUDAPEST AIRPORT ✈", 15, 1.7, 0, 9, 4.6, "#13204a", "#ffd76e", 1.7); for (const k of [-6, 6]) mesh(g, G.cyl, darkM, k, 8, 4.4, 0.1, 1.6, 0.1); }
  { const g = facing(-13, 1.6, 41); mesh(g, G.sph, M(0xffffff, { roughness: 0.25 }), 0, 0.8, 0, 7.4, 1.35, 1.35); mesh(g, G.box, M(0x3f7ed6), 0, 0.75, 1.3, 10.5, 0.12, 0.12, false); for (let i = -5; i <= 5; i++) mesh(g, G.rbox, glow(0xffe2a0, 1.6), i * 0.95 + 0.3, 1.15, 1.26, 0.36, 0.4, 0.1, false);      // parked plane
    mesh(g, G.rbox, M(0xdfe7fa, { roughness: 0.3 }), -0.6, 0.35, 3, 2.3, 0.2, 5.6).rotation.y = 0.3; const tail = mesh(g, G.rbox, red, -6.3, 2.7, 0, 1.8, 3, 0.24); tail.rotation.z = 0.35; mesh(g, G.rbox, M(0xdfe7fa), -6.4, 1.3, 0, 1.1, 0.14, 4); mesh(g, G.cyl, M(0x4d5878, { metalness: 0.6 }), 0.2, -0.3, 3.4, 0.55, 1.8, 0.55).rotation.z = 1.57; for (const x of [-1.5, 4.6]) mesh(g, G.cyl, darkM, x, -1.4, 0, 0.12, 1.6, 0.12); mesh(g, G.rbox, white, 0, 2.05, 0, 7, 0.26, 1.1); }
  { const g = facing(-20, -0.5, 53); mesh(g, G.cyl, M(0xd6def2), 0, 6, 0, 1.2, 12, 1.2); mesh(g, G.cyl, glow(0x5cc8ff, 1.5), 0, 12.8, 0, 2.5, 1.6, 2.5); mesh(g, G.cyl, M(0xf4f7ff), 0, 13.9, 0, 3, 0.5, 3); mesh(g, G.dome, white, 0, 14.1, 0, 2.7, 0.7, 2.7); mesh(g, G.low, glow(0xff3355, 5), 0, 15.6, 0, 0.25, 0.25, 0.25, false); }
  for (let d = -10; d < 56; d += 10) lamp(d); tree(29, -8, 1.2); tree(32, -9.5, 0.9); snowman(25, -7);

  /* 1 · Heroes' Square */
  section(56); prom(57, 112);
  ground(56, 68); enemy("snowball", 62.6, 2.6, 1.2); cakes(58, 3); slab(69.8, 73.6, 1); slab(75, 78.8, 2); cakes(70.8, 2, 1.8); cakes(76, 3, 2.8, 1); arc(79.4, 82.6, 2.6, 0.9, 3);
  ground(82.4, 98); row(85, "GBBG", 0); row(86, "GG", -1, 5.3); enemy("snowball", 90, 2.6, 1.3); enemy("pigeon", 94.6, 2, 1.5); ground(98, 101, 0.9); ground(101, 105.6, 1.8); cakes(99.5, 2, 2, 3, 0.9); arc(105, 108.4, 3, 0.8, 3); ground(107.6, 113); enemy("snowball", 110.8, 1.6, 1.3);
  { const g = facing(-15, -0.5, 84); mesh(g, G.rbox, stone, 0, 0.3, 1.5, 9, 0.6, 7); mesh(g, G.rbox, stone, 0, 1.2, 1, 4.6, 1.6, 4.6); mesh(g, G.cyl, stone, 0, 8, 0, 0.62, 13, 0.62); mesh(g, G.rbox, stone, 0, 14.4, 0, 1.8, 0.5, 1.8); mesh(g, G.sph, copper, 0, 15.3, 0, 0.6, 0.6, 0.6);
    mesh(g, G.cone, copper, 0, 16.6, 0, 0.5, 2, 0.5); mesh(g, G.sph, copper, 0, 17.7, 0, 0.28, 0.3, 0.28); for (const s of [-1, 1]) { const w = mesh(g, G.sph, copper, s * 0.9, 17, -0.1, 1.1, 0.4, 0.12); w.rotation.z = s * 0.75; mesh(g, G.sph, copper, s * 1.6, 2.6, 2.4, 0.9, 0.6, 0.4); mesh(g, G.sph, copper, s * 1.9, 3.5, 2.4, 0.3, 0.5, 0.3); }
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const a = 0.32 + i * 0.13, px = s * (3.4 + i * 2.1), pz = -3 + i * i * 0.09; mesh(g, G.cyl, stone, px, 3.4, pz, 0.34, 5.4, 0.34); mesh(g, G.rbox, stone, px, 0.7, pz, 1, 0.5, 1); if (i < 6) { const qx = px + s * 1.05; mesh(g, G.cyl, copper, qx, 2.3, pz, 0.4, 2, 0.32); mesh(g, G.sph, copper, qx, 3.6, pz, 0.3, 0.34, 0.3); mesh(g, G.rbox, stone, qx, 6.3, pz + 0.05, 2.3, 0.7, 1.1).rotation.y = -s * a * 0.3; mesh(g, G.rbox, white, qx, 6.7, pz + 0.05, 2.35, 0.24, 1.2).rotation.y = -s * a * 0.3; } } }
  street(58, 66, -26); street(103, 113); for (let d = 60; d < 112; d += 10) lamp(d); tree(66, -9, 1.1); tree(101, -8, 1.2); snowman(97, -7.3); snowman(73, -7);

  /* 2 · Christmas market */
  section(112); prom(112, 174);
  ground(113, 130); crate(117, 1, "gift"); crate(120, 1, "gift"); crate(121.03, 2, "gift"); crate(122.06, 3, "gift"); cakes(120, 3, 1.8, 1.03, 1); enemy("pigeon", 125.2, 1.8, 1.4); spring(128.6); slab(131, 137, 4.6); cakes(131.5, 5, 5.3, 1.15); arc(129.6, 133, 1.7, 1, 3);
  ground(132.4, 153.4); enemy("pigeon", 137.5, 2.4, 1.2); row(140.5, "BGBGB", 3); row(142, "GG", -1, 5.3); enemy("snowball", 143, 2.6, 1.4); crate(147, 1, "gift"); slab(155.2, 160.6, 1.2); cakes(156.2, 4, 2, 1.1); arc(161.4, 164.2, 2.6, 0.6, 3); ground(164, 174); enemy("snowball", 169, 2.6, 1.6); cakes(166, 3);
  for (let k = 0; k < 9; k++) if (k !== 4) stall(116.5 + k * 6.2, k); street(113, 137, -17); street(147, 174, -17); for (let k = 0; k < 5; k++) garland(113 + k * 12, 125 + k * 12, -5.4, 6.4); for (let k = 0; k < 6; k++) { mesh(deco, G.cyl, darkM, -5.4, 2.8, -(113 + k * 12), 0.06, 7.2, 0.06); }
  { const g = facing(-12.5, -0.5, 141.5); mesh(g, G.cyl, wood, 0, 0.6, 0, 0.5, 1.4, 0.5); for (let i = 0; i < 5; i++) { const r = 3.7 - i * 0.68; mesh(g, G.cone, M(0x1b7a50), 0, 2.6 + i * 1.9, 0, r, 3.2, r); mesh(g, G.cone, white, 0, 3.1 + i * 1.9, 0, r * 0.76, 2.3, r * 0.76, false); for (let k = 0; k < 11; k++) { const a = k / 11 * 6.283 + i; mesh(g, k % 2 ? G.low : G.sph, k % 2 ? glow(LIGHTS[(k + i) % 4], 3) : goldM, Math.cos(a) * r * 0.9, 1.25 + i * 1.9, Math.sin(a) * r * 0.9, 0.17, 0.17, 0.17, false); } }
    for (let k = 0; k < 5; k++) { const s = mesh(g, G.cone4, glow(0xffd23f, 3.5), Math.sin(k * 1.2566) * 0.5, 12.5 + Math.cos(k * 1.2566) * 0.5, 0, 0.26, 1, 0.12, false); s.rotation.z = -k * 1.2566; } }

  /* 3 · Chain Bridge */
  section(174); const deep = 1.5;
  ground(174, 186, 0, deep); enemy("pigeon", 180, 2.6, 1.2); cakes(176, 3); arc(185.2, 189.2, 1.6, 1.2); ground(188.4, 198, 0, deep); row(191, "BGB", 1); enemy("snowball", 194.6, 2, 1.5);
  mover(199.6, 202.4, 0, "z", 1.2, 1); cakes(200.4, 2, 1.2, 1); mover(204.6, 207.6, 0.7, "y", 0.8, 1.1); cakes(206.4, 1, 3); ground(209.6, 220, 0, deep); crate(213, 1, "stone"); crate(214.03, 2, "stone"); cakes(213, 2, 1.8, 1.03, 1); enemy("pigeon", 217.2, 1.6, 1.5);
  slab(221.6, 225.6, 1.1); cakes(222.6, 3, 1.9, 1); ground(229, 238, 0, deep); row(233, "GBG", 2); enemy("snowball", 235, 1.8, 1.4);
  for (const d of [180, 193, 214, 233]) mesh(deco, G.rbox, SIDES[3], -0.2, -5, -d, 3.2, 8, 1.6);
  for (const d of [190, 224]) {
    const g = facing(-4.4, 0, d); for (const s of [-1, 1]) { mesh(g, G.rbox, stone, s * 2.5, 2.5, 0, 1.9, 15, 2.4); mesh(g, G.rbox, M(0xf3e6c4), s * 2.5, 7.4, 0, 2.2, 0.4, 2.7); } mesh(g, G.rbox, stone, 0, 8.4, 0, 6.9, 3.2, 2.4); mesh(g, G.rbox, M(0xf3e6c4), 0, 10.2, 0, 7.6, 0.6, 2.9); mesh(g, G.rbox, white, 0, 10.6, 0, 7.6, 0.36, 2.9);
    const arch = mesh(g, new THREE.TorusGeometry(1.6, 0.3, 10, 24, Math.PI), M(0xf3e6c4), 0, 5.4, 1.2); arch.castShadow = false; mesh(g, G.sph, goldM, 0, 8.5, 1.25, 0.8, 0.8, 0.1); for (const s of [-1, 1]) mesh(g, G.low, glow(0xffc46a, 4), s * 2.5, 0.6, 1.4, 0.18, 0.18, 0.1, false);
    const L = facing(-3.1, 0, d + 5.4); mesh(L, G.rbox, stone, 0, 0.2, 0, 2.2, 1.8, 1.1); mesh(L, G.sph, M(0xcbb98f), -0.1, 1.5, 0, 0.95, 0.46, 0.42); mesh(L, G.sph, M(0xcbb98f), 0.75, 1.95, 0, 0.5, 0.52, 0.46); mesh(L, G.sph, M(0xe6d6ae), 1.1, 1.9, 0, 0.26, 0.2, 0.22); mesh(L, G.rbox, white, -0.1, 1.95, 0, 1, 0.12, 0.5, false);     // stone lion
  }
  { const x = -3.4, pt = (y, d) => new THREE.Vector3(x, y, -d), curve = new THREE.CatmullRomCurve3([pt(1, 172), pt(4.6, 181), pt(9.8, 190), pt(4.6, 198), pt(2.6, 207), pt(4.6, 216), pt(9.8, 224), pt(4.6, 232), pt(1, 241)]);
    deco.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 0.17, 8), M(0x6f7a94, { metalness: 0.7, roughness: 0.35 }))); for (let i = 1; i < 70; i++) { const p = curve.getPoint(i / 70); mesh(deco, G.box, darkM, x, p.y / 2 - 0.4, p.z, 0.06, p.y + 0.8, 0.06, false); mesh(deco, G.low, glow(0xffd48a, 3.2), x, p.y + 0.22, p.z, 0.12, 0.12, 0.12, false); } mesh(deco, G.box, darkM, x, 0.7, -206, 0.1, 0.1, 64, false); }
  { const g = facing(-95, -2, 206), w = facade("#e6cf9a", "#fff2d2", 9, 3, 9); w.emissiveIntensity = 1.5; mesh(g, G.sph, M(0x2f3f74), 0, -8, -8, 78, 30, 22, false); mesh(g, G.sph, white, -30, -8, -12, 52, 29.4, 20, false);   // Buda castle
    for (const [x, W] of [[-20, 24], [20, 24], [0, 18]]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(W, 10), w); f.position.set(x, 20.5, x ? 6 : 8); g.add(f); mesh(g, G.box, stone, x, 20.5, x ? 2.9 : 4.9, W, 10, 6, false); mesh(g, G.mansard, copper, x, 27, x ? 3 : 5, W, 3, 7, false); } mesh(g, G.cyl, stone, 0, 28.5, 5, 4.4, 5, 4.4, false); mesh(g, G.dome, copper, 0, 31, 5, 4.8, 6, 4.8, false); mesh(g, G.cone, goldM, 0, 38.5, 5, 0.5, 4, 0.5, false); }

  /* 4 · Danube bank */
  section(238); prom(238, 283);
  ground(238, 256); crate(243, 1, "barrel"); crate(247, 2, "barrel"); row(249.4, "BGBGB", 1); enemy("pigeon", 251, 2.4, 1.6); cakes(240, 3); arc(255.4, 259.4, 1.6, 1.2);
  ground(258.6, 264.4); enemy("snowball", 261.6, 2.2, 1.6); ground(266.8, 291); for (let i = 0; i < 4; i++) crate(271 + i * 1.02, i + 1, "stone"); cakes(271, 4, 1.8, 1.02, 1); flagD = 278;
  for (let d = 241; d < 282; d += 10) lamp(d); tree(245, -8.5, 1.1); tree(256, -8, 1.3); tree(263, -9, 1); snowman(259, -7); snowman(276, -7);
  mesh(world, G.cyl, M(0xf4f7ff, { metalness: 0.5, roughness: 0.25 }), 0, 4, -flagD, 0.09, 8, 0.09); mesh(world, G.sph, goldM, 0, 8.1, -flagD, 0.28, 0.28, 0.28); mesh(world, G.rbox, stone, 0, 0.2, -flagD, 0.9, 0.5, 0.9);
  mesh(world, G.box, red, 0.2, 0.04, -284.6, 2, 0.05, 11.6, false);

  // Parliament across the river
  const P = new THREE.Group(); P.position.set(-88, -1.5, -286); P.rotation.y = Math.PI / 2; world.add(P); world.userData.parliament = P; P.visible = false;
  const wall = facade("#f0c878", "#fff3d0", 4, 3, 9); wall.fog = false; wall.emissiveIntensity = 1.5; const pale = M(0xf6dfa8, { emissive: 0xd99a3a, emissiveIntensity: 0.42 }).clone(), roof = M(0xa04a3c, { emissive: 0x7a2a20, emissiveIntensity: 0.5 }).clone(); pale.fog = roof.fog = false;
  for (let i = -3; i <= 3; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(14, i ? 13 : 19), wall); f.position.set(i * 14, i ? 6.5 : 9.5, i ? 5.05 : 6.1); P.add(f); } mesh(P, G.box, pale, 0, 6.5, 0, 98, 13, 10, false); mesh(P, G.box, pale, 0, 9.5, 0, 14, 19, 12, false); mesh(P, G.mansard, roof, 0, 15.2, 0, 98, 4.6, 10, false);
  mesh(P, G.cyl, pale, 0, 21, 0, 7.6, 5, 7.6, false); mesh(P, G.dome, roof, 0, 23.5, 0, 7.8, 11, 7.8, false); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; mesh(P, G.cone4, pale, Math.cos(a) * 7.8, 25.4, Math.sin(a) * 7.8, 0.6, 5, 0.6, false); } mesh(P, G.cyl, pale, 0, 36, 0, 1.1, 5, 1.1, false); mesh(P, G.cone, pale, 0, 41, 0, 1.1, 6.5, 1.1, false);
  for (let i = -7; i <= 7; i++) if (i) { const h = Math.abs(i) === 1 ? 15 : Math.abs(i) === 7 ? 9 : 4; mesh(P, G.box, pale, i * 7, 13 + h / 2, 4, 1.9, h, 1.9, false); mesh(P, G.cone4, pale, i * 7, 13 + h + 2.6, 4, 1.5, 5.6, 1.5, false); }

  // far roofs and hills
  const far = new THREE.Group(); world.add(far); world.userData.far = far; for (let d = -40; d < 172; d += 7.5) { const h = 13 + R() * 9, k = Math.floor(R() * 5), f = new THREE.Mesh(new THREE.PlaneGeometry(7.4, h), FRONTS[k]); f.rotation.y = Math.PI / 2; f.position.set(-44, h / 2 - 1, -d); far.add(f); mesh(far, G.mansard, M(0x4b4670), -46, h + 0.4, -d, 5, 2.6, 7.4, false); mesh(far, G.box, white, -46, h + 1.8, -d, 3.8, 0.3, 5.6, false); if (k === 1) { mesh(far, G.cyl, stone, -46, h + 4, -d, 1.6, 6, 1.6, false); mesh(far, G.cone, copper, -46, h + 9.4, -d, 2, 5, 2, false); } }
  for (let d = -60; d < 180; d += 46) mesh(far, G.sph, M(0x35407c), -120, -8, -d, 30, 34 + R() * 16, 40, false);
}

const wn = waterNormal(); wn.repeat.set(46, 110);
const water = mesh(scene, new THREE.PlaneGeometry(260, 600), new THREE.MeshStandardMaterial({ color: 0x1a4a9c, roughness: 0.22, metalness: 0.35, normalMap: wn, normalScale: new THREE.Vector2(0.16, 0.16), envMapIntensity: 1.3 }), -100, WATER, 0, 1, 1, 1, false); water.rotation.x = -Math.PI / 2;
const glints = new THREE.InstancedMesh(G.box, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.05, 0.55), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }), 150); glints.frustumCulled = false; scene.add(glints);

/* the yellow tram that keeps them company */
const tram = new THREE.Group(); tram.rotation.y = Math.PI / 2; scene.add(tram);
for (const c of [-4.1, 4.1]) { mesh(tram, G.rbox, M(0xffc21f, { roughness: 0.3 }), c, 1, 0, 7.8, 1.5, 2); mesh(tram, G.rbox, M(0xfff6e2), c, 2.3, 0, 7.8, 1.4, 2); mesh(tram, G.rbox, M(0x7a5a1a), c, 3.05, 0, 7.4, 0.3, 1.9); mesh(tram, G.rbox, white, c, 3.24, 0, 7.4, 0.2, 1.9); for (let i = 0; i < 5; i++) mesh(tram, G.rbox, glow(0xffdf9a, 1.7), c - 2.9 + i * 1.45, 2.3, 0.98, 1.15, 0.9, 0.1, false); for (const w of [-2.4, 2.4]) mesh(tram, G.rbox, darkM, c + w, 0.2, 0, 1.8, 0.5, 1.8); }
mesh(tram, G.low, glow(0xfff2c0, 5), 8.05, 0.9, 0.5, 0.14, 0.14, 0.14, false); sign(tram, "2", 0.9, 0.7, 7.2, 2.3, 1.06, "#13204a", "#ffd76e"); bake(tram);

/* boat, moored lengthwise at the end of the pier */
const boat = new THREE.Group(); let boatD = 0;
function buildBoat() {
  boatD = 300.6; boat.rotation.y = Math.PI / 2; boat.position.set(-0.2, WATER + 0.3, -boatD); scene.add(boat);
  const shape = new THREE.Shape(); shape.moveTo(-9, 1.6); shape.lineTo(10, 1.6); shape.lineTo(8.4, -0.4); shape.lineTo(-7.6, -0.4);
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 4.4, bevelEnabled: false }), white); hull.position.z = -2.2; boat.add(hull);
  mesh(boat, G.box, M(0x1f4e79), 0.4, 0.35, 0, 16.4, 0.4, 4.5, false); mesh(boat, G.box, wood, 0.4, 1.62, 0, 18, 0.08, 4.2, false);
  mesh(boat, G.box, M(0xf4f7ff, { roughness: 0.4 }), 4, 2.9, -0.4, 8, 2.4, 3); mesh(boat, G.rbox, red, 4, 4.2, -0.4, 8.6, 0.24, 3.5);
  sign(boat, "DUNA · BÚÉK", 4.8, 0.85, -3.2, 4.3, -0.9, "#13204a", "#f2c14e"); for (const x of [-5.5, -0.9]) mesh(boat, G.cyl, M(0x59627f), x, 3.1, -0.95, 0.06, 3, 0.06);
  for (let i = 0; i < 6; i++) mesh(boat, G.rbox, glow(0xffd48a, 1.7), 0.9 + i * 1.24, 3, 1.1, 0.9, 1.1, 0.08, false); for (let i = 0; i < 9; i++) mesh(boat, G.cyl, goldM, -6.4 + i * 1.9, 0.75, 2.22, 0.2, 0.06, 0.2, false).rotation.x = 1.57; mesh(boat, G.rbox, white, 4, 4.42, -0.4, 8.6, 0.22, 3.5);
  mesh(boat, G.cyl, M(0x59627f), 4, 6.6, -0.4, 0.08, 4.8, 0.08);
  for (let i = 0; i <= 26; i++) { const k = i / 26, x = -8.6 + k * 18, y = 9 - Math.abs(x - 4) * (x < 4 ? 0.56 : 1.1); mesh(boat, G.low, glow(LIGHTS[i % 4], 3), x, y, -0.4, 0.13, 0.13, 0.13, false); }
  [0xce2939, 0xffffff, 0x477050].forEach((c, i) => mesh(boat, G.box, M(c), 9.2, 4 - i * 0.35, 0, 1.4, 0.35, 0.05)); mesh(boat, G.cyl, M(0x59627f), 9.9, 2.9, 0, 0.05, 2.8, 0.05);
}

/* ------------------------------------------------------ dynamic things */
const kurtosGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.66, 20, 1, true);
const kurtosM = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6, emissive: 0x5a2d08, emissiveIntensity: 0.5, map: canvasTex(64, 128, (g) => { g.fillStyle = "#d08433"; g.fillRect(0, 0, 64, 128); g.strokeStyle = "#8a4d16"; g.lineWidth = 7; for (let y = -32; y < 160; y += 26) { g.beginPath(); g.moveTo(0, y + 26); g.lineTo(64, y); g.stroke(); } g.fillStyle = "#fff4d0"; for (let i = 0; i < 50; i++) g.fillRect((i * 23) % 64, (i * 41) % 128, 3, 3); }) });
function newCake(x, y, z) { const m = new THREE.Mesh(kurtosGeo, kurtosM); m.position.set(x, y, z); m.rotation.z = 0.45; m.castShadow = true; dyn.add(m); return m; }
function pigeon() {
  const g = new THREE.Group(), grey = M(0x9aa2b4), neck = M(0x4f9a84, { roughness: 0.35, metalness: 0.3 });
  mesh(g, G.sph, grey, 0, 0.36, -0.04, 0.27, 0.25, 0.36); mesh(g, G.sph, neck, 0, 0.58, 0.2, 0.14, 0.2, 0.14); mesh(g, G.sph, M(0x7c8498), 0, 0.76, 0.24, 0.16, 0.15, 0.17);
  mesh(g, G.cone, M(0xf2a13a), 0, 0.73, 0.44, 0.05, 0.16, 0.05).rotation.x = Math.PI / 2; mesh(g, G.box, M(0x59627f), 0, 0.4, -0.42, 0.22, 0.05, 0.3);
  const wings = []; for (const sx of [-1, 1]) {
    wings.push(mesh(g, G.sph, M(0x7c8498), sx * 0.26, 0.4, -0.06, 0.06, 0.18, 0.28)); mesh(g, G.low, white, sx * 0.1, 0.8, 0.35, 0.055, 0.055, 0.04, false); mesh(g, G.low, darkM, sx * 0.1, 0.79, 0.385, 0.028, 0.03, 0.02, false);
    mesh(g, G.box, darkM, sx * 0.1, 0.88, 0.37, 0.11, 0.025, 0.03, false).rotation.z = sx * 0.45; mesh(g, G.cyl, M(0xe2673a), sx * 0.1, 0.07, 0.02, 0.025, 0.16, 0.025);
  }
  bake(g, wings); g.userData = { wings }; return g;
}
function snowball() {
  const g = new THREE.Group(), ball = new THREE.Group(); ball.position.y = 0.42; g.add(ball); mesh(ball, G.sph, white, 0, 0, 0, 0.42, 0.42, 0.42);
  for (const [a, b] of [[0.5, 1], [2.5, 0.4], [4, 1.7], [5.4, 2.4]]) mesh(ball, G.low, M(0xc3d3ec), Math.cos(a) * Math.sin(b) * 0.37, Math.cos(b) * 0.37, Math.sin(a) * Math.sin(b) * 0.37, 0.1, 0.1, 0.1, false);
  for (const sx of [-1, 1]) { mesh(g, G.low, darkM, sx * 0.14, 0.52, 0.38, 0.05, 0.065, 0.04, false); mesh(g, G.box, darkM, sx * 0.15, 0.64, 0.37, 0.16, 0.035, 0.04, false).rotation.z = sx * 0.45; }
  mesh(g, G.cone, M(0xf28a2b), 0, 0.42, 0.52, 0.06, 0.3, 0.06).rotation.x = Math.PI / 2; bake(ball); bake(g, [ball]); g.userData = { ball }; return g;
}
function newLangos(x, y, z) {
  const g = new THREE.Group(); mesh(g, G.sph, M(0xe3a64a, { emissive: 0x5a3000, emissiveIntensity: 0.6 }), 0, 0, 0, 0.42, 0.12, 0.42); mesh(g, G.sph, white, 0, 0.07, 0, 0.3, 0.09, 0.3);
  for (let i = 0; i < 9; i++) mesh(g, G.box, M(0xffd23f), Math.cos(i * 2.4) * 0.17, 0.16, Math.sin(i * 2.4) * 0.17, 0.14, 0.03, 0.03, false).rotation.y = i;
  g.position.set(x, y, z); g.rotation.x = 0.5; dyn.add(g); return g;
}

/* ---------------------------------------------------------- characters */
const pair = Hedgehog.load();
$("start-duo").innerHTML = Hedgehog.svg(pair[0], { pose: "happy", label: false }) + Hedgehog.svg(pair[1], { flip: true, label: false });
const heroes = pair.map(({ idx: i }) => { const g = H3.build(THREE, i); g.rotation.y = Math.PI; scene.add(g); return g; });
const blobs = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ color: 0x0a0a1e, transparent: true, opacity: 0.42, depthWrite: false })); m.rotation.x = -Math.PI / 2; scene.add(m); return m; });

/* -------------------------------------------------------------- state */
let state = "intro", time = 0, clock = CLOCK_START, cakeN = 0, hearts = 3, section_ = -1, checkpoint = 1, ending = null, trail = [], lastEnd = null, wasRecord = false;
const RIGHT = Math.PI - 0.5, LEFT = 0.5;       // running directions, turned a little so the faces show
const p = { x: 0, y: 0, z: -1, vx: 0, vy: 0, vz: 0, ground: false, on: null, coyote: 0, inv: 0, hurt: 0, face: RIGHT, dir: 1, dist: 0 };
const mate = { x: -0.7, y: 0, z: 0, face: RIGHT, dist: 0, moving: false, off: 1 };
const keys = { l: 0, r: 0, jump: false };
let jumpAt = -9;
const flag = new THREE.Group(); scene.add(flag); [0xce2939, 0xffffff, 0x3f8a55].forEach((c, i) => mesh(flag, G.box, M(c), 0, 0.5 - i * 0.5, 1.15, 0.06, 0.5, 2.2));

function reset() {
  scene.remove(dyn); dyn = new THREE.Group(); scene.add(dyn);
  solids = [...statics]; movers = []; cakesA = []; enemies = []; langosA = []; bits = [];
  for (const b of specs.blocks) {
    const m = mesh(dyn, G.rbox, b.kind === "G" ? giftM : brickM, 0, b.y + 0.5, -b.d);
    if (b.kind === "G") for (const s of [-1, 1]) { const l = mesh(m, G.sph, red, 0, 0.6, s * 0.19, 0.1, 0.13, 0.2); l.rotation.x = -s * 0.45; } else mesh(m, G.rbox, white, 0, 0.5, 0, 1.04, 0.16, 1.02, false);
    solids.push(solid(b.d - 0.5, b.d + 0.5, b.y, b.y + 1, { x0: -0.5, x1: 0.5, block: b.kind, langos: b.langos, mesh: m, bump: 0, y: b.y + 0.5 }));
  }
  for (const mv of specs.movers) {
    const g = new THREE.Group(), len = mv.d1 - mv.d0; dyn.add(g); mesh(g, G.rbox, wood, 0, -0.26, 0, 2.2, 0.44, len); mesh(g, G.rbox, white, 0, -0.04, 0, 2.3, 0.18, len + 0.06); mesh(g, G.rbox, red, 1.12, -0.28, 0, 0.08, 0.2, len * 0.9); for (const k of [-0.4, 0, 0.4]) mesh(g, G.low, glow(0xffc24e, 3), 1.2, -0.28, k * len, 0.1, 0.1, 0.1, false);
    const s = solid(mv.d0, mv.d1, mv.y - 0.4, mv.y, { x0: -1.2, x1: 1.2, thin: true, mover: mv, mesh: g, dz: 0, dy: 0 }); g.position.set(0, mv.y, -(mv.d0 + mv.d1) / 2); solids.push(s); movers.push(s);
  }
  for (const [x, y, d] of specs.cakes) cakesA.push({ x, y, z: -d, m: newCake(x, y, -d), on: true });
  for (const e of specs.enemies) { const m = e.type === "pigeon" ? pigeon() : snowball(); m.scale.setScalar(1.12); dyn.add(m); enemies.push({ ...e, z: -e.d, cx: 0, cz: -e.d, m, alive: true, dead: 0, ph: e.d }); }
  clock = CLOCK_START; cakeN = 0; hearts = 3; section_ = -1; checkpoint = 1; ending = null; lastEnd = null; flag.position.set(0, 7.1, -flagD);
  spawn(1); camera(1, true); updateHud();
}
function spawn(d) { Object.assign(p, { x: 0, y: 0, z: -d, vx: 0, vy: 0, vz: 0, ground: true, on: null, inv: 1.2, hurt: 0, face: RIGHT, dir: 1 }); Object.assign(mate, { y: 0, z: -d + 1, face: RIGHT, off: 1 }); trail = []; }

/* ------------------------------------------------------------ physics */
function each(fn) { for (const s of solids) if (s.z0 < p.z + 1 && s.z1 > p.z - 1) fn(s); }
const hits = (s) => p.z + HW > s.z0 && p.z - HW < s.z1 && p.y < s.y1 - 0.01 && p.y + PH > s.y0 + 0.01;
function physics(dt) {
  if (p.on && p.on.mover) { p.z += p.on.dz; p.y += p.on.dy; }
  const feet = p.y; p.z += p.vz * dt; if (p.z > 11) { p.z = 11; p.vz = 0; }
  each((s) => { if (!s.thin && hits(s) && p.y < s.y1 - 0.12) { p.z = p.z < (s.z0 + s.z1) / 2 ? s.z0 - HW - 0.001 : s.z1 + HW + 0.001; p.vz = 0; } });
  p.vy = Math.max(-MAX_FALL, p.vy - GRAV * dt); p.y += p.vy * dt; p.ground = false; p.on = null;
  let bonk = null;
  each((s) => {
    if (!hits(s)) return;
    if (p.vy <= 0) { if (!s.thin || s.spring || feet > s.y1 - 0.2) { p.y = s.y1; p.ground = true; p.on = s; } }
    else if (!s.thin && p.y < s.y0) { const k = Math.abs((s.z0 + s.z1) / 2 - p.z); if (!bonk || k < bonk.k) bonk = { s, k }; }
  });
  if (p.ground) { p.vy = 0; if (p.on.spring) { p.vy = SPRING_V; p.ground = false; p.on = null; p.coyote = 0; sfx.jump(); sfx.plop(); puff(p.x, p.y, p.z, 8, M(0xffe2a8)); } }
  if (bonk) { p.y = bonk.s.y0 - PH - 0.001; p.vy = -1; if (bonk.s.block) hitBlock(bonk.s); }
}
function floorUnder(y, z) { let top = -99; for (const s of solids) if (z > s.z0 - 0.2 && z < s.z1 + 0.2 && s.y1 <= y + 0.3 && s.y1 > top) top = s.y1; return top; }
function hitBlock(s) {
  s.bump = 0.2; const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2;
  if (s.block === "G") {
    s.block = "U"; s.mesh.material = usedM; [...s.mesh.children].forEach((c) => s.mesh.remove(c));
    if (s.langos) { langosA.push({ m: newLangos(x, s.y1 + 0.3, z), x, y: s.y1 + 0.3, z, t: 0 }); sfx.shimmer(); }
    else { gotCake(); const m = newCake(x, s.y1 + 0.4, z); bits.push({ m, vx: 0, vy: 6, vz: 0, life: 0.6 }); }
  } else sfx.bonk();
}

/* -------------------------------------------------------------- input */
const MAP = { ArrowLeft: "l", KeyA: "l", ArrowRight: "r", KeyD: "r" }, JUMPS = ["Space", "ArrowUp", "KeyW"];
addEventListener("keydown", (e) => {
  if (MAP[e.code]) { keys[MAP[e.code]] = 1; e.preventDefault(); }
  else if (JUMPS.includes(e.code)) {
    if (e.target.closest && e.target.closest("a, button") && state !== "run") return;    // let focused buttons work
    e.preventDefault(); if (e.repeat) return;
    if (e.code === "Space" && (state === "intro" || !$("end").hidden)) startGame(); else pressJump();
  } else if (e.code === "KeyP" || e.code === "Escape") togglePause();
});
addEventListener("keyup", (e) => { if (MAP[e.code]) keys[MAP[e.code]] = 0; else if (JUMPS.includes(e.code)) releaseJump(); });
const clearInput = () => { keys.l = keys.r = 0; keys.jump = false; ["btn-left", "btn-right"].forEach((id) => $(id).classList.remove("on")); };
addEventListener("blur", clearInput);
function pressJump() { keys.jump = true; jumpAt = time; }
function releaseJump() { if (keys.jump && p.vy > 4) p.vy *= JUMP_CUT; keys.jump = false; }
{
  const el = $("dirs"); let id = null;       // one thumb can slide between the two arrows
  const set = (d) => { keys.l = d < 0 ? 1 : 0; keys.r = d > 0 ? 1 : 0; $("btn-left").classList.toggle("on", d < 0); $("btn-right").classList.toggle("on", d > 0); };
  const move = (e) => { const r = el.getBoundingClientRect(); set(e.clientX < r.left + r.width / 2 ? -1 : 1); };
  el.addEventListener("pointerdown", (e) => { e.preventDefault(); id = e.pointerId; try { el.setPointerCapture(id); } catch (err) { /* */ } move(e); });
  el.addEventListener("pointermove", (e) => { if (e.pointerId === id) move(e); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((n) => el.addEventListener(n, (e) => { if (e.pointerId === id) { id = null; set(0); } }));
  const j = $("btn-jump");
  j.addEventListener("pointerdown", (e) => { e.preventDefault(); try { j.setPointerCapture(e.pointerId); } catch (err) { /* */ } j.classList.add("on"); pressJump(); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((n) => j.addEventListener(n, () => { j.classList.remove("on"); releaseJump(); }));
  [el, j].forEach((b) => b.addEventListener("contextmenu", (e) => e.preventDefault()));
}
const touch = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
["gesturestart", "dblclick"].forEach((n) => document.addEventListener(n, (e) => e.preventDefault()));

/* ---------------------------------------------------------- game flow */
function showCount(html, cls) { const c = $("count"); c.classList.remove("go", "small"); void c.offsetWidth; c.innerHTML = html; if (html) c.classList.add("go"); if (cls) c.classList.add(cls); }
function startGame() {
  if (state === "count") return;
  sfx.unlock(); sfx.click(); clearInput(); reset();
  ["start", "end", "paused"].forEach((id) => { $(id).hidden = true; });
  $("hud").hidden = false; $("pause-btn").hidden = false; $("pad").hidden = !touch; state = "count";
  let n = 3;
  (function step() {
    if (n > 0) { showCount(n--); sfx.click(); setTimeout(step, 600); }
    else { showCount(t("r.go")); sfx.good(); state = "run"; setTimeout(() => { if (state === "run") showCount(""); }, 600); }
  })();
}
function togglePause() { if (state === "run") { state = "paused"; $("paused").hidden = false; clearInput(); } else if (state === "paused") { state = "run"; $("paused").hidden = true; } }
$("pause-btn").addEventListener("click", togglePause); $("resume-btn").addEventListener("click", togglePause);
$("start-btn").addEventListener("click", startGame); $("again-btn").addEventListener("click", startGame);
document.addEventListener("visibilitychange", () => { if (document.hidden && state === "run") togglePause(); });
const fmt = (s) => { s = Math.floor(s); return s >= MIDNIGHT ? "00:00" : `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor(s % 3600 / 60)).padStart(2, "0")}`; };
let hudKey = "";
function updateHud() {
  const k = [fmt(clock), hearts, cakeN, state, section_, I18n.lang].join("|"); if (k === hudKey) return; hudKey = k;
  $("clock").textContent = fmt(clock); $("clock").classList.toggle("hurry", state === "run" && MIDNIGHT - clock < 120);
  $("hearts").textContent = "❤️".repeat(Math.max(0, hearts)) + "🤍".repeat(Math.max(0, 3 - hearts)); $("hearts").setAttribute("aria-label", hearts + " ❤️");
  $("cakes").textContent = cakeN; $("where").textContent = section_ >= 0 ? t("r.sec" + section_) : "";
}
let bannerT = 0;
function banner(html) { const b = $("banner"); b.innerHTML = html; b.classList.add("show"); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove("show"), 1900); }
function gotCake() { cakeN++; sfx.coin(); }
function puff(x, y, z, n = 7, m = white) { for (let i = 0; i < n; i++) { const b = mesh(dyn, G.low, m, x, y, z, 0.1, 0.1, 0.1, false); bits.push({ m: b, vx: (Math.random() - 0.5) * 5, vy: Math.random() * 5, vz: (Math.random() - 0.5) * 5, life: 0.5, shrink: true }); } }

function update(dt) {
  time += dt;
  for (const s of movers) { const mv = s.mover, k = Math.sin(time * mv.sp) * mv.amp, z = -(mv.d0 + mv.d1) / 2 + (mv.axis === "z" ? k : 0), y = mv.y + (mv.axis === "y" ? k : 0), h = (mv.d1 - mv.d0) / 2; s.dz = z - s.mesh.position.z; s.dy = y - s.mesh.position.y; s.mesh.position.set(0, y, z); Object.assign(s, { z0: z - h, z1: z + h, y0: y - 0.4, y1: y }); }
  if (state === "run") { clock += dt * CLOCK_RATE; play(dt); if (state === "run" && clock >= MIDNIGHT) late(); }
  else if (state === "dying") { p.vy -= GRAV * dt; p.y += p.vy * dt; ending.t += dt; if (ending.t > 1.3) { state = "over"; showEnd("over"); } }
  else if (state === "arrive" || state === "party" || state === "late") finale(dt);
  for (const e of enemies) {
    if (!e.alive) { if (e.dead > 0) { e.dead -= dt; e.m.scale.y = 0.25; if (e.dead <= 0) dyn.remove(e.m); } continue; }
    const a = time * e.sp + e.ph, off = Math.sin(a) * e.amp, back = Math.cos(a) > 0; e.z = e.cz + off; e.m.rotation.y += ((back ? 0.6 : Math.PI - 0.6) - e.m.rotation.y) * Math.min(1, dt * 9);
    e.m.position.set(0, e.y + (e.type === "pigeon" ? Math.abs(Math.sin(time * 9 + e.ph)) * 0.06 : 0), e.z);
    if (e.m.userData.ball) e.m.userData.ball.rotation.x = off / 0.42 * (back ? 1 : -1); else e.m.userData.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * Math.abs(Math.sin(time * 9 + e.ph)) * 0.35; });
  }
  for (const c of cakesA) if (c.on) { c.m.rotation.y = time * 2.6 + c.z; c.m.position.y = c.y + Math.sin(time * 3 + c.z) * 0.07; }
  for (const l of langosA) { l.t += dt; l.m.rotation.y = time * 2; l.m.position.y = l.y + 0.25 + Math.sin(time * 4) * 0.08; }
  for (const s of solids) if (s.bump > 0) { s.bump = Math.max(0, s.bump - dt); s.mesh.position.y = s.y + Math.sin(s.bump / 0.2 * Math.PI) * 0.28; }
  bits = bits.filter((b) => { b.life -= dt; b.vy -= 14 * dt; b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt; if (b.shrink) b.m.scale.setScalar(Math.max(0.01, b.life * 0.22)); else b.m.rotation.y += dt * 12; if (b.life <= 0) dyn.remove(b.m); return b.life > 0; });
  updateFireworks(dt); updateHud();
}

function play(dt) {
  const ix = keys.r - keys.l;
  if (p.hurt <= 0) { const a = (p.ground ? ACC_G : ACC_A) * dt, dz = -ix * SPEED - p.vz; p.vz += Math.max(-a, Math.min(a, dz)); if (ix) p.dir = ix; }
  p.face += ((p.dir > 0 ? RIGHT : LEFT) - p.face) * Math.min(1, dt * 16);
  p.coyote = p.ground ? COYOTE : p.coyote - dt;
  if (time - jumpAt < BUFFER && p.coyote > 0) { p.vy = JUMP_V * (keys.jump ? 1 : 0.7); p.coyote = 0; p.ground = false; p.on = null; jumpAt = -9; sfx.jump(); puff(p.x, p.y + 0.05, p.z, 4); }
  const was = p.ground; physics(dt); if (!was && p.ground) puff(p.x, p.y + 0.1, p.z, 5);
  p.dist += Math.abs(p.vz) * dt; p.inv -= dt; p.hurt -= dt; if (p.ground && Math.abs(p.vz) > 5 && Math.random() < dt * 9) puff(p.x, p.y + 0.05, p.z, 1);
  if (p.y < WATER - 0.4) { puff(p.x, WATER, p.z, 16, M(0x9fd0ff)); lose(true); return; }
  for (const c of cakesA) if (c.on && Math.abs(c.z - p.z) < 0.75 && Math.abs(c.y - p.y - 0.5) < 0.95) { c.on = false; dyn.remove(c.m); gotCake(); puff(c.x, c.y, c.z, 6, glow(0xffc24e, 2)); }
  langosA = langosA.filter((g) => { if (g.t > 0.35 && Math.abs(g.z - p.z) < 1.1 && Math.abs(g.y - p.y) < 2.4) { hearts = Math.min(MAX_HEARTS, hearts + 1); sfx.fanfare(); puff(g.x, g.y, g.z, 12, red); dyn.remove(g.m); return false; } return true; });
  for (const e of enemies) {
    if (!e.alive || Math.abs(e.z - p.z) > 0.74 || p.y > e.y + 0.9 || p.y + PH < e.y) continue;
    if (p.vy < -0.5 && p.y > e.y + 0.2) { e.alive = false; e.dead = 0.5; p.vy = STOMP_V * (keys.jump ? 1.35 : 1); sfx.bonk(); puff(e.x, e.y + 0.4, e.z, 10, e.type === "pigeon" ? M(0x9aa2b4) : white); }
    else if (p.inv <= 0) { lose(false, e); if (state !== "run") return; }
  }
  const d = -p.z; let sec = 0; sections.forEach((s, i) => { if (d >= s) sec = i; });
  if (sec > section_) { section_ = sec; checkpoint = sections[sec] + 1.2; banner(`${ICONS[sec]} ${t("r.sec" + sec)}<small>${fmt(clock)} · ${t("r.left2", { n: Math.max(1, Math.ceil((MIDNIGHT - clock) / 60)) })}</small>`); }
  if (d >= flagD - 0.4) { arrive(); return; }
  trail.push({ t: time, y: p.y, z: p.z, face: p.face }); while (trail.length && trail[0].t < time - 0.6) trail.shift();
  let g = trail[0]; for (const q of trail) if (q.t <= time - 0.1) g = q;
  // he runs one step behind; where there is no floor there, he stands beside her
  const room = floorUnder(g.y + 0.5, g.z + p.dir) > g.y - 0.7 || !p.ground, want = room ? p.dir : 0; mate.off += (want - mate.off) * Math.min(1, dt * 7);
  const nz = g.z + mate.off; mate.moving = Math.abs(p.vz) > 0.6; mate.dist += Math.abs(nz - mate.z); mate.z = nz; mate.y = g.y; mate.face = g.face;
}
function lose(fell, e) {
  hearts--; sfx.bad();
  if (hearts <= 0) { state = "dying"; ending = { t: 0 }; p.vy = 9; $("pad").hidden = true; $("pause-btn").hidden = true; return; }
  if (fell) { spawn(checkpoint); camera(1, true); } else { p.vz = (p.z > e.z ? 1 : -1) * 5; p.vy = 6; p.inv = 1.6; p.hurt = 0.35; }
}

/* ------------------------------------------------------------- finale */
function arrive() {
  const n = Math.max(1, Math.min(8, Math.round(p.y + 1))); cakeN += n; state = "arrive"; ending = { t: 0, left: MIDNIGHT - clock, y: p.y }; p.z = -flagD + 0.35; p.face = RIGHT; $("pad").hidden = true; $("pause-btn").hidden = true; sfx.win(); puff(0, p.y + 0.5, -flagD, 14, glow(0xffc24e, 2)); banner(`${t("r.flag", { n })}<small>${t("r.aboard")}</small>`);
}
function late() { state = "late"; ending = { t: 0 }; $("pad").hidden = true; $("pause-btn").hidden = true; clock = MIDNIGHT; sfx.bad(); }
function finale(dt) {
  const e = ending; e.t += dt; const c01 = (v) => Math.max(0, Math.min(1, v));
  if (state === "late") { if (!p.ground) physics(dt); if (Math.random() < dt * 2) launch(); if (e.t > 1.4 && !e.shown) { e.shown = true; showEnd("late"); } return; }
  const k0 = c01(e.t / 0.7), k1 = c01((e.t - 0.8) / 1.7), k2 = c01((e.t - 2.5) / 0.7), deck = boat.position.y + 1.66, from = -flagD - 0.5, edge = -290.4, seat = -boatD + 5.6; flag.position.y = 7.1 - k0 * 5.6;
  p.z = k2 > 0 ? edge + (seat - edge) * k2 : k1 > 0 ? from + (edge - from) * k1 : -flagD + 0.35; p.y = k2 > 0 ? deck * k2 + Math.sin(k2 * Math.PI) * 1.8 : e.y * (1 - k0); p.ground = k2 === 0 || k2 === 1; p.moving = k1 > 0 && k2 < 1; if (p.moving) p.dist += 6.5 * dt; p.face = k2 < 1 ? RIGHT : Math.PI / 2 + 0.25;
  const mz = k2 > 0 ? p.z + 1.25 : p.z + 1.05; Object.assign(mate, { y: k2 > 0 || k1 > 0 ? p.y : 0, z: mz, face: k2 < 1 ? RIGHT : Math.PI / 2 - 0.25, dist: p.dist, moving: p.moving });
  if (e.t > 3.7 && !e.counting) { e.counting = true; countdown(10); }
  if (state === "party" && Math.random() < dt * 3.2) launch();
}
function countdown(n) {
  if (n > 0) { showCount(n); clock = MIDNIGHT - n; sfx.click(); if (n <= 3) sfx.good(); setTimeout(() => countdown(n - 1), 600); return; }
  clock = MIDNIGHT; showCount(`BÚÉK<br>${NEXT_YEAR}!`, "small"); state = "party"; sfx.fanfare(); for (let i = 0; i < 5; i++) setTimeout(launch, i * 170);
  setTimeout(() => { showCount(""); showEnd("win"); }, 4200);
}
function showEnd(kind, relabel) {
  lastEnd = kind; const [a, b] = pair, won = kind === "win"; const mood = won ? "happy" : "sad";
  $("end-duo").innerHTML = Hedgehog.svg(a, { pose: mood, label: false }) + Hedgehog.svg(b, { pose: mood, flip: true, label: false });
  if (won) {
    if (!relabel) { const prev = store.get(BEST, null); wasRecord = prev == null || cakeN > prev; if (wasRecord) store.set(BEST, cakeN); }
    const l = Math.max(0, Math.round(ending.left)); $("end-h").textContent = t("r.winH"); $("end-text").textContent = t("r.winT", { a: a.name, b: b.name, m: Math.floor(l / 60), s: l % 60, c: cakeN }) + (wasRecord ? t("common.record") : "");
  } else { $("end-h").textContent = t(`r.${kind}H`); $("end-text").textContent = t(`r.${kind}T`); }
  $("end").hidden = false;
}
function labels() {
  document.title = t("r.title") + " · " + (I18n.lang === "pt" ? "Ouriços em Budapeste" : "Hedgehogs in Budapest");
  $("story").textContent = t("r.story", { a: pair[0].name, b: pair[1].name }); const best = store.get(BEST, null); $("best-line").textContent = best != null ? t("r.best", { n: best }) : "";
  if (lastEnd && !$("end").hidden) showEnd(lastEnd, true);
}
document.addEventListener("langchange", labels);
document.addEventListener("playerchange", () => heroes.reverse());

/* ---------------------------------------------------------- fireworks */
const FW = [0xff4d6d, 0xf2c14e, 0x7ad3ff, 0xffffff, 0x57d68d, 0xff7eb6, 0xc77dff], bursts = [];
const dot = canvasTex(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, "#fff"); r.addColorStop(0.35, "rgba(255,255,255,.8)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
function launch() {
  if (bursts.length > 9) return; const N = 170, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), vel = [];
  const c = new THREE.Vector3(-48 - Math.random() * 12, (portrait ? 13 : 10) + Math.random() * (portrait ? 14 : 9), cam.position.z + (Math.random() - 0.5) * (portrait ? 22 : 56)), pow = 7 + Math.random() * 5, ring = Math.random() < 0.25;
  for (let i = 0; i < N; i++) { const y = ring ? 0 : 1 - 2 * i / (N - 1), r = Math.sqrt(1 - y * y), a = i * 2.39996, k = pow * (ring ? 1 : 0.75 + Math.random() * 0.25); vel.push(new THREE.Vector3((ring ? 0.3 : 1) * Math.cos(a) * r * k, (ring ? Math.cos(a) : y) * k, Math.sin(a) * r * k)); pos.set([c.x, c.y, c.z], i * 3); }
  const col = new THREE.Color(FW[Math.floor(Math.random() * FW.length)]).multiplyScalar(2.4);
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); const m = new THREE.Points(geo, new THREE.PointsMaterial({ color: col, map: dot, size: 1.05, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  m.frustumCulled = false; scene.add(m); bursts.push({ m, vel, life: 2 }); sfx.boom();
}
function updateFireworks(dt) {
  for (let b = bursts.length - 1; b >= 0; b--) {
    const f = bursts[b]; f.life -= dt; const a = f.m.geometry.attributes.position; f.vel.forEach((v, i) => { v.multiplyScalar(1 - dt * 1.1); v.y -= 2.6 * dt; a.setXYZ(i, a.getX(i) + v.x * dt, a.getY(i) + v.y * dt, a.getZ(i) + v.z * dt); });
    a.needsUpdate = true; f.m.material.opacity = Math.min(1, f.life); if (f.life <= 0) { scene.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); bursts.splice(b, 1); }
  }
}

/* --------------------------------------------------------- sky + snow */
const SNOW = 520, snowPos = new Float32Array(SNOW * 3); for (let i = 0; i < SNOW; i++) snowPos.set([-22 + Math.random() * 34, Math.random() * 24 - 4, (Math.random() - 0.5) * 44], i * 3);
const snow = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(snowPos, 3)), new THREE.PointsMaterial({ map: dot, size: 0.19, transparent: true, opacity: 0.9, depthWrite: false })); snow.frustumCulled = false; scene.add(snow);
const sky = new THREE.Group(); scene.add(sky);
{ const n = 320, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([-190, 12 + Math.random() * 120, (Math.random() - 0.5) * 420], i * 3);
  sky.add(new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(a, 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 1.7, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 })));
  const moon = new THREE.Mesh(new THREE.SphereGeometry(8, 28, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.35, 1.05), fog: false })); moon.position.set(-185, 48, -24); sky.add(moon); }

/* ------------------------------------------------------------- camera */
const look = new THREE.Vector3(), want = new THREE.Vector3(); let ahead = 2, baseY = 0;
function camera(dt, snap) {
  const party = state === "party" || (state === "arrive" && ending.t > 2.4), k = (r) => (snap ? 1 : Math.min(1, dt * r));
  ahead += ((party ? 0 : p.dir * (portrait ? 1.7 : 3.4)) - ahead) * k(2.2); baseY += (Math.max(0, p.y) * (state === "dying" ? 0 : 0.62) - baseY) * k(4);
  const z = party ? -(boatD - (portrait ? 5 : 1)) : p.z - ahead; want.set(DIST + (party && !portrait ? 5 : 0), baseY + (portrait ? 4.6 : 4.1), z); cam.position.lerp(want, k(party ? 2 : 9)); want.set(0, baseY + (portrait ? 2.1 : 2.75) + (party ? 1.2 : 0), z); look.lerp(want, k(party ? 2 : 9)); cam.lookAt(look);
}
const m4 = new THREE.Matrix4(); let tramD = -20;
function draw(dt) {
  camera(dt); const d = -p.z, cz = cam.position.z;
  const sad = state === "late" || state === "over" || state === "dying", moving = state === "run" ? Math.abs(p.vz) > 0.6 : !!p.moving && state === "arrive", hello = state === "intro" || state === "count";
  const pose = state === "party" ? "happy" : sad || p.hurt > 0 ? "sad" : !p.ground ? "jump" : moving ? "walk" : "stand";
  heroes[0].position.set(p.x, p.y, p.z); heroes[0].rotation.y = hello ? Math.PI / 2 + 0.35 : p.face; heroes[0].userData.walk = p.dist; H3.pose(heroes[0], pose, time); heroes[0].visible = !(state === "run" && p.inv > 0 && Math.floor(time * 14) % 2);
  const mAir = state === "run" && mate.y > floorUnder(mate.y, mate.z) + 0.15; heroes[1].position.set(mate.x, mate.y, mate.z); heroes[1].rotation.y = hello ? Math.PI / 2 - 0.2 : mate.face; heroes[1].userData.walk = mate.dist; H3.pose(heroes[1], state === "party" ? "happy" : sad ? "sad" : mAir ? "jump" : mate.moving ? "walk" : "stand", time + 0.5);
  [p, mate].forEach((q, i) => { const f = floorUnder(q.y, q.z); blobs[i].visible = f > -50 && state !== "party" && state !== "arrive"; blobs[i].position.set(q.x, f + 0.05, q.z); blobs[i].scale.setScalar(Math.max(0.45, 1 - (q.y - f) * 0.14)); });
  sun.position.set(14, 19, cz + 9); sun.target.position.set(-3, 0, cz); rim.position.set(-14, 9, cz - 12); rim.target.position.set(0, 1, cz);
  sky.position.z = cz; water.position.z = Math.round(cz / 10) * 10; wn.offset.set(time * 0.03, time * 0.05);
  decor.forEach((g, i) => { const end = sections[i + 1] ?? 330; g.visible = -cz > sections[i] - 46 && -cz < end + 46; }); decor[3].visible = -cz > 118 && -cz < 290; world.userData.parliament.visible = d > 205; world.userData.far.visible = d < 215;
  for (const list of [cakesA, enemies]) for (const o of list) o.m.visible = Math.abs(o.z - cz) < 26; for (const s of solids) if (s.mesh) s.mesh.visible = Math.abs(s.z0 - cz) < 28;
  tramD += dt * 5.5; if (tramD > -cz + 46) tramD = -cz - 46; if (tramD < -cz - 60) tramD = -cz - 46; tram.position.set(-10.4, -0.5, -tramD); tram.visible = tramD > 70 && tramD < 108;
  flag.children.forEach((c, i) => { c.rotation.y = Math.sin(time * 4 + i * 0.4) * 0.12; }); boat.visible = d > 235; boat.position.y = WATER + 0.3 + Math.sin(time * 1.3) * 0.05;
  for (let i = 0; i < 150; i++) { const z = cz + 32 - ((i * 37.7 + cz % 64 + 640) % 64); m4.makeScale(0.35 + Math.sin(time * 2 + i) * 0.3, 0.012, 0.035 + (i % 4) * 0.02).setPosition(-2.8 - (i * 3.3) % (d > 160 && d < 250 ? 60 : 2.2), WATER + 0.02, z); glints.setMatrixAt(i, m4); } glints.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < SNOW; i++) { let y = snowPos[i * 3 + 1] - dt * (1 + (i % 5) * 0.3); if (y < -4) y += 24; snowPos[i * 3 + 1] = y; snowPos[i * 3 + 2] += Math.sin(time + i) * dt * 0.3; } snow.geometry.attributes.position.needsUpdate = true; snow.position.set(0, baseY, cz);
  view.render(dt);
}

if (/debug/.test(location.search)) window.__race = { p, keys, solids: () => solids, enemies: () => enemies, jump: pressJump, release: releaseJump, warp: (d) => { spawn(d); p.y = 3; }, step: (dt) => update(dt), show: () => { camera(1, true); draw(0.016); }, calls: () => view.renderer.info.render, info: () => ({ state, d: +(-p.z).toFixed(1), y: +p.y.toFixed(1), clock: fmt(clock), cakes: cakeN, of: specs.cakes.length, hearts, tier: view.tier }) };

/* --------------------------------------------------------------- loop */
if (document.fonts) await Promise.race([document.fonts.load("800 40px 'Baloo 2'"), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});     // signs are painted with it
buildLevel(); buildBoat(); decor.forEach((g) => bake(g)); bake(world.userData.parliament); bake(boat); bake(world.userData.far); bake(world, [...decor, world.userData.parliament, world.userData.far]); reset(); labels();
let last = performance.now();
(function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(1 / 20, Math.max(0, (now - last) / 1000)); last = now;
  if (state === "paused" || window.Jam.paused) return;
  update(dt / 2); update(dt / 2); draw(dt);
})(last);
