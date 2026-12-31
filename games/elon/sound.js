// Every sound is made on the spot, so there is nothing to download.
let ctx, on = true, noise, bed, scene = null;
try { on = localStorage.getItem('elon-sound') !== 'off'; } catch {}
export const soundOn = () => on;
export const setSound = v => { on = v; try { localStorage.setItem('elon-sound', v ? 'on' : 'off'); } catch {} v ? ambience(scene) : hush(); };
const unlock = () => { try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume().then(() => { if (scene && !bed) ambience(scene); }); } catch {} };
for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, unlock, { passive: true, capture: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); else ambience(scene); });
const ready = () => on && ctx?.state === 'running';
const tone = (f, at, len, vol, type = 'sine', to) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len); };
const hissing = () => { if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); const d = noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * .97 + (Math.random() * 2 - 1) * .1; d[i] = b * 2 + (Math.random() * 2 - 1) * .12; } } const s = ctx.createBufferSource(); s.buffer = noise; return s; };
const hiss = (f, q, len, vol, at = 0) => { const s = hissing(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b).connect(g).connect(ctx.destination); s.start(t); s.stop(t + len); };
const pluck = (f, at, v = .16) => { tone(f, at, .7, v, 'triangle'); tone(f * 2, at, .3, v * .4); };
export const tap = () => { if (ready()) tone(620, 0, .07, .12, 'triangle', 480); };
export const wrong = () => { if (ready()) { const k = .85 + Math.random() * .5; tone(240 * k, 0, .13, .2, 'triangle', 330 * k); tone(300 * k, .13, .18, .2, 'triangle', 170 * k); } };   // a small "nuh-uh"
export const spotted = () => { if (ready()) [659, 784, 988, 1319].forEach((f, i) => pluck(f, i * .07)); };
export const elon = () => { if (!ready()) return; [392, 523, 659, 784, 1047].forEach((f, i) => pluck(f, i * .1, .2)); [523, 659, 784, 1047].forEach(f => pluck(f, .62, .15)); for (let i = 0; i < 9; i++) hiss(1200 + Math.random() * 1600, 1.4, .1, .5, .55 + i * .08 + Math.random() * .05); hiss(300, .5, 1.2, .5); };
export const hint = () => { if (ready()) { tone(440, 0, .5, .12, 'sine', 880); tone(660, .12, .5, .1, 'sine', 1320); } };
export const whoosh = () => { if (ready()) { hiss(500, .8, .5, .6); hiss(1400, 1, .35, .35, .1); } };
export const slow = () => { if (ready()) { tone(330, 0, .2, .2, 'square', 220); tone(220, .2, .3, .16, 'square', 150); } };

// A quiet backdrop for each place, over a murmuring crowd.
const PLACE = {
  beach: { f: 480, v: .42, wave: .11, every: [3500, 8000], extra: () => { const k = 1200 + Math.random() * 500; for (let i = 0; i < 3; i++) tone(k, i * .22, .2, .018, 'sine', k * .72); } },
  charge: { f: 190, v: .5, wave: .19, every: [5000, 11000], extra: () => tone(520, 0, .22, .02, 'square') },
  ski: { f: 700, v: .22, wave: .15, every: [2500, 6000], extra: () => { for (let i = 0; i < 4; i++) tone(2600 + Math.random() * 500, i * .14, .25, .012); } },
  factory: { f: 150, v: .5, wave: .5, every: [1500, 2600], extra: () => { hiss(2400, 9, .16, .3); tone(170, .32, .25, .05, 'sawtooth', 110); } },
  festival: { f: 420, v: .3, wave: .3, every: [469, 469], extra: (() => { let n = 0; return () => { n++; tone(92, 0, .22, .16, 'sine', 44); if (n % 2) hiss(6000, 2, .05, .12, .23); if (n % 2) tone([110, 110, 131, 98][(n >> 2) % 4], .23, .2, .04, 'triangle'); }; })() },
  mars: { f: 240, v: .4, wave: .07, every: [4000, 9000], extra: () => { const k = 300 + Math.random() * 500; tone(k, 0, .7, .022, 'sine', k * 1.6); tone(k * 1.5, .35, .6, .014, 'sine', k); } },
};
function hush() { if (!bed) return; clearTimeout(bed.timer); const { g, s, lfo } = bed; g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0, ctx.currentTime, .2); setTimeout(() => { s.stop(); lfo.stop(); }, 1200); bed = null; }
export function ambience(id) {
  scene = id; hush(); if (!id || !ready() || document.hidden) return; const P = PLACE[id], s = hissing(), b = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), d = ctx.createGain(), swell = ctx.createGain(); s.loop = true; b.type = 'lowpass'; b.frequency.value = P.f; lfo.frequency.value = P.wave; d.gain.value = .4; swell.gain.value = .6; lfo.connect(d).connect(swell.gain);
  g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(P.v * .5, ctx.currentTime + 1.5); s.connect(b).connect(swell).connect(g).connect(ctx.destination); s.start(); lfo.start(); const me = bed = { g, s, lfo };
  const more = () => { me.timer = setTimeout(() => { if (bed !== me) return; if (ready()) P.extra(); more(); }, P.every[0] + Math.random() * (P.every[1] - P.every[0])); }; more();
}
