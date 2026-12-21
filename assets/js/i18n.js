/* ==========================================================================
   i18n.js — Portuguese / English for the whole site.
     • Language: saved choice, otherwise the browser's (Portuguese → pt, else en).
     • Static text:  <span data-i18n="key">  ·  <p data-i18n-html="key">
                     <button data-i18n-attr="aria-label:key">
     • In scripts:   I18n.t("key", { name: "…" })  ·  I18n.pick({ pt, en })
     • Each page adds its own words with I18n.add({ key: { pt, en } }).
     • A button with data-lang-toggle switches; pages listen for "langchange".
   ========================================================================== */
(function () {
  "use strict";
  const KEY = "bpjam:lang";
  let lang;
  try { lang = localStorage.getItem(KEY); } catch (e) { /* private mode */ }
  if (lang !== "pt" && lang !== "en") lang = /^pt/i.test(navigator.language || "") ? "pt" : "en";

  const DICT = {
    "nav.back": { pt: "Voltar aos jogos", en: "Back to the games" },
    "nav.games": { pt: "← Jogos", en: "← Games" },
    "lang.switch": { pt: "Switch to English", en: "Mudar para português" },
    "sound.on": { pt: "Ligar o som", en: "Sound on" },
    "sound.off": { pt: "Desligar o som", en: "Sound off" },
    "common.again": { pt: "↻ Outra vez", en: "↻ Play again" },
    "common.other": { pt: "Outros jogos", en: "Other games" },
    "common.record": { pt: " Novo recorde! 🏆", en: " New record! 🏆" },
  };

  function pick(v) {
    if (v == null) return "";
    if (typeof v === "string" || typeof v === "number") return String(v);
    return v[lang] ?? v.pt ?? v.en ?? "";
  }
  function t(key, vars) {
    let s = pick(DICT[key]);
    if (!s && !(key in DICT)) s = key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
    return s;
  }
  function apply(root = document) {
    document.documentElement.lang = lang === "pt" ? "pt-PT" : "en";
    root.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    root.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
    root.querySelectorAll("[data-i18n-attr]").forEach((el) => {
      el.dataset.i18nAttr.split(";").forEach((pair) => { const [a, k] = pair.split(":").map((x) => x.trim()); if (a && k) el.setAttribute(a, t(k)); });
    });
    root.querySelectorAll("[data-lang-toggle]").forEach((b) => { b.textContent = lang === "pt" ? "EN" : "PT"; b.setAttribute("aria-label", t("lang.switch")); });
  }
  function set(l) {
    lang = l; try { localStorage.setItem(KEY, l); } catch (e) { /* */ }
    apply(); document.dispatchEvent(new CustomEvent("langchange", { detail: l }));
  }
  function add(d) { Object.assign(DICT, d); if (document.readyState !== "loading") apply(); }

  document.addEventListener("DOMContentLoaded", () => {
    apply();
    document.querySelectorAll("[data-lang-toggle]").forEach((b) => b.addEventListener("click", () => set(lang === "pt" ? "en" : "pt")));
  });

  window.I18n = { t, pick, add, apply, set, get lang() { return lang; } };
})();
