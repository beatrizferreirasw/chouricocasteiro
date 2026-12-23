// Test bot for neve/?debug (after starting a match): plays both sides in simulated time until the match ends.
// skill 0..1 for each side: how well it aims ahead, dodges and hides. Returns the rounds played.
window.__snowBot = (skill = [0.7, 0.7], maxS = 400) => {
  const S = window.__snow, { K, sides } = S, log = [], next = [0, 0], move = [0, 0]; let t = 0, seen = 0, lastPts = [0, 0];
  const rnd = (a, b) => a + Math.random() * (b - a);
  for (; t < maxS && S.info().state !== "end"; t += 1 / 60) {
    const i0 = S.info(); if (i0.state === "play") lastPts = i0.pts;
    if (i0.state === "between" && seen !== i0.round) { seen = i0.round; log.push({ round: i0.round, pts: i0.pts, golden: i0.golden, left: i0.clock, covers: i0.covers }); }
    if (i0.state === "play") sides.forEach((q, i) => {
      const f = sides[1 - i], k = skill[i];
      if ((next[i] -= 1 / 60) <= 0) { next[i] = rnd(0.55, 1.3) - k * 0.2; const T = Math.abs(f.u - q.u) / K.BALL, mv = f.tu != null && Math.random() < k ? Math.sign(f.tv - f.v) * 3 * T : 0; S.throw(i, Math.atan2(f.v + mv - q.v, Math.abs(f.u - q.u)) + rnd(-1, 1) * (1 - k) * 0.35); }
      if ((move[i] -= 1 / 60) <= 0) { const c = S.covers().filter((x) => x.s === q.s && !x.fall), hide = c.length && Math.random() < 0.45 * k ? c[Math.floor(Math.random() * c.length)] : null; move[i] = rnd(0.4, 1.4); if (hide) S.walk(i, hide.u + q.s * 1.35, hide.v); else S.walk(i, q.s * rnd(K.BANK + 0.6, K.U), rnd(-K.V + 0.4, K.V - 0.4)); }
    });
    S.step(1 / 60);
    for (const q of sides) if (!(q.u * q.s >= K.BANK + 0.49 && q.u * q.s <= K.U + 0.01 && Math.abs(q.v) <= K.V) || Number.isNaN(q.u)) return { broken: { u: q.u, v: q.v, s: q.s }, log };
  }
  return { ...S.info(), seconds: Math.round(t), log };
};
