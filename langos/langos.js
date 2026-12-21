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
    ["🐻", "Bence"], ["🦊", "Zsófi"], ["🐰", "Lili"], ["🐼", "Ádám"], ["🐨", "Réka"], ["🦉", "Máté"],
    ["🐸", "Dóra"], ["🐷", "Gergő"], ["🐱", "Anna"], ["🐶", "Péter"], ["🦌", "Kata"], ["🐧", "Laci"],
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

  /* --------------------------------------------- shared SVG gradients */
  document.body.insertAdjacentHTML("afterbegin", `<svg class="lg-defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>
    <radialGradient id="lg-shade" cx=".44" cy=".38" r=".62"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".45" stop-color="#fff" stop-opacity=".06"/><stop offset=".78" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></radialGradient>
    <radialGradient id="lg-cream" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#fbf6ea"/><stop offset="1" stop-color="#e8dcc0"/></radialGradient>
    <linearGradient id="lg-ham" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f9bcc5"/><stop offset="1" stop-color="#e2788c"/></linearGradient>
    <radialGradient id="lg-saus" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="#e0654a"/><stop offset=".7" stop-color="#b3361f"/><stop offset="1" stop-color="#7d2113"/></radialGradient>
    <linearGradient id="lg-pot" x1="0" x2="1"><stop offset="0" stop-color="#171a27"/><stop offset=".22" stop-color="#4b526c"/><stop offset=".34" stop-color="#6c7592"/><stop offset=".5" stop-color="#363c53"/><stop offset="1" stop-color="#12141f"/></linearGradient>
    <linearGradient id="lg-rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c3cadc"/><stop offset="1" stop-color="#5a6179"/></linearGradient>
    <radialGradient id="lg-oil" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#ffe08a"/><stop offset=".55" stop-color="#eaa53a"/><stop offset="1" stop-color="#a8621a"/></radialGradient>
    <linearGradient id="lg-flame" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#4b7bff"/><stop offset=".35" stop-color="#ffb02e"/><stop offset="1" stop-color="#ff5a1f" stop-opacity="0"/></linearGradient>
    <linearGradient id="lg-cloth" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
    <linearGradient id="lg-bowl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfdff"/><stop offset="1" stop-color="#c9d4e8"/></linearGradient>
    <linearGradient id="lg-board" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9a46a"/><stop offset="1" stop-color="#9c6536"/></linearGradient>
    <radialGradient id="lg-coin" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff6c2"/><stop offset=".55" stop-color="#f2c14e"/><stop offset="1" stop-color="#b8861f"/></radialGradient>
    <linearGradient id="lg-till" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e04a4a"/><stop offset="1" stop-color="#8e1a24"/></linearGradient>
    <linearGradient id="lg-brass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b8861f"/><stop offset=".5" stop-color="#ffe08a"/><stop offset="1" stop-color="#b8861f"/></linearGradient>
  </defs></svg>`);

  /* ------------------------------------------------------- lángos art */
  // Seeded random so a lángos keeps the same look while it's redrawn.
  function rng(seed) { let x = seed || 1; return () => (x = (x * 16807) % 2147483647) / 2147483647; }

  function doughColor(d) {
    const stops = [[0, [246, 228, 184]], [Z.gold, [236, 178, 84]], [Z.dark, [204, 128, 46]], [Z.burnt, [128, 70, 26]], [1, [52, 33, 16]]];
    for (let i = 1; i < stops.length; i++) {
      if (d <= stops[i][0]) {
        const [a0, c0] = stops[i - 1], [a1, c1] = stops[i], k = (d - a0) / (a1 - a0);
        return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * k)).join(",")})`;
      }
    }
    return "rgb(52,33,16)";
  }
  const doughVars = (d) => ({ "--dough": doughColor(d), "--rim": doughColor(Math.min(1, d + 0.14)), "--puff": (0.25 + 0.75 * Math.min(1, d / Z.gold)).toFixed(3) });
  const varStyle = (o) => Object.entries(o).map(([k, v]) => `${k}:${v}`).join(";");

  // smooth closed blob through points (quadratic curves via midpoints)
  function blob(r, cx, cy, rx, ry, n, wob) {
    const p = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, k = 1 + (r() - 0.5) * wob; p.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); }
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let m = mid(p[n - 1], p[0]), d = `M${m[0].toFixed(1)} ${m[1].toFixed(1)}`;
    for (let i = 0; i < n; i++) { const q = mid(p[i], p[(i + 1) % n]); d += `Q${p[i][0].toFixed(1)} ${p[i][1].toFixed(1)} ${q[0].toFixed(1)} ${q[1].toFixed(1)}`; }
    return d + "Z";
  }

  // the dough itself (colours come from CSS variables so the fryer can recolour it cheaply)
  function langosBase(l) {
    const r = rng(l.seed);
    const outer = blob(r, 100, 80, 88, 64, 14, 0.14);
    const inner = blob(r, 100, 78, 76, 53, 12, 0.12);
    let s = `<ellipse cx="102" cy="88" rx="88" ry="62" fill="#000" opacity=".22"/>
      <path d="${outer}" style="fill:var(--rim)"/><path d="${inner}" style="fill:var(--dough)"/><path d="${inner}" fill="url(#lg-shade)"/>`;
    for (let i = 0; i < 11; i++) {
      const a = r() * Math.PI * 2, dd = Math.sqrt(r()) * 0.85;
      const x = 100 + Math.cos(a) * 66 * dd, y = 78 + Math.sin(a) * 44 * dd, rx = 5 + r() * 8, ry = rx * (0.6 + r() * 0.2);
      s += `<g class="pb"><ellipse cx="${x.toFixed(1)}" cy="${(y + 1.5).toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" style="fill:var(--rim)" opacity=".7"/>
        <ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(rx * 0.86).toFixed(1)}" ry="${(ry * 0.8).toFixed(1)}" style="fill:var(--dough)"/>
        <ellipse cx="${(x - rx * 0.3).toFixed(1)}" cy="${(y - ry * 0.35).toFixed(1)}" rx="${(rx * 0.35).toFixed(1)}" ry="${(ry * 0.25).toFixed(1)}" fill="#fff" opacity=".55"/></g>`;
    }
    s += `<path d="M44 62 Q58 40 92 36" stroke="#fff" stroke-opacity=".45" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M140 112 Q156 104 164 88" stroke="#fff" stroke-opacity=".22" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    return s;
  }

  function langosSVG(l) {
    let s = `<svg class="lg" viewBox="0 0 200 160" aria-hidden="true" style="${varStyle(doughVars(l.done))}">${langosBase(l)}`;
    l.tops.forEach((k, i) => { s += toppingSVG(k, rng(l.seed + k.length * 31 + i * 7)); });
    return s + "</svg>";
  }

  // dots as one path: zero-length segments with round caps
  const dots = (pts) => pts.map(([x, y]) => `M${x.toFixed(1)} ${y.toFixed(1)}h.01`).join("");

  function toppingSVG(k, r) {
    const spot = (pad = 0) => { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * (1 - pad); return [100 + Math.cos(a) * 62 * d, 78 + Math.sin(a) * 40 * d]; };
    const many = (n, pad) => Array.from({ length: n }, () => spot(pad));
    let s = "";
    switch (k) {
      case "tejfol": {
        const d = blob(r, 100, 78, 52, 34, 10, 0.3);
        s += `<path d="${d}" fill="#000" opacity=".12" transform="translate(2 4)"/><path d="${d}" fill="url(#lg-cream)"/>
          <path d="M78 74 Q92 62 112 70 Q124 78 110 86 Q96 92 90 82" fill="none" stroke="#e6dac0" stroke-width="2.4" stroke-linecap="round"/>
          <ellipse cx="86" cy="66" rx="15" ry="5" fill="#fff" transform="rotate(-12 86 66)"/><ellipse cx="118" cy="88" rx="5" ry="2" fill="#fff" opacity=".9"/>`;
        break;
      }
      case "sajt": {
        let sh = "", c1 = "", c2 = "", c3 = "";
        for (let i = 0; i < 64; i++) {
          const [x, y] = spot(0.04), a = r() * Math.PI, L = 7 + r() * 7, bend = (r() - 0.5) * 8;
          const x2 = x + Math.cos(a) * L, y2 = y + Math.sin(a) * L * 0.7, mx = (x + x2) / 2 + bend, my = (y + y2) / 2 - Math.abs(bend);
          const seg = `M${x.toFixed(1)} ${y.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
          sh += seg; const q = r(); if (q < 0.4) c1 += seg; else if (q < 0.8) c2 += seg; else c3 += seg;
        }
        s += `<path d="${sh}" stroke="#a8700c" stroke-opacity=".45" stroke-width="4" fill="none" stroke-linecap="round" transform="translate(.8 1.6)"/>
          <path d="${c1}" stroke="#ffd23f" stroke-width="2.8" fill="none" stroke-linecap="round"/>
          <path d="${c2}" stroke="#f5be26" stroke-width="2.8" fill="none" stroke-linecap="round"/>
          <path d="${c3}" stroke="#ffe892" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
        break;
      }
      case "fokhagyma":
        s += many(5, 0.2).map(([x, y]) => `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(8 + r() * 8).toFixed(1)}" ry="${(4 + r() * 4).toFixed(1)}" fill="#fff3b0" opacity=".35"/>`).join("");
        s += `<path d="${dots(many(30))}" stroke="#d8cba0" stroke-width="5" stroke-linecap="round"/>`;
        s += `<path d="${dots(many(30))}" stroke="#fbf6e4" stroke-width="3.6" stroke-linecap="round"/>`;
        s += `<path d="${dots(many(14))}" stroke="#4f8a3a" stroke-width="2.6" stroke-linecap="round"/>`;
        break;
      case "sonka":
        for (let i = 0; i < 8; i++) {
          const [x, y] = spot(0.16), a = r() * 120 - 60;
          s += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(0)})"><path d="M-10 -6 Q0 -10 10 -6 Q12 0 9 7 Q0 10 -9 7 Q-12 0 -10 -6Z" fill="url(#lg-ham)" stroke="#c75c6f" stroke-width="1.2"/>
            <path d="M-7 -2 Q0 1 7 -3" stroke="#fff2f0" stroke-width="1.6" fill="none" opacity=".85"/><ellipse cx="-4" cy="-4" rx="3" ry="1.2" fill="#fff" opacity=".5"/></g>`;
        }
        break;
      case "hagyma":
        for (let i = 0; i < 8; i++) {
          const [x, y] = spot(0.15), rx = 8 + r() * 4, ry = 5 + r() * 3, a = r() * 180;
          s += `<g transform="rotate(${a.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"><ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="none" stroke="#6e2468" stroke-width="3.4"/>
            <ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(rx - 1.6).toFixed(1)}" ry="${(ry - 1.6).toFixed(1)}" fill="none" stroke="#e2b6df" stroke-width="1.3"/></g>`;
        }
        break;
      case "kolbasz":
        for (let i = 0; i < 8; i++) {
          const [x, y] = spot(0.18);
          s += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><ellipse cx="1" cy="2" rx="9.5" ry="8" fill="#000" opacity=".18"/><ellipse rx="9.5" ry="8" fill="url(#lg-saus)" stroke="#5e1a0f" stroke-width="1.4"/>
            <path d="${dots([[-3, -2], [3, 1], [-1, 4], [4, -4]])}" stroke="#f6d0c0" stroke-width="2.2" stroke-linecap="round"/><path d="M-6 -3 Q-3 -7 2 -6" stroke="#fff" stroke-opacity=".5" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>`;
        }
        break;
      case "paprika":
        s += `<path d="${dots(many(50))}" stroke="#c81e32" stroke-width="2.2" stroke-linecap="round"/>`;
        s += `<path d="${dots(many(40))}" stroke="#e2552a" stroke-width="1.6" stroke-linecap="round"/>`;
        break;
    }
    return s;
  }

  /* ---------------------------------------------- ingredient icons */
  // drawn little bowls/boards, viewBox 0 0 64 48
  const bowl = (band = "#2f5fae", dot = "#d7263d") => `<ellipse cx="32" cy="45" rx="22" ry="3" fill="#000" opacity=".25"/>
    <path d="M6 24 Q8 45 32 45 Q56 45 58 24Z" fill="url(#lg-bowl)" stroke="#8796b8" stroke-width="1.2"/>
    <path d="M10 31 Q32 38 54 31" stroke="${band}" stroke-width="2.6" fill="none"/>
    <path d="${dots([[18, 36.5], [26, 38.6], [38, 38.6], [46, 36.5]])}" stroke="${dot}" stroke-width="3" stroke-linecap="round"/>`;
  const rimTop = `<ellipse cx="32" cy="24" rx="26" ry="5.5" fill="#eef2fa" stroke="#8796b8" stroke-width="1.2"/>`;
  const board = `<ellipse cx="32" cy="44" rx="27" ry="3" fill="#000" opacity=".25"/><rect x="5" y="33" width="54" height="10" rx="5" fill="url(#lg-board)" stroke="#6e4524" stroke-width="1"/>`;
  const ICONS = {
    dough: `${board}<ellipse cx="32" cy="27" rx="21" ry="12" fill="#f4e2b8"/><ellipse cx="32" cy="24" rx="19" ry="10" fill="#fbefd2"/>
      <ellipse cx="25" cy="20" rx="7" ry="3" fill="#fff" opacity=".8"/><path d="${dots([[12, 36], [50, 37], [44, 34], [20, 38], [56, 31]])}" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`,
    fokhagyma: `${bowl()}${rimTop}
      <g transform="translate(25 19)"><path d="M0 -12 C-10 -6 -12 4 -7 7 C-3 9 3 9 7 7 C12 4 10 -6 0 -12Z" fill="#fbf6e8" stroke="#c9b991" stroke-width="1.2"/><path d="M0 -10 Q-4 0 -2 8 M0 -10 Q4 0 3 8" stroke="#c9a6c9" stroke-width="1.2" fill="none"/><path d="M0 -12 l-1 -5" stroke="#b9a37a" stroke-width="1.6" stroke-linecap="round"/></g>
      <g transform="translate(40 21) scale(.85)"><path d="M0 -12 C-10 -6 -12 4 -7 7 C-3 9 3 9 7 7 C12 4 10 -6 0 -12Z" fill="#fbf6e8" stroke="#c9b991" stroke-width="1.2"/><path d="M0 -10 Q-4 0 -2 8 M0 -10 Q4 0 3 8" stroke="#c9a6c9" stroke-width="1.2" fill="none"/></g>`,
    tejfol: `${bowl("#2a9d5c", "#f2c14e")}${rimTop}<path d="M10 25 Q14 12 26 14 Q32 6 40 12 Q52 12 54 25Z" fill="url(#lg-cream)"/>
      <path d="M24 18 Q32 13 40 17" stroke="#e6dac0" stroke-width="1.6" fill="none" stroke-linecap="round"/><ellipse cx="22" cy="18" rx="5" ry="2" fill="#fff"/>
      <path d="M44 20 L58 4" stroke="#b9c2d6" stroke-width="3.4" stroke-linecap="round"/>`,
    sajt: `${board}<path d="M10 34 L14 18 L48 12 L54 30Z" fill="#f5be26"/><path d="M14 18 L48 12 L54 30 L50 31Z" fill="#ffd84a"/><path d="M10 34 L14 18 L50 31Z" fill="#ffe27a"/>
      <ellipse cx="26" cy="26" rx="3" ry="2" fill="#e0a514"/><ellipse cx="37" cy="21" rx="2.4" ry="1.6" fill="#e0a514"/><ellipse cx="18" cy="31" rx="2" ry="1.4" fill="#e0a514"/>
      <path d="M40 37 q3 -4 6 -1 M46 38 q3 -5 6 -2 M36 39 q2 -3 5 -1" stroke="#ffd23f" stroke-width="2" fill="none" stroke-linecap="round"/>`,
    sonka: `${bowl("#d7263d", "#2f5fae")}${rimTop}
      <path d="M12 24 Q14 10 30 12 Q34 20 28 26Z" fill="url(#lg-ham)" stroke="#c75c6f" stroke-width="1"/><path d="M26 25 Q30 8 46 10 Q52 18 44 26Z" fill="url(#lg-ham)" stroke="#c75c6f" stroke-width="1"/>
      <path d="M38 24 Q46 12 54 18 Q56 24 52 26Z" fill="#f29aa8" stroke="#c75c6f" stroke-width="1"/><path d="M18 18 Q24 16 27 20 M32 16 Q40 13 45 17" stroke="#fff2f0" stroke-width="1.6" fill="none"/>`,
    hagyma: `${board}<circle cx="22" cy="25" r="13" fill="#8e2f86"/><circle cx="22" cy="25" r="10" fill="#e9c4e6"/><circle cx="22" cy="25" r="8" fill="none" stroke="#9b4f96" stroke-width="1.6"/><circle cx="22" cy="25" r="4.5" fill="none" stroke="#9b4f96" stroke-width="1.6"/><circle cx="22" cy="25" r="1.6" fill="#9b4f96"/>
      <path d="M44 12 C32 16 33 34 44 35 C55 34 56 16 44 12Z" fill="#7a2672"/><path d="M44 12 C40 18 40 30 44 35" stroke="#a54d9c" stroke-width="1.4" fill="none"/><path d="M44 12 l2 -7" stroke="#6aa84f" stroke-width="2.2" stroke-linecap="round"/>
      <ellipse cx="40" cy="20" rx="2" ry="4" fill="#fff" opacity=".3"/>`,
    kolbasz: `${board}<path d="M8 28 Q20 10 46 14 Q58 16 58 22 Q56 27 46 24 Q24 22 14 32 Q8 34 8 28Z" fill="url(#lg-saus)" stroke="#5e1a0f" stroke-width="1.2"/>
      <path d="M18 22 Q30 15 46 17" stroke="#fff" stroke-opacity=".4" stroke-width="2" fill="none" stroke-linecap="round"/>
      <g transform="translate(26 35)"><ellipse rx="7" ry="5" fill="url(#lg-saus)" stroke="#5e1a0f" stroke-width="1"/><path d="${dots([[-2, -1], [2, 1], [0, -2]])}" stroke="#f6d0c0" stroke-width="1.8" stroke-linecap="round"/></g>
      <g transform="translate(40 36)"><ellipse rx="7" ry="5" fill="url(#lg-saus)" stroke="#5e1a0f" stroke-width="1"/><path d="${dots([[-2, 1], [2, -1], [1, 2]])}" stroke="#f6d0c0" stroke-width="1.8" stroke-linecap="round"/></g>`,
    paprika: `${bowl("#2a9d5c", "#d7263d")}${rimTop}<path d="M8 25 Q20 12 32 13 Q44 12 56 25Z" fill="#c81e32"/><path d="${dots([[20, 20], [28, 17], [36, 18], [44, 21], [32, 22], [24, 23]])}" stroke="#e2552a" stroke-width="2" stroke-linecap="round"/>
      <g transform="translate(48 13) rotate(30)"><path d="M0 -4 C8 -4 9 8 2 18 C0 20 -3 18 -3 14 C-4 6 -6 -4 0 -4Z" fill="#e0243a" stroke="#8e1426" stroke-width="1"/><path d="M-1 -4 q1 -5 5 -6" stroke="#2f6b3a" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M1 0 q2 6 0 12" stroke="#fff" stroke-opacity=".45" stroke-width="1.4" fill="none"/></g>`,
  };
  const icon = (k, cls = "ico") => `<svg class="${cls}" viewBox="0 0 64 48" aria-hidden="true">${ICONS[k]}</svg>`;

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

  $("till").innerHTML = `<svg viewBox="0 0 70 56" aria-hidden="true">
    <ellipse cx="35" cy="54" rx="30" ry="3" fill="#000" opacity=".3"/>
    <path d="M8 26 L62 26 L66 52 L4 52Z" fill="url(#lg-till)" stroke="#5c0f17" stroke-width="1.2"/>
    <rect x="4" y="44" width="62" height="8" rx="2" fill="url(#lg-brass)"/>
    <path d="M14 26 L18 8 L52 8 L56 26Z" fill="url(#lg-brass)" stroke="#8a6416" stroke-width="1"/>
    <rect x="22" y="11" width="26" height="9" rx="2" fill="#1d2a18"/><text x="35" y="18.5" text-anchor="middle" font-size="7.5" font-family="monospace" font-weight="700" fill="#7dffb0">Ft</text>
    <path d="${dots([[16, 32], [24, 32], [32, 32], [40, 32], [48, 32], [56, 32], [18, 38], [26, 38], [34, 38], [42, 38], [50, 38]])}" stroke="#fff4e0" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M56 26 Q66 14 62 6" stroke="#b8861f" stroke-width="2.4" fill="none"/><circle cx="62" cy="6" r="3.4" fill="#d7263d"/>
  </svg>`;

  // the fryer pot, built once; only CSS variables change while frying
  const ob = (x, y, r, d) => `<circle class="ob" cx="${x}" cy="${y}" r="${r}" style="animation-delay:${d}s"/>`;
  $("fryer").innerHTML = `<span class="glow" aria-hidden="true"></span>
    <svg class="pot" viewBox="0 0 200 150" aria-hidden="true">
      <g class="flames"><path d="M58 150 Q52 136 60 124 Q62 136 68 140 Q70 130 76 126 Q74 140 70 150Z" fill="url(#lg-flame)"/>
        <path d="M92 150 Q86 134 96 120 Q98 134 104 138 Q106 128 112 124 Q110 140 106 150Z" fill="url(#lg-flame)"/>
        <path d="M126 150 Q120 136 128 124 Q130 136 136 140 Q138 130 144 126 Q142 140 138 150Z" fill="url(#lg-flame)"/></g>
      <rect x="0" y="60" width="22" height="11" rx="5.5" fill="#23273a"/><rect x="178" y="60" width="22" height="11" rx="5.5" fill="#23273a"/>
      <path d="M10 50 L190 50 L179 122 Q176 138 158 138 L42 138 Q24 138 21 122Z" fill="url(#lg-pot)"/>
      <path d="M30 80 L36 124" stroke="#fff" stroke-opacity=".12" stroke-width="5" stroke-linecap="round"/>
      <ellipse cx="100" cy="50" rx="91" ry="27" fill="url(#lg-rim)"/>
      <ellipse cx="100" cy="51" rx="83" ry="22" fill="url(#lg-oil)"/>
      <g id="fry-slot" class="slot" transform="translate(100 52) scale(.68 .3) translate(-100 -80)"></g>
      <path d="M17 51 A83 22 0 0 0 183 51 Q100 64 17 51Z" fill="#c9821f" opacity=".42"/>
      <g class="bubbles">${ob(42, 54, 3, 0)}${ob(66, 64, 2.4, 0.4)}${ob(156, 56, 3, 0.2)}${ob(136, 66, 2.2, 0.7)}${ob(100, 69, 2.6, 0.55)}${ob(170, 48, 2, 0.9)}${ob(30, 46, 2, 0.3)}${ob(120, 36, 2, 0.8)}</g>
      <path d="M9 50 Q100 104 191 50" stroke="#2c3144" stroke-width="3" fill="none"/>
      <path d="M40 31 Q100 19 160 31" stroke="#fff" stroke-opacity=".4" stroke-width="2" fill="none" stroke-linecap="round"/>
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
      slot.innerHTML = fryer ? `<g class="dropin">${langosBase(fryer)}</g>` : "";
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
      fryer = { done: 0, seed: Math.floor(Math.random() * 1e6) + 1, tops: [] };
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
        setPatience(Math.max(0, cust.left / cust.patience));
        if (cust.left <= 0) finishCustomer(0, 0, undefined, false, 0, 0);
      }
    }
    raf = requestAnimationFrame(loop);
  }

  /* --------------------------------------------------------------- end */
  function renderEnd() {
    if (!endState) return;
    const { avg, record, good } = endState;
    $("end-h").textContent = t(avg >= 2.5 ? "lg.endTop" : avg >= 1.5 ? "lg.endOk" : "lg.endBad");
    $("end-text").textContent = t("lg.endText", { a: pair[0].name, b: pair[1].name, money: fmt(day.money), n: CUSTOMERS, avg: avg.toFixed(1) }) + (record ? t("common.record") : "");
    const art = $("end-art");
    if (good) { if (!art.getAttribute("src")) art.src = "../assets/art/champagne.webp"; art.hidden = false; } else art.hidden = true;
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
    endState = { avg, record, good };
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
