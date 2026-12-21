/* ==========================================================================
   magyar.js — "Magyarul!" travel Hungarian: Learn (flashcards) + Play (quiz)
   ========================================================================== */
(function () {
  "use strict";
  const { sfx, fx, store } = Jam;
  const { CATS, PHRASES, CLASH, SITUATIONS } = window.MAGYAR;
  const $ = (id) => document.getElementById(id);
  const T = (k, v) => I18n.t(k, v);
  const pick = (v) => I18n.pick(v);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const byId = Object.fromEntries(PHRASES.map((p) => [p.id, p]));
  const pair = Hedgehog.load();
  const ROUNDS = 10;

  I18n.add({
    "m.title": { pt: "Húngaro de Viagem", en: "Travel Hungarian" },
    "m.menu": { pt: "Menu do jogo", en: "Game menu" },
    "m.prev": { pt: "Cartão anterior", en: "Previous card" },
    "m.next": { pt: "Cartão seguinte", en: "Next card" },
    "m.swipe": { pt: "Desliza o cartão para o lado para mudar", en: "Swipe the card sideways to move on" },
    "m.howto": { pt: "Como se lê o húngaro 🔤", en: "How to read Hungarian 🔤" },
    "m.playnow": { pt: "Já sei umas quantas: jogar 🎯", en: "I know a few: let's play 🎯" },
    "m.intro": { pt: "Obrigada, de nada, Feliz Ano Novo e um lángos, por favor: as frases que vão mesmo usar em Budapeste.", en: "Thank you, you're welcome, Happy New Year and one lángos, please: the phrases you'll really use in Budapest." },
    "m.learn": { pt: "Aprender 📖", en: "Learn 📖" },
    "m.learn.sub": { pt: "cartões com pronúncia", en: "cards with pronunciation" },
    "m.play": { pt: "Jogar 🎯", en: "Play 🎯" },
    "m.play.sub": { pt: "10 perguntas", en: "10 questions" },
    "m.best": { pt: "Recorde: {n}/10 · já sabem {k} de {t} frases", en: "Best: {n}/10 · you know {k} of {t} phrases" },
    "m.knownline": { pt: "Já sabem {k} de {t} frases", en: "You know {k} of {t} phrases" },
    "m.all": { pt: "Todas", en: "All" },
    "m.know": { pt: "Marcar: já sei esta", en: "Mark: I know this" },
    "m.known": { pt: "Já sei esta ✓", en: "I know this ✓" },
    "m.count": { pt: "{k} de {t} já sabes", en: "{k} of {t} known" },
    "m.say": { pt: "Diz-se", en: "Say it" },
    "m.listen": { pt: "Ouvir em húngaro", en: "Listen in Hungarian" },
    "m.q": { pt: "Pergunta {i} de {n}", en: "Question {i} of {n}" },
    "m.t.hu2m": { pt: "O que quer dizer?", en: "What does it mean?" },
    "m.t.m2hu": { pt: "Como se diz em húngaro?", en: "How do you say it in Hungarian?" },
    "m.t.sit": { pt: "O que dizes?", en: "What do you say?" },
    "m.t.listen": { pt: "Ouve e escolhe", en: "Listen and choose" },
    "m.tag.hu2m": { pt: "Significado", en: "Meaning" },
    "m.tag.m2hu": { pt: "Tradução", en: "Translate" },
    "m.tag.sit": { pt: "Situação", en: "Situation" },
    "m.tag.listen": { pt: "Ouvido", en: "Listening" },
    "m.again": { pt: "Toca para ouvir outra vez", en: "Tap to hear it again" },
    "m.ok": { pt: "Certo! Diz-se assim:", en: "Right! You say it like this:" },
    "m.ko": { pt: "Quase! A resposta certa é:", en: "Almost! The right answer is:" },
    "m.nextq": { pt: "Próxima ▶", en: "Next ▶" },
    "m.result": { pt: "Ver resultado 🏁", en: "See result 🏁" },
    "m.end.10": { pt: "Igazi magyar! Húngaros a sério! 🏆", en: "Igazi magyar! True Hungarians! 🏆" },
    "m.end.7": { pt: "Prontos para Budapeste! 🇭🇺", en: "Ready for Budapest! 🇭🇺" },
    "m.end.4": { pt: "Quase lá! 🙂", en: "Nearly there! 🙂" },
    "m.end.0": { pt: "Mais um lángos e outra ronda 😅", en: "One more lángos and another round 😅" },
    "m.end.text": { pt: "{n} de {t} certas · melhor sequência 🔥 {s}.", en: "{n} of {t} right · best streak 🔥 {s}." },
    "m.review": { pt: "Para rever:", en: "To review:" },
  });

  const HOWTO = [
    ["ABC", "maiúsculas = sílaba forte, sempre a primeira", "CAPITALS = stressed syllable, always the first"],
    ["sz", "s, como em «sol»", "s, as in “sun”"],
    ["s", "ch, como em «chave»", "sh, as in “shoe”"],
    ["cs", "tch, como em «tchau»", "ch, as in “church”"],
    ["gy", "dj suave, quase «di» de «dia» no Brasil", "soft dy / dj, as in “due”"],
    ["ny", "nh, como em «vinho»", "ny, as in “canyon”"],
    ["j · ly", "i, como em «iogurte»", "y, as in “yes”"],
    ["c", "ts, como em «tsé-tsé»", "ts, as in “cats”"],
    ["a", "ó curto, quase «ó» de «pó»", "short “aw”, as in British “hot”"],
    ["á", "aa longo, como em «pá»", "long “aa”, as in “father”"],
    ["é", "ê longo, como em «mês»", "“ay”, as in “say”"],
    ["ö · ő", "«eu» francês (ő é mais longo)", "French “eu”, like “ur” in “fur” (ő is longer)"],
    ["ü · ű", "«u» francês: diz «i» com lábios de «u»", "French “u”: say “ee” with rounded lips"],
  ];

  /* ------------------------------------------------------------ speech */
  let huVoice = null;
  const canSpeak = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  function findVoice() {
    if (!canSpeak) return;
    const vs = speechSynthesis.getVoices() || [];
    const hu = vs.filter((v) => /^hu([-_]|$)/i.test(v.lang || ""));
    const found = hu.find((v) => /mariska/i.test(v.name)) || hu.find((v) => v.localService) || hu[0] || null;
    if (found !== huVoice) { huVoice = found; document.body.classList.toggle("voice", !!huVoice); }
  }
  if (canSpeak) {
    findVoice();
    speechSynthesis.addEventListener ? speechSynthesis.addEventListener("voiceschanged", findVoice) : (speechSynthesis.onvoiceschanged = findVoice);
    // iOS Safari does not always fire voiceschanged
    let tries = 0; const poll = setInterval(() => { findVoice(); if (huVoice || ++tries > 12) clearInterval(poll); }, 300);
  }
  let speakingBtn = null;
  function speak(id, btn) {
    if (!huVoice) return;
    const text = byId[id].hu.replace(/\s*\/\s*/g, ". ");
    speechSynthesis.cancel();
    if (speakingBtn) speakingBtn.classList.remove("playing");
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "hu-HU"; u.voice = huVoice; u.rate = 0.82;
    speakingBtn = btn || null;
    if (btn) btn.classList.add("playing");
    u.onend = u.onerror = () => { if (btn) btn.classList.remove("playing"); };
    speechSynthesis.speak(u);
  }
  const sayBtn = (id, extra = "") => `<button class="say-btn ${extra}" type="button" data-say="${id}" aria-label="${esc(T("m.listen"))}">🔊</button>`;
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-say]");
    if (b) { e.stopPropagation(); speak(b.dataset.say, b); }
  });

  /* ------------------------------------------------------------ known */
  let known = new Set(store.get("magyar-known", []));
  const saveKnown = () => store.set("magyar-known", [...known]);

  /* ------------------------------------------------------------ views */
  function view(name) {
    $("learn").hidden = name !== "learn";
    $("game").hidden = name !== "game";
    $("intro").hidden = name !== "intro";
    $("end").hidden = name !== "end";
    $("home").hidden = name === "intro";
    if (name === "intro") { renderIntro(); if (canSpeak) speechSynthesis.cancel(); }
    scrollTo({ top: 0 });
  }
  function renderIntro() {
    const best = store.get("magyar-best", null);
    $("best-line").textContent = best != null
      ? T("m.best", { n: best, k: known.size, t: PHRASES.length })
      : known.size ? T("m.knownline", { k: known.size, t: PHRASES.length }) : "";
  }

  /* ------------------------------------------------------------ learn */
  let cat = store.get("magyar-cat", "all");
  if (cat !== "all" && !CATS.some((c) => c.id === cat)) cat = "all";
  let li = 0, dir = "";
  const deck = () => (cat === "all" ? PHRASES : PHRASES.filter((p) => p.cat === cat));

  function renderChips() {
    const all = [{ id: "all", icon: "✨", name: { pt: T("m.all"), en: T("m.all") } }].concat(CATS);
    $("chips").innerHTML = all.map((c) => {
      const n = c.id === "all" ? PHRASES.length : PHRASES.filter((p) => p.cat === c.id).length;
      return `<button class="chip" type="button" data-cat="${c.id}" aria-pressed="${c.id === cat}">${c.icon} ${esc(pick(c.name))}<span class="c">${n}</span></button>`;
    }).join("");
  }
  function renderCard() {
    const d = deck(); li = (li + d.length) % d.length;
    const p = d[li], c = CATS.find((x) => x.id === p.cat), isK = known.has(p.id);
    const card = $("lcard");
    card.className = "lcard" + (dir ? " in-" + dir : "");
    card.innerHTML = `
      <div class="cat">${c.icon} ${esc(pick(c.name))}</div>
      <div class="hu" lang="hu">${esc(p.hu)}</div>
      <div class="pron">${sayBtn(p.id)}<div><small>${esc(T("m.say"))}</small><span>${esc(pick(p.say))}</span></div></div>
      <div class="mean">${esc(pick(p.meaning))}</div>
      ${p.note ? `<p class="note">💡 ${esc(pick(p.note))}</p>` : ""}
      <div class="spacer"></div>
      <button class="known" type="button" id="known" aria-pressed="${isK}">${esc(T(isK ? "m.known" : "m.know"))}</button>`;
    const k = d.filter((x) => known.has(x.id)).length;
    $("count").innerHTML = `${li + 1} / ${d.length}<small>${esc(T("m.count", { k, t: d.length }))}</small>`;
    $("peek").innerHTML = Hedgehog.svg(pair[li % 2], { pose: isK ? "happy" : "stand", flip: true, label: false });
    dir = "";
  }
  function go(step) { dir = step > 0 ? "r" : "l"; li += step; sfx.flip(); renderCard(); }
  function openLearn() {
    sfx.unlock(); sfx.click();
    openLearnSilent();
    view("learn");
  }
  $("chips").addEventListener("click", (e) => {
    const b = e.target.closest(".chip"); if (!b) return;
    cat = b.dataset.cat; store.set("magyar-cat", cat); li = 0; sfx.click();
    renderChips(); renderCard();
    const nb = $("chips").querySelector(`[data-cat="${cat}"]`);
    if (nb) nb.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  });
  $("prev").addEventListener("click", () => go(-1));
  $("nextc").addEventListener("click", () => go(1));
  $("lcard").addEventListener("click", (e) => {
    if (!e.target.closest("#known")) return;
    const p = deck()[li];
    if (known.has(p.id)) { known.delete(p.id); sfx.click(); }
    else { known.add(p.id); sfx.coin(); const r = e.target.getBoundingClientRect(); fx.burst({ x: r.left + r.width / 2, y: r.top, count: 40, power: 8 }); }
    saveKnown(); renderCard();
  });
  // swipe
  let sx = null, sy = 0;
  $("lcard").addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; sx = e.clientX; sy = e.clientY; });
  $("lcard").addEventListener("pointerup", (e) => {
    if (sx == null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) go(dx < 0 ? 1 : -1);
  });
  $("lcard").addEventListener("pointercancel", () => { sx = null; });

  /* ------------------------------------------------------------ play */
  let qs = [], qi = 0, right = 0, streak = 0, bestStreak = 0, results = [], missed = [];

  function clashes(id) { return new Set(CLASH.filter((g) => g.includes(id)).flat()); }
  function distractors(id) {
    const bad = clashes(id); bad.add(id);
    const p = byId[id];
    const pool = shuffle(PHRASES.filter((x) => !bad.has(x.id)));
    const same = pool.filter((x) => x.cat === p.cat).slice(0, 2);
    const rest = pool.filter((x) => !same.includes(x));
    return same.concat(rest).slice(0, 3).map((x) => x.id);
  }
  function buildRound() {
    const voice = !!huVoice;
    const types = shuffle(voice
      ? ["sit", "sit", "sit", "sit", "hu2m", "hu2m", "m2hu", "m2hu", "listen", "listen"]
      : ["sit", "sit", "sit", "sit", "hu2m", "hu2m", "hu2m", "m2hu", "m2hu", "sit"]);
    // phrases you have not marked as known come first
    const order = shuffle(PHRASES).sort((a, b) => known.has(a.id) - known.has(b.id)).map((p) => p.id);
    const sits = shuffle(SITUATIONS.map((s, k) => k));
    const used = new Set();
    return types.map((type) => {
      let id, sit = null;
      if (type === "sit") {
        sit = sits.find((k) => !used.has(SITUATIONS[k].a));
        if (sit == null) { type = "hu2m"; } else { id = SITUATIONS[sit].a; sits.splice(sits.indexOf(sit), 1); }
      }
      if (!id) id = order.find((x) => !used.has(x)) || order[0];
      used.add(id);
      return { type, id, sit, opts: shuffle([id].concat(distractors(id))), picked: null };
    });
  }

  function hosts(pose) {
    $("host-0").innerHTML = Hedgehog.svg(pair[0], { pose, label: false });
    $("host-1").innerHTML = Hedgehog.svg(pair[1], { pose, flip: true, label: false });
  }
  function startGame() {
    sfx.unlock(); sfx.click();
    qs = buildRound(); qi = 0; right = 0; streak = 0; bestStreak = 0; results = []; missed = [];
    view("game"); hosts("stand"); $("bubble").textContent = "";
    renderQ(true);
  }
  function renderStreak(bump) {
    const s = $("streak");
    s.textContent = `🔥 ${streak}`;
    s.style.opacity = streak ? 1 : 0.5;
    if (bump) { s.classList.remove("hot"); void s.offsetWidth; s.classList.add("hot"); }
  }
  function renderQ(fresh) {
    const q = qs[qi], p = byId[q.id], done = q.picked != null;
    $("progress").innerHTML = Array.from({ length: ROUNDS }, (_, k) => `<i class="${results[k] === true ? "ok" : results[k] === false ? "ko" : k === qi ? "now" : ""}"></i>`).join("");
    renderStreak(false);
    let prompt = "";
    if (q.type === "hu2m") prompt = `<h2 class="big-hu" lang="hu">${esc(p.hu)}</h2>`;
    else if (q.type === "m2hu") prompt = `<h2>“${esc(pick(p.meaning))}”</h2>`;
    else if (q.type === "sit") prompt = `<h2>${esc(pick(SITUATIONS[q.sit]))}</h2>`;
    else prompt = `<div class="listen">${sayBtn(p.id)}<small>${esc(T("m.again"))}</small></div>`;
    const huOpts = q.type !== "hu2m";
    const opts = q.opts.map((id, k) => {
      const o = byId[id];
      const cls = !done ? "" : id === q.id ? " right" : id === q.picked ? " wrong" : "";
      return `<button class="opt${huOpts ? " hu" : ""}${cls}" type="button" data-id="${id}" ${done ? "disabled" : ""} ${huOpts ? 'lang="hu"' : ""}><span class="l">${"ABCD"[k]}</span><span>${esc(huOpts ? o.hu : pick(o.meaning))}</span></button>`;
    }).join("");
    const ok = q.picked === q.id;
    const after = !done ? "" : `
      <div class="answer">
        <div><span class="t ${ok ? "ok" : "ko"}">${esc(T(ok ? "m.ok" : "m.ko"))}</span>
          <b lang="hu">${esc(p.hu)}</b>
          <div class="p">🗣️ ${esc(pick(p.say))}</div>
          <div class="m">${esc(pick(p.meaning))}</div></div>
        ${sayBtn(p.id)}
      </div>
      <button class="btn primary big next" type="button" id="next">${esc(T(qi + 1 < ROUNDS ? "m.nextq" : "m.result"))}</button>`;
    $("qcard").innerHTML = `
      <div class="n"><span>${esc(T("m.q", { i: qi + 1, n: ROUNDS }))}</span><span>${esc(T("m.tag." + q.type))}</span></div>
      ${q.type === "listen" ? "" : `<div class="n" style="margin-top:8px;letter-spacing:.06em">${esc(T("m.t." + q.type))}</div>`}
      ${prompt}
      ${q.type === "listen" ? `<div class="n" style="justify-content:center;margin:-4px 0 12px">${esc(T("m.t.listen"))}</div>` : ""}
      <div class="opts${huOpts ? "" : " two"}" id="opts">${opts}</div>
      ${after}`;
    if (!fresh) $("qcard").querySelectorAll(".opt.wrong").forEach((b) => (b.style.animation = "none"));
    if (fresh && !done && q.type === "listen") setTimeout(() => speak(p.id, $("qcard").querySelector(".listen .say-btn")), 350);
  }
  function answer(id) {
    const q = qs[qi]; if (q.picked != null) return;
    q.picked = id;
    const ok = id === q.id;
    results[qi] = ok;
    if (ok) {
      right++; streak++; bestStreak = Math.max(bestStreak, streak);
      sfx.good(); if (streak >= 3) sfx.coin();
      hosts("happy");
      $("bubble").textContent = streak >= 3 ? `🔥 ${streak}!` : ["Szuper!", "Ügyes!", "Nagyon jó!", "Igen!"][Math.floor(Math.random() * 4)];
      const b = $("qcard").querySelector(`.opt[data-id="${id}"]`).getBoundingClientRect();
      fx.burst({ x: b.left + b.width / 2, y: b.top + b.height / 2, count: 30 + Math.min(streak, 6) * 10, power: 7 });
    } else {
      streak = 0; missed.push(q.id);
      sfx.bad(); hosts("sad"); $("bubble").textContent = "Hupsz!";
    }
    renderQ(true);
    renderStreak(ok);
    const nx = $("next"); nx.focus({ preventScroll: true });
    nx.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  function next() {
    sfx.click();
    if (canSpeak) speechSynthesis.cancel();
    qi++;
    if (qi < ROUNDS) { hosts("stand"); $("bubble").textContent = ""; renderQ(true); scrollTo({ top: 0, behavior: "smooth" }); }
    else finish();
  }
  function finish() {
    const prev = store.get("magyar-best", null);
    const record = prev == null || right > prev;
    if (record) store.set("magyar-best", right);
    lastEnd = { right, record, missed: [...new Set(missed)] };
    renderEnd();
    view("end");
    if (right >= 7) { sfx.fanfare(); fx.burst({ y: innerHeight * 0.3 }); setTimeout(() => fx.firework({ x: innerWidth * 0.3 }), 600); setTimeout(() => fx.firework({ x: innerWidth * 0.7 }), 1000); }
    else sfx.win();
  }
  let lastEnd = null;
  function renderEnd() {
    if (!lastEnd) return;
    const { right: r, record, missed: m } = lastEnd;
    const good = r >= 7;
    $("end-art").innerHTML = good
      ? `<img class="champ" src="../assets/art/champagne.webp" alt="" width="900" height="1188">`
      : `<div class="duo">${Hedgehog.svg(pair[0], { pose: r >= 4 ? "stand" : "sad", label: false })}${Hedgehog.svg(pair[1], { pose: r >= 4 ? "stand" : "sad", flip: true, label: false })}</div>`;
    $("end-h").textContent = T(r === 10 ? "m.end.10" : good ? "m.end.7" : r >= 4 ? "m.end.4" : "m.end.0");
    $("end-text").textContent = T("m.end.text", { n: r, t: ROUNDS, s: bestStreak }) + (record ? T("common.record") : "");
    $("review").innerHTML = m.length
      ? `<li style="background:none;padding:0 2px"><strong>${esc(T("m.review"))}</strong></li>` + m.map((id) => {
        const p = byId[id];
        return `<li><div><b lang="hu">${esc(p.hu)}</b><span>${esc(pick(p.say))} · ${esc(pick(p.meaning))}</span></div>${sayBtn(id)}</li>`;
      }).join("")
      : "";
  }

  $("game").addEventListener("click", (e) => {
    const o = e.target.closest(".opt"); if (o && !o.disabled) return answer(o.dataset.id);
    if (e.target.closest("#next")) next();
  });

  /* ------------------------------------------------------------ wiring */
  $("go-learn").addEventListener("click", openLearn);
  $("end-learn").addEventListener("click", openLearn);
  $("go-play").addEventListener("click", startGame);
  $("learn-play").addEventListener("click", startGame);
  $("again").addEventListener("click", startGame);
  $("home").addEventListener("click", () => { sfx.click(); view("intro"); });

  addEventListener("keydown", (e) => {
    if (!$("learn").hidden) {
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      return;
    }
    if ($("game").hidden) return;
    const q = qs[qi];
    if (q.picked != null) { if (e.key === "Enter" && $("next") && document.activeElement !== $("next")) { e.preventDefault(); next(); } return; }
    const k = "1234abcd".indexOf(e.key.toLowerCase());
    if (k >= 0) answer(q.opts[k % 4]);
  });

  document.addEventListener("langchange", () => {
    if (!$("learn").hidden) openLearnSilent();
    if (!$("game").hidden && qs.length) renderQ(false);
    if (!$("end").hidden) renderEnd();
    renderIntro();
  });
  function openLearnSilent() {
    renderChips(); renderCard();
    $("howto-list").innerHTML = HOWTO.map(([k, pt, en]) => `<li><b lang="hu">${esc(k)}</b><span>${esc(I18n.lang === "pt" ? pt : en)}</span></li>`).join("");
  }

  const setTitle = () => { document.title = `Magyarul! · ${T("m.title")}`; };
  document.addEventListener("langchange", setTitle); setTitle();
  $("intro").querySelector(".banner").onerror = function () { this.remove(); };
  renderIntro();
})();
