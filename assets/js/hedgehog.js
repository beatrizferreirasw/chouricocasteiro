/* ==========================================================================
   hedgehog.js — the two hedgehogs, drawn in SVG from a small config.

   Every game uses the same drawing, so the look picked in /personalizar
   shows up everywhere.

     Hedgehog.load()                 -> [hedgehogA, hedgehogB] (saved or defaults)
     Hedgehog.save([a, b])
     Hedgehog.svg(cfg, opts)         -> SVG markup string
         opts.pose   "stand" | "run" | "jump" | "happy" | "sad" | "ball"
         opts.frame  0 | 1  (legs, for running)
         opts.flip   true = facing left
         opts.px     width in pixels (height follows the 200×140 view box)
     Hedgehog.image(cfg, opts)       -> Promise<HTMLImageElement> (for canvas games)

   A config looks like:
     { name, spines, skin, eyes, head, headColor, neck, neckColor,
       skirt, skirtColor, glasses }
   ========================================================================== */
(function () {
  "use strict";

  const PALETTE = {
    spines: [
      ["#b07a46", "Caramelo"], ["#6b4a33", "Castanho"], ["#3f2a1d", "Chocolate"], ["#8a8f98", "Cinza"],
      ["#e48aa5", "Rosa"], ["#9b7fd1", "Lilás"], ["#4b7bd1", "Azul"], ["#4f9a6b", "Verde"],
    ],
    skin: [["#f3d9b8", "Bege"], ["#f6c7a8", "Pêssego"], ["#fff1d8", "Creme"], ["#d9b48a", "Chá"]],
    colors: [
      ["#d7263d", "Vermelho"], ["#ff7eb6", "Rosa"], ["#ffffff", "Branco"], ["#2a9d5c", "Verde"],
      ["#f2c14e", "Dourado"], ["#4b7bd1", "Azul"], ["#9b5de5", "Roxo"], ["#1d1d1f", "Preto"],
    ],
  };

  const OPTIONS = {
    eyes: [["round", "Redondos"], ["lashes", "Pestanas"], ["sparkle", "Brilhantes"], ["happy", "Felizes"]],
    head: [["none", "Nada"], ["bow", "Laço"], ["beanie", "Gorro"], ["flower", "Flor"], ["crown", "Coroa"]],
    neck: [["none", "Nada"], ["scarf", "Cachecol"], ["bowtie", "Laço-gravata"]],
    skirt: [["none", "Nada"], ["skirt", "Saia"], ["dots", "Saia às bolinhas"]],
    glasses: [["none", "Nada"], ["sun", "De sol"], ["heart", "Corações"], ["round", "Redondos"]],
  };

  const DEFAULTS = [
    { name: "Chouriço", spines: "#b07a46", skin: "#f6c7a8", eyes: "lashes", head: "bow", headColor: "#d7263d",
      neck: "none", neckColor: "#ffffff", skirt: "dots", skirtColor: "#ff7eb6", glasses: "none" },
    { name: "Casteiro", spines: "#6b4a33", skin: "#f3d9b8", eyes: "round", head: "beanie", headColor: "#2a9d5c",
      neck: "scarf", neckColor: "#d7263d", skirt: "none", skirtColor: "#4b7bd1", glasses: "sun" },
  ];

  const KEY = "hedgehogs";
  const store = window.Jam ? window.Jam.store : { get: (k, f) => f, set() {} };

  function load() {
    const saved = store.get(KEY, null);
    if (!Array.isArray(saved) || saved.length !== 2) return DEFAULTS.map((d) => ({ ...d }));
    return saved.map((s, i) => ({ ...DEFAULTS[i], ...s }));
  }
  function save(list) { store.set(KEY, list); store.set("customized", true); }
  const customized = () => !!store.get("customized", false);

  /* ------------------------------------------------------------- helpers */
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const f = (c) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
    r = f(r); g = f(g); b = f(b);
    return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }
  const esc = (s) => String(s).replace(/[<>&"]/g, "");

  /** Zig-zag spikes along an ellipse arc (angles in degrees, y up). */
  function spikePath(cx, cy, rx, ry, a0, a1, n, inner) {
    let d = "";
    for (let i = 0; i <= n * 2; i++) {
      const a = ((a0 + (a1 - a0) * (i / (n * 2))) * Math.PI) / 180;
      const k = i % 2 ? 1 : inner;
      const x = cx + Math.cos(a) * rx * k, y = cy - Math.sin(a) * ry * k;
      d += (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
    }
    return d;
  }

  /* --------------------------------------------------------------- parts */
  function eyes(c, pose) {
    const ink = "#1a1a1a";
    const style = pose === "happy" ? "happy" : pose === "sad" ? "sad" : c.eyes;
    if (style === "happy") return `<path d="M143 103 Q150 93 157 103" fill="none" stroke="${ink}" stroke-width="3.4" stroke-linecap="round"/>`;
    if (style === "sad") return `<path d="M143 97 Q150 103 157 97" fill="none" stroke="${ink}" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M151 108 q-4 7 0 9 q4 -2 0 -9z" fill="#7ad3ff"/>`;
    const big = style === "sparkle";
    let s = `<ellipse cx="150" cy="100" rx="${big ? 7 : 5.6}" ry="${big ? 8.6 : 7}" fill="${ink}"/>
      <circle cx="${big ? 152.5 : 152}" cy="${big ? 96.5 : 97.5}" r="${big ? 2.8 : 2.1}" fill="#fff"/>`;
    if (big) s += `<circle cx="147.5" cy="104" r="1.4" fill="#fff"/>`;
    if (style === "lashes") s += `<path d="M144.5 94 l-4 -4.5 M148.5 92.6 l-1.4 -5.8 M153 93 l1.6 -5.4" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`;
    return s;
  }

  function glasses(c) {
    if (c.glasses === "sun") return `<g>
      <path d="M123 95 L140 97" stroke="#111" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M139 92 h22 q3 0 2.4 3 l-2 9 q-1.4 5 -7 5 h-7 q-6 0 -8 -6 l-2 -8 q-.5 -3 2.6 -3z" fill="#141414"/>
      <path d="M143 95 l8 0 l-6 8z" fill="#fff" opacity=".25"/>
      <path d="M162 98 Q170 96 177 103" stroke="#111" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>`;
    if (c.glasses === "heart") return `<g>
      <path d="M123 95 L139 98" stroke="#d61f69" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M150 112 C136 103 136 90 144 90 C147 90 149 92 150 94 C151 92 153 90 156 90 C164 90 164 103 150 112Z" fill="#ff4d8d" fill-opacity=".88" stroke="#d61f69" stroke-width="1.6"/>
      <path d="M144 94 q2 -1 3 1" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <path d="M161 98 Q170 96 177 103" stroke="#d61f69" stroke-width="2.2" fill="none" stroke-linecap="round"/></g>`;
    if (c.glasses === "round") return `<g fill="none" stroke="#c9952b" stroke-width="2.4" stroke-linecap="round">
      <path d="M123 95 L140 98"/><circle cx="150" cy="100" r="10.5" fill="#fff" fill-opacity=".18"/>
      <path d="M160.5 99 Q170 96 177 103"/></g>`;
    return "";
  }

  function head(c) {
    const col = c.headColor, dark = shade(col, -0.3);
    if (c.head === "bow") return `<g transform="rotate(-14 124 60)">
      <path d="M124 61 C110 44 97 52 101 64 C104 74 115 71 124 61Z" fill="${col}" stroke="${dark}" stroke-width="2"/>
      <path d="M124 61 C138 44 151 52 147 64 C144 74 133 71 124 61Z" fill="${col}" stroke="${dark}" stroke-width="2"/>
      <path d="M121 64 l-6 12 l5 -1 l2 4z M127 64 l6 12 l-5 -1 l-2 4z" fill="${col}" stroke="${dark}" stroke-width="1.6" stroke-linejoin="round"/>
      <circle cx="124" cy="61.5" r="5.6" fill="${shade(col, 0.15)}" stroke="${dark}" stroke-width="2"/>
      <path d="M106 58 q4 -6 10 -3" stroke="#fff" stroke-opacity=".5" stroke-width="2" fill="none" stroke-linecap="round"/></g>`;
    if (c.head === "beanie") return `<g transform="rotate(16 132 70)">
      <path d="M104 76 C104 42 160 40 162 76Z" fill="${col}"/>
      <path d="M116 48 v26 M128 44 v32 M140 44 v32 M152 50 v26" stroke="${dark}" stroke-opacity=".35" stroke-width="2"/>
      <rect x="100" y="70" width="66" height="13" rx="6.5" fill="${shade(col, 0.25)}" stroke="${dark}" stroke-width="1.5"/>
      <circle cx="133" cy="40" r="9" fill="#fff" stroke="#ddd" stroke-width="1.5"/></g>`;
    if (c.head === "flower") {
      let p = "";
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        p += `<circle cx="${(126 + Math.cos(a) * 8).toFixed(1)}" cy="${(62 + Math.sin(a) * 8).toFixed(1)}" r="7" fill="${col}" stroke="${dark}" stroke-width="1.4"/>`;
      }
      return `<g>${p}<circle cx="126" cy="62" r="5.4" fill="#f2c14e" stroke="#c9952b" stroke-width="1.4"/>
        <path d="M118 70 q-6 6 -4 12" stroke="#2a9d5c" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
    }
    if (c.head === "crown") return `<g transform="rotate(10 130 62)">
      <path d="M108 72 L110 48 L120 60 L129 42 L138 60 L148 48 L150 72Z" fill="#f2c14e" stroke="#b8892f" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="129" cy="64" r="3.6" fill="${col === "#f2c14e" ? "#d7263d" : col}"/>
      <circle cx="116" cy="66" r="2.4" fill="#fff"/><circle cx="142" cy="66" r="2.4" fill="#fff"/></g>`;
    return "";
  }

  function neck(c) {
    const col = c.neckColor, dark = shade(col, -0.3);
    if (c.neck === "scarf") return `<g>
      <path d="M104 92 C114 108 118 128 114 146 L128 147 C132 126 126 104 117 87Z" fill="${col}" stroke="${dark}" stroke-width="1.6"/>
      <path d="M108 103 l12 -3 M112 116 l13 -2 M113 130 l14 -1" stroke="#fff" stroke-opacity=".7" stroke-width="3"/>
      <path d="M116 138 l-12 26 l12 3 l9 -26z" fill="${col}" stroke="${dark}" stroke-width="1.6"/>
      <path d="M105 162 l-2 5 M109 163 l-1 5 M113 164 l0 5" stroke="${dark}" stroke-width="1.6" stroke-linecap="round"/></g>`;
    if (c.neck === "bowtie") return `<g>
      <path d="M127 136 l-14 -8 l1 17z M127 136 l14 -8 l-1 17z" fill="${col}" stroke="${dark}" stroke-width="1.8" stroke-linejoin="round"/>
      <circle cx="127" cy="136.5" r="3.8" fill="${shade(col, 0.15)}" stroke="${dark}" stroke-width="1.6"/></g>`;
    return "";
  }

  function skirt(c) {
    if (c.skirt === "none") return "";
    const col = c.skirtColor, dark = shade(col, -0.28);
    let dots = "";
    if (c.skirt === "dots") {
      const dot = col === "#ffffff" ? "#d7263d" : "#fff";
      [[66, 146], [86, 152], [106, 146], [126, 152], [144, 146], [76, 160], [98, 161], [120, 161], [138, 159], [58, 158]]
        .forEach(([x, y]) => { dots += `<circle cx="${x}" cy="${y}" r="3" fill="${dot}" opacity=".9"/>`; });
    }
    return `<g>
      <path d="M52 136 Q100 126 150 136 L160 162 Q154 168 146 163 Q138 169 130 164 Q122 170 114 165 Q106 170 98 165 Q90 170 82 165 Q74 170 66 164 Q58 169 50 163 Q42 168 40 162Z" fill="${col}" stroke="${dark}" stroke-width="2" stroke-linejoin="round"/>
      ${dots}
      <path d="M54 137 Q100 128 149 137" stroke="${dark}" stroke-width="3" fill="none"/></g>`;
  }

  /* --------------------------------------------------------------- draw */
  function body(c, o) {
    const sp = c.spines, spDark = shade(sp, -0.35), spLight = shade(sp, 0.22);
    const sk = c.skin, skDark = shade(sk, -0.18), skDeep = shade(sk, -0.38);
    const pose = o.pose || "stand";

    if (pose === "ball") {
      return `<g>
        <path d="${spikePath(100, 106, 66, 62, -90, 270, 26, 0.78)}Z" fill="${spDark}"/>
        <path d="${spikePath(98, 104, 54, 50, -80, 280, 22, 0.8)}Z" fill="${sp}"/>
        <path d="${spikePath(96, 100, 36, 32, 40, 200, 8, 0.75)}" fill="none" stroke="${spLight}" stroke-width="2" stroke-linejoin="round" opacity=".7"/>
        <ellipse cx="140" cy="118" rx="22" ry="20" fill="${sk}"/>
        <path d="M136 112 Q141 107 146 112" fill="none" stroke="#1a1a1a" stroke-width="3" stroke-linecap="round"/>
        <circle cx="160" cy="118" r="5" fill="#2a1d18"/>
        <ellipse cx="146" cy="124" rx="5" ry="3" fill="#ff8fab" opacity=".55"/>
      </g>`;
    }

    // legs (behind the body): run frames swing them, jump tucks them
    let bx = 72, fx = 130, by = 154, fy = 154;
    if (pose === "run") {
      if (o.frame) { bx -= 9; fx += 9; by -= 2; } else { bx += 9; fx -= 9; fy -= 5; }
    } else if (pose === "jump") { bx -= 6; fx += 8; by -= 6; fy -= 8; }
    const legs = `<ellipse cx="${bx}" cy="${by}" rx="13" ry="8" fill="${skDeep}"/><ellipse cx="${fx}" cy="${fy}" rx="13" ry="8" fill="${skDeep}"/>`;

    const spikes = `
      <path d="${spikePath(92, 110, 76, 66, 205, 28, 20, 0.8)}L150 140 L40 150Z" fill="${spDark}"/>
      <path d="${spikePath(94, 112, 64, 54, 200, 36, 16, 0.8)}L146 138 L48 146Z" fill="${sp}"/>
      <path d="${spikePath(94, 110, 44, 36, 170, 60, 8, 0.78)}" fill="none" stroke="${spLight}" stroke-width="2.2" stroke-linejoin="round" opacity=".75"/>`;

    const armUp = pose === "happy" || pose === "jump";
    const arm = armUp
      ? `<ellipse cx="150" cy="122" rx="6.5" ry="11" fill="${skDark}" transform="rotate(35 150 122)"/>`
      : `<ellipse cx="142" cy="138" rx="6.5" ry="10.5" fill="${skDark}" transform="rotate(-22 142 138)"/>`;

    const mouth = pose === "happy" || pose === "jump"
      ? `<path d="M163 125 q4 9 13 3 q-6 -1 -13 -3z" fill="#7a2b2b"/>`
      : pose === "sad"
        ? `<path d="M161 132 q6 -5 13 -1" fill="none" stroke="#5a3a2a" stroke-width="2.2" stroke-linecap="round"/>`
        : `<path d="M174 126 q-6 6 -13 1" fill="none" stroke="#5a3a2a" stroke-width="2.2" stroke-linecap="round"/>`;

    return `<g>
      ${legs}
      ${spikes}
      <ellipse cx="98" cy="134" rx="50" ry="22" fill="${sk}"/>
      ${skirt(c)}
      <path d="M108 86 C128 70 160 82 176 102 C185 111 188 121 177 126 C168 142 140 150 114 146 C98 142 92 100 108 86Z" fill="${sk}"/>
      <path d="M114 146 C140 150 168 142 177 126" fill="none" stroke="${skDark}" stroke-width="2"/>
      <circle cx="124" cy="80" r="9.5" fill="${sk}" stroke="${skDark}" stroke-width="1.6"/>
      <circle cx="124.5" cy="80.5" r="5" fill="#f19cae"/>
      <ellipse cx="157" cy="117" rx="8" ry="5" fill="#ff8fab" opacity=".55"/>
      ${eyes(c, pose)}
      ${mouth}
      <circle cx="184" cy="113" r="7.4" fill="#2a1d18"/><circle cx="186" cy="110.5" r="2.2" fill="#fff" opacity=".7"/>
      ${neck(c)}
      ${arm}
      ${glasses(c)}
      ${head(c)}
    </g>`;
  }

  function svg(c, o = {}) {
    const inner = body(c, o);
    const size = o.px ? ` width="${o.px}" height="${Math.round(o.px * 0.7)}"` : "";
    const g = o.flip ? `<g transform="translate(200 0) scale(-1 1)">${inner}</g>` : inner;
    const label = o.label === false ? ' aria-hidden="true"' : ` role="img" aria-label="${esc(c.name || "Ouriço")}"`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 30 200 140"${size}${label}>${g}</svg>`;
  }

  function image(c, o = {}) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(img);
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg(c, { px: 400, ...o, label: false }));
    });
  }

  window.Hedgehog = { PALETTE, OPTIONS, DEFAULTS, load, save, customized, svg, image, shade };
})();
