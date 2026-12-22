/* ==========================================================================
   account.js — the "account" button at the top right of every page: choose to
   play as Chouriço or Casteiro. The choice is kept on this device.
   Needs jam.js, i18n.js and hedgehog.js. While the window is open
   `Jam.paused` is true and the games stand still.
   ========================================================================== */
(function () {
  "use strict";
  const { t } = I18n, NAMES = Hedgehog.DEFAULTS.map((d) => d.name);
  I18n.add({
    "acc.button": { pt: "Conta: a jogar com {n}. Mudar de personagem", en: "Account: playing as {n}. Change character" },
    "acc.title": { pt: "Quem és tu?", en: "Who are you?" },
    "acc.text": { pt: "Escolhe a tua personagem. Vai à frente em todos os jogos.", en: "Choose your character. They take the lead in every game." },
    "acc.done": { pt: "Pronto", en: "Done" },
  });

  const css = document.createElement("style");
  css.textContent = `
.btn.account{width:46px;padding:0;overflow:hidden;border-color:var(--gold);border-radius:50%;background:radial-gradient(circle at 50% 35%,#ffe9c4,#e7b978)}
.btn.account .hh{width:42px;pointer-events:none}
@media (max-width:480px){.topbar{gap:7px}.topbar h1{font-size:17px;min-width:0;white-space:normal}.topbar .btn.icon,.topbar .btn.lang,.topbar .btn.account{width:43px;min-width:43px}}
.acc{width:min(440px,calc(100vw - 28px));max-height:calc(100dvh - 24px);overflow:auto;margin:auto;padding:22px 20px;border:1px solid rgba(255,255,255,.2);border-radius:24px;background:linear-gradient(180deg,#26336c,#141d44);color:var(--cream);text-align:center;box-shadow:var(--shadow)}
.acc::backdrop{background:rgba(5,9,28,.68);backdrop-filter:blur(3px)}
.acc h2{margin:0 0 4px;font:800 32px/1.05 var(--font-display);color:var(--gold)}
.acc p{margin:0 0 14px;color:#dbe3f5;line-height:1.4}
.acc .who{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px}
.acc .who button{position:relative;padding:12px 8px 10px;border-radius:20px;border:3px solid rgba(255,255,255,.18);background:rgba(255,255,255,.08);color:#fff;font:800 21px/1.1 var(--font-display);cursor:pointer;touch-action:manipulation;transition:.18s ease}
.acc .who .hh{width:min(128px,82%);margin:0 auto 4px;display:block}
.acc .who button[aria-checked=true]{border-color:var(--gold);background:rgba(242,193,78,.2);transform:translateY(-2px)}
.acc .who button[aria-checked=true]::after{content:"✓";position:absolute;top:8px;right:8px;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:var(--gold);color:#3a2606;font:800 17px/1 var(--font-body)}
.acc .who button:focus-visible{outline:3px solid #fff;outline-offset:2px}
@media (max-height:480px){.acc{padding:12px 18px}.acc h2{font-size:24px}.acc p{margin-bottom:8px}.acc .who{margin-bottom:10px}.acc .who .hh{width:92px}}`;
  document.head.appendChild(css);

  const btn = document.createElement("button"); btn.type = "button"; btn.className = "btn account"; btn.setAttribute("aria-haspopup", "dialog"); btn.dataset.fixed = "";
  const box = document.createElement("dialog"); box.className = "acc"; box.dataset.fixed = ""; box.setAttribute("aria-labelledby", "acc-h");
  box.innerHTML = `<h2 id="acc-h" data-i18n="acc.title"></h2><p data-i18n="acc.text"></p><div class="who" role="radiogroup" aria-labelledby="acc-h">${NAMES.map((n, i) => `<button type="button" role="radio" data-i="${i}">${Hedgehog.svg(Hedgehog.DEFAULTS[i], { label: false })}${n}</button>`).join("")}</div><button class="btn primary big" type="button" id="acc-ok" data-i18n="acc.done"></button>`;
  const who = [...box.querySelectorAll("[data-i]")];
  function show() {
    const i = Hedgehog.player; btn.innerHTML = Hedgehog.svg(Hedgehog.DEFAULTS[i], { pose: "face", label: false }); btn.setAttribute("aria-label", t("acc.button", { n: NAMES[i] }));
    who.forEach((b, k) => { b.setAttribute("aria-checked", String(k === i)); b.tabIndex = k === i ? 0 : -1; });
  }
  const choose = (i) => { Jam.sfx.good(); Hedgehog.setPlayer(i); show(); };
  who.forEach((b, i) => { b.addEventListener("click", () => choose(i)); b.addEventListener("keydown", (e) => { if (/^Arrow/.test(e.key)) { e.preventDefault(); choose(1 - i); who[1 - i].focus(); } }); });
  btn.addEventListener("click", () => { Jam.sfx.click(); Jam.paused = true; box.showModal(); who[Hedgehog.player].focus({ preventScroll: true }); });
  box.addEventListener("close", () => { Jam.paused = false; });
  box.addEventListener("click", (e) => { if (e.target === box) box.close(); }); box.querySelector("#acc-ok").addEventListener("click", () => { Jam.sfx.click(); box.close(); });
  box.addEventListener("keydown", (e) => e.stopPropagation());      // keys must not reach the game behind (keyup may: it lets go of held ones)
  document.addEventListener("langchange", show);

  const mount = () => { const mute = document.querySelector("[data-mute-toggle]"); if (mute) mute.after(btn); document.body.append(box); I18n.apply(box); show(); };
  mount();      // at once (this script is at the end of the body), so the pictures reach the window when they are ready
})();
