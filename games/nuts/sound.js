// Recorded sounds and music (see CREDITS.md). tools/sounds.py makes art/sounds.mp3, with every short sound in one file, and prints this list of where each starts.
const AT = {"step0":[0.1,0.205],"step1":[0.385,0.21],"step2":[0.675,0.21],"step3":[0.965,0.197],"climb0":[1.242,0.19],"climb1":[1.513,0.2],"climb2":[1.793,0.183],"climb3":[2.055,0.199],"climb4":[2.335,0.194],"dig0":[2.609,0.336],"dig1":[3.025,0.28],"dig2":[3.385,0.3],"dig3":[3.765,0.3],"dig4":[4.145,0.3],"leaf0":[4.525,0.4],"leaf1":[5.005,0.4],"leaf2":[5.485,0.4],"leaves":[5.965,1.031],"munch0":[7.077,0.37],"munch1":[7.527,0.223],"munch2":[7.829,0.296],"munch3":[8.206,0.233],"munch4":[8.519,0.25],"pluck":[8.849,1.2],"hop":[10.129,0.388],"land":[10.597,0.309],"boing":[10.986,0.847],"splash":[11.913,1.221],"chirp":[13.214,0.3],"bury":[13.594,2.685],"haul":[16.359,3.21],"steal":[19.649,1.49],"no":[21.219,1.05],"undo":[22.349,0.56],"count":[22.989,1.2],"go":[24.269,2.89],"tick":[27.239,0.3],"warn":[27.619,2.62],"gold":[30.319,3.25],"joined":[33.649,2.19],"tap":[35.919,0.082],"cheer":[36.081,5.16]};
const TUNES = { lobby: ['lobby'], play: ['workshop', 'mischief'], hard: ['sneaky', 'mischief', 'workshop'], rush: ['rush'] };      // rush is the workshop tune, faster, for the last minute
const keep = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
let on = keep('nuts-sound') !== 'off', musicOn = keep('nuts-music') !== 'off', ctx, out, song, air, bank, mood = '', level = 'easy', quiet = false, turn = 0, now = null, scene = null, want = '';

function wake() {                                 // browsers may hold sound back until somebody touches the screen
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)(); const press = ctx.createDynamicsCompressor(); press.threshold.value = -10; press.ratio.value = 6; press.attack.value = .004; press.connect(ctx.destination);
      out = ctx.createGain(); song = ctx.createGain(); air = ctx.createGain(); for (const g of [out, song, air]) g.connect(press); song.gain.value = air.gain.value = 0; levels();
      fetch('art/sounds.mp3').then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no))).then(b => { bank = b; }).catch(() => {});
    }
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume().then(tunes, () => {}); tunes();
  } catch {}
}
for (const t of ['pointerdown', 'keydown']) addEventListener(t, wake, { passive: true }); setTimeout(wake, 300);
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) { ctx.suspend(); now?.el.pause(); scene?.el.pause(); } else wake(); });

// ---- Music, with birds or crickets behind it ----
const glide = (g, v, secs) => { const t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v, t + secs); };
function levels() { if (!ctx) return; glide(out.gain, on ? .95 : 0, .05); glide(song.gain, musicOn ? (quiet ? .16 : .42) : 0, .5); glide(air.gain, on ? (quiet ? .2 : .6) : 0, .8); }
function player(src, bus, loop, done) { const el = new Audio(src), g = ctx.createGain(); el.loop = loop; el.preload = 'auto'; g.gain.value = 0; ctx.createMediaElementSource(el).connect(g).connect(bus); el.onended = done ?? null; return { el, g, src }; }
const stop = p => { if (!p) return; glide(p.g.gain, 0, 1.2); p.el.onended = null; setTimeout(() => { p.el.pause(); p.el.removeAttribute('src'); p.g.disconnect(); }, 1400); };
const start = p => { const go = p.el.play(); glide(p.g.gain, 1, 1); go?.catch(() => {}); return p; };
function tunes() {
  if (!ctx || ctx.state !== 'running' || document.hidden) return;
  const place = level === 'hard' ? 'night' : 'day'; if (on) { if (scene?.src !== `art/${place}.mp3`) { stop(scene); scene = start(player(`art/${place}.mp3`, air, true)); } else if (scene.el.paused) start(scene); } else scene?.el.pause();
  if (!musicOn || !mood) { now?.el.pause(); return; } if (want !== mood) { stop(now); now = null; want = mood; turn = 0; }
  if (now) { if (now.el.paused && !now.el.ended) start(now); return; } const list = TUNES[mood === 'play' && level === 'hard' ? 'hard' : mood]; now = start(player(`art/${list[turn++ % list.length]}.mp3`, song, list.length < 2, () => { now = null; tunes(); }));
}
export const music = (m, l = level) => { if (m === mood && l === level) return; mood = m; level = l; tunes(); }, hush = v => { if (quiet !== v) { quiet = v; levels(); } };
export const soundOn = () => on, setSound = v => { on = v; keep('nuts-sound', v ? 'on' : 'off'); levels(); tunes(); }, songOn = () => musicOn, setSong = v => { musicOn = v; keep('nuts-music', v ? 'on' : 'off'); levels(); tunes(); };

// ---- Short sounds. Each has a few recordings, never the same one twice running, and comes from its player's side of the screen ----
const last = {}; let side = 0; export const from = x => { side = x; };
function hit(name, { n = 1, vol = 1, rate = 1, vary = .05, wait = 0 } = {}) {
  if (!on || !bank || ctx?.state !== 'running') return; let k = Math.floor(Math.random() * n); if (n > 1 && k === last[name]) k = (k + 1) % n; last[name] = k; const [at, len] = AT[n > 1 ? name + k : name], t = ctx.currentTime + wait;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = bank; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary); g.gain.value = vol * (n > 1 ? .85 + Math.random() * .3 : 1); let end = g; if (ctx.createStereoPanner && side) { end = ctx.createStereoPanner(); end.pan.value = side; g.connect(end); } s.connect(g); end.connect(out); s.start(t, at, len);
}
const duck = secs => { if (!ctx || !musicOn || quiet) return; const g = song.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(.16, t + .08); g.setValueAtTime(.16, t + secs); g.linearRampToValueAtTime(.42, t + secs + .7); };
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];        // cheeks fill up a cheerful scale
export const step = bark => hit(bark ? 'climb' : 'step', { n: bark ? 5 : 4, vol: bark ? .6 : .4, vary: .1 }), scratch = leaves => hit(leaves ? 'leaf' : 'dig', { n: leaves ? 3 : 5, vol: .75, vary: .1 });
export const hop = () => hit('hop', { vol: .8, vary: .06 }), thud = soft => hit('land', { vol: soft ? .5 : 1, vary: .08 }), rustle = () => hit('leaves', { vol: .9 });
export const munch = (worth, full = 1) => { hit('munch', { n: 5, vary: .08 }); hit('pluck', { rate: 2 ** (SCALE[Math.min(7, full - 1)] / 12), vary: 0, wait: .09 }); if (worth > 20) { duck(1.6); hit('gold', { vary: 0, wait: .1 }); } };
export const bury = pts => { duck(1.2); hit(pts >= 10 ? 'haul' : 'bury', { vary: 0 }); }, undo = () => hit('undo'), steal = () => { duck(1.2); hit('steal', { vary: .02 }); }, no = () => hit('no', { vary: 0 });
export const boing = () => { hit('boing', { vary: .04 }); hit('chirp', { wait: .1, vol: .8 }); }, splash = () => hit('splash'), gold = () => { duck(1.5); hit('gold', { vary: 0 }); }, warn = () => { duck(1.1); hit('warn', { vary: 0 }); }, joined = () => hit('joined', { vary: 0 }), tap = () => hit('tap');
export const count = go => hit(go ? 'go' : 'count', { vary: 0 }), tick = () => hit('tick', { vary: 0 }), cheer = () => { duck(4.2); hit('cheer', { vary: 0 }); };
export const peek = () => ({ state: ctx?.state, bank: !!bank, mood, level, tune: now?.src, air: scene?.src, song: song?.gain.value, paused: now?.el.paused });      // for the tests
