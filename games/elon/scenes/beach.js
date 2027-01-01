import * as P from '../props.js';
const shore = x => -8.5 + Math.sin(x * .16) * 1.6 + Math.sin(x * .41 + 1) * .5;
export default {
  id: 'beach', name: 'Beach day', line: 'Sun, sand and far too many towels',
  light: { sun: '#fff0d2', power: 3.1, sky: '#d6ebff', bounce: '#d9b98a', fill: 1.7 },
  where: (x, z) => z > shore(x) + 1.2,
  ground: { base: '#efd7a6', kind: 'sand', height: (x, z) => -Math.min(1.2, Math.max(0, shore(x) - z) * .14), paint(x) {
    const line = (o, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(-50, -50); for (let i = -50; i <= 50; i++) x.lineTo(i, shore(i) + o); x.lineTo(50, -50); x.fill(); };
    line(2.2, '#e2c48d'); line(1.2, '#cfae78'); line(.5, '#f7fcfb'); x.fillStyle = '#d9c39a'; x.fillRect(-50, 23.6, 100, 30);
  } },
  build(s) {
    const { r } = s, swim = () => ({ pattern: 'swim', hat: r.chance(.25) ? r.pick(['sun', 'cap']) : '', specs: r.chance(.25) ? 'shades' : '' });
    s.water({ x: 0, z: -26, w: 100, d: 40, y: -.03, deep: '#1c86b5', light: '#4fc3d6' });
    // The sea
    const sea = (x, z, more = {}) => s.who(x, z, r.in(-1, 1), { pattern: 'swim', swim: true, pose: r.pick(['wave', 'cheer', 'fly', 'stand']), hat: r.chance(.4) ? 'swimcap' : '', hop: .05, ...more });
    s.crowd(75, { z0: -27, z1: -12.4, gap: 1.5, look: () => ({ pattern: 'swim', swim: true, pose: r.pick(['wave', 'cheer', 'fly', 'fly', 'stand']), hat: r.chance(.3) ? 'swimcap' : '', specs: '', hop: .05, ring: r.chance(.22) ? r.pick(['#ff5d73', '#ffd23f', '#ffffff', '#7a4bb8']) : '' }), where: (x, z) => z < shore(x) - 2.4 && !(x > 15 && x < 23) });
    const float = (x, z, ry, f, sway = .05) => { const p = s.at(x, z, ry, .06); p.sway = sway; p.speed = 2; p.phase = r() * 6; s.block(x, z, 2.6, 3); f(p); return p; };
    s.on(float(-22, -17, .5, p => P.flamingo(p, 1.2)).on(0, .3, -.1), { pattern: 'swim', sit: true, pose: 'cheer', specs: 'shades' });
    s.on(float(-4, -20, -.6, p => P.duck(p, 1.8)).on(0, 1.2, -.5), { pattern: 'swim', sit: true, pose: 'wave', size: .7 });
    for (const [x, z, a] of [[6, -14.5, .8], [-12, -23, -.7]]) { const p = float(x, z, a, q => { q.box(-.5, .05, 0, .5, .4, 2.4, '#f4c430'); q.box(.5, .05, 0, .5, .4, 2.4, '#f4c430'); q.box(0, .35, -.1, 1.2, .16, 1.5, '#ffffff'); q.box(0, .5, -.8, 1.1, .5, .12, '#e23b32'); }); for (const k of [-.3, .3]) s.on(p.on(k, .38, -.35), { sit: true, pattern: 'swim', pose: r.pick(['wave', 'hold']) }); }
    const lilo = (x, z, c) => { const p = float(x, z, r.in(-1, 1), q => { for (let i = 0; i < 5; i++) q.bar([-.44 + i * .22, .12, -.95], [-.44 + i * .22, .12, .95], .12, i % 2 ? '#ffffff' : c); }); s.on(p.on(0, .1, 0), { lie: true, pattern: 'swim', specs: 'shades' }); }; lilo(-17, -13.5, '#ff5d73'); lilo(12, -21.5, '#7a4bb8'); lilo(27, -14.5, '#3f9e4d');
    // Surfers ride in; a shark fin turns out to be a hat
    for (let i = 0; i < 3; i++) { const m = s.mover(t => { const k = (t * .05 + i / 3) % 1; return [-36 + k * 72, Math.sin(t * 2 + i) * .06, Math.sin(t * .6 + i * 2) * .6]; }), p = s.at(0, -25.6 + i * .9, 1.2, .1); p.mv = m; p.put('sph', 0, .05, 0, .62, .14, 2.3, ['#ff5d73', '#ffd23f', '#ffffff'][i]); s.on(p.on(0, .1, 0, 1.4), { pattern: 'swim', pose: 'fly', wide: true, size: 1 }); }
    const f = s.mover(t => [Math.cos(t * .22) * 4, 0, Math.sin(t * .44) * 1.4]), fin = s.at(-8, -16.6, .4); fin.mv = f; fin.put('wedge', 0, .3, 0, .12, .8, .8, '#5f6f7d'); fin.tor(0, .05, 0, 1.4, '#ffffff', { rx: Math.PI / 2, d: 1 });
    // The pier, with its own fair
    const pier = s.at(19, -20); s.block(19, -20, 6.4, 18); for (let i = 0; i < 26; i++) pier.box(0, .75, -9 + i * .7, 6, .14, .64, i % 2 ? '#b98a58' : '#a97a4a'); for (let i = 0; i < 6; i++) for (const k of [-2.8, 2.8]) pier.bar([k, -.4, -8 + i * 3.3], [k, .8, -8 + i * 3.3], .16, '#7a5534');
    for (const k of [-2.95, 2.95]) { for (let i = 0; i < 13; i++) pier.box(k, .86, -8.8 + i * 1.4, .1, .7, .1, '#ffffff'); pier.box(k, 1.5, -.4, .1, .08, 17.4, '#ffffff'); }
    const wheel = pier.on(0, 4.8, -5); for (const z of [-.5, .5]) { wheel.put('ring', 0, 0, z, 7.4, 7.4, 7.4, '#e23b32', { turn: { at: [0, 0, 0], amp: .1, spin: true }, speed: 2 }); for (let i = 0; i < 5; i++) wheel.box(0, -3.6, z, .09, 7.2, .07, '#ffffff', { rz: i * Math.PI / 5, turn: { at: [0, 0, 0], amp: .1, spin: true }, speed: 2 }); for (const k of [-1, 1]) wheel.bar([0, 0, z * 1.3], [k * 2, -4, z * 1.6], .11, '#ffffff'); }
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; wheel.put('tub', Math.cos(a) * 3.6, Math.sin(a) * 3.6, 0, 1, .7, 1, ['#f4c430', '#2f6fd0', '#3f9e4d', '#e0619a', '#ffffff'][i % 5], { turn: { at: [0, 0, 0], amp: .1, spin: true }, speed: 2 }); }
    P.stall({ ...s, at: (x, z, a) => pier.on(x, .88, z, a), block() {}, r }, -1.3, 2.2, .4, '#e23b32', '#ffffff', { w: 2.4, goods: ['#ffc4dc', '#ffffff'] });
    for (let i = 0; i < 13; i++) s.on(pier.on(r.in(-2.4, 2.4), .89, 3.4 + (i % 7) * .72, r.in(-1.4, 1.4)), s.wander());
    s.on(pier.on(2.4, .89, 1, 1.4), { pose: 'hold', hat: 'sun', item: 'net' });
    // Front row: huts and the promenade
    ['#e76f6a', '#f3c04b', '#58a9a5', '#5b84c9', '#e793b0', '#7bb661', '#f08a4b', '#8b75c4'].forEach((c, i) => P.hut(s, -28 + i * 2.75, 21.4 + (i % 2) * .15, 0, c, '#ffffff', { roof: i % 2 ? '#ffffff' : '#e9ecef' }));
    P.truck(s, 5.5, 20.6, -1.25, '#fff3d6', { stripe: '#ff7d9c', name: 'ICE CREAM', bg: '#ff7d9c', ink: '#ffffff', top(p) { p.cone(0, 0, 0, .9, 1.4, '#d79a55', { rx: Math.PI }); p.sph(0, 1.5, 0, 1.15, '#fff3e0'); p.sph(0, 2.1, 0, .8, '#ffc4dc'); p.sph(0, 2.6, 0, .28, '#e23b32'); } });
    s.line(4.6, 17.6, -1.0, -.22, 12, i => ({ pattern: r.pick(['swim', 'plain']), pose: ['fold', 'stand', 'phone', 'hips'][i % 4], item: i % 4 === 2 ? 'phone' : '' }));
    // Sandcastle competition
    const sand = '#e0bd7c'; { const p = s.at(-2, 2.5, .3); p.mat = 8; s.block(-2, 2.5, 5.2, 4.4, .3); p.box(0, 0, 0, 3.8, .8, 3, sand); for (const a of [-1.8, 1.8]) for (const b of [-1.4, 1.4]) { p.tub(a, 0, b, 1.1, 1.9, sand, { rx: Math.PI }); p.cone(a, 1.88, b, 1, .8, sand); p.bar([a, 2.6, b], [a, 3.1, b], .02, '#ffffff'); p.box(a + .16, 2.86, b, .3, .2, .02, '#e23b32'); } p.cyl(0, .8, 0, 1.5, 1.7, sand); p.cone(0, 2.5, 0, 1.5, 1.2, sand); p.put('arch', 0, .1, 1.52, .9, 1.3, .5, '#a9834b'); for (let i = 0; i < 7; i++) p.box(-1.5 + i * .5, .8, 1.35, .28, .24, .28, sand); }
    s.who(-5.4, 3.4, 1.2, { pose: 'cheer', hop: .22, speed: 8, hat: 'crown', pattern: 'swim', size: .74 }); s.who(1.4, 4.4, -.6, { pose: 'think', hat: 'sun', item: 'clip', pattern: 'jacket' }); s.who(-4.2, 5.4, 2.6, { pattern: 'swim', pose: 'push', size: .7 });
    for (const [x, z] of [[3.2, 1.6], [-7.4, 1.2]]) { const p = s.at(x, z); p.mat = 8; s.block(x, z, 1.2); p.tub(0, 0, 0, .9, .6, sand, { rx: Math.PI }); p.cone(0, .6, 0, .7, .4, sand); s.who(x + 1, z + .3, -1, { pattern: 'swim', size: .7, sit: 'floor', pose: 'hold' }, .0); }
    // Buried up to the neck
    { const p = s.at(8.2, 7.2, -.4); s.block(8.2, 7.2, 1.6, 2.8, -.4); p.sph(0, 0, 0, 1.3, sand, { h: .8, d: 2.2, mat: 8 }); s.on(p.on(0, -.05, .55), { lie: true, pattern: 'swim', specs: 'shades', size: .98 }); p.sph(0, .1, .3, 1.24, sand, { h: .7, d: 1.7, mat: 8 }); for (const k of [-.18, .18]) p.sph(k, .28, 1.22, .16, '#dca076', { h: .26 }); for (let i = 0; i < 3; i++) s.who(7 + i * 1.3, 9.6 - (i % 2) * .5, Math.PI + r.in(-.4, .4), { pattern: 'swim', size: .7, pose: ['cheer', 'point', 'up'][i], hop: i ? 0 : .2 }); }
    // Volleyball
    { const p = s.at(18, 3.4, .12); s.block(18, 3.4, 9, .4, .12); for (const k of [-4.4, 4.4]) p.bar([k, 0, 0], [k, 2.1, 0], .06, '#e23b32'); for (let i = 0; i < 3; i++) p.box(0, 1.2 + i * .36, 0, 8.8, .04, .03, '#ffffff'); for (let i = 0; i < 23; i++) p.box(-4.4 + i * .4, 1.2, 0, .03, .76, .03, '#ffffff'); p.sph(-.8, 3.1, .8, .5, '#ffffff'); for (const [x, z, a] of [[14.6, 5.6, 2.9], [18, 6.6, 3.1], [21.2, 5.2, 3.4], [15.4, .8, 0], [18.8, 1.2, .2], [21.6, 1.4, -.3]]) s.who(x, z, a, { pattern: 'swim', pose: r.pick(['up', 'cheer', 'up']), hop: .18, speed: 6 }); s.who(23.6, 3.4, -1.5, { pattern: 'stripe', top: '#ffffff', under: '#22242a', pose: 'point', hat: 'cap' }); }
    // Lifeguard, asleep
    { const p = s.at(11.6, -3.4, .1); s.block(11.6, -3.4, 2.2); for (const a of [-.8, .8]) for (const b of [-.7, .7]) p.bar([a * 1.2, 0, b * 1.2], [a, 2.2, b], .08, '#ffffff'); p.box(0, 2.1, 0, 2, .12, 1.8, '#e23b32'); p.box(0, 2.2, -.7, 1.8, 1, .1, '#e23b32'); P.parasol({ ...s, at: () => p.on(.8, 2.2, -.4), block() {} }, 0, 0, '#e23b32', '#ffffff', { w: 2 }); s.on(p.on(-.1, 2.45, 0, .2), { sit: true, pattern: 'plain', top: '#e23b32', shorts: true, legs: '#e23b32', pose: 'fold', specs: 'shades', hat: 'cap', hatCol: '#e23b32' }); p.sign('LIFEGUARD', 0, 1.5, .98, 1.7, .5, { bg: '#ffffff', ink: '#e23b32' }); }
    // Tug of war
    { const z = 12.8, p = s.at(-16, z); p.bar([-6.4, .8, 0], [6.4, .8, 0], .05, '#d9b98c'); p.box(0, .6, .05, .1, .34, .1, '#e23b32'); for (let i = 0; i < 5; i++) { s.who(-17.6 - i * 1.05, z + .1, 1.57, { pose: 'push', lean: -.3, wide: true, pattern: 'plain', top: '#e23b32', shorts: true, sway: .05 }); s.who(-14.4 + i * 1.05, z + .1, -1.57, { pose: 'push', lean: -.3, wide: true, pattern: 'plain', top: '#2f6fd0', shorts: true, sway: .05 }); } }
    // A conga line that has got out of hand
    for (let i = 0; i < 13; i++) { const a = i * .24; s.who(16 + Math.cos(a) * 7.4, 13.4 + Math.sin(a) * 4, Math.atan2(-Math.sin(a) * 7.4, Math.cos(a) * 4) + Math.PI, { pose: i ? 'push' : 'cheer', pattern: r.pick(['swim', 'spot', 'dress']), hat: i % 3 ? '' : 'party', sway: .14, speed: 6 }); }
    // A stranded whale with a very small audience
    { const p = s.at(-23.5, -1.6, .5); s.block(-23.5, -1.6, 4.4, 6.4, .5); p.put('big', 0, .9, 0, 3.2, 2.5, 5, '#4f7f9e'); p.put('big', 0, .55, .3, 2.9, 1.9, 4.5, '#e8f1f4'); p.put('big', 0, 1.15, -.1, 3.22, 2.2, 5, '#4f7f9e'); for (const k of [-1, 1]) { p.dot(k * 1.25, 1.05, 1.75, .2, '#15161a'); p.sph(k * 1.7, .4, .4, .5, '#4f7f9e', { h: .24, d: 1.5 }); p.sph(k * .8, 1.2, -3, .9, '#4f7f9e', { h: .24, d: .8 }); } p.bar([0, .9, -2], [0, 1.2, -3], .3, '#4f7f9e'); p.bar([0, 2.2, .7], [0, 3.1, .7], .06, '#bfe9f7'); for (const k of [-1, 1]) p.bar([0, 3.1, .7], [k * .5, 3.3, .7], .06, '#bfe9f7'); s.who(-20.2, .6, -1.6, { pose: 'hold', item: 'cup', size: .7, pattern: 'swim' }); s.who(-20.8, 2, -1.9, { pose: 'shock', mouth: 'oh', pattern: 'dress' }); s.who(-25.6, 3, 2.8, { pose: 'hold', item: 'box', pattern: 'swim' }); }
    // Towels, parasols and the people on them
    let n = 0; for (let i = 0; i < 900 && n < 44; i++) { const x = r.in(-29, 29), z = r.in(-4, 18.5); if (!s.kit.free(x, z, 1.35)) continue; const ry = r.in(-.35, .35), a = r.pick(['#e23b32', '#2f6fd0', '#f4c430', '#3f9e4d', '#e0619a', '#58a9a5', '#ffffff']), b = r.pick(['#ffffff', '#f4c430', '#24406e']), p = P.towel(s, x, z, ry, a, b); if (r.chance(.8)) s.on(p.on(0, .02, 0), r.chance(.6) ? { lie: true, ...swim() } : { sit: 'floor', ...swim(), pose: r.pick(['phone', 'hold', 'think', 'wave']) }); if (r.chance(.55)) P.parasol(s, x + 1.05, z - .5, r.pick(['#e23b32', '#2f6fd0', '#f4c430', '#58a9a5', '#e0619a']), '#ffffff', { tilt: r.in(-.12, .12) }); n++; }
    for (const [x, z] of [[-29.4, 7], [29, 9], [-29, 17.6], [28.6, -3.6]]) P.palm(s, x, z, 1.1);
    P.bunting(s, [-8, 19.6], [2.6, 19.6], 3); s.kit.at(24, 21.4).sign('NO SWIMMING\nBEFORE CAKE', 0, .9, 0, 3.2, 1.4, { bg: '#24406e', ink: '#ffffff' }); s.block(24, 21.4, 3.4, .6); s.at(24, 21.4).box(0, 0, -.1, .16, 1, .1, P.WOOD);
    s.crowd(420, { z0: -7, z1: 29, look: () => ({ ...s.wander(), ...(r.chance(.6) ? swim() : {}) }), where: (x, z) => z > shore(x) + .8 });
  },
};
