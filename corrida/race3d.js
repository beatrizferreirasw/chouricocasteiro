/* ==========================================================================
   Corrida para o Barco — 3D platformer (three.js), camera behind the hedgehogs.
   Airport → Heroes' Square → Christmas market → Chain Bridge → Danube bank →
   boat, countdown and fireworks.

   World units: a hedgehog is about 1 unit tall. x = left/right, y = up, and the
   course runs towards -z. The level is written with d = distance from the
   start (z = -d). Every solid thing is an axis-aligned box in `solids`.
   ========================================================================== */
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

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
  "r.touch": { pt: "No telemóvel: joystick à esquerda, saltar à direita.", en: "On a phone: joystick on the left, jump on the right." },
  "r.stick": { pt: "Joystick para andar", en: "Joystick to walk" },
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
const GRAV = 30, JUMP_V = 11.8, JUMP_CUT = 0.45, MAX_FALL = 18, SPEED = 6.5, ACC_G = 48, ACC_A = 26;
const COYOTE = 0.12, BUFFER = 0.14, STOMP_V = 8, HW = 0.34, PH = 0.95, WATER = -1.7;
const CLOCK_START = 23 * 3600 + 50 * 60, MIDNIGHT = 24 * 3600, CLOCK_RATE = 6, MAX_HEARTS = 5;
const now0 = new Date(), NEXT_YEAR = now0.getMonth() === 0 && now0.getDate() < 8 ? now0.getFullYear() : now0.getFullYear() + 1;
const ICONS = ["✈️", "🏛️", "🎄", "🌉", "🏰"], BEST = "race-best3";

/* ------------------------------------------------------------ renderer */
const canvas = $("scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x343a7c, 34, 120);
const cam = new THREE.PerspectiveCamera(55, 1, 0.1, 260);
let portrait = false;
function resize() {
  const w = innerWidth, h = innerHeight;
  portrait = h > w * 1.1;
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(w, h, false);
  cam.aspect = w / h; cam.fov = portrait ? 64 : 50; cam.updateProjectionMatrix();
}
addEventListener("resize", resize); resize();

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  if (repeat) tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  return tx;
}
scene.background = canvasTex(4, 512, (g, w, h) => {
  const s = g.createLinearGradient(0, 0, 0, h);
  s.addColorStop(0, "#070d30"); s.addColorStop(0.45, "#1f2a70"); s.addColorStop(0.75, "#4b4794"); s.addColorStop(1, "#6a5aa8");
  g.fillStyle = s; g.fillRect(0, 0, w, h);
});
scene.add(new THREE.HemisphereLight(0xa9bcff, 0x54456e, 1.25));
const sun = new THREE.DirectionalLight(0xffe2b8, 2.0);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 18, bottom: -14, near: 1, far: 50 });
scene.add(sun, sun.target);

/* ------------------------------------------------- shared shapes/materials */
const matCache = {};
const M = (color, o = {}) => (matCache[color + JSON.stringify(o)] ||= new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o }));
const glow = (color, k = 1) => M(color, { emissive: color, emissiveIntensity: k });
const G = {
  box: new THREE.BoxGeometry(1, 1, 1), sph: new THREE.SphereGeometry(1, 20, 14), low: new THREE.SphereGeometry(1, 8, 6),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 20), cone: new THREE.ConeGeometry(1, 1, 20), cone4: new THREE.ConeGeometry(1, 1, 4),
};
function mesh(parent, geo, m, x, y, z, sx = 1, sy = 1, sz = 1, shadow = true) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz);
  o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o;
}
const stoneTex = (a, b, line) => canvasTex(128, 128, (g) => {
  g.fillStyle = line; g.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 4; r++) for (let c = -1; c < 3; c++) { g.fillStyle = (r * 3 + c * 5) % 2 ? a : b; g.fillRect(c * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28); }
}, true);
const snowTex = (tint) => canvasTex(128, 128, (g) => {
  g.fillStyle = "#e9effb"; g.fillRect(0, 0, 128, 128); g.fillStyle = tint;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if ((r * 7 + c * 3) % 5 < 3) { g.globalAlpha = 0.28 + ((r + c * 2) % 3) * 0.12; g.fillRect(c * 32 + 3, r * 32 + 3, 26, 26); }
}, true);
const winTex = (wall, lit, cols, rows) => canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = wall; g.fillRect(0, 0, w, h);
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    g.fillStyle = (c * 7 + r * 3) % 6 ? lit : "#2c335e"; const cw = w / cols, rh = h / rows;
    g.fillRect(c * cw + cw * 0.28, r * rh + rh * 0.2, cw * 0.44, rh * 0.6);
  }
});
const lit = (map, k = 0.75) => new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: k, roughness: 0.9 });

const THEMES = [
  { top: snowTex("#7f8bb0"), side: stoneTex("#6f7894", "#7d86a4", "#4a516b") },
  { top: snowTex("#c2a67e"), side: stoneTex("#b39a7a", "#c4ab8a", "#8a7357") },
  { top: snowTex("#a97c55"), side: stoneTex("#9c7a5b", "#ad8a69", "#6e5038") },
  { top: snowTex("#8b93a7"), side: stoneTex("#8b93a7", "#9aa2b6", "#5e667c") },
  { top: snowTex("#b8ab92"), side: stoneTex("#b8ab92", "#c7bba4", "#857a65") },
].map((th) => ({ top: new THREE.MeshStandardMaterial({ map: th.top, roughness: 0.95 }), side: new THREE.MeshStandardMaterial({ map: th.side, roughness: 0.9 }) }));
// box whose textures repeat every 2 units whatever its size
function tiledBox(w, h, d, th) {
  const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
  [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]].forEach(([a, b], f) => { for (let i = f * 4; i < f * 4 + 4; i++) uv.setXY(i, uv.getX(i) * a / 2, uv.getY(i) * b / 2); });
  return new THREE.Mesh(geo, [th.side, th.side, th.top, th.side, th.side, th.side]);
}
const brickM = new THREE.MeshStandardMaterial({ map: stoneTex("#b5523b", "#c45f46", "#6e2c20"), roughness: 0.9 });
const giftM = new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (g) => {
  g.fillStyle = "#f2b63e"; g.fillRect(0, 0, 128, 128); g.fillStyle = "#ffd877"; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(20 + (i % 3) * 44, 20 + Math.floor(i / 3) * 44, 6, 0, 7); g.fill(); }
  g.fillStyle = "#d7263d"; g.fillRect(52, 0, 24, 128); g.fillRect(0, 52, 128, 24); }), roughness: 0.5, emissive: 0x6b4300, emissiveIntensity: 0.6 });
const usedM = M(0x8a6a4a), red = M(0xd7263d, { roughness: 0.55 }), white = M(0xf7f9ff, { roughness: 0.95 }), wood = M(0x8a5a35), darkM = M(0x15121a, { roughness: 0.4 });
const LIGHTS = [0xff4d6d, 0xf2c14e, 0x7ad3ff, 0x57d68d];

/* -------------------------------------------------------------- level */
const world = new THREE.Group(); scene.add(world);
let dyn = new THREE.Group(); scene.add(dyn);
const statics = [], specs = { blocks: [], movers: [], cakes: [], enemies: [] }, sections = [], decor = [];
let solids = [], movers = [], cakesA = [], enemies = [], langosA = [], bits = [];
let flagD = 0, theme = 0, deco;

const solid = (x0, x1, y0, y1, d0, d1, o = {}) => ({ x0, x1, y0, y1, z0: -d1, z1: -d0, ...o });
function ground(d0, d1, y = 0, x0 = -4, x1 = 4) {
  statics.push(solid(x0, x1, y - 4, y, d0, d1));
  const m = tiledBox(x1 - x0, 4, d1 - d0, THEMES[theme]); m.position.set((x0 + x1) / 2, y - 2, -(d0 + d1) / 2); m.receiveShadow = m.castShadow = true; world.add(m);
}
function slab(d0, d1, y, x0, x1) {     // floating wooden platform with snow
  statics.push(solid(x0, x1, y - 0.4, y, d0, d1));
  mesh(world, G.box, wood, (x0 + x1) / 2, y - 0.24, -(d0 + d1) / 2, x1 - x0, 0.32, d1 - d0);
  mesh(world, G.box, white, (x0 + x1) / 2, y - 0.04, -(d0 + d1) / 2, x1 - x0 + 0.06, 0.09, d1 - d0 + 0.06);
}
const mover = (d0, d1, y, w, amp, sp) => specs.movers.push({ d0, d1, y, w, amp, sp });
const row = (d, str, langosAt = -1, x = -(str.length - 1) / 2, y = 2.15) => [...str].forEach((c, i) => { if (c !== " ") specs.blocks.push({ x: x + i, y, d, kind: c, langos: i === langosAt }); });
const cakes = (x, d, n, y = 0.7, dx = 0, dd = 1.3) => { for (let i = 0; i < n; i++) specs.cakes.push([x + dx * i, y, d + dd * i]); };
const enemy = (type, x, d, axis = "x", amp = 2.6, sp = 1, y = 0) => specs.enemies.push({ type, x, d, y, axis, amp, sp });
function crate(x, d, h, kind) {
  for (let i = 0; i < h; i++) {
    const g = new THREE.Group(); g.position.set(x, i + 0.5, -d); world.add(g);
    if (kind === "suitcase") {
      const col = [0x3f7ed6, 0xd1495b, 0x2a9d5c][(Math.round(d) + i) % 3];
      mesh(g, G.box, M(col, { roughness: 0.4 }), 0, 0, 0, 1.1, 0.96, 0.9);
      for (const k of [-0.28, 0, 0.28]) mesh(g, G.box, M(0x1f2747), k, 0, 0, 0.05, 0.98, 0.93, false);
      mesh(g, G.box, darkM, 0, 0.52, 0, 0.4, 0.08, 0.1, false);
    } else if (kind === "gift") {
      mesh(g, G.box, M([0x2a9d5c, 0xb3334a, 0x3f7ed6][(Math.round(d) + i) % 3], { roughness: 0.5 }), 0, 0, 0, 1.08, 1, 1.08);
      mesh(g, G.box, M(0xf2c14e), 0, 0, 0, 0.18, 1.02, 1.1, false); mesh(g, G.box, M(0xf2c14e), 0, 0, 0, 1.1, 1.02, 0.18, false);
    } else if (kind === "barrel") {
      mesh(g, G.cyl, wood, 0, 0, 0, 0.52, 1, 0.52); for (const k of [-0.3, 0.3]) mesh(g, G.cyl, M(0x4d2f18), 0, k, 0, 0.55, 0.09, 0.55, false);
    } else mesh(g, G.box, M(0xcdbd98), 0, 0, 0, 1.1, 1, 1.1);
    if (i === h - 1) mesh(g, G.box, white, 0, 0.5, 0, 1.0, 0.07, 0.9, false);
  }
  statics.push(solid(x - 0.55, x + 0.55, 0, h, d - 0.5, d + 0.5));
}
function section(d) { theme = sections.length; sections.push(d); deco = new THREE.Group(); deco.userData.d = d; decor.push(deco); world.add(deco); }
const banks = (d0, d1) => { for (const sx of [-1, 1]) mesh(world, G.box, white, sx * 27.2, -1.9, -(d0 + d1) / 2, 46, 2.6, d1 - d0, false); };
function lamp(x, d) {
  mesh(deco, G.cyl, darkM, x, 1.5, -d, 0.06, 3, 0.06); mesh(deco, G.sph, glow(0xffdf9a, 1.6), x, 3.15, -d, 0.22, 0.26, 0.22, false);
  mesh(deco, G.cone, darkM, x, 3.5, -d, 0.28, 0.25, 0.28, false);
}
function garland(x0, x1, y, d0, d1, n = 14) { for (let i = 0; i <= n; i++) { const k = i / n; mesh(deco, G.low, glow(LIGHTS[i % 4], 1.4), x0 + (x1 - x0) * k, y - Math.sin(k * Math.PI) * 0.7, -(d0 + (d1 - d0) * k), 0.1, 0.1, 0.1, false); } }
function sign(parent, text, w, h, x, y, z, bg = "#13204a", fg = "#f2c14e") {
  const tx = canvasTex(512, Math.round(512 * h / w), (g, W, Hh) => { g.fillStyle = bg; g.fillRect(0, 0, W, Hh); g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `800 ${Math.round(Math.min(Hh * 0.62, W / text.length * 1.55))}px 'Baloo 2', sans-serif`; g.fillText(text, W / 2, Hh * 0.54); });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx })); o.position.set(x, y, z); parent.add(o); return o;
}

function buildLevel() {
  /* 0 · Airport */
  section(0); banks(-14, 48);
  ground(-12, 21); cakes(0, 5, 4); row(12, "BGB"); enemy("pigeon", 0, 17);
  ground(23.4, 48); crate(-2.4, 27, 1, "suitcase"); crate(-1.2, 27, 1, "suitcase"); crate(1.8, 31, 1, "suitcase"); crate(3, 31, 2, "suitcase");
  cakes(1.8, 29.5, 1, 2); cakes(1.8, 31, 1, 1.7); row(36, "GBG", 2); enemy("pigeon", -1.5, 40, "z", 2.5); enemy("pigeon", 2, 43);
  cakes(-2.5, 34, 4);
  { const g = new THREE.Group(); g.position.set(-15, 0, -26); deco.add(g);
    mesh(g, G.box, lit(winTex("#56689f", "#a8dcff", 12, 2)), 0, 2.2, 0, 9, 5.6, 26); mesh(g, G.box, white, 0, 5.1, 0, 10, 0.35, 27);
    const s = sign(g, "BUDAPEST", 12, 1.8, 5.1, 6.2, 0); s.rotation.y = Math.PI / 2 - 0.5; s.position.set(4.6, 6.4, 6); }
  mesh(deco, G.cyl, M(0x8c9bc9), 12, 4.5, -32, 1, 10, 1); mesh(deco, G.cyl, glow(0x7ad3ff, 0.8), 12, 10.2, -32, 2.1, 1.3, 2.1); mesh(deco, G.cyl, M(0x5e70a8), 12, 11.1, -32, 2.5, 0.4, 2.5); mesh(deco, G.low, glow(0xff4d6d, 2), 12, 11.7, -32, 0.25, 0.25, 0.25, false);
  { const g = new THREE.Group(); g.position.set(13, 1.3, -14); g.rotation.y = -0.5; deco.add(g);      // parked plane
    mesh(g, G.sph, white, 0, 0.6, 0, 1.1, 1.1, 5.2); mesh(g, G.box, M(0xc9d3ee), 0, 0.4, 0.4, 9, 0.16, 1.6); mesh(g, G.box, red, 0, 2.2, 4.3, 0.18, 2, 1.2); mesh(g, G.box, M(0xc9d3ee), 0, 1, 4.4, 3.4, 0.12, 0.9);
    for (const k of [-2.6, 2.6]) mesh(g, G.cyl, M(0x59627f), k, 0, 0, 0.42, 1.4, 0.42).rotation.x = Math.PI / 2; }
  for (let d = 4; d < 48; d += 11) { lamp(-4.9, d); lamp(4.9, d + 5); }

  /* 1 · Heroes' Square */
  section(48); banks(48, 104);
  ground(48, 60); enemy("snowball", 0, 55, "z", 3, 1.2); cakes(-2, 50.5, 3); crate(-3, 57, 2, "stone"); crate(3, 57, 2, "stone");
  slab(61.3, 64, 0.9, -1.6, 1.6); cakes(-0.8, 62.6, 2, 1.6, 1.6, 0);
  slab(65.4, 68, 1.8, -1.6, 1.6); cakes(0, 66.7, 1, 2.6);
  ground(69.3, 84); row(74, "BGGB", 1); enemy("pigeon", 0, 78, "x", 3, 1.3); enemy("snowball", 2.4, 80, "z", 2.6, 1.4); cakes(2.6, 71, 4);
  ground(84, 87, 0.8); ground(87, 90, 1.6); cakes(0, 85.5, 2, 2.4, 0, 3);
  ground(92.6, 104); enemy("snowball", 0, 97, "x", 3, 1.4); row(100, "GBG", 0);
  for (const sx of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(sx * 11, 0, -76); g.rotation.y = -sx * 0.25; deco.add(g);
    mesh(g, G.box, M(0xd9c69a), 0, 0, 0, 2.4, 1.2, 17); mesh(g, G.box, M(0xd9c69a), 0, 5.6, 0, 2, 0.8, 17); mesh(g, G.box, white, 0, 6.05, 0, 2.1, 0.14, 17.1);
    for (let k = -4; k <= 4; k++) { mesh(g, G.cyl, M(0xe9dab4), 0, 2.9, k * 1.9, 0.26, 4.8, 0.26); if (k < 4) { mesh(g, G.cyl, M(0x5aa07c), 0, 1.7, k * 1.9 + 0.95, 0.3, 1.8, 0.24); mesh(g, G.sph, M(0x5aa07c), 0, 2.8, k * 1.9 + 0.95, 0.24, 0.26, 0.24); } }
    mesh(g, G.sph, M(0x5aa07c), 0, 6.8, 7, 0.6, 0.9, 1.2);
  }
  mesh(deco, G.box, M(0xe4d4aa), -9.5, 0.6, -94, 4, 2.4, 4); mesh(deco, G.cyl, M(0xe9dab4), -9.5, 7.5, -94, 0.6, 12, 0.6); mesh(deco, G.sph, M(0xe9dab4), -9.5, 13.6, -94, 0.8, 0.5, 0.8);
  mesh(deco, G.cone, M(0x5aa07c), -9.5, 14.8, -94, 0.5, 2, 0.5); for (const sx of [-1, 1]) mesh(deco, G.box, M(0x5aa07c), -9.5 + sx * 0.8, 15.3, -94, 1.3, 0.8, 0.12).rotation.z = sx * 0.6;
  for (let d = 51; d < 104; d += 13) { lamp(-4.9, d); lamp(4.9, d + 6); }

  /* 2 · Christmas market */
  section(104); banks(104, 158);
  ground(104, 124); crate(-2, 109, 1, "gift"); crate(0, 112, 2, "gift"); crate(-1.2, 112, 1, "gift"); crate(2.4, 115, 1, "gift"); cakes(0, 112, 1, 2.8); cakes(2.4, 107, 4);
  enemy("snowball", -2.4, 117, "z", 3, 1.3); enemy("pigeon", 1, 119, "x", 2.6, 1.2); row(121, "BGBGB", 3);
  slab(125.2, 127.6, 0.7, -3.6, -1); slab(127.8, 130.2, 1.5, 0.4, 3); slab(131, 133.4, 1.5, -3, -0.4); cakes(-2.3, 126.4, 1, 1.4); cakes(1.7, 129, 1, 2.2); cakes(-1.7, 132.2, 1, 2.2);
  ground(134.6, 158); enemy("pigeon", -2, 139, "z", 2.6, 1.2); enemy("pigeon", 2, 142, "z", 2.6, 1.4); row(145, "GBBG", 0); crate(-3, 149, 2, "gift"); crate(-1.8, 149, 1, "gift"); crate(3, 149, 1, "gift"); enemy("snowball", 0.6, 153, "x", 3, 1.6); cakes(0, 147, 4);
  for (let k = 0; k < 6; k++) for (const sx of [-1, 1]) {
    const d = 108 + k * 8.6; if (sx > 0 && k === 3) continue;
    const g = new THREE.Group(); g.position.set(sx * 8, -0.6, -d); g.rotation.y = -sx * Math.PI / 2; deco.add(g);
    mesh(g, G.box, M(0x7a5638), 0, 0.7, 0.4, 4, 1.4, 1.4); mesh(g, G.box, M(0x6a4528), 0, 1.6, -1, 4, 3.2, 0.2); mesh(g, G.box, glow(0xffc766, 0.7), 0, 2, -0.86, 3.7, 1.4, 0.05, false);
    for (const p of [-1.9, 1.9]) mesh(g, G.box, wood, p, 1.6, 1, 0.14, 3.2, 0.14);
    const roof = mesh(g, G.box, [red, M(0x2a7a4d)][k % 2], 0, 3.5, 0.75, 4.6, 0.16, 1.9); roof.rotation.x = 0.42; const roof2 = mesh(g, G.box, white, 0, 3.5, -0.85, 4.6, 0.18, 1.9); roof2.rotation.x = -0.42;
    for (let i = 0; i < 5; i++) { mesh(g, G.low, glow(LIGHTS[i % 4], 1.4), -1.9 + i * 0.95, 2.95, 1.62, 0.1, 0.1, 0.1, false); mesh(g, G.sph, M([0xc97a2a, 0xe3a64a, 0xd7263d][i % 3]), -1.5 + i * 0.75, 1.5, 0.5, 0.2, 0.16, 0.2); }
    sign(g, ["LÁNGOS", "KÜRTŐS", "FORRALT BOR"][(k + (sx > 0)) % 3], 2.8, 0.6, 0, 4.0, 1.4, "#5a2f1a", "#ffe3a0");
  }
  for (let d = 107; d < 158; d += 10) garland(-5.6, 5.6, 5.2, d, d);
  { const g = new THREE.Group(); g.position.set(12, -0.6, -134); deco.add(g); mesh(g, G.cyl, wood, 0, 0.6, 0, 0.5, 1.4, 0.5);
    for (let i = 0; i < 4; i++) { mesh(g, G.cone, M(0x1f7a4d), 0, 2.6 + i * 2, 0, 3.6 - i * 0.75, 3.2, 3.6 - i * 0.75); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + i, r = (3.6 - i * 0.75) * 0.88; mesh(g, G.low, glow(LIGHTS[(k + i) % 4], 1.4), Math.cos(a) * r, 1.3 + i * 2, Math.sin(a) * r, 0.17, 0.17, 0.17, false); } }
    mesh(g, G.sph, glow(0xffd23f, 1.6), 0, 10.4, 0, 0.45, 0.45, 0.45, false); }

  /* 3 · Chain Bridge */
  section(158);
  const bw = 2.7;
  ground(158, 172, 0, -bw, bw); enemy("pigeon", 0, 166, "x", 1.8, 1.2); cakes(0, 160, 3);
  ground(174.8, 184, 0, -bw, bw); row(179, "BGB", 1); enemy("snowball", 0, 181.5, "x", 1.9, 1.5);
  mover(185.2, 188, 0, 2.6, 1.6, 1); cakes(0, 186.6, 1, 1.1); mover(189.4, 192.2, 0, 2.6, 1.6, -1.1); cakes(0, 190.8, 1, 1.1);
  ground(193.4, 203, 0, -bw, bw); crate(-1.2, 197, 1, "stone"); crate(0, 197, 1, "stone"); crate(1.2, 197, 2, "stone"); enemy("pigeon", 0, 200.5, "x", 1.9, 1.5); cakes(-0.6, 197, 1, 1.8);
  slab(204.2, 206.4, 0.8, -1.2, 1.2); cakes(0, 205.3, 1, 1.6); ground(207.6, 218, 0, -bw, bw); row(212, "GBG", 2); enemy("snowball", 0, 215, "z", 2, 1.5);
  for (const d of [173.4, 204]) {
    for (const sx of [-1, 1]) { mesh(deco, G.box, M(0xd9c69a), sx * 4.1, 3.4, -d, 1.9, 13, 2); mesh(deco, G.box, white, sx * 4.1, 10, -d, 2.1, 0.2, 2.2); }
    mesh(deco, G.box, M(0xd9c69a), 0, 8.4, -d, 6.4, 2.6, 1.9); mesh(deco, G.box, M(0xe9dab4), 0, 10, -d, 11, 0.6, 2.5); mesh(deco, G.box, white, 0, 10.4, -d, 11.1, 0.18, 2.6);
  }
  for (const sx of [-1, 1]) {
    const pt = (x, y, d) => new THREE.Vector3(x, y, -d), x = sx * 3.6;
    const curve = new THREE.CatmullRomCurve3([pt(x, 0.6, 158), pt(x, 4, 166), pt(x, 9.4, 173.4), pt(x, 4, 181), pt(x, 2.2, 188.7), pt(x, 4, 196), pt(x, 9.4, 204), pt(x, 4, 211), pt(x, 0.6, 218)]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 90, 0.12, 6), M(0x7d8699, { metalness: 0.4 })); deco.add(tube);
    for (let i = 2; i < 60; i++) { const p = curve.getPoint(i / 61); mesh(deco, G.box, M(0x7d8699), x, p.y / 2 - 0.3, p.z, 0.05, p.y + 0.6, 0.05, false); if (i % 2) mesh(deco, G.low, glow(0xffe3a0, 1.5), x, p.y, p.z, 0.12, 0.12, 0.12, false); }
  }
  { const g = new THREE.Group(); g.position.set(-46, 0, -205); deco.add(g);       // Buda castle on its hill
    mesh(g, G.sph, M(0x3b4a86), 0, -3, 0, 26, 12, 30, false); const w = lit(winTex("#e0cfa6", "#ffd978", 16, 3)); const b = mesh(g, G.box, w, 6, 11, 0, 6, 5, 30, false); b.rotation.y = 0.15; mesh(g, G.sph, M(0x4c8a86), 6, 13.5, 0, 4, 4.6, 4, false); }

  /* 4 · Danube bank */
  section(218); banks(218, 262);
  ground(218, 234); crate(-2, 223, 1, "barrel"); crate(2, 226, 1, "barrel"); crate(3.1, 226, 2, "barrel"); enemy("pigeon", 0, 229, "x", 3, 1.6); cakes(0, 220, 5); row(231, "BGBGB", 1);
  ground(236.6, 240); ground(240, 242.6, 0.8); ground(242.6, 245.2, 1.6); ground(245.2, 248.4, 2.4); cakes(0, 241.3, 3, 2.2, 0, 2.6); enemy("snowball", 0, 238.6, "x", 3, 1.6);
  ground(250.6, 264); flagD = 257; cakes(-1.5, 252.5, 3, 0.7, 1.5, 0);
  for (let d = 221; d < 258; d += 10) { lamp(-4.9, d); lamp(4.9, d + 4); }
  mesh(world, G.cyl, white, 3, 3.6, -flagD, 0.09, 7.6, 0.09); mesh(world, G.sph, M(0xf2c14e, { metalness: 0.5, roughness: 0.3 }), 3, 7.5, -flagD, 0.24, 0.24, 0.24);
  [0xce2939, 0xffffff, 0x477050].forEach((c, i) => mesh(world, G.box, M(c), 1.7, 6.9 - i * 0.5, -flagD, 2.5, 0.5, 0.06));
  mesh(world, G.box, red, 0, 0.02, -258, 2.4, 0.05, 11, false);

  // Parliament across the river
  const P = new THREE.Group(); P.position.set(0, -1, -385); world.add(P);
  const wall = lit(winTex("#d9a441", "#fff0b0", 26, 3), 0.85), gold = glow(0xe0a83e, 0.55); wall.fog = false; const goldF = gold.clone(); goldF.fog = false; const domeM = glow(0xa8402f, 0.45).clone(); domeM.fog = false;
  mesh(P, G.box, wall, 0, 6, 0, 86, 12, 10, false); mesh(P, G.box, wall, 0, 9, 1, 22, 18, 11, false); mesh(P, new THREE.SphereGeometry(1, 24, 12, 0, 6.2832, 0, 1.5708), domeM, 0, 18, 0, 8, 13, 5.4, false); mesh(P, G.cyl, goldF, 0, 32, 0, 0.8, 6, 0.8, false); mesh(P, G.cone, goldF, 0, 37, 0, 0.9, 6, 0.9, false);
  for (const x of [-42, -33, -24, -13, 13, 24, 33, 42]) { const h = Math.abs(x) === 13 ? 14 : 7; mesh(P, G.box, goldF, x, 12 + h / 2, 3, 2, h, 2, false); mesh(P, G.cone4, goldF, x, 12 + h + 3, 3, 1.6, 6, 1.6, false); }
  P.visible = false; world.userData.parliament = P;
}

const water = mesh(scene, G.box, new THREE.MeshStandardMaterial({ color: 0x24508c, roughness: 0.25, metalness: 0.35 }), 0, WATER - 0.5, 0, 260, 1, 420, false);
const glints = new THREE.InstancedMesh(G.box, new THREE.MeshBasicMaterial({ color: 0xffdf9a, transparent: true, opacity: 0.5 }), 120); scene.add(glints);

/* boat, broadside at the end of the pier */
const boat = new THREE.Group(); let boatD = 0;
function buildBoat() {
  boatD = 267.4; boat.position.set(0, WATER + 0.3, -boatD); scene.add(boat);
  const shape = new THREE.Shape(); shape.moveTo(-9, 1.6); shape.lineTo(10, 1.6); shape.lineTo(8.4, -0.4); shape.lineTo(-7.6, -0.4);
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 4.4, bevelEnabled: false }), white); hull.position.z = -2.2; boat.add(hull);
  mesh(boat, G.box, M(0x1f4e79), 0.4, 0.35, 0, 16.4, 0.4, 4.5, false); mesh(boat, G.box, wood, 0.4, 1.62, 0, 18, 0.08, 4.2, false);
  mesh(boat, G.box, lit(winTex("#eef1fa", "#ffd978", 9, 1)), 4, 2.9, -0.4, 8, 2.4, 3); mesh(boat, G.box, M(0xd7263d), 4, 4.2, -0.4, 8.6, 0.24, 3.5);
  sign(boat, "DUNA · BÚÉK", 4.8, 0.85, -3.2, 4.3, -1.5, "#13204a", "#f2c14e"); for (const x of [-5.5, -0.9]) mesh(boat, G.cyl, M(0x59627f), x, 3.1, -1.55, 0.06, 3, 0.06);
  mesh(boat, G.cyl, M(0x59627f), 4, 6.6, -0.4, 0.08, 4.8, 0.08);
  for (let i = 0; i <= 26; i++) { const k = i / 26, x = -8.6 + k * 18, y = 9 - Math.abs(x - 4) * (x < 4 ? 0.56 : 1.1); mesh(boat, G.low, glow(LIGHTS[i % 4], 1.6), x, y, -0.4, 0.13, 0.13, 0.13, false); }
  [0xce2939, 0xffffff, 0x477050].forEach((c, i) => mesh(boat, G.box, M(c), 9.2, 4 - i * 0.35, 0, 1.4, 0.35, 0.05)); mesh(boat, G.cyl, M(0x59627f), 9.9, 2.9, 0, 0.05, 2.8, 0.05);
}

// Bake many small still meshes into one per material: far fewer draw calls on phones.
function bake(root, skip = []) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), sets = new Map(), used = [];
  const visit = (o) => {
    if (skip.includes(o)) return;
    if (o.isMesh && !Array.isArray(o.material)) { const k = o.material.uuid + o.castShadow; if (!sets.has(k)) sets.set(k, []); sets.get(k).push(o); used.push(o); }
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

/* ------------------------------------------------------ dynamic things */
const kurtosGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.62, 16, 1, true);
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
const heroes = [0, 1].map((i) => { const g = H3.build(THREE, i); g.rotation.y = Math.PI; scene.add(g); return g; });
const blobs = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ color: 0x0a0a1e, transparent: true, opacity: 0.42, depthWrite: false })); m.rotation.x = -Math.PI / 2; scene.add(m); return m; });

/* -------------------------------------------------------------- state */
let state = "intro", time = 0, clock = CLOCK_START, cakeN = 0, hearts = 3, section_ = -1, checkpoint = 1, ending = null, trail = [], lastEnd = null, wasRecord = false;
const p = { x: 0, y: 0, z: -1, vx: 0, vy: 0, vz: 0, ground: false, on: null, coyote: 0, inv: 0, hurt: 0, face: Math.PI, dist: 0 };
const mate = { x: -0.9, y: 0, z: 0, face: Math.PI, dist: 0, moving: false, off: -0.95, side: -1 };
const keys = { l: 0, r: 0, u: 0, d: 0, jump: false }, stick = { x: 0, y: 0 };
let jumpAt = -9;

function reset() {
  scene.remove(dyn); dyn = new THREE.Group(); scene.add(dyn);
  solids = [...statics]; movers = []; cakesA = []; enemies = []; langosA = []; bits = [];
  for (const b of specs.blocks) {
    const m = mesh(dyn, G.box, b.kind === "G" ? giftM : brickM, b.x, b.y + 0.5, -b.d);
    if (b.kind === "G") for (const sx of [-1, 1]) { const l = mesh(m, G.sph, red, sx * 0.17, 0.58, 0, 0.17, 0.1, 0.09); l.rotation.z = sx * 0.4; } else mesh(m, G.box, white, 0, 0.51, 0, 1.02, 0.08, 1.02, false);
    solids.push(solid(b.x - 0.5, b.x + 0.5, b.y, b.y + 1, b.d - 0.5, b.d + 0.5, { block: b.kind, langos: b.langos, mesh: m, bump: 0, y: b.y + 0.5 }));
  }
  for (const mv of specs.movers) {
    const g = new THREE.Group(); dyn.add(g); mesh(g, G.box, wood, 0, -0.22, 0, mv.w, 0.36, mv.d1 - mv.d0); mesh(g, G.box, white, 0, -0.03, 0, mv.w + 0.05, 0.08, mv.d1 - mv.d0 + 0.05); mesh(g, G.box, red, 0, -0.22, (mv.d1 - mv.d0) / 2 + 0.02, mv.w, 0.14, 0.05);
    g.position.set(0, mv.y, -(mv.d0 + mv.d1) / 2);
    const s = solid(-mv.w / 2, mv.w / 2, mv.y - 0.4, mv.y, mv.d0, mv.d1, { mover: mv, mesh: g, dx: 0 }); solids.push(s); movers.push(s);
  }
  for (const [x, y, d] of specs.cakes) cakesA.push({ x, y, z: -d, m: newCake(x, y, -d), on: true });
  for (const e of specs.enemies) { const m = e.type === "pigeon" ? pigeon() : snowball(); dyn.add(m); enemies.push({ ...e, z: -e.d, cx: e.x, cz: -e.d, m, alive: true, dead: 0, ph: e.d }); }
  clock = CLOCK_START; cakeN = 0; hearts = 3; section_ = -1; checkpoint = 1; ending = null; lastEnd = null;
  spawn(1); world.userData.parliament.visible = false; camera(1, true); updateHud();
}
function spawn(d) { Object.assign(p, { x: 0, y: 0, z: -d, vx: 0, vy: 0, vz: 0, ground: true, on: null, inv: 1.2, hurt: 0, face: Math.PI }); Object.assign(mate, { x: -0.9, y: 0, z: -d + 0.6, face: Math.PI }); trail = []; }

/* ------------------------------------------------------------ physics */
function each(fn) { for (const s of solids) if (s.z0 < p.z + 1 && s.z1 > p.z - 1) fn(s); }
const hits = (s) => p.x + HW > s.x0 && p.x - HW < s.x1 && p.z + HW > s.z0 && p.z - HW < s.z1 && p.y < s.y1 - 0.01 && p.y + PH > s.y0 + 0.01;
function physics(dt) {
  if (p.on && p.on.mover) p.x += p.on.dx;
  p.x += p.vx * dt;
  each((s) => { if (hits(s)) { p.x = p.x < (s.x0 + s.x1) / 2 ? s.x0 - HW - 0.001 : s.x1 + HW + 0.001; p.vx = 0; } });
  p.z += p.vz * dt; if (p.z > 8) p.z = 8;
  each((s) => { if (hits(s)) { p.z = p.z < (s.z0 + s.z1) / 2 ? s.z0 - HW - 0.001 : s.z1 + HW + 0.001; p.vz = 0; } });
  p.vy = Math.max(-MAX_FALL, p.vy - GRAV * dt); p.y += p.vy * dt; p.ground = false; p.on = null;
  let bonk = null;
  each((s) => {
    if (!hits(s)) return;
    if (p.vy <= 0) { p.y = s.y1; p.ground = true; p.on = s; } else { const k = Math.abs((s.x0 + s.x1) / 2 - p.x) + Math.abs((s.z0 + s.z1) / 2 - p.z); if (!bonk || k < bonk.k) bonk = { s, k }; }
  });
  if (p.ground) p.vy = 0;
  if (bonk) { p.y = bonk.s.y0 - PH - 0.001; p.vy = -1; if (bonk.s.block) hitBlock(bonk.s); }
}
function floorUnder(x, y, z) { let top = -99; for (const s of solids) if (x > s.x0 - 0.2 && x < s.x1 + 0.2 && z > s.z0 - 0.2 && z < s.z1 + 0.2 && s.y1 <= y + 0.3 && s.y1 > top) top = s.y1; return top; }
function hitBlock(s) {
  s.bump = 0.2; const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2;
  if (s.block === "G") {
    s.block = "U"; s.mesh.material = usedM; [...s.mesh.children].forEach((c) => s.mesh.remove(c));
    if (s.langos) { langosA.push({ m: newLangos(x, s.y1 + 0.3, z), x, y: s.y1 + 0.3, z, t: 0 }); sfx.shimmer(); }
    else { gotCake(); const m = newCake(x, s.y1 + 0.4, z); bits.push({ m, vx: 0, vy: 6, vz: 0, life: 0.6 }); }
  } else sfx.bonk();
}

/* -------------------------------------------------------------- input */
const MAP = { ArrowLeft: "l", KeyA: "l", ArrowRight: "r", KeyD: "r", ArrowUp: "u", KeyW: "u", ArrowDown: "d", KeyS: "d" };
addEventListener("keydown", (e) => {
  if (MAP[e.code]) { keys[MAP[e.code]] = 1; e.preventDefault(); }
  else if (e.code === "Space") {
    if (e.target.closest && e.target.closest("a, button") && state !== "run") return;    // let focused buttons work
    e.preventDefault(); if (e.repeat) return;
    if (state === "intro" || !$("end").hidden) startGame(); else pressJump();
  } else if (e.code === "KeyP" || e.code === "Escape") togglePause();
});
addEventListener("keyup", (e) => { if (MAP[e.code]) keys[MAP[e.code]] = 0; else if (e.code === "Space") releaseJump(); });
const clearInput = () => { keys.l = keys.r = keys.u = keys.d = 0; keys.jump = false; stick.x = stick.y = 0; $("knob").style.transform = ""; };
addEventListener("blur", clearInput);
function pressJump() { keys.jump = true; jumpAt = time; }
function releaseJump() { if (keys.jump && p.vy > 4) p.vy *= JUMP_CUT; keys.jump = false; }
{
  const el = $("stick"), knob = $("knob"); let id = null;
  const move = (e) => {
    const r = el.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * 0.75), y = (e.clientY - r.top - R) / (R * 0.75);
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    knob.style.transform = `translate(${x * R * 0.55}px, ${y * R * 0.55}px)`; const dead = l < 0.18; stick.x = dead ? 0 : x; stick.y = dead ? 0 : -y;
  };
  el.addEventListener("pointerdown", (e) => { e.preventDefault(); id = e.pointerId; try { el.setPointerCapture(id); } catch (err) { /* */ } el.classList.add("on"); move(e); });
  el.addEventListener("pointermove", (e) => { if (e.pointerId === id) move(e); });
  const end = (e) => { if (e.pointerId !== id) return; id = null; el.classList.remove("on"); stick.x = stick.y = 0; knob.style.transform = ""; };
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((n) => el.addEventListener(n, end));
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
  for (const s of movers) { const mv = s.mover, x = Math.sin(time * mv.sp) * mv.amp; s.dx = x - s.mesh.position.x; s.mesh.position.x = x; s.x0 = x - mv.w / 2; s.x1 = x + mv.w / 2; }
  if (state === "run") { clock += dt * CLOCK_RATE; play(dt); if (state === "run" && clock >= MIDNIGHT) late(); }
  else if (state === "dying") { p.vy -= GRAV * dt; p.y += p.vy * dt; ending.t += dt; if (ending.t > 1.3) { state = "over"; showEnd("over"); } }
  else if (state === "arrive" || state === "party" || state === "late") finale(dt);

  for (const e of enemies) {
    if (!e.alive) { if (e.dead > 0) { e.dead -= dt; e.m.scale.y = 0.25; if (e.dead <= 0) dyn.remove(e.m); } continue; }
    const a = time * e.sp + e.ph, off = Math.sin(a) * e.amp, dir = Math.sign(Math.cos(a));
    if (e.axis === "x") { e.x = e.cx + off; e.m.rotation.y = dir * 1.1; } else { e.z = e.cz + off; e.m.rotation.y = dir > 0 ? 0 : Math.PI; }
    e.m.position.set(e.x, e.y + (e.type === "pigeon" ? Math.abs(Math.sin(time * 9 + e.ph)) * 0.06 : 0), e.z);
    if (e.m.userData.ball) e.m.userData.ball.rotation.x = off / 0.42 * (e.axis === "x" ? dir : dir); else e.m.userData.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * Math.abs(Math.sin(time * 9 + e.ph)) * 0.35; });
  }
  for (const c of cakesA) if (c.on) { c.m.rotation.y = time * 2.6 + c.z; c.m.position.y = c.y + Math.sin(time * 3 + c.z) * 0.07; }
  for (const l of langosA) { l.t += dt; l.m.rotation.y = time * 2; l.m.position.y = l.y + 0.25 + Math.sin(time * 4) * 0.08; }
  for (const s of solids) if (s.bump > 0) { s.bump = Math.max(0, s.bump - dt); s.mesh.position.y = s.y + Math.sin(s.bump / 0.2 * Math.PI) * 0.28; }
  bits = bits.filter((b) => { b.life -= dt; b.vy -= 14 * dt; b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt; if (b.shrink) b.m.scale.setScalar(Math.max(0.01, b.life * 0.22)); else b.m.rotation.y += dt * 12; if (b.life <= 0) dyn.remove(b.m); return b.life > 0; });
  updateFireworks(dt); updateHud();
}

function play(dt) {
  let ix = keys.r - keys.l + stick.x, iz = keys.u - keys.d + stick.y; const l = Math.hypot(ix, iz); if (l > 1) { ix /= l; iz /= l; }
  if (p.hurt <= 0) {
    const a = (p.ground ? ACC_G : ACC_A) * dt, dx = ix * SPEED - p.vx, dz = -iz * SPEED - p.vz, m = Math.hypot(dx, dz), k = m > a ? a / m : 1; p.vx += dx * k; p.vz += dz * k;
    if (l > 0.1) { const want = Math.atan2(ix, -iz); let df = want - p.face; df = Math.atan2(Math.sin(df), Math.cos(df)); p.face += df * Math.min(1, dt * 14); }
  }
  p.coyote = p.ground ? COYOTE : p.coyote - dt;
  if (time - jumpAt < BUFFER && p.coyote > 0) { p.vy = JUMP_V * (keys.jump ? 1 : 0.7); p.coyote = 0; p.ground = false; p.on = null; jumpAt = -9; sfx.jump(); }
  const was = p.ground; physics(dt); if (!was && p.ground) puff(p.x, p.y + 0.1, p.z, 4);
  p.dist += Math.hypot(p.vx, p.vz) * dt; p.inv -= dt; p.hurt -= dt;
  if (p.y < WATER - 0.4) { puff(p.x, WATER, p.z, 12, M(0x9fd0ff)); lose(true); return; }
  for (const c of cakesA) if (c.on && Math.abs(c.z - p.z) < 0.75 && Math.abs(c.x - p.x) < 0.75 && Math.abs(c.y - p.y - 0.5) < 0.95) { c.on = false; dyn.remove(c.m); gotCake(); puff(c.x, c.y, c.z, 5, M(0xf2c14e)); }
  langosA = langosA.filter((g) => { if (g.t > 0.35 && Math.hypot(g.x - p.x, g.z - p.z) < 1.1 && Math.abs(g.y - p.y) < 2.4) { hearts = Math.min(MAX_HEARTS, hearts + 1); sfx.fanfare(); puff(g.x, g.y, g.z, 10, red); dyn.remove(g.m); return false; } return true; });
  for (const e of enemies) {
    if (!e.alive || Math.abs(e.z - p.z) > 0.72 || Math.abs(e.x - p.x) > 0.72 || p.y > e.y + 0.85 || p.y + PH < e.y) continue;
    if (p.vy < -0.5 && p.y > e.y + 0.2) { e.alive = false; e.dead = 0.5; p.vy = STOMP_V * (keys.jump ? 1.35 : 1); sfx.bonk(); puff(e.x, e.y + 0.4, e.z, 8, e.type === "pigeon" ? M(0x9aa2b4) : white); }
    else if (p.inv <= 0) { lose(false, e); if (state !== "run") return; }
  }
  const d = -p.z; let sec = 0; sections.forEach((s, i) => { if (d >= s) sec = i; });
  if (sec > section_) { section_ = sec; checkpoint = sections[sec] + 1.2; banner(`${ICONS[sec]} ${t("r.sec" + sec)}<small>${fmt(clock)} · ${t("r.left2", { n: Math.max(1, Math.ceil((MIDNIGHT - clock) / 60)) })}</small>`); }
  if (d >= flagD && p.ground) { arrive(); return; }
  trail.push({ t: time, x: p.x, y: p.y, z: p.z, face: p.face }); while (trail.length && trail[0].t < time - 0.6) trail.shift();
  let g = trail[0]; for (const q of trail) if (q.t <= time - 0.12) g = q;
  // he runs beside her (behind only where there is no floor), so he never hides her from the camera
  const room = (o) => floorUnder(g.x + o, g.y + 0.5, g.z) > g.y - 1.2 || !p.ground, want = room(mate.side * 0.95) ? mate.side * 0.95 : room(-mate.side * 0.95) ? (mate.side *= -1) * 0.95 : 0;
  mate.off += (want - mate.off) * Math.min(1, dt * 7); mate.moving = Math.hypot(p.vx, p.vz) > 0.6;
  const nx = g.x + mate.off, nz = g.z + 0.25; mate.dist += Math.hypot(nx - mate.x, nz - mate.z); mate.x = nx; mate.z = nz; mate.y = g.y; mate.face = g.face;
}
function lose(fell, e) {
  hearts--; sfx.bad();
  if (hearts <= 0) { state = "dying"; ending = { t: 0 }; p.vy = 9; $("pad").hidden = true; $("pause-btn").hidden = true; return; }
  if (fell) { spawn(checkpoint); camera(1, true); } else { const dx = p.x - e.x, dz = p.z - e.z, k = Math.hypot(dx, dz) || 1; p.vx = dx / k * 5; p.vz = dz / k * 5; p.vy = 6; p.inv = 1.6; p.hurt = 0.35; }
}

/* ------------------------------------------------------------- finale */
function arrive() { state = "arrive"; ending = { t: 0, left: MIDNIGHT - clock, x: p.x, y: p.y, z: p.z }; $("pad").hidden = true; $("pause-btn").hidden = true; sfx.win(); banner(`${t("r.aboard")}<small>${t("r.justInTime")}</small>`); }
function late() { state = "late"; ending = { t: 0 }; $("pad").hidden = true; $("pause-btn").hidden = true; clock = MIDNIGHT; sfx.bad(); }
function finale(dt) {
  const e = ending; e.t += dt;
  if (state === "late") { if (!p.ground) physics(dt); if (Math.random() < dt * 2) launch(); if (e.t > 1.4 && !e.shown) { e.shown = true; showEnd("late"); } return; }
  const deck = boat.position.y + 1.66, k1 = Math.min(1, e.t / 1.1), k2 = Math.min(1, Math.max(0, (e.t - 1.1) / 0.7)), tz = -boatD + 1.2;
  p.x = e.x + (-2.6 - e.x) * k1; p.z = k2 > 0 ? -262.8 + (tz + 262.8) * k2 : e.z + (-262.8 - e.z) * k1; p.y = k2 > 0 ? deck * k2 + Math.sin(k2 * Math.PI) * 1.6 : e.y * (1 - k1);
  p.ground = k2 === 0 || k2 === 1; p.dist += (e.t < 1.8 ? 6 : 0) * dt; p.moving = e.t < 1.8; p.face = e.t < 1.9 ? Math.PI : 0.25;
  Object.assign(mate, { x: p.x - 1.25, y: p.y, z: p.z + 0.1, face: e.t < 1.9 ? Math.PI : -0.25 + 0.4, dist: p.dist, moving: p.moving });
  if (e.t > 2.4 && !e.counting) { e.counting = true; countdown(10); }
  if (state === "party" && Math.random() < dt * 3) launch();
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

/* ---------------------------------------------------------- fireworks */
const FW = [0xff4d6d, 0xf2c14e, 0x7ad3ff, 0xffffff, 0x57d68d, 0xff7eb6, 0xc77dff], bursts = [];
const dot = canvasTex(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, "#fff"); r.addColorStop(0.35, "rgba(255,255,255,.8)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
function launch() {
  if (bursts.length > 9) return; const N = 130, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), vel = [];
  const c = new THREE.Vector3(cam.position.x + (Math.random() - 0.5) * (portrait ? 22 : 56), 13 + Math.random() * 13, cam.position.z - 52 - Math.random() * 12), pow = 7 + Math.random() * 5, ring = Math.random() < 0.25;
  for (let i = 0; i < N; i++) { const y = ring ? 0 : 1 - 2 * i / (N - 1), r = Math.sqrt(1 - y * y), a = i * 2.39996, k = pow * (ring ? 1 : 0.75 + Math.random() * 0.25); vel.push(new THREE.Vector3(Math.cos(a) * r * k, (ring ? Math.sin(a) * 1 : y) * k, Math.sin(a) * r * k)); pos.set([c.x, c.y, c.z], i * 3); }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); const m = new THREE.Points(geo, new THREE.PointsMaterial({ color: FW[Math.floor(Math.random() * FW.length)], map: dot, size: 1.15, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  m.frustumCulled = false; scene.add(m); bursts.push({ m, vel, life: 2 }); sfx.boom();
}
function updateFireworks(dt) {
  for (let b = bursts.length - 1; b >= 0; b--) {
    const f = bursts[b]; f.life -= dt; const a = f.m.geometry.attributes.position; f.vel.forEach((v, i) => { v.multiplyScalar(1 - dt * 1.1); v.y -= 2.6 * dt; a.setXYZ(i, a.getX(i) + v.x * dt, a.getY(i) + v.y * dt, a.getZ(i) + v.z * dt); });
    a.needsUpdate = true; f.m.material.opacity = Math.min(1, f.life); if (f.life <= 0) { scene.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); bursts.splice(b, 1); }
  }
}

/* --------------------------------------------------------- sky + snow */
const SNOW = 420, snowPos = new Float32Array(SNOW * 3); for (let i = 0; i < SNOW; i++) snowPos.set([(Math.random() - 0.5) * 34, Math.random() * 16, (Math.random() - 0.5) * 36], i * 3);
const snow = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(snowPos, 3)), new THREE.PointsMaterial({ map: dot, size: 0.17, transparent: true, depthWrite: false })); snow.frustumCulled = false; scene.add(snow);
const sky = new THREE.Group(); scene.add(sky);
{ const n = 260, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([(Math.random() - 0.5) * 340, 14 + Math.random() * 130, -170], i * 3);
  sky.add(new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(a, 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 1.5, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 })));
  const moon = new THREE.Mesh(new THREE.SphereGeometry(7, 24, 18), new THREE.MeshBasicMaterial({ color: 0xfff1cf, fog: false })); moon.position.set(34, 66, -165); sky.add(moon); }

/* ------------------------------------------------------------- camera */
const look = new THREE.Vector3();
function camera(dt, snap) {
  const k = snap ? 1 : Math.min(1, dt * 7); let x = p.x * 0.55, y, z = p.z, ly, lz;
  if (state === "arrive" || state === "party") { x = portrait ? -1.6 : 0; z = -boatD; y = portrait ? 4.6 : 3.4; ly = portrait ? 4.6 : 4.2; lz = -boatD; const kk = snap ? 1 : Math.min(1, dt * 2); cam.position.lerp(new THREE.Vector3(x, y, z + (portrait ? 17 : 13)), kk); look.lerp(new THREE.Vector3(x, ly, lz), kk); }
  else { const base = Math.max(0, p.y) * 0.5; y = base + (portrait ? 5.6 : 4.4); ly = base + (portrait ? 0.1 : 0.9); lz = z - (portrait ? 2.6 : 3.4);
    cam.position.lerp(new THREE.Vector3(x, y, z + (portrait ? 7.6 : 7.2)), k); look.lerp(new THREE.Vector3(x, ly, lz), k); }
  cam.lookAt(look);
}
const m4 = new THREE.Matrix4();
function draw(dt) {
  camera(dt);
  const sad = state === "late" || state === "over" || state === "dying", moving = state === "run" ? Math.hypot(p.vx, p.vz) > 0.6 : !!p.moving && state === "arrive";
  const pose = state === "party" ? "happy" : sad || p.hurt > 0 ? "sad" : !p.ground ? "jump" : moving ? "walk" : "stand";
  heroes[0].position.set(p.x, p.y, p.z); const hello = state === "intro" || state === "count"; heroes[0].rotation.y = hello ? -0.25 : p.face; heroes[0].userData.walk = p.dist; H3.pose(heroes[0], pose, time); heroes[0].visible = !(state === "run" && p.inv > 0 && Math.floor(time * 14) % 2);
  const mAir = state === "run" && mate.y > floorUnder(mate.x, mate.y, mate.z) + 0.15;
  heroes[1].position.set(mate.x, mate.y, mate.z); heroes[1].rotation.y = hello ? 0.3 : mate.face; heroes[1].userData.walk = mate.dist; H3.pose(heroes[1], state === "party" ? "happy" : sad ? "sad" : mAir ? "jump" : mate.moving ? "walk" : "stand", time + 0.5);
  [p, mate].forEach((q, i) => { const f = floorUnder(q.x, q.y, q.z); blobs[i].visible = f > -50 && state !== "party"; blobs[i].position.set(q.x, f + 0.03, q.z); blobs[i].scale.setScalar(Math.max(0.45, 1 - (q.y - f) * 0.14)); });
  sun.position.set(p.x + 6, 17, p.z + 9); sun.target.position.set(p.x, 0, p.z - 4);
  sky.position.set(cam.position.x, 0, cam.position.z); water.position.z = cam.position.z - 60;
  const d = -p.z; decor.forEach((g, i) => { const end = sections[i + 1] ?? 270; g.visible = d > g.userData.d - 75 && d < end + 16; }); world.userData.parliament.visible = d > 206;
  for (const list of [cakesA, enemies]) for (const o of list) o.m.visible = Math.abs(o.z - p.z + 22) < 40;
  for (const s of solids) if (s.block) s.mesh.visible = s.z0 < p.z + 1.2 && s.z1 > p.z - 90;   // never between the camera and the player
  boat.visible = d > 190; boat.position.y = WATER + 0.3 + Math.sin(time * 1.3) * 0.05;
  for (let i = 0; i < 120; i++) { const z = cam.position.z - 6 - ((i * 37.7 - cam.position.z % 90 + 900) % 90); m4.makeScale(0.8 + Math.sin(time * 2 + i) * 0.5, 0.02, 0.07).setPosition(((i * 53.3) % 70) - 35, WATER + 0.02, z); glints.setMatrixAt(i, m4); } glints.instanceMatrix.needsUpdate = true; glints.frustumCulled = false;
  for (let i = 0; i < SNOW; i++) { let y = snowPos[i * 3 + 1] - dt * (1 + (i % 5) * 0.3); if (y < -1) y += 16; snowPos[i * 3 + 1] = y; snowPos[i * 3] += Math.sin(time + i) * dt * 0.3; } snow.geometry.attributes.position.needsUpdate = true; snow.position.set(cam.position.x, 0, cam.position.z - 14);
  renderer.render(scene, cam);
}

if (/debug/.test(location.search)) window.__race = { p, keys, solids: () => solids, enemies: () => enemies, jump: pressJump, release: releaseJump, warp: (d) => { spawn(d); p.y = 3; }, step: (dt) => update(dt), calls: () => renderer.info.render, info: () => ({ state, d: +(-p.z).toFixed(1), x: +p.x.toFixed(1), y: +p.y.toFixed(1), clock: fmt(clock), cakes: cakeN, of: specs.cakes.length, hearts }) };

/* --------------------------------------------------------------- loop */
buildLevel(); buildBoat(); decor.forEach((g) => bake(g)); bake(world.userData.parliament); bake(boat); bake(world, [...decor, world.userData.parliament]); reset(); labels();
let last = performance.now();
(function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(1 / 20, Math.max(0, (now - last) / 1000)); last = now;
  if (state === "paused") return;
  update(dt / 2); update(dt / 2); draw(dt);
})(last);
