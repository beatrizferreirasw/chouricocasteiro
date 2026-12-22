// Test bot for corrida/?debug: paste in the console, or fetch and eval. Plays the course at full speed, in simulated time.
window.__bot = (maxS = 100) => {
  const R = window.__race, { p, keys } = R, log = []; let hold = 0, hp = R.info().hearts, simT = 0, last = 0, lastOn = null;
  for (; simT < maxS && R.info().state === "run"; simT += 1 / 120) {
    const S = R.solids(), over = (x, z, y) => S.find((s) => x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && s.y1 <= y + 0.1 && s.y1 > y - 1.2);
    const wall = S.find((s) => p.x + 0.34 > s.x0 && p.x - 0.34 < s.x1 && s.z1 <= p.z && s.z1 > p.z - 1.3 && s.y1 > p.y + 0.05 && s.y0 < p.y + 0.9);
    const foe = R.enemies().find((e) => e.alive && Math.abs(e.x - p.x) < 1.3 && p.z - e.z > 0 && p.z - e.z < 2.2);
    const gap = !over(p.x, p.z - 0.45, p.y);
    let next = null; if (!p.ground || gap || true) for (const s of S) if (!s.block && s.z1 < p.z - 0.3 && s.z1 > p.z - 5 && s.y1 <= p.y + 2 && s.x1 - s.x0 > 2 && (!next || s.z1 > next.z1)) next = s;
    const cur = p.on; let tx = p.x; if (cur && !gap && cur.x1 - cur.x0 < 7) tx = Math.max(cur.x0 + 0.5, Math.min(cur.x1 - 0.5, tx)); if (next) tx = Math.max(next.x0 + 0.7, Math.min(next.x1 - 0.7, tx));
    keys.r = tx > p.x + 0.12 ? 1 : 0; keys.l = tx < p.x - 0.12 ? 1 : 0;
    const under = !p.ground && S.find((s) => !s.block && s !== lastOn && s.x1 - s.x0 < 7 && s.x1 - s.x0 > 2 && p.z < s.z1 - 0.4 && p.z > s.z0 && s.y1 <= p.y + 1.5);
    if (p.ground) lastOn = p.on; if (under) { tx = Math.max(under.x0 + 0.7, Math.min(under.x1 - 0.7, p.x)); keys.r = tx > p.x + 0.1 ? 1 : 0; keys.l = tx < p.x - 0.1 ? 1 : 0; }
    const wait = next && gap && p.ground && Math.abs(tx - p.x) > 1 && cur && tx > cur.x0 && tx < cur.x1; keys.u = wait || under ? 0 : 1;
    if (p.ground && hold <= 0 && !wait && (gap || wall || foe)) { R.jump(); hold = 0.45; }
    if (hold > 0 && (hold -= 1 / 120) <= 0) R.release();
    R.step(1 / 120);
    const i = R.info(); if (i.hearts < hp) log.push(`heart lost at d=${last}`); hp = i.hearts; last = i.d;
  }
  keys.u = keys.l = keys.r = 0; return { ...R.info(), seconds: Math.round(simT), log };
};
