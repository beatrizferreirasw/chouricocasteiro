// Test bot for corrida/?debug: paste in the console, or fetch and eval. Plays the course at full speed, in simulated time.
window.__bot = (maxS = 100, until = 1e9) => {
  const R = window.__race, { p, keys } = R, log = []; let hold = 0, hp = R.info().hearts, simT = 0, last = 0;
  for (; simT < maxS && R.info().state === "run" && -p.z < until; simT += 1 / 120) {
    const S = R.solids(), over = (z) => S.find((s) => z > s.z0 && z < s.z1 && s.y1 <= p.y + 0.1 && s.y1 > p.y - 1.2);
    const wall = S.find((s) => !s.thin && !s.spring && s.z1 <= p.z && s.z1 > p.z - 1.2 && s.y1 > p.y + 0.05 && s.y0 < p.y + 0.9);
    const foe = R.enemies().find((e) => e.alive && Math.abs(e.y - p.y) < 1 && p.z - e.z > 0 && p.z - e.z < 2.3), gap = !over(p.z - 0.4);
    const next = S.filter((s) => !s.block && s.z1 < p.z - 0.3 && s.y1 <= p.y + 2.1).sort((a, b) => b.z1 - a.z1)[0];
    const wait = p.ground && !over(p.z - 1.5) && next && (next.mover || (p.on && p.on.mover)) && (p.z - next.z1 > 3.4 || next.y1 > p.y + 1.6); keys.r = wait ? 0 : 1; keys.l = wait && (p.vz < -0.6 || !over(p.z - 0.6)) ? 1 : 0;        // brake, then stand back from the edge
    if (p.ground && !wait && (gap || wall || foe)) { R.release(); R.jump(); hold = 0.45; }
    if (hold > 0 && (hold -= 1 / 120) <= 0) R.release();
    R.step(1 / 120);
    const i = R.info(); if (i.hearts < hp) log.push(`heart lost at d=${last}`); hp = i.hearts; last = i.d;
  }
  keys.r = keys.l = 0; return { ...R.info(), seconds: Math.round(simT), log };
};
