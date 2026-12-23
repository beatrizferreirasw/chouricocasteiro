/* ==========================================================================
   Zoo Café — find the animals hiding in the café and bring each guest the one
   they ask for. The guests ask in Hungarian; regulars don't translate.
   75 seconds. Tapping an animal takes it to the guest who wants it.
   ========================================================================== */
(function () {
  "use strict";
  const { sfx, fx, store } = Jam, { t, pick } = I18n;
  const $ = (id) => document.getElementById(id), IMG = "../assets/img/zoocafe/", V = (document.currentScript.src.match(/\?.*$/) || [""])[0];
  const pair = Hedgehog.load(), reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ROUND = 75, rnd = (a, b) => a + Math.random() * (b - a), any = (a) => a[Math.floor(Math.random() * a.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  I18n.add({
    "zc.time": { pt: "Tempo", en: "Time" }, "zc.love": { pt: "Mimos", en: "Cuddles" }, "zc.combo": { pt: "Seguidos", en: "Streak" }, "zc.best": { pt: "Recorde", en: "Best" },
    "zc.intro": { pt: "No Zoo Café, os animais vêm à mesa! Mas hoje esconderam-se todos, e os clientes estão à espera de mimos.", en: "At the Zoo Café the animals come to your table! But today they are all hiding, and the guests are waiting for cuddles." },
    "zc.step1": { pt: "👀 Vê que animal cada cliente pede, <b>em húngaro</b>.", en: "👀 See which animal each guest asks for, <b>in Hungarian</b>." },
    "zc.step2": { pt: "👆 <b>Toca no animal</b> quando ele espreitar: vai logo para a mesa certa.", en: "👆 <b>Tap the animal</b> when it peeks out: it goes straight to the right table." },
    "zc.step3": { pt: "🎓 Os clientes com <b>?</b> não traduzem, mas valem a dobrar.", en: "🎓 Guests with a <b>?</b> don't translate, but are worth double." },
    "zc.step4": { pt: "🍰 Um animal com bolo é um <b>ladrão</b>: apanha-o! E o camaleão disfarça-se…", en: "🍰 An animal with a cake is a <b>thief</b>: catch it! And the chameleon blends in…" },
    "zc.open": { pt: "Abrir o café", en: "Open the café" },
    "zc.wrong": { pt: "Ninguém pediu!", en: "Nobody asked!" }, "zc.cake": { pt: "Bolo salvo! +15", en: "Cake saved! +15" }, "zc.stolen": { pt: "Lá se foi o bolo… −10", en: "There goes the cake… −10" },
    "zc.end3": { pt: "Csodás! Que ternura!", en: "Csodás! So sweet!" }, "zc.end2": { pt: "Que dia bem passado!", en: "What a lovely day!" }, "zc.end1": { pt: "Os bichos ganharam…", en: "The animals won…" },
    "zc.endText": { pt: "{a} e {b} levaram {n} animais à mesa e ganharam {s} mimos. {m} clientes foram-se embora.", en: "{a} and {b} brought {n} animals to the tables and earned {s} cuddles. {m} guests left." },
    "zc.fact": { pt: "No Zoo Café a sério são os tratadores que levam os animais à mesa. Desinfetem as mãos e façam festinhas devagar!", en: "At the real Zoo Café the keepers bring the animals to your table. Clean your hands and pet them gently!" },
  });

  // hu = Hungarian name; stay = seconds it peeks out
  const PETS = {
    bunny: { hu: "nyuszi", name: { pt: "coelho", en: "bunny" }, stay: 1.5 },
    guinea: { hu: "tengeri\u00admalac", name: { pt: "porquinho-da-índia", en: "guinea pig" }, stay: 2.1 },
    cat: { hu: "macska", name: { pt: "gato", en: "cat" }, stay: 1.7 },
    parrot: { hu: "papagáj", name: { pt: "papagaio", en: "parrot" }, stay: 1.7 },
    snake: { hu: "kígyó", name: { pt: "cobra", en: "snake" }, stay: 2.2 },
    turtle: { hu: "teknős", name: { pt: "tartaruga", en: "turtle" }, stay: 3.4, slow: true },
    chameleon: { hu: "kaméleon", name: { pt: "camaleão", en: "chameleon" }, stay: 3.0, camo: true },
  };
  const KEYS = Object.keys(PETS), src = (k) => `${IMG}${k}.webp${V}`;
  // where the front edge of each hiding place is, in % of the picture (printed by tools/cafe.py), and its width
  const SPOTS = [
    [20.5, 34.9, 23], [69.5, 15.3, 19, 1], [86, 37.8, 19, 1], [12.8, 65, 22], [36.5, 65, 22], [67.5, 67.6, 21], [88.3, 67.6, 21], [50.2, 88.2, 18],
  ];
  const FACES = ["👩", "👨", "👵", "👴", "🧒", "👧", "👱‍♀️", "👨‍🦰", "👩‍🦱", "🧔", "👩‍🦰", "👦"];

  const spots = SPOTS.map(([x, y, w, round]) => {
    const el = document.createElement("button"); el.type = "button"; el.className = "spot" + (round ? " round" : ""); el.style.cssText = `left:${x}%;top:${y}%;width:${w}%`; el.tabIndex = -1;
    el.innerHTML = `<img alt="" draggable="false"><span class="loot" aria-hidden="true">🍰</span>`; $("spots").appendChild(el);
    const s = { el, img: el.firstChild, pet: null, left: 0, rest: 0, thief: false };
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); tap(s); }); el.addEventListener("click", (e) => { if (e.detail === 0) tap(s); });
    return s;
  });
  const guests = [0, 1, 2].map(() => {
    const el = document.createElement("div"); el.className = "guest empty";
    el.innerHTML = `<div class="ask"></div><div class="gface" aria-hidden="true"></div><img class="table" alt="" src="${IMG}table.webp${V}"><img class="lap" alt="">`;
    $("guests").appendChild(el); return { el, want: null, left: 0, total: 1, wait: 0 };
  });

  let state = "intro", clock = 0, score = 0, combo = 0, served = 0, missed = 0, nextPeek = 0, seen = new Set(), last = 0, lastSec = 0;
  const heat = () => clamp(clock / ROUND, 0, 1);                       // 0 → 1: the café gets busier

  function staff(pose) {
    [0, 1].forEach((i) => { $("staff-" + i).innerHTML = Hedgehog.svg(pair[i], { pose, flip: i === 1, label: false }); });
    clearTimeout(staff.t); if (pose !== "stand") staff.t = setTimeout(() => staff("stand"), 1300);
  }
  function pop(el) { el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); }
  function hud() {
    const left = Math.max(0, Math.ceil(ROUND - clock)), b = store.get("zoocafe-best", null); $("time").textContent = left; $("time").classList.toggle("low", state === "play" && left <= 10);
    $("score").textContent = score; $("combo").textContent = combo > 1 ? "×" + combo : "—"; $("best").textContent = b == null ? "—" : b;
  }
  function add(n) { score = Math.max(0, score + n); hud(); pop($("score")); }
  const mid = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; };
  function float(el, text, color) {
    const [x, y] = mid(el), f = document.createElement("div"); f.className = "float"; f.textContent = text; if (color) f.style.color = color;
    document.body.appendChild(f); f.style.left = clamp(x, f.offsetWidth / 2 + 6, innerWidth - f.offsetWidth / 2 - 6) + "px"; f.style.top = y + "px";
    f.animate([{ transform: "scale(.6)", opacity: 0 }, { transform: "translateY(-14px) scale(1.1)", opacity: 1, offset: .25 }, { transform: "translateY(-52px)", opacity: 0 }], { duration: 1100, easing: "ease-out" }).onfinish = () => f.remove();
  }

  /* ---------------------------------------------------------- guests */
  function askHTML(g) {
    const p = PETS[g.want];
    return (g.quiz ? `<span class="q" aria-hidden="true">?</span><div><b lang="hu">${p.hu}</b><small>🎓 ×2</small></div>` : `<img alt="" src="${src(g.want)}"><div><b lang="hu">${p.hu}</b><small>${pick(p.name)}</small></div>`) + `<div class="patience"><i></i></div>`;
  }
  function seat(g) {
    const taken = guests.map((q) => q.want), face = any(FACES.filter((f) => !guests.some((q) => q.face === f)));
    const fresh = KEYS.filter((k) => !seen.has(k) && !taken.includes(k)), pool = fresh.length && Math.random() < .6 ? fresh : KEYS.filter((k) => !taken.includes(k) && k !== g.prev);
    g.want = g.prev = any(pool); g.quiz = seen.has(g.want) && clock > 18 && Math.random() < .4; seen.add(g.want); g.face = face; g.total = g.left = 14 - 5.5 * heat() + (g.quiz ? 2 : 0);
    g.el.querySelector(".gface").textContent = face; g.el.querySelector(".ask").innerHTML = askHTML(g); g.el.className = "guest in"; g.bar = g.el.querySelector(".patience i"); sfx.click();
  }
  function leave(g, mood, wait) { g.want = null; g.el.className = "guest " + mood; g.wait = wait; }
  function serve(g, s) {
    const k = s.pet, bonus = Math.round(10 * g.left / g.total); combo++; served++; const n = (10 + bonus + Math.min(10, (combo - 1) * 2)) * (g.quiz ? 2 : 1), lap = g.el.querySelector(".lap"), [x0, y0, w0] = mid(s.el), [x1, y1] = mid(lap);
    lap.src = src(k); leave(g, "wait", 2.1); add(n);
    const land = () => { if (state !== "play" || g.want) return; g.el.className = "guest joy"; float(g.el, `+${n} ❤️`); fx.burst({ x: x1, y: y1, count: 12, power: 5, shapes: ["star"] }); sfx.good(); };
    hide(s, true); sfx.flip(); if (combo > 0 && combo % 5 === 0) sfx.shimmer(); staff("happy");
    if (reduced) return land();
    const im = new Image(); im.src = src(k); im.className = "fly"; im.style.width = w0 + "px"; document.body.appendChild(im);
    im.animate([{ transform: `translate(${x0 - w0 / 2}px,${y0 - w0 / 2}px) scale(1)` }, { transform: `translate(${(x0 + x1) / 2 - w0 / 2}px,${Math.min(y0, y1) - w0 * .9}px) scale(1.15) rotate(-8deg)`, offset: .45 }, { transform: `translate(${x1 - w0 / 2}px,${y1 - w0 / 2}px) scale(${62 / w0})` }], { duration: 480, easing: "ease-in-out" }).onfinish = () => { im.remove(); land(); };
  }

  /* --------------------------------------------------------- animals */
  function peek() {
    const free = spots.filter((s) => !s.pet && s.rest <= 0), out = spots.filter((s) => s.pet).map((s) => s.pet); if (!free.length || out.length >= 3 + Math.round(2 * heat())) return;
    const need = guests.filter((g) => g.want && !out.includes(g.want)).map((g) => g.want), others = KEYS.filter((k) => !out.includes(k)), k = need.length && Math.random() < .62 ? any(need) : any(others), s = any(free), p = PETS[k];
    s.pet = k; s.thief = clock > 12 && !guests.some((g) => g.want === k) && !spots.some((q) => q.thief) && Math.random() < .22; s.left = p.stay * (1.12 - .32 * heat()) + (s.thief ? .3 : 0) + .25;
    s.img.src = src(k); s.el.setAttribute("aria-label", `${p.hu}, ${pick(p.name)}`); s.el.tabIndex = 0; void s.el.offsetWidth; s.el.classList.remove("no"); s.el.classList.add("up", "wig"); s.el.classList.toggle("slow", !!p.slow); s.el.classList.toggle("camo", !!p.camo); s.el.classList.toggle("thief", s.thief);
  }
  function hide(s, now) {
    s.pet = null; s.thief = false; s.rest = .5; s.el.tabIndex = -1; s.el.classList.remove("up", "wig", "thief", "no");
    if (now) { s.img.style.transition = "none"; void s.img.offsetWidth; requestAnimationFrame(() => { s.img.style.transition = ""; }); }
  }
  function tap(s) {
    if (state !== "play" || !s.pet || window.Jam.paused) return;
    if (s.thief) { add(15); float(s.el, t("zc.cake"), "#ffd56b"); sfx.coin(); hide(s); return; }
    const g = guests.filter((q) => q.want === s.pet).sort((a, b) => a.left - b.left)[0];
    if (g) return serve(g, s);
    if (s.el.classList.contains("no")) return;
    combo = 0; hud(); sfx.bad(); float(s.el, t("zc.wrong"), "#ffb0a0"); s.el.classList.remove("wig"); s.el.classList.add("no"); s.left = Math.min(s.left, .35); guests.forEach((q) => { if (q.want) q.left -= .8; });
  }

  /* ------------------------------------------------------------ loop */
  function step(dt) {
    clock += dt; const sec = Math.ceil(ROUND - clock); if (sec !== lastSec) { lastSec = sec; hud(); if (sec <= 5 && sec > 0) sfx.click(); }
    if ((nextPeek -= dt) <= 0) { peek(); nextPeek = rnd(.45, .8) * (1.1 - .4 * heat()); }
    for (const s of spots) { if (s.pet) { if ((s.left -= dt) <= 0) { if (s.thief) { add(-10); float(s.el, t("zc.stolen"), "#ffb0a0"); sfx.whoosh(); } hide(s); } } else s.rest -= dt; }
    for (const g of guests) {
      if (g.want) { g.left -= dt; const k = clamp(g.left / g.total, 0, 1); g.bar.style.transform = `scaleX(${k})`; g.bar.classList.toggle("low", k < .3); if (g.left <= 0) { missed++; combo = 0; hud(); leave(g, "mad", 1.2); sfx.bad(); staff("sad"); } }
      else if ((g.wait -= dt) <= 0) seat(g);
    }
    if (clock >= ROUND) finish();
  }
  function loop(now) {
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (state === "play" && !document.hidden && !window.Jam.paused) step(dt);
    requestAnimationFrame(loop);
  }
  function start() {
    sfx.unlock(); sfx.good(); $("intro").hidden = $("end").hidden = true; state = "play"; clock = score = combo = served = missed = lastSec = 0; nextPeek = .8; seen = new Set(); spots.forEach((s) => { hide(s); s.rest = 0; }); guests.forEach((g, i) => { leave(g, "empty", .2 + i * .9); g.face = g.prev = null; }); staff("stand"); hud();
  }
  let result = null;
  function finish() {
    state = "end"; spots.forEach((s) => hide(s)); guests.forEach((g) => leave(g, "empty", 0)); const best = store.get("zoocafe-best", null), record = score > 0 && (best == null || score > best); if (record) store.set("zoocafe-best", score);
    result = { stars: served >= 26 ? 3 : served >= 13 ? 2 : 1, record }; hud(); renderEnd(); $("end").hidden = false; $("end").scrollTop = 0; if (result.stars > 1) { sfx.fanfare(); fx.burst({ y: innerHeight * .3 }); } else sfx.bad();
  }
  function renderEnd() {
    if (!result) return; const pose = result.stars > 1 ? "happy" : "sad"; $("end-duo").innerHTML = Hedgehog.svg(pair[0], { pose, label: false }) + Hedgehog.svg(pair[1], { pose, flip: true, label: false });
    $("end-h").textContent = t("zc.end" + result.stars); $("end-text").textContent = t("zc.endText", { a: pair[0].name, b: pair[1].name, n: served, s: score, m: missed }) + (result.record ? t("common.record") : "");
    $("learned").innerHTML = [...seen].map((k) => `<li><img alt="" src="${src(k)}"><span><b lang="hu">${PETS[k].hu}</b> ${pick(PETS[k].name)}</span></li>`).join("");
  }

  $("open").addEventListener("click", start); $("again").addEventListener("click", start);
  document.addEventListener("langchange", () => { document.title = "Zoo Café · " + (I18n.lang === "pt" ? "Ouriços em Budapeste" : "Hedgehogs in Budapest"); guests.forEach((g) => { if (g.want) { g.el.querySelector(".ask").innerHTML = askHTML(g); g.bar = g.el.querySelector(".patience i"); } }); renderEnd(); staff("stand"); intro(); });
  function intro() { $("intro-duo").innerHTML = Hedgehog.svg(pair[0], { pose: "happy", label: false }) + `<img alt="" src="${src("bunny")}" width="92" height="92" style="align-self:flex-end">` + Hedgehog.svg(pair[1], { flip: true, label: false }); }
  if (I18n.lang === "en") document.title = "Zoo Café · Hedgehogs in Budapest";
  KEYS.forEach((k) => { new Image().src = src(k); }); staff("stand"); intro(); hud(); requestAnimationFrame((n) => { last = n; loop(n); });
  // for testing: zoocafe/?debug
  if (/debug/.test(location.search)) window.__zoo = { step, tap, spots, guests, info: () => ({ state, clock: +clock.toFixed(1), score, combo, served, missed }) };
})();
