"""Plays tunes that are out of copyright on a made-up pub piano and saves them as WAV files.
Run: python3 tunes.py <folder>. Each tune is beats per minute, melody, bass. Notes are name:beats, R is a rest."""
import sys, wave, numpy as np
SR = 44100
T = {
 'furelise': (150, 'E5:.5 D#5:.5 E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 A4:1 R:.5 C4:.5 E4:.5 A4:.5 B4:1 R:.5 E4:.5 G#4:.5 B4:.5 C5:1 R:.5 E4:.5 E5:.5 D#5:.5 E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 A4:1 R:.5 C4:.5 E4:.5 A4:.5 B4:1 R:.5 E4:.5 C5:.5 B4:.5 A4:2',
   'R:4 A2:.5 E3:.5 A3:.5 R:1.5 E2:.5 E3:.5 G#3:.5 R:1.5 A2:.5 E3:.5 A3:.5 R:1.5 R:3 A2:.5 E3:.5 A3:.5 R:1.5 E2:.5 E3:.5 G#3:.5 R:1.5 A2:2'),
 'fifth': (216, 'R:.5 G4:.5 G4:.5 G4:.5 Eb4:4 R:.5 F4:.5 F4:.5 F4:.5 D4:5 R:.5 G4:.5 G4:.5 G4:.5 Eb4:.5 Ab4:.5 Ab4:.5 Ab4:.5 G4:.5 Eb5:.5 Eb5:.5 Eb5:.5 C5:2 R:.5 G4:.5 G4:.5 G4:.5 D4:.5 Ab4:.5 Ab4:.5 Ab4:.5 G4:.5 F5:.5 F5:.5 F5:.5 D5:3',
   'R:.5 G2:.5 G2:.5 G2:.5 Eb2:4 R:.5 F2:.5 F2:.5 F2:.5 D2:5 R:2 C3:2 R:2 C3:2 R:2 B2:2 R:2 B2:3'),
 'odetojoy': (126, 'E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 E4:1.5 D4:.5 D4:2 E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 D4:1.5 C4:.5 C4:2',
   'C3:2 G2:2 C3:2 G2:2 A2:2 E2:2 G2:2 G2:2 C3:2 G2:2 C3:2 G2:2 A2:2 E2:2 G2:2 C3:2'),
 'nacht': (132, 'G4:1 R:.5 D4:.5 G4:1 R:.5 D4:.5 G4:.5 D4:.5 G4:.5 B4:.5 D5:1 R:1 C5:1 R:.5 A4:.5 C5:1 R:.5 A4:.5 C5:.5 A4:.5 F#4:.5 A4:.5 D4:1 R:1 G4:.5 R:.5 G4:1.5 B4:.5 A4:.5 G4:.5 G4:1 F#4:2 A4:.5 C5:.5 F#4:.5 A4:.5 G4:2',
   'G3:1 R:.5 D3:.5 G3:1 R:.5 D3:.5 G3:.5 D3:.5 G3:.5 B3:.5 D3:1 R:1 C4:1 R:.5 A3:.5 C4:1 R:.5 A3:.5 C4:.5 A3:.5 F#3:.5 A3:.5 D3:1 R:1 G2:2 G2:2 D3:2 D3:2 G2:2'),
 'marseillaise': (112, 'D4:.25 D4:.5 D4:.25 G4:1 G4:1 A4:1 A4:1 D5:1.5 B4:.5 G4:.75 G4:.25 B4:.75 G4:.25 E4:1 C5:2 A4:.75 F#4:.25 G4:2 R:1 G4:.75 A4:.25 B4:1 B4:1 B4:1 C5:.75 B4:.25 B4:1 A4:2',
   'R:1 G3:1 D3:1 D3:1 F#3:1 G3:1 D3:1 G3:1 G3:1 C3:1 C3:2 D3:1 G2:2 R:1 G2:1 G3:1 D3:1 G3:1 D3:1 G3:1 D3:2'),
 'starspangled': (100, 'G4:.75 E4:.25 C4:1 E4:1 G4:1 C5:2 E5:.75 D5:.25 C5:1 E4:1 F#4:1 G4:2 G4:.5 G4:.5 E5:1.5 D5:.5 C5:1 B4:2 A4:.5 B4:.5 C5:1 C5:1 G4:1 E4:1 C4:1',
   'R:1 C3:1 C3:1 E3:1 C3:2 G3:1 A2:1 A2:1 D3:1 G2:2 G2:1 C3:1.5 C3:.5 E3:1 G2:2 F2:1 C3:1 C3:1 G2:1 C3:1 C2:1'),
 'godsave': (92, 'G4:1 G4:1 A4:1 F#4:1.5 G4:.5 A4:1 B4:1 B4:1 C5:1 B4:1.5 A4:.5 G4:1 A4:1 G4:1 F#4:1 G4:3', 'G2:1 E3:1 C3:1 D3:1.5 E3:.5 F#3:1 G3:1 G2:1 A2:1 B2:1 C3:.5 D3:.5 E3:1 C3:1 D3:1 D3:1 G2:3'),
 'mountainking': (172, 'B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:1 F4:.5 C#4:.5 F4:1 E4:.5 C4:.5 E4:1 B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:.5 B4:.5 A4:.5 F#4:.5 D4:.5 F#4:.5 A4:2 B4:.5 C#5:.5 D5:.5 E5:.5 F#5:.5 D5:.5 F#5:1 F5:.5 C#5:.5 F5:1 E5:.5 C5:.5 E5:1 B4:.5 C#5:.5 D5:.5 E5:.5 F#5:.5 D5:.5 F#5:.5 B5:.5 A5:.5 F#5:.5 D5:.5 F#5:.5 A5:2',
   'B2:1 F#3:1 B2:1 F#3:1 B2:1 F3:1 B2:1 E3:1 B2:1 F#3:1 B2:1 F#3:1 D3:1 A3:1 D3:1 A3:1 ' * 2),
 'william': (152, 'G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 C5:.5 D5:.5 E5:.5 G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 C5:.5 E5:.25 E5:.25 D5:.5 B4:.5 G4:.5 G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 C5:.5 D5:.5 E5:.5 C5:.25 E5:.25 G5:1 F5:.25 E5:.25 D5:.25 C5:.25 E5:.5 C5:.5 C5:1 ' * 2,
   'R:.5 C3:.5 G3:.5 C3:.5 G3:.5 C3:.5 G3:.5 C3:.5 G3:.5 C3:.5 G3:.5 C3:.5 G2:.5 D3:.5 G2:.5 D3:.5 C3:.5 G3:.5 C3:.5 G3:.5 C3:.5 G3:.5 C3:.5 G3:.5 G2:.5 G2:.5 G2:1 C3:.5 C3:.5 C3:.5 ' * 2),
 'bluedanube': (176, 'C4:1 C4:1 E4:1 G4:1 G4:2 G5:1 G5:2 E5:1 E5:2 C4:1 C4:1 E4:1 G4:1 G4:2 G5:1 G5:2 F5:1 F5:2 B3:1 B3:1 D4:1 A4:1 A4:2 A5:1 A5:2 F5:1 F5:2 B3:1 B3:1 D4:1 A4:1 A4:2 A5:1 A5:2 E5:1 E5:2',
   'R:3 ' + 'C3:1 E3+G3:1 E3+G3:1 ' * 7 + 'G2:1 F3+G3:1 F3+G3:1 ' * 7 + 'C3:3'),
 'carmen': (118, 'G4:1 A4:.75 G4:.25 E4:1 E4:1 E4:.75 D4:.25 E4:.75 F4:.25 E4:2 F4:1 D4:.75 G4:.25 E4:2 C4:1 A3:.75 D4:.25 G3:3 R:1 G4:1 A4:.75 G4:.25 E4:1 E4:1', 'C3:1 G3:1 ' * 4 + 'G2:1 D3:1 C3:1 G3:1 A2:1 F2:1 G2:1 D3:1 G2:1 R:1 C3:1 G3:1 C3:2'),
 'swanlake': (104, 'E5:2 A4:.5 B4:.5 C5:.5 D5:.5 E5:1.5 C5:.5 E5:1.5 C5:.5 E5:1.5 A4:.5 C5:.5 A4:.5 F4:.5 C5:.5 A4:3 D5:.5 C5:.5 B4:.0625 E5:2', ('A2:.5 E3:.5 A3:.5 E3:.5 ' * 6) + 'F2:.5 C3:.5 F3:.5 C3:.5 D2:.5 A2:.5 D3:.5 A2:.5 E2:2'),
 'entertainer': (152, 'D4:.5 D#4:.5 E4:.5 C5:1 E4:.5 C5:1 E4:.5 C5:2.5 C5:.5 D5:.5 D#5:.5 E5:.5 C5:.5 D5:.5 E5:1 B4:.5 D5:1 C5:2 D4:.5 D#4:.5 E4:.5 C5:1 E4:.5 C5:1 E4:.5 C5:2.5 A4:.5 G4:.5 F#4:.5 A4:.5 C5:.5 E5:1 D5:.5 C5:.5 A4:.5 D5:2',
   'R:1 C3:1 E3+G3:1 G2:1 E3+Bb3:1 F2:1 F3+A3:1 E2:1 E3+G3:1 G2:1 E3+G3:1 G2:1 F3+B3:1 C3:1 G3:1 C3:1 C3:1 E3+G3:1 G2:1 E3+Bb3:1 F2:1 F3+A3:1 E2:1 E3+G3:1 D3:1 F#3+C4:1 D3:1 F#3+C4:1 G2:1.5'),
 'cancan': (176, 'C4:2 D4:.5 F4:.5 E4:.5 D4:.5 G4:1 G4:1 G4:.5 A4:.5 E4:.5 F4:.5 D4:1 D4:1 D4:.5 F4:.5 E4:.5 D4:.5 C4:.5 C5:.5 B4:.5 A4:.5 G4:.5 F4:.5 E4:.5 D4:.5 ' + 'C4:2 D4:.5 F4:.5 E4:.5 D4:.5 G4:1 G4:1 G4:.5 A4:.5 E4:.5 F4:.5 D4:1 D4:1 D4:.5 F4:.5 E4:.5 D4:.5 C4:.5 G4:.5 D4:.5 E4:.5 C4:2',
   ('C3:1 E3+G3:1 G2:1 F3+G3:1 C3:1 E3+G3:1 C3:1 E3+G3:1 G2:1 F3+G3:1 G2:1 F3+G3:1 C3:1 E3+G3:1 G2:1 F3+G3:1 ') * 2),
 'auldlangsyne': (108, 'G4:1 C5:1.5 C5:.5 C5:1 E5:1 D5:1.5 C5:.5 D5:1 E5:1 C5:1.5 C5:.5 E5:1 G5:1 A5:3 A5:1 G5:1.5 E5:.5 E5:1 C5:1 D5:1.5 C5:.5 D5:1', 'R:1 C3:2 E3:2 G2:2 B2:2 C3:2 E3:2 F2:2 A2:2 C3:2 E3:2 G2:2 B2:1'),
 'jinglebells': (184, 'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 E4:1 D4:1 D4:1 E4:1 D4:2 G4:2', 'C3:1 G3:1 C3:1 G3:1 C3:1 G3:1 C3:1 G3:1 C3:1 G3:1 C3:1 G3:1 C3:1 G3:1 C3:1 G3:1 F2:1 C3:1 F2:1 C3:1 C3:1 G3:1 C3:1 G3:1 D3:1 A3:1 D3:1 F#3:1 G2:2 G2:2'),
 'greensleeves': (150, 'A4:1 C5:2 D5:1 E5:1.5 F5:.5 E5:1 D5:2 B4:1 G4:1.5 A4:.5 B4:1 C5:2 A4:1 A4:1.5 G#4:.5 A4:1 B4:2 G#4:1 E4:2', 'R:1 A2:1 E3:1 A3:1 A2:1 E3:1 A3:1 G2:1 D3:1 G3:1 G2:1 D3:1 G3:1 A2:1 E3:1 A3:1 A2:1 E3:1 A3:1 E2:1 B2:1 E3:1 E2:2'),
 'weddingmarch': (116, 'C5:.33 C5:.33 C5:.34 C5:1 C5:.33 C5:.33 C5:.34 C5:1 C5:.33 C5:.33 C5:.34 C6:2 B5:1 F#5:.75 A5:.25 G5:1 F5:1 D5:1 C5:1.5 G4:.5 D5:.5 E5:1', 'R:1 C4+E4:1 R:1 C4+E4:1 R:1 E3+A3:2 B2+F#3:1 B2+D#3:1 E3:1 F3:1 F3:1 G3:2 G2:.5 C3:1'),
 'saints': (190, 'C4:1 E4:1 F4:1 G4:5 C4:1 E4:1 F4:1 G4:5 C4:1 E4:1 F4:1 G4:2 E4:2 C4:2 E4:2 D4:4', 'R:3 C3:1 E3+G3:1 G2:1 E3+G3:1 C3:1 E3+G3:1 G2:1 E3+G3:1 C3:1 E3+G3:1 G2:1 E3+G3:1 C3:1 E3+G3:1 G2:1 E3+G3:1 C3:1 E3+G3:1 C3:1 E3+G3:1 C3:1 E3+G3:1 A2:1 E3+G3:1 G2:1 F3+B3:1 G2:1 F3+B3:1'),
 'drunkensailor': (200, 'A4:1 A4:.5 A4:.5 A4:1 A4:.5 A4:.5 A4:1 D4:1 F4:1 A4:1 G4:1 G4:.5 G4:.5 G4:1 G4:.5 G4:.5 G4:1 C4:1 E4:1 G4:1 A4:1 A4:.5 A4:.5 A4:1 A4:.5 A4:.5 A4:1 B4:1 C5:1 D5:1 C5:1 A4:1 G4:1 E4:1 D4:2 D4:2', 'D3:1 A3:1 ' * 4 + 'C3:1 G3:1 ' * 4 + 'D3:1 A3:1 ' * 4 + 'C3:1 G3:1 C3:1 G3:1 D3:2 D2:2'),
}
STEP = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def hz(n):
    k = STEP[n[0]] + n.count('#') - n[1:].count('b'); return 440 * 2 ** ((k + 12 * (int(n[-1]) + 1) - 69) / 12)
rng = np.random.default_rng(7)
def key(f, held):
    n = int(SR * (held + 1.1)); t = np.arange(n) / SR; out = np.zeros(n)
    for cents, amp in ((-3.5, .7), (0, 1), (4.5, .75)):            # three strings, slightly out
        g = f * 2 ** (cents / 1200)
        for p in range(1, 15):
            q = p * g * (1 + .00035 * p * p) ** .5
            if q > 15000: break
            out += amp * abs(np.sin(np.pi * p / 7.3)) / p ** 1.15 * (.75 * np.exp(-t * (1.6 + f / 330 + p * .75)) + .25 * np.exp(-t * (.5 + p * .22))) * np.sin(2 * np.pi * q * t + p)
    m = int(SR * .03); out[:m] += rng.normal(0, .16, m) * np.linspace(1, 0, m) ** 2      # the hammer
    out *= np.minimum(1, t / .002); off = int(SR * held); out[off:] *= np.exp(-(t[off:] - held) * 11); return out
def part(text, bpm, vol, dst):
    at = 0
    for tok in text.split():
        names, beats = tok.split(':'); d = float(beats) * 60 / bpm
        if names != 'R':
            for n in names.split('+'):
                k = key(hz(n), d * .96) * vol * rng.uniform(.9, 1.05); i = int((at + rng.uniform(0, .006)) * SR); dst[i:i + len(k)] += k[:len(dst) - i]
        at += d
    return at
if __name__ == '__main__':
    for name, (bpm, tune, bass) in T.items():
        buf = np.zeros(SR * 40); a, b = part(tune, bpm, 1, buf), part(bass, bpm, .62, buf); end = min(a, 14) + .7
        wet = buf.copy()
        for d, v in ((.023, .22), (.037, .17), (.061, .12), (.097, .08)): i = int(d * SR); wet[i:] += buf[:-i] * v        # a small room
        wet = wet[:int(end * SR)]; f = int(SR * .7); wet[-f:] *= np.linspace(1, 0, f); wet *= .85 / abs(wet).max()
        with wave.open(f'{sys.argv[1]}/{name}.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((wet * 32767).astype('<i2').tobytes())
        print(f'{name}: tune {a:.1f}s, bass {b:.1f}s')
