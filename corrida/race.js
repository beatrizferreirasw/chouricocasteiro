/* ==========================================================================
   Corrida para o Barco — a side-scrolling platformer across Budapest on
   New Year's Eve: airport → Heroes' Square → Christmas market → Chain Bridge
   → Danube bank, then onto the boat for the midnight fireworks.

   Tiles are 32 world units; world y grows DOWN (row 0 at the top, 15 rows).
   Tiles:  #  ground     B  brick       G  gift box (hit from below)
           U  used box   C  crate/obstacle (themed per section)
           =  one-way platform (jump up through it)
   ========================================================================== */
(function () {
  "use strict";
  const { sfx, store } = Jam;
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
    "r.touch": { pt: "No telemóvel: setas à esquerda, saltar à direita.", en: "On a phone: arrows on the left, jump on the right." },
    "r.start": { pt: "▶ Correr!", en: "▶ Run!" },
    "r.go": { pt: "Já!", en: "Go!" },
    "r.pause": { pt: "Pausa", en: "Pause" }, "r.paused": { pt: "Pausa", en: "Paused" },
    "r.pausedP": { pt: "O relógio também parou.", en: "The clock stopped too." },
    "r.resume": { pt: "▶ Continuar", en: "▶ Continue" },
    "r.left": { pt: "Esquerda", en: "Left" }, "r.right": { pt: "Direita", en: "Right" }, "r.jump": { pt: "Saltar", en: "Jump" }, "r.jumpS": { pt: "Saltar", en: "Jump" },
    "r.best": { pt: "Recorde: {n} kürtőskalács 🥐", en: "Record: {n} chimney cakes 🥐" },
    "r.left2": { pt: "faltam {n} min", en: "{n} min to go" },
    "r.aboard": { pt: "🛥️ A bordo!", en: "🛥️ All aboard!" }, "r.justInTime": { pt: "Mesmo a tempo", en: "Just in time" },
    "r.winH": { pt: "Boldog új évet! 🎆", en: "Boldog új évet! 🎆" },
    "r.winT": { pt: "{a} e {b} apanharam o barco com {m} min {s} s de folga e {c} kürtőskalács na mão.", en: "{a} and {b} caught the boat with {m} min {s} s to spare and {c} chimney cakes in hand." },
    "r.lateH": { pt: "O barco partiu… 🥲", en: "The boat has left… 🥲" },
    "r.lateT": { pt: "Deu a meia-noite antes de chegarem ao cais. Ao menos o fogo de artifício vê-se bem daqui!", en: "Midnight struck before you reached the pier. At least the fireworks look great from here!" },
    "r.overH": { pt: "Sem energia! 😵", en: "Out of hearts! 😵" },
    "r.overT": { pt: "Os pombos de Budapeste são duros. Tentem outra vez — dica: os presentes às vezes têm lángos.", en: "Budapest pigeons are tough. Try again — tip: gift boxes sometimes hide a lángos." },
    "r.sec0": { pt: "Aeroporto Liszt Ferenc", en: "Liszt Ferenc Airport" },
    "r.sec1": { pt: "Praça dos Heróis", en: "Heroes' Square" },
    "r.sec2": { pt: "Mercado de Natal", en: "Christmas Market" },
    "r.sec3": { pt: "Ponte das Correntes", en: "Chain Bridge" },
    "r.sec4": { pt: "Margem do Danúbio", en: "Danube Bank" },
  });

  /* ------------------------------------------------------------ tuning */
  const T = 32, ROWS = 15, GROUND = 13;
  const GRAV = 1900, JUMP_V = 640, JUMP_CUT = 0.45, MAX_FALL = 900;
  const MAX_VX = 205, ACC_G = 1500, ACC_A = 1000, FRICTION = 1700;
  const COYOTE = 0.1, BUFFER = 0.13, STOMP_V = 420;
  const PW = 22, PH = 28;                    // player hitbox
  const SPR_H = 50;                          // drawn height of the hedgehog painting (world units)
  const CLOCK_START = 23 * 3600 + 50 * 60, MIDNIGHT = 24 * 3600, CLOCK_RATE = 7;
  const MAX_HEARTS = 5;
  const NEXT_YEAR = new Date().getMonth() === 0 && new Date().getDate() < 8 ? new Date().getFullYear() : new Date().getFullYear() + 1;

  const THEMES = [
    { ground: ["#6f7894", "#4a516b"], cap: "#e9f2ff", crate: "suitcase", emoji: "✈️", bricks: "#b5523b" },
    { ground: ["#b39a7a", "#8a7357"], cap: "#ffffff", crate: "stone", emoji: "🏛️", bricks: "#b5523b" },
    { ground: ["#9c7a5b", "#6e5038"], cap: "#ffffff", crate: "gift", emoji: "🎄", bricks: "#a8432f" },
    { ground: ["#8b93a7", "#5e667c"], cap: "#ffffff", crate: "stone", emoji: "🌉", bricks: "#8f4a3a" },
    { ground: ["#b8ab92", "#857a65"], cap: "#ffffff", crate: "barrel", emoji: "🏰", bricks: "#a8432f" },
  ];

  /* -------------------------------------------------------- level build */
  let grid = [], water = [], cols = 0, ents0 = [], boxes = {}, sections = [], flagCol = 0, dockCol = 0;
  function buildLevel() {
    grid = []; water = []; ents0 = []; boxes = {}; sections = [];
    let c = 0;
    const col = () => { grid[c] = Array(ROWS).fill(" "); water[c] = false; return grid[c]; };
    const flat = (n, extra = 0) => { for (let i = 0; i < n; i++) { const g2 = col(); for (let r = GROUND - extra; r < ROWS; r++) g2[r] = "#"; c++; } };
    const pit = (n, wet = false) => { for (let i = 0; i < n; i++) { col(); water[c] = wet; c++; } };
    const stairs = (n, up) => { for (let i = 0; i < n; i++) flat(1, up ? i + 1 : n - i); };
    // put/blocks/cake/enemy/crate place things relative to the cursor; call them BEFORE the flat() that creates those columns
    const pending = [];
    const later = (fn) => pending.push(fn);
    const flush = () => { while (pending.length) pending.shift()(); };
    const put = (dc, r, ch, content) => { const base = c; later(() => { const x = base + dc; if (grid[x]) { grid[x][r] = ch; if (ch === "G") boxes[x + "," + r] = content || "cake"; } }); };
    const blocks = (dc, r, str, langosAt = -1) => [...str].forEach((ch, i) => { if (ch !== " ") put(dc + i, r, ch, i === langosAt ? "langos" : "cake"); });
    const cake = (dc, r) => ents0.push({ type: "cake", x: (c + dc) * T + T / 2, y: r * T + T / 2 });
    const cakes = (dc, r, n, arc) => { for (let i = 0; i < n; i++) cake(dc + i, r - (arc && i > 0 && i < n - 1 ? 1 : 0)); };
    const enemy = (dc, type, r = GROUND - 1) => ents0.push({ type, x: (c + dc) * T + 4, y: r * T });
    const crate = (dc, h) => { for (let i = 0; i < h; i++) put(dc, GROUND - 1 - i, "C"); };
    const section = (i) => sections.push({ i, col: c });

    // 0 · Airport
    section(0);
    blocks(7, 9, "BGB"); cakes(3, 12, 3); enemy(12, "pigeon"); flat(15);
    crate(3, 2); cakes(2, 9, 3, true); flat(8);
    pit(2);
    blocks(2, 9, "GBGBG", 2); enemy(7, "pigeon"); blocks(4, 5, "G"); flat(11);
    stairs(4, true); cakes(0, 8, 2); pit(2); stairs(4, false);
    crate(4, 1); crate(5, 2); enemy(8, "pigeon"); flat(10);

    // 1 · Heroes' Square
    section(1);
    flat(5);
    blocks(1, 9, "===="); cakes(1, 8, 4); enemy(3, "pigeon"); flat(7);
    blocks(0, 10, "==="); pit(3);
    blocks(2, 9, "BBGBB"); blocks(4, 5, "G", 0); enemy(6, "snowball"); enemy(9, "pigeon"); flat(12);
    cakes(1, 9, 4); flat(6, 2);
    pit(2);
    crate(2, 3); enemy(5, "snowball"); cakes(1, 7, 2); flat(9);
    blocks(1, 9, "GGG"); enemy(4, "pigeon"); flat(6);

    // 2 · Christmas market
    section(2);
    flat(4);
    crate(1, 1); crate(5, 2); crate(9, 3); cakes(4, 8, 2); cakes(8, 7, 2); enemy(3, "snowball"); enemy(7, "snowball"); flat(12);
    pit(2);
    blocks(1, 9, "BGBGB"); blocks(1, 5, "BGBGB", 2); enemy(6, "pigeon"); flat(9);
    blocks(0, 8, "===="); cakes(0, 7, 4, true); flat(6);
    blocks(0, 9, "=="); pit(3);
    crate(2, 2); enemy(4, "snowball"); enemy(7, "pigeon"); blocks(5, 8, "G", 0); flat(10);

    // 3 · Chain Bridge (gaps over the Danube)
    section(3);
    flat(6);
    crate(1, 2); cakes(0, 9, 3); enemy(4, "pigeon"); flat(6);
    pit(3, true);
    flat(4); blocks(0, 10, "==="); cakes(0, 9, 3); pit(3, true);
    blocks(2, 9, "BGB"); enemy(5, "snowball"); flat(8);
    blocks(0, 9, "=="); pit(2, true); blocks(0, 8, "=="); pit(2, true);
    flat(3, 1); enemy(4, "pigeon"); crate(7, 2); cakes(4, 9, 3); flat(10);
    stairs(3, true); pit(3, true); stairs(3, false);
    blocks(2, 9, "GBG", 2); enemy(6, "snowball"); flat(9);

    // 4 · Danube bank → flag → dock → boat
    section(4);
    flat(6);
    crate(2, 1); crate(6, 1); enemy(4, "pigeon"); enemy(9, "snowball"); cakes(3, 8, 5, true); flat(12);
    blocks(2, 9, "BGBGB", 3); enemy(8, "pigeon"); flat(10);
    pit(2, true);
    stairs(6, true); cakes(0, 5, 2); flat(2, 6);
    pit(1, true);
    flat(4);
    flagCol = c + 1; flat(4);
    dockCol = c; pit(26, true);
    cols = c;
    flush();
  }

  /* ---------------------------------------------------------- canvas */
  const canvas = $("scene");
  const g = canvas.getContext("2d");
  let cw = 0, ch = 0, s = 1, ox = 0, oy = 0, portrait = false, viewW = 0;
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cw = innerWidth; ch = innerHeight;
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    portrait = ch > cw * 1.1;
    if (portrait) { s = cw / (12.5 * T); oy = Math.max(70, (ch - ROWS * T * s) * 0.32); }
    else { s = Math.min(ch / (ROWS * T), cw / (14 * T)); oy = ch - ROWS * T * s; }
    ox = 0; viewW = cw / s;
  }
  addEventListener("resize", resize);
  resize();
  const SX = (x) => (x - camX) * s + ox;
  const SY = (y) => y * s + oy;

  /* ------------------------------------------------------- hedgehogs */
  const pair = Hedgehog.load();
  const sprites = [{}, {}];
  const ready = Promise.all(pair.flatMap((c, i) => ["stand", "sad", "happy"].map((pose) => Hedgehog.image(c, { pose, px: 220 }).then((cv) => { sprites[i][pose] = cv; }))));

  /* ------------------------------------------------------------ state */
  let state = "intro";      // intro | count | run | paused | dying | arrive | party | late | over
  let camX = 0, clock = CLOCK_START, cakes = 0, hearts = 3, time = 0;
  let p, partner, trail = [], ents = [], parts = [], bumps = [], sparks = [], shells = [];
  let checkpoint = 2, section = -1, ending = null, partyT = 0;
  const keys = { left: false, right: false, jump: false };
  let jumpPressedAt = -1;

  function reset() {
    buildLevel();
    camX = 0; clock = CLOCK_START; cakes = 0; hearts = 3; time = 0; section = -1; checkpoint = 2; ending = null; partyT = 0;
    ents = ents0.map((e) => ({ ...e, vx: e.type === "pigeon" ? -42 : e.type === "snowball" ? -70 : 0, vy: 0, alive: true, active: false, dead: 0 }));
    parts = []; bumps = []; sparks = []; shells = []; trail = [];
    spawnAt(2);
    updateHud();
  }
  function spawnAt(colIdx) {
    p = { x: colIdx * T + 4, y: 0, vx: 0, vy: 0, ground: false, face: 1, coyote: 0, inv: 1.2, hurt: 0, walk: 0 };
    // drop onto the highest solid tile of that column
    for (let r = 0; r < ROWS; r++) if (solid(tileAt(colIdx, r))) { p.y = r * T - PH; break; }
    partner = { x: p.x - 36, y: p.y, face: 1, walk: 0 };
    trail = [];
  }

  /* ------------------------------------------------------------ tiles */
  const tileAt = (cx, r) => (cx < 0 || cx >= cols || r < 0 || r >= ROWS || !grid[cx]) ? " " : grid[cx][r];
  const solid = (c2) => c2 === "#" || c2 === "B" || c2 === "G" || c2 === "U" || c2 === "C";

  function moveBody(b, w, h, dt, onHead) {
    b.x += b.vx * dt;
    const r0 = Math.floor(b.y / T), r1 = Math.floor((b.y + h - 0.01) / T);
    if (b.vx > 0) {
      const cx = Math.floor((b.x + w) / T);
      for (let r = r0; r <= r1; r++) if (solid(tileAt(cx, r))) { b.x = cx * T - w - 0.01; b.vx = 0; b.hitWall = 1; break; }
    } else if (b.vx < 0) {
      const cx = Math.floor(b.x / T);
      if (b.x < 0) { b.x = 0; b.vx = 0; b.hitWall = -1; }
      else for (let r = r0; r <= r1; r++) if (solid(tileAt(cx, r))) { b.x = (cx + 1) * T + 0.01; b.vx = 0; b.hitWall = -1; break; }
    }
    const prevBottom = b.y + h;
    b.y += b.vy * dt;
    b.ground = false;
    const c0 = Math.floor(b.x / T), c1 = Math.floor((b.x + w - 0.01) / T);
    if (b.vy >= 0) {
      const r = Math.floor((b.y + h) / T);
      for (let cx = c0; cx <= c1; cx++) {
        const t2 = tileAt(cx, r);
        if (solid(t2) || (t2 === "=" && prevBottom <= r * T + 1)) { b.y = r * T - h; b.vy = 0; b.ground = true; break; }
      }
    } else {
      const r = Math.floor(b.y / T);
      let hit = null;
      for (let cx = c0; cx <= c1; cx++) if (solid(tileAt(cx, r))) { const mid = Math.abs((cx + 0.5) * T - (b.x + w / 2)); if (!hit || mid < hit.mid) hit = { cx, mid }; }
      if (hit) { b.y = (r + 1) * T + 0.01; b.vy = 40; if (onHead) onHead(hit.cx, r); }
    }
  }

  function headBump(cx, r) {
    const t2 = grid[cx][r];
    bumps.push({ cx, r, t: 0 });
    ents.forEach((e) => { if (e.alive && (e.type === "pigeon" || e.type === "snowball") && Math.abs(e.x + 12 - (cx + 0.5) * T) < T && Math.abs(e.y + 24 - r * T) < 10) kill(e, true); });
    if (t2 === "G") {
      grid[cx][r] = "U";
      const what = boxes[cx + "," + r];
      if (what === "langos") { ents.push({ type: "langos", x: cx * T + 2, y: r * T - 4, vy: -260, vx: 50, alive: true, active: true, rising: 0.3 }); sfx.shimmer(); }
      else getCake(cx * T + T / 2, r * T - 10, true);
    } else { sfx.bonk(); puff(cx * T + T / 2, r * T, 4, "#ffffff"); }
  }

  /* ------------------------------------------------------------ input */
  addEventListener("keydown", (e) => {
    const k = e.code;
    if (["ArrowLeft", "KeyA"].includes(k)) keys.left = true;
    else if (["ArrowRight", "KeyD"].includes(k)) keys.right = true;
    else if (["Space", "ArrowUp", "KeyW", "KeyZ", "KeyK"].includes(k)) {
      e.preventDefault();
      if (e.repeat) return;
      if (state === "intro" || !$("end").hidden) { startGame(); return; }
      pressJump();
    } else if (k === "KeyP" || k === "Escape") togglePause();
    if (k.startsWith("Arrow")) e.preventDefault();
  });
  addEventListener("keyup", (e) => {
    const k = e.code;
    if (["ArrowLeft", "KeyA"].includes(k)) keys.left = false;
    else if (["ArrowRight", "KeyD"].includes(k)) keys.right = false;
    else if (["Space", "ArrowUp", "KeyW", "KeyZ", "KeyK"].includes(k)) releaseJump();
  });
  function pressJump() { keys.jump = true; jumpPressedAt = time; }
  function releaseJump() { keys.jump = false; if (p && p.vy < -200) p.vy *= JUMP_CUT; }

  function padButton(el, down, up) {
    const ids = new Set();
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); ids.add(e.pointerId); try { el.setPointerCapture(e.pointerId); } catch (err) { /* */ } el.classList.add("on"); down(); });
    const end = (e) => { if (!ids.has(e.pointerId)) return; ids.delete(e.pointerId); if (!ids.size) { el.classList.remove("on"); up(); } };
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end); el.addEventListener("lostpointercapture", end);
    el.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  padButton($("btn-left"), () => { keys.left = true; }, () => { keys.left = false; });
  padButton($("btn-right"), () => { keys.right = true; }, () => { keys.right = false; });
  padButton($("btn-jump"), pressJump, releaseJump);
  const touchDevice = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
  document.addEventListener("gesturestart", (e) => e.preventDefault());
  document.addEventListener("dblclick", (e) => e.preventDefault());

  /* ------------------------------------------------------- game flow */
  function startGame() {
    sfx.unlock(); sfx.click();
    reset();
    ["start", "end", "paused"].forEach((id) => { $(id).hidden = true; });
    $("hud").hidden = false; $("pause-btn").hidden = false; $("pad").hidden = !touchDevice;
    state = "count";
    let n = 3;
    const step = () => {
      const c = $("count"); c.classList.remove("go", "small"); void c.offsetWidth;
      if (n > 0) { c.textContent = n; c.classList.add("go"); sfx.click(); n--; setTimeout(step, 600); }
      else { c.textContent = t("r.go"); c.classList.add("go"); sfx.good(); state = "run"; setTimeout(() => { if (c.textContent === t("r.go")) c.textContent = ""; }, 600); }
    };
    step();
  }
  function togglePause() {
    if (state === "run") { state = "paused"; $("paused").hidden = false; }
    else if (state === "paused") { state = "run"; $("paused").hidden = true; last = performance.now(); }
  }
  $("pause-btn").addEventListener("click", togglePause);
  $("resume-btn").addEventListener("click", togglePause);
  $("start-btn").addEventListener("click", startGame);
  $("again-btn").addEventListener("click", startGame);
  document.addEventListener("visibilitychange", () => { if (document.hidden && state === "run") togglePause(); });

  function renderIntro() {
    $("story").textContent = t("r.story", { a: pair[0].name, b: pair[1].name });
    const best = store.get("race-best2", null);
    $("best-line").textContent = best != null ? t("r.best", { n: best }) : "";
    if (section >= 0) $("where").textContent = t("r.sec" + section);
    if (!$("end").hidden && lastEnd) showEnd(lastEnd, true);
  }
  document.addEventListener("langchange", renderIntro);

  /* ------------------------------------------------------------- HUD */
  const fmtClock = (sec) => {
    sec = Math.floor(sec);
    if (sec >= MIDNIGHT) return "00:00";
    return `${String(Math.floor(sec / 3600)).padStart(2, "0")}:${String(Math.floor((sec % 3600) / 60)).padStart(2, "0")}`;
  };
  let hudKey = "";
  function updateHud() {
    const key = fmtClock(clock) + "|" + hearts + "|" + cakes + "|" + state;
    if (key === hudKey) return;
    hudKey = key;
    $("clock").textContent = fmtClock(clock);
    $("clock").classList.toggle("hurry", MIDNIGHT - clock < 120 && state === "run");
    $("hearts").textContent = "❤️".repeat(Math.max(0, hearts)) + "🤍".repeat(Math.max(0, 3 - hearts));
    $("hearts").setAttribute("aria-label", hearts + " ❤️");
    $("cakes").textContent = cakes;
  }
  let bannerTimer = 0;
  function banner(html, ms = 2000) {
    const b = $("banner"); b.innerHTML = html; b.classList.add("show");
    clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.remove("show"), ms);
  }

  /* ---------------------------------------------------------- effects */
  function puff(x, y, n = 6, color = "rgba(255,255,255,.9)") {
    for (let i = 0; i < n; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 160, life: 0.5 + Math.random() * 0.3, r: 3 + Math.random() * 3, color });
  }
  function floatText(text, x, y, color = "#f2c14e") { parts.push({ text, x, y, vx: 0, vy: -60, life: 1, color, grav: 0 }); }
  function getCake(x, y, popped) {
    cakes++; sfx.coin(); floatText("+1", x, y - 10);
    if (popped) parts.push({ cake: true, x, y, vx: 0, vy: -320, life: 0.55, grav: 900 });
  }
  function kill(e, flip) {
    e.alive = false; e.dead = flip ? 2 : 0.6; e.flip = !!flip; e.vy = flip ? -300 : 0;
    sfx.bonk(); puff(e.x + 12, e.y + 20, 6, e.type === "snowball" ? "#ffffff" : "#c9ced8");
  }

  /* ------------------------------------------------------------ update */
  function update(dt) {
    time += dt;
    if (state === "run") { clock += dt * CLOCK_RATE; updatePlayer(dt); updateEnts(dt); if (clock >= MIDNIGHT && state === "run") lateEnd(); }
    else if (state === "dying") { p.vy += GRAV * dt; p.y += p.vy * dt; ending.t += dt; if (ending.t > 1.4) { state = "over"; showEnd("over"); } }
    else if (state === "arrive" || state === "party" || state === "late") updateEnding(dt);

    if (p && state !== "arrive" && state !== "party" && state !== "late") {
      const target = Math.max(0, Math.min(cols * T - viewW, p.x - viewW * (portrait ? 0.38 : 0.4)));
      camX += (target - camX) * Math.min(1, dt * 8);
    }

    parts = parts.filter((q) => (q.life -= dt) > 0);
    parts.forEach((q) => { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += (q.grav ?? 500) * dt; });
    bumps = bumps.filter((b) => (b.t += dt) < 0.2);
    updateFireworks(dt);
    updateHud();
  }

  function updatePlayer(dt) {
    const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const acc = p.ground ? ACC_G : ACC_A;
    if (dir) { p.vx += dir * acc * dt; p.face = dir; }
    else if (p.ground) { const f = FRICTION * dt; p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f; }
    p.vx = Math.max(-MAX_VX, Math.min(MAX_VX, p.vx));

    p.coyote = p.ground ? COYOTE : p.coyote - dt;
    if (jumpPressedAt >= 0 && time - jumpPressedAt < BUFFER && p.coyote > 0) {
      p.vy = -JUMP_V; p.coyote = 0; p.ground = false; jumpPressedAt = -1; sfx.jump();
      if (!keys.jump) p.vy *= JUMP_CUT;
    }
    p.vy = Math.min(MAX_FALL, p.vy + GRAV * dt);
    const wasGround = p.ground;
    moveBody(p, PW, PH, dt, headBump);
    if (!wasGround && p.ground) puff(p.x + PW / 2, p.y + PH, 3);
    p.walk += Math.abs(p.vx) * dt;
    if (p.inv > 0) p.inv -= dt;
    if (p.hurt > 0) p.hurt -= dt;

    if (p.y > ROWS * T + 40) { loseHeart(true); return; }

    const px0 = p.x, px1 = p.x + PW, py0 = p.y, py1 = p.y + PH;
    for (const e of ents) {
      if (!e.alive) continue;
      if (e.type === "cake") {
        if (Math.abs(e.x - (px0 + PW / 2)) < 22 && Math.abs(e.y - (py0 + PH / 2)) < 24) { e.alive = false; getCake(e.x, e.y); }
      } else if (e.type === "langos") {
        if (!e.rising && px1 > e.x && px0 < e.x + 28 && py1 > e.y && py0 < e.y + 20) {
          e.alive = false; hearts = Math.min(MAX_HEARTS, hearts + 1); sfx.fanfare(); floatText("+❤️", e.x + 14, e.y, "#ff7eb6");
        }
      } else if (e.active) {
        const ew = 26, eh = e.type === "snowball" ? 26 : 24;
        if (px1 > e.x + 2 && px0 < e.x + ew - 2 && py1 > e.y + 2 && py0 < e.y + eh) {
          if (p.vy > 60 && py1 - e.y < 16) { kill(e); p.vy = -(keys.jump ? STOMP_V * 1.35 : STOMP_V); p.y = e.y - PH; }
          else if (p.inv <= 0) { loseHeart(false, e); if (state !== "run") return; }
        }
      }
    }

    const colNow = Math.floor((p.x + PW / 2) / T);
    for (let i = sections.length - 1; i >= 0; i--) {
      if (colNow >= sections[i].col) {
        if (i !== section) {
          section = i; checkpoint = sections[i].col + 1;
          $("where").textContent = t("r.sec" + i);
          banner(`${THEMES[i].emoji} ${t("r.sec" + i)}<small>${fmtClock(clock)} · ${t("r.left2", { n: Math.max(1, Math.ceil((MIDNIGHT - clock) / 60)) })}</small>`);
        }
        break;
      }
    }
    if (colNow >= flagCol) { arrive(); return; }

    // the partner follows the leader's path a moment later
    trail.push({ t: time, x: p.x, y: p.y, face: p.face });
    while (trail.length && trail[0].t < time - 1) trail.shift();
    let tgt = trail[0];
    for (let i = trail.length - 1; i >= 0; i--) if (trail[i].t <= time - 0.28) { tgt = trail[i]; break; }
    if (tgt && Math.abs(tgt.x - p.x) > 26) { partner.walk += Math.abs(tgt.x - partner.x); partner.x = tgt.x; partner.y = tgt.y; partner.face = tgt.face; }
    else if (tgt) partner.y += (p.y - partner.y) * 0.2;
  }

  function updateEnts(dt) {
    const left = camX - 2 * T, right = camX + viewW + 3 * T;
    for (const e of ents) {
      if (e.type === "cake") continue;
      if (e.type === "langos") {
        if (!e.alive) continue;
        if (e.rising > 0) { e.rising -= dt; e.y += e.vy * dt * 0.25; if (e.rising <= 0) { e.rising = 0; e.vy = 0; } continue; }
        e.vy = Math.min(MAX_FALL, e.vy + GRAV * dt);
        e.hitWall = 0; moveBody(e, 28, 20, dt);
        if (e.hitWall) e.vx = e.hitWall > 0 ? -50 : 50;
        if (e.y > ROWS * T + 60) e.alive = false;
        continue;
      }
      if (!e.alive) { if (e.dead > 0) { e.dead -= dt; if (e.flip) { e.vy += GRAV * dt; e.y += e.vy * dt; } } continue; }
      if (!e.active) { if (e.x < right && e.x > left) e.active = true; else continue; }
      const w = 26, h = e.type === "snowball" ? 26 : 24;
      e.vy = Math.min(MAX_FALL, e.vy + GRAV * dt);
      e.hitWall = 0;
      const prevVx = e.vx;
      moveBody(e, w, h, dt);
      if (e.hitWall) e.vx = -prevVx;
      if (e.type === "pigeon" && e.ground) {
        const ahead = Math.floor((e.x + (e.vx > 0 ? w + 2 : -2)) / T), below = Math.floor((e.y + h + 4) / T);
        const tb = tileAt(ahead, below);
        if (!solid(tb) && tb !== "=") e.vx = -e.vx;
      }
      if (e.y > ROWS * T + 60) e.alive = false;
      e.anim = (e.anim || 0) + dt;
    }
  }

  function loseHeart(fell, e) {
    hearts--;
    sfx.bad();
    if (hearts <= 0) { state = "dying"; ending = { t: 0 }; p.vy = -520; p.hurt = 9; $("pad").hidden = true; return; }
    if (fell) {
      spawnAt(checkpoint);
      floatText("−❤️", p.x + PW / 2, p.y, "#ff6b7d");
      camX = Math.max(0, p.x - viewW * 0.4);
    } else {
      p.inv = 1.5; p.hurt = 0.6;
      p.vx = (e && e.x > p.x ? -1 : 1) * 220; p.vy = -300;
      floatText("−❤️", p.x + PW / 2, p.y, "#ff6b7d");
    }
  }

  /* ------------------------------------------------------------ ending */
  function arrive() {
    state = "arrive";
    ending = { t: 0, timeLeft: MIDNIGHT - clock, fromX: p.x, fromY: p.y };
    $("pad").hidden = true; $("pause-btn").hidden = true;
    keys.left = keys.right = false;
    sfx.win();
    banner(`${t("r.aboard")}<small>${t("r.justInTime")}</small>`, 2000);
  }
  function lateEnd() {
    state = "late"; ending = { t: 0 };
    $("pad").hidden = true; $("pause-btn").hidden = true;
    clock = MIDNIGHT; updateHud(); sfx.bad();
  }
  const boatX = () => (dockCol + 1) * T;
  const deckY = () => GROUND * T - 27 * 0.9 + 6;   // deck surface (matches drawFlagAndBoat)
  function updateEnding(dt) {
    ending.t += dt;
    const e = ending;
    const target = Math.max(0, Math.min(cols * T - viewW, boatX() + 6 * T - viewW * 0.45));
    camX += (target - camX) * Math.min(1, dt * 2);
    if (state === "arrive" || state === "party") {
      const k = Math.min(1, e.t / 1.6);
      const dest = boatX() + 4 * T;
      const groundY = GROUND * T - PH;
      p.x = e.fromX + (dest - e.fromX) * k; p.face = 1;
      p.y = groundY + (deckY() - PH - groundY) * k - Math.sin(k * Math.PI) * 70 - (state === "party" ? Math.abs(Math.sin(time * 6)) * 10 : 0);
      p.ground = k >= 1; if (k < 1) p.walk += 300 * dt;
      partner.x = p.x - 40; partner.y = p.y + (state === "party" ? Math.abs(Math.sin(time * 6 + 1)) * 10 - Math.abs(Math.sin(time * 6)) * 10 : 0); partner.face = 1; partner.walk = p.walk;
      if (state === "arrive" && e.t > 2 && !e.counting) { e.counting = true; countdown(10); }
      if (state === "party") { partyT += dt; if (Math.random() < dt * (partyT < 8 ? 3 : 1.5)) launchShell(); }
    } else if (state === "late") {
      if (Math.random() < dt * 2) launchShell(true);
      if (e.t > 1.2 && !e.shown) { e.shown = true; showEnd("late"); }
    }
  }
  function countdown(n) {
    const c = $("count"); c.classList.remove("go", "small"); void c.offsetWidth;
    if (n > 0) {
      c.textContent = n; c.classList.add("go"); clock = MIDNIGHT - n; $("clock").textContent = "23:59";
      sfx.click(); if (n <= 3) sfx.good();
      setTimeout(() => countdown(n - 1), 600);
    } else {
      clock = MIDNIGHT; $("clock").textContent = "00:00"; $("clock").classList.remove("hurry");
      c.innerHTML = `BÚÉK<br>${NEXT_YEAR}!`; c.classList.add("go", "small");
      state = "party"; partyT = 0; sfx.fanfare();
      for (let i = 0; i < 4; i++) setTimeout(launchShell, i * 180);
      setTimeout(() => { if (c.innerHTML.startsWith("BÚÉK")) c.textContent = ""; }, 3000);
      setTimeout(() => showEnd("win"), 3400);
    }
  }

  let lastEnd = null;
  function showEnd(kind, relabel) {
    lastEnd = kind;
    const [a, b] = pair;
    const won = kind === "win";
    $("end-art").hidden = !won;
    $("end-duo").hidden = won;
    $("end-duo").innerHTML = Hedgehog.svg(a, { pose: "sad", label: false }) + Hedgehog.svg(b, { pose: "sad", flip: true, label: false });
    if (won) {
      const left = Math.max(0, Math.round(ending.timeLeft));
      let record = false;
      if (!relabel) { const prev = store.get("race-best2", null); record = prev == null || cakes > prev; if (record) store.set("race-best2", cakes); showEnd.record = record; }
      else record = showEnd.record;
      $("end-h").textContent = t("r.winH");
      $("end-text").textContent = t("r.winT", { a: a.name, b: b.name, m: Math.floor(left / 60), s: left % 60, c: cakes }) + (record ? t("common.record") : "");
    } else if (kind === "late") { $("end-h").textContent = t("r.lateH"); $("end-text").textContent = t("r.lateT"); }
    else { $("end-h").textContent = t("r.overH"); $("end-text").textContent = t("r.overT"); }
    $("end").hidden = false;
  }

  /* --------------------------------------------------------- fireworks */
  const FW = ["#ff4d6d", "#f2c14e", "#7ad3ff", "#ffffff", "#2a9d5c", "#ff7eb6", "#c77dff"];
  function launchShell(far) {
    const top = Math.max(50, SY(0));
    shells.push({ x: cw * (0.12 + Math.random() * 0.76), y: SY(GROUND * T), vy: -(ch * 0.9), target: top + (SY(GROUND * T) - top) * (0.05 + Math.random() * 0.35), color: FW[Math.floor(Math.random() * FW.length)], far });
    sfx.whistle();
  }
  function updateFireworks(dt) {
    shells = shells.filter((sh) => {
      sh.y += sh.vy * dt; sh.vy *= 0.985;
      if (sh.y <= sh.target) {
        const n = sh.far ? 40 : 70, pow = (sh.far ? 110 : 190) * (0.8 + Math.random() * 0.5) * Math.max(0.7, s * 0.8), ring = Math.random() < 0.3;
        for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, v = pow * (ring ? 1 : 0.4 + Math.random() * 0.6); sparks.push({ x: sh.x, y: sh.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.4 + Math.random() * 0.6, color: Math.random() < 0.15 ? "#fff" : sh.color }); }
        sfx.boom(); return false;
      }
      return true;
    });
    sparks = sparks.filter((k) => (k.life -= dt) > 0);
    sparks.forEach((k) => { k.vy += 90 * dt; k.vx *= 0.985; k.vy *= 0.985; k.x += k.vx * dt; k.y += k.vy * dt; });
  }

  /* ============================================================ drawing */
  function draw() {
    g.clearRect(0, 0, cw, ch);
    drawSky();
    drawHills();
    drawFireworks();
    drawLandmarks();
    drawClouds();
    drawWater();
    drawTiles();
    drawFlagAndBoat();
    drawEnts();
    drawPlayers();
    drawParts();
    drawSnow();
    drawBelow();
  }

  function drawSky() {
    const sky = g.createLinearGradient(0, 0, 0, SY(GROUND * T));
    sky.addColorStop(0, "#0b1440"); sky.addColorStop(0.55, "#22307a"); sky.addColorStop(1, "#5b4f9a");
    g.fillStyle = sky; g.fillRect(0, 0, cw, ch);
    g.fillStyle = "#fff";
    for (let i = 0; i < 70; i++) {
      const x = ((i * 137.5 - camX * 0.03 * s) % cw + cw) % cw, y = (i * 71.3) % Math.max(60, SY(8 * T));
      g.globalAlpha = 0.35 + 0.35 * Math.sin(time * 2 + i); g.fillRect(x, y, 2, 2);
    }
    g.globalAlpha = 1;
    const mx = cw * 0.84, my = Math.max(90, SY(2.5 * T)), mr = 20 * Math.max(0.9, s);
    g.fillStyle = "rgba(255,244,214,.14)"; g.beginPath(); g.arc(mx, my, mr * 2.2, 0, 7); g.fill();
    g.fillStyle = "#fff4d6"; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill();
    g.fillStyle = "rgba(200,190,160,.35)"; g.beginPath(); g.arc(mx - mr * 0.3, my - mr * 0.2, mr * 0.22, 0, 7); g.arc(mx + mr * 0.35, my + mr * 0.3, mr * 0.16, 0, 7); g.fill();
  }

  // round snowy hills with a dark outline (cartoon platformer style)
  function drawHills() {
    const base = SY(GROUND * T);
    for (const [par, col, hmul, off] of [[0.15, "#2b3a86", 1.25, 0], [0.32, "#34509a", 0.8, 300]]) {
      const shift = camX * par, spacing = 420;
      const first = Math.floor((shift - 400) / spacing);
      for (let i = first; i < first + viewW / spacing + 4; i++) {
        const wx = i * spacing + off - shift;
        const hw = 170 + (((i * 97) % 80) + 80) % 80, hh = (90 + (((i * 53) % 70) + 70) % 70) * hmul;
        const x = wx * s, w = hw * s, h = hh * s;
        g.fillStyle = col; g.strokeStyle = "rgba(10,15,40,.55)"; g.lineWidth = 3;
        g.beginPath(); g.moveTo(x - w, base); g.bezierCurveTo(x - w, base - h * 1.2, x + w, base - h * 1.2, x + w, base); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = "rgba(255,255,255,.85)";
        g.beginPath(); g.moveTo(x - w * 0.42, base - h * 0.78); g.bezierCurveTo(x - w * 0.3, base - h * 0.94, x + w * 0.3, base - h * 0.94, x + w * 0.42, base - h * 0.78);
        g.quadraticCurveTo(x + w * 0.2, base - h * 0.66, x, base - h * 0.76); g.quadraticCurveTo(x - w * 0.2, base - h * 0.66, x - w * 0.42, base - h * 0.78); g.fill();
      }
    }
  }

  const clouds = Array.from({ length: 9 }, (_, i) => ({ x: i * 520 + (i * 131) % 200, y: 1.2 + ((i * 37) % 30) / 10, k: 0.8 + ((i * 17) % 5) / 10 }));
  function drawClouds() {
    for (const c of clouds) {
      const span = 9 * 520;
      const wx = ((c.x - camX * 0.5 - time * 8) % span + span) % span - 300;
      const x = wx * s, y = SY(c.y * T), k = c.k * s;
      g.fillStyle = "rgba(235,240,255,.92)"; g.strokeStyle = "rgba(20,28,70,.5)"; g.lineWidth = 3;
      g.beginPath(); g.arc(x, y, 22 * k, Math.PI * 0.5, Math.PI * 1.5); g.arc(x + 28 * k, y - 14 * k, 24 * k, Math.PI, Math.PI * 2); g.arc(x + 62 * k, y - 4 * k, 20 * k, Math.PI * 1.3, Math.PI * 0.5); g.closePath(); g.fill(); g.stroke();
    }
  }

  /* ---- landmarks (origin at ground, y up = negative, world units) ---- */
  const LMP = 0.3;
  let LANDMARKS = [];
  function landmarkList() {
    const mid = (i) => (sections[i].col + ((sections[i + 1] ? sections[i + 1].col : flagCol) - sections[i].col) / 2) * T;
    LANDMARKS = [
      { x: mid(0) - 700, d: tower }, { x: mid(0) + 300, d: terminal },
      { x: mid(1), d: heroes },
      { x: mid(2) - 400, d: market }, { x: mid(2) + 600, d: xmasTree },
      { x: mid(3) - 500, d: castle }, { x: mid(3) + 700, d: bridgeTower },
      { x: flagCol * T + 300, d: parliament },
    ];
  }
  function drawLandmarks() {
    const base = SY(GROUND * T) + 2;
    const cc = camX + viewW / 2;
    for (const L of LANDMARKS) {
      const sx = cw / 2 + (L.x - cc) * LMP * s;
      if (sx < -800 * s || sx > cw + 800 * s) continue;
      g.save(); g.translate(sx, base); g.scale(s * 0.8, s * 0.8); L.d(); g.restore();
    }
  }
  function windows(x0, y0, c, r, w, h, gx, gy2, lit = "rgba(255,214,120,.85)") {
    for (let i = 0; i < c; i++) for (let j = 0; j < r; j++) { g.fillStyle = (i * 7 + j * 3) % 5 ? lit : "rgba(40,50,90,.8)"; g.fillRect(x0 + i * gx, y0 + j * gy2, w, h); }
  }
  function outline() { g.strokeStyle = "rgba(10,15,40,.55)"; g.lineWidth = 4; g.stroke(); }
  function terminal() {
    g.fillStyle = "#4d5f95"; g.beginPath(); g.rect(-320, -150, 640, 150); g.fill(); outline();
    g.fillStyle = "#5e70a8"; g.beginPath(); g.moveTo(-340, -150); g.lineTo(340, -150); g.lineTo(320, -172); g.lineTo(-320, -172); g.closePath(); g.fill(); outline();
    g.fillStyle = "rgba(122,211,255,.45)"; g.fillRect(-300, -130, 600, 100);
    g.fillStyle = "#f2c14e"; g.font = "800 24px 'Baloo 2', sans-serif"; g.textAlign = "center"; g.fillText("BUDAPEST · LISZT FERENC", 0, -140);
  }
  function tower() {
    g.fillStyle = "#5e70a8"; g.beginPath(); g.rect(-16, -300, 32, 300); g.fill(); outline();
    g.fillStyle = "#4d5f95"; g.beginPath(); g.moveTo(-44, -300); g.lineTo(44, -300); g.lineTo(34, -342); g.lineTo(-34, -342); g.closePath(); g.fill(); outline();
    g.fillStyle = "rgba(122,211,255,.8)"; g.fillRect(-34, -336, 68, 22);
    g.fillStyle = Math.sin(time * 4) > 0 ? "#ff4d6d" : "#6b2030"; g.beginPath(); g.arc(0, -354, 6, 0, 7); g.fill();
  }
  function heroes() {
    for (const side of [-1, 1]) {
      g.save(); g.scale(side, 1);
      g.fillStyle = "#d9c69a"; g.beginPath(); g.rect(70, -120, 280, 120); g.fill(); outline();
      g.fillStyle = "#2c2f5c";
      for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(86 + i * 38, 0); g.lineTo(86 + i * 38, -80); g.arc(100 + i * 38, -80, 14, Math.PI, 0); g.lineTo(114 + i * 38, 0); g.fill(); }
      g.fillStyle = "#5aa07c"; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(110 + i * 76, -138, 10, 0, 7); g.fill(); }
      g.restore();
    }
    g.fillStyle = "#e4d4aa"; g.beginPath(); g.rect(-60, -30, 120, 30); g.rect(-12, -330, 24, 300); g.fill(); outline();
    g.fillStyle = "#5aa07c"; g.beginPath(); g.arc(0, -350, 11, 0, 7); g.moveTo(0, -346); g.lineTo(-34, -380); g.lineTo(-6, -352); g.moveTo(0, -346); g.lineTo(34, -380); g.lineTo(6, -352); g.fill();
  }
  function market() {
    for (let i = 0; i < 4; i++) {
      const x = i * 130 - 260;
      g.fillStyle = "#7a5638"; g.beginPath(); g.rect(x, -80, 110, 80); g.fill(); outline();
      g.fillStyle = "#b03a3a"; g.beginPath(); g.moveTo(x - 10, -80); g.lineTo(x + 55, -122); g.lineTo(x + 120, -80); g.closePath(); g.fill(); outline();
      g.fillStyle = "rgba(255,214,120,.9)"; g.fillRect(x + 10, -66, 90, 34);
      for (let k = 0; k < 6; k++) { g.fillStyle = ["#ff4d6d", "#f2c14e", "#7ad3ff", "#2a9d5c"][(k + i + Math.floor(time * 3)) % 4]; g.beginPath(); g.arc(x + 4 + k * 20, -84, 4, 0, 7); g.fill(); }
    }
  }
  function xmasTree() {
    g.fillStyle = "#3d2a1d"; g.fillRect(-12, -30, 24, 30);
    for (let i = 0; i < 4; i++) { const w = 130 - i * 26, y = -30 - i * 60; g.fillStyle = "#1f7a4d"; g.beginPath(); g.moveTo(-w, y); g.lineTo(0, y - 110); g.lineTo(w, y); g.closePath(); g.fill(); outline(); }
    for (let i = 0; i < 26; i++) { const yy = -40 - (i * 37) % 230, ww = (130 - (-30 - yy) * 0.4) * (((i * 53) % 100) / 100 - 0.5) * 1.6; g.fillStyle = ["#ff4d6d", "#f2c14e", "#7ad3ff", "#fff"][(i + Math.floor(time * 2)) % 4]; g.beginPath(); g.arc(ww, yy, 5, 0, 7); g.fill(); }
    g.fillStyle = "#f2c14e"; star(0, -300, 20);
  }
  function star(x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
  function castle() {
    g.fillStyle = "#2d3a80"; g.beginPath(); g.moveTo(-420, 0); g.quadraticCurveTo(0, -260, 420, 0); g.fill();
    g.fillStyle = "#e0cfa6"; g.beginPath(); g.rect(-200, -250, 400, 90); g.fill(); outline();
    windows(-185, -238, 12, 2, 10, 18, 32, 34);
    g.fillStyle = "#4c8a86"; g.beginPath(); g.ellipse(0, -250, 50, 56, 0, Math.PI, 0); g.fill(); outline();
  }
  function bridgeTower() {
    g.strokeStyle = "#8a8f98"; g.lineWidth = 8;
    for (const side of [-1, 1]) { g.beginPath(); g.moveTo(side * 70, -250); g.quadraticCurveTo(side * 330, -40, side * 620, -250); g.stroke(); }
    g.fillStyle = "#d9c69a"; g.beginPath(); g.rect(-80, -260, 160, 260); g.fill(); outline();
    g.fillStyle = "#1a2350"; g.beginPath(); g.moveTo(-30, 0); g.lineTo(-30, -170); g.arc(0, -170, 30, Math.PI, 0); g.lineTo(30, 0); g.fill();
  }
  function parliament() {
    const gold = g.createLinearGradient(0, -380, 0, 0); gold.addColorStop(0, "#ffe39a"); gold.addColorStop(1, "#d39d34");
    g.fillStyle = gold; g.beginPath(); g.rect(-460, -150, 920, 150); g.fill(); outline();
    g.fillStyle = "#c0533f"; g.beginPath(); g.ellipse(0, -150, 90, 150, 0, Math.PI, 0); g.fill(); outline();
    g.fillStyle = gold; g.fillRect(-6, -360, 12, 70);
    const spire = (x, h) => { g.beginPath(); g.rect(x - 9, -150 - h, 18, h); g.moveTo(x - 9, -150 - h); g.lineTo(x, -150 - h - 40); g.lineTo(x + 9, -150 - h); g.fill(); };
    [-440, -330, -220, 220, 330, 440].forEach((x, i) => spire(x, 50 + (i % 3) * 16)); spire(-130, 110); spire(130, 110);
    g.fillStyle = "rgba(60,30,0,.28)"; for (let x = -440; x < 440; x += 24) { g.fillRect(x, -130, 10, 34); g.fillRect(x, -76, 10, 34); }
  }

  /* ---- tiles ---- */
  function themeAtCol(cx) { let th = 0; for (const sct of sections) if (cx >= sct.col) th = sct.i; return THEMES[th]; }
  function drawWater() {
    const c0 = Math.max(0, Math.floor(camX / T) - 1), c1 = Math.min(cols, Math.ceil((camX + viewW) / T) + 1);
    const top = SY(GROUND * T + 10);
    const wg = g.createLinearGradient(0, top, 0, ch); wg.addColorStop(0, "#2f6fae"); wg.addColorStop(1, "#0d1d44");
    for (let cx = c0; cx < c1; cx++) {
      if (!water[cx]) continue;
      const x = SX(cx * T);
      g.fillStyle = wg; g.fillRect(x - 0.5, top, T * s + 1, ch - top);
      g.fillStyle = "rgba(255,255,255,.55)";
      g.fillRect(x, top + Math.sin(time * 3 + cx) * 3 * s, T * s * 0.5, 2.5 * s);
      g.fillStyle = "rgba(255,214,120,.35)"; g.fillRect(x + T * s * 0.3, top + (16 + (cx * 13) % 30) * s, T * s * 0.4, 2 * s);
    }
  }
  function drawTiles() {
    const c0 = Math.max(0, Math.floor(camX / T) - 1), c1 = Math.min(cols, Math.ceil((camX + viewW) / T) + 1);
    const ts = T * s;
    for (let cx = c0; cx < c1; cx++) {
      const th = themeAtCol(cx);
      for (let r = 0; r < ROWS; r++) {
        const t2 = grid[cx][r];
        if (t2 === " ") continue;
        const x = SX(cx * T);
        let y = SY(r * T);
        const bump = bumps.find((b) => b.cx === cx && b.r === r);
        if (bump) y -= Math.sin((bump.t / 0.2) * Math.PI) * 8 * s;
        if (t2 === "#") groundTile(x, y, ts, th, r === 0 || grid[cx][r - 1] === " " || grid[cx][r - 1] === "=", cx, r);
        else if (t2 === "B") brick(x, y, ts, th);
        else if (t2 === "G") giftBox(x, y, ts, cx);
        else if (t2 === "U") usedBox(x, y, ts);
        else if (t2 === "C") crateTile(x, y, ts, th, grid[cx][r - 1] !== "C");
        else if (t2 === "=") plank(x, y, ts);
      }
    }
  }
  function rectO(x, y, w, h, fill, line = "rgba(15,12,30,.8)", lw = 2) { g.fillStyle = fill; g.fillRect(x, y, w, h); g.strokeStyle = line; g.lineWidth = lw; g.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw); }
  function groundTile(x, y, ts, th, top, cx, r) {
    g.fillStyle = th.ground[1]; g.fillRect(x, y, ts + 0.5, ts + 0.5);
    g.fillStyle = th.ground[0];
    const off = (r % 2) * ts / 4;
    g.fillRect(x + 2, y + 2, ts / 2 - 3, ts / 2 - 3); g.fillRect(x + ts / 2 + 1, y + 2, ts / 2 - 3, ts / 2 - 3);
    g.fillRect(x + 2 + off, y + ts / 2 + 1, ts / 2 - 3, ts / 2 - 3); g.fillRect(x + ts / 2 + 1 + off, y + ts / 2 + 1, ts / 2 - 3 - off, ts / 2 - 3);
    g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(x + 3, y + 3, ts / 2 - 6, 2);
    if (top) {
      g.fillStyle = th.cap; g.beginPath(); g.moveTo(x, y - 3 * s); g.lineTo(x + ts, y - 3 * s); g.lineTo(x + ts, y + 6 * s);
      const d = (cx * 7) % 3;
      g.quadraticCurveTo(x + ts * 0.85, y + (11 + d) * s, x + ts * 0.7, y + 6 * s); g.quadraticCurveTo(x + ts * 0.5, y + 4 * s, x + ts * 0.3, y + 7 * s);
      g.quadraticCurveTo(x + ts * 0.15, y + (12 - d) * s, x, y + 6 * s); g.closePath(); g.fill();
      g.strokeStyle = "rgba(15,12,30,.55)"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 3 * s); g.lineTo(x + ts, y - 3 * s); g.stroke();
    }
  }
  function brick(x, y, ts, th) {
    rectO(x, y, ts, ts, th.bricks);
    g.fillStyle = "rgba(0,0,0,.35)";
    g.fillRect(x, y + ts / 2 - 1, ts, 2); g.fillRect(x + ts / 2 - 1, y, 2, ts / 2); g.fillRect(x + ts / 4, y + ts / 2, 2, ts / 2); g.fillRect(x + ts * 3 / 4, y + ts / 2, 2, ts / 2);
    g.fillStyle = "rgba(255,255,255,.2)"; g.fillRect(x + 3, y + 3, ts - 6, 2);
    g.fillStyle = "#fff"; g.fillRect(x, y - 2 * s, ts, 3 * s);
  }
  function giftBox(x, y, ts, cx) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 5 + cx);
    rectO(x, y, ts, ts, `rgb(${Math.round(232 + pulse * 20)},${Math.round(178 + pulse * 30)},${Math.round(58 + pulse * 20)})`);
    g.fillStyle = "#d7263d"; g.fillRect(x + ts * 0.42, y + 2, ts * 0.16, ts - 4); g.fillRect(x + 2, y + ts * 0.42, ts - 4, ts * 0.16);
    g.beginPath(); g.ellipse(x + ts * 0.36, y + ts * 0.2, ts * 0.14, ts * 0.09, -0.5, 0, 7); g.ellipse(x + ts * 0.64, y + ts * 0.2, ts * 0.14, ts * 0.09, 0.5, 0, 7); g.fill();
    g.fillStyle = "rgba(255,255,255,.5)"; g.fillRect(x + 4, y + 4, ts * 0.2, 3);
  }
  function usedBox(x, y, ts) {
    rectO(x, y, ts, ts, "#8a6a4a");
    g.fillStyle = "rgba(0,0,0,.35)"; [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]].forEach(([a, b]) => { g.beginPath(); g.arc(x + ts * a, y + ts * b, 2.2 * s, 0, 7); g.fill(); });
  }
  function plank(x, y, ts) {
    rectO(x, y, ts, ts * 0.34, "#a8743f");
    g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(x + ts * 0.5, y + 2, 2, ts * 0.3);
    g.fillStyle = "#fff"; g.fillRect(x, y - 2 * s, ts, 3 * s);
  }
  function crateTile(x, y, ts, th, top) {
    if (th.crate === "suitcase") {
      rectO(x + 1, y + 2, ts - 2, ts - 2, "#3f7ed6"); g.fillStyle = "rgba(0,0,0,.22)"; g.fillRect(x + ts * 0.3, y + 2, 3, ts - 4); g.fillRect(x + ts * 0.68, y + 2, 3, ts - 4);
      if (top) { g.strokeStyle = "#222"; g.lineWidth = 3; g.strokeRect(x + ts * 0.35, y - 4 * s, ts * 0.3, 7 * s); }
    } else if (th.crate === "gift") {
      rectO(x, y, ts, ts, "#2a9d5c"); g.fillStyle = "#f2c14e"; g.fillRect(x + ts * 0.44, y, ts * 0.12, ts); g.fillRect(x, y + ts * 0.44, ts, ts * 0.12);
    } else if (th.crate === "barrel") {
      g.fillStyle = "#8a5a33"; g.beginPath(); g.ellipse(x + ts / 2, y + ts / 2, ts * 0.46, ts / 2, 0, 0, 7); g.fill(); g.strokeStyle = "rgba(15,12,30,.8)"; g.lineWidth = 2; g.stroke();
      g.fillStyle = "#4d2f18"; g.fillRect(x + 2, y + ts * 0.25, ts - 4, 3); g.fillRect(x + 2, y + ts * 0.7, ts - 4, 3);
    } else {
      rectO(x, y, ts, ts, "#c9b993"); g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(x, y + ts / 2, ts, 2);
    }
    if (top) { g.fillStyle = "#fff"; g.fillRect(x + 1, y - 2 * s, ts - 2, 4 * s); }
  }

  function drawFlagAndBoat() {
    const fx = SX(flagCol * T + T / 2), fyTop = SY(4 * T), fyBot = SY(GROUND * T);
    if (fx > -100 && fx < cw + 100) {
      g.fillStyle = "#e9eef8"; g.fillRect(fx - 3 * s, fyTop, 6 * s, fyBot - fyTop);
      g.fillStyle = "#f2c14e"; g.beginPath(); g.arc(fx, fyTop, 7 * s, 0, 7); g.fill();
      const wave = Math.sin(time * 4) * 3 * s, fw = 64 * s, fh = 14 * s;
      ["#ce2939", "#ffffff", "#477050"].forEach((c, i) => {
        const y0 = fyTop + 8 * s + i * fh;
        g.fillStyle = c; g.beginPath(); g.moveTo(fx + 3 * s, y0); g.quadraticCurveTo(fx + fw / 2, y0 + wave, fx + fw, y0); g.lineTo(fx + fw, y0 + fh); g.quadraticCurveTo(fx + fw / 2, y0 + fh + wave, fx + 3 * s, y0 + fh); g.closePath(); g.fill();
      });
    }
    const bx = SX(boatX()), by = SY(GROUND * T) + 6 * s + Math.sin(time * 1.6) * 2 * s;
    if (bx > cw + 50 || bx < -700 * s) return;
    g.save(); g.translate(bx, by); g.scale(s * 0.9, s * 0.9);
    g.strokeStyle = "rgba(15,12,30,.7)"; g.lineWidth = 4;
    g.fillStyle = "#f4f4f8"; g.beginPath(); g.moveTo(-10, -30); g.lineTo(560, -30); g.lineTo(520, 30); g.lineTo(30, 30); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "#1f4e79"; g.fillRect(20, 4, 500, 10);
    g.fillStyle = "#e3e6ef"; g.beginPath(); g.rect(220, -100, 280, 70); g.fill(); g.stroke();
    g.fillStyle = "rgba(255,214,120,.95)"; for (let i = 0; i < 6; i++) g.fillRect(236 + i * 42, -88, 28, 30);
    g.fillStyle = "#1f4e79"; g.font = "800 22px 'Baloo 2', sans-serif"; g.textAlign = "center"; g.fillText("DUNA · BÚÉK", 330, -6);
    g.fillStyle = "#59627f"; g.fillRect(360, -200, 5, 100);
    for (let k = 0; k < 14; k++) { const a = k / 13; g.fillStyle = ["#ff4d6d", "#f2c14e", "#7ad3ff", "#2a9d5c"][(k + Math.floor(time * 3)) % 4]; g.beginPath(); g.arc(20 + a * 340, -36 - a * 160, 4, 0, 7); g.arc(365 + a * 180, -200 + a * 170, 4, 0, 7); g.fill(); }
    ["#ce2939", "#ffffff", "#477050"].forEach((c, i) => { g.fillStyle = c; g.fillRect(365, -200 + i * 9, 40, 9); });
    g.restore();
  }

  /* ---- entities ---- */
  function drawCake(x, y, k = 1) {
    g.save(); g.translate(x, y); g.scale(s * k, s * k); g.rotate(-0.45);
    g.fillStyle = "#c97a2a"; g.strokeStyle = "rgba(15,12,30,.7)"; g.lineWidth = 2;
    g.beginPath(); g.rect(-7, -14, 14, 28); g.fill(); g.stroke();
    g.strokeStyle = "#8a4d16"; g.lineWidth = 2; for (let k2 = -11; k2 <= 11; k2 += 6) { g.beginPath(); g.moveTo(-7, k2 + 3); g.lineTo(7, k2 - 3); g.stroke(); }
    g.fillStyle = "#fff4d0"; for (let k2 = 0; k2 < 5; k2++) g.fillRect(-5 + (k2 % 3) * 4, -11 + k2 * 5, 2, 2);
    g.restore();
  }
  function drawEnts() {
    for (const e of ents) {
      const x = SX(e.x), y = SY(e.y);
      if (x < -60 || x > cw + 60) continue;
      if (e.type === "cake") { if (e.alive) drawCake(x, SY(e.y + Math.sin(time * 4 + e.x) * 3)); continue; }
      if (e.type === "langos") {
        if (!e.alive) continue;
        g.save(); g.translate(x + 14 * s, y + 12 * s); g.scale(s, s);
        g.fillStyle = "#e3a64a"; g.strokeStyle = "rgba(15,12,30,.75)"; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, 16, 10, 0, 0, 7); g.fill(); g.stroke();
        g.fillStyle = "#fffdf3"; g.beginPath(); g.ellipse(-1, -1, 10, 6, 0, 0, 7); g.fill();
        g.fillStyle = "#ffd23f"; for (let i = 0; i < 9; i++) g.fillRect(-8 + (i * 5) % 16, -4 + (i * 3) % 7, 4, 1.5);
        g.restore(); continue;
      }
      if (!e.alive && e.dead <= 0) continue;
      g.save();
      if (!e.alive) g.globalAlpha = Math.max(0, Math.min(1, e.dead * 2));
      if (e.type === "pigeon") drawPigeon(x, y, e); else drawSnowball(x, y, e);
      g.restore();
    }
  }
  function drawPigeon(x, y, e) {
    const squash = !e.alive && !e.flip;
    g.translate(x + 13 * s, y + 24 * s); g.scale(s * (e.vx > 0 ? -1 : 1), s * (squash ? 0.35 : 1) * (e.flip ? -1 : 1));
    const step = Math.sin((e.anim || 0) * 14) * 3;
    g.strokeStyle = "#d98a2b"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-3, -4); g.lineTo(-5 + step, 0); g.moveTo(4, -4); g.lineTo(2 - step, 0); g.stroke();
    g.fillStyle = "#9aa2b4"; g.strokeStyle = "rgba(15,12,30,.8)"; g.lineWidth = 2;
    g.beginPath(); g.ellipse(2, -12, 13, 9, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = "#7c8498"; g.beginPath(); g.ellipse(6, -13, 7, 5, 0.3, 0, 7); g.fill();
    g.fillStyle = "#5a9c84"; g.beginPath(); g.arc(-9, -20, 6.5, 0, 7); g.fill(); g.stroke();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(-11, -21, 2.4, 0, 7); g.fill(); g.fillStyle = "#111"; g.beginPath(); g.arc(-11.5, -21, 1.2, 0, 7); g.fill();
    g.strokeStyle = "#111"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-14, -25); g.lineTo(-8, -23); g.stroke();
    g.fillStyle = "#f2a13a"; g.beginPath(); g.moveTo(-15, -20); g.lineTo(-20, -18.5); g.lineTo(-15, -17.5); g.fill();
  }
  function drawSnowball(x, y, e) {
    const squash = !e.alive && !e.flip;
    g.translate(x + 13 * s, y + 13 * s); g.scale(s, s * (squash ? 0.4 : 1) * (e.flip ? -1 : 1));
    const spin = e.alive ? -e.x / 13 : 0;
    g.save(); g.rotate(spin);
    g.fillStyle = "#f4f8ff"; g.strokeStyle = "rgba(15,12,30,.8)"; g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); g.stroke();
    g.fillStyle = "#d6e2f3"; g.beginPath(); g.arc(5, 4, 4, 0, 7); g.arc(-6, 6, 3, 0, 7); g.fill();
    g.restore();
    g.fillStyle = "#111"; g.beginPath(); g.arc(-5, -3, 2, 0, 7); g.arc(4, -3, 2, 0, 7); g.fill();
    g.strokeStyle = "#111"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-8, -8); g.lineTo(-3, -6); g.moveTo(7, -8); g.lineTo(2, -6); g.stroke();
    g.fillStyle = "#f28a2b"; g.beginPath(); g.moveTo(0, 0); g.lineTo(-7, 2); g.lineTo(0, 3); g.fill();
  }

  function drawHedgehog(i, x, y, face, walk, ground, opts = {}) {
    const pose = opts.pose || "stand";
    const img = sprites[i][pose] || sprites[i].stand;
    if (!img) return;
    const h = SPR_H * s, w = h * Hedgehog.ASPECT;
    const cx = SX(x + PW / 2), feet = SY(y + PH) + 2 * s;
    g.fillStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.ellipse(cx, feet, 13 * s, 3 * s, 0, 0, 7); g.fill();
    const bob = ground ? Math.abs(Math.sin(walk / 14)) * 3 * s : 0;
    const tilt = ground ? Math.sin(walk / 14) * 0.08 : (opts.vy || 0) < 0 ? -0.18 : 0.12;
    g.save();
    if (opts.blink && Math.floor(time * 14) % 2) g.globalAlpha = 0.35;
    g.translate(cx, feet - bob); g.rotate(tilt * face); g.scale(face, 1);
    g.drawImage(img, -w * 0.55, -h, w, h);
    g.restore();
  }
  function drawPlayers() {
    if (!p) return;
    const pose = state === "party" ? "happy" : (state === "late" || state === "over" || state === "dying" || p.hurt > 0) ? "sad" : "stand";
    drawHedgehog(1, partner.x, partner.y, partner.face, partner.walk, true, { pose: pose === "sad" && p.hurt > 0 && state === "run" ? "stand" : pose });
    drawHedgehog(0, p.x, p.y, p.face, p.walk, p.ground, { pose, vy: p.vy, blink: p.inv > 0 && state === "run" });
  }

  function drawParts() {
    for (const q of parts) {
      const x = SX(q.x), y = SY(q.y);
      g.globalAlpha = Math.min(1, q.life * 2);
      if (q.text) { g.font = `800 ${Math.round(20 * Math.max(0.9, s))}px 'Baloo 2', sans-serif`; g.textAlign = "center"; g.strokeStyle = "rgba(0,0,0,.5)"; g.lineWidth = 4; g.strokeText(q.text, x, y); g.fillStyle = q.color; g.fillText(q.text, x, y); }
      else if (q.cake) drawCake(x, y, 0.9);
      else { g.fillStyle = q.color; g.beginPath(); g.arc(x, y, q.r * s, 0, 7); g.fill(); }
    }
    g.globalAlpha = 1;
  }
  function drawFireworks() {
    for (const sh of shells) { g.fillStyle = "#fff6d0"; g.fillRect(sh.x - 1.5, sh.y, 3, 10); }
    g.globalCompositeOperation = "lighter";
    for (const k of sparks) { g.globalAlpha = Math.min(1, k.life); g.fillStyle = k.color; g.beginPath(); g.arc(k.x, k.y, 2.2, 0, 7); g.fill(); g.globalAlpha = Math.min(1, k.life) * 0.25; g.beginPath(); g.arc(k.x, k.y, 6, 0, 7); g.fill(); }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  }
  const flakes = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 1.8, v: 0.2 + Math.random() * 0.5 }));
  function drawSnow() {
    g.fillStyle = "rgba(255,255,255,.8)";
    for (const f of flakes) { f.y += f.v * 0.0016; f.x += Math.sin(time + f.r) * 0.0003; if (f.y > 1) { f.y = 0; f.x = Math.random(); } g.beginPath(); g.arc((((f.x * cw - camX * 0.4 * s) % cw) + cw) % cw, f.y * ch, f.r, 0, 7); g.fill(); }
  }
  // portrait phones: below the level there's room — show the river under it
  function drawBelow() {
    const bottom = SY(ROWS * T);
    if (bottom >= ch - 2) return;
    const wg = g.createLinearGradient(0, bottom, 0, ch); wg.addColorStop(0, "#1a2e66"); wg.addColorStop(1, "#0b1230");
    g.fillStyle = wg; g.fillRect(0, bottom, cw, ch - bottom);
    g.fillStyle = "rgba(255,214,120,.25)";
    for (let i = 0; i < 12; i++) g.fillRect((((i * 113 - camX * 0.6 * s) % cw) + cw) % cw, bottom + 14 + (i * 37) % Math.max(30, ch - bottom - 30), 28, 3);
  }

  /* -------------------------------------------------- testing helpers */
  if (/debug/.test(location.search)) {
    window.__race = {
      info: () => ({ state, x: Math.round(p.x), y: Math.round(p.y), col: Math.floor(p.x / T), clock: fmtClock(clock), cakes, hearts, cols, flagCol }),
      warp: (c2) => { p.x = c2 * T; p.y = 0; p.vy = 0; camX = Math.max(0, p.x - viewW * 0.4); },
      keys, jump: pressJump, release: releaseJump, tile: tileAt, ents: () => ents, p: () => p, T,
    };
  }

  /* -------------------------------------------------------------- loop */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(1 / 30, (now - last) / 1000); last = now;
    if (state !== "paused") update(dt);
    draw();
    requestAnimationFrame(frame);
  }
  reset(); landmarkList(); renderIntro();
  ready.then(() => { last = performance.now(); requestAnimationFrame(frame); });
})();
