// Every sound is made on the spot, so there is nothing to download.
let ctx, out, on = true, noise, guide = true;
try { on = localStorage.getItem('notes-sound') !== 'off'; guide = localStorage.getItem('notes-guide') !== 'off'; } catch {}
const keep = (k, v) => { try { localStorage.setItem(k, v ? 'on' : 'off'); } catch {} };
export const soundOn = () => on, guideOn = () => guide, setSound = v => { on = v; keep('notes-sound', v); }, setGuide = v => { guide = v; keep('notes-guide', v); };
const unlock = () => { try { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createDynamicsCompressor(); out.connect(ctx.destination); noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (ctx.state === 'suspended') ctx.resume(); } catch {} };
addEventListener('pointerdown', unlock, { passive: true }); addEventListener('keydown', unlock);
const make = fn => (...a) => { if (on && ctx?.state === 'running') fn(...a); }, hz = m => 440 * 2 ** ((m - 69) / 12);
const tone = (f, at, len, vol, type = 'sine', to = f, rise = .006) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len); };
const hiss = (f, q, len, vol, at = 0, to = f) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at; s.buffer = noise; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * .5); s.stop(t + len); };
// The guide: the next note, hummed softly so there is something to copy.
export const cue = make((notes, len) => { if (guide) notes.forEach((m, i) => { tone(hz(m), i * .09, len, .11, 'triangle', undefined, .04); tone(hz(m + 12), i * .09, len * .6, .025, 'sine', undefined, .04); }); });
export const pass = make((notes, good) => notes.forEach((m, i) => { const f = hz(m + 12); tone(f, i * .03, .7, .09); tone(f * 2, i * .03, .35, .05); tone(f * 4.01, i * .03, .12, .03); if (good) tone(f * 3, .05 + i * .03, .5, .025); }));
export const smash = make(() => { hiss(500, .6, .3, .5, 0, 180); hiss(1800, .8, .16, .25); tone(150, 0, .2, .3, 'sine', 55); });
export const count = make(go => tone(go ? 1047 : 523, 0, go ? .5 : .14, .1, 'triangle'));
export const out_ = make(() => [392, 349, 294, 196].forEach((f, i) => tone(f, i * .14, .3, .1, 'sawtooth')));
export const streak = make(() => [1047, 1319, 1568].forEach((f, i) => tone(f, i * .06, .22, .06, 'triangle')));
export const win = make(() => [[523, 0], [659, .13], [784, .26], [1047, .4], [784, .58], [1047, .72]].forEach(([f, t]) => { tone(f, t, .5, .1, 'triangle'); tone(f / 2, t, .5, .08); }));
export const joined = make(() => { tone(440, 0, .14, .1, 'triangle', 660); tone(880, .12, .25, .07); });
