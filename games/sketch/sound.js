// Every sound is made on the spot, so there is nothing to download.
let ctx, out, on = true, noise, felt, drag;
try { on = localStorage.getItem('sketch-sound') !== 'off'; } catch {}
export const soundOn = () => on;
export const setSound = v => { on = v; try { localStorage.setItem('sketch-sound', v ? 'on' : 'off'); } catch {} if (!v) scratch(0); };
const loop = (f, q) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); return { b, g }; };
const unlock = () => { try {
  if (!ctx) {
    ctx = new AudioContext(); out = ctx.createDynamicsCompressor(); out.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    felt = loop(3400, 1.4); drag = loop(620, .8);
  }
  if (ctx.state === 'suspended') ctx.resume();
} catch {} };
addEventListener('pointerdown', unlock, { passive: true });
const ready = () => on && ctx?.state === 'running';
export const scratch = v => { if (!ctx || (!ready() && v)) return; const t = ctx.currentTime; felt.g.gain.setTargetAtTime(Math.min(.1, v * .06), t, .03); drag.g.gain.setTargetAtTime(Math.min(.12, v * .07), t, .03); felt.b.frequency.setTargetAtTime(2700 + v * 900, t, .04); };
const tone = (f, at, len, vol, type = 'sine', to = f) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len); };
const hiss = (f, to, q, len, vol, at = 0) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at; s.buffer = noise; b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + len); b.Q.value = q; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + len * .35); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len); };
const pluck = (f, at = 0, vol = .16) => { tone(f, at, .5, vol, 'triangle'); tone(f * 2, at, .22, vol * .4); tone(f * 4, at, .06, vol * .3); };       // a toy xylophone
const make = fn => (...a) => { if (ready()) fn(...a); };
export const page = make(() => { hiss(700, 2600, .7, .5, .32); hiss(2400, 900, .6, .4, .22, .42); });
export const joined = make(() => { pluck(523); pluck(784, .09); });
export const right = make(place => { const b = [523, 587, 659, 698, 784][Math.min(4, place - 1)]; pluck(b); pluck(b * 1.25, .08); pluck(b * 1.5, .16); pluck(b * 2, .24); });
export const wrong = make(() => tone(210, 0, .12, .09, 'triangle', 150));
export const close = make(() => { pluck(440, 0, .1); pluck(466, .1, .1); });
export const hint = make(() => pluck(1047, 0, .1));
export const tick = make(hot => { tone(hot ? 1500 : 1100, 0, .05, .12, 'triangle'); });
export const start = make(() => { pluck(392); pluck(523, .12); pluck(659, .24); });
export const reveal = make(good => (good ? [523, 659, 784, 1047] : [440, 392, 349, 294]).forEach((f, i) => pluck(f, i * .11, .13)));
export const fanfare = make(() => [523, 523, 659, 784, 659, 784, 1047, 1319].forEach((f, i) => { pluck(f, i * .14); tone(f / 2, i * .14, .4, .1); }));
