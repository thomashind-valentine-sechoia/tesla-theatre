// All sounds are made on the spot, so there is nothing to download.
import { soundOn, setSound } from '../verba/sound.js';
export { soundOn, setSound };
let ctx, noise;
export const unlock = () => { try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); } catch {} };
addEventListener('pointerdown', unlock, { passive: true });
const ready = () => soundOn() && ctx?.state === 'running';
const tone = (f, at, len, vol, type = 'sine') => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len); };
const hiss = (f, q, len, vol, at = 0, to = f) => {
  if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at; s.buffer = noise; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + len * .25); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b).connect(g).connect(ctx.destination); s.start(t); s.stop(t + len);
};
const v = () => .92 + Math.random() * .16;
export const flick = () => { if (ready()) { hiss(3400 * v(), .9, .11, .28, 0, 1700); tone(180 * v(), .09, .04, .06); } };
export const turn = () => { if (ready()) { hiss(1800, 1.2, .09, .24, 0, 4200); hiss(900 * v(), 2, .05, .4, .1); } };
const clink = (at, vol) => { const f = 3100 * v(); tone(f, at, .07, vol, 'triangle'); tone(f * 1.52, at, .05, vol * .6); hiss(5200, 3, .03, vol * 1.6, at); };
export const chips = (n = 3) => { if (ready()) for (let i = 0; i < Math.min(9, n); i++) clink(i * .045 * v(), .07 + Math.random() * .04); };
export const knock = () => { if (ready()) for (const t of [0, .13]) { tone(150, t, .09, .5); hiss(420, 2, .05, .5, t); } };
export const muck = () => { if (ready()) hiss(1500, .7, .2, .2, 0, 600); };
const bell = (f, at, vol = .14) => { tone(f, at, 1.1, vol); tone(f * 2.01, at, .5, vol * .3); tone(f * 3.9, at, .14, vol * .22); };
export const win = big => { if (ready()) (big ? [392, 494, 587, 784, 988] : [523, 659, 784]).forEach((f, i) => bell(f, i * .085)); };
export const fanfare = () => { if (ready()) [392, 494, 587, 784, 988, 1175, 1568].forEach((f, i) => bell(f, i * .11, .17)); };
export const joined = () => { if (ready()) { bell(587, 0); bell(880, .1); } };
export const yourTurn = () => { if (ready()) { bell(659, 0); bell(880, .12); } };
export const allin = () => { if (ready()) { tone(74, 0, .7, .5); tone(111, .02, .5, .2, 'triangle'); hiss(300, 1, .5, .3); chips(9); } };
export const thud = () => { if (ready()) { tone(62, 0, .16, .5); tone(58, .24, .2, .4); } };            // a heartbeat, before an all-in card
