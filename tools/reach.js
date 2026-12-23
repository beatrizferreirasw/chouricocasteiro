// Reach test for corrida/?debug: fetch and eval, then __reach(). Explores every place the hedgehog can stand, with the game's own
// numbers, and lists the gift boxes and cakes no jump can get. margin < 1 = a player who jumps a little lower and slower than the best.
window.__reach = (margin = 0.97) => {
  const { specs, statics, K } = window.__race.level(), DT = 1 / 60, WATER = -1.7, V = K.SPEED * margin;
  const S = statics.map((s) => ({ ...s })), boxes = specs.blocks.map((b) => { const s = { z0: -b.d - .5, z1: -b.d + .5, y0: b.y, y1: b.y + 1, box: b }; S.push(s); return s; });
  for (const m of specs.movers) for (const k of [-1, 0, 1]) { const dz = m.axis === "z" ? k * m.amp : 0, dy = m.axis === "y" ? k * m.amp : 0; S.push({ z0: -m.d1 - dz, z1: -m.d0 - dz, y0: m.y + dy - .4, y1: m.y + dy, thin: true }); }
  const near = {}; S.forEach((s) => { for (let c = Math.floor(s.z0) - 1; c <= Math.ceil(s.z1) + 1; c++) (near[c] ||= []).push(s); });
  const got = new Set(), how = new Map(), seen = new Set(), queue = [], cakes = specs.cakes.map(([, y, d], i) => ({ y, z: -d, i }));
  const visit = (s, z) => { const k = S.indexOf(s) + ":" + Math.round(z * 4); if (!seen.has(k)) { seen.add(k); queue.push([s, z]); } };
  function fly(s0, z, y, vz, vy, plan, src) {                   // plan(t) = direction held
    let t = 0;
    for (; t < 3; t += DT) {
      const want = plan(t) * V, a = K.ACC_A * DT; vz += Math.max(-a, Math.min(a, want - vz)); const feet = y; z += vz * DT; const L = near[Math.floor(z)] || [];
      const hit = (s) => z + K.HW > s.z0 && z - K.HW < s.z1 && y < s.y1 - .01 && y + K.PH > s.y0 + .01;
      for (const s of L) if (!s.thin && hit(s) && y < s.y1 - .12) { z = z < (s.z0 + s.z1) / 2 ? s.z0 - K.HW - .001 : s.z1 + K.HW + .001; vz = 0; }
      vy = Math.max(-18, vy - K.GRAV * DT); y += vy * DT; let bonk = null;
      for (const s of L) if (hit(s)) {
        if (vy <= 0) { if (!s.thin || s.spring || feet > s.y1 - .2) { if (s.spring) return bounce(s, z, vz, src); return visit(s, z); } }
        else if (!s.thin && y < s.y0) { const k = Math.abs((s.z0 + s.z1) / 2 - z); if (!bonk || k < bonk.k) bonk = { s, k }; }
      }
      if (bonk) { y = bonk.s.y0 - K.PH - .001; vy = -1; if (bonk.s.box && !how.has(bonk.s)) how.set(bonk.s, src); }
      for (const c of cakes) if (!got.has(c.i) && Math.abs(c.z - z) < .75 && Math.abs(c.y - y - .5) < .95) got.add(c.i);
      if (y < WATER) return;
    }
  }
  const PLANS = []; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const t of a === b ? [0] : [.15, .3, .5, .75]) PLANS.push((x) => (x < t ? a : b));
  const done = new Set(); function bounce(s, z, vz, src) { const k = S.indexOf(s) + ":" + Math.round(z * 3) + ":" + Math.sign(vz); if (done.has(k)) return; done.add(k); for (const p of PLANS) fly(s, z, s.y1, vz, K.SPRING_V * Math.sqrt(margin), p, src); }
  const g0 = S.find((s) => -1 > s.z0 && -1 < s.z1 && s.y1 === 0); visit(g0, -1);
  while (queue.length) {
    const [s, z] = queue.pop();
    for (const c of cakes) if (Math.abs(c.z - z) < .75 && Math.abs(c.y - s.y1 - .5) < .95) got.add(c.i);
    for (const dir of [-1, 1]) { const q = z + dir * .25; if (q > 10) continue; if (q > s.z0 - K.HW && q < s.z1 + K.HW) { const w = (near[Math.floor(q)] || []).find((o) => o !== s && !o.thin && q + K.HW > o.z0 && q - K.HW < o.z1 && s.y1 < o.y1 - .12 && s.y1 + K.PH > o.y0 + .01), sp = (near[Math.floor(q)] || []).find((o) => o.spring && q > o.z0 - K.HW && q < o.z1 + K.HW && Math.abs(o.y0 - s.y1) < .1); if (sp && sp !== s) bounce(sp, q, dir * V, [q, s.y1]); else if (!w) visit(s, q); } else fly(s, q, s.y1, dir * V, 0, () => dir, [q, s.y1]); }
    for (const v0 of [-1, 0, 1]) { if (v0 && (v0 < 0 ? s.z1 - z : z - s.z0) < .4) continue; for (const cut of [1, .7]) for (const p of PLANS) fly(s, z, s.y1, v0 * V, K.JUMP_V * Math.sqrt(margin) * cut, p, [z, s.y1]); }
  }
  const r = (n) => +n.toFixed(1), miss = (list) => list.map((b) => `${b.kind || "cake"} d=${r(b.d)} y=${b.y}`);
  return { stands: seen.size, gifts: specs.blocks.filter((b) => b.kind === "G").length, giftsMissed: miss(boxes.filter((s) => s.box.kind === "G" && !how.has(s)).map((s) => s.box)), cakes: cakes.length, cakesMissed: miss(cakes.filter((c) => !got.has(c.i)).map((c) => ({ d: -c.z, y: r(c.y) }))), end: [...seen].some((k) => { const [i, q] = k.split(":"); return -q / 4 > 277; }) };
};
// The same question asked to the real game (start a race first): for every gift box, plays short clumsy attempts from the ground nearby
// until one opens it. Enemies are ignored. Returns how many attempts each box took, or null when none of `tries` worked.
window.__gifts = (tries = 400, from = 0, to = 1e9) => {
  const R = window.__race, { p, keys } = R, out = {}, rnd = (a, b) => a + Math.random() * (b - a); let used = 0;
  const list = R.level().specs.blocks.filter((b) => b.kind === "G" && b.d >= from && b.d < to);
  const top = (d) => Math.max(-9, ...R.solids().filter((s) => !s.block && !s.mover && !s.spring && -d > s.z0 + .3 && -d < s.z1 - .3 && s.y1 < 1.5).map((s) => s.y1));
  for (const b of list) {
    const name = `${b.d}@${b.y}`; out[name] = null;
    for (let n = 1; n <= tries && out[name] === null; n++) {
      if (used++ % 15 === 0) R.fresh();
      const d0 = b.d + rnd(-9, 4); if (top(d0) < -2) continue;
      R.warp(d0); p.y = top(d0); p.inv = 99; keys.l = keys.r = 0; let aim = b.d + rnd(-1.6, 1.6), air = 0, wait = rnd(0, .8);
      const box = R.solids().find((s) => s.block === "G" && Math.abs(s.z0 + s.z1 + 2 * b.d) < .1 && Math.abs(s.y0 - b.y) < .1); if (!box) { used = 0; continue; }
      for (let t = 0; t < 5 && box.block === "G" && R.info().state === "run"; t += 1 / 60) {
        const e = aim + p.z; keys.r = e > .12 ? 1 : 0; keys.l = e < -.12 ? 1 : 0;
        if (p.ground) { wait -= 1 / 60; if (wait <= 0 && Math.random() < .12) { R.jump(); wait = rnd(0, .3); aim = b.d + rnd(-1.4, 1.4) * (Math.random() < .5 ? 1 : 0); } } else if (p.vy < 0 && keys.jump) R.release();
        R.step(1 / 60); if (p.y < -1.5) break;
      }
      R.release(); if (box.block !== "G") out[name] = n; if (R.info().state !== "run") return { out, stopped: R.info() };
    }
  }
  keys.l = keys.r = 0; R.fresh(); return out;
};
