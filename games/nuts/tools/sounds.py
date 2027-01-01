# Cuts, tunes and mixes the recordings listed in CREDITS.md into art/sounds.mp3, and prints where each one starts.
# Put the Freesound previews (<id>_<user>-hq.mp3) in one folder, then: python3 tools/sounds.py <folder>
import sys, glob, json, subprocess, os, numpy as np
SR, src, here = 44100, sys.argv[1], os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rng = np.random.default_rng(7)
def load(i, af='anull'):
    f = glob.glob(f'{src}/{i}_*')[0]
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-af', af, '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
def env(a, n=441): return np.sqrt(np.convolve(a * a, np.ones(n) / n, 'same'))
def fade(a, i=.002, o=.04):
    a = a.copy(); i, o = max(1, int(i * SR)), min(len(a), int(o * SR)); a[:i] *= np.linspace(0, 1, i); a[-o:] *= np.linspace(1, 0, o) ** 1.5; return a
def trim(a, th=.06, pre=.004):      # start right on the hit, so nothing feels late
    e = env(a, 220); s = max(0, int(np.argmax(e > e.max() * th)) - int(pre * SR)); z = len(a) - int(np.argmax(e[::-1] > e.max() * .012)); return a[s:z]
def cut(a, s, n, o=.05): return fade(a[int(s * SR):int((s + n) * SR)], .003, o)
def rate(a, k): return np.interp(np.arange(0, len(a) - 1, k), np.arange(len(a)), a)
def loud(a, want):                   # match how loud the busiest 50 ms is, then keep peaks in check
    a = a * want / max(1e-6, env(a, 2205).max()); return np.tanh(a * 1.1) / 1.1
def mix(*parts):
    n = max(int(t * SR) + len(a) for t, a, *_ in parts); out = np.zeros(n)
    for t, a, v in parts: s = int(t * SR); out[s:s + len(a)] += a * v
    return out
def room(a, wet=.16, secs=.9):
    n = int(secs * SR); t = np.arange(n) / SR; ir = rng.standard_normal(n) * np.exp(-t * 6.5 / secs); ir = np.convolve(ir, np.ones(6) / 6, 'same'); ir /= np.sqrt((ir * ir).sum()); m = len(a) + n; L = 1 << (m - 1).bit_length()
    w = np.fft.irfft(np.fft.rfft(a, L) * np.fft.rfft(ir, L), L)[:m]; out = np.zeros(m); out[:len(a)] = a; return fade(out + w * wet, .001, .3)
def bursts(a, n, gap, size):         # the n clearest separate hits in a longer recording
    e = env(a); got = []
    while len(got) < n and e.max() > 0:
        p = int(e.argmax()); got.append(p); e[max(0, p - int(gap * SR)):p + int(gap * SR)] = 0
    return [fade(trim(a[max(0, p - int(.05 * SR)):p + int(size * SR)], .15), .002, .06) for p in got]

# ---- Real instruments, one recorded note each, retuned to play short tunes. Written in C, played in D to sit well with the music ----
def note(name): k = 2 + {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[name[0]] + ('#' in name) - ('b' in name); return 440 * 2 ** ((k - 9) / 12 + int(name[-1]) - 4)
def pitch(a, near):
    a = a[:SR * 2]; f = np.fft.rfftfreq(1 << 19, 1 / SR); s = np.abs(np.fft.rfft(a * np.hanning(len(a)), 1 << 19)); m = (f > near * .94) & (f < near * 1.06); return f[m][s[m].argmax()]
INS = {}
for k, (i, near) in {'glock': (373369, 3136), 'xylo': (374706, 3136), 'marimba': (373586, 784), 'violin': (374532, 784), 'viola': (374390, 784), 'bass': (373055, 82.4), 'kalimba': (331047, 262)}.items():
    a = trim(load(i), .08); INS[k] = (a / np.abs(a).max(), pitch(a, near)); print(k, round(INS[k][1], 1), file=sys.stderr)
def play(ins, n, secs=1.2): a, f = INS[ins]; a = rate(a, note(n) / f); return fade(a[:int(secs * SR)], .001, min(.3, secs * .4))
def tune(*lines):                    # (instrument, seconds between notes, loudness, 'C5 E5 . G5+C6', note length)
    parts = []
    for ins, gap, v, s, *more in lines:
        for i, c in enumerate(s.split()):
            for n in ([] if c == '.' else c.split('+')): parts.append((i * gap, play(ins, n, more[0] if more else 1.2), v))
    return mix(*parts)

S = {}
# feet
for k, i in enumerate([488074, 487859, 487858, 421135]):
    a = load(i, 'highpass=f=260,lowpass=f=7500'); S[f'step{k}'] = loud(bursts(a, 1, .2, .16)[0], .2)
for k, a in enumerate(bursts(load(827322, 'highpass=f=220'), 5, .22, .15)): S[f'climb{k}'] = loud(a, .24)
# digging, in soil and in leaves
d = load(787925, 'highpass=f=120'); digs = [trim(load(651292)), cut(load(651293), .34, .28), trim(load(849840, 'highpass=f=150'))[:int(.3 * SR)], cut(d, .22, .3), cut(d, 1.6, .3)]
for k, a in enumerate(digs): S[f'dig{k}'] = loud(fade(a, .004, .08), .26)
for k, a in enumerate([trim(load(538152))[:int(.4 * SR)], cut(load(489940), .12, .4), cut(load(106130), .25, .4)]): S[f'leaf{k}'] = loud(fade(a, .01, .12), .2)
S['leaves'] = loud(fade(trim(load(106130)), .004, .3), .32)
# eating
apple = load(275015, 'highpass=f=160'); nut = load(272239, 'highpass=f=160')
for k, a in enumerate([trim(load(749872, 'highpass=f=200')), bursts(apple, 1, .3, .22)[0], bursts(nut, 2, .5, .3)[0], bursts(nut, 2, .5, .3)[1], trim(load(507453, 'highpass=f=200'))[:int(.25 * SR)]]): S[f'munch{k}'] = loud(fade(a, .001, .06), .26)
S['pluck'] = loud(room(mix((0, play('violin', 'C5', .7), .9), (0, play('marimba', 'C5', .7), .7), (0, play('xylo', 'C6', .3), .18)), .1, .5), .22)
# jumping and landing
S['hop'] = loud(mix((0, fade(trim(load(877976, 'lowpass=f=5200')), .01, .2), .5), (.0, play('viola', 'G4', .3), .35), (.07, play('viola', 'D5', .4), .35)), .15)
S['land'] = loud(mix((0, trim(load(872227)), 2.2), (.0, bursts(load(421135, 'highpass=f=400'), 1, .2, .16)[0], .7)), .24)
S['boing'] = loud(fade(trim(load(540790)), .001, .3), .3); S['splash'] = loud(fade(trim(load(398032)), .002, .3), .34)
S['chirp'] = loud(cut(load(640992, 'highpass=f=900'), .2, .3), .16)
# burying: two soft pats, then a little tune that is grander for a better haul
pat = mix((0, trim(load(872227)), 2), (0, digs[0], .7)); pats = [(0, loud(pat, .3), 1), (.16, loud(rate(pat, 1.1), .3), 1)]
S['bury'] = mix(*pats, (.3, loud(room(tune(('marimba', .095, .8, 'C5 E5 G5 C6'), ('violin', .095, .6, 'C5 E5 G5 C6'), ('glock', .095, .25, '. . . C7'), ('bass', .285, .8, 'C3 C3')), .18), .24), 1))
S['haul'] = mix(*pats, (.3, loud(room(tune(('marimba', .085, .8, 'C5 E5 G5 C6 E6 . G6'), ('violin', .085, .6, 'C5 E5 G5 C6 E6 . C5+G5'), ('glock', .085, .3, '. . . C7 E7 . G7+C7'), ('bass', .255, .9, 'C3 G2 C3')), .22, 1.2), .27), 1))
# thieving: tiptoe plucks and a cheeky giggle
S['steal'] = mix((0, loud(room(tune(('bass', .13, 1, 'C3 Eb3 E3 G3', .5), ('viola', .13, .6, 'C4 Eb4 E4 G4', .5), ('xylo', .13, .2, '. . . G6')), .12, .6), .26), 1), (.5, loud(trim(load(463817), .15), .2), 1))
S['no'] = loud(room(tune(('viola', .15, .8, 'E4 C4', .4), ('bass', .15, .9, 'E3 C3', .5), ('marimba', .15, .4, 'E4 C4', .4)), .08, .4), .2)
S['undo'] = loud(mix((0, trim(load(202230)), 1), (.06, play('marimba', 'G4', .5), .3)), .22)
# clock
S['count'] = loud(room(mix((0, play('marimba', 'C5', .7), .9), (0, play('viola', 'C4', .5), .6), (0, trim(load(692828)), .5)), .12, .5), .25)
S['go'] = loud(room(mix((0, play('marimba', 'C6'), .8), (0, play('marimba', 'G5'), .6), (0, play('violin', 'E5'), .6), (0, play('violin', 'C5'), .6), (0, play('bass', 'C3'), 1), (0, play('glock', 'C7', 1.6), .3), (.09, play('glock', 'E7', 1.6), .25)), .25, 1.2), .3)
S['tick'] = loud(mix((0, trim(load(692828)), .8), (0, play('marimba', 'G5', .3), .5)), .18)
S['warn'] = loud(room(tune(('glock', .13, .6, 'E7 C7 E7 C7 G7', 1.2), ('violin', .13, .7, 'E5 C5 E5 C5 G5', .5), ('marimba', .13, .5, 'E5 C5 E5 C5 G5', .6)), .2), .24)
# nice surprises
S['gold'] = mix((0, loud(fade(trim(load(880771)), .01, .8), .13), 1), (0, loud(room(tune(('glock', .09, .6, 'C7 E7 G7 C7 E7 G7', 1.5), ('marimba', .09, .6, 'C5 E5 G5 C6 E6 G6')), .3, 1.3), .2), 1))
S['joined'] = mix((0, loud(trim(load(202230)), .2), 1), (.07, loud(room(tune(('kalimba', .12, .9, 'G4 C5', 1.4), ('marimba', .12, .4, 'G5 C6')), .15, .7), .22), 1))
S['tap'] = loud(trim(load(878238)), .14)
S['cheer'] = mix((0, loud(room(tune(
    ('violin', .14, .8, 'G5 G5 . G5 C6 . B5 C6 . D6 E6 . . . G5+C6', .9), ('viola', .14, .6, 'E5 E5 . E5 G5 . F5 G5 . G5 C5 . . . E5+G5', .9), ('marimba', .14, .7, 'G5 G5 . G5 C6 . B5 C6 . D6 E6 . E6 G6 C6', 1),
    ('glock', .14, .22, '. . . . C7 . . C7 . . E7 . E7 G7 C7', 1.8), ('bass', .14, 1, 'C3 . . G2 C3 . G2 C3 . G2 C3 . G2 . C3', .8)), .25, 1.3), .27), 1), (.55, loud(fade(load(863035), .3, 1.6), .15), 1))

at, out, where = .1, [np.zeros(int(.1 * SR))], {}
for k, a in S.items(): a = fade(a, .0008, .012); where[k] = [round(at, 3), round(len(a) / SR, 3)]; out += [a, np.zeros(int(.08 * SR))]; at += len(a) / SR + .08
a = np.concatenate(out); print('peak', np.abs(a).max().round(2), 'secs', round(at, 1), file=sys.stderr); a = np.clip(a, -.98, .98)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '112k', f'{here}/art/sounds.mp3'], input=a.astype(np.float32).tobytes(), check=True)
print(json.dumps(where, separators=(',', ':')))
