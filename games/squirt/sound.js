// Every sound is made on the spot, so there is nothing to download.
let ctx, out, on = true, noise, spray, suck;
try { on = localStorage.getItem('squirt-sound') !== 'off'; } catch {}
export const soundOn = () => on;
export const setSound = v => { on = v; try { localStorage.setItem('squirt-sound', v ? 'on' : 'off'); } catch {} if (!v) flow(0, 0); };
const loop = (f, q, type = 'bandpass') => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); return { b, g }; };
const unlock = () => { try {
  if (!ctx) {
    ctx = new AudioContext(); out = ctx.createDynamicsCompressor(); out.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    spray = loop(1900, .5); suck = loop(500, 5);
  }
  if (ctx.state === 'suspended') ctx.resume();
} catch {} };
addEventListener('pointerdown', unlock, { passive: true });
const ready = () => on && ctx?.state === 'running';
export const flow = (firing, sucking) => { if (!ctx || (!ready() && (firing || sucking))) return; const t = ctx.currentTime; spray.g.gain.setTargetAtTime(firing ? .05 + .022 * firing : 0, t, .06); spray.b.frequency.setTargetAtTime(1700 + Math.random() * 500, t, .1); suck.g.gain.setTargetAtTime(sucking ? .2 : 0, t, .05); suck.b.frequency.setTargetAtTime(380 + 260 * Math.sin(t * 22), t, .02); };
const tone = (f, at, len, vol, type = 'sine', to = f) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len); };
const hiss = (f, q, len, vol, at = 0) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at; s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len); };
const make = fn => (...a) => { if (ready()) fn(...a); };
export const drip = make(fill => tone(420 + fill * 620, 0, .09, .07, 'sine', 700 + fill * 800));
export const pop = make(() => tone(300, 0, .07, .06, 'sine', 620));
export const squeak = make(kind => { const f = kind === 'gold' ? 1500 : kind === 'white' ? 2300 : 1900; tone(f, 0, .11, .11, 'triangle', f * 1.6); tone(f * 1.5, .1, .14, .09, 'triangle', f * .7); hiss(900, 1, .22, .3); if (kind === 'gold') [1175, 1568, 2093].forEach((n, i) => tone(n, .1 + i * .07, .4, .1)); });
export const trumpet = make((at = 0) => { for (const [f, d, l] of [[330, 0, .22], [415, .2, .55]]) { tone(f, at + d, l, .1, 'sawtooth', f * 1.35); tone(f * 1.5, at + d, l, .05, 'square', f * 2.1); } hiss(1300, 2, .6, .1, at + .1); });
export const beep = make(last => tone(last ? 1047 : 523, 0, last ? .5 : .16, .16, 'triangle'));
export const win = make(() => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .09, .5, .13, 'triangle')); trumpet(.35); });
export const fanfare = make(() => { [523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => { tone(f, i * .14, .5, .14, 'triangle'); tone(f / 2, i * .14, .5, .1, 'sine'); }); trumpet(1); trumpet(1.9); });
export const sad = make(() => [392, 370, 349, 262].forEach((f, i) => tone(f, i * .19, .34, .1, 'sawtooth', f * .94)));
export const joined = make(() => trumpet());
