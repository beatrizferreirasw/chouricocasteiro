/* ==========================================================================
   tickets.js — the two boarding passes: a collectible won by catching the boat
   in the race, kept on this device. Pictures from tools/tickets.py.
   Needs jam.js and i18n.js.

     Tickets.owned()            -> true once they are unlocked
     Tickets.unlock()           -> keeps them; true if they are new
     Tickets.show(el, {reveal}) -> draws both (dark shapes while locked); a tap opens one big
   ========================================================================== */
(function () {
  "use strict";
  const { store, sfx, fx } = Jam, { t, pick } = I18n, KEY = "tickets";
  const from = document.currentScript.src, base = from.replace(/js\/tickets\.js.*$/, "img/tickets/"), ver = (from.match(/\?.*$/) || [""])[0];
  I18n.add({
    "tk.collection": { pt: "Coleção", en: "Collection" },
    "tk.locked": { pt: "🔒 Apanhem o barco na Corrida para desbloquear os bilhetes de avião.", en: "🔒 Catch the boat in the Race to unlock the plane tickets." },
    "tk.have": { pt: "Os bilhetes da viagem! Toca num para o ver em grande.", en: "The tickets for the trip! Tap one to see it big." },
    "tk.new": { pt: "🎟️ Bilhetes desbloqueados!", en: "🎟️ Tickets unlocked!" },
    "tk.again": { pt: "🎟️ Os vossos bilhetes", en: "🎟️ Your tickets" },
    "tk.where": { pt: "Ficam guardados na Coleção, na página inicial.", en: "They are kept in the Collection, on the home page." },
    "tk.lockedOne": { pt: "Bilhete por desbloquear", en: "Locked ticket" },
    "tk.save": { pt: "Guardar imagem", en: "Save picture" }, "tk.close": { pt: "Fechar", en: "Close" }, "tk.fail": { pt: "Não deu para guardar a imagem.", en: "The picture could not be saved." },
  });
  const LIST = [
    { id: "out", tilt: -3, name: { pt: "Bilhete de ida: Basileia para Budapeste, 31 de dezembro, 18:05 às 19:45", en: "Outbound ticket: Basel to Budapest, 31 December, 18:05 to 19:45" } },
    { id: "back", tilt: 3, name: { pt: "Bilhete de volta: Budapeste para Basileia, 3 de janeiro, 21:20 às 23:05", en: "Return ticket: Budapest to Basel, 3 January, 21:20 to 23:05" } },
  ];
  const src = (k) => `${base}${k.id}.webp${ver}`;

  const css = document.createElement("style");
  css.textContent = `
.tks{display:grid;grid-template-columns:1fr 1fr;gap:clamp(8px,2.5vw,26px);perspective:1100px}
.tk{position:relative;display:block;width:100%;padding:0;border:0;background:none;aspect-ratio:1740/990;rotate:var(--tilt);cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:transform .2s ease;color:var(--cream)}
.tk img{width:100%;height:100%;display:block;filter:drop-shadow(0 7px 9px rgba(0,0,0,.5))}
.tk:not(.off):hover{transform:translateY(-4px) scale(1.02)}
.tk.off{cursor:default}.tk.off img{filter:brightness(0) opacity(.42)}
.tk.off::after{content:"🔒";position:absolute;inset:0;display:grid;place-items:center;font-size:clamp(26px,6vw,46px)}
.tk::before,.tk-big::before{content:"";position:absolute;z-index:1;inset:0;pointer-events:none;background:linear-gradient(110deg,transparent 40%,rgba(255,255,255,.75) 50%,transparent 60%) 130% 0/260% 100% no-repeat;-webkit-mask:var(--pic) 50%/100% 100%;mask:var(--pic) 50%/100% 100%}
.tk.off::before{display:none}
.tk.reveal{animation:tk-in .9s cubic-bezier(.2,1.3,.4,1) var(--d) both}.tk.reveal::before{animation:tk-shine 1.1s ease calc(var(--d) + .8s) both}
@keyframes tk-in{from{opacity:0;transform:translateY(60px) rotateY(180deg) scale(.4)}}
@keyframes tk-shine{from{background-position:130% 0}to{background-position:-60% 0}}
.tk-box{width:min(920px,calc(100vw - 20px));max-width:none;max-height:none;margin:auto;padding:6px;border:0;background:none;text-align:center;overflow:visible}
.tk-box::backdrop{background:rgba(5,9,28,.82);backdrop-filter:blur(4px)}
.tk-big{position:relative;width:min(100%,(100dvh - 120px)*1.7576);aspect-ratio:1740/990;margin:0 auto 18px;animation:tk-open .4s ease both}
.tk-big::before{animation:tk-shine 1.3s ease .35s both}
.tk-big img{width:100%;height:100%;display:block;filter:drop-shadow(0 16px 24px rgba(0,0,0,.6))}
@keyframes tk-open{from{opacity:0;transform:scale(.8) rotate(-4deg)}}`;
  document.head.appendChild(css);

  /* ---- one ticket, big ---- */
  const box = document.createElement("dialog"); box.className = "tk-box";
  box.innerHTML = `<div class="tk-big"><img></div><div class="actions"><button class="btn gold" type="button" data-save><span data-i18n="tk.save"></span></button><button class="btn" type="button" data-close data-i18n="tk.close"></button></div>`;
  let now = null;
  function open(k) {
    now = k; const im = box.querySelector("img"); im.src = src(k); im.alt = pick(k.name); box.setAttribute("aria-label", pick(k.name)); box.firstChild.style.setProperty("--pic", `url("${src(k)}")`);
    sfx.flip(); I18n.apply(box); box.showModal(); box.querySelector("[data-close]").focus({ preventScroll: true });
  }
  async function save() {                                       // phones: the share sheet has "Save image"; computers: a download
    const im = box.querySelector("img"), k = now;
    try {
      await im.decode(); const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext("2d").drawImage(im, 0, 0);
      const blob = await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/png")), file = new File([blob], `budapest-${k.id}.png`, { type: "image/png" });
      if (matchMedia("(pointer: coarse)").matches && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; }
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    } catch (e) { if (e.name !== "AbortError") { box.close(); Jam.toast(t("tk.fail")); } }
  }
  box.addEventListener("click", (e) => { if (e.target === box || e.target.closest("[data-close]")) box.close(); else if (e.target.closest("[data-save]")) save(); });
  box.addEventListener("keydown", (e) => e.stopPropagation());   // Space must not start the race behind
  document.body.append(box);

  /* ---- the collection ---- */
  const owned = () => !!store.get(KEY, false) || store.get("race-best4", null) != null;      // whoever caught the boat before the tickets existed has them too
  function unlock() {
    const fresh = !store.get(KEY, false); store.set(KEY, true);
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* old browser */ }
    return fresh;
  }
  function show(el, { reveal = false } = {}) {
    const has = owned();
    el.innerHTML = `<div class="tks">${LIST.map((k, i) => `<button type="button" class="tk${has ? "" : " off"}${reveal ? " reveal" : ""}" style='--tilt:${k.tilt}deg;--d:${.3 + i * .5}s;--pic:url("${src(k)}")' ${has ? "" : "disabled"} aria-label="${has ? pick(k.name) : t("tk.lockedOne")}"><img alt="" src="${src(k)}" width="1740" height="990" draggable="false"></button>`).join("")}</div>`;
    el.querySelectorAll(".tk").forEach((b, i) => { b.addEventListener("click", () => open(LIST[i])); b.addEventListener("keydown", (e) => { if (e.code === "Space" || e.key === "Enter") e.stopPropagation(); }); });
    if (reveal) LIST.forEach((k, i) => setTimeout(() => { sfx.shimmer(); const r = el.querySelectorAll(".tk")[i]; if (r) { const q = r.getBoundingClientRect(); fx.burst({ x: q.left + q.width / 2, y: q.top + q.height / 2, count: 24, power: 7, shapes: ["star"] }); } }, 700 + i * 500));
  }
  window.Tickets = { owned, unlock, show };
})();
