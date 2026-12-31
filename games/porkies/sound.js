// Every sound is made on the spot, so there is nothing to download.
let ctx, out, tunes, on = true, noise, playing = false, beat = 0, nextAt = 0, timer;
try { on = localStorage.getItem('porkies-sound') !== 'off'; } catch {}
export const soundOn = () => on;
export const setSound = v => { on = v; try { localStorage.setItem('porkies-sound', v ? 'on' : 'off'); } catch {} if (!v) music(false); };
const unlock = () => { try {
  if (!ctx) { ctx = new AudioContext(); out = ctx.createDynamicsCompressor(); out.connect(ctx.destination); tunes = ctx.createGain(); tunes.gain.value = .55; tunes.connect(out); noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  if (ctx.state === 'suspended') ctx.resume();
} catch {} };
addEventListener('pointerdown', unlock, { passive: true });
const ready = () => on && ctx?.state === 'running';
const tone = (f, at, len, vol, type = 'sine', to = f, dest = out) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(dest); o.start(t); o.stop(t + len); };
const hiss = (f, q, len, vol, at = 0, dest = out) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at; s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b).connect(g).connect(dest); s.start(t, Math.random() * .5); s.stop(t + len); };
const make = fn => (...a) => { if (ready()) fn(...a); };
// A grunt: a rough buzz through two moving vowels.
const grunt = (at, f, len, vol = .5) => { const o = ctx.createOscillator(), r = ctx.createOscillator(), rg = ctx.createGain(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.5, t + len * .4); o.frequency.linearRampToValueAtTime(f * .7, t + len); r.type = 'square'; r.frequency.value = 34; rg.gain.value = f * .35; r.connect(rg).connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + len); for (const [a, b, q] of [[520, 780, 5], [1250, 1900, 7]]) { const v = ctx.createBiquadFilter(); v.type = 'bandpass'; v.Q.value = q; v.frequency.setValueAtTime(a, t); v.frequency.linearRampToValueAtTime(b, t + len * .5); v.frequency.linearRampToValueAtTime(a * .8, t + len); o.connect(v).connect(g); } g.connect(out); for (const x of [o, r]) { x.start(t); x.stop(t + len); } };
export const oink = make((i = 0) => { const f = 105 + i * 13; grunt(0, f, .16); grunt(.2, f * 1.15, .26); });
export const squeal = make(() => { tone(700, 0, .5, .09, 'sawtooth', 1700); tone(1050, .02, .5, .05, 'square', 2300); grunt(.42, 130, .3, .4); });
export const serve = make(() => { hiss(2600, 2, .05, .3); tone(1900, .02, .5, .05, 'sine', 1880); tone(180, 0, .12, .25, 'sine', 90); });
export const plop = make(n => tone(300 + n * 34, 0, .13, .18, 'triangle', 520 + n * 40));
export const choose = make(() => { tone(660, 0, .12, .12, 'triangle'); tone(880, .08, .22, .12, 'triangle'); });
export const beep = make(last => tone(last ? 988 : 740, 0, .14, .13, 'triangle'));
export const drum = make((len = 2.5) => { for (let t = 0, i = 0; t < len; t += .045, i++) hiss(190 + (i % 2) * 30, 1.2, .07, .12 + .3 * t / len, t); });
export const crack = make(() => { hiss(900, .7, .25, .7); hiss(3200, 1, .12, .35, .02); tone(150, 0, .25, .4, 'sine', 50); });
export const lie = make(i => { tone(300, .02, .3, .16, 'triangle', 900); grunt(.34, 110 + i * 12, .16); grunt(.54, 125 + i * 12, .3); [330, 311, 233].forEach((f, j) => tone(f, .95 + j * .17, .3, .07, 'sawtooth', f * .97)); });
export const truth = make(() => { [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, i * .07, 1.1, .11, 'triangle'); tone(f * 2, i * .07 + .02, .7, .03, 'sine'); }); [262, 392, 523].forEach(f => tone(f, .38, 1.5, .09, 'triangle')); hiss(7000, 1, 1.3, .08, .3); });
export const fanfare = make(() => { [392, 392, 523, 659, 523, 659, 784].forEach((f, i) => { tone(f, i * .15, .45, .13, 'triangle'); tone(f / 2, i * .15, .4, .08, 'sawtooth'); }); [523, 659, 784, 1047].forEach(f => tone(f, 1.1, 1.8, .08, 'triangle')); });
// A quiet oompah while people think.
const BASS = [98, 73.4, 98, 73.4, 130.8, 98, 73.4, 98], CHORD = [[196, 247, 294], [220, 262, 294], [196, 247, 294], [220, 262, 294], [262, 330, 392], [196, 247, 294], [220, 262, 370], [196, 247, 294]], TUNE = [587, 0, 494, 523, 587, 0, 494, 0, 523, 0, 440, 494, 523, 0, 440, 0, 494, 0, 392, 440, 494, 0, 587, 0, 440, 0, 370, 0, 294, 330, 370, 0, 659, 0, 523, 587, 659, 0, 523, 0, 587, 0, 494, 0, 392, 0, 494, 0, 440, 440, 494, 440, 370, 0, 294, 0, 392, 0, 494, 440, 392, 0, 0, 0];
export function music(play) {
  if (play === playing) return; playing = play; clearInterval(timer); if (!play) return; beat = 0; nextAt = 0;
  timer = setInterval(() => { if (!ready() || document.hidden) { nextAt = 0; return; } if (!nextAt) nextAt = ctx.currentTime + .1; while (nextAt < ctx.currentTime + .4) { const at = nextAt - ctx.currentTime, s = beat % 64, bar = s >> 3; if (s % 4 === 0) tone(BASS[bar] * (s % 8 ? .75 : 1), at, .24, .2, 'triangle', BASS[bar] * (s % 8 ? .74 : .98), tunes); if (s % 4 === 2) { CHORD[bar].forEach(f => tone(f, at, .11, .035, 'sawtooth', f, tunes)); hiss(5200, 1, .04, .05, at, tunes); } if (TUNE[s] && Math.floor(beat / 64) % 2) tone(TUNE[s], at, .2, .05, 'square', TUNE[s], tunes); nextAt += .205; beat++; } }, 120);
}
