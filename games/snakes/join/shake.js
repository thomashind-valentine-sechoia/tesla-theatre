// Decides when a phone is really being shaken, and when it has stopped.
// Feed it gravity-included readings in m/s²; it calls start, power (0 to 1) and stop.
export function shaker({ start, power, stop }) {
  let base = null, loud = 0, on = false, quiet = 0, last = 0, flips = [], sign = [0, 0, 0];
  const calm = () => { if (on) { on = false; stop(); } flips = []; };
  return {
    get on() { return on; }, calm,
    feed(x, y, z, t) {
      const a = [x, y, z], dt = Math.min(.1, Math.max(.001, (t - last) / 1000)); if (!base || t - last > 1000) { base = a; loud = 0; last = t; return; } last = t;
      const k = 1 - Math.exp(-dt * 3); base = base.map((b, i) => b + (a[i] - b) * k); const d = a.map((v, i) => v - base[i]), size = Math.hypot(...d);
      loud += (size - loud) * (1 - Math.exp(-dt * (size > loud ? 22 : 9)));
      d.forEach((v, i) => { if (Math.abs(v) > 5 && Math.sign(v) !== sign[i]) { sign[i] = Math.sign(v); flips.push(t); } }); flips = flips.filter(f => t - f < 650);
      if (!on && loud > 7 && flips.length >= 3) { on = true; quiet = t; start(); }     // back and forth, so one bump or picking it up doesn't count
      if (on) { if (loud > 4) quiet = t; if (t - quiet > 420) calm(); else power(Math.min(1, loud / 26)); }
    },
  };
}
