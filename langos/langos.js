/* ==========================================================================
   Banca de Lángos — a cooking/serving game at the Budapest Christmas market.
   Fry the dough (stop in the golden zone), add toppings in the order on the
   ticket, serve before the customer's patience runs out. 8 customers a day.
   ========================================================================== */
(function () {
  "use strict";
  const { sfx, fx, store } = Jam;
  const $ = (id) => document.getElementById(id);
  const pair = Hedgehog.load();

  /* ------------------------------------------------------------ tuning */
  const CUSTOMERS = 8;
  const FRY_TIME = 7;        // seconds from raw to completely burnt (meter 0 → 1)
  const Z = { pale: 0.5, gold: 0.57, dark: 0.79, burnt: 0.86 };   // meter zones (see langos.css)

  const TOPPINGS = {
    fokhagyma: { e: "🧄", hu: "Fokhagyma", pt: "alho" },
    tejfol: { e: "🥣", hu: "Tejföl", pt: "natas ácidas" },
    sajt: { e: "🧀", hu: "Sajt", pt: "queijo" },
    sonka: { e: "🥓", hu: "Sonka", pt: "fiambre" },
    hagyma: { e: "🧅", hu: "Lilahagyma", pt: "cebola roxa" },
    kolbasz: { e: "🌭", hu: "Kolbász", pt: "chouriço" },
    paprika: { e: "🌶️", hu: "Paprika", pt: "páprica" },
  };
  const ORDER_KEYS = Object.keys(TOPPINGS);

  const PEOPLE = [
    ["🐻", "Bence"], ["🦊", "Zsófi"], ["🐰", "Lili"], ["🐼", "Ádám"], ["🐨", "Réka"], ["🦉", "Máté"],
    ["🐸", "Dóra"], ["🐷", "Gergő"], ["🐱", "Anna"], ["🐶", "Péter"], ["🦌", "Kata"], ["🐧", "Laci"],
  ];
  const HELLOS = ["Jó estét! Quero um lángos:", "Szia! Para mim é:", "Kérek egy lángost! Assim:", "Boa noite! Um lángos com:", "Estou cheio de fome! Quero:"];

  /* ------------------------------------------------------- lángos art */
  // Seeded random so a lángos keeps the same look while it's redrawn.
  function rng(seed) { let x = seed || 1; return () => (x = (x * 16807) % 2147483647) / 2147483647; }

  function doughColor(d) {
    const stops = [[0, [243, 223, 174]], [Z.gold, [231, 176, 86]], [Z.dark, [196, 122, 46]], [Z.burnt, [120, 66, 24]], [1, [50, 32, 16]]];
    for (let i = 1; i < stops.length; i++) {
      if (d <= stops[i][0]) {
        const [a0, c0] = stops[i - 1], [a1, c1] = stops[i], k = (d - a0) / (a1 - a0);
        return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * k)).join(",")})`;
      }
    }
    return "rgb(50,32,16)";
  }

  function langosSVG(l) {
    const r = rng(l.seed);
    // wobbly outline
    let path = "";
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2, rad = 84 + (i % 24 === 0 ? 0 : (r() - 0.5) * 12);
      path += (i ? "L" : "M") + (100 + Math.cos(a) * rad).toFixed(1) + " " + (80 + Math.sin(a) * rad * 0.72).toFixed(1);
    }
    const col = doughColor(l.done);
    const rim = doughColor(Math.min(1, l.done + 0.12));
    let s = `<svg viewBox="0 0 200 160" aria-hidden="true"><path d="${path}Z" fill="${rim}"/>
      <ellipse cx="100" cy="80" rx="74" ry="52" fill="${col}"/>`;
    for (let i = 0; i < 9; i++) s += `<ellipse cx="${(40 + r() * 120).toFixed(0)}" cy="${(48 + r() * 64).toFixed(0)}" rx="${(4 + r() * 7).toFixed(1)}" ry="${(3 + r() * 4).toFixed(1)}" fill="${rim}" opacity=".55"/>`;
    for (const t of l.tops) s += toppingSVG(t, rng(l.seed + t.length * 31 + l.tops.indexOf(t) * 7));
    return s + "</svg>";
  }

  function toppingSVG(t, r) {
    let s = "";
    const spot = (pad = 0) => { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * (1 - pad); return [100 + Math.cos(a) * 62 * d, 80 + Math.sin(a) * 42 * d]; };
    switch (t) {
      case "tejfol": {
        let p = "";
        for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI * 2, rad = 50 + (r() - 0.5) * 14; p += (i ? "L" : "M") + (100 + Math.cos(a) * rad).toFixed(1) + " " + (80 + Math.sin(a) * rad * 0.68).toFixed(1); }
        s += `<path d="${p}Z" fill="#fffdf5" stroke="#efe7d4" stroke-width="2" stroke-linejoin="round"/><ellipse cx="86" cy="70" rx="14" ry="6" fill="#fff" opacity=".9"/>`;
        break;
      }
      case "sajt":
        for (let i = 0; i < 70; i++) { const [x, y] = spot(0.05), a = r() * 180; s += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="11" height="3" rx="1.5" fill="${r() < 0.5 ? "#ffd23f" : "#f7c62f"}" transform="rotate(${a.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`; }
        break;
      case "fokhagyma":
        for (let i = 0; i < 26; i++) { const [x, y] = spot(); s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(1.6 + r() * 1.6).toFixed(1)}" fill="#f7f2de" stroke="#d8cfae" stroke-width=".8"/>`; }
        for (let i = 0; i < 10; i++) { const [x, y] = spot(); s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.4" fill="#6aa84f"/>`; }
        break;
      case "sonka":
        for (let i = 0; i < 9; i++) { const [x, y] = spot(0.15), a = r() * 90; s += `<rect x="${(x - 8).toFixed(1)}" y="${(y - 6).toFixed(1)}" width="16" height="12" rx="3" fill="#f29aa8" stroke="#d9707f" stroke-width="1.5" transform="rotate(${a.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`; }
        break;
      case "hagyma":
        for (let i = 0; i < 8; i++) { const [x, y] = spot(0.15); s += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(8 + r() * 4).toFixed(1)}" ry="${(5 + r() * 3).toFixed(1)}" fill="none" stroke="#9b4f96" stroke-width="2.6"/>`; }
        break;
      case "kolbasz":
        for (let i = 0; i < 8; i++) { const [x, y] = spot(0.18); s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8.5" fill="#b23a2a" stroke="#7d2215" stroke-width="1.6"/><circle cx="${(x - 2).toFixed(1)}" cy="${(y - 2).toFixed(1)}" r="1.4" fill="#f6d0c0"/><circle cx="${(x + 3).toFixed(1)}" cy="${(y + 2).toFixed(1)}" r="1.2" fill="#f6d0c0"/>`; }
        break;
      case "paprika":
        for (let i = 0; i < 90; i++) { const [x, y] = spot(); s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.8 + r() * 1.1).toFixed(1)}" fill="${r() < 0.5 ? "#d7263d" : "#e2552a"}"/>`; }
        break;
    }
    return s;
  }

  /* ------------------------------------------------------------- state */
  let day = null, fryer = null, plate = null, cust = null, queue = [], raf = 0, last = 0, sizzleT = 0;

  function makeOrder(n) {
    // early customers want classics; later ones get fancier
    const classic = [["tejfol", "sajt"], ["fokhagyma", "tejfol", "sajt"], ["fokhagyma", "tejfol"]];
    if (n < 2) return classic[n % 2].slice();
    let base = classic[Math.floor(Math.random() * classic.length)].slice();
    const extras = ORDER_KEYS.filter((k) => !base.includes(k));
    const add = n < 4 ? 1 : n < 6 ? 2 : 2 + (Math.random() < 0.5 ? 1 : 0);
    for (let i = 0; i < add && extras.length; i++) base.push(extras.splice(Math.floor(Math.random() * extras.length), 1)[0]);
    if (n >= 5 && Math.random() < 0.4) base = base.sort(() => Math.random() - 0.5); // a fussy one
    return base;
  }

  function newDay() {
    const people = PEOPLE.slice().sort(() => Math.random() - 0.5);
    queue = Array.from({ length: CUSTOMERS }, (_, i) => ({ face: people[i % people.length][0], name: people[i % people.length][1], order: makeOrder(i), n: i }));
    day = { money: 0, served: 0, stars: [], done: false };
    fryer = null; plate = null;
    renderBins(); renderFryer(); renderPlate(); updateHud();
    nextCustomer();
    last = performance.now();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }

  function nextCustomer() {
    if (!queue.length) { endDay(); return; }
    const c = queue.shift();
    const patience = 30 + c.order.length * 6 - c.n * 1.6;
    cust = { ...c, patience, left: patience, hello: HELLOS[Math.floor(Math.random() * HELLOS.length)] };
    const el = $("customer");
    el.classList.remove("out", "in"); void el.offsetWidth; el.classList.add("in");
    $("cust-face").textContent = cust.face;
    $("cust-face").className = "face";
    $("cust-say").textContent = `${cust.name}: ${cust.hello}`;
    renderTicket();
    $("queue").textContent = queue.slice(0, 4).map((q) => q.face).join("");
    sfx.click();
  }

  function renderTicket() {
    const have = plate ? plate.tops : [];
    $("ticket").innerHTML = cust.order.map((k, i) => {
      const T = TOPPINGS[k];
      const st = have[i] == null ? "" : have[i] === k ? "done" : "wrong";
      return `<li class="${st}"><span class="e" aria-hidden="true">${T.e}</span>${T.hu}</li>`;
    }).join("");
  }

  /* ----------------------------------------------------------- render */
  function renderBins() {
    const ing = ORDER_KEYS.map((k) => `<button class="bin" type="button" data-top="${k}" aria-label="${TOPPINGS[k].hu} (${TOPPINGS[k].pt})"><span class="e" aria-hidden="true">${TOPPINGS[k].e}</span><b>${TOPPINGS[k].hu}</b><small>${TOPPINGS[k].pt}</small></button>`).join("");
    $("bins").innerHTML = `<button class="bin dough" type="button" data-dough aria-label="Massa para a fritadeira"><span class="e" aria-hidden="true">🫓</span><b>Massa</b><small>para fritar</small></button>` + ing;
    refreshButtons();
  }

  function renderFryer() {
    $("fryer").classList.toggle("on", !!fryer);
    $("in-oil").innerHTML = fryer ? langosSVG(fryer) : "";
    $("needle").style.left = (fryer ? Math.min(1, fryer.done) * 100 : 0) + "%";
    refreshButtons();
  }

  function renderPlate(land) {
    $("plate").innerHTML = plate ? langosSVG(plate) : "";
    if (land && plate) $("plate").firstElementChild.classList.add("land");
    if (cust) renderTicket();
    refreshButtons();
  }

  function refreshButtons() {
    const dough = document.querySelector("[data-dough]");
    if (dough) dough.disabled = !!fryer;
    document.querySelectorAll("[data-top]").forEach((b) => { b.disabled = !plate; });
    $("take").disabled = !fryer || !!plate;
    $("serve").disabled = !plate || !cust;
    $("trash").disabled = !plate;
  }

  function updateHud() {
    $("money").textContent = day.money.toLocaleString("pt-PT") + " Ft";
    $("served").textContent = `${day.served}/${CUSTOMERS}`;
    const best = store.get("langos-best", null);
    $("best").textContent = best == null ? "—" : best.toLocaleString("pt-PT");
  }

  /* ------------------------------------------------------------ actions */
  $("bins").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b || b.disabled || day.done) return;
    if (b.hasAttribute("data-dough")) {
      fryer = { done: 0, seed: Math.floor(Math.random() * 1e6) + 1, tops: [] };
      sfx.plop(); sfx.sizzle(1.4); sizzleT = 0;
      renderFryer();
    } else if (plate) {
      plate.tops.push(b.dataset.top);
      sfx.plop();
      renderPlate();
      const i = plate.tops.length - 1;
      if (cust && cust.order[i] !== plate.tops[i]) sfx.bad();
    }
  });

  function take() {
    if (!fryer || plate) return;
    plate = fryer; fryer = null;
    sfx.flip();
    const d = plate.done;
    const msg = d < Z.pale ? "Crua! 😬" : d < Z.gold ? "Um pouco pálida" : d <= Z.dark ? "Douradinha! ✨" : d <= Z.burnt ? "Bem passada" : "Queimada! 🔥";
    floatAt($("plate"), msg, d >= Z.gold && d <= Z.dark ? "#7dffb0" : "#ffd27d");
    renderFryer(); renderPlate(true);
  }
  $("take").addEventListener("click", take);
  $("fryer").addEventListener("click", () => { if (fryer) take(); else document.querySelector("[data-dough]").click(); });
  $("trash").addEventListener("click", () => { if (!plate) return; plate = null; sfx.whoosh(); renderPlate(); });
  $("serve").addEventListener("click", serve);

  function fryScore(d) {
    if (d >= Z.gold && d <= Z.dark) return 1;
    if (d >= Z.pale && d <= Z.burnt) return 0.65;
    return 0.2;
  }

  function serve() {
    if (!plate || !cust || day.done) return;
    const want = cust.order, got = plate.tops;
    const exact = want.length === got.length && want.every((k, i) => got[i] === k);
    const sameSet = want.length === got.length && want.slice().sort().join() === got.slice().sort().join();
    const orderF = exact ? 1 : sameSet ? 0.5 : 0;
    const fryF = fryScore(plate.done);
    const pat = Math.max(0, cust.left / cust.patience);
    const price = Math.round(((1200 + 250 * want.length) * orderF * fryF) / 10) * 10;
    const tip = Math.round((pat * 700 * orderF * fryF) / 10) * 10;
    const stars = orderF === 0 ? 0 : Math.max(1, Math.round(orderF * fryF * (0.5 + pat) * 2.2));
    finishCustomer(price + tip, Math.min(3, stars), exact, sameSet, fryF, tip);
  }

  function finishCustomer(pay, stars, exact, sameSet, fryF, tip) {
    day.money += pay; day.served++; day.stars.push(stars);
    plate = null; renderPlate();
    const face = $("cust-face");
    let line;
    if (stars === 0) { line = exact === undefined ? "Esperei demasiado… adeus! 😤" : "Não foi isto que pedi! 😠"; face.classList.add("mad"); sfx.bad(); react("sad"); }
    else if (stars >= 3) { line = `Isteni! Divinal! ${"⭐".repeat(stars)}`; sfx.coin(); setTimeout(() => sfx.win(), 120); react("happy"); }
    else { line = (sameSet && !exact ? "Ordem trocada, mas come-se. " : fryF < 1 ? "Hmm, a massa não estava no ponto. " : "Obrigado! ") + "⭐".repeat(stars); sfx.coin(); react(stars >= 2 ? "happy" : "stand"); }
    $("cust-say").textContent = `${cust.name}: ${line}`;
    if (pay > 0) floatAt($("money"), `+${pay.toLocaleString("pt-PT")} Ft${tip > 0 ? " 💰" : ""}`);
    const m = $("money"); m.classList.remove("pop"); void m.offsetWidth; m.classList.add("pop");
    updateHud();
    const leaving = cust; cust = null; refreshButtons();
    setTimeout(() => {
      const el = $("customer"); el.classList.remove("in"); void el.offsetWidth; el.classList.add("out");
      setTimeout(() => { if (!day.done && leaving) nextCustomer(); }, 380);
    }, 1300);
  }

  function react(pose) {
    [0, 1].forEach((i) => {
      const el = $("chef-" + i);
      el.innerHTML = Hedgehog.svg(pair[i], { pose, flip: i === 1, label: false });
      el.classList.remove("hop"); void el.offsetWidth; if (pose === "happy") el.classList.add("hop");
    });
    clearTimeout(react.t); react.t = setTimeout(() => react.idle(), 1600);
  }
  react.idle = () => [0, 1].forEach((i) => { $("chef-" + i).innerHTML = Hedgehog.svg(pair[i], { flip: i === 1, label: false }); });

  function floatAt(el, text, color) {
    const r = el.getBoundingClientRect();
    const f = document.createElement("div");
    f.className = "float"; f.textContent = text; if (color) f.style.color = color;
    f.style.left = r.left + r.width / 2 - 60 + "px"; f.style.top = r.top + r.height / 2 - 10 + "px";
    f.style.width = "120px"; f.style.textAlign = "center";
    document.body.appendChild(f); setTimeout(() => f.remove(), 1200);
  }

  /* --------------------------------------------------------------- loop */
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!day.done && !document.hidden) {
      if (fryer) {
        const before = fryer.done;
        fryer.done = Math.min(1, fryer.done + dt / FRY_TIME);
        sizzleT += dt; if (sizzleT > 1.2) { sizzleT = 0; sfx.sizzle(1.4); }
        if (before < Z.gold && fryer.done >= Z.gold) sfx.good();
        if (before < Z.burnt && fryer.done >= Z.burnt) sfx.bad();
        renderFryer();
      }
      if (cust) {
        cust.left -= dt;
        const k = Math.max(0, cust.left / cust.patience);
        const bar = $("patience"); bar.style.width = k * 100 + "%"; bar.classList.toggle("low", k < 0.3);
        if (cust.left <= 0) finishCustomer(0, 0, undefined, false, 0, 0);
      }
    }
    raf = requestAnimationFrame(loop);
  }

  /* --------------------------------------------------------------- end */
  function endDay() {
    day.done = true; fryer = null; renderFryer();
    const avg = day.stars.reduce((a, b) => a + b, 0) / CUSTOMERS;
    const prev = store.get("langos-best", null);
    const record = prev == null || day.money > prev;
    if (record) store.set("langos-best", day.money);
    updateHud();
    const good = avg >= 2;
    $("end-duo").innerHTML = Hedgehog.svg(pair[0], { pose: good ? "happy" : "stand", label: false }) + Hedgehog.svg(pair[1], { pose: good ? "happy" : "stand", flip: true, label: false });
    $("end-h").textContent = avg >= 2.5 ? "A melhor banca do mercado! 🏆" : avg >= 1.5 ? "Banca fechada! 🫓" : "Dia difícil… 😅";
    $("end-text").textContent = `${pair[0].name} e ${pair[1].name} fizeram ${day.money.toLocaleString("pt-PT")} Ft com ${CUSTOMERS} clientes (média ${avg.toFixed(1)} ⭐).` + (record ? " Novo recorde!" : "");
    $("end").hidden = false;
    if (good) { sfx.fanfare(); fx.burst({ y: innerHeight * 0.3 }); }
  }

  $("open").addEventListener("click", () => { sfx.unlock(); sfx.click(); $("intro").hidden = true; newDay(); });
  $("again").addEventListener("click", () => { $("end").hidden = true; newDay(); });

  // first paint
  $("intro-duo").innerHTML = Hedgehog.svg(pair[0], { pose: "happy", label: false }) + Hedgehog.svg(pair[1], { flip: true, label: false });
  react.idle();
  day = { money: 0, served: 0, stars: [], done: true };
  renderBins(); updateHud();
  $("ticket").innerHTML = ""; $("cust-face").textContent = "🧑‍🍳"; $("cust-say").textContent = "A banca ainda está fechada.";
})();
