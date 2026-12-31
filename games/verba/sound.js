// All sounds are made on the spot, so there is nothing to download.
let ctx, on = true;
try { on = localStorage.getItem('amp-sound') !== 'off'; } catch {}
export const soundOn = () => on;
export const setSound = v => { on = v; try { localStorage.setItem('amp-sound', v ? 'on' : 'off'); } catch {} };
export const unlock = () => { try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); } catch {} };
addEventListener('pointerdown', unlock, { passive: true });
const ready = () => on && ctx?.state === 'running';
const tone = (f, at, len, vol, type = 'sine') => {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
};
let noise;
const hiss = (f, q, len, vol, at = 0) => {
  if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at;
  s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  s.connect(b).connect(g).connect(ctx.destination); s.start(t); s.stop(t + len);
};
export const clack = () => { if (ready()) { const v = .9 + Math.random() * .25; hiss(2600 * v, 3, .05, .7); tone(1250 * v, 0, .07, .12, 'triangle'); tone(240 * v, 0, .09, .3); } };
export const rustle = () => { if (ready()) { hiss(1500, .8, .16, .22); hiss(2400, .8, .12, .16, .07); } };
export const tick = () => { if (ready()) hiss(3200, 5, .025, .25); };
const bar = (f, at, v = .2) => { tone(f, at, .9, v); tone(f * 4, at, .18, v * .25); };     // a wooden bar, struck
export const chime = n => { if (ready()) [392, 494, 587, 784].slice(0, n > 40 ? 4 : n > 18 ? 3 : 2).forEach((f, i) => bar(f, i * .09)); };
export const fanfare = () => { if (ready()) [392, 494, 587, 784, 988, 1175].forEach((f, i) => bar(f, i * .1, .22)); };
export const joined = () => { if (ready()) { bar(587, 0); bar(880, .1); } };
export const yourTurn = () => { if (ready()) { bar(659, 0); bar(784, .12); } };
