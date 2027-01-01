// Works out the note someone is singing, on their own phone. No sound ever leaves the phone, only the note and how loud it is.
const LOWEST = 65, HIGHEST = 1250;
export const midi = hz => 69 + 12 * Math.log2(hz / 440);
// McLeod's pitch method: compares the wave with itself, slid along. The first strong match is the length of one wave.
let score = new Float32Array(1);
export function detect(x, rate) {
  const far = Math.min(Math.ceil(rate / LOWEST), x.length >> 1), W = x.length - far; let mean = 0, sum = 0; for (let i = 0; i < x.length; i++) mean += x[i]; mean /= x.length; for (let i = 0; i < x.length; i++) { x[i] -= mean; sum += x[i] * x[i]; }
  const loud = Math.sqrt(sum / x.length); if (loud < 1e-4) return { loud, hz: 0, clear: 0 };
  if (score.length < far + 1) score = new Float32Array(far + 1); let a = 0, b = 0; for (let i = 0; i < W; i++) a += x[i] * x[i]; b = a;
  for (let k = 0; k <= far; k++) { let s = 0; for (let i = 0; i < W; i++) s += x[i] * x[i + k]; score[k] = 2 * s / (a + b || 1); if (k < far) b += x[k + W] * x[k + W] - x[k] * x[k]; }
  const tops = []; let k = 1, high = 0; while (k < far && score[k] > 0) k++;
  while (k < far) { while (k < far && score[k] <= 0) k++; let top = k; while (k < far && score[k] > 0) { if (score[k] > score[top]) top = k; k++; } if (top > 1 && top < far - 1 && score[top] > 0) { tops.push(top); high = Math.max(high, score[top]); } }
  const at = tops.find(t => score[t] >= high * .9); if (!at) return { loud, hz: 0, clear: 0 };
  const l = score[at - 1], m = score[at], r = score[at + 1], d = l - 2 * m + r, hz = rate / (at + (d ? (l - r) / (2 * d) : 0)); return hz > HIGHEST ? { loud, hz: 0, clear: 0 } : { loud, hz, clear: m };
}

// Turns many quick readings into one steady note: ignores the room, other singers, and one-off slips of an octave.
export function steady() {
  const last = []; let note = null, odd = 0;
  return {
    room: .002, voice: 0, ease: 1,
    get gate() { return Math.max(this.room * 2.2, this.voice * .2 * this.ease, .0025); },
    take({ loud, hz, clear }) {
      if (loud < this.gate || clear < .8 || !hz) { last.length = 0; note = null; odd = 0; return null; }
      const m = midi(hz); if (note !== null && Math.abs(m - note) > 7 && ++odd < 3) return note; odd = 0;
      last.push(m); if (last.length > 3 || (note !== null && Math.abs(m - note) > 7)) last.splice(0, last.length > 3 ? 1 : last.length - 1);
      return note = [...last].sort((a, b) => a - b)[last.length >> 1];
    },
  };
}

// The microphone. Phones normally clean up speech, which wipes out held notes, so all of that is switched off.
export async function listen(each) {
  const media = navigator.mediaDevices; if (!media?.getUserMedia) throw Object.assign(new Error('no microphone here'), { name: 'NoMic' });
  const C = window.AudioContext || window.webkitAudioContext, ctx = new C(); ctx.resume().catch(() => {});      // inside the tap, which iPhones insist on
  let stream; try { stream = await media.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } }); } catch (e) { ctx.close(); throw e; }
  const node = ctx.createAnalyser(); node.fftSize = 2048; node.smoothingTimeConstant = 0; const src = ctx.createMediaStreamSource(stream), mute = ctx.createGain(); mute.gain.value = 0; src.connect(node); node.connect(mute).connect(ctx.destination);
  const x = new Float32Array(2048), timer = setInterval(() => { if (ctx.state !== 'running') { ctx.resume().catch(() => {}); return each(null); } node.getFloatTimeDomainData(x); each(detect(x, ctx.sampleRate)); }, 30);
  return { get live() { return stream.getAudioTracks().some(t => t.readyState === 'live' && !t.muted) && ctx.state === 'running'; }, get dead() { return stream.getAudioTracks().every(t => t.readyState === 'ended'); }, wake: () => ctx.resume().catch(() => {}), stop() { clearInterval(timer); stream.getTracks().forEach(t => t.stop()); ctx.close(); } };
}
