/* ==========================================================================
   Corrida para o Barco — 2D side-scrolling runner across Budapest.
   Airport → Heroes' Square → Christmas market → Chain Bridge → Danube bank,
   then onto the boat for the midnight fireworks.

   World units: x grows to the right (distance), y grows UP from the ground.
   The two hedgehogs come from /personalizar (Hedgehog.load()).
   ========================================================================== */
(function () {
  "use strict";
  const { sfx, store, toast } = Jam;
  const $ = (id) => document.getElementById(id);

  /* ------------------------------------------------------------ tuning */
  const LENGTH = 30000;               // distance from the airport to the boat
  const SPEED0 = 290, SPEED1 = 450;   // world units per second, start → end
  const GRAVITY = 2500, JUMP_V = 860, JUMP2_V = 720;
  const ROLL_TIME = 0.62;
  const CLOCK_START = 23 * 3600 + 42 * 60;   // 23:42:00
  const MIDNIGHT = 24 * 3600;
  const CLOCK_RATE = 10;              // game seconds per real second (18 game minutes ≈ 108 s)
  const HIT_COST = 40;                // game seconds lost on each bump
  const BOOST_TIME = 3.2, BOOST_MUL = 1.6;
  const NEXT_YEAR = new Date().getMonth() === 0 && new Date().getDate() < 8 ? new Date().getFullYear() : new Date().getFullYear() + 1;

  const SECTIONS = [
    { name: "Aeroporto Liszt Ferenc", emoji: "✈️", ground: "tarmac", low: ["suitcase", "trolley", "cone"], high: ["sign"] },
    { name: "Praça dos Heróis", emoji: "🏛️", ground: "cobble", low: ["scooter", "cone", "suitcase"], high: ["pigeons"] },
    { name: "Mercado de Natal", emoji: "🎄", ground: "cobble2", low: ["barrel", "gift", "scooter"], high: ["garland"] },
    { name: "Ponte das Correntes", emoji: "🌉", ground: "bridge", low: ["bike", "barrel", "cone"], high: ["pigeons", "garland"] },
    { name: "Margem do Danúbio", emoji: "🏰", ground: "quay", low: ["bench", "gift", "bike"], high: ["banner"] },
  ];
  const SECTION_LEN = LENGTH / SECTIONS.length;
  const sectionAt = (x) => Math.max(0, Math.min(SECTIONS.length - 1, Math.floor(x / SECTION_LEN)));

  // obstacle shapes: w, h, y = bottom (overhead ones hang from the sky down to y)
  const TYPES = {
    suitcase: { w: 40, h: 36 }, trolley: { w: 66, h: 44 }, cone: { w: 28, h: 36 },
    scooter: { w: 56, h: 46 }, barrel: { w: 44, h: 46 }, gift: { w: 40, h: 38 },
    bike: { w: 70, h: 44 }, bench: { w: 78, h: 34 },
    sign: { w: 96, y: 42, overhead: true }, pigeons: { w: 80, y: 40, overhead: true },
    garland: { w: 130, y: 40, overhead: true }, banner: { w: 120, y: 42, overhead: true },
  };

  /* ---------------------------------------------------------- canvas */
  const canvas = $("scene");
  const g = canvas.getContext("2d");
  let cw = 0, ch = 0, s = 1, gy = 0, px = 0, portrait = false;
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cw = innerWidth; ch = innerHeight;
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    portrait = ch > cw;
    s = portrait ? cw / 470 : Math.min(cw / 820, ch / 430);
    gy = portrait ? ch * 0.64 : ch * 0.8;
    px = cw * (portrait ? 0.3 : 0.26);
  }
  addEventListener("resize", resize);
  resize();

  const X = (wx) => px + (wx - camX) * s;          // world x → screen x (near layer)
  const Y = (wy) => gy - wy * s;                    // world y → screen y

  /* ------------------------------------------------------- hedgehogs */
  const pair = Hedgehog.load();
  const POSES = [["run0", { pose: "run", frame: 0 }], ["run1", { pose: "run", frame: 1 }], ["jump", { pose: "jump" }],
    ["ball", { pose: "ball" }], ["sad", { pose: "sad" }], ["happy", { pose: "happy" }], ["stand", { pose: "stand" }]];
  const sprites = [{}, {}];
  const ready = Promise.all(pair.flatMap((c, i) => POSES.map(([k, o]) => Hedgehog.image(c, o).then((img) => { sprites[i][k] = img; }))));
  const HW = 86, HH = HW * 0.7;   // hedgehog drawn size in world units
  $("start-duo").innerHTML = Hedgehog.svg(pair[0], { pose: "run", label: false }) + Hedgehog.svg(pair[1], { pose: "run", frame: 1, label: false });
  $("me").innerHTML = Hedgehog.svg(pair[0], { label: false });
  $("story").textContent = `${pair[0].name} e ${pair[1].name} acabaram de aterrar em Budapeste e são 23:42 de 31 de dezembro. O barco no Danúbio sai à meia-noite em ponto, para verem o fogo de artifício. Corram!`;

  /* ------------------------------------------------------------ state */
  let state = "intro";          // intro | count | run | paused | arrive | party | late
  let camX = 0, speed = SPEED0, clock = CLOCK_START, cakes = 0, hits = 0;
  let obstacles = [], items = [], fx = [], sparks = [], shells = [];
  let p, history = [], t = 0, boost = 0, slow = 0, invuln = 0, section = -1;
  let partyT = 0, countdownN = 0, ending = null;
  const flakes = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.8, v: 0.3 + Math.random() * 0.7 }));

  function reset() {
    camX = 0; speed = SPEED0; clock = CLOCK_START; cakes = 0; hits = 0; t = 0; boost = 0; slow = 0; invuln = 0; section = -1;
    p = { x: 0, y: 0, vy: 0, jumps: 0, roll: 0, ground: true, hurt: 0 };
    history = []; fx = []; sparks = []; shells = []; partyT = 0; countdownN = 0; ending = null;
    buildCourse();
    updateHud(true);
  }

  function buildCourse() {
    obstacles = []; items = [];
    let x = 1100;
    const rnd = (a, b) => a + Math.random() * (b - a);
    while (x < LENGTH - 900) {
      const sec = SECTIONS[sectionAt(x)];
      const prog = x / LENGTH;
      const overheadChance = 0.18 + prog * 0.2;
      const kind = Math.random() < overheadChance ? sec.high[Math.floor(Math.random() * sec.high.length)] : sec.low[Math.floor(Math.random() * sec.low.length)];
      const T = TYPES[kind];
      obstacles.push({ kind, x, w: T.w, h: T.h || 0, y: T.y || 0, overhead: !!T.overhead, seed: Math.random() });

      // treats: an arc over low obstacles, a line on the ground before overhead ones
      if (!T.overhead && Math.random() < 0.55) {
        for (let i = 0; i < 3; i++) items.push({ kind: "cake", x: x - 70 + i * 70 + T.w / 2, y: 90 + (i === 1 ? 40 : 0) });
      } else if (T.overhead && Math.random() < 0.6) {
        for (let i = 0; i < 3; i++) items.push({ kind: "cake", x: x - 20 + i * 50, y: 16 });
      }
      const speedHere = SPEED0 + (SPEED1 - SPEED0) * prog;
      let gap = rnd(430, 760) * (speedHere / SPEED0) * (1.12 - prog * 0.18);
      // leave breathing room at section changes
      if (sectionAt(x + gap) !== sectionAt(x)) gap += 380;
      // a line of treats in some gaps
      if (gap > 620 && Math.random() < 0.45) {
        const n = 4, start = x + T.w + gap * 0.3;
        for (let i = 0; i < n; i++) items.push({ kind: "cake", x: start + i * 46, y: 22 });
      }
      x += gap;
    }
    // three tram tickets (a jump to reach), spread over the run
    [0.22, 0.5, 0.74].forEach((f) => {
      const tx = LENGTH * f + Math.random() * 1500;
      // keep it clear of obstacles
      const clear = !obstacles.some((o) => Math.abs(o.x - tx) < 220);
      items.push({ kind: "ticket", x: clear ? tx : tx + 260, y: 120 });
    });
  }

  /* ------------------------------------------------------------ input */
  let downHeld = false;
  function jump() {
    if (state !== "run") return;
    if (p.roll > 0 && p.ground) p.roll = 0;
    if (p.ground) { p.vy = JUMP_V; p.ground = false; p.jumps = 1; sfx.jump(); }
    else if (p.jumps < 2) { p.vy = JUMP2_V; p.jumps = 2; sfx.jump(); spawnPuff(p.x, p.y, 6); }
  }
  function roll() {
    if (state !== "run") return;
    if (!p.ground) { p.vy = Math.min(p.vy, -1300); p.roll = ROLL_TIME * 0.8; }
    else if (p.roll <= 0) { p.roll = ROLL_TIME; sfx.whoosh(); }
    else p.roll = Math.max(p.roll, ROLL_TIME * 0.6);
  }

  addEventListener("keydown", (e) => {
    if (e.repeat && e.code !== "ArrowDown" && e.code !== "KeyS") return;
    if (["Space", "ArrowUp", "KeyW"].includes(e.code)) { e.preventDefault(); if (state === "intro" || isEnd()) startGame(); else jump(); }
    else if (["ArrowDown", "KeyS"].includes(e.code)) { e.preventDefault(); downHeld = true; roll(); }
    else if (e.code === "KeyP" || e.code === "Escape") togglePause();
  });
  addEventListener("keyup", (e) => { if (["ArrowDown", "KeyS"].includes(e.code)) downHeld = false; });

  // touch: tap anywhere = jump; swipe down = roll
  let touch = null;
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") { if (state === "run") jump(); return; }
    touch = { x: e.clientX, y: e.clientY, t: performance.now(), done: false };
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!touch || touch.done) return;
    const dy = e.clientY - touch.y, dx = e.clientX - touch.x;
    if (dy > 26 && dy > Math.abs(dx)) { touch.done = true; roll(); }
    else if (dy < -26 && -dy > Math.abs(dx)) { touch.done = true; jump(); }
  });
  canvas.addEventListener("pointerup", () => { if (touch && !touch.done) jump(); touch = null; });
  canvas.addEventListener("pointercancel", () => { touch = null; });

  function padButton(el, fn, hold) {
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); el.classList.add("on"); if (hold) downHeld = true; fn(); });
    const up = () => { el.classList.remove("on"); if (hold) downHeld = false; };
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("pointerleave", up);
  }
  padButton($("btn-jump"), jump);
  padButton($("btn-roll"), roll, true);
  const touchDevice = matchMedia("(pointer: coarse)").matches;
  document.addEventListener("gesturestart", (e) => e.preventDefault()); // iOS pinch-zoom

  /* ------------------------------------------------------ game flow */
  const isEnd = () => !$("end").hidden;
  function startGame() {
    sfx.unlock(); sfx.click();
    reset();
    $("start").hidden = true; $("end").hidden = true; $("paused").hidden = true;
    $("hud").hidden = false; $("pause-btn").hidden = false; $("pad").hidden = !touchDevice;
    state = "count";
    let n = 3;
    const step = () => {
      const c = $("count");
      c.classList.remove("go", "small"); void c.offsetWidth;
      if (n > 0) { c.textContent = n; c.classList.add("go"); sfx.click(); n--; setTimeout(step, 650); }
      else { c.textContent = "Já!"; c.classList.add("go"); sfx.good(); state = "run"; setTimeout(() => { if (c.textContent === "Já!") c.textContent = ""; }, 600); }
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

  const best = store.get("race-best", null);
  $("best-line").textContent = best != null ? `Recorde: chegaram ao barco com ${best} kürtőskalács 🥐` : "";

  /* ------------------------------------------------------------- HUD */
  const fmtClock = (sec) => {
    sec = Math.min(MIDNIGHT, Math.max(0, Math.floor(sec)));
    if (sec >= MIDNIGHT) return "00:00";
    return `${String(Math.floor(sec / 3600)).padStart(2, "0")}:${String(Math.floor((sec % 3600) / 60)).padStart(2, "0")}`;
  };
  let lastClock = "";
  function updateHud(force) {
    const txt = fmtClock(clock);
    if (txt !== lastClock || force) { $("clock").textContent = txt; lastClock = txt; }
    $("clock").classList.toggle("hurry", MIDNIGHT - clock < 120 && state === "run");
    const f = Math.min(1, p.x / LENGTH);
    $("fill").style.width = f * 100 + "%";
    $("me").style.left = f * 100 + "%";
    $("cakes").textContent = cakes;
  }

  let bannerTimer = 0;
  function banner(html, ms = 2200) {
    const b = $("banner"); b.innerHTML = html; b.classList.add("show");
    clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.remove("show"), ms);
  }

  /* ------------------------------------------------------------ update */
  function spawnPuff(x, y, n = 8, color = "rgba(255,255,255,.8)") {
    for (let i = 0; i < n; i++) fx.push({ x, y: y + 8, vx: -80 - Math.random() * 120, vy: Math.random() * 120, life: 0.5 + Math.random() * 0.3, r: 4 + Math.random() * 5, color });
  }
  function floatText(text, x, y, color = "#f2c14e") { fx.push({ text, x, y, vx: 0, vy: 70, life: 1, color }); }

  function hitbox() {
    if (p.roll > 0) return { x0: p.x - 24, x1: p.x + 24, y0: p.y, y1: p.y + 30 };
    return { x0: p.x - 26, x1: p.x + 30, y0: p.y + 2, y1: p.y + 46 };
  }

  function update(dt) {
    t += dt;
    if (state === "run") {
      const prog = Math.min(1, p.x / LENGTH);
      let target = SPEED0 + (SPEED1 - SPEED0) * prog;
      if (boost > 0) { boost -= dt; target *= BOOST_MUL; }
      if (slow > 0) { slow -= dt; target *= 0.45; }
      speed += (target - speed) * Math.min(1, dt * (slow > 0 ? 8 : 2.2));
      p.x += speed * dt;
      clock += dt * CLOCK_RATE;

      // vertical motion
      if (!p.ground) {
        p.vy -= GRAVITY * dt * (downHeld && p.vy < 0 ? 1.6 : 1);
        p.y += p.vy * dt;
        if (p.y <= 0) { p.y = 0; p.vy = 0; p.ground = true; p.jumps = 0; spawnPuff(p.x - 10, 0, 5); if (downHeld) p.roll = ROLL_TIME; }
      }
      if (p.roll > 0) { p.roll -= dt; if (p.roll <= 0 && downHeld && p.ground) p.roll = 0.15; }
      if (invuln > 0) invuln -= dt;
      if (p.hurt > 0) p.hurt -= dt;

      // section banner
      const sIdx = sectionAt(p.x);
      if (sIdx !== section) {
        section = sIdx;
        const sec = SECTIONS[sIdx];
        $("where").textContent = sec.name;
        banner(`${sec.emoji} ${sec.name}<small>${fmtClock(clock)} · faltam ${Math.ceil((MIDNIGHT - clock) / 60)} min</small>`);
      }

      // collisions
      const hb = hitbox();
      if (invuln <= 0 && boost <= 0) {
        for (const o of obstacles) {
          if (o.x > hb.x1 + 10) break;
          if (o.hit || o.x + o.w < hb.x0) continue;
          const pad = 6;
          const oy0 = o.y, oy1 = o.overhead ? 9999 : o.h;
          if (hb.x1 - pad > o.x && hb.x0 + pad < o.x + o.w && hb.y1 - pad > oy0 && hb.y0 + pad < oy1) {
            o.hit = true; bump(); break;
          }
        }
      } else if (boost > 0) {
        // the tram simply knocks things aside
        for (const o of obstacles) {
          if (o.x > hb.x1 + 30) break;
          if (!o.hit && o.x + o.w > hb.x0 - 20) { o.hit = true; o.fly = 1; sfx.bonk(); }
        }
      }
      for (const it of items) {
        if (it.got || Math.abs(it.x - p.x) > 50) continue;
        const iy = it.y + 14;
        if (iy > hb.y0 - 16 && iy < hb.y1 + 20 + (boost > 0 ? 60 : 0)) {
          it.got = true;
          if (it.kind === "cake") { cakes++; sfx.coin(); floatText("+1", it.x, it.y + 40); }
          else { boost = BOOST_TIME; invuln = 0; sfx.fanfare(); banner("🎫 Elétrico 2!<small>Boleia ao longo do Danúbio</small>", 1600); }
        }
      }
      obstacles.forEach((o) => { if (o.fly) o.fly += dt * 3; });

      // follower history (the second hedgehog copies the leader with a delay)
      history.push({ t, y: p.y, roll: p.roll > 0, ground: p.ground, hurt: p.hurt > 0 });
      while (history.length && history[0].t < t - 1) history.shift();

      camX = p.x;
      if (clock >= MIDNIGHT) lateEnd();
      else if (p.x >= LENGTH) arrive();
      updateHud();
    } else if (state === "arrive" || state === "party" || state === "late") {
      updateEnding(dt);
    }

    // particles
    fx = fx.filter((f) => (f.life -= dt) > 0);
    fx.forEach((f) => { f.x += f.vx * dt; f.y += f.vy * dt; if (!f.text) f.vy -= 300 * dt; });
    updateFireworks(dt);
  }

  function bump() {
    hits++; slow = 0.7; invuln = 1.3; p.hurt = 0.7; p.roll = 0;
    clock += HIT_COST;
    sfx.bonk();
    if (navigator.vibrate) navigator.vibrate(60);
    const c = $("clock"); c.classList.remove("bump"); void c.offsetWidth; c.classList.add("bump");
    floatText("−40 s", p.x, 90, "#ff6b7d");
    spawnPuff(p.x + 20, 20, 10, "rgba(255,200,120,.9)");
  }

  /* ------------------------------------------------------------ ending */
  function arrive() {
    state = "arrive";
    ending = { t: 0, from: p.x, timeLeft: MIDNIGHT - clock };
    $("pad").hidden = true; $("pause-btn").hidden = true;
    sfx.win();
    banner("🛥️ A bordo!<small>Mesmo a tempo</small>", 2000);
  }
  function lateEnd() {
    state = "late";
    ending = { t: 0, from: p.x };
    $("pad").hidden = true; $("pause-btn").hidden = true;
    clock = MIDNIGHT; updateHud(true);
    sfx.bad();
  }

  function updateEnding(dt) {
    ending.t += dt;
    const e = ending;
    if (state === "arrive") {
      // hop from the quay onto the deck, camera glides to frame the boat
      const k = Math.min(1, e.t / 1.1);
      p.x = e.from + (LENGTH + 170 - e.from) * k;
      p.y = 34 * k + Math.sin(k * Math.PI) * 110;
      p.ground = k >= 1;
      camX += ((LENGTH + 120) - camX) * Math.min(1, dt * 2.5);
      history.push({ t: (t += 0), y: p.y, roll: false, ground: p.ground });
      if (e.t > 1.5 && !e.counting) {
        e.counting = true; countdownN = 10;
        clock = MIDNIGHT - 10; updateHud(true);
        countdownTick();
      }
    } else if (state === "party") {
      camX += ((LENGTH + 120) - camX) * Math.min(1, dt * 2.5);
      partyT += dt;
      if (Math.random() < dt * (partyT < 8 ? 3.2 : 1.6)) launchShell();
    } else if (state === "late") {
      if (Math.random() < dt * 2) launchShell(true);
      if (e.t > 1.2 && !e.shown) { e.shown = true; showEnd(false); }
    }
  }

  function countdownTick() {
    const c = $("count");
    c.classList.remove("go", "small"); void c.offsetWidth;
    if (countdownN > 0) {
      c.textContent = countdownN; c.classList.add("go");
      clock = MIDNIGHT - countdownN; $("clock").textContent = "23:59";
      tickSound(countdownN);
      countdownN--;
      setTimeout(countdownTick, 620);
    } else {
      clock = MIDNIGHT; $("clock").textContent = "00:00"; $("clock").classList.remove("hurry");
      c.innerHTML = `BÚÉK<br>${NEXT_YEAR}!`; c.classList.add("go", "small");
      state = "party"; partyT = 0;
      sfx.fanfare();
      for (let i = 0; i < 4; i++) setTimeout(launchShell, i * 180);
      setTimeout(() => { if (c.innerHTML.startsWith("BÚÉK")) c.textContent = ""; }, 3200);
      setTimeout(() => showEnd(true), 3600);
    }
  }
  function tickSound(n) { sfx.click(); if (n <= 3) sfx.good(); }

  function showEnd(won) {
    const [a, b] = pair;
    $("end-duo").innerHTML = Hedgehog.svg(a, { pose: won ? "happy" : "sad", label: false }) + Hedgehog.svg(b, { pose: won ? "happy" : "sad", flip: true, label: false });
    if (won) {
      const left = Math.max(0, Math.round(ending.timeLeft));
      const mm = Math.floor(left / 60), ss = left % 60;
      const prev = store.get("race-best", null);
      const record = prev == null || cakes > prev;
      if (record) store.set("race-best", cakes);
      $("end-h").textContent = `Boldog új évet! 🎆`;
      $("end-text").textContent = `${a.name} e ${b.name} apanharam o barco com ${mm} min ${ss} s de folga, ${cakes} kürtőskalács na mão e ${hits === 0 ? "sem um único tropeção" : hits === 1 ? "só um tropeção" : hits + " tropeções"}.` + (record ? " Novo recorde! 🏆" : "");
    } else {
      $("end-h").textContent = "O barco partiu… 🥲";
      $("end-text").textContent = `Deu a meia-noite antes de chegarem ao cais. Ao menos o fogo de artifício vê-se bem daqui. Tentem outra vez: rebolar por baixo das coisas poupa muito tempo!`;
    }
    $("end").hidden = false;
  }

  /* --------------------------------------------------------- fireworks */
  const FW_COLORS = ["#ff4d6d", "#f2c14e", "#7ad3ff", "#ffffff", "#2a9d5c", "#ff7eb6", "#c77dff"];
  function launchShell(far) {
    shells.push({ x: cw * (0.15 + Math.random() * 0.7), y: gy + 10, vy: -(ch * (0.75 + Math.random() * 0.35)), target: ch * (0.1 + Math.random() * (far ? 0.25 : 0.32)), color: FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)], far });
    sfx.whistle();
  }
  function updateFireworks(dt) {
    shells = shells.filter((sh) => {
      sh.y += sh.vy * dt; sh.vy *= 0.985;
      if (sh.y <= sh.target) {
        const n = sh.far ? 40 : 70, pow = (sh.far ? 110 : 190) * (0.8 + Math.random() * 0.5) * Math.max(0.7, s);
        const ring = Math.random() < 0.3;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2, v = pow * (ring ? 1 : 0.4 + Math.random() * 0.6);
          sparks.push({ x: sh.x, y: sh.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.4 + Math.random() * 0.6, max: 2, color: Math.random() < 0.15 ? "#fff" : sh.color });
        }
        sfx.boom();
        return false;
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
    drawFar();
    drawFireworks();
    drawMid();
    drawGround();
    drawBoat();
    drawItems();
    drawObstacles();
    drawHedgehogs();
    drawFx();
    drawSnow();
  }

  function drawSky() {
    const sky = g.createLinearGradient(0, 0, 0, gy);
    sky.addColorStop(0, "#070b22"); sky.addColorStop(0.6, "#16205a"); sky.addColorStop(1, "#3a3570");
    g.fillStyle = sky; g.fillRect(0, 0, cw, gy + 2);
    // stars
    g.fillStyle = "rgba(255,255,255,.7)";
    for (let i = 0; i < 60; i++) {
      const sx = ((i * 137.5 + 40 - camX * 0.02) % (cw + 20) + cw + 20) % (cw + 20) - 10, sy = (i * 71.3) % (gy * 0.6);
      g.globalAlpha = 0.35 + 0.35 * Math.sin(t * 2 + i);
      g.fillRect(sx, sy, 1.6, 1.6);
    }
    g.globalAlpha = 1;
    // moon
    const mx = cw * (portrait ? 0.78 : 0.82), my = gy * (portrait ? 0.3 : 0.16), mr = 22 * Math.max(0.8, s);
    g.fillStyle = "rgba(255,244,214,.15)"; g.beginPath(); g.arc(mx, my, mr * 2, 0, 7); g.fill();
    g.fillStyle = "#fff4d6"; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill();
    g.fillStyle = "rgba(200,190,160,.35)"; g.beginPath(); g.arc(mx - mr * 0.3, my - mr * 0.2, mr * 0.22, 0, 7); g.arc(mx + mr * 0.35, my + mr * 0.3, mr * 0.16, 0, 7); g.fill();
    // a plane taking off over the airport
    if (camX < SECTION_LEN * 1.1) {
      const k = (t * 0.07) % 1;
      const ax = cw * (-0.15 + k * 1.3), ay = gy * (0.6 - k * 0.5);
      g.save(); g.translate(ax, ay); g.rotate(-0.24); g.scale(s * 1.1, s * 1.1);
      g.fillStyle = "#c9d3ea";
      g.beginPath(); g.ellipse(0, 0, 46, 7, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(-6, 0); g.lineTo(-24, 26); g.lineTo(-14, 26); g.lineTo(10, 0); g.fill();
      g.beginPath(); g.moveTo(-36, -2); g.lineTo(-48, -18); g.lineTo(-40, -18); g.lineTo(-28, -2); g.fill();
      g.fillStyle = Math.sin(t * 8) > 0 ? "#ff4d6d" : "#fff"; g.fillRect(-26, 24, 4, 4);
      g.restore();
    }
  }

  // far parallax: Buda hills and generic rooftops
  function drawFar() {
    const par = 0.12, base = gy - 6;
    g.fillStyle = "#1d2560";
    g.beginPath(); g.moveTo(0, base);
    for (let x = 0; x <= cw + 20; x += 20) {
      const wx = (x - px) / s + camX * par;
      const h = 70 + 40 * Math.sin(wx * 0.004) + 26 * Math.sin(wx * 0.011 + 1);
      g.lineTo(x, base - h * s);
    }
    g.lineTo(cw, base); g.closePath(); g.fill();
    // rooftops
    g.fillStyle = "#232c6c";
    const par2 = 0.22, tile = 90, offW = camX * par2;
    const firstTile = Math.floor((offW - px / s) / tile) - 1;
    for (let i = firstTile; i < firstTile + cw / (tile * s) + 3; i++) {
      const hgt = 40 + (((i * 7919) % 50) + 50) % 50;
      const sx = px + (i * tile - offW) * s;
      g.fillStyle = "#232c6c";
      g.fillRect(sx, base - hgt * s, tile * s * 0.86, hgt * s + 8);
      g.fillStyle = "rgba(255,214,120,.35)";
      for (let w = 0; w < 3; w++) if (((i * 31 + w * 17) % 3 + 3) % 3) g.fillRect(sx + (12 + w * 24) * s, base - (hgt - 12) * s, 6 * s, 8 * s);
    }
  }

  // mid parallax: landmarks, positioned by world distance
  const MIDP = 0.35;
  const LANDMARKS = [
    { x: 600, d: terminal }, { x: 2600, d: tower }, { x: 4300, d: terminal },
    { x: 7200, d: heroes }, { x: 10200, d: basilica },
    { x: 13200, d: market }, { x: 15600, d: xmasTree }, { x: 17000, d: market },
    { x: 19300, d: castle }, { x: 21600, d: bridgeTower }, { x: 23400, d: bridgeTower },
    { x: 26800, d: parliament }, { x: LENGTH + 320, d: parliament },
  ];
  function drawMid() {
    for (const L of LANDMARKS) {
      const sx = px + (L.x - camX) * MIDP * s;
      if (sx < -900 * s || sx > cw + 900 * s) continue;
      g.save(); g.translate(sx, gy - 4); g.scale(s, s); L.d(); g.restore();
    }
    // street lamps (near layer, slower than the ground for depth)
    const secIdx = sectionAt(camX);
    const lampGap = 420, lp = 0.85;
    const first = Math.floor((camX * lp - px / s) / lampGap) - 1;
    for (let i = first; i < first + cw / (lampGap * s) + 3; i++) {
      const sx = px + (i * lampGap - camX * lp) * s;
      const wxApprox = i * lampGap / lp;
      const sec = SECTIONS[sectionAt(wxApprox)];
      g.save(); g.translate(sx, gy - 2); g.scale(s, s);
      if (sec.ground === "tarmac") airportPole(); else if (sec.ground === "bridge") bridgeRail(lampGap); else lamp();
      g.restore();
    }
    void secIdx;
  }

  /* ---- landmark drawings (origin = ground, units = world) ---- */
  function windows(x0, y0, cols, rows, w, h, gapX, gapY, lit = "rgba(255,214,120,.8)") {
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      g.fillStyle = (c * 7 + r * 3) % 5 ? lit : "rgba(40,50,90,.8)";
      g.fillRect(x0 + c * gapX, y0 + r * gapY, w, h);
    }
  }
  function terminal() {
    g.fillStyle = "#3a4a7a"; g.fillRect(-20, -150, 640, 150);
    g.fillStyle = "#4d5f95"; g.beginPath(); g.moveTo(-40, -150); g.lineTo(640, -150); g.lineTo(620, -170); g.lineTo(-20, -170); g.fill();
    g.fillStyle = "rgba(122,211,255,.35)"; g.fillRect(0, -130, 600, 100);
    g.strokeStyle = "rgba(20,30,60,.6)"; g.lineWidth = 3;
    for (let x = 0; x <= 600; x += 50) { g.beginPath(); g.moveTo(x, -130); g.lineTo(x, -30); g.stroke(); }
    g.fillStyle = "#f2c14e"; g.font = "800 22px 'Baloo 2', sans-serif"; g.textAlign = "center";
    g.fillText("BUDAPEST · LISZT FERENC", 300, -140);
    g.fillStyle = "#26325e"; g.fillRect(250, -30, 100, 30);
  }
  function tower() {
    g.fillStyle = "#4d5f95"; g.fillRect(-16, -300, 32, 300);
    g.fillStyle = "#3a4a7a"; g.beginPath(); g.moveTo(-44, -300); g.lineTo(44, -300); g.lineTo(34, -340); g.lineTo(-34, -340); g.fill();
    g.fillStyle = "rgba(122,211,255,.7)"; g.fillRect(-36, -334, 72, 22);
    g.fillStyle = "#3a4a7a"; g.fillRect(-30, -352, 60, 12);
    g.fillStyle = Math.sin(t * 4) > 0 ? "#ff4d6d" : "#6b2030"; g.beginPath(); g.arc(0, -360, 5, 0, 7); g.fill();
  }
  function heroes() {
    // colonnades
    for (const side of [-1, 1]) {
      g.save(); g.scale(side, 1);
      g.fillStyle = "#c7b58a"; g.fillRect(70, -120, 280, 120);
      g.fillStyle = "#a8956a"; g.fillRect(64, -132, 292, 14);
      g.fillStyle = "#2c2f5c";
      for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(86 + i * 38, 0); g.lineTo(86 + i * 38, -80); g.arc(100 + i * 38, -80, 14, Math.PI, 0); g.lineTo(114 + i * 38, 0); g.fill(); }
      g.fillStyle = "#4b8a6b"; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(110 + i * 76, -146, 9, 0, 7); g.fill(); g.fillRect(104 + i * 76, -146, 12, 16); }
      g.restore();
    }
    // millennium column with the archangel
    g.fillStyle = "#d9c9a0"; g.fillRect(-60, -30, 120, 30); g.fillRect(-12, -330, 24, 300);
    g.fillStyle = "#b8a575"; g.fillRect(-22, -340, 44, 12);
    g.fillStyle = "#4b8a6b"; g.beginPath(); g.arc(0, -362, 10, 0, 7); g.fill();
    g.beginPath(); g.moveTo(0, -356); g.lineTo(-34, -390); g.lineTo(-6, -364); g.moveTo(0, -356); g.lineTo(34, -390); g.lineTo(6, -364); g.fill();
    g.fillRect(-6, -356, 12, 22);
  }
  function basilica() {
    g.fillStyle = "#d8c7a2";
    g.fillRect(-170, -160, 340, 160);
    g.fillRect(-170, -230, 60, 70); g.fillRect(110, -230, 60, 70);
    g.fillStyle = "#4b6c7a"; g.beginPath(); g.moveTo(-176, -230); g.lineTo(-140, -270); g.lineTo(-104, -230); g.fill(); g.beginPath(); g.moveTo(104, -230); g.lineTo(140, -270); g.lineTo(176, -230); g.fill();
    g.fillStyle = "#d8c7a2"; g.fillRect(-70, -240, 140, 80);
    g.fillStyle = "#3f6a6e"; g.beginPath(); g.ellipse(0, -240, 80, 90, 0, Math.PI, 0); g.fill();
    g.fillStyle = "#d8c7a2"; g.fillRect(-12, -350, 24, 26); g.fillStyle = "#f2c14e"; g.fillRect(-2, -380, 4, 30); g.fillRect(-9, -372, 18, 4);
    windows(-150, -140, 6, 2, 14, 30, 50, 52, "rgba(255,214,120,.75)");
    g.fillStyle = "#3a2b20"; g.beginPath(); g.moveTo(-30, 0); g.lineTo(-30, -60); g.arc(0, -60, 30, Math.PI, 0); g.lineTo(30, 0); g.fill();
  }
  function market() {
    for (let i = 0; i < 4; i++) {
      const x = i * 130 - 260;
      g.fillStyle = "#6b4a33"; g.fillRect(x, -80, 110, 80);
      g.fillStyle = "#8f2d2d"; g.beginPath(); g.moveTo(x - 10, -80); g.lineTo(x + 55, -122); g.lineTo(x + 120, -80); g.fill();
      g.fillStyle = "rgba(255,214,120,.85)"; g.fillRect(x + 10, -66, 90, 34);
      g.fillStyle = "#3d2a1d"; g.fillRect(x + 10, -40, 90, 8);
      // string lights
      for (let k = 0; k < 6; k++) {
        g.fillStyle = ["#ff4d6d", "#f2c14e", "#7ad3ff", "#2a9d5c"][(k + i + Math.floor(t * 3)) % 4];
        g.beginPath(); g.arc(x + 4 + k * 20, -84 + Math.sin(k) * 3, 3.5, 0, 7); g.fill();
      }
    }
    g.fillStyle = "#f2c14e"; g.font = "800 20px 'Baloo 2', sans-serif"; g.textAlign = "center";
    g.fillText("Vörösmarty tér", -50, -140);
  }
  function xmasTree() {
    g.fillStyle = "#3d2a1d"; g.fillRect(-12, -30, 24, 30);
    g.fillStyle = "#1f6b45";
    for (let i = 0; i < 4; i++) { const w = 130 - i * 26, y = -30 - i * 60; g.beginPath(); g.moveTo(-w, y); g.lineTo(0, y - 110); g.lineTo(w, y); g.fill(); }
    for (let i = 0; i < 26; i++) {
      const yy = -40 - (i * 37) % 230, ww = (130 - (-30 - yy) * 0.4) * (((i * 53) % 100) / 100 - 0.5) * 1.6;
      g.fillStyle = ["#ff4d6d", "#f2c14e", "#7ad3ff", "#fff"][(i + Math.floor(t * 2)) % 4];
      g.beginPath(); g.arc(ww, yy, 4.5, 0, 7); g.fill();
    }
    g.fillStyle = "#f2c14e"; star(0, -300, 18);
  }
  function star(x, y, r) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.fill();
  }
  function castle() {
    g.fillStyle = "#26306a"; g.beginPath(); g.moveTo(-420, 0); g.quadraticCurveTo(0, -260, 420, 0); g.fill();
    g.fillStyle = "#d8c7a2"; g.fillRect(-200, -250, 400, 90);
    windows(-185, -238, 12, 2, 10, 18, 32, 34, "rgba(255,214,120,.9)");
    g.fillStyle = "#3f6a6e"; g.beginPath(); g.ellipse(0, -250, 50, 56, 0, Math.PI, 0); g.fill();
    g.fillStyle = "#d8c7a2"; g.fillRect(-8, -330, 16, 26);
    g.fillStyle = "#f2c14e"; g.font = "800 18px 'Baloo 2', sans-serif"; g.textAlign = "center"; g.fillText("Budavári Palota", 0, -340);
  }
  function bridgeTower() {
    g.fillStyle = "#c7b58a";
    g.fillRect(-80, -260, 160, 260);
    g.fillStyle = "#a8956a"; g.fillRect(-90, -272, 180, 16);
    g.fillStyle = "#1a2350"; g.beginPath(); g.moveTo(-30, 0); g.lineTo(-30, -170); g.arc(0, -170, 30, Math.PI, 0); g.lineTo(30, 0); g.fill();
    // chains (catenary) to both sides
    g.strokeStyle = "#8a8f98"; g.lineWidth = 7;
    for (const side of [-1, 1]) { g.beginPath(); g.moveTo(side * 70, -250); g.quadraticCurveTo(side * 330, -40, side * 620, -250); g.stroke(); }
    g.lineWidth = 2; for (let i = 1; i < 10; i++) { for (const side of [-1, 1]) { const x = side * (70 + i * 55); g.beginPath(); g.moveTo(x, -250 + 200 * (1 - Math.pow((i * 55 - 275) / 275, 2)) * 0.85); g.lineTo(x, -30); g.stroke(); } }
    // lion
    g.fillStyle = "#b9a77c"; g.fillRect(-150, -30, 70, 30); g.beginPath(); g.ellipse(-100, -48, 24, 20, 0, 0, 7); g.fill(); g.fillRect(-150, -48, 40, 20);
  }
  function parliament() {
    const gold = g.createLinearGradient(0, -380, 0, 0); gold.addColorStop(0, "#ffe39a"); gold.addColorStop(1, "#c9952b");
    g.fillStyle = gold;
    g.fillRect(-460, -150, 920, 150);
    g.beginPath(); g.ellipse(0, -150, 90, 150, 0, Math.PI, 0); g.fill();
    g.fillRect(-6, -360, 12, 70); g.beginPath(); g.moveTo(0, -390); g.lineTo(8, -360); g.lineTo(-8, -360); g.fill();
    const spire = (x, h) => { g.fillRect(x - 9, -150 - h, 18, h); g.beginPath(); g.moveTo(x - 9, -150 - h); g.lineTo(x, -150 - h - 40); g.lineTo(x + 9, -150 - h); g.fill(); };
    [-440, -330, -220, 220, 330, 440].forEach((x, i) => spire(x, 50 + (i % 3) * 16));
    spire(-130, 110); spire(130, 110);
    g.fillStyle = "rgba(60,30,0,.28)";
    for (let x = -440; x < 440; x += 24) g.fillRect(x, -130, 10, 34), g.fillRect(x, -76, 10, 34);
  }
  function lamp() {
    g.fillStyle = "#1b1f3a"; g.fillRect(-3, -150, 6, 150); g.fillRect(-10, -8, 20, 8);
    g.beginPath(); g.moveTo(0, -150); g.quadraticCurveTo(20, -170, 30, -150); g.lineWidth = 3; g.strokeStyle = "#1b1f3a"; g.stroke();
    g.fillStyle = "rgba(255,210,120,.18)"; g.beginPath(); g.arc(30, -140, 34, 0, 7); g.fill();
    g.fillStyle = "#ffd57a"; g.beginPath(); g.arc(30, -142, 8, 0, 7); g.fill();
  }
  function airportPole() {
    g.fillStyle = "#59627f"; g.fillRect(-3, -190, 6, 190);
    g.fillStyle = "#e9f2ff"; g.fillRect(-16, -196, 32, 8);
    g.fillStyle = "rgba(230,240,255,.12)"; g.beginPath(); g.moveTo(-16, -188); g.lineTo(16, -188); g.lineTo(60, 0); g.lineTo(-60, 0); g.fill();
  }
  function bridgeRail(gap) {
    g.fillStyle = "#8a8f98"; g.fillRect(-6, -60, 12, 60);
    g.fillRect(-gap * 0.5, -56, gap, 5);
    g.fillStyle = "#6c7180"; for (let x = -gap * 0.5; x < gap * 0.5; x += 22) g.fillRect(x, -52, 3, 52);
  }

  /* ---- ground ---- */
  const GROUND = {
    tarmac: { top: "#5d6680", body: "#3a405a", line: "#f2c14e" },
    cobble: { top: "#8b7d70", body: "#5a4e47", line: "#3f3530" },
    cobble2: { top: "#9a8473", body: "#5f4d42", line: "#3f3530" },
    bridge: { top: "#7c8294", body: "#3d4458", line: "#5a6074" },
    quay: { top: "#a59a86", body: "#5d564c", line: "#3f3a33" },
  };
  function drawGround() {
    const s0 = Math.max(0, sectionAt(camX - px / s)), s1 = sectionAt(camX + (cw - px) / s);
    for (let i = s0; i <= s1; i++) {
      const G = GROUND[SECTIONS[i].ground];
      let x0 = X(i === 0 ? -5000 : i * SECTION_LEN), x1 = X((i + 1) * SECTION_LEN);
      if (i === SECTIONS.length - 1) x1 = X(LENGTH + 40);
      x0 = Math.max(0, x0); x1 = Math.min(cw, x1);
      if (x1 <= x0) continue;
      g.fillStyle = G.body; g.fillRect(x0, gy, x1 - x0, ch - gy);
      g.fillStyle = G.top; g.fillRect(x0, gy, x1 - x0, 8 * s);
      g.fillStyle = G.line;
      if (SECTIONS[i].ground === "tarmac") {
        for (let x = Math.floor((camX - px / s) / 120) * 120; x < camX + cw / s; x += 120) { const sx = X(x); if (sx >= x0 && sx < x1) g.fillRect(sx, gy + 26 * s, 60 * s, 5 * s); }
      } else {
        for (let row = 0; row < 3; row++) {
          const step = 34, off = row % 2 ? 17 : 0;
          for (let x = Math.floor((camX - px / s) / step) * step; x < camX + cw / s + step; x += step) {
            const sx = X(x + off); if (sx >= x0 - 1 && sx < x1) g.fillRect(sx, gy + (10 + row * 14) * s, 2 * s, 12 * s);
          }
          g.fillRect(x0, gy + (22 + row * 14) * s, x1 - x0, 1.5 * s);
        }
      }
    }
    // the river under the bridge / beside the quay (portrait has room below the road)
    const riverTop = gy + 58 * s;
    if (ch - riverTop > 10) {
      const rx0 = Math.max(0, X(3 * SECTION_LEN)), rx1 = cw;
      if (rx0 < rx1) {
        const water = g.createLinearGradient(0, riverTop, 0, ch);
        water.addColorStop(0, "#2b5f93"); water.addColorStop(1, "#0d1d44");
        g.fillStyle = water; g.fillRect(rx0, riverTop, rx1 - rx0, ch - riverTop);
        g.fillStyle = "rgba(255,214,120,.35)";
        for (let i = 0; i < 14; i++) { const wx = ((i * 97 - camX * 0.5 * s) % cw + cw) % cw; if (wx > rx0) g.fillRect(wx, riverTop + 12 + (i * 23) % Math.max(20, ch - riverTop - 20), 26 * s, 3); }
      }
    }
    // the river at the very end (past the quay)
    const end = X(LENGTH + 40);
    if (end < cw) {
      const water = g.createLinearGradient(0, gy, 0, ch);
      water.addColorStop(0, "#2b5f93"); water.addColorStop(1, "#0d1d44");
      g.fillStyle = water; g.fillRect(end, gy + 14 * s, cw - end, ch - gy);
      g.fillStyle = "rgba(255,214,120,.4)";
      for (let i = 0; i < 10; i++) g.fillRect(end + ((i * 83 + t * 20) % Math.max(40, cw - end)), gy + (24 + (i * 17) % 60) * s, 30 * s, 3);
    }
  }

  function drawBoat() {
    const bx = X(LENGTH + 60);
    if (bx > cw + 50) return;
    const bob = Math.sin(t * 1.6) * 3;
    g.save(); g.translate(bx, gy + bob); g.scale(s, s);
    // gangway
    g.fillStyle = "#8a6a4a"; g.beginPath(); g.moveTo(-40, 0); g.lineTo(40, -30); g.lineTo(40, -24); g.lineTo(-40, 6); g.fill();
    // hull
    g.fillStyle = "#f4f4f8"; g.beginPath(); g.moveTo(30, -30); g.lineTo(560, -30); g.lineTo(520, 30); g.lineTo(60, 30); g.closePath(); g.fill();
    g.fillStyle = "#1f4e79"; g.fillRect(50, 4, 480, 10);
    // cabin
    g.fillStyle = "#e3e6ef"; g.fillRect(70, -100, 380, 70);
    g.fillStyle = "rgba(255,214,120,.9)"; for (let i = 0; i < 9; i++) g.fillRect(86 + i * 40, -88, 28, 30);
    g.fillStyle = "#cfd4e2"; g.fillRect(60, -110, 400, 12);
    // name
    g.fillStyle = "#1f4e79"; g.font = "800 22px 'Baloo 2', sans-serif"; g.textAlign = "center"; g.fillText("DUNA · 2 OURIÇOS", 300, -6);
    // string lights to a mast
    g.fillStyle = "#59627f"; g.fillRect(300, -200, 5, 92);
    for (let k = 0; k < 14; k++) {
      const a = k / 13;
      const lx = 40 + a * 260, ly = -40 - a * 160;
      g.fillStyle = ["#ff4d6d", "#f2c14e", "#7ad3ff", "#2a9d5c"][(k + Math.floor(t * 3)) % 4];
      g.beginPath(); g.arc(lx, ly, 4, 0, 7); g.fill();
      const rx = 305 + a * 250, ry = -200 + a * 170;
      g.beginPath(); g.arc(rx, ry, 4, 0, 7); g.fill();
    }
    // Hungarian flag
    g.fillStyle = "#ce2939"; g.fillRect(305, -200, 40, 9); g.fillStyle = "#fff"; g.fillRect(305, -191, 40, 9); g.fillStyle = "#477050"; g.fillRect(305, -182, 40, 9);
    g.restore();
  }

  function drawItems() {
    for (const it of items) {
      if (it.got) continue;
      const sx = X(it.x);
      if (sx < -40 || sx > cw + 40) continue;
      const sy = Y(it.y + 14 + Math.sin(t * 4 + it.x) * 4);
      g.save(); g.translate(sx, sy); g.scale(s, s);
      if (it.kind === "cake") {
        // kürtőskalács: a golden spiral tube
        g.rotate(-0.5);
        g.fillStyle = "#c07a2c"; g.beginPath(); g.roundRect ? g.roundRect(-9, -18, 18, 36, 6) : g.rect(-9, -18, 18, 36); g.fill();
        g.strokeStyle = "#8a4d16"; g.lineWidth = 2.4;
        for (let k = -14; k <= 14; k += 7) { g.beginPath(); g.moveTo(-9, k + 3); g.lineTo(9, k - 3); g.stroke(); }
        g.fillStyle = "rgba(255,240,200,.85)"; for (let k = 0; k < 6; k++) g.fillRect(-6 + (k % 3) * 5, -14 + k * 5, 2, 2);
        g.fillStyle = "#3a2210"; g.beginPath(); g.ellipse(0, -18, 6, 2.5, 0, 0, 7); g.fill();
      } else {
        // tram ticket
        g.rotate(Math.sin(t * 3) * 0.15);
        g.fillStyle = "rgba(242,193,78,.25)"; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill();
        g.fillStyle = "#f2c14e"; g.fillRect(-22, -14, 44, 28);
        g.fillStyle = "#1f4e79"; g.font = "800 14px 'Baloo 2', sans-serif"; g.textAlign = "center"; g.fillText("BKV 2", 0, 5);
        g.strokeStyle = "#a37515"; g.setLineDash([3, 3]); g.strokeRect(-18, -10, 36, 20); g.setLineDash([]);
      }
      g.restore();
    }
  }

  function drawObstacles() {
    for (const o of obstacles) {
      const sx = X(o.x);
      if (sx < -200 * s || sx > cw + 60) continue;
      g.save();
      if (o.fly) { g.translate(sx + o.w * s / 2, Y(o.h / 2)); g.rotate(o.fly * 2); g.translate(o.fly * 80 * s, -o.fly * 140 * s); g.translate(-o.w * s / 2, o.h * s / 2); g.globalAlpha = Math.max(0, 1 - o.fly / 2); }
      else g.translate(sx, gy);
      g.scale(s, s);
      if (o.hit && !o.fly) g.globalAlpha = 0.55;
      OBS[o.kind](o);
      g.restore();
    }
  }
  // each draws with origin at the obstacle's left edge on the ground, y up = negative
  const OBS = {
    suitcase(o) {
      const c = ["#d7263d", "#4b7bd1", "#2a9d5c", "#9b5de5"][Math.floor(o.seed * 4)];
      g.fillStyle = c; g.fillRect(0, -34, 40, 32);
      g.fillStyle = "rgba(0,0,0,.2)"; g.fillRect(12, -34, 4, 32); g.fillRect(26, -34, 4, 32);
      g.strokeStyle = "#222"; g.lineWidth = 3; g.strokeRect(13, -42, 14, 8);
      g.fillStyle = "#222"; g.beginPath(); g.arc(8, -1, 3, 0, 7); g.arc(32, -1, 3, 0, 7); g.fill();
    },
    trolley(o) {
      g.strokeStyle = "#9aa3b8"; g.lineWidth = 4;
      g.beginPath(); g.moveTo(4, -12); g.lineTo(62, -12); g.lineTo(66, -46); g.stroke();
      g.fillStyle = "#d7263d"; g.fillRect(8, -38, 30, 26); g.fillStyle = "#4b7bd1"; g.fillRect(36, -30, 24, 18);
      g.fillStyle = "#222"; g.beginPath(); g.arc(12, -4, 4, 0, 7); g.arc(56, -4, 4, 0, 7); g.fill();
    },
    cone() {
      g.fillStyle = "#ff7b29"; g.beginPath(); g.moveTo(3, -4); g.lineTo(14, -36); g.lineTo(25, -4); g.fill();
      g.fillStyle = "#fff"; g.fillRect(8, -22, 12, 5);
      g.fillStyle = "#c65a1a"; g.fillRect(0, -5, 28, 5);
    },
    scooter() {
      g.strokeStyle = "#2a9d5c"; g.lineWidth = 4;
      g.beginPath(); g.moveTo(6, -8); g.lineTo(46, -8); g.lineTo(44, -46); g.lineTo(34, -46); g.stroke();
      g.fillStyle = "#1d1d1f"; g.beginPath(); g.arc(8, -5, 5, 0, 7); g.arc(48, -5, 5, 0, 7); g.fill();
    },
    barrel() {
      g.fillStyle = "#8a5a33"; g.beginPath(); g.ellipse(22, -23, 22, 23, 0, 0, 7); g.fill();
      g.fillStyle = "#5d3a1f"; g.fillRect(0, -34, 44, 4); g.fillRect(0, -14, 44, 4);
      g.fillStyle = "#f2c14e"; g.font = "800 10px 'Nunito', sans-serif"; g.textAlign = "center"; g.fillText("FORRALT", 22, -20);
      g.fillStyle = "rgba(255,255,255,.4)"; g.beginPath(); g.ellipse(22 + Math.sin(t * 3) * 3, -54, 5, 8, 0, 0, 7); g.fill();
    },
    gift(o) {
      const c = ["#d7263d", "#2a9d5c", "#4b7bd1"][Math.floor(o.seed * 3)];
      g.fillStyle = c; g.fillRect(0, -32, 40, 32);
      g.fillStyle = "#f2c14e"; g.fillRect(17, -32, 6, 32); g.fillRect(0, -20, 40, 6);
      g.beginPath(); g.ellipse(13, -36, 8, 5, -0.4, 0, 7); g.ellipse(27, -36, 8, 5, 0.4, 0, 7); g.fill();
    },
    bike() {
      g.strokeStyle = "#d7263d"; g.lineWidth = 3.5;
      g.beginPath(); g.arc(14, -15, 13, 0, 7); g.stroke(); g.beginPath(); g.arc(56, -15, 13, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(14, -15); g.lineTo(30, -38); g.lineTo(50, -38); g.lineTo(56, -15); g.moveTo(30, -38); g.lineTo(36, -15); g.lineTo(14, -15); g.stroke();
      g.fillStyle = "#222"; g.fillRect(24, -44, 14, 4); g.fillRect(48, -46, 4, 10);
    },
    bench() {
      g.fillStyle = "#3f6a6e"; g.fillRect(0, -32, 78, 6); g.fillRect(0, -20, 78, 6);
      g.fillStyle = "#1b1f3a"; g.fillRect(6, -20, 5, 20); g.fillRect(67, -20, 5, 20); g.fillRect(4, -34, 4, 16); g.fillRect(70, -34, 4, 16);
    },
    sign(o) {
      g.strokeStyle = "#59627f"; g.lineWidth = 4; g.beginPath(); g.moveTo(20, -o.y - 26); g.lineTo(20, -1000); g.moveTo(76, -o.y - 26); g.lineTo(76, -1000); g.stroke();
      g.fillStyle = "#11182f"; g.fillRect(0, -o.y - 34, 96, 36);
      g.fillStyle = "#f2c14e"; g.font = "800 13px 'Nunito', sans-serif"; g.textAlign = "center";
      g.fillText("DEPARTURES", 48, -o.y - 18); g.fillStyle = "#7ad3ff"; g.fillText("✈ BUD 00:00", 48, -o.y - 4);
    },
    pigeons(o) {
      for (let i = 0; i < 3; i++) {
        const x = 12 + i * 26, y = -o.y - 10 - (i % 2) * 14, f = Math.sin(t * 16 + i * 2) * 8;
        g.fillStyle = "#8a8f98"; g.beginPath(); g.ellipse(x, y, 12, 7, 0, 0, 7); g.fill();
        g.fillStyle = "#6c7180"; g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + 2, y - 12 - f); g.lineTo(x + 8, y); g.fill();
        g.fillStyle = "#4f9a6b"; g.beginPath(); g.arc(x - 11, y - 2, 4.5, 0, 7); g.fill();
        g.fillStyle = "#f2a13a"; g.fillRect(x - 18, y - 2, 4, 2);
      }
    },
    garland(o) {
      g.strokeStyle = "#1f6b45"; g.lineWidth = 9;
      g.beginPath(); g.moveTo(0, -1000); g.lineTo(0, -o.y - 60); g.quadraticCurveTo(65, -o.y + 4, 130, -o.y - 60); g.lineTo(130, -1000); g.stroke();
      for (let k = 0; k < 7; k++) {
        const a = k / 6, x = a * 130, y = -o.y - 60 + 64 * (1 - Math.pow(2 * a - 1, 2)) - 2;
        g.fillStyle = ["#ff4d6d", "#f2c14e", "#7ad3ff"][(k + Math.floor(t * 4)) % 3];
        g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill();
      }
    },
    banner(o) {
      g.strokeStyle = "#59627f"; g.lineWidth = 3; g.beginPath(); g.moveTo(4, -1000); g.lineTo(4, -o.y - 30); g.moveTo(116, -1000); g.lineTo(116, -o.y - 30); g.stroke();
      g.fillStyle = "#ce2939"; g.fillRect(0, -o.y - 42, 120, 14); g.fillStyle = "#fff"; g.fillRect(0, -o.y - 28, 120, 14); g.fillStyle = "#477050"; g.fillRect(0, -o.y - 14, 120, 14);
      g.fillStyle = "#1d1d1f"; g.font = "800 13px 'Baloo 2', sans-serif"; g.textAlign = "center"; g.fillText("B · Ú · É · K", 60, -o.y - 17);
    },
  };

  function drawHedgehog(i, wx, wy, pose, flash) {
    const img = sprites[i][pose];
    if (!img || !img.complete) return;
    const sx = X(wx), sy = Y(wy);
    const w = HW * s, h = HH * s;
    // shadow
    g.fillStyle = "rgba(0,0,0,.28)";
    const sh = Math.max(0.35, 1 - wy / 220);
    g.beginPath(); g.ellipse(sx, gy + 2, 30 * s * sh, 5 * s * sh, 0, 0, 7); g.fill();
    if (flash && Math.floor(t * 14) % 2) g.globalAlpha = 0.4;
    if (pose === "ball") {
      g.save(); g.translate(sx, sy - h * 0.38); g.rotate(t * 14); g.drawImage(img, -w * 0.55, -h * 0.5 - h * 0.06, w, h); g.restore();
    } else {
      g.drawImage(img, sx - w * 0.55, sy - h + 3 * s, w, h);
    }
    g.globalAlpha = 1;
  }

  function poseOf(st, ground, rolling, hurt) {
    if (state === "party") return "happy";
    if (state === "late") return "sad";
    if (state === "intro" || state === "count") return "stand";
    if (state === "arrive") return ground ? "happy" : "jump";
    if (hurt) return "sad";
    if (rolling) return "ball";
    if (!ground) return "jump";
    return Math.floor(t * 9) % 2 ? "run1" : "run0";
  }

  function drawHedgehogs() {
    // the tram ride
    if (boost > 0 && state === "run") {
      const sx = X(p.x - 150), sy = Y(p.y);
      g.save(); g.translate(sx, sy); g.scale(s, s);
      g.fillStyle = "#f2c14e"; g.beginPath(); g.roundRect ? g.roundRect(0, -78, 230, 66, 12) : g.rect(0, -78, 230, 66); g.fill();
      g.fillStyle = "#e0a72a"; g.fillRect(0, -30, 230, 10);
      g.fillStyle = "rgba(122,211,255,.55)"; for (let i = 0; i < 4; i++) g.fillRect(14 + i * 52, -70, 40, 28);
      g.fillStyle = "#1d1d1f"; g.beginPath(); g.arc(40, -10, 10, 0, 7); g.arc(190, -10, 10, 0, 7); g.fill();
      g.strokeStyle = "#1d1d1f"; g.lineWidth = 3; g.beginPath(); g.moveTo(110, -78); g.lineTo(140, -120); g.lineTo(180, -120); g.stroke();
      g.fillStyle = "#1f4e79"; g.font = "800 18px 'Baloo 2', sans-serif"; g.fillText("2", 214, -48);
      g.restore();
    }

    // follower: copies the leader with a short delay
    const lag = 0.17;
    let hist = history.length ? history[0] : { y: 0, roll: false, ground: true };
    for (let i = history.length - 1; i >= 0; i--) if (history[i].t <= t - lag) { hist = history[i]; break; }
    let fx2 = p.x - 82, fy2 = hist.y;
    if (state === "arrive" || state === "party") {
      const k = ending ? Math.min(1, Math.max(0, (ending.t - 0.2) / 1.1)) : 1;
      fx2 = (ending.from - 82) + (LENGTH + 90 - (ending.from - 82)) * k;
      fy2 = 34 * k + Math.sin(k * Math.PI) * 110;
      if (state === "party") { fx2 = LENGTH + 90; fy2 = 34 + Math.abs(Math.sin(partyT * 5 + 1)) * 18; }
    }
    const lift = boost > 0 && state === "run" ? 40 : 0;
    const pose2 = poseOf(null, state === "arrive" ? fy2 <= 34.5 : hist.ground, hist.roll, hist.hurt);
    drawHedgehog(1, fx2, fy2 + lift, pose2, false);
    let ly = p.y;
    if (state === "party") ly = 34 + Math.abs(Math.sin(partyT * 5)) * 22;
    drawHedgehog(0, p.x, ly + lift, poseOf(null, p.ground, p.roll > 0, p.hurt > 0), invuln > 0 && boost <= 0 && state === "run");
  }

  function drawFx() {
    for (const f of fx) {
      const sx = X(f.x), sy = Y(f.y);
      g.globalAlpha = Math.min(1, f.life * 2);
      if (f.text) {
        g.fillStyle = f.color; g.font = `800 ${Math.round(22 * Math.max(0.8, s))}px 'Baloo 2', sans-serif`; g.textAlign = "center";
        g.strokeStyle = "rgba(0,0,0,.5)"; g.lineWidth = 4; g.strokeText(f.text, sx, sy); g.fillText(f.text, sx, sy);
      } else { g.fillStyle = f.color; g.beginPath(); g.arc(sx, sy, f.r * s, 0, 7); g.fill(); }
    }
    g.globalAlpha = 1;
  }

  function drawFireworks() {
    for (const sh of shells) { g.fillStyle = "#fff6d0"; g.fillRect(sh.x - 1.5, sh.y, 3, 10); }
    g.globalCompositeOperation = "lighter";
    for (const k of sparks) {
      g.globalAlpha = Math.min(1, k.life);
      g.fillStyle = k.color;
      g.beginPath(); g.arc(k.x, k.y, 2.2, 0, 7); g.fill();
      g.globalAlpha = Math.min(1, k.life) * 0.25;
      g.beginPath(); g.arc(k.x, k.y, 6, 0, 7); g.fill();
    }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  }

  function drawSnow() {
    g.fillStyle = "rgba(255,255,255,.75)";
    for (const f of flakes) {
      f.y += f.v * 0.0016; f.x -= (state === "run" ? speed * 0.0000035 : 0.0002) * (1 + f.r) ;
      if (f.y > 1) { f.y = 0; f.x = Math.random(); }
      if (f.x < 0) f.x += 1;
      g.beginPath(); g.arc(f.x * cw, f.y * ch, f.r, 0, 7); g.fill();
    }
  }

  /* ------------------------------------------------- testing helpers */
  // ?debug in the address: window.__race lets a test jump ahead or turn on an autopilot.
  let autopilot = false;
  if (/debug/.test(location.search)) {
    window.__race = {
      info: () => ({ state, x: Math.round(p.x), clock: fmtClock(clock), cakes, hits, speed: Math.round(speed) }),
      skip: (x) => { p.x = x; camX = x; obstacles.forEach((o) => { if (o.x < x + 200) o.hit = true; }); },
      autopilot: (on = true) => { autopilot = on; },
    };
  }
  function pilot() {
    const ahead = obstacles.find((o) => !o.hit && o.x + o.w > p.x - 20);
    if (!ahead) return;
    const d = ahead.x - (p.x + 30);
    if (ahead.overhead) { if (d < 70 && d > -ahead.w && p.ground) { downHeld = true; roll(); } }
    else { downHeld = false; if (d < 55 + speed * 0.05 && d > 0 && p.ground) jump(); }
    if (!ahead.overhead) downHeld = false;
  }

  /* -------------------------------------------------------------- loop */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(1 / 30, (now - last) / 1000);
    last = now;
    if (autopilot && state === "run") pilot();
    if (state !== "paused") update(dt);
    draw();
    requestAnimationFrame(frame);
  }
  reset();
  ready.then(() => requestAnimationFrame(frame));
  void toast;
})();
