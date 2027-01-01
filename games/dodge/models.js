// Everything solid in Traffic Dodgers, built from blocks. Cars face +x, animals face away from the camera (-z), and one unit is one hop.
import * as T from '../squirt/vendor/three.js';
import { pile, box } from '../race/shapes.js';
const unit = box(1, 1, 1);
// A pile that thinks in blocks: size, colour, then the middle of its underside.
export function blocks() {
  const p = pile(), self = {
    p, b(w, h, d, color, x = 0, y = 0, z = 0, o = {}) { p.add(unit, color, x, y + h / 2, z, { ...o, sx: w, sy: h, sz: d }); return self; },
    pair(w, h, d, color, x, y, z, o) { return self.b(w, h, d, color, x, y, z, o).b(w, h, d, color, x, y, -z, o); },          // one each side of a car
    two(w, h, d, color, x, y, z, o = {}) { return self.b(w, h, d, color, x, y, z, o).b(w, h, d, color, -x, y, z, { ...o, rz: -(o.rz || 0), ry: -(o.ry || 0) }); },   // left and right of an animal
    // a side-on outline given some width; it can lean in towards the top
    slab(color, pts, z0, z1 = z0) { const ys = pts.map(q => q[1]), lo = Math.min(...ys), hi = Math.max(...ys), at = y => z0 + (z1 - z0) * (y - lo) / (hi - lo || 1), F = pts.map(([x, y]) => [x, y, at(y)]), B = pts.map(([x, y]) => [x, y, -at(y)]), n = pts.length; for (let i = 1; i < n - 1; i++) { p.quad(color, F[0], F[i], F[i + 1]); p.quad(color, B[0], B[i + 1], B[i]); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; p.quad(color, F[j], F[i], B[i], B[j]); } return self; },
    geo: () => p.geo(),
  }; return self;
}
const TYRE = '#1d1f24', GLASS = '#20293a', SHINE = '#4d6384', LIT = '#fffbe6', STOP = '#ff2b2b', W = '#ffffff';

// ---- Teslas. skin takes the paint colour; rest keeps its own. Outlines run anticlockwise. ----
export const PAINTS = ['#fbfbf8', '#e3252f', '#2b6de0', '#5f6873', '#24272e', '#c9d1d8'];
const wheels = (s, xs, r = .34, hub = '#aeb6c0', z = .4) => { for (const x of xs) s.pair(r, r, .1, TYRE, x, 0, z).pair(r * .5, r * .5, .12, hub, x, r * .25, z); return s; };
function sedan({ len, nose, top, cab, deck, low = .13, belt = .46, bar, hub }) {       // cab: screen foot, roof front, roof back, back foot
  const a = blocks(), b = blocks(), F = len / 2, R = -F, h = belt - low; wheels(b, [F - .42, R + .42], .33, hub);
  a.slab(W, [[R, low], [F, low], [F, low + h * .62], [F - .12, nose], [cab[0], belt], [cab[3], belt], [R + .08, deck], [R, deck - .1]], .42);
  b.slab(GLASS, [[cab[3], belt - .01], [cab[0], belt - .01], [cab[1], top], [cab[2], top]], .4, .31);
  const mid = (cab[1] + cab[2]) / 2; a.pair(.07, top - belt, .05, W, mid, belt, .355).pair(cab[1] - cab[2] + .1, .05, .05, W, mid, top - .05, .315); b.b(.5, .012, .44, SHINE, mid, top, 0);
  if (bar) { b.b(.04, .05, .8, LIT, F, low + h * .68, 0).b(.04, .06, .8, STOP, R, deck - .15, 0); } else { b.pair(.05, .08, .2, LIT, F - .01, low + h * .62, .29).pair(.05, .09, .24, STOP, R, deck - .17, .27); }
  b.b(.05, .09, .5, TYRE, F, low + .02, 0).b(.05, .1, .6, TYRE, R, low + .02, 0); a.pair(.1, .07, .08, W, cab[0] - .16, belt + .02, .44); return { skin: a, rest: b };
}
const CARS = {
  model3: () => sedan({ len: 2, nose: .4, top: .84, cab: [.48, .12, -.4, -.84], deck: .5 }),
  models: () => sedan({ len: 2.3, nose: .41, top: .82, cab: [.5, .12, -.45, -1.02], deck: .5, hub: '#3b4048' }),
  modely: () => sedan({ len: 2.1, nose: .5, top: 1.02, belt: .56, low: .16, cab: [.62, .26, -.56, -.94], deck: .62, bar: true }),
  modelx: () => { const s = sedan({ len: 2.3, nose: .54, top: 1.1, belt: .6, low: .17, cab: [.78, .3, -.66, -1.06], deck: .66 }); s.rest.pair(.03, .3, .02, '#000000', -.34, .28, .425); return s; },
  roadster() { const a = blocks(), b = blocks(); wheels(b, [.58, -.6], .35, '#c9a14a'); a.slab(W, [[-1, .12], [1, .12], [1, .2], [.3, .44], [-.62, .48], [-.98, .5], [-1, .4]], .43); b.slab(GLASS, [[-.78, .47], [.42, .4], [-.06, .7], [-.32, .7]], .36, .26); a.pair(.5, .1, .1, W, -.62, .42, .36); a.b(.12, .05, .84, W, -.94, .58, 0); b.pair(.06, .1, .05, TYRE, -.94, .49, .3).b(.04, .05, .8, STOP, -1, .38, 0).pair(.1, .04, .22, LIT, .9, .215, .3).pair(.06, .1, .1, '#d8a63a', -1, .2, .2); return { skin: a, rest: b }; },
  cybercab() { const a = blocks(), b = blocks(), G = '#d9a93f'; wheels(b, [.55, -.57], .37, '#e3b95a', .39); b.pair(.3, .3, .125, '#c4932f', .55, .06, .39).pair(.3, .3, .125, '#c4932f', -.57, .06, .39); b.slab(G, [[-.95, .13], [.95, .13], [.95, .34], [.84, .43], [.46, .5], [-.5, .52], [-.95, .5]], .42); b.slab(GLASS, [[-.3, .51], [.55, .48], [.14, .84], [-.16, .84]], .39, .3); b.slab('#cf9d35', [[-.93, .5], [-.28, .51], [-.15, .845], [-.3, .83]], .4, .29); b.b(.04, .045, .8, LIT, .95, .33, 0).b(.04, .05, .8, STOP, -.95, .42, 0).b(.05, .08, .6, TYRE, .95, .15, 0); return { rest: b }; },
  cybertruck() { const b = blocks(), S = '#b9c0c6'; wheels(b, [.82, -.8], .44, '#4a4f57', .41); b.slab(S, [[-1.3, .28], [1.3, .26], [1.3, .5], [1.2, .58], [-1.28, .74]], .44); b.slab('#a4acb3', [[-1.28, .73], [1.18, .575], [.06, 1.16]], .435, .36); b.slab(GLASS, [[-.72, .76], [.92, .64], [.06, 1.09]], .44, .375); b.slab(GLASS, [[1.04, .655], [.2, 1.095], [.16, 1.085], [1.0, .63]], .35, .3); b.slab('#30353c', [[-1.2, .8], [-.34, .99], [-.38, 1.0], [-1.24, .81]], .34); b.pair(2.5, .1, .03, '#33383f', 0, .2, .43).b(.04, .045, .84, LIT, 1.29, .53, 0).b(.04, .045, .84, STOP, -1.3, .66, 0).b(.06, .14, .7, '#2b2f35', 1.29, .24, 0).b(.06, .14, .7, '#2b2f35', -1.29, .26, 0); return { rest: b }; },
  robovan() { const b = blocks(), S = '#cdb38a', D = '#3a3129'; b.slab(D, [[-1.4, .05], [1.4, .05], [1.46, .2], [-1.46, .2]], .41); b.slab(S, [[-1.5, .16], [1.5, .16], [1.5, .62], [1.38, 1.02], [1.16, 1.2], [-1.16, 1.2], [-1.38, 1.02], [-1.5, .62]], .44, .4); for (const y of [.26, .36, .46]) b.b(3.03, .035, .9, '#f2e6cf', 0, y, 0); b.slab(GLASS, [[-1.1, .6], [1.1, .6], [1.02, 1.0], [-1.02, 1.0]], .445, .425); b.pair(.05, .44, .05, S, .35, .58, .41).pair(.05, .44, .05, S, -.35, .58, .41); b.slab(GLASS, [[1.3, .62], [1.512, .62], [1.4, 1.0], [1.2, 1.0]], .34, .3).b(.04, .05, .76, LIT, 1.5, .53, 0).b(.04, .05, .76, STOP, -1.5, .53, 0).b(2, .03, .5, '#efe3cb', 0, 1.2, 0); return { rest: b }; },
  semi() { const a = blocks(), b = blocks(), w = '#f3f5f6'; wheels(b, [2.28, 1.1, .72, -2.0, -2.38], .38, '#8d96a1', .41); b.b(1.6, .2, .74, '#2a2e35', 1.6, .2, 0); b.slab(w, [[1.3, .24], [2.78, .24], [2.8, .62], [2.62, .8], [2.2, 1.5], [1.3, 1.62]], .43, .39); b.slab(GLASS, [[1.86, .86], [2.625, .86], [2.25, 1.44], [1.86, 1.46]], .435, .4); b.slab(GLASS, [[2.2, .84], [2.66, .8], [2.235, 1.47], [2.1, 1.47]], .33, .29); b.pair(.05, .05, .24, LIT, 2.78, .5, .27); a.b(3.9, 1.36, .88, W, -.82, .4, 0); b.b(3.92, .08, .9, '#2a2e35', -.82, .36, 0).b(3.94, .12, .9, '#e3252f', -.82, .62, 0).pair(.04, .1, .2, STOP, -2.79, .46, .3).b(.03, 1.1, .03, '#9aa3ad', -2.785, .5, 0); return { skin: a, rest: b }; },
};
export const carGeos = () => Object.fromEntries(Object.entries(CARS).map(([k, f]) => { const c = f(); return [k, { skin: c.skin?.geo(), rest: c.rest.geo() }]; }));

// ---- The players. Each has a body and some parts that move: wings, tail or arms. ----
const eyes = (s, x, y, z, r = .07) => s.two(.04, r * 1.5, r, '#15171b', x, y, z);
const MAKE = {
  hedgehog() {
    const s = blocks(), F = '#e8c49a', D = '#5a3d2b', E = '#7b5639', L = '#c79a6a'; s.two(.13, .1, .18, F, .16, 0, -.18).two(.13, .1, .18, F, .16, 0, .18).b(.5, .3, .62, F, 0, .08, 0).b(.58, .4, .54, D, 0, .16, .09).b(.38, .28, .2, F, 0, .14, -.36).b(.2, .14, .14, F, 0, .15, -.5).b(.1, .09, .07, '#15171b', 0, .2, -.58); eyes(s, .195, .28, -.36); s.two(.12, .13, .07, L, .18, .4, -.28);
    for (let z = 0; z < 5; z++) for (let x = 0; x < 5; x++) { const k = (x + z) % 2, X = (x - 2) * .125, Z = -.14 + z * .125; s.b(.075, .2 + k * .05, .075, k ? L : E, X, .5 - Math.abs(X) * .2, Z, { rx: .5 + z * .1, rz: -X * 1.6 }); } for (let z = 0; z < 4; z++) for (let y = 0; y < 3; y++) s.two(.2, .07, .07, (y + z) % 2 ? L : E, .33, .2 + y * .12, -.08 + z * .13, { rz: .35, ry: -.5 }); for (let x = -2; x < 3; x++) for (let y = 0; y < 3; y++) s.b(.07, .07, .2, (x + y) % 2 ? E : L, x * .12, .2 + y * .12, .42, { rx: .35 }); return { body: s };
  },
  pheasant() {
    const s = blocks(), C = '#b8541f', D = '#7a3413', G = '#0f6b4f', t = blocks(), w = blocks(); s.two(.05, .16, .05, '#c9b48a', .1, 0, 0).two(.12, .03, .16, '#c9b48a', .1, 0, -.04).b(.42, .36, .56, C, 0, .15, 0).b(.34, .2, .2, '#8e2f16', 0, .2, -.3); for (let i = 0; i < 9; i++) s.b(.07, .03, .05, i % 2 ? '#f2c27a' : '#3b1b0c', (i % 3 - 1) * .13, .51, -.12 + Math.floor(i / 3) * .15);
    s.b(.3, .06, .28, '#fdfdf8', 0, .47, -.2).b(.27, .3, .25, G, 0, .52, -.21).b(.24, .05, .2, '#13897a', 0, .81, -.2).two(.05, .15, .16, '#e01f2d', .135, .6, -.25).b(.1, .08, .14, '#f4d27a', 0, .62, -.38).two(.06, .12, .05, G, .09, .82, -.12, { rz: -.3 }); eyes(s, .155, .66, -.25, .05);
    for (let i = 0; i < 7; i++) t.b(.2 - i * .018, .07, .14, i % 2 ? '#3f2110' : '#d79a55', 0, i * .035, .07 + i * .135); w.b(.07, .24, .42, D, 0, -.24, .05).b(.08, .06, .44, '#e8b878', 0, -.14, .06); return { body: s, parts: [{ geo: t, at: [0, .36, .26], kind: 'tail' }, { geo: w, at: [.235, .47, 0], kind: 'wing' }, { geo: w, at: [-.235, .47, 0], kind: 'wing' }] };
  },
  dog() {
    const s = blocks(), A = '#d98e3f', B = '#fff6e6', D = '#7d4a20', t = blocks(); s.two(.14, .2, .14, B, .15, 0, -.2).two(.14, .2, .14, A, .15, 0, .22).b(.44, .32, .68, A, 0, .18, .02).b(.3, .24, .06, B, 0, .2, -.33).b(.3, .06, .3, D, 0, .5, .08).b(.46, .4, .36, A, 0, .46, -.32).b(.12, .41, .02, B, 0, .46, -.5).b(.24, .17, .16, B, 0, .48, -.54).b(.11, .08, .06, '#15171b', 0, .6, -.62).b(.09, .03, .1, '#ff7d8c', 0, .46, -.6).two(.1, .32, .2, D, .27, .5, -.28); eyes(s, .13, .68, -.49, .08); s.b(.47, .07, .3, '#e3252f', 0, .42, -.26).b(.08, .08, .04, '#ffcf3d', 0, .37, -.42); eyes(s, .225, .7, -.42, .07); t.b(.1, .32, .1, A, 0, 0, 0).b(.1, .1, .1, B, 0, .3, 0); return { body: s, parts: [{ geo: t, at: [0, .44, .34], kind: 'wag', tilt: .6 }] };
  },
  cat() {
    const s = blocks(), A = '#8b919c', B = '#ffffff', D = '#565c68', t = blocks(); s.two(.12, .2, .12, B, .14, 0, -.2).two(.12, .2, .12, B, .14, 0, .2).b(.38, .29, .64, A, 0, .18, .02); for (let i = 0; i < 3; i++) s.b(.39, .2, .07, D, 0, .275, -.06 + i * .17); s.b(.24, .2, .05, B, 0, .2, -.31).b(.46, .36, .34, A, 0, .45, -.32).two(.14, .12, .1, A, .15, .8, -.3).two(.08, .08, .02, '#ffb3bf', .15, .81, -.355).two(.08, .07, .09, A, .15, .9, -.3).b(.24, .13, .05, B, 0, .46, -.5).b(.07, .05, .03, '#ff8fa3', 0, .56, -.53).b(.07, .02, .24, D, 0, .81, -.32).two(.07, .02, .2, D, .11, .81, -.3); for (const q of [-1, 1]) s.b(.09, .1, .02, '#9be34d', q * .13, .6, -.495).b(.035, .1, .025, '#15171b', q * .13, .6, -.497); s.two(.02, .1, .09, '#15171b', .231, .6, -.42).two(.16, .02, .02, B, .28, .52, -.46); t.b(.09, .3, .09, A, 0, 0, 0).b(.09, .1, .09, D, 0, .12, 0).b(.09, .1, .09, B, 0, .3, 0); return { body: s, parts: [{ geo: t, at: [0, .42, .32], kind: 'tail', tilt: .25 }] };
  },
  optimus() {
    const s = blocks(), A = '#eceff2', D = '#25282e', M = '#8b939d', a = blocks(); s.two(.15, .06, .24, D, .11, 0, -.03).two(.13, .2, .15, A, .11, .06, 0).two(.11, .05, .13, D, .11, .26, 0).two(.14, .16, .16, A, .11, .31, 0).b(.32, .07, .19, D, 0, .46, 0).b(.26, .08, .17, M, 0, .52, 0).b(.42, .27, .24, A, 0, .59, 0).b(.24, .2, .03, D, 0, .62, -.12).b(.26, .2, .03, D, 0, .62, .125).b(.1, .03, .02, '#e3252f', 0, .74, .14).b(.12, .05, .12, D, 0, .86, 0).b(.28, .29, .28, A, 0, .9, 0).b(.24, .25, .04, '#0d0f13', 0, .91, -.14).b(.18, .025, .02, '#63d9ff', 0, 1.04, -.165).two(.03, .14, .14, M, .15, .97, 0).b(.24, .03, .24, '#dfe3e7', 0, 1.18, 0); a.b(.13, .11, .16, D, 0, -.08, 0).b(.1, .17, .12, A, 0, -.24, 0).b(.1, .15, .12, A, 0, -.41, -.02).b(.09, .09, .1, D, 0, -.49, -.02); return { body: s, parts: [{ geo: a, at: [.275, .84, 0], kind: 'arm' }, { geo: a, at: [-.275, .84, 0], kind: 'arm' }] };
  },
};
export const animalGeos = () => Object.fromEntries(Object.entries(MAKE).map(([k, f]) => { const m = f(); return [k, { body: m.body.geo(), parts: (m.parts || []).map(p => ({ ...p, geo: p.geo.geo() })) }]; }));

// ---- Scenery ----
const tree = (...tiers) => { const s = blocks().b(.26, .4, .26, '#6d4528'); for (const [w, h, y, c] of tiers) s.b(w, h, w, c, 0, y, 0); return s.geo(); };
export const scenery = () => ({
  pine: tree([.86, .4, .3, '#2f8a4a'], [.66, .38, .7, '#37994f'], [.44, .36, 1.08, '#42ab58'], [.2, .18, 1.44, '#54bd66']), oak: tree([.84, .9, .34, '#4f9e2f'], [.6, .2, 1.24, '#62b33c']), round: tree([.7, .6, .36, '#7cbb35'], [.86, .3, .5, '#70ad2f']),
  rock: blocks().b(.8, .34, .7, '#9097a0').b(.56, .24, .5, '#a7aeb7', -.05, .34, .02).b(.24, .2, .24, '#868d96', .26, .0, .32).geo(), bush: blocks().b(.76, .4, .62, '#5aa634').b(.5, .18, .42, '#6fbd42', .03, .4, 0).b(.1, .08, .1, '#ff5f7e', .2, .52, .2).b(.1, .08, .1, '#fff', -.18, .55, .12).b(.1, .1, .05, '#ffd23f', .05, .25, .31).geo(),
  stump: blocks().b(.52, .36, .52, '#7a4d2b').b(.44, .02, .44, '#e0b77d', 0, .36, 0).b(.22, .01, .22, '#b98b52', 0, .38, 0).geo(),
  charger: blocks().b(.56, .08, .44, '#8d949c').b(.16, 1.1, .2, '#f6f7f8', .17, .08, 0).b(.16, 1.1, .2, '#f6f7f8', -.17, .08, 0).b(.5, .16, .2, '#f6f7f8', 0, 1.1, 0).b(.5, .2, .18, '#f6f7f8', 0, .08, 0).b(.2, .82, .1, '#e3252f', 0, .28, 0).b(.05, .5, .06, '#22252a', .29, .3, .08).b(.5, .03, .03, '#e3252f', 0, 1.16, .105).geo(),
  log2: log(2), log3: log(3), log4: log(4), plank: blocks().b(.96, .1, 1, '#d29a55').b(.97, .03, .05, '#a8743a', 0, .08, .2).b(.97, .03, .05, '#a8743a', 0, .08, -.2).geo(),
  lily: blocks().b(.82, .07, .7, '#3fae49').b(.66, .07, .82, '#3fae49').b(.3, .02, .05, '#2b8a39', .14, .07, 0).b(.05, .02, .5, '#2b8a39', 0, .07, 0).b(.2, .09, .2, '#ff9fc0', -.2, .07, -.18).b(.1, .07, .1, '#fff3c4', -.2, .16, -.18).geo(),
  rails: (() => { const s = blocks(); for (let x = -40; x < 40; x++) s.b(.3, .05, .86, '#7a5a42', x + .5, 0, 0); for (const z of [-.28, .28]) s.b(80, .08, .09, '#d5dbe2', 0, .05, z); return s.geo(); })(),
  post: blocks().b(.3, .08, .3, '#5b6169').b(.1, 1.1, .1, '#e8ebee').b(.56, .26, .1, '#23262c', 0, 1.02, 0).b(.5, .1, .06, '#fff', 0, .78, .05, { rz: .6 }).b(.5, .1, .06, '#fff', 0, .78, .06, { rz: -.6 }).geo(),
  drone: blocks().b(.7, .2, .46, '#f3f5f6').b(.36, .12, .3, '#23262c', 0, .18, 0).two(.5, .05, .08, '#8d949c', .46, .14, -.3).two(.5, .05, .08, '#8d949c', .46, .14, .3).two(.5, .03, .5, '#c9d1d8', .6, .2, -.36).two(.5, .03, .5, '#c9d1d8', .6, .2, .36).b(.3, .04, .03, '#35b6ff', 0, .1, .24).two(.05, .4, .05, '#23262c', .2, -.36, 0).geo(),
  train: (() => { const s = blocks(), A = '#e8ebee', R = '#d8212b', D = '#23262c'; s.b(33.6, .2, .6, D, 0, .1, 0); s.slab(R, [[13.2, .28], [16.9, .28], [17, .7], [16.3, 1.5], [13.2, 1.6]], .45, .42); s.slab(GLASS, [[15.9, .9], [16.93, .9], [16.4, 1.42], [15.9, 1.42]], .455, .43).b(3.8, .1, .92, A, 15, .55, 0).b(.05, .1, .6, LIT, 16.97, .42, 0);
    for (let i = 0; i < 9; i++) { const x = 11.5 - i * 3.5; if (i % 3 === 1) { s.slab(R, [[x - 1.6, .28], [x + 1.6, .28], [x + 1.6, 1.4], [x - 1.6, 1.4]], .45); s.b(3.22, .1, .92, A, x, .5, 0); for (let k = -1; k < 2; k++) s.b(.6, .4, .93, GLASS, x + k, .8, 0); } else { s.b(3.2, 1.15, .88, '#f8f9fa', x, .32, 0); for (let k = 0; k < 6; k++) s.b(.06, .9, .9, '#c6ccd3', x - 1.3 + k * .52, .44, 0); s.b(2.6, .08, .6, '#9aa3ad', x, 1.47, 0); } } return s.geo(); })(),
});
function log(n) { const s = blocks(); s.b(n - .1, .26, .74, '#8a5a34').b(n - .14, .05, .56, '#9d6a40', 0, .26, 0).b(n - .04, .16, .5, '#dcae74', 0, .05, 0); for (let i = 0; i < n; i++) s.b(.3, .02, .07, '#6f4526', i - n / 2 + .5, .31, (i % 2 ? .15 : -.16)); return s.geo(); }

// ---- Starbase: the rocket in two halves, its tower and the pad ----
const ring = (r1, r2, h, n = 12) => new T.CylinderGeometry(r1, r2, h, n, 1);
const steel = ['#c3cad1', '#d3d9df'];
export const BOOST = 8.4, DOOR = 3.4;
export function rocket() {
  const a = blocks(), b = blocks(), R = 1.15; for (let i = 0; i < 12; i++) a.p.add(ring(R, R, .7), steel[i % 2], 0, .35 + i * .7, 0); a.p.add(ring(R + .05, R + .05, .28), '#4a5058', 0, 8.3, 0); for (let i = 0; i < 4; i++) { const t = i * Math.PI / 2 + Math.PI / 4; a.p.add(unit, '#7c858f', Math.cos(t) * 1.5, 7.6, Math.sin(t) * 1.5, { ry: -t, sx: .7, sy: .14, sz: .66 }); a.p.add(unit, '#aab2ba', Math.cos(t) * 1.16, 1.6, Math.sin(t) * 1.16, { ry: -t, sx: .22, sy: 2.6, sz: .34 }); } for (let i = 0; i < 9; i++) { const t = i / 8 * Math.PI * 2, q = i === 8 ? 0 : .72; a.p.add(ring(.15, .26, .4, 8), '#33383f', Math.cos(t) * q, -.16, Math.sin(t) * q); }
  for (let i = 0; i < 7; i++) b.p.add(ring(R, R, .7), steel[(i + 1) % 2], 0, .35 + i * .7, 0); [[1.12, .6], [1.0, .55], [.8, .5], [.54, .42], [.26, .26]].reduce((y, [r, h], i) => { b.p.add(ring(i < 4 ? [1.0, .8, .54, .26][i] : .05, r, h), steel[i % 2], 0, y + h / 2, 0); return y + h; }, 4.9);
  for (let i = 0; i < 7; i++) b.p.add(ring(R + .03, R + .03, .66, 12), '#2a2d33', 0, .36 + i * .7, -.06);                      // heat tiles, round the back
  for (const s of [-1, 1]) { b.b(.9, 1.5, .12, '#2a2d33', s * 1.5, .1, -.1, { rz: s * .12 }).b(.62, .95, .12, '#2a2d33', s * 1.28, 4.5, -.1, { rz: s * .3 }); } for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2; b.p.add(ring(.16, .3, .44, 8), '#33383f', Math.cos(t) * .6, -.18, Math.sin(t) * .6); }
  b.b(1.3, 1.5, .16, '#eef1f4', 0, DOOR - .2, 1.08).b(1.06, 1.24, .17, '#2c5f8f', 0, DOOR - .07, 1.1); return { booster: a.geo(), ship: b.geo(), rim: blocks().b(1.3, .13, .3, '#eef1f4', 0, DOOR - .2, 1.28).two(.12, 1.5, .24, '#eef1f4', .6, DOOR - .2, 1.24).b(1.3, .13, .24, '#eef1f4', 0, DOOR + 1.2, 1.24).geo() };
}
export function starbase() {                      // the rocket stands at 0, 0
  const s = blocks(), G = '#5c646e', K = '#8a939e', H = 17; s.b(11, .16, 9, '#b9bdc2', 0, -.1, 0).b(7, .1, 6.4, '#a5aab0', 0, .05, 0); for (let i = -5; i < 6; i++) s.b(.5, .02, .3, i % 2 ? '#ffc825' : '#23262c', i * .5, .15, 3.1); s.two(.36, 1.2, .36, K, 1.0, .1, .9).two(.36, 1.2, .36, K, 1.0, .1, -.9).b(3, .24, 2.8, '#767f89', 0, 1.3, 0);
  for (const x of [-4.5, -2.9]) for (const z of [-2.3, -.7]) s.b(.26, H, .26, G, x, 0, z); for (let y = 0; y < 11; y++) { const Y = y * 1.55 + .2; for (const z of [-2.3, -.7]) s.b(1.6, .14, .14, G, -3.7, Y, z).b(2.1, .1, .1, K, -3.7, Y + .75, z, { rz: y % 2 ? .76 : -.76 }); for (const x of [-4.5, -2.9]) s.b(.14, .14, 1.6, G, x, Y, -1.5); } s.b(2.1, .5, 2.1, '#4a5159', -3.7, H, -1.5).b(.2, 2.2, .2, '#e3252f', -3.7, H + .5, -1.5);
  s.b(3.4, .3, .34, '#3b4149', -1.4, 10, 1.45).b(3.4, .3, .34, '#3b4149', -1.4, 10, -1.5).b(.5, .7, 3.2, '#3b4149', -3, 9.8, 0);
  for (const [x, z, h] of [[6.4, -2.4, 2.6], [7.9, -2.4, 2.6], [6.4, -4, 3.2]]) { s.p.add(ring(.62, .62, h, 10), '#f0f2f4', x, h / 2, z).add(ring(.3, .62, .26, 10), '#d3d9df', x, h + .13, z); } s.b(3.4, 1.3, 1.6, '#f0f2f4', -7.6, 0, -2).b(3.5, .16, 1.7, '#e3252f', -7.6, 1.3, -2); return s.geo();
}
