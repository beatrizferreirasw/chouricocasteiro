// Test bot for szechenyi/?debug: chases bubbles, avoids ice and snowballs, in simulated time.
window.__bathBot = (skill = 1) => {
  const B = window.__bath, { me, aim } = B;
  for (let i = 0; i < 60 * 95 && B.info().state === "play"; i++) {
    if (i % Math.round(12 / skill) === 0) {
      const T = B.things(), d = (q) => Math.hypot(q.x - me.x, q.z - me.z), goal = [...T.ducks, ...(B.info().temp < 35 ? T.jets : []), ...T.bubbles].sort((a, b) => d(a) - d(b))[0]; let x = goal ? goal.x : 0, z = goal ? goal.z : 0;
      for (const c of [...T.ices, ...T.snows, ...T.tables]) { const k = d(c); if (k < 2.2) { x += (me.x - c.x) / k * (2.6 - k) * 2; z += (me.z - c.z) / k * (2.6 - k) * 2; } }
      aim.x = x; aim.z = z;
    }
    B.tick(1 / 60);
  }
  return B.info();
};
