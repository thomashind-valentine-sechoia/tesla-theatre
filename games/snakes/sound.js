// Every sound is made on the spot, so there is nothing to download.
let ctx, out, on = true, noise;
try { on = localStorage.getItem('snakes-sound') !== 'off'; } catch {}
export const soundOn = () => on;
export const setSound = v => { on = v; try { localStorage.setItem('snakes-sound', v ? 'on' : 'off'); } catch {} };
const unlock = () => { try {
  if (!ctx) { ctx = new AudioContext(); out = ctx.createDynamicsCompressor(); out.connect(ctx.destination); noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  if (ctx.state === 'suspended') ctx.resume();
} catch {} };
addEventListener('pointerdown', unlock, { passive: true });
const tone = (f, at, len, vol, type = 'sine', to = f) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len); };
const hiss = (f, q, len, vol, at = 0, type = 'bandpass') => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at; s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len); };
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];
const knock = (v = 1, at = 0) => { hiss(1500 + Math.random() * 900, 3, .06, .5 * v, at); tone(330 + Math.random() * 90, at, .07, .2 * v, 'triangle', 170); };
const S = {
  knock, rattle: p => knock(.25 + p * .4),
  rolled: () => { tone(784, 0, .16, .12, 'triangle'); tone(1175, .09, .3, .12, 'triangle'); },
  hop: n => { tone(SCALE[n % 10] / 2, 0, .13, .2, 'triangle', SCALE[n % 10] * .75); hiss(700, 1, .05, .12); },
  rung: n => { tone(SCALE[n % 10] * (n > 9 ? 2 : 1), 0, .16, .13, 'triangle'); knock(.12); },
  top: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * .08, .45, .12, 'triangle')),
  slide: len => { const d = .55 + len * .15; tone(1500, 0, d, .1, 'sine', 260); tone(1510, 0, d, .05, 'triangle', 255); hiss(900, .7, d, .1); },
  hiss: () => { hiss(6200, .8, .75, .3, 0, 'highpass'); hiss(5200, 2, .3, .15, .1); },
  bump: () => { tone(170, 0, .28, .35, 'sine', 60); [392, 349, 294].forEach((f, i) => tone(f, .12 + i * .15, .24, .09, 'sawtooth', f * .95)); },
  turn: () => { tone(659, 0, .14, .1, 'triangle'); tone(880, .1, .25, .1, 'triangle'); },
  joined: () => [523, 784, 1047].forEach((f, i) => tone(f, i * .07, .3, .12, 'triangle')),
  no: () => tone(220, 0, .2, .12, 'square', 160),
  fanfare: () => { [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => { const at = [0, .12, .24, .36, .54, .72, .84, .98][i]; tone(f, at, i === 7 ? 1.2 : .3, .14, 'triangle'); tone(f / 2, at, i === 7 ? 1.2 : .3, .1, 'sawtooth'); }); hiss(180, .6, 4.5, .9, 1.2, 'lowpass'); },
};
export const play = (name, ...a) => { if (on && ctx?.state === 'running') S[name]?.(...a); };
