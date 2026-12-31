// Every sound is made on the spot, so there is nothing to download.
let ctx, out, on = true, noise, waves;
try { on = localStorage.getItem('sink-sound') !== 'off'; } catch {}
export const soundOn = () => on;
export const setSound = v => { on = v; try { localStorage.setItem('sink-sound', v ? 'on' : 'off'); } catch {} if (waves) waves.gain.value = v ? .035 : 0; };
const unlock = () => { try {
  if (!ctx) {
    ctx = new AudioContext(); out = ctx.createDynamicsCompressor(); out.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), l = ctx.createOscillator(), a = ctx.createGain(); waves = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 480; l.frequency.value = .11; a.gain.value = 220; l.connect(a).connect(f.frequency); waves.gain.value = on ? .035 : 0; s.connect(f).connect(waves).connect(out); s.start(); l.start();
  }
  if (ctx.state === 'suspended') ctx.resume();
} catch {} };
addEventListener('pointerdown', unlock, { passive: true });
const make = fn => (...a) => { if (on && ctx?.state === 'running') fn(...a); };
const tone = (f, at, len, vol, type = 'sine', to = f, soft = .008) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + soft); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len); };
const hiss = (f, q, len, vol, at = 0, to = f, type = 'bandpass') => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at; s.buffer = noise; b.type = type; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + len); b.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 1.5, len + .1); };
export const gun = make((size = 1) => { hiss(1500, .4, .5, .5, 0, 180, 'lowpass'); tone(150, 0, .4, .5 * Math.min(1.2, size), 'sine', 38); if (size > 1.5) hiss(900, .8, 2.2, .16, .1, 2600); else tone(1700, .5, 1.4, .02, 'sine', 620, .4); });
export const torpedo = make(() => { hiss(700, 1, .5, .4, 0, 300); hiss(420, 3, 2.4, .22, .3, 640); });
export const plane = make(() => { for (const f of [92, 95.500, 184]) tone(f, 0, 4.4, .07, 'sawtooth', f * .84, 1.8); });
export const hit = make(() => { hiss(2600, .3, 1.3, .8, 0, 90, 'lowpass'); tone(96, 0, .8, .7, 'sine', 28); hiss(3200, 1, .5, .14, .12, 1200); });
export const miss = make(() => { hiss(500, .6, .9, .34, 0, 2400); hiss(1800, .8, .8, .16, .25, 600); });
export const sink = make(() => { hiss(700, .4, 2.6, .5, 0, 60, 'lowpass'); for (let i = 0; i < 9; i++) tone(170 + Math.random() * 240, .5 + i * .16, .14, .08, 'sine', 480); tone(74, .1, 2, .16, 'sawtooth', 44, .2); });
export const fall = make(() => { hit(); for (let i = 0; i < 7; i++) hiss(500 + Math.random() * 900, 1.5, .3, .3, .4 + i * .17, 200); });
export const ping = make(() => { for (const [t, v] of [[0, .3], [.75, .13], [1.4, .06]]) { tone(1180, t, 1.1, v, 'sine', 1150); tone(2360, t, .4, v * .2); } });
export const horn = make((at = 0) => { for (const f of [146, 185, 220]) tone(f, at, 1.1, .075, 'sawtooth', f * .985, .07); });
export const turn = make(() => { tone(880, 0, .7, .13, 'triangle'); tone(1320, .13, .9, .11, 'triangle'); });
export const coin = make(() => { tone(988, 0, .1, .06, 'triangle'); tone(1319, .08, .3, .06, 'triangle'); });
export const tick = make(() => tone(620, 0, .08, .1, 'triangle'));
export const pop = make(() => { hiss(1800, .7, .5, .16, 0, 300); });
export const fanfare = make(() => { [392, 392, 523, 659, 523, 659, 784].forEach((f, i) => { tone(f, i * .15, .55, .13, 'triangle'); tone(f / 2, i * .15, .55, .08, 'sawtooth'); }); horn(1.2); });
