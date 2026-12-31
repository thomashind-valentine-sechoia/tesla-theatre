// All sounds are made on the spot, so there is nothing to download.
let ctx, on = true, noise;
try { on = localStorage.getItem('four-sound') !== 'off'; } catch {}
export const soundOn = () => on;
export const setSound = v => { on = v; try { localStorage.setItem('four-sound', v ? 'on' : 'off'); } catch {} };
const unlock = () => { try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); } catch {} };
for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, unlock, { passive: true });
const ready = () => on && ctx?.state === 'running';
const tone = (f, at, len, vol, type = 'sine') => {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
};
const hiss = (f, q, len, vol, at = 0) => {
  if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at;
  s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  s.connect(b).connect(g).connect(ctx.destination); s.start(t); s.stop(t + len);
};
// Brass rings, ivory knocks. Each lands a little higher in pitch as the column fills.
export const land = (who, row, force) => {
  if (!ready()) return; const up = 1 + row * .07;
  hiss(1900 * up, 2.5, .06, .75 * force); tone(170 * up, 0, .14, .42 * force);
  if (who) tone(980 * up, 0, .06, .13 * force, 'triangle'); else { tone(1510 * up, 0, .32, .06 * force); tone(2390 * up, 0, .2, .035 * force); }
};
export const slide = () => { if (ready()) { hiss(700, 1.2, .3, .3); hiss(2600, 3, .05, .4, .26); } };
export const spill = n => { if (ready()) for (let i = 0; i < Math.min(26, n + 4); i++) { const at = .28 + Math.random() * .75, v = .7 + Math.random() * .7; hiss(2300 * v, 3, .05, .22, at); tone(300 * v, at, .07, .07); } };
export const tick = () => { if (ready()) hiss(3400, 6, .02, .14); };
export const nope = () => { if (ready()) { tone(150, 0, .12, .25); tone(130, .09, .14, .22); } };
const bar = (f, at, v = .2) => { tone(f, at, .9, v); tone(f * 4, at, .18, v * .25); };     // a wooden bar, struck
export const four = () => { if (ready()) { [523, 659, 784, 1047].forEach((f, i) => bar(f, i * .15, .24)); [523, 659, 784, 1047].forEach(f => bar(f, .78, .12)); } };
export const lost = () => { if (ready()) [523, 440, 349, 262].forEach((f, i) => bar(f, i * .17, .18)); };
export const drawn = () => { if (ready()) { bar(440, 0); bar(440, .2); } };
