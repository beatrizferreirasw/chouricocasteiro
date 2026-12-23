/* ==========================================================================
   Guerra de Bolas de Neve — a snowball fight for two on one screen.

   The rules live on a flat field: `u` runs from one player to the other (the
   player nearest the bottom / left has u > 0) and `v` across. `at()` turns that
   into the 3D scene:
     tall screen  the phone lies between the players; the camera looks straight
                  down and the hedgehogs lean back a little, so their faces show
     wide screen  the players sit side by side; ordinary view, left against right
   Tap = walk there · drag and let go = throw · best of 3 rounds of 60 s.
   ========================================================================== */
import { THREE, stage, canvasTex, snowNormal, rounded, bake, facade, props } from "../assets/js/gfx.js?v=20261223g";

const { sfx, fx, store } = window.Jam;
const I18n = window.I18n, H3 = window.Hedgehog3D, Hedgehog = window.Hedgehog, { t } = I18n;
const $ = (id) => document.getElementById(id);

I18n.add({
  "n.title": { pt: "Guerra de Bolas de Neve", en: "Snowball Fight" },
  "n.story": { pt: "O Danúbio gelou! {a} numa margem, {b} na outra, e muita neve fofa. Um jogo para dois no mesmo ecrã.", en: "The Danube froze over! {a} on one bank, {b} on the other, and plenty of fluffy snow. A game for two on one screen." },
  "n.hPhone": { pt: "deitem o telemóvel entre os dois: cada um joga na sua metade", en: "lay the phone between you: each plays on their own half" },
  "n.hAim": { pt: "arrasta para apontar, larga para atirar", en: "drag to aim, let go to throw" },
  "n.hMove": { pt: "toca na neve para o teu ouriço ir para lá", en: "tap the snow to send your hedgehog there" },
  "n.hHide": { pt: "esconde-te atrás dos pinheiros e bonecos de neve, mas olha que caem!", en: "hide behind fir trees and snowmen, but they do fall down!" },
  "n.hWin": { pt: "rondas de 60 segundos; ganha quem vencer 2 de 3", en: "60-second rounds; best of 3 wins" },
  "n.keys": { pt: "Teclado: {a} WASD + Espaço · {b} setas + Enter. Segura para apontar, com as teclas de andar, e larga para atirar.", en: "Keyboard: {a} WASD + Space · {b} arrows + Enter. Hold to aim, using the walking keys, and let go to throw." },
  "n.start": { pt: "❄️ Começar", en: "❄️ Start" }, "n.pause": { pt: "Pausa", en: "Paused" }, "n.resume": { pt: "▶ Continuar", en: "▶ Continue" },
  "n.round": { pt: "Ronda {n}", en: "Round {n}" }, "n.go": { pt: "Neve! ❄️", en: "Snow! ❄️" },
  "n.hit": { pt: "Em cheio! 🎯", en: "Direct hit! 🎯" }, "n.ouch": { pt: "Brrr! 🥶", en: "Brrr! 🥶" },
  "n.gold": { pt: "Empate! O próximo ganha ⭐", en: "Tied! Next hit wins ⭐" },
  "n.won": { pt: "Ganhaste a ronda! 🎉", en: "You won the round! 🎉" }, "n.lost": { pt: "Para a próxima! 💪", en: "Next time! 💪" },
  "n.endH": { pt: "{a} ganhou! 🏆", en: "{a} wins! 🏆" },
  "n.endT": { pt: "{a} {x} – {y} {b} em rondas. Quem perde paga os lángos!", en: "{a} {x} – {y} {b} in rounds. The loser buys the lángos!" },
  "n.tally": { pt: "Jogos ganhos: Chouriço {x} · Casteiro {y}", en: "Matches won: Chouriço {x} · Casteiro {y}" },
});

const ROUND = 60, U = 7.4, V = 4, BANK = 1.5, SPEED = 5.4, BALL = 12.5, RELOAD = 0.5, HIT_R = 0.72, WINS = "neve-wins";
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ------------------------------------------------------------- scene */
const canvas = $("scene"), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 1, 260);
const view = stage(canvas, scene, cam, { exposure: 0.95, env: 0.38, bloom: 0.32, threshold: 1.6 });
scene.background = canvasTex(4, 256, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, "#0a1038"); s.addColorStop(0.6, "#2b3270"); s.addColorStop(1, "#5c4f98"); g.fillStyle = s; g.fillRect(0, 0, w, h); });
scene.add(new THREE.HemisphereLight(0xc4d0ff, 0x7f8fc0, 1));
const sun = new THREE.DirectionalLight(0xffdcb0, 2.3); sun.position.set(-7, 15, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 45 }); scene.add(sun);

const cache = {}, M = (color, o = {}) => (cache[color + JSON.stringify(o)] ||= new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o }));
const G = { box: new THREE.BoxGeometry(1, 1, 1), rbox: rounded(1, 1, 1, 0.12), sph: new THREE.SphereGeometry(1, 20, 14), low: new THREE.SphereGeometry(1, 8, 6), ring: new THREE.RingGeometry(0.78, 1, 36), disc: new THREE.CircleGeometry(1, 24) };
function add(parent, geo, m, x, y, z, sx = 1, sy = 1, sz = 1, shadow = true) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o; }
function flat(parent, geo, color, y, s, opacity = 1) { const o = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.y = y; o.scale.setScalar(s); parent.add(o); return o; }
const sn = snowNormal(); sn.repeat.set(8, 8);
const white = M(0xf8fbff, { roughness: 0.55 }), snowM = new THREE.MeshStandardMaterial({ color: 0xc6d4f2, roughness: 0.85, normalMap: sn, normalScale: new THREE.Vector2(0.45, 0.45) }), stone = M(0xc9b48c);
const COLOR = [0xff7eb6, 0xf0384a];                 // by hedgehog: her pink, his red

const prop = await props(); await H3.load(THREE);
let tall = null;
const at = (o, u, v, y = 0) => (tall ? o.position.set(v, y, u) : o.position.set(-u, y, v));
const LEAN = -1.0, FACE = -0.5;         // how far scenery / whoever faces the other bank leans back, so the camera above sees it
// something that stands on the snow: `own` = 1 or -1, the side it belongs to
function stand(o, own) { o.rotation.order = "YXZ"; if (tall) o.rotation.set(LEAN, own > 0 ? 0 : Math.PI, 0); else o.rotation.set(0, 0, 0); }
// the hedgehogs and the snowmen look across the river, at each other
function facing(o, own) { o.rotation.order = "YXZ"; if (tall) o.rotation.set(FACE, own > 0 ? Math.PI : 0, 0); else o.rotation.set(0, own * 1.25, 0); }

let place = new THREE.Group(); scene.add(place);
const ice = canvasTex(1024, 512, (g, w, h) => {
  g.fillStyle = "#79bfe6"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? "205,238,255" : "70,150,205"},.22)`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, rnd(20, 80), rnd(15, 60), rnd(0, 3), 0, 7); g.fill(); }
  g.strokeStyle = "rgba(255,255,255,.75)"; for (let i = 0; i < 26; i++) { let x = Math.random() * w, y = Math.random() * h; g.lineWidth = rnd(1, 4); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x += rnd(-40, 40), y += rnd(-45, 45)); g.stroke(); }
}, true); ice.repeat.set(10, 1);
function build() {
  scene.remove(place); place = new THREE.Group(); scene.add(place);
  const field = new THREE.Group(); if (!tall) field.rotation.y = -Math.PI / 2; place.add(field);        // drawn as (v, u), turned when wide
  for (const s of [-1, 1]) {
    add(field, G.box, snowM, 0, -0.5, s * (BANK - 0.35 + 25), 90, 1, 50, false);
    for (let i = 0; i < 26; i++) add(field, G.sph, white, -13 + i * 1.04, -0.05, s * (BANK - 0.3 + Math.sin(i * 2.7) * 0.1), 0.62, 0.2 + (i % 3) * 0.03, 0.34 + (i % 4) * 0.04);     // snowy banks
    for (let i = 0; i < 15; i++) for (const k of [-1, 1]) if (Math.abs(i * 1.1) + BANK < U + 1) add(field, G.sph, white, k * (V + 0.62), 0, s * (BANK + i * 1.1), 0.36, 0.3, 0.66);          // edges of the field
    for (let i = 0; i < 9; i++) add(field, G.sph, white, -V - 0.4 + i * 1.1, 0, s * (U + 0.75), 0.66, 0.3, 0.36);
    for (const [v, u, k] of [[V + 2.2, 3, 0.62], [V + 3.4, 6.4, 0.8], [V + 5.4, 3.6, 0.9], [V + 2.3, 9.4, 0.7]]) for (const e of [-1, 1]) { if (tall && u > 6) continue; const q = prop("fir"); q.position.set(e * v, 0, s * u); q.scale.setScalar(k); q.rotation.y = v * 3 + s; if (tall) q.rotation.set(LEAN, s > 0 ? 0 : Math.PI, 0, "YXZ"); q.traverse((o) => { o.castShadow = false; }); if (tall || (e > 0 ? u > 6 : v === V + 2.2 && u < 4)) field.add(q); }
  }
  const im = new THREE.MeshStandardMaterial({ map: ice, roughness: 0.12, metalness: 0.1, envMapIntensity: 1.6 }), r = add(field, G.box, im, 0, -0.62, 0, 60, 1, BANK * 2, false);
  for (const e of [-1, 1]) for (const s of [-1, 1]) if (tall || e < 0) { const l = prop("lamp"); l.position.set(e * (V + 1.45), 0, s * (BANK + 0.6)); if (tall) l.rotation.set(LEAN, s > 0 ? 0 : Math.PI, 0, "YXZ"); else l.rotation.y = Math.PI / 2; l.scale.setScalar(0.8); field.add(l); }
  if (!tall) for (let i = -4; i <= 4; i++) {          // the houses of Pest and Buda, behind a wide field
    if (!i) continue; const g = new THREE.Group(); g.position.set(i * 5.6 - Math.sign(i) * 0.6, 0, -V - 7.5); place.add(g); const h = 7.4 + (i & 1) * 0.8;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(5.4, h), facade("facade-" + (i + 5) % 5)); f.position.set(0, h / 2, 1.02); g.add(f); add(g, G.box, M(0x6a5a78), 0, h / 2, 0, 5.4, h, 2); add(g, G.rbox, stone, 0, h, 0.1, 5.7, 0.35, 2.4, false); add(g, G.rbox, snowM, 0, h + 0.3, 0.1, 5.6, 0.4, 2.3, false);
  }
  bake(place, [r]);
}
function resize() {
  const w = innerWidth, h = innerHeight, p = h >= w; view.resize(w, h);
  if (p !== tall) { tall = p; build(); covers.forEach(dress); clearDrags(); }
  const v3 = new THREE.Vector3(), up = tall ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0), dir = tall ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, Math.sin(0.62), Math.cos(0.62)), look = new THREE.Vector3(0, 0, tall ? 0 : -1.6);
  const A = tall ? V + 0.25 : U + 0.7, B = tall ? U + 0.5 : V + 0.6, bar = 1 - 2 * 58 / h; cam.up.copy(up);
  for (let d = 16; d < 120; d += 0.5) { cam.position.copy(dir).multiplyScalar(d).add(look); cam.lookAt(look); cam.updateMatrixWorld(); if ([[-A, -B], [A, -B], [-A, B], [A, B]].every(([x, z]) => { v3.set(x, 0, z).project(cam); return Math.abs(v3.x) < 0.995 && v3.y < bar && v3.y > (tall ? -bar : -0.96); })) break; }
}

/* ------------------------------------------------------------ actors */
const models = [0, 1].map((i) => {
  const g = new THREE.Group(), hog = H3.build(THREE, i); hog.scale.setScalar(1.3); g.add(hog); scene.add(g);
  const cap = new THREE.Group(); for (const [x, y, z, s] of [[0, 1.2, 0.05, 0.34], [-0.25, 1.1, 0.12, 0.22], [0.27, 1.08, 0.1, 0.24], [0.05, 0.62, 0.42, 0.17]]) add(cap, G.sph, white, x, y, z, s, s * 0.6, s); hog.add(cap); cap.visible = false;
  const base = flat(scene, G.ring, COLOR[i], 0.03, 0.72, 0.9), goal = flat(scene, G.ring, COLOR[i], 0.035, 0.3, 0.8), dots = Array.from({ length: 9 }, (_, k) => flat(scene, G.disc, COLOR[i], 0.05, 0.17 - k * 0.011)); dots.forEach((d) => { d.renderOrder = 3; });
  return { g, hog, cap, base, goal, dots };
});
let pair = Hedgehog.load();
// sides[0] has u > 0: the bottom of a tall screen, the left of a wide one
const sides = [1, -1].map((s, i) => ({ s, i, idx: pair[i].idx, u: s * 5, v: 0, tu: null, tv: 0, aim: null, want: 0, reload: 0, stun: 0, safe: 0, pts: 0, wins: 0, throwT: 0, moving: false, el: $("side" + i), key: {}, hold: false }));
const live = new THREE.Group(); scene.add(live);
let covers = [], balls = [], bits = [];

// [kind, u, v] on one bank; the other bank is the same turned around, so it is always fair
const FIELDS = [[["fir", 3.5, -2.3], ["man", 3.1, 0.5], ["fir", 4.3, 2.6]], [["man", 3.2, -2.6], ["fir", 3.4, 0], ["man", 3.2, 2.6]], [["fir", 3, -1.2], ["fir", 3.6, 2.4], ["man", 4.9, -2.9]]];
const KIND = { fir: { r: 0.78, hp: 7, prop: "fir", k: 0.5 }, man: { r: 0.72, hp: 4, prop: "snowman", k: 0.78 } };
function dress(c) { const man = c.kind === "man"; (man ? facing : stand)(c.m, c.s); at(c.m, c.u + (tall ? c.s * (man ? -0.5 : 0.55) : 0), c.v); }
function plant(n) {
  covers.forEach((c) => live.remove(c.m)); covers = [];
  for (const s of [1, -1]) for (const [kind, u, v] of FIELDS[n % 3]) { const K = KIND[kind], m = new THREE.Group(), q = prop(K.prop); q.scale.setScalar(K.k); m.add(q); live.add(m); const c = { s, u: s * u, v: s * v, r: K.r, hp: K.hp, kind, m, shake: 0, fall: 0 }; covers.push(c); dress(c); }
}

/* -------------------------------------------------------------- state */
let state = "intro", held = null, time = 0, clock = ROUND, round = 0, wait = 0, beat = 0, golden = false, last = null;
const names = () => sides.map((q) => pair[q.i].name);
function setState(s) { state = s; document.body.classList.toggle("playing", ["count", "play", "between"].includes(s)); $("pause-btn").hidden = !document.body.classList.contains("playing"); }
function tell(q, text, ms = 1000, low = false) { const e = q.el.querySelector(".say"); e.textContent = text; e.classList.toggle("low", low); e.classList.add("show"); clearTimeout(q.sayT); q.sayT = setTimeout(() => e.classList.remove("show"), ms); }
function startMatch() {
  sfx.unlock(); sfx.click(); round = 0; last = null; sides.forEach((q) => { q.wins = 0; }); ["start", "paused", "end"].forEach((id) => { $(id).hidden = true; }); sides.forEach((q) => { q.el.hidden = false; }); startRound();
}
function startRound() {
  round++; golden = false; clock = ROUND; balls.forEach((b) => live.remove(b.m)); balls = []; plant(round - 1); clearDrags();
  sides.forEach((q) => { Object.assign(q, { u: q.s * 5.6, v: 0, tu: null, aim: null, want: 0, reload: 0, stun: 0, safe: 0, pts: 0, throwT: 0, hold: false }); tell(q, t("n.round", { n: round }), 1100); });
  wait = 3.9; beat = 4; setState("count");
}
function endRound(w) {
  const [a, b] = [sides[w], sides[1 - w]]; a.wins++; clearDrags(); sides.forEach((q) => { q.tu = null; q.aim = null; q.want = 0; }); sfx.win(); tell(a, t("n.won"), 2400); tell(b, t("n.lost"), 2400); wait = 2.8; setState("between"); last = { w, over: a.wins === 2 };
}
function endMatch() {
  const a = sides[last.w], w = store.get(WINS, [0, 0]); w[a.idx]++; store.set(WINS, w); setState("end"); sides.forEach((q) => { q.el.hidden = true; }); last.done = [sides[last.w].idx, a.wins, sides[1 - last.w].wins]; labels(); $("end").hidden = false; sfx.fanfare(); fx.burst({ y: innerHeight * 0.35 }); for (let i = 0; i < 4; i++) setTimeout(() => { if (state === "end") { fx.firework({ x: rnd(0.15, 0.85) * innerWidth, y: rnd(0.12, 0.4) * innerHeight }); sfx.boom(); } }, 500 + i * 450);
}
function pause(on) { if (on && ["count", "play", "between"].includes(state)) { held = state; clearDrags(); setState("paused"); $("paused").hidden = false; } else if (!on && state === "paused") { setState(held); $("paused").hidden = true; } }

/* -------------------------------------------------------------- rules */
function burst(u, v, y, n, color = white) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), k = rnd(0.8, 3.4), r = rnd(0.06, 0.15), m = add(live, G.low, color, 0, 0, 0, r, r, r, false); at(m, u, v, y); bits.push({ m, x: Math.cos(a) * k, y: rnd(1.5, 4.5), z: Math.sin(a) * k, life: rnd(0.4, 0.75), max: r }); } }
const angle = (q, du, dv) => { if (du * q.s > 0) { du = -du; dv = -dv; } return clamp(Math.atan2(dv, Math.abs(du)), -1.05, 1.05); };        // pulling back, like a slingshot, works too
function fire(q) {
  const a = q.aim ?? 0, du = -q.s * Math.cos(a), dv = Math.sin(a), m = add(live, G.sph, white, 0, 0, 0, 0.27, 0.27, 0.27);
  balls.push({ q, u: q.u + du * 0.5, v: q.v + dv * 0.5, du, dv, m, far: 0 }); q.reload = RELOAD; q.want = 0; q.throwT = 0.28; q.aim = null; sfx.whoosh();
}
const release = (q) => { if (q.aim != null && state === "play") q.want = 0.5; else q.aim = null; };
function step(dt) {
  if (state === "count") {
    wait -= dt; const n = Math.ceil(wait - 0.0001); if (n < beat && n <= 3) { beat = n; if (n > 0) { sides.forEach((q) => tell(q, String(n), 700)); sfx.click(); } }
    if (wait <= 0) { setState("play"); sides.forEach((q) => tell(q, t("n.go"), 700, true)); sfx.good(); } return;
  }
  if (state === "between") { wait -= dt; fly(dt, false); if (wait <= 0) { if (last.over) endMatch(); else startRound(); } return; }
  if (state !== "play") return;
  if (!golden) { const s = Math.ceil(clock); clock = Math.max(0, clock - dt); if (Math.ceil(clock) < s && clock < 5 && clock > 0) sfx.click(); }
  for (const q of sides) {
    q.reload -= dt; q.stun -= dt; q.safe -= dt; q.throwT -= dt; q.moving = false; if (q.stun > 0) continue;
    if (q.want > 0) { q.want -= dt; if (q.reload <= 0) fire(q); else if (q.want <= 0) q.aim = null; }
    // walking: the keys, or towards the last tap
    const k = q.key, sx = (k.r || 0) - (k.l || 0), sy = (k.d || 0) - (k.u || 0); let du = tall ? sy : -sx, dv = tall ? sx : sy;
    if (q.hold) { q.aim = clamp((q.aim ?? 0) + dv * 1.5 * dt, -1.05, 1.05); du = dv = 0; }
    if (du || dv) q.tu = null; else if (q.tu != null && !q.hold) { du = q.tu - q.u; dv = q.tv - q.v; if (Math.hypot(du, dv) < 0.12) { q.tu = null; du = dv = 0; } }
    const d = Math.hypot(du, dv); if (d) {
      const go = Math.min(SPEED * dt, q.tu != null ? d : 9), pu = q.u, pv = q.v; q.u += du / d * go; q.v += dv / d * go;
      for (const c of covers) if (!c.fall) { const x = q.u - c.u, z = q.v - c.v, h = Math.hypot(x, z) || 0.01, R = c.r + 0.42; if (h < R) { let nx = x / h, nz = z / h; if (Math.abs(nx * dv - nz * du) / d < 0.15) { const side = nx * dv - nz * du < 0 ? -1 : 1, ox = nx; nx += -nz * 0.12 * side; nz += ox * 0.12 * side; const n = Math.hypot(nx, nz); nx /= n; nz /= n; } q.u = c.u + nx * R; q.v = c.v + nz * R; } }      // slide around
      q.u = q.s * clamp(q.u * q.s, BANK + 0.5, U); q.v = clamp(q.v, -V + 0.3, V - 0.3); const m = Math.hypot(q.u - pu, q.v - pv); q.moving = m > go * 0.15; q.stuck = q.moving ? 0 : (q.stuck || 0) + dt; if (q.stuck > 0.3) { q.tu = null; q.stuck = 0; } models[q.idx].hog.userData.walk += m;
    }
  }
  fly(dt, true);
  if (state === "play" && clock <= 0 && !golden) { const d = sides[0].pts - sides[1].pts; if (d) endRound(d > 0 ? 0 : 1); else { golden = true; sfx.shimmer(); covers.forEach((c) => { if (!c.fall) c.fall = 0.01; }); sides.forEach((q) => tell(q, t("n.gold"), 1800, true)); } }
}
function fly(dt, live_) {
  balls = balls.filter((b) => {
    const n = Math.max(1, Math.ceil(BALL * dt / 0.2)), foe = sides[1 - b.q.i]; let done = false;
    for (let i = 0; i < n && !done; i++) {
      const s = BALL * dt / n; b.u += b.du * s; b.v += b.dv * s; b.far += s;
      for (const c of covers) if (c.s === foe.s && !c.fall && Math.hypot(b.u - c.u, b.v - c.v) < c.r + 0.15) { done = true; burst(b.u, b.v, 0.8, 10); c.shake = 0.35; sfx.plop(); if (live_ && --c.hp <= 0) { c.fall = 0.01; burst(c.u, c.v, 0.6, 22); sfx.boom(); } break; }
      if (!done && Math.hypot(b.u - foe.u, b.v - foe.v) < HIT_R) {
        done = true; burst(b.u, b.v, 0.8, 16);
        if (live_ && foe.safe <= 0 && state === "play") { b.q.pts++; foe.stun = 0.75; foe.safe = 1.7; foe.tu = null; foe.aim = null; foe.want = 0; foe.hold = false; sfx.bonk(); tell(foe, t("n.ouch"), 700, true); if (golden) endRound(b.q.i); else tell(b.q, t("n.hit"), 700, true); }
      }
      if (!done && (Math.abs(b.v) > V + 0.5 || Math.abs(b.u) > U + 0.7)) { done = true; burst(b.u, b.v, 0.2, 7); }
    }
    if (done) { live.remove(b.m); return false; }
    at(b.m, b.u, b.v, 0.75 + Math.sin(Math.min(1, b.far / 11) * Math.PI) * 0.9); return true;
  });
}

/* -------------------------------------------------------------- input */
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), nd = new THREE.Vector2(), drags = new Map();
function toField(e) { nd.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(nd, cam); if (!ray.ray.intersectPlane(plane, hit)) return null; return tall ? { u: hit.z, v: hit.x } : { u: -hit.x, v: hit.z }; }
function clearDrags() { drags.clear(); sides.forEach((q) => { q.aim = null; q.hold = false; q.key = {}; }); }
canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); const f = toField(e); if (!f || state !== "play") return; const q = sides[f.u > 0 ? 0 : 1]; drags.set(e.pointerId, { q, f, x: e.clientX, y: e.clientY, aim: false }); try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* */ } });
canvas.addEventListener("pointermove", (e) => { const d = drags.get(e.pointerId); if (!d || state !== "play") return; const far = Math.hypot(e.clientX - d.x, e.clientY - d.y); if (far > 16) d.aim = true; if (!d.aim || d.q.stun > 0) return; const f = toField(e); if (f && far > 8) { d.q.aim = d.a = angle(d.q, f.u - d.f.u, f.v - d.f.v); d.q.want = 0; } });
canvas.addEventListener("pointerup", (e) => {
  const d = drags.get(e.pointerId); if (!d) return; drags.delete(e.pointerId); if (state !== "play") return; const q = d.q;
  if (d.aim) { if (d.a != null && q.stun <= 0) { q.aim = d.a; release(q); } } else { q.tu = q.s * clamp(d.f.u * q.s, BANK + 0.5, U); q.tv = clamp(d.f.v, -V + 0.3, V - 0.3); q.stuck = 0; }
});
canvas.addEventListener("pointercancel", (e) => { const d = drags.get(e.pointerId); if (d) { drags.delete(e.pointerId); d.q.aim = null; } });
const KEYS = { KeyA: [0, "l"], KeyD: [0, "r"], KeyW: [0, "u"], KeyS: [0, "d"], Space: [0, "fire"], ArrowLeft: [1, "l"], ArrowRight: [1, "r"], ArrowUp: [1, "u"], ArrowDown: [1, "d"], Enter: [1, "fire"], NumpadEnter: [1, "fire"] };
addEventListener("keydown", (e) => {
  if (e.code === "Escape" || e.code === "KeyP") { if (!window.Jam.paused) pause(state !== "paused"); return; }
  const k = KEYS[e.code]; if (!k || !document.body.classList.contains("playing")) return; e.preventDefault(); const q = sides[k[0]];
  if (k[1] !== "fire") q.key[k[1]] = 1; else if (!e.repeat && state === "play" && q.stun <= 0) { q.hold = true; q.want = 0; const f = sides[1 - q.i]; q.aim = angle(q, f.u - q.u, f.v - q.v); }
});
addEventListener("keyup", (e) => { const k = KEYS[e.code]; if (!k) return; const q = sides[k[0]]; if (k[1] !== "fire") q.key[k[1]] = 0; else if (q.hold) { q.hold = false; release(q); } });
addEventListener("blur", clearDrags);
["gesturestart", "dblclick", "contextmenu"].forEach((n) => document.addEventListener(n, (e) => e.preventDefault()));
$("start-btn").addEventListener("click", startMatch); $("again-btn").addEventListener("click", startMatch); $("pause-btn").addEventListener("click", (e) => { e.currentTarget.blur(); pause(true); }); $("resume-btn").addEventListener("click", (e) => { e.currentTarget.blur(); pause(false); });
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(true); });
document.addEventListener("langchange", labels);
document.addEventListener("playerchange", () => { pair = Hedgehog.load(); sides.forEach((q) => { q.idx = pair[q.i].idx; }); labels(); });

/* --------------------------------------------------------------- text */
const pics = (a, b) => Hedgehog.svg(pair[0], { pose: a, label: false }) + Hedgehog.svg(pair[1], { pose: b, flip: true, label: false });
function labels() {
  const [a, b] = names(); document.title = `${t("n.title")} · ${I18n.lang === "pt" ? "Ouriços em Budapeste" : "Hedgehogs in Budapest"}`;
  $("story").textContent = t("n.story", { a, b }); document.querySelector(".keys").textContent = t("n.keys", { a, b }); const w = store.get(WINS, null); $("tally").textContent = w ? t("n.tally", { x: w[0], y: w[1] }) : "";
  $("start-duo").innerHTML = pics("happy", "happy"); sides.forEach((q) => { q.el.querySelector(".who").textContent = pair[q.i].name; q.el.style.setProperty("--c", "#" + COLOR[q.idx].toString(16)); });
  if (last && last.done) { const [i, x, y] = last.done, n = (k) => Hedgehog.DEFAULTS[k].name; $("end-h").textContent = t("n.endH", { a: n(i) }); $("end-text").textContent = t("n.endT", { a: n(i), b: n(1 - i), x, y }); $("end-duo").innerHTML = pics(pair[0].idx === i ? "happy" : "sad", pair[1].idx === i ? "happy" : "sad"); }
}

/* --------------------------------------------------------------- loop */
const soft = canvasTex(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, "#fff"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
const flakes = (() => { const n = 170, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([rnd(-11, 11), rnd(0, 10), rnd(-11, 11)], i * 3); const m = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(a, 3)), new THREE.PointsMaterial({ map: soft, size: 0.17, color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false })); m.frustumCulled = false; scene.add(m); return m; })();
let hud = "";
function draw(dt) {
  const p = flakes.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) - dt * (1 + (i % 5) * 0.2); if (y < 0) y += 10; p.setY(i, y); } p.needsUpdate = true;
  for (const q of sides) {
    const m = models[q.idx], { g, hog } = m, busy = state === "play" || state === "count"; let pose = "stand";
    if (state === "between" || state === "end") pose = last && last.w === q.i ? "happy" : "sad"; else if (q.stun > 0) pose = "sad"; else if (q.aim != null || q.throwT > 0) pose = "jump"; else if (q.moving && busy) pose = "walk";
    facing(g, q.s); at(g, q.u - (tall ? q.s * 0.2 : 0), q.v, tall ? 0.12 : 0); const a = q.aim ?? 0;
    hog.rotation.y = -a * 0.8 * q.s; hog.rotation.x = q.throwT > 0 ? 0.4 * Math.sin(q.throwT / 0.28 * Math.PI) : 0; if (q.stun > 0) g.position.x += Math.sin(time * 48) * 0.06;
    g.visible = !(q.safe > 0 && q.stun <= 0 && Math.sin(time * 26) > 0.35); m.cap.visible = q.stun > 0 && state === "play"; H3.pose(hog, pose, time + q.i * 1.7);
    at(m.base, q.u, q.v, 0.03); m.goal.visible = q.tu != null && state === "play"; if (m.goal.visible) { at(m.goal, q.tu, q.tv, 0.035); m.goal.scale.setScalar(0.3 + Math.sin(time * 9) * 0.05); }
    const show = q.aim != null && state === "play"; m.dots.forEach((d, k) => { d.visible = show; if (show) { const r = 1 + k * 0.5 + (time * 1.6 % 0.5); at(d, q.u - q.s * Math.cos(a) * r, q.v + Math.sin(a) * r, 0.06); } });
  }
  for (const c of covers) { if (c.shake > 0) c.shake -= dt; const q = c.m.children[0]; q.rotation.z = c.shake > 0 ? Math.sin(time * 40) * c.shake * 0.3 : 0; if (c.fall && c.fall < 1) { c.fall = Math.min(1, c.fall + dt * 3.2); c.m.scale.set(1 + c.fall * 0.3, Math.max(0.01, 1 - c.fall), 1 + c.fall * 0.3); if (c.fall === 1) c.m.visible = false; } }
  bits = bits.filter((b) => { b.life -= dt; b.y -= 11 * dt; b.m.position.x += b.x * dt; b.m.position.y += b.y * dt; b.m.position.z += b.z * dt; b.m.scale.setScalar(Math.max(0.01, Math.min(1, b.life * 3) * b.max)); if (b.life <= 0) { live.remove(b.m); return false; } return true; });
  const s = golden ? "⭐" : String(Math.ceil(clock)), k = [s, ...sides.flatMap((q) => [q.pts, q.wins])].join("|");
  if (k !== hud) { hud = k; sides.forEach((q) => { q.el.querySelector(".pts").textContent = q.pts; q.el.querySelector(".clock").textContent = s; q.el.querySelector(".bar").classList.toggle("late", clock <= 10); [...q.el.querySelectorAll(".pips i")].forEach((e, n) => e.classList.toggle("on", n < q.wins)); }); }
  view.render(dt);
}
resize(); plant(0); addEventListener("resize", resize); labels();
if (/debug/.test(location.search)) window.__snow = { sides, step: (dt) => { time += dt; step(dt); }, draw: () => draw(0.016), balls: () => balls, covers: () => covers, K: { U, V, BANK, BALL }, throw: (i, a) => { const q = sides[i]; if (state === "play" && q.stun <= 0) { q.aim = clamp(a, -1.05, 1.05); release(q); } }, walk: (i, u, v) => { sides[i].tu = u; sides[i].tv = v; }, screen: (u, v) => { const o = new THREE.Object3D(); at(o, u, v); const p = o.position.project(cam); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; }, info: () => ({ state, round, clock: +clock.toFixed(1), golden, pts: sides.map((q) => q.pts), wins: sides.map((q) => q.wins), covers: covers.filter((c) => !c.fall).length, calls: view.renderer.info.render.calls, tris: view.renderer.info.render.triangles, tier: view.tier }) };
let prev = performance.now();
requestAnimationFrame(function frame(now) { requestAnimationFrame(frame); const dt = Math.min(0.05, Math.max(0, (now - prev) / 1000)); prev = now; if (state === "paused" || window.Jam.paused) return; time += dt; step(dt); draw(dt); });
