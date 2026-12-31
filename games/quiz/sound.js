// The pub piano, the clock and the buzzers are all made on the spot. Only the sound round plays recordings.
let ctx, out, bed, on = true, noise, tap, clip, clipGain, loop, beat = 0;
try { on = localStorage.getItem('quiz-sound') !== 'off'; } catch {}
export const soundOn = () => on;
export const setSound = v => { on = v; try { localStorage.setItem('quiz-sound', v ? 'on' : 'off'); } catch {} if (out) out.gain.value = v ? 1 : 0; };
const unlock = () => { try {
  if (!ctx) {
    ctx = new AudioContext(); const c = ctx.createDynamicsCompressor(); out = ctx.createGain(); out.gain.value = on ? 1 : 0; c.connect(out).connect(ctx.destination); tap = c;
    bed = ctx.createGain(); bed.gain.value = 0; bed.connect(tap);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
} catch {} };
for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, unlock, { passive: true });
export const ready = () => ctx?.state === 'running';
const tone = (f, at, len, vol, type = 'sine', to = f, dest = tap) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(dest); o.start(t); o.stop(t + len); };
const hiss = (f, q, len, vol, at = 0, dest = tap) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at; s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b).connect(g).connect(dest); s.start(t, Math.random() * .5); s.stop(t + len); };
const hz = n => 440 * 2 ** ((n - 69) / 12);
// An upright pub piano: each note is three strings, none of them quite in tune.
const key = (n, at, len = .5, vol = .1) => { for (const [d, v] of [[-7, .5], [0, 1], [8, .5]]) { const f = hz(n) * 2 ** (d / 1200); tone(f, at, len * 1.5, vol * v, 'triangle'); tone(f * 2, at, len * .7, vol * v * .35); tone(f * 3, at, len * .3, vol * v * .18); } hiss(2600, .8, .02, vol * .5, at); };
const make = fn => (...a) => { if (on && ready()) fn(...a); };
const play = (notes, gap, vol = .1) => notes.forEach((n, i) => n && [n].flat().forEach(k => key(k, i * gap, gap * 2.2, vol)));
export const joined = make(i => play([[60, 64], [67, 72 + (i % 3) * 2]], .13));
export const round = make(() => { play([72, 0, 72, 69, 67, 0, 64, 67, [60, 72], 0, [55, 67], 0, [60, 64, 72]], .115, .1); play([48, 0, 55, 0, 43, 0, 55, 0, 48, 0, 43, 0, 36], .115, .11); });
export const last = make(() => { for (const t of [0, .42, .84]) { tone(1244, t, 1.6, .14); tone(2489, t, .9, .07); tone(3370, t, .5, .05); hiss(5000, 1, .04, .2, t); } });      // the bell behind the bar
export const buzz = make(i => { tone([196, 233, 262, 311, 349, 392][i], 0, .5, .16, 'square'); tone([98, 117, 131, 156, 175, 196][i], 0, .5, .14, 'sawtooth'); });
export const locked = make(() => { tone(1400, 0, .06, .06, 'triangle', 1900); });
export const right = make(() => play([[72, 76], [79, 84]], .11, .1));
export const wrong = make(() => { play([[52, 58]], .3, .12); tone(120, .02, .4, .1, 'sawtooth', 84); });
export const tick = make(n => { hiss(n % 2 ? 2400 : 1800, 6, .05, .5); tone(n % 2 ? 1050 : 800, 0, .04, .05); });
export const pour = make(() => { for (let i = 0; i < 26; i++) tone(300 + i * 22 + Math.random() * 160, i * .045, .08, .045, 'sine', 560 + i * 26); hiss(1500, .7, 1.3, .12); });
export const done = make(() => { play([60, 64, 67, 72, 0, 67, 72, 76, [64, 79], 0, [65, 77], 0, [67, 76], 0, [65, 74], [60, 64, 67, 72]], .14, .11); play([36, 0, 43, 0, 40, 0, 43, 0, 48, 0, 41, 0, 43, 0, 43, 36], .14, .12); });
// Under the questions: a plucked bass and brushes, quicker near the end.
const LINE = [36, 0, 43, 0, 39, 0, 41, 42, 43, 0, 39, 0, 36, 0, 34, 35]; let next = 0;
export const groove = (go, hurry) => {
  if (!ctx) return; bed.gain.setTargetAtTime(go && on ? .85 : 0, ctx.currentTime, .15); if (!go || !ready()) { next = 0; return; }
  const gap = hurry ? .15 : .2; if (next < ctx.currentTime) next = ctx.currentTime + .05;
  while (next < ctx.currentTime + .25) { const at = next - ctx.currentTime, n = LINE[beat % 16]; if (n) { tone(hz(n), at, .34, .2, 'triangle', hz(n), bed); tone(hz(n + 12), at, .12, .05, 'sine', hz(n + 12), bed); } hiss(6500, .9, beat % 4 === 2 ? .11 : .04, beat % 4 === 2 ? .09 : .045, at, bed); beat++; next += gap; }
};
// ---- Recordings ----
let meter, bins; const files = new Map();
export const load = url => { if (!files.has(url)) files.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch(e => { files.delete(url); throw e; })); return files.get(url); };
export const stopClip = () => { if (clip) { const c = clip; clip = null; clipGain.gain.setTargetAtTime(0, ctx.currentTime, .08); setTimeout(() => { try { c.stop(); } catch {} }, 500); } };
export async function playClip(url) {
  stopClip(); if (!ctx) return false; const mine = loop = {};
  const buf = await ctx.decodeAudioData((await load(url)).slice(0)); if (loop !== mine) return false;
  clip = ctx.createBufferSource(); clip.buffer = buf; clipGain = ctx.createGain(); meter ??= ctx.createAnalyser(); meter.fftSize = 128; meter.smoothingTimeConstant = .75; bins ??= new Uint8Array(64);
  clip.connect(clipGain).connect(meter); meter.connect(tap); const c = clip; c.onended = () => { if (clip === c) clip = null; }; c.start(); return true;
}
export const playing = () => !!clip;
export const levels = () => { if (!meter || !clip) return null; meter.getByteFrequencyData(bins); return bins; };
