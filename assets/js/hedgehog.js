/* ==========================================================================
   hedgehog.js — the two hedgehogs, from the watercolour painting
   assets/art/hedgehog.jpg, with the outfit drawn on top in SVG.

   The white paper around the painting is removed in the browser on load
   (flood fill from the edges), so the jpg can stay as it is.

     Hedgehog.load()                 -> [hedgehogA, hedgehogB] (saved or defaults)
     Hedgehog.save([a, b])
     Hedgehog.svg(cfg, opts)         -> HTML string (a <span class="hh">) for pages
         opts.pose   "stand" | "happy" | "sad"
         opts.flip   true = mirrored
     Hedgehog.image(cfg, opts)       -> Promise<canvas> for canvas games
     Hedgehog.ready                  -> Promise, resolves when the cut-out is done
     Hedgehog.ASPECT                 -> width / height of the sprite

   A config looks like:
     { name, fur, head, headColor, neck, neckColor, skirt, skirtColor, glasses }
   ========================================================================== */
(function () {
  "use strict";

  const SRC = (document.currentScript && document.currentScript.src.replace(/js\/hedgehog\.js.*$/, "art/hedgehog.jpg")) || "assets/art/hedgehog.jpg";
  // crop of the painting (511×768) that holds the hedgehog and its holly
  const CROP = { x: 14, y: 52, w: 462, h: 600 };
  const ASPECT = CROP.w / CROP.h;

  // fur colours are CSS filters on the painting (also used on canvas where supported)
  const FURS = [
    ["natural", "Natural", "none", "#b07a46"],
    ["caramel", "Caramelo", "sepia(.35) saturate(1.35) brightness(1.04)", "#c58a4a"],
    ["choco", "Chocolate", "brightness(.72) saturate(1.2) contrast(1.08)", "#6b4a33"],
    ["grey", "Cinza", "grayscale(.85) brightness(1.02)", "#8a8f98"],
    ["pink", "Rosa", "hue-rotate(-38deg) saturate(1.25)", "#e48aa5"],
    ["lilac", "Lilás", "hue-rotate(-95deg) saturate(.95)", "#9b7fd1"],
    ["blue", "Azul", "hue-rotate(175deg) saturate(.9)", "#4b7bd1"],
    ["mint", "Verde", "hue-rotate(70deg) saturate(.8)", "#4f9a6b"],
  ];
  const furFilter = (id) => (FURS.find((f) => f[0] === id) || FURS[0])[2];

  const PALETTE = {
    fur: FURS.map((f) => [f[0], f[1], f[3]]),
    colors: [
      ["#d7263d", "Vermelho"], ["#ff7eb6", "Rosa"], ["#ffffff", "Branco"], ["#2f6b3a", "Verde"],
      ["#f2c14e", "Dourado"], ["#4b7bd1", "Azul"], ["#9b5de5", "Roxo"], ["#1d1d1f", "Preto"],
    ],
  };

  const OPTIONS = {
    head: [["none", "Nada"], ["bow", "Laço"], ["beanie", "Gorro"], ["flower", "Flor"], ["crown", "Coroa"]],
    neck: [["none", "Nada"], ["scarf", "Cachecol"], ["bowtie", "Laço-gravata"]],
    skirt: [["none", "Nada"], ["skirt", "Saia"], ["dots", "Saia às bolinhas"]],
    glasses: [["none", "Nada"], ["sun", "De sol"], ["heart", "Corações"], ["round", "Redondos"]],
  };

  // like the two in the New Year painting: she has the red bow, he has the green scarf
  const DEFAULTS = [
    { name: "Chouriço", fur: "natural", head: "bow", headColor: "#d7263d", neck: "scarf", neckColor: "#d7263d", skirt: "none", skirtColor: "#ff7eb6", glasses: "none" },
    { name: "Casteiro", fur: "choco", head: "none", headColor: "#2f6b3a", neck: "scarf", neckColor: "#2f6b3a", skirt: "none", skirtColor: "#4b7bd1", glasses: "none" },
  ];

  const KEY = "hedgehogs2";
  const store = window.Jam ? window.Jam.store : { get: (k, f) => f, set() {} };
  function load() {
    const saved = store.get(KEY, null);
    if (!Array.isArray(saved) || saved.length !== 2) return DEFAULTS.map((d) => ({ ...d }));
    return saved.map((s, i) => ({ ...DEFAULTS[i], ...s }));
  }
  function save(list) { store.set(KEY, list); store.set("customized", true); }
  const customized = () => !!store.get("customized", false);

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const f = (c) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
    const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
    return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }
  const esc = (s) => String(s).replace(/[<>&"]/g, "");

  /* ------------------------------------------------- outfit (SVG, in painting coords) */
  // the head is tilted ~11° clockwise around (343, 296); eyes at ≈ (300,287) and (386,304)
  const TILT = "rotate(11 343 296)";

  function head(c) {
    const col = c.headColor, dark = shade(col, -0.32);
    if (c.head === "bow") return `<g transform="translate(398 196) rotate(22)">
      <path d="M0 0 C-30 -34 -62 -18 -54 8 C-48 28 -22 22 0 0Z" fill="${col}" stroke="${dark}" stroke-width="4"/>
      <path d="M0 0 C30 -34 62 -18 54 8 C48 28 22 22 0 0Z" fill="${col}" stroke="${dark}" stroke-width="4"/>
      <path d="M-6 6 l-16 30 l12 -2 l4 10z M6 6 l16 30 l-12 -2 l-4 10z" fill="${col}" stroke="${dark}" stroke-width="3" stroke-linejoin="round"/>
      <circle r="12" fill="${shade(col, 0.15)}" stroke="${dark}" stroke-width="4"/>
      <path d="M-44 -6 q8 -14 22 -8 M24 -10 q14 -6 22 6" stroke="#fff" stroke-opacity=".55" stroke-width="4" fill="none" stroke-linecap="round"/></g>`;
    if (c.head === "beanie") return `<g transform="${TILT} translate(0 16)">
      <path d="M232 238 C226 130 452 120 456 238Z" fill="${col}"/>
      <path d="M270 150 v82 M310 134 v100 M350 130 v104 M390 134 v100 M428 152 v80" stroke="${dark}" stroke-opacity=".35" stroke-width="6"/>
      <rect x="222" y="222" width="244" height="40" rx="20" fill="${shade(col, 0.22)}" stroke="${dark}" stroke-width="3"/>
      <circle cx="344" cy="122" r="28" fill="#fff" stroke="#ddd" stroke-width="3"/></g>`;
    if (c.head === "flower") {
      let p = "";
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        p += `<circle cx="${(Math.cos(a) * 18).toFixed(1)}" cy="${(Math.sin(a) * 18).toFixed(1)}" r="16" fill="${col}" stroke="${dark}" stroke-width="3"/>`;
      }
      return `<g transform="translate(402 206)">${p}<circle r="12" fill="#f2c14e" stroke="#c9952b" stroke-width="3"/></g>`;
    }
    if (c.head === "crown") return `<g transform="${TILT}">
      <path d="M278 212 L282 150 L310 182 L340 132 L370 182 L398 150 L402 212Z" fill="#f2c14e" stroke="#b8892f" stroke-width="5" stroke-linejoin="round"/>
      <circle cx="340" cy="190" r="10" fill="${col === "#f2c14e" ? "#d7263d" : col}"/>
      <circle cx="302" cy="196" r="6" fill="#fff"/><circle cx="378" cy="196" r="6" fill="#fff"/></g>`;
    return "";
  }

  function glasses(c) {
    const lens = (x, y, body) => `<g transform="translate(${x} ${y})">${body}</g>`;
    if (c.glasses === "sun") return `<g transform="${TILT}">
      <path d="M326 296 h34" stroke="#111" stroke-width="5"/>
      ${lens(300, 296, `<path d="M-30 -14 h56 q6 0 4 6 l-5 16 q-4 12 -18 12 h-18 q-14 0 -19 -12 l-4 -16 q-2 -6 4 -6z" fill="#141414"/><path d="M-20 -8 l16 0 l-12 14z" fill="#fff" opacity=".28"/>`)}
      ${lens(386, 296, `<path d="M-30 -14 h56 q6 0 4 6 l-5 16 q-4 12 -18 12 h-18 q-14 0 -19 -12 l-4 -16 q-2 -6 4 -6z" fill="#141414"/><path d="M-20 -8 l16 0 l-12 14z" fill="#fff" opacity=".28"/>`)}</g>`;
    if (c.glasses === "heart") {
      const h = `<path d="M0 22 C-32 2 -30 -22 -14 -22 C-7 -22 -2 -17 0 -12 C2 -17 7 -22 14 -22 C30 -22 32 2 0 22Z" fill="#ff4d8d" fill-opacity=".85" stroke="#d61f69" stroke-width="4"/>`;
      return `<g transform="${TILT}"><path d="M326 294 h34" stroke="#d61f69" stroke-width="4"/>${lens(300, 296, h)}${lens(386, 296, h)}</g>`;
    }
    if (c.glasses === "round") {
      const r = `<circle r="25" fill="#fff" fill-opacity=".15" stroke="#c9952b" stroke-width="5"/>`;
      return `<g transform="${TILT}"><path d="M325 294 h36" stroke="#c9952b" stroke-width="5"/>${lens(300, 296, r)}${lens(386, 296, r)}</g>`;
    }
    return "";
  }

  function neck(c) {
    const col = c.neckColor, dark = shade(col, -0.3), light = shade(col, 0.3);
    if (c.neck === "scarf") return `<g>
      <path d="M238 352 C290 392 390 410 450 386 L456 414 C392 446 282 428 230 384Z" fill="${col}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M262 372 l8 34 M300 388 l4 36 M340 396 l2 36 M380 398 l0 34 M420 392 l-4 32" stroke="${light}" stroke-width="7" opacity=".6"/>
      <path d="M262 392 C252 430 250 470 256 500 L292 494 C288 462 292 430 298 404Z" fill="${col}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M262 500 l-3 16 M272 499 l-2 16 M282 497 l-1 16 M291 495 l0 15" stroke="${dark}" stroke-width="4" stroke-linecap="round"/></g>`;
    if (c.neck === "bowtie") return `<g transform="translate(350 392) rotate(9)">
      <path d="M0 0 l-34 -18 l2 38z M0 0 l34 -18 l-2 38z" fill="${col}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/>
      <circle r="9" fill="${shade(col, 0.15)}" stroke="${dark}" stroke-width="4"/></g>`;
    return "";
  }

  function skirt(c) {
    if (c.skirt === "none") return "";
    const col = c.skirtColor, dark = shade(col, -0.28);
    let dots = "";
    if (c.skirt === "dots") {
      const dot = col === "#ffffff" ? "#d7263d" : "#fff";
      [[200, 540], [240, 556], [280, 546], [320, 560], [360, 548], [400, 540], [222, 586], [262, 592], [302, 596], [342, 592], [382, 580]]
        .forEach(([x, y]) => { dots += `<circle cx="${x}" cy="${y}" r="7" fill="${dot}" opacity=".9"/>`; });
    }
    let hem = "M432 586";
    for (let x = 432; x > 168; x -= 22) hem += ` Q${x - 11} ${606 + (x % 44 ? 4 : 0)} ${x - 22} 592`;
    return `<g><path d="M196 514 Q310 494 420 508 L440 586 ${hem.slice(9)} L168 600Z" fill="${col}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/>${dots}
      <path d="M198 516 Q310 497 418 511" stroke="${dark}" stroke-width="6" fill="none"/></g>`;
  }

  function extras(pose) {
    if (pose === "sad") return `<path d="M392 322 q-10 18 0 24 q10 -6 0 -24z" fill="#7ad3ff" stroke="#3a8fc4" stroke-width="2"/>`;
    if (pose === "happy") return `<g fill="#f2c14e"><path d="M440 150 l6 14 l14 6 l-14 6 l-6 14 l-6 -14 l-14 -6 l14 -6z"/><path d="M200 120 l4 9 l9 4 l-9 4 l-4 9 l-4 -9 l-9 -4 l9 -4z"/></g>`;
    return "";
  }

  function outfit(c, pose) {
    return `<svg class="hh-fit" xmlns="http://www.w3.org/2000/svg" viewBox="${CROP.x} ${CROP.y} ${CROP.w} ${CROP.h}" aria-hidden="true">${skirt(c)}${neck(c)}${glasses(c)}${head(c)}${extras(pose)}</svg>`;
  }

  /* ------------------------------------------------- cut-out of the painting */
  let spriteURL = "", spriteCanvas = null;
  const ready = new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const W = CROP.w, H = CROP.h;
      const c = document.createElement("canvas"); c.width = W; c.height = H;
      const g = c.getContext("2d", { willReadFrequently: true });
      g.drawImage(img, CROP.x, CROP.y, W, H, 0, 0, W, H);
      const data = g.getImageData(0, 0, W, H), d = data.data;
      // "paper": light and grey-ish. Flood-fill it from the edges so white inside the painting stays.
      const isPaper = (i) => { const r = d[i], gg = d[i + 1], b = d[i + 2]; const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); return mx > 196 && mx - mn < 26; };
      const seen = new Uint8Array(W * H), stack = [];
      for (let x = 0; x < W; x++) stack.push(x, (H - 1) * W + x);
      for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1);
      while (stack.length) {
        const p = stack.pop();
        if (seen[p]) continue;
        if (!isPaper(p * 4)) continue;
        seen[p] = 1;
        const x = p % W, y = (p / W) | 0;
        if (x > 0) stack.push(p - 1); if (x < W - 1) stack.push(p + 1);
        if (y > 0) stack.push(p - W); if (y < H - 1) stack.push(p + W);
      }
      for (let p = 0; p < W * H; p++) {
        if (seen[p]) { d[p * 4 + 3] = 0; continue; }
        // soften the edge: pixels next to removed paper fade by how light they are
        const x = p % W, y = (p / W) | 0;
        const edge = (x > 0 && seen[p - 1]) || (x < W - 1 && seen[p + 1]) || (y > 0 && seen[p - W]) || (y < H - 1 && seen[p + W]);
        if (edge) { const i = p * 4; const l = (d[i] + d[i + 1] + d[i + 2]) / 3; d[i + 3] = Math.max(60, Math.min(255, (255 - l) * 4)); }
      }
      g.putImageData(data, 0, 0);
      spriteCanvas = c;
      try { spriteURL = c.toDataURL("image/png"); } catch (e) { spriteURL = SRC; }
      document.querySelectorAll("img.hh-img").forEach((el) => { el.src = spriteURL; });
      resolve();
    };
    img.onerror = () => resolve();
    img.src = SRC;
  });

  // styles for the composite, injected once
  const css = document.createElement("style");
  css.textContent = `.hh{position:relative;display:inline-block;width:100%;aspect-ratio:${CROP.w}/${CROP.h};line-height:0;vertical-align:bottom}
.hh>img,.hh>svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.hh>img{object-fit:contain;filter:var(--fur,none) drop-shadow(0 6px 4px rgba(0,0,0,.25))}
.hh.flip{transform:scaleX(-1)}
.hh.sad>img,.hh.sad>svg{transform:rotate(-6deg) translateY(2%);filter:var(--fur,none) saturate(.75)}
.hh.happy{animation:hh-hop .9s ease-in-out infinite}
.hh.flip.happy{animation-name:hh-hop-f}
@keyframes hh-hop{50%{transform:translateY(-6%)}}
@keyframes hh-hop-f{0%,100%{transform:scaleX(-1)}50%{transform:scaleX(-1) translateY(-6%)}}`;
  document.head.appendChild(css);

  function svg(c, o = {}) {
    const pose = o.pose || "stand";
    const cls = `hh${o.flip ? " flip" : ""}${pose === "happy" || pose === "sad" ? " " + pose : ""}`;
    const label = o.label === false ? 'aria-hidden="true"' : `role="img" aria-label="${esc(c.name || "Ouriço")}"`;
    const fur = furFilter(c.fur);
    return `<span class="${cls}" ${label} style="--fur:${fur}"><img class="hh-img" alt="" src="${spriteURL || SRC.replace(/hedgehog\.jpg$/, "hedgehog.jpg")}" style="${spriteURL ? "" : "opacity:0"}" onload="this.style.opacity=''">${outfit(c, pose)}</span>`;
  }

  /** Composite (painting + outfit) on a canvas, for canvas games. Height in px. */
  async function image(c, o = {}) {
    await ready;
    const H = o.px || 300, W = Math.round(H * ASPECT);
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const g = cv.getContext("2d");
    const fur = furFilter(c.fur);
    if (spriteCanvas) {
      if (fur !== "none" && "filter" in g) g.filter = fur;
      g.drawImage(spriteCanvas, 0, 0, W, H);
      g.filter = "none";
    }
    const over = await new Promise((res) => {
      const im = new Image();
      im.onload = () => res(im); im.onerror = () => res(null);
      im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(outfit(c, o.pose).replace("<svg ", `<svg width="${W}" height="${H}" `));
    });
    if (over) g.drawImage(over, 0, 0, W, H);
    return cv;
  }

  window.Hedgehog = { PALETTE, OPTIONS, DEFAULTS, ASPECT, load, save, customized, svg, image, shade, ready };
})();
