// Every sound is made on the spot, so there is nothing to download.
let ctx, out, on = true, noise, roar;
try { on = localStorage.getItem('dodge-sound') !== 'off'; } catch {}
export const soundOn = () => on;
export const setSound = v => { on = v; try { localStorage.setItem('dodge-sound', v ? 'on' : 'off'); } catch {} if (!v) engine(0); };
const unlock = () => { try {
  if (!ctx) { ctx = new AudioContext(); out = ctx.createDynamicsCompressor(); out.connect(ctx.destination); noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); roar = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 340; roar.gain.value = 0; s.connect(f).connect(roar).connect(out); s.start(); }
  if (ctx.state === 'suspended') ctx.resume();
} catch {} };
addEventListener('pointerdown', unlock, { passive: true }); addEventListener('keydown', unlock);
const ready = () => on && ctx?.state === 'running', make = fn => (...a) => { if (ready()) fn(...a); };
const tone = (f, at, len, vol, type = 'sine', to = f) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len); };
const hiss = (f, q, len, vol, at = 0, to = f) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at; s.buffer = noise; b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + len); b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len); };
export const hop = make(seat => { const f = [430, 510, 590, 350][seat] * (.96 + Math.random() * .08); tone(f, 0, .09, .07, 'triangle', f * 1.7); });
export const wood = make(() => tone(210, 0, .09, .12, 'triangle', 120));
export const bonk = make(() => tone(160, 0, .1, .12, 'square', 90));
export const bump = make(() => { tone(240, 0, .16, .18, 'square', 620); hiss(900, 1, .12, .25); });
// Each animal has something to say on its way out.
const CRY = { hedgehog: () => { tone(1500, 0, .12, .1, 'square', 2300); tone(1800, .12, .2, .1, 'square', 900); }, pheasant: () => { tone(620, 0, .14, .16, 'sawtooth', 980); tone(900, .17, .3, .16, 'sawtooth', 520); }, dog: () => { tone(900, 0, .12, .16, 'triangle', 1500); tone(1300, .13, .3, .14, 'triangle', 600); }, cat: () => { tone(700, 0, .2, .12, 'sawtooth', 1150); tone(1150, .2, .35, .12, 'sawtooth', 480); }, optimus: () => [880, 660, 440, 220].forEach((f, i) => tone(f, i * .1, .1, .1, 'square')) };
export const out_ = make((how, animal) => { if (how === 'water') { hiss(700, .8, .5, .5, 0, 2200); tone(500, .05, .3, .1, 'sine', 130); } if (how === 'car') { hiss(300, .8, .18, .8); tone(120, 0, .2, .4, 'sine', 45); tone(415, .1, .35, .1, 'sawtooth'); tone(523, .1, .35, .1, 'sawtooth'); } if (how === 'train') { hiss(400, .7, .4, .9); tone(90, 0, .4, .4, 'sine', 40); } if (how === 'slow') for (let i = 0; i < 10; i++) tone(170 + i * 18, i * .07, .1, .1, 'sawtooth'); CRY[animal]?.(); });
export const bell = make(() => { for (let i = 0; i < 6; i++) tone(i % 2 ? 1175 : 1397, i * .22, .2, .05, 'triangle'); });
export const train = make(() => { for (const f of [311, 370, 466]) tone(f, 0, .8, .09, 'sawtooth'); hiss(420, .6, 1.1, .5, 0, 220); });
export const count = make(go => { tone(go ? 988 : 494, 0, go ? .7 : .2, .14, 'square'); });
export const tick = make(n => tone(n <= 5 ? 1320 : 880, 0, .08, n <= 5 ? .14 : .06, 'square'));
export const final = make(() => [392, 523, 659, 784].forEach((f, i) => tone(f, i * .09, .3, .1, 'square')));
export const made = make(() => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i * .11, .35, .1, 'square')));
export const fanfare = make(() => { [[523, 0], [523, .16], [523, .32], [784, .48], [659, .86], [784, 1.02], [1047, 1.2]].forEach(([f, t]) => { tone(f, t, .5, .1, 'square'); tone(f / 2, t, .5, .1, 'triangle'); }); });
export const win = make(() => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .12, .5, .1, 'square')));
export const joined = make(() => { tone(440, 0, .12, .1, 'square', 880); tone(880, .12, .2, .08, 'triangle'); });
export const engine = v => { if (roar) roar.gain.setTargetAtTime(on ? v : 0, ctx.currentTime, .15); };
