// The crowd, and the five things to find in it. Everyone is a toy about 1.6 units tall.
// Parts marked fine are only drawn when the player zooms in.
import { M } from './kit.js';
const FINE = { fine: true }, blend = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
export const SKIN = ['#f6d3b8', '#eebf9b', '#dca076', '#c4875a', '#9c6440', '#74452a', '#563220'];
export const HAIR = ['#1d1614', '#33211a', '#5a3622', '#8a5a30', '#c8964c', '#e6c476', '#a8431f', '#8f8f94', '#dfe0e2'];
const BRIGHT = ['#e23b32', '#f08a24', '#f4c430', '#3f9e4d', '#1f8a86', '#2f6fd0', '#7a4bb8', '#e0619a', '#f4f4f0', '#8cc7ea', '#24406e', '#a7d36a', '#ff7d5c'];
const LEGS = ['#2b3d63', '#46618f', '#7f93ad', '#3a3b40', '#c9b189', '#6b5a43', '#59633f', '#e8e4d8', '#8d2f3a'];
const SHOES = ['#f2f2ee', '#22242a', '#d8443a', '#6d4a30', '#3d6fc4'];
const STYLES = ['short', 'short', 'crop', 'long', 'long', 'bun', 'curly', 'afro', 'pony', 'bob', 'bald', 'quiff', 'plaits'];

export function someone(r, more = {}) {
  const skin = r.pick(SKIN), kid = r.chance(.13);
  return { skin, hair: r.pick(HAIR), style: r.pick(STYLES), top: r.pick(BRIGHT), under: r.pick(BRIGHT), pattern: r.pick(['plain', 'plain', 'plain', 'stripe', 'stripe', 'dress', 'jacket', 'spot', 'bib']), legs: r.pick(LEGS), shorts: r.chance(.3), sleeve: r.chance(.45), shoes: r.pick(SHOES),
    hat: r.chance(.16) ? r.pick(['cap', 'beanie', 'sun', 'bobble']) : '', hatCol: r.pick(BRIGHT), specs: r.chance(.12) ? r.pick(['round', 'shades']) : '', beard: r.chance(.1), size: kid ? r.in(.62, .74) : r.in(.92, 1.06), pose: 'stand', ...more };
}

const POSES = {                                    // where the hands are: right, then left
  stand: [[.29, .52, .04], [-.29, .52, .04]], wave: [[.42, 1.42, .1], [-.29, .52, .04]], cheer: [[.36, 1.5, .08], [-.36, 1.5, .08]], hips: [[.2, .6, .08], [-.2, .6, .08]], point: [[.62, 1.12, .28], [-.2, .6, .08]],
  phone: [[.12, 1.12, .42], [-.29, .52, .04]], selfie: [[.32, 1.4, .4], [-.29, .52, .04]], hold: [[.13, .82, .34], [-.13, .82, .34]], tray: [[.22, .86, .34], [-.22, .86, .34]], drink: [[.2, .98, .3], [-.29, .52, .04]], up: [[.1, 1.66, .1], [-.1, 1.66, .1]],
  think: [[.08, 1.02, .28], [-.05, .78, .24]], run: [[.26, .86, .3], [-.28, .7, -.24]], shock: [[.26, 1.2, .2], [-.26, 1.2, .2]], push: [[.18, .92, .5], [-.18, .92, .5]], fold: [[-.12, .8, .24], [.12, .84, .22]], fly: [[.72, 1.04, 0], [-.72, 1.04, 0]], thumb: [[.34, 1.0, .36], [-.2, .6, .08]], dance: [[.46, 1.34, .12], [-.44, .8, .16]],
};
const SUIT = new Set(['long', 'bob', 'bun', 'pony', 'plaits']);      // one-piece swimmers
const between = (a, b, bend) => { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), k = Math.sqrt(Math.max(0, .055 - l * l / 4)); return [m[0] + Math.sign(a[0]) * k * .75 * bend, m[1] - k * .55, m[2] - k * .35]; };

function face(p, y, o) {
  const s = o.skin, dark = '#1b1512', dot = o.isElon ? 'sph' : 'dot';
  for (const k of [-1, 1]) {
    if (o.specs === 'shades') { p.box(k * .095, y - .03, .235, .15, .09, .04, '#15161a', { mat: M.gloss }); p.bar([k * .16, y + .03, .22], [k * .27, y + .02, .02], .012, '#15161a', { ...FINE, mat: M.gloss }); } else { p[dot](k * .092, y + .012, .236, .066, dark, { h: .09, d: .04, mat: M.gloss }); p.dot(k * .092 + .012, y + .032, .256, .022, '#ffffff', { ...FINE, glow: .9, d: .012 }); if (!o.brow) p.box(k * .095, y + .08, .232, .085, .018, .025, o.style === 'bald' ? blend(s, '#3a2418', .6) : blend(o.hair, '#1d1614', .25), { ...FINE, rz: k * -.1, mat: M.hair }); }
    p.dot(k * .165, y - .055, .195, .1, blend(s, '#e8604f', .3), { ...FINE, mat: M.skin, h: .07, d: .03, ry: k * .6 }); p.dot(k * .283, y - .01, .012, .055, blend(s, '#8a3a28', .3), { ...FINE, mat: M.skin, h: .075 });
    if (o.specs === 'round') p.tor(k * .1, y + .012, .26, .16, '#22242a');
    if (o.brow) p.box(k * .095, y + .075, .235, .11, .03, .04, o.brow, { rz: k * -.12 });
    p.dot(k * .27, y - .01, 0, .1, s, { h: .13 });
  }
  p[dot](0, y - .035, .272, .07, s);
  if (o.beard) p.sph(0, y - .13, .06, .4, o.hair, { h: .26, d: .4 });
  if (o.mouth === 'oh') p.dot(0, y - .115, .245, .08, '#6b1f1c', { h: .1, d: .05 }); else p.put('smile', 0, y - .085, .252 + (o.beard ? .03 : 0), .13, .1, .12, o.beard ? '#f4e3d8' : '#7a2a22', { rz: Math.PI, mat: M.toy });
}
function hair(p, y, o) {
  const c = o.hair, st = o.hat && !['long', 'bob', 'pony', 'plaits'].includes(o.style) ? 'crop' : o.style;
  if (st === 'bald') return;
  p.hemi(0, y + .02, -.03, .585, .3, c, { rx: -.18 }); if (st !== 'crop') p.sph(0, y + .02, -.09, .53, c, { h: .5, d: .46 });
  if (st === 'short') p.sph(.06, y + .2, .13, .36, c, { h: .16, d: .24, rz: -.2 });
  if (st === 'quiff') { p.sph(0, y + .27, .1, .42, c, { h: .2, d: .34 }); p.sph(.04, y + .33, .16, .26, c, { h: .18, d: .2 }); }
  if (st === 'long') { p.sph(0, y - .16, -.14, .54, c, { h: .74, d: .32 }); p.sph(0, y + .2, .12, .44, c, { h: .13, d: .22 }); }
  if (st === 'bob') { p.sph(0, y - .05, -.06, .64, c, { h: .52, d: .5 }); p.box(0, y + .13, .16, .42, .1, .14, c); }
  if (st === 'bun') p.sph(0, y + .34, -.06, .24, c);
  if (st === 'pony') p.bar([0, y + .16, -.26], [0, y - .24, -.38], .08, c);
  if (st === 'plaits') for (const k of [-1, 1]) p.bar([k * .27, y - .02, 0], [k * .32, y - .34, .06], .055, c);
  if (st === 'afro') p.sph(0, y + .12, -.08, .82, c, { h: .72, d: .66 });
  if (st === 'curly') for (const [x, yy, z] of [[-.2, .16, .08], [0, .25, .1], [.2, .16, .08], [-.26, 0, -.08], [.26, 0, -.08], [0, .22, -.14]]) p.sph(x, y + yy, z, .26, c);
}
function hat(p, y, o) {
  const c = o.hatCol, t = o.hat; if (['hard', 'helmet', 'goggles', 'swimcap', 'crown', 'phones', 'viking'].includes(t)) { p = p.on(0, 0, 0); p.look = null; p.mat = M.gloss; }
  if (t === 'cap') { p.hemi(0, y + .08, -.01, .6, .28, c); p.box(0, y + .08, .32, .4, .04, .26, c); }
  if (t === 'beanie' || t === 'bobble') { p.hemi(0, y + .08, -.02, .62, .34, c); p.cyl(0, y + .05, -.02, .63, .1, o.under || '#fff'); if (t === 'bobble') p.sph(0, y + .44, -.02, .17, '#ffffff'); }
  if (t === 'sun') { p.cyl(0, y + .11, 0, .98, .035, c); p.hemi(0, y + .13, 0, .56, .24, c); p.cyl(0, y + .14, 0, .575, .06, '#ffffff'); }
  if (t === 'hard') { p.hemi(0, y + .07, 0, .64, .3, c); p.cyl(0, y + .07, .05, .7, .035, c); p.box(0, y + .32, 0, .1, .07, .5, c); }
  if (t === 'cowboy') { p.cyl(0, y + .13, 0, 1, .04, c, { d: .74 }); p.tub(0, y + .15, 0, .52, .26, c, { d: .4 }); }
  if (t === 'party') { p.cone(0, y + .18, 0, .34, .42, c); p.sph(0, y + .62, 0, .1, '#ffffff'); }
  if (t === 'chef') { p.cyl(0, y + .14, 0, .5, .2, '#ffffff'); p.sph(0, y + .4, 0, .62, '#ffffff', { h: .3 }); }
  if (t === 'helmet') { p.hemi(0, y + .02, -.02, .66, .38, c); }
  if (t === 'goggles') { p.box(0, y + .1, .22, .44, .15, .12, c); p.cyl(0, y + .13, 0, .6, .07, '#22242a'); }
  if (t === 'swimcap') p.hemi(0, y + .02, 0, .6, .31, c, { rx: -.15 });
  if (t === 'crown') { p.cyl(0, y + .2, 0, .46, .12, '#f4c430'); for (let i = 0; i < 6; i++) p.cone(Math.cos(i * 1.047) * .19, y + .3, Math.sin(i * 1.047) * .19, .1, .14, '#f4c430'); }
  if (t === 'phones') { p.put('arch', 0, y + .02, 0, .68, .68, .5, '#22242a'); for (const k of [-1, 1]) p.sph(k * .3, y, 0, .2, c); }
  if (t === 'viking') { p.hemi(0, y + .07, 0, .62, .32, '#9aa1a8'); for (const k of [-1, 1]) p.cone(k * .36, y + .14, 0, .15, .36, '#f3e6c8', { rz: -k * .7 }); }
}
// Things to carry. hand is where the right hand ended up.
function carry(p, item, [x, y, z], r, o) {
  const c = o.itemCol || '#e23b32'; p = p.on(0, 0, 0); p.look = null; p.mat = item.startsWith('balloon') ? M.gloss : null; if (item.startsWith('balloon')) p.owner = null;   // a balloon counts as a thing, so nobody is hidden behind one
  if (item === 'phone') p.box(x, y - .02, z + .04, .11, .2, .03, '#15161a');
  if (item === 'cone') { p.cone(x, y - .06, z + .05, .13, .22, '#d79a55', { rx: Math.PI }); p.sph(x, y + .19, z + .05, .2, c); }
  if (item === 'cup') { p.tub(x, y - .06, z + .07, .14, .2, c); p.cyl(x, y + .12, z + .07, .15, .03, '#ffffff'); }
  if (item === 'balloon') { p.bar([x, y, z], [x + .1, y + 1.05, z], .008, '#ffffff'); p.sph(x + .1, y + 1.35, z, .52, c, { h: .62 }); }
  if (item === 'balloons') ['#e23b32', '#f4c430', '#2f6fd0', '#3f9e4d', '#e0619a'].forEach((k, i) => { const a = i * 1.257; p.bar([x, y, z], [x + Math.cos(a) * .4, y + 1.1, z + Math.sin(a) * .3], .008, '#ffffff'); p.sph(x + Math.cos(a) * .42, y + 1.35 + (i % 2) * .24, z + Math.sin(a) * .32, .5, k, { h: .6 }); });
  if (item === 'flag') { p.bar([x, y - .2, z], [x, y + .9, z], .02, '#ffffff'); p.box(x + .27, y + .5, z, .5, .34, .03, c); }
  if (item === 'box') p.box(0, y - .12, z + .14, .46, .36, .36, c === '#e23b32' ? '#c69a62' : c);
  if (item === 'pizza') { p.box(0, y, z + .14, .5, .07, .5, '#e8d9bb'); p.cyl(0, y + .06, z + .14, .42, .05, '#e9a63c'); for (const [a, b] of [[-.08, .05], [.09, .1], [.02, -.08]]) p.cyl(a, y + .1, z + .14 + b, .1, .02, '#b9342a'); }
  if (item === 'cake') { p.cyl(0, y, z + .14, .44, .2, '#ffffff'); p.cyl(0, y + .2, z + .14, .44, .05, '#e0619a'); for (let i = 0; i < 4; i++) p.cyl(Math.cos(i * 1.57) * .13, y + .25, z + .14 + Math.sin(i * 1.57) * .13, .03, .12, '#f4c430', { glow: .5 }); }
  if (item === 'camera') { p.box(x * .3, y, z + .05, .28, .18, .14, '#22242a'); p.cyl(x * .3, y + .02, z + .16, .12, .12, '#3a3d46', { rx: 1.57 }); }
  if (item === 'guitar') { p.sph(-.02, .72, .3, .42, c, { h: .34, d: .12 }); p.bar([.1, .78, .3], [.6, 1.04, .3], .035, '#6d4a30'); p.box(.64, 1.0, .3, .14, .1, .06, '#22242a', { rz: .47 }); }
  if (item === 'case') { p.box(x + .02, y - .34, z, .16, .32, .42, c); }
  if (item === 'bag') p.box(x + .04, y - .3, z, .14, .28, .28, c);
  if (item === 'ball') p.sph(x, y + .16, z, .32, c);
  if (item === 'net') { p.bar([x, y - .3, z], [x + .16, y + .9, z], .02, '#c9a05a'); p.tor(x + .18, y + 1.06, z, .38, '#ffffff'); }
  if (item === 'mic') { p.bar([x, y, z], [x, y + .14, z - .02], .03, '#22242a'); p.sph(x, y + .2, z - .02, .11, '#9aa1a8'); }
  if (item === 'sword') { p.bar([x, y, z], [x + .1, y + .75, z], .03, '#cfd4da'); p.box(x, y + .04, z, .24, .05, .06, '#c8954a'); }
  if (item === 'dog') lead(p, x, y, z, r, c);
  if (item === 'spanner') { p.bar([x, y - .1, z], [x, y + .3, z], .035, '#9aa1a8'); p.tor(x, y + .4, z, .2, '#9aa1a8'); }
  if (item === 'clip') { p.box(0, y - .06, z + .03, .28, .36, .03, '#8a5a30', { rx: -.5 }); p.box(0, y - .04, z + .06, .24, .3, .02, '#ffffff', { rx: -.5 }); }
  if (item === 'snowball') p.sph(x, y + .1, z, .2, '#ffffff');
  if (item === 'torch') { p.bar([x, y - .1, z], [x, y + .3, z], .03, '#ffffff'); p.sph(x, y + .4, z, .16, c, { glow: 1 }); }
  if (item === 'fish') { p.sph(x, y - .2, z + .05, .16, '#8fb4c8', { h: .44, d: .1 }); p.cone(x, y - .5, z + .05, .2, .14, '#8fb4c8', { d: .06 }); }
}
const lead = (p, x, y, z, r, c) => { p.bar([x, y, z], [x + .42, .3, z + .22], .012, c); dog(p.on(x + .5, 0, z + .3, r.in(-1, 1)), { coat: r.pick(['#c98d4e', '#4a332a', '#f0ece2', '#8f8f94', '#22201f']) }); };
export function dog(p, { coat = '#c98d4e', belly = '#f4e6cf', s = 1 } = {}) {
  p = p.on(0, 0, 0); p.mat = M.cloth;
  p.bar([0, .28 * s, -.2 * s], [0, .3 * s, .16 * s], .13 * s, coat); for (const [a, b] of [[-.07, -.2], [.07, -.2], [-.07, .16], [.07, .16]]) p.bar([a * s, .22 * s, b * s], [a * s, .04, b * s], .04 * s, coat);
  p.sph(0, .5 * s, .28 * s, .3 * s, coat); p.sph(0, .45 * s, .42 * s, .16 * s, belly); p.dot(0, .48 * s, .5 * s, .06 * s, '#15161a'); for (const k of [-1, 1]) { p.cone(k * .1 * s, .58 * s, .26 * s, .12 * s, .17 * s, coat); p.dot(k * .07 * s, .54 * s, .41 * s, .045 * s, '#15161a'); }
  p.bar([0, .34 * s, -.26 * s], [0, .52 * s, -.36 * s], .04 * s, coat, { turn: { at: [0, .34 * s, -.26 * s], axis: [0, 0, 1], amp: .7 }, speed: 12 });
}

// Draws one person at a pen. o is from someone(), with pose, item, sit, lie, swim and moves on top.
export function person(p, o, r) {
  const s = o.size || 1; p = p.on(0, 0, 0, 0, 0, 0, s); p.owner = o; p.phase = r() * 6.28; p.speed = o.speed || r.in(2, 3.4); p.hop = o.hop || 0; p.look = o; if (o.isElon) p.mat = M.toy; p.sway = o.sway ?? r.in(.008, .022); o.at = p.base; 
  let q = p, y = 0;
  if (o.lie) q = p.on(0, .17, .8, 0, -Math.PI / 2); else if (o.swim) q = p.on(0, -.86, 0); else if (o.sit) y = -.3; else if (o.lean) q = p.on(0, 0, 0, 0, o.lean);
  const bare = o.pattern === 'swim', suit = o.pattern === 'astro', topC = bare ? (SUIT.has(o.style) ? o.under : o.skin) : o.top, pants = suit ? o.top : bare ? o.under : o.legs, sh = suit ? '#5a5f68' : o.shoes;
  // legs
  if (!o.swim) for (const k of [-1, 1]) {
    const hip = [k * .105, .5 + y, 0]; let knee, foot;
    if (o.sit) { knee = [k * .12, .24 + (o.seat || 0) * 0, .34]; foot = [k * .13, o.sit === 'floor' ? .1 : .06, o.sit === 'floor' ? .66 : .4]; if (o.sit === 'floor') knee[1] = .3; }
    else if (o.pose === 'run') { knee = [k * .11, .3, k * .2]; foot = [k * .11, k > 0 ? .1 : .16, k > 0 ? .16 : -.34]; }
    else if (o.wide) { knee = [k * .2, .3, 0]; foot = [k * .3, .07, 0]; } else { knee = [k * .11, .28, .01]; foot = [k * .115, .07, 0]; }
    if (o.pattern === 'dress' && !o.sit) q.bar(hip, foot, .06, o.skin);
    else if (bare || o.shorts || o.sit || o.pose === 'run') { q.bar(hip, knee, suit ? .115 : .098, pants); q.bar(knee, foot, suit ? .11 : bare || o.shorts ? .062 : .085, bare || o.shorts ? o.skin : pants); }
    else q.bar(hip, foot, suit ? .12 : .095, pants);
    if (!(bare && !o.boots)) q.sph(foot[0], Math.max(.07, foot[1] - .01), foot[2] + .05, .17, sh, { h: .14, d: .27 }); else q.sph(foot[0], foot[1] - .02, foot[2] + .05, .13, o.skin, { h: .1, d: .23 });
  }
  // body
  const b = .7 + y, w = suit ? .56 : .46, put = (yy, ww, hh, c, d = ww * .78, z = 0) => q.put('body', 0, yy, z, ww, hh, d, c);
  put(b, w, .58, topC); if (bare) put(.47 + y, .46, .2, o.under);
  if (o.pattern === 'stripe') for (const k of [-.14, 0, .14]) q.cyl(0, b + k - .02, 0, w * (k > .1 ? .93 : .975), .062, o.under, { d: w * (k > .1 ? .93 : .975) * .8 });
  if (o.pattern === 'dress') { q.put('cone', 0, .42 + y, 0, .78, .62, .66, o.top); if (r.chance(.5)) q.cyl(0, .16 + y, 0, .72, .05, o.under, { d: .6 }); }
  if (o.pattern === 'jacket') q.put('body', 0, b + .01, .05, w * .44, .54, w * .72, o.under);
  if (o.pattern === 'spot') for (const [a, c] of [[-.1, .1], [.1, .14], [0, -.02], [-.12, -.13], [.12, -.1]]) q.dot(a, b + c, .168 - Math.abs(a) * .2, .085, o.under, { d: .05 });
  if (o.pattern === 'bib') { q.box(0, b - .2, .15, .28, .32, .07, o.legs); for (const k of [-1, 1]) q.bar([k * .1, b + .1, .17], [k * .13, b + .27, .04], .025, o.legs); }
  if (o.pattern === 'hivis') { for (const k of [-.12, .06]) q.cyl(0, b + k, 0, w * .985, .055, '#f2f4f5', { d: w * .8, glow: .25 }); for (const k of [-1, 1]) q.box(k * .12, b + .1, .14, .05, .16, .07, '#f2f4f5'); }
  if (o.pattern === 'tie') { q.put('body', 0, b + .01, .05, w * .44, .54, w * .72, '#ffffff'); q.box(0, b - .12, .185, .07, .3, .03, o.under); }
  if (o.pattern === 'apron') { q.box(0, .36 + y, .165, .34, .5, .05, '#ffffff'); }
  if (suit) { q.box(0, b - .1, .2, .26, .2, .08, '#e9ecef'); q.dot(-.06, b, .25, .05, '#e23b32', { glow: .6 }); q.dot(.05, b, .25, .05, '#2f6fd0', { glow: .6 }); q.box(0, b - .2, -.28, .42, .52, .22, '#e9ecef'); q.cyl(0, b + .22, 0, .4, .07, '#8f979f'); }
  if (o.sash) q.bar([-.18, b + .24, .12], [.18, b - .2, .19], .03, o.sash);
  if (o.scarf) { q.cyl(0, b + .2, 0, .34, .11, o.scarf); q.box(.1, b - .06, .17, .1, .28, .05, o.scarf); }
  if (o.cape) q.box(0, .3 + y, -.24, .52, .68, .05, o.cape, { rx: .16 });
  if (o.pack) { q.box(0, b - .2, -.26, .34, .42, .2, o.pack); }
  if (o.ring) q.tor(0, .52 + y + (o.swim ? .42 : 0), 0, .92, o.ring, { rx: Math.PI / 2 });
  // the small things you only notice close up
  { const dark = blend(/^#.{6}$/.test(topC) ? topC : '#888888', '#101218', .28), alt = o.size * 100 % 3 < 1.5;
    if (!bare && !suit) { if (!o.isElon) q.put('tor', 0, b + .262, .005, .3, .3, .35, dark, { ...FINE, rx: Math.PI / 2 }); if (o.pattern !== 'dress' && !o.isElon) { q.cyl(0, .43 + y, 0, w * 1.02, .055, '#33261d', { ...FINE, d: w * .81, mat: M.toy }); q.box(0, .43 + y, w * .402, .075, .056, .02, '#d8b45a', { ...FINE, mat: M.metal }); } }
    if (o.pattern === 'plain' && alt) for (const k of [-.1, 0, .1]) q.dot(0, b + k, .182 - Math.abs(k) * .12, .03, blend(dark, '#ffffff', .7), { ...FINE, mat: M.toy, d: .015 });
    if (o.pattern === 'plain' && !alt) q.box(.1, b - .01, .155, .1, .1, .02, dark, { ...FINE, ry: .35 });
    if (o.pattern === 'dress' && !o.sit) for (let i = 0; i < 9; i++) { const a = i * .698; q.bar([Math.sin(a) * .2, .62 + y, Math.cos(a) * .17], [Math.sin(a) * .37, .17 + y, Math.cos(a) * .31], .012, dark, FINE); }
    if (o.pattern === 'bib') for (const k of [-1, 1]) q.dot(k * .1, b + .09, .195, .04, '#d8b45a', { ...FINE, mat: M.metal, d: .02 });
    if (!bare && !o.swim && !o.lie && !o.sit && !o.wide && o.pose !== 'run') for (const k of [-1, 1]) { q.put('sph', k * .115, .025, .05, .185, .05, .29, blend(sh, '#ffffff', sh === '#22242a' ? .75 : .55), { ...FINE, mat: M.toy }); for (const z of [.1, .14]) q.box(k * .115, .135 - (z - .1) * .7, z, .07, .012, .016, '#ffffff', { ...FINE, rx: .5 }); } }
  // arms
  const hands = o.hands || POSES[o.pose] || POSES.stand, bare2 = bare || (o.sleeve && !suit && o.pattern !== 'jacket' && o.pattern !== 'tie'), moves = { wave: .45, cheer: .28, dance: .4, up: .12 }[o.pose];
  let right;
  hands.forEach((hh, i) => {
    const k = i ? -1 : 1, S = [k * .2, .9 + y, 0], H = [hh[0], hh[1] + y, hh[2]], E = between(S, H, 1), th = suit ? .085 : .062, turn = moves && (o.pose !== 'wave' || !i) ? { turn: { at: E, amp: moves, axis: [0, 0, 1] }, speed: o.speed || 6 } : {};
    q.bar(S, E, th + .01, bare ? o.skin : topC); q.bar(E, H, th * (bare2 ? .85 : 1), bare2 ? o.skin : topC, turn); q[o.isElon ? 'sph' : 'dot'](H[0], H[1], H[2], .135, suit ? '#5a5f68' : o.glove || o.skin, turn); if (!i) right = H; if (!bare2 && !suit) q.bar([H[0] * .9 + E[0] * .1, H[1] * .9 + E[1] * .1, H[2] * .9 + E[2] * .1], [H[0] * .78 + E[0] * .22, H[1] * .78 + E[1] * .22, H[2] * .78 + E[2] * .22], th * 1.17, blend(/^#.{6}$/.test(topC) ? topC : '#888888', '#101218', .2), { ...turn, ...FINE }); q.bar([H[0] - k * .045, H[1] - .005, H[2] + .01], [H[0] - k * .075, H[1] + .05, H[2] + .045], .024, suit ? '#5a5f68' : o.glove || o.skin, { ...turn, ...FINE });
  });
  // head
  const hy = 1.23 + y; q.cyl(0, 1.0 + y, 0, .15, .08, o.skin);
  const hd = q.on(0, hy - .1, 0, 0, o.lie || o.nod === 0 ? 0 : -.34 + (o.nod || 0)); hd.phase = q.phase;   // heads tip back a little, so faces show from above
  hd.sph(0, .1, 0, .54, o.skin, { h: .52, d: .5 }); face(hd, .1, o); hair(hd, .1, o); if (o.hat) hat(hd, .1, o);
  if (o.bubble) { q.put('sph', 0, hy + .02, .02, .84, .84, .84, '#dff1ff', { glass: true }); q.tor(0, hy - .27, 0, .62, '#e9ecef', { rx: Math.PI / 2 }); }
  if (o.item) carry(q, o.item, right, r, o);
  if (o.elon) o.elon(q, hd, b);
  o.head = [0, hy, 0]; o.eye = [[0, hy + .05, .28], [-.17, hy + .1, .2], [.17, hy + .1, .2], [0, hy + .32, .08], [0, hy - .1, .25]]; o.bodyAt = [[0, b, .2], [-.14, b - .12, .15], [.14, b - .12, .15], [0, .4 + y, .12]]; o.pen = q;
  return o;
}

// Elon the toy: a big sweep of brown hair, a black jacket and a white T-shirt with a red rocket.
export const elonLook = () => ({
  skin: '#f1c6a4', hair: '#3b2317', style: 'none', brow: '#2c1a11', top: '#24262c', under: '#ffffff', legs: '#34507f', shoes: '#17181c', pattern: 'jacket', size: 1.06, hat: '', specs: '', isElon: true,
  elon(b_, q, b) {
    const y = .1, c = '#3b2317'; q.hemi(0, y + .05, -.05, .59, .3, c, { rx: -.68 }); q.sph(0, y + .02, -.09, .56, c, { h: .5, d: .46 });
    q.sph(-.13, y + .2, .1, .3, c, { h: .2, d: .32, rz: .7 }); q.sph(.05, y + .27, .1, .42, '#4a2d1e', { h: .22, d: .32, rz: -.28, mat: M.hair }); q.sph(.13, y + .22, .12, .3, c, { h: .18, d: .26, rz: -.75 }); q.sph(0, y + .25, -.04, .5, c, { h: .22, d: .46 }); for (const k of [-1, 1]) q.sph(k * .265, y + .06, .03, .1, c, { h: .22, d: .2 });
    q = b_; q.bar([-.07, b + .27, .1], [-.13, b - .2, .19], .035, '#3a3d45'); q.bar([.07, b + .27, .1], [.13, b - .2, .19], .035, '#3a3d45');
    q.bar([0, b - .1, .2], [0, b + .07, .215], .048, '#ef3124'); q.cone(0, b + .07, .212, .09, .1, '#ef3124', { d: .05 }); for (const k of [-1, 1]) q.box(k * .055, b - .13, .2, .05, .08, .03, '#ef3124'); q.dot(0, b + .01, .25, .045, '#8cc7ea');
  },
});

// The other four. Each says which points must be in view for a fair find.
export const EXTRAS = {
  robot: { name: 'the robot', size: 1, draw(p) {
    const W = '#eef0f2', K = '#1b1d22'; p.sway = .03; p.mat = M.gloss;
    for (const k of [-1, 1]) { p.bar([k * .11, .5, 0], [k * .12, .1, 0], .085, W); p.dot(k * .11, .3, .03, .15, K); p.box(k * .12, 0, .05, .17, .1, .3, K); const u = k > 0; p.bar([k * .27, .92, 0], [k * .37, .72, .04], .065, W); p.bar([k * .37, .72, .04], u ? [.5, 1.12, .12] : [-.32, .5, .1], .058, K, u ? { turn: { at: [.37, .72, .04], amp: .4 }, speed: 5 } : {}); p.dot(u ? .5 : -.32, u ? 1.14 : .47, u ? .12 : .1, .13, W, u ? { turn: { at: [.37, .72, .04], amp: .4 }, speed: 5 } : {}); }
    p.box(0, .56, 0, .42, .44, .28, W); p.box(0, .46, 0, .3, .12, .22, K); p.box(0, .74, .13, .2, .12, .05, K); p.dot(0, .8, .16, .06, '#46d6ff', { glow: 1 }); p.cyl(0, .98, 0, .14, .1, K);
    p.sph(0, 1.24, 0, .42, W, { h: .48, d: .44 }); p.sph(0, 1.23, .06, .37, '#0c0d10', { h: .4, d: .38 }); for (const k of [-1, 1]) p.dot(k * .07, 1.25, .245, .05, '#46d6ff', { glow: 1, h: .07, d: .03 });
    return [[0, 1.24, .25], [0, .8, .17], [-.12, .7, .15], [.12, .7, .15], [0, 1.4, .1], [0, .35, .1]]; } },
  hedgehog: { name: 'the hedgehog', size: 1, draw(p) {
    const S = '#5b3b28'; p.mat = M.skin; p.sph(0, .34, -.08, .66, S, { h: .6, d: .72 }); for (let i = 0; i < 26; i++) { const a = i * 2.4, v = .12 + (i % 13) / 13 * .82, rr = Math.sqrt(1 - v * v); const n = [Math.cos(a) * rr, v, Math.sin(a) * rr - .12]; p.bar([n[0] * .27, .34 + n[1] * .24, -.08 + n[2] * .3], [n[0] * .46, .34 + n[1] * .44, -.1 + n[2] * .48], .05, i % 3 ? '#3a241a' : '#d9b98c', {}, 'cone'); }
    p.sph(0, .28, .26, .4, '#eccba2', { h: .36, d: .36 }); p.cone(0, .24, .42, .16, .2, '#eccba2', { rx: Math.PI / 2 }); p.dot(0, .25, .6, .1, '#15161a'); for (const k of [-1, 1]) { p.dot(k * .1, .36, .41, .07, '#15161a'); p.dot(k * .19, .45, .2, .14, '#d9a77c'); p.sph(k * .16, .05, .16, .14, '#d9a77c', { h: .1 }); }
    p.tor(0, .22, .1, .46, '#ef3124', { rx: .3, d: .6 });
    return [[0, .34, .45], [-.12, .32, .4], [.12, .32, .4], [0, .6, 0], [-.25, .4, 0], [.25, .4, 0]]; } },
  sink: { name: 'the kitchen sink', size: 1, draw(p) {
    const W = '#fbfcfd', G = '#aeb6be'; p.mat = M.gloss; p.tub(0, 0, 0, .34, .42, W); p.box(0, .4, 0, .82, .2, .56, W); p.box(0, .56, .04, .66, .06, .38, '#9fc9dd'); for (const [a, b, c, d] of [[-.38, .02, .08, .56], [.38, .02, .08, .56], [0, .27, .84, .08], [0, -.25, .84, .14]]) p.box(a, .56, b, c, .11, d, W);
    p.bar([0, .64, -.24], [0, .98, -.24], .045, G); p.bar([0, .98, -.24], [0, .96, .02], .045, G); p.bar([0, .96, .02], [0, .86, .03], .04, G); for (const [k, c] of [[-1, '#ef3124'], [1, '#2f6fd0']]) { p.cyl(k * .22, .66, -.25, .07, .1, G); p.sph(k * .22, .79, -.25, .13, c); }
    return [[0, .5, .3], [-.3, .5, .3], [.3, .5, .3], [0, .64, .05], [0, .95, -.1], [-.22, .8, -.2], [.22, .8, -.2]]; } },
  dog: { name: 'the space dog', size: 1, draw(p) {
    dog(p, { coat: '#e39a45', belly: '#fff3df', s: 1.35 }); p.bar([0, .4, -.26], [0, .42, .16], .2, '#f2f4f6'); p.box(0, .56, -.08, .2, .16, .3, '#ef3124'); p.put('sph', 0, .68, .42, .72, .72, .72, '#dff1ff', { glass: true }); p.tor(0, .5, .32, .46, '#ef3124', { rx: 1.1 });
    return [[0, .66, .6], [-.12, .72, .5], [.12, .72, .5], [0, .8, .4], [-.12, .45, .1], [.12, .45, .1]]; } },
};
