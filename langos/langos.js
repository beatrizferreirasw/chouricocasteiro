/* ==========================================================================
   Banca de Lángos — a cooking/serving game at the Budapest Christmas market.
   Fry the dough (stop in the golden zone), add toppings in the order on the
   ticket, serve before the customer's patience runs out. 8 customers a day.
   ========================================================================== */
(function () {
  "use strict";
  const { sfx, fx, store } = Jam;
  const $ = (id) => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const pair = Hedgehog.load();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------ words */
  I18n.add({
    "lg.title": { pt: "Banca de Lángos", en: "Lángos Stall" },
    "lg.till": { pt: "Caixa", en: "Till" },
    "lg.customers": { pt: "Clientes", en: "Customers" },
    "lg.best": { pt: "Recorde", en: "Best" },
    "lg.fryer": { pt: "Fritadeira", en: "Fryer" },
    "lg.take": { pt: "Tirar", en: "Take out" },
    "lg.plate": { pt: "Prato", en: "Plate" },
    "lg.trash": { pt: "Deitar fora", en: "Throw away" },
    "lg.serve": { pt: "Servir", en: "Serve" },
    "lg.ingredients": { pt: "Ingredientes", en: "Ingredients" },
    "lg.dough": { pt: "massa", en: "dough" },
    "lg.doughAria": { pt: "Tészta: massa para a fritadeira", en: "Tészta: dough for the fryer" },
    "lg.intro": {
      pt: "O mercado de Natal da Vörösmarty tér abriu e a banca de lángos é dos ouriços! Oito clientes esfomeados vêm a caminho.",
      en: "The Christmas market on Vörösmarty tér is open and the hedgehogs run the lángos stall! Eight hungry customers are on their way.",
    },
    "lg.step1": { pt: "<b>Tészta</b> (massa) para a fritadeira.", en: "<b>Tészta</b> (dough) into the fryer." },
    "lg.step2": { pt: "<b>Tirar</b> quando estiver dourada (zona verde). Nem crua nem queimada!", en: "<b>Take it out</b> when it's golden (green zone). Not raw, not burnt!" },
    "lg.step3": { pt: "Toppings <b>pela ordem do pedido</b>.", en: "Toppings <b>in the order on the ticket</b>." },
    "lg.step4": { pt: "<b>Servir</b> antes que a paciência acabe.", en: "<b>Serve</b> before their patience runs out." },
    "lg.tip": {
      pt: "Dica: podem fritar a próxima massa enquanto põem os toppings, mas não se esqueçam dela no óleo…",
      en: "Tip: you can fry the next dough while adding toppings, but don't forget it in the oil…",
    },
    "lg.open": { pt: "Abrir a banca", en: "Open the stall" },
    "lg.again": { pt: "↻ Outro dia", en: "↻ Another day" },
    "lg.closed": { pt: "A banca ainda está fechada.", en: "The stall is still closed." },
    "lg.raw": { pt: "Crua! 😬", en: "Raw! 😬" },
    "lg.pale": { pt: "Um pouco pálida", en: "A bit pale" },
    "lg.golden": { pt: "Douradinha! ✨", en: "Golden! ✨" },
    "lg.dark": { pt: "Bem passada", en: "Well done" },
    "lg.burnt": { pt: "Queimada! 🔥", en: "Burnt! 🔥" },
    "lg.waited": { pt: "Esperei demasiado… Viszlát! 😤", en: "I waited too long… Viszlát! 😤" },
    "lg.wrong": { pt: "Não foi isto que pedi! 😠", en: "That's not what I ordered! 😠" },
    "lg.divine": { pt: "Isteni! Divinal!", en: "Isteni! Divine!" },
    "lg.swapped": { pt: "Ordem trocada, mas come-se.", en: "Wrong order, but it's edible." },
    "lg.notdone": { pt: "Hmm, a massa não estava no ponto.", en: "Hmm, the dough wasn't quite right." },
    "lg.thanks": { pt: "Köszönöm! Obrigado!", en: "Köszönöm! Thank you!" },
    "lg.endTop": { pt: "A melhor banca do mercado! 🏆", en: "Best stall in the market! 🏆" },
    "lg.endOk": { pt: "Banca fechada! 🫓", en: "Stall closed! 🫓" },
    "lg.endBad": { pt: "Dia difícil… 😅", en: "Tough day… 😅" },
    "lg.endText": {
      pt: "{a} e {b} fizeram {money} Ft com {n} clientes (média {avg} ⭐).",
      en: "{a} and {b} made {money} Ft from {n} customers (average {avg} ⭐).",
    },
  });

  /* ------------------------------------------------------------ tuning */
  const CUSTOMERS = 8;
  const FRY_TIME = 7;        // seconds from raw to completely burnt (meter 0 → 1)
  const Z = { pale: 0.5, gold: 0.57, dark: 0.79, burnt: 0.86 };   // meter zones (see langos.css)

  const TOPPINGS = {
    fokhagyma: { e: "🧄", hu: "Fokhagyma", pt: "alho", en: "garlic", c: ["#f8f1d8", "#6aa84f"] },
    tejfol: { e: "🥣", hu: "Tejföl", pt: "natas ácidas", en: "sour cream", c: ["#fffdf5", "#f1e8d4"] },
    sajt: { e: "🧀", hu: "Sajt", pt: "queijo", en: "cheese", c: ["#ffd84a", "#f5c22c"] },
    sonka: { e: "🥓", hu: "Sonka", pt: "fiambre", en: "ham", c: ["#f6a8b4", "#e27d8f"] },
    hagyma: { e: "🧅", hu: "Lilahagyma", pt: "cebola roxa", en: "red onion", c: ["#9b4f96", "#d9a6d6"] },
    kolbasz: { e: "🌭", hu: "Kolbász", pt: "chouriço", en: "sausage", c: ["#b23a2a", "#f6d0c0"] },
    paprika: { e: "🌶️", hu: "Paprika", pt: "páprica", en: "paprika", c: ["#d7263d", "#e2552a"] },
  };
  const ORDER_KEYS = Object.keys(TOPPINGS);
  const tr = (T) => I18n.pick({ pt: T.pt, en: T.en });

  const PEOPLE = [
    // only emojis that are just a face: the body is drawn underneath
    ["🐻", "Bence"], ["🦊", "Zsófi"], ["🐰", "Lili"], ["🐼", "Ádám"], ["🐨", "Réka"], ["🐯", "Máté"],
    ["🐸", "Dóra"], ["🐷", "Gergő"], ["🐱", "Anna"], ["🐶", "Péter"], ["🦁", "Kata"], ["🐮", "Laci"],
  ];
  // winter outfits: [coat, hat, hat cuff, scarf]
  const OUTFITS = [
    ["#2f6b3a", "#d7263d", "#fff4e0", "#f2c14e"], ["#7a3b8f", "#f2c14e", "#7a3b8f", "#ff7eb6"],
    ["#1f4e79", "#ff7eb6", "#fff4e0", "#d7263d"], ["#8a3a2a", "#2f6b3a", "#fff4e0", "#f2c14e"],
    ["#3d4a6b", "#d7263d", "#1d1d1f", "#fff4e0"], ["#a0522d", "#4b7bd1", "#fff4e0", "#4b7bd1"],
    ["#5b2a4a", "#fff4e0", "#d7263d", "#2f6b3a"], ["#264d4d", "#f28c28", "#fff4e0", "#d7263d"],
  ];
  const HELLOS = [
    { hu: "Jó estét!", g: { pt: "boa noite", en: "good evening" }, s: { pt: "Quero um lángos:", en: "One lángos, please:" } },
    { hu: "Szia!", g: { pt: "olá", en: "hi" }, s: { pt: "Para mim é:", en: "For me it's:" } },
    { hu: "Kérek egy lángost!", g: { pt: "queria um lángos", en: "a lángos, please" }, s: { pt: "Assim:", en: "Like this:" } },
    { hu: "Boldog karácsonyt!", g: { pt: "feliz Natal", en: "merry Christmas" }, s: { pt: "Um lángos com:", en: "A lángos with:" } },
    { hu: "Éhes vagyok!", g: { pt: "tenho fome", en: "I'm hungry" }, s: { pt: "Quero:", en: "I want:" } },
  ];

  const fmt = (n) => n.toLocaleString(I18n.lang === "pt" ? "pt-PT" : "en-GB");
  const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));

  /* ------------------------------------------------------- lángos art */
  document.body.insertAdjacentHTML("afterbegin", `<svg class="lg-defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>
    <linearGradient id="lg-flame" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#4b7bff"/><stop offset=".35" stop-color="#ffb02e"/><stop offset="1" stop-color="#ff5a1f" stop-opacity="0"/></linearGradient>
    <linearGradient id="lg-cloth" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
    <radialGradient id="lg-coin" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff6c2"/><stop offset=".55" stop-color="#f2c14e"/><stop offset="1" stop-color="#b8861f"/></radialGradient>
  </defs></svg>`);
  // dots as one path: zero-length segments with round caps
  const dots = (pts) => pts.map(([x, y]) => `M${x.toFixed(1)} ${y.toFixed(1)}h.01`).join("");

  // everything here is rendered in Blender (tools/food.py)
  const PIC = new URL("../assets/img/langos/", document.currentScript.src).href, VER = new URL(document.currentScript.src).search;
  const pic = (name) => PIC + name + ".webp" + VER;
  // The dough is five pictures, raw to burnt; each one fades in over the one before.
  const STAGES = [0, Z.gold - 0.05, (Z.gold + Z.dark) / 2, Z.burnt, 1];
  const doughVars = (d) => Object.fromEntries(STAGES.slice(1).map((s, i) => ["--s" + (i + 1), Math.min(1, Math.max(0, (d - STAGES[i]) / (s - STAGES[i]))).toFixed(3)]));
  const varStyle = (o) => Object.entries(o).map(([k, v]) => `${k}:${v}`).join(";");
  const dough = (name, box) => STAGES.map((_, i) => `<image href="${pic(name + "-" + i)}" ${box}${i ? ` style="opacity:var(--s${i})"` : ""}/>`).join("");
  const FULL = `width="200" height="160"`;
  function langosSVG(l) {
    return `<svg class="lg" viewBox="0 0 200 160" aria-hidden="true" style="${varStyle(doughVars(l.done))}">${dough("dough", FULL)}${l.tops.map((k) => `<image href="${pic("top-" + k)}" ${FULL}/>`).join("")}</svg>`;
  }
  const icon = (k, cls = "ico") => `<img class="${cls}" src="${pic("ico-" + k)}" alt="" width="256" height="192" draggable="false">`;
  // fetch the pictures now, so nothing pops in while playing
  for (const n of [...STAGES.flatMap((_, i) => ["dough-" + i, "fry-" + i]), ...ORDER_KEYS.map((k) => "top-" + k)]) new Image().src = pic(n);

  /* --------------------------------------------- static scenery */
  // string lights hanging under the awning
  (function lights() {
    const N = 15, cols = ["#ffd166", "#ff6b6b", "#7ee08a", "#ffd166", "#7cc4ff"];
    let s = `<svg class="wire" viewBox="0 0 100 20" preserveAspectRatio="none"><path d="M0 2 Q25 16 50 4 Q75 16 100 2" fill="none" stroke="#1b120c" stroke-width="1.2" vector-effect="non-scaling-stroke"/></svg>`;
    for (let i = 0; i < N; i++) {
      const x = i / (N - 1), u = (x % 0.5) / 0.5, y = 2 + (1 - Math.pow(2 * u - 1, 2)) * 9;   // two sagging arcs
      s += `<i style="left:${(x * 100).toFixed(2)}%;top:${y.toFixed(1)}px;--c:${cols[i % cols.length]};animation-delay:${(-(i * 0.37) % 2.2).toFixed(2)}s"></i>`;
    }
    $("lights").innerHTML = s;
  })();

  $("till").innerHTML = `<img src="${pic("till")}" alt="" width="280" height="224">`;

  // the fryer pot, built once; only CSS variables change while frying
  const ob = (x, y, r, d) => `<circle class="ob" cx="${x}" cy="${y}" r="${r}" style="animation-delay:${d}s"/>`;
  $("fryer").innerHTML = `<span class="glow" aria-hidden="true"></span>
    <svg class="pot" viewBox="0 0 200 150" aria-hidden="true">
      <g class="flames"><path d="M58 150 Q52 136 60 124 Q62 136 68 140 Q70 130 76 126 Q74 140 70 150Z" fill="url(#lg-flame)"/>
        <path d="M92 150 Q86 134 96 120 Q98 134 104 138 Q106 128 112 124 Q110 140 106 150Z" fill="url(#lg-flame)"/>
        <path d="M126 150 Q120 136 128 124 Q130 136 136 140 Q138 130 144 126 Q142 140 138 150Z" fill="url(#lg-flame)"/></g>
      <image href="${pic("pot")}" width="200" height="150"/>
      <g id="fry-slot" class="slot" transform="translate(100 54)"></g>
      <g class="bubbles">${ob(36, 58, 3, 0)}${ob(60, 67, 2.4, 0.4)}${ob(163, 60, 3, 0.2)}${ob(140, 68, 2.2, 0.7)}${ob(100, 72, 2.6, 0.55)}${ob(168, 52, 2, 0.9)}${ob(32, 51, 2, 0.3)}${ob(120, 41, 2, 0.8)}</g>
    </svg>
    <span class="steam" aria-hidden="true"><i></i><i></i><i></i></span>
    <span class="smoke" aria-hidden="true"><i></i><i></i><i></i></span>
    <span class="hint" aria-hidden="true"></span>`;

  /* ------------------------------------------------------------- state */
  let day = null, fryer = null, plate = null, cust = null, queue = [], raf = 0, last = 0, sizzleT = 0;
  let sayFn = () => t("lg.closed"), endState = null, fryZone = -1;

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
    const outfits = OUTFITS.slice().sort(() => Math.random() - 0.5);
    queue = Array.from({ length: CUSTOMERS }, (_, i) => ({ face: people[i % people.length][0], name: people[i % people.length][1], fit: outfits[i % outfits.length], order: makeOrder(i), n: i }));
    day = { money: 0, served: 0, stars: [], done: false };
    fryer = null; plate = null; endState = null;
    renderBins(); renderFryer(true); renderPlate(); updateHud();
    nextCustomer();
    last = performance.now();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }

  function personHTML(c, extra = "") {
    const [coat, hat, cuff, scarf] = c.fit;
    return `<div class="person ${extra}" style="--coat:${coat};--hat:${hat};--cuff:${cuff};--scarf:${scarf}">
      <svg class="coat" viewBox="0 0 90 56" aria-hidden="true">
        <path d="M10 58 Q8 24 30 15 Q45 10 60 15 Q82 24 80 58Z" style="fill:var(--coat)"/><path d="M10 58 Q8 24 30 15 Q45 10 60 15 Q82 24 80 58Z" fill="url(#lg-cloth)"/>
        <path d="M45 22 V56" stroke="#000" stroke-opacity=".25" stroke-width="1.6"/><path d="${dots([[50, 32], [50, 42], [50, 52]])}" stroke="#f2c14e" stroke-width="4" stroke-linecap="round"/>
        <path d="M24 16 Q45 30 66 16 L69 25 Q45 40 21 25Z" style="fill:var(--scarf)"/><path d="M58 26 L62 52 L71 50 L66 23Z" style="fill:var(--scarf)"/>
        <path d="M30 22 l-2 8 M40 25 l-1 9 M50 25 l1 9 M60 22 l2 8 M61 34 l8 -1 M62 42 l8 -1" stroke="#fff" stroke-opacity=".45" stroke-width="2"/>
      </svg>
      <span class="face">${c.face}</span>
      <svg class="hat" viewBox="0 0 60 42" aria-hidden="true">
        <path d="M6 36 Q5 10 30 9 Q55 10 54 36Z" style="fill:var(--hat)"/><path d="M6 36 Q5 10 30 9 Q55 10 54 36Z" fill="url(#lg-cloth)"/>
        <path d="M16 32 Q16 18 22 13 M30 32 V10 M44 32 Q44 18 38 13" stroke="#000" stroke-opacity=".18" stroke-width="2" fill="none"/>
        <rect x="3" y="29" width="54" height="11" rx="5.5" style="fill:var(--cuff)"/><path d="M8 34.5 H52" stroke="#000" stroke-opacity=".12" stroke-width="5" stroke-dasharray="2 3"/>
        <circle cx="30" cy="8" r="7.5" fill="#fff"/><path d="${dots([[27, 6], [32, 5], [29, 10], [34, 9], [26, 9]])}" stroke="#dfe6f2" stroke-width="2.2" stroke-linecap="round"/>
      </svg>
    </div>`;
  }

  function nextCustomer() {
    if (!queue.length) { endDay(); return; }
    const c = queue.shift();
    const patience = 30 + c.order.length * 6 - c.n * 1.6;
    const hello = HELLOS[Math.floor(Math.random() * HELLOS.length)];
    cust = { ...c, patience, left: patience, hello };
    const el = $("customer");
    el.innerHTML = personHTML(cust);
    el.classList.remove("out", "in", "happy", "mad"); void el.offsetWidth; el.classList.add("in");
    sayFn = () => `<b class="nm">${esc(cust.name)}:</b> <b class="hu">${hello.hu}</b> <i class="gl">(${I18n.pick(hello.g)})</i> ${I18n.pick(hello.s)}`;
    renderSay();
    $("bubble").classList.remove("off");
    renderTicket();
    $("queue").innerHTML = queue.slice(0, 3).map((q, i) => personHTML(q, "small q" + i)).join("");
    setPatience(1);
    sfx.click();
  }

  function renderSay() { $("cust-say").innerHTML = sayFn(); }

  function renderTicket() {
    if (!cust) { $("ticket").innerHTML = ""; return; }
    const have = plate ? plate.tops : [];
    $("ticket").innerHTML = cust.order.map((k, i) => {
      const T = TOPPINGS[k];
      const st = have[i] == null ? "" : have[i] === k ? "done" : "wrong";
      return `<li class="${st}" title="${esc(tr(T))}">${icon(k)}<span>${T.hu}</span></li>`;
    }).join("");
  }

  function setPatience(k) {
    const bar = $("patience");
    bar.style.transform = `scaleX(${k.toFixed(3)})`;
    const low = k < 0.3;
    if (bar.classList.contains("low") !== low) bar.classList.toggle("low", low);
  }

  /* ----------------------------------------------------------- render */
  function renderBins() {
    const ing = ORDER_KEYS.map((k) => {
      const T = TOPPINGS[k];
      return `<button class="bin" type="button" data-top="${k}" aria-label="${T.hu} (${esc(tr(T))})">${icon(k)}<b>${T.hu}</b><small>${esc(tr(T))}</small></button>`;
    }).join("");
    $("bins").innerHTML = `<button class="bin dough" type="button" data-dough aria-label="${esc(t("lg.doughAria"))}">${icon("dough")}<b>Tészta</b><small>${esc(t("lg.dough"))}</small></button>` + ing;
    refreshButtons();
  }

  // full = the dough just went in / came out (rebuild); otherwise only recolour
  function renderFryer(full) {
    const slot = $("fry-slot"), f = $("fryer");
    if (full) {
      f.classList.toggle("on", !!fryer);
      slot.innerHTML = fryer ? `<g class="dropin">${dough("fry", `x="-54.5" y="-27" width="109" height="54.5"`)}</g>` : "";
      fryZone = -1;
    }
    if (fryer) {
      const v = doughVars(fryer.done);
      for (const k in v) slot.style.setProperty(k, v[k]);
      const d = fryer.done, zone = d < Z.gold ? 0 : d <= Z.dark ? 1 : d <= Z.burnt ? 2 : 3;
      if (zone !== fryZone) { fryZone = zone; f.classList.toggle("golden", zone === 1); f.classList.toggle("burning", zone === 3); }
    } else { f.classList.remove("golden", "burning"); }
    $("needle").style.transform = `translateX(${(fryer ? Math.min(1, fryer.done) * 100 : 0).toFixed(2)}%)`;
    if (full) refreshButtons();
  }

  function renderPlate(land) {
    $("on-plate").innerHTML = plate ? langosSVG(plate) : "";
    if (land && plate) {
      const lg = $("on-plate").firstElementChild; lg.classList.add("land");
      const p = $("plate"); p.classList.add("hot"); clearTimeout(renderPlate.t); renderPlate.t = setTimeout(() => p.classList.remove("hot"), 5000);
    }
    if (!plate) $("plate").classList.remove("hot");
    renderTicket();
    refreshButtons();
  }

  function refreshButtons() {
    const dough = document.querySelector("[data-dough]");
    if (dough) dough.disabled = !!fryer || day.done;
    document.querySelectorAll("[data-top]").forEach((b) => { b.disabled = !plate; });
    $("take").disabled = !fryer || !!plate;
    $("serve").disabled = !plate || !cust;
    $("trash").disabled = !plate;
    $("fryer").classList.toggle("ready", !fryer && !day.done);
  }

  function updateHud() {
    $("money").textContent = fmt(day.money) + " Ft";
    $("served").textContent = `${day.served}/${CUSTOMERS}`;
    const best = store.get("langos-best", null);
    $("best").textContent = best == null ? "—" : fmt(best);
  }

  /* ---------------------------------------------------------- effects */
  const fxl = document.createElement("div"); fxl.className = "fxl"; fxl.setAttribute("aria-hidden", "true"); document.body.appendChild(fxl);
  const center = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  function particle(cls, x, y, frames, opts, html = "") {
    if (reduced) return null;
    const p = document.createElement("i");
    p.className = cls; p.style.left = x + "px"; p.style.top = y + "px"; if (html) p.innerHTML = html;
    fxl.appendChild(p);
    const a = p.animate(frames, opts);
    a.onfinish = () => p.remove();
    return a;
  }

  // oil splash when the dough goes in, drips when it comes out
  function splash(el, n = 12, up = true) {
    const [x, y] = center(el);
    for (let i = 0; i < n; i++) {
      const dx = (Math.random() - 0.5) * 140, dy = up ? -30 - Math.random() * 60 : 20 + Math.random() * 30;
      particle("drop", x + (Math.random() - 0.5) * 60, y - 10, [
        { transform: "translate(0,0) scale(1)", opacity: 1 },
        { transform: `translate(${dx * 0.6}px,${dy}px) scale(.9)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${dx}px,${dy + 70}px) scale(.4)`, opacity: 0 },
      ], { duration: 650 + Math.random() * 300, easing: "cubic-bezier(.2,.7,.4,1)" });
    }
  }

  // bits of topping falling onto the plate
  function sprinkle(k) {
    const [x, y] = center($("plate")), cols = TOPPINGS[k].c;
    for (let i = 0; i < 9; i++) {
      const sx = x + (Math.random() - 0.5) * 120, ex = sx + (Math.random() - 0.5) * 20;
      const p = particle("bit", sx, y - 80, [
        { transform: "translate(0,0) rotate(0)", opacity: 0 },
        { opacity: 1, offset: 0.15 },
        { transform: `translate(${ex - sx}px,${70 + Math.random() * 30}px) rotate(${Math.random() * 360}deg)`, opacity: 0.9 },
      ], { duration: 380 + Math.random() * 220, delay: i * 18, easing: "cubic-bezier(.5,0,.9,.6)" });
      if (p) p.effect.target.style.background = cols[i % cols.length];
    }
  }

  const COIN = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="url(#lg-coin)" stroke="#8a6416" stroke-width="1.2"/><circle cx="12" cy="12" r="7.5" fill="none" stroke="#b8861f" stroke-width="1"/><text x="12" y="15.5" text-anchor="middle" font-size="9" font-weight="800" font-family="sans-serif" fill="#8a6416">Ft</text></svg>`;
  function coins(n) {
    const [x0, y0] = center($("customer")), [x1, y1] = center($("till"));
    for (let i = 0; i < n; i++) {
      const sx = x0 + (Math.random() - 0.5) * 40, sy = y0 - 10, dx = x1 - sx, dy = y1 - 14 - sy;
      const a = particle("coin", sx, sy, [
        { transform: "translate(0,0) scale(.6) rotateY(0)", opacity: 0 },
        { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 70 - Math.random() * 30}px) scale(1.1) rotateY(360deg)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${dx}px,${dy}px) scale(.7) rotateY(720deg)`, opacity: 1 },
      ], { duration: 620, delay: i * 70, easing: "cubic-bezier(.3,.6,.5,1)", fill: "backwards" }, COIN);
      if (a) a.addEventListener("finish", () => { sfx.coin(); bump($("till")); });
    }
  }

  function stars(n) {
    const [x, y] = center($("bubble"));
    for (let i = 0; i < n; i++) {
      const dx = (i - (n - 1) / 2) * 46;
      particle("star", x + dx, y, [
        { transform: "translate(0,10px) scale(.2) rotate(-40deg)", opacity: 0 },
        { transform: "translate(0,-20px) scale(1.25) rotate(10deg)", opacity: 1, offset: 0.35 },
        { transform: "translate(0,-26px) scale(1) rotate(0)", opacity: 1, offset: 0.75 },
        { transform: "translate(0,-60px) scale(.8)", opacity: 0 },
      ], { duration: 1300, delay: i * 140, easing: "ease-out", fill: "backwards" }, "★");
    }
  }

  function bump(el, cls = "bump") { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

  function floatAt(el, text, color) {
    const [x, y] = center(el);
    const f = document.createElement("div");
    f.className = "float"; f.textContent = text; if (color) f.style.color = color;
    f.style.left = x - 80 + "px"; f.style.top = y - 12 + "px";
    document.body.appendChild(f); setTimeout(() => f.remove(), 1200);
  }

  /* ------------------------------------------------------------ actions */
  $("bins").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b || b.disabled || day.done) return;
    bump(b, "tap");
    if (b.hasAttribute("data-dough")) {
      if (fryer) return;
      fryer = { done: 0, tops: [] };
      sfx.plop(); sfx.sizzle(1.4); sizzleT = 0;
      renderFryer(true);
      splash($("fryer"), 10, true);
    } else if (plate) {
      const k = b.dataset.top;
      plate.tops.push(k);
      sfx.plop();
      sprinkle(k);
      renderPlate();
      const i = plate.tops.length - 1;
      if (cust && cust.order[i] !== plate.tops[i]) { sfx.bad(); bump($("ticket"), "nope"); }
    }
  });

  function take() {
    if (!fryer || plate) return;
    plate = fryer; fryer = null;
    sfx.flip();
    const d = plate.done;
    const msg = t(d < Z.pale ? "lg.raw" : d < Z.gold ? "lg.pale" : d <= Z.dark ? "lg.golden" : d <= Z.burnt ? "lg.dark" : "lg.burnt");
    floatAt($("plate"), msg, d >= Z.gold && d <= Z.dark ? "#7dffb0" : "#ffd27d");
    splash($("fryer"), 6, false);
    renderFryer(true); renderPlate(true);
  }
  $("take").addEventListener("click", take);
  $("fryer").addEventListener("click", () => { if (day.done) return; if (fryer) take(); else document.querySelector("[data-dough]").click(); });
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
    // the lángos slides over to the customer
    const lg = $("on-plate").firstElementChild;
    if (lg && !reduced) {
      const [px, py] = center($("plate")), [cx, cy] = center($("customer"));
      const r = lg.getBoundingClientRect();
      particle("served", r.left, r.top, [
        { transform: "translate(0,0) scale(1)", opacity: 1 },
        { transform: `translate(${cx - px}px,${cy - py}px) scale(.35)`, opacity: 0.9 },
      ], { duration: 420, easing: "cubic-bezier(.4,0,.6,1)" }, lg.outerHTML).effect.target.style.width = r.width + "px";
    }
    finishCustomer(price + tip, Math.min(3, stars), exact, sameSet, fryF, tip);
  }

  function finishCustomer(pay, nStars, exact, sameSet, fryF, tip) {
    day.money += pay; day.served++; day.stars.push(nStars);
    plate = null; renderPlate();
    const el = $("customer");
    let key, extra = "";
    if (nStars === 0) { key = exact === undefined ? "lg.waited" : "lg.wrong"; el.classList.add("mad"); sfx.bad(); react("sad"); }
    else if (nStars >= 3) { key = "lg.divine"; extra = " " + "⭐".repeat(nStars); setTimeout(() => sfx.win(), 120); react("happy"); el.classList.add("happy"); }
    else { key = sameSet && !exact ? "lg.swapped" : fryF < 1 ? "lg.notdone" : "lg.thanks"; extra = " " + "⭐".repeat(nStars); react(nStars >= 2 ? "happy" : "stand"); if (nStars >= 2) el.classList.add("happy"); }
    const name = cust.name;
    sayFn = () => `<b class="nm">${esc(name)}:</b> ${t(key)}${extra}`;
    renderSay();
    if (nStars) stars(nStars);
    const credit = () => {
      if (pay > 0) floatAt($("till"), `+${fmt(pay)} Ft${tip > 0 ? " 💰" : ""}`);
      const m = $("money"); bump(m, "pop");
      updateHud();
    };
    $("served").textContent = `${day.served}/${CUSTOMERS}`;
    if (pay > 0) { coins(Math.min(8, 2 + Math.round(pay / 400))); setTimeout(credit, reduced ? 0 : 640); } else credit();
    const leaving = cust; cust = null; refreshButtons();
    $("bubble").classList.add("off");
    setTimeout(() => {
      const c = $("customer"); c.classList.remove("in"); void c.offsetWidth; c.classList.add("out");
      setTimeout(() => { if (!day.done && leaving) nextCustomer(); }, 420);
    }, 1400);
  }

  function chef(i, pose) {
    const el = $("chef-" + i);
    el.innerHTML = Hedgehog.svg(pair[i], { pose, flip: i === 1, label: false });
    return el;
  }
  function react(pose) {
    [0, 1].forEach((i) => { const el = chef(i, pose); el.classList.remove("hop"); void el.offsetWidth; if (pose === "happy") el.classList.add("hop"); });
    clearTimeout(react.t); react.t = setTimeout(() => react.idle(), 1600);
  }
  react.idle = () => [0, 1].forEach((i) => chef(i, "stand"));

  /* --------------------------------------------------------------- loop */
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!day.done && !document.hidden && !window.Jam.paused) {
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
        setPatience(Math.max(0, cust.left / cust.patience));
        if (cust.left <= 0) finishCustomer(0, 0, undefined, false, 0, 0);
      }
    }
    raf = requestAnimationFrame(loop);
  }

  /* --------------------------------------------------------------- end */
  function renderEnd() {
    if (!endState) return;
    const { avg, record } = endState;
    $("end-h").textContent = t(avg >= 2.5 ? "lg.endTop" : avg >= 1.5 ? "lg.endOk" : "lg.endBad");
    $("end-text").textContent = t("lg.endText", { a: pair[0].name, b: pair[1].name, money: fmt(day.money), n: CUSTOMERS, avg: avg.toFixed(1) }) + (record ? t("common.record") : "");
  }

  function endDay() {
    day.done = true; fryer = null; renderFryer(true);
    cust = null; $("bubble").classList.add("off"); $("queue").innerHTML = "";
    const avg = day.stars.reduce((a, b) => a + b, 0) / CUSTOMERS;
    const prev = store.get("langos-best", null);
    const record = prev == null || day.money > prev;
    if (record) store.set("langos-best", day.money);
    updateHud(); refreshButtons();
    const good = avg >= 2;
    endState = { avg, record };
    $("end-duo").innerHTML = Hedgehog.svg(pair[0], { pose: good ? "happy" : "stand", label: false }) + Hedgehog.svg(pair[1], { pose: good ? "happy" : "stand", flip: true, label: false });
    $("end-stars").innerHTML = day.stars.map((s) => `<span class="s${s}">${"★".repeat(s) || "✕"}</span>`).join("");
    renderEnd();
    $("end").hidden = false;
    if (good) { sfx.fanfare(); fx.burst({ y: innerHeight * 0.3 }); }
  }

  $("open").addEventListener("click", () => { sfx.unlock(); sfx.click(); $("intro").hidden = true; newDay(); });
  $("again").addEventListener("click", () => { $("end").hidden = true; newDay(); });

  document.addEventListener("langchange", () => {
    renderBins(); renderTicket(); renderSay(); updateHud(); renderEnd();
  });

  // first paint
  $("intro-duo").innerHTML = Hedgehog.svg(pair[0], { pose: "happy", label: false }) + Hedgehog.svg(pair[1], { flip: true, label: false });
  react.idle();
  day = { money: 0, served: 0, stars: [], done: true };
  renderBins(); updateHud(); renderSay();
  $("ticket").innerHTML = "";
  $("customer").innerHTML = "";
  setPatience(1);
})();
