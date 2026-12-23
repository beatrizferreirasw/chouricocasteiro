// Test bot for zoocafe/?debug: plays a round in simulated time. skill 0..1 = how often it reacts to a wanted animal.
window.__zooBot = (skill = 1) => {
  const Z = window.__zoo; let n = 0;
  while (Z.info().state === "play" && n++ < 60 * 100) {
    Z.step(1 / 60);
    if (n % 30 === 0 && Math.random() < skill) { const s = Z.spots.find((q) => q.pet && (q.thief || Z.guests.some((g) => g.want === q.pet))); if (s) Z.tap(s); }
  }
  return Z.info();
};
