// Every sound is made on the spot, so there is nothing to download.
let ctx, out, on = true, noise, motors = [], tyre, wind;
try { on = localStorage.getItem('race-sound') !== 'off'; } catch {}
export const soundOn = () => on;
export const setSound = v => { on = v; try { localStorage.setItem('race-sound', v ? 'on' : 'off'); } catch {} if (!v) drive([]); };
const loop = (f, q) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); return { b, g }; };
const unlock = () => { try {
  if (!ctx) {
    ctx = new AudioContext(); out = ctx.createDynamicsCompressor(); out.connect(ctx.destination); noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    tyre = loop(1150, 7); wind = loop(520, .6);
    for (let i = 0; i < 4; i++) { const g = ctx.createGain(), p = ctx.createStereoPanner(), f = ctx.createBiquadFilter(), a = ctx.createOscillator(), b = ctx.createOscillator(), h = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 1500; a.type = 'triangle'; b.type = 'sawtooth'; h.gain.value = .22; g.gain.value = 0; a.connect(f); b.connect(h).connect(f); f.connect(g).connect(p).connect(out); a.start(); b.start(); motors.push({ g, p, a, b, f }); }
  }
  if (ctx.state === 'suspended') ctx.resume();
} catch {} };
addEventListener('pointerdown', unlock, { passive: true });
const ready = () => on && ctx?.state === 'running';
// list: one entry for each person's car, { v (0 to 1), gas, slide, boost }
export const drive = list => { if (!ctx) return; const t = ctx.currentTime, n = list.length, live = ready(); motors.forEach((m, i) => { const c = list[i]; m.g.gain.setTargetAtTime(live && c ? (.012 + .03 * c.v + (c.gas ? .014 : 0)) / Math.sqrt(n) : 0, t, .08); if (!c) return; const f = 95 + 560 * c.v + (c.boost ? 130 : 0); m.a.frequency.setTargetAtTime(f, t, .06); m.b.frequency.setTargetAtTime(f * 2.02, t, .06); m.f.frequency.setTargetAtTime(700 + 2400 * c.v, t, .1); m.p.pan.value = n > 1 ? (i & 1 ? .5 : -.5) : 0; });
  const top = Math.max(0, ...list.map(c => c.v)), sl = Math.max(0, ...list.map(c => c.slide)); wind.g.gain.setTargetAtTime(live ? top * .05 : 0, t, .15); wind.b.frequency.setTargetAtTime(350 + top * 600, t, .15); tyre.g.gain.setTargetAtTime(live ? sl * .1 : 0, t, .05); tyre.b.frequency.setTargetAtTime(980 + 160 * Math.sin(t * 9), t, .05); };
const tone = (f, at, len, vol, type = 'sine', to = f) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len); };
const hiss = (f, q, len, vol, at = 0, to = f) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at; s.buffer = noise; b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + len); b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len); };
const make = fn => (...a) => { if (ready()) fn(...a); };
export const count = make(go => { tone(go ? 988 : 494, 0, go ? .8 : .22, .17, 'square'); tone(go ? 1976 : 988, 0, go ? .6 : .15, .06); });
export const boost = make(() => { hiss(500, 1.2, .75, .35, 0, 3200); tone(180, 0, .6, .1, 'sawtooth', 720); });
export const bump = make(hit => { hiss(260, .8, .2, Math.min(.8, .15 + hit * .05)); tone(90, 0, .16, Math.min(.35, .08 + hit * .02), 'sine', 45); });
export const lap = make(() => [784, 1047].forEach((f, i) => tone(f, i * .1, .35, .11, 'triangle')));
export const cheer = make((big) => { hiss(1100, .5, big ? 3 : 1.6, .2, 0, 1500); hiss(2100, .7, big ? 2.6 : 1.3, .09, .1, 1700); (big ? [523, 659, 784, 1047, 1319] : [523, 784]).forEach((f, i) => tone(f, i * .12, .6, .11, 'triangle')); });
export const joined = make(() => { tone(220, 0, .5, .09, 'sawtooth', 660); tone(880, .25, .3, .08, 'triangle'); });
// ---- Weapons and Autopilot ----
const FIRE = { bolt: () => { tone(1900, 0, .35, .13, 'sawtooth', 240); hiss(3000, 2, .3, .16); }, slick: () => { hiss(4200, 3, .5, .22, 0, 1500); tone(1500, 0, .3, .06, 'sine', 2600); }, horn: () => { for (const f of [370, 466]) { tone(f, 0, .55, .17, 'sawtooth'); tone(f / 2, 0, .55, .12, 'square'); } }, sentry: () => [392, 587, 784].forEach((f, i) => tone(f, i * .07, .5, .1)), charge: () => boost() };
export const fire = make(k => FIRE[k]?.());
export const box = make(() => [659, 880, 1175].forEach((f, i) => tone(f, i * .06, .2, .11, 'triangle')));
export const zapped = make(() => { tone(700, 0, .9, .15, 'sawtooth', 70); hiss(1800, 1, .5, .3, 0, 400); });
export const pilot = make(() => [523, 784].forEach((f, i) => tone(f, i * .13, .5, .14)));
export const flip = make(() => { hiss(900, 1.4, .6, .28, 0, 2600); tone(330, 0, .6, .07, 'triangle', 990); });
export const pilotReady = make(() => tone(784, 0, .4, .08));
export const fell = make(() => { tone(900, 0, 1.1, .13, 'sine', 110); hiss(500, .5, .9, .3, 1); });
