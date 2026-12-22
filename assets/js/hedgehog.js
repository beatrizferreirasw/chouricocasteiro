/* ==========================================================================
   hedgehog.js — the two hedgehogs for pages: pictures of the models,
   rendered in Blender by tools/hedgehogs.py (assets/img/hedgehog/<i>-<pose>.webp).

     Hedgehog.load()                 -> [the player's hedgehog, the other one] (one shared array)
     Hedgehog.player / setPlayer(i)  -> 0 Chouriço, 1 Casteiro; swaps every picture on the page, then
                                        fires "playerchange" and "langchange" so texts are redrawn
     Hedgehog.svg(cfg, opts)         -> HTML string (a <span class="hh">) for pages
         opts.pose   "stand" | "happy" | "sad" | "face" (square close-up)
         opts.flip   true = mirrored
     Hedgehog.image(cfg, opts)       -> Promise<canvas> (opts.px = height)
     Hedgehog.ready                  -> Promise, resolves when the pictures are loaded
     Hedgehog.ASPECT                 -> width / height of the pictures
     Hedgehog.THREE_URL              -> the three.js module every page uses
   ========================================================================== */
(function () {
  "use strict";

  const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
  const W = 600, H = 660, ASPECT = W / H;
  const POSES = ["stand", "happy", "sad", "face"], KEY = "bpjam:player";

  const DEFAULTS = [{ idx: 0, name: "Chouriço" }, { idx: 1, name: "Casteiro" }];
  let player = 0; try { player = localStorage.getItem(KEY) === "1" ? 1 : 0; } catch (e) { /* private mode */ }
  const pair = [{ ...DEFAULTS[player] }, { ...DEFAULTS[1 - player] }], load = () => pair;
  function setPlayer(i) {
    i = i ? 1 : 0; if (i === player) return; player = i; try { localStorage.setItem(KEY, String(i)); } catch (e) { /* */ }
    pair.reverse();
    document.querySelectorAll("img.hh-img[data-k]").forEach((el) => { if (el.closest("[data-fixed]")) return; const [n, p] = el.dataset.k.split(":"); el.dataset.k = `${1 - n}:${p}`; if (urls[el.dataset.k]) el.src = urls[el.dataset.k]; });
    document.dispatchEvent(new CustomEvent("playerchange", { detail: i })); document.dispatchEvent(new CustomEvent("langchange"));
  }
  const idxOf = (c) => (c && c.idx === 1) || (c && c.name === DEFAULTS[1].name) ? 1 : 0;

  const src = (document.currentScript && document.currentScript.src) || "assets/js/hedgehog.js";
  const base = src.replace(/js\/hedgehog\.js.*$/, "img/hedgehog/"), ver = (src.match(/\?.*$/) || [""])[0];
  const urls = {}; [0, 1].forEach((i) => POSES.forEach((p) => { urls[i + ":" + p] = `${base}${i}-${p}.webp${ver}`; }));
  const ready = Promise.all(Object.values(urls).map((u) => new Promise((res) => { const im = new Image(); im.onload = im.onerror = res; im.src = u; })));      // also warms the cache, so changing pose never flickers

  const css = document.createElement("style");
  css.textContent = `.hh{position:relative;display:inline-block;width:100%;aspect-ratio:${W}/${H};line-height:0;vertical-align:bottom}
.hh>img{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:contain;filter:drop-shadow(0 6px 4px rgba(0,0,0,.3))}
.hh.face{aspect-ratio:1}.hh.face>img{filter:none}
.hh.flip{transform:scaleX(-1)}
.hh.happy{animation:hh-hop .9s ease-in-out infinite}
.hh.flip.happy{animation-name:hh-hop-f}
@keyframes hh-hop{50%{transform:translateY(-6%)}}
@keyframes hh-hop-f{0%,100%{transform:scaleX(-1)}50%{transform:scaleX(-1) translateY(-6%)}}`;
  document.head.appendChild(css);

  const esc = (s) => String(s).replace(/[<>&"]/g, "");
  function svg(c, o = {}) {
    const pose = POSES.includes(o.pose) ? o.pose : "stand";
    const k = idxOf(c) + ":" + pose;
    const cls = `hh${pose === "face" ? " face" : ""}${o.flip ? " flip" : ""}${pose === "happy" ? " happy" : ""}`;
    const label = o.label === false ? 'aria-hidden="true"' : `role="img" aria-label="${esc((c && c.name) || "Ouriço")}"`;
    return `<span class="${cls}" ${label}><img class="hh-img" alt="" data-k="${k}" src="${urls[k]}"></span>`;
  }

  async function image(c, o = {}) {
    await ready;
    const h = o.px || 300, w = Math.round(h * ASPECT);
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const src = urls[idxOf(c) + ":" + (POSES.includes(o.pose) ? o.pose : "stand")];
    if (src) {
      const im = await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
      if (im) cv.getContext("2d").drawImage(im, 0, 0, w, h);
    }
    return cv;
  }

  window.Hedgehog = { DEFAULTS, ASPECT, THREE_URL, load, svg, image, ready, setPlayer, get player() { return player; } };
})();
