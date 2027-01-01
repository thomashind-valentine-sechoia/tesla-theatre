// The race itself: driving, bumping, shortcuts, weapons, laps and the computer's drivers. No drawing, so it can be tested on its own.
import { track, locate, height, progress } from './track.js';
// Scores out of five. small is how small the car is: 4 and up fits the small tunnel, 2 and up fits the medium one.
export const CARS = {
  cybertruck: { name: 'Cybertruck', off: 5, speed: 2, storage: 4, small: 1, auto: 3, good: 'Flies through mud and hills', bad: 'Too big for all but the largest tunnel' },
  roadster: { name: 'Roadster', off: 1, speed: 5, storage: 1, small: 4, auto: 0, fly: true, mud: .3, good: 'Flies for five seconds, and sticks to corners', bad: 'No Autopilot, one weapon, and hopeless on dirt' },
  model3: { name: 'Model 3', off: 2, speed: 3, storage: 2, small: 5, auto: 3, good: 'Fits the shortest tunnel', bad: 'Light, so it gets shoved around' },
  models: { name: 'Model S', off: 2, speed: 4, storage: 2, small: 2, auto: 5, good: 'Autopilot is ready again soonest', bad: 'Slow in mud, few weapons' },
  modelx: { name: 'Model X', off: 3, speed: 3, storage: 5, small: 1, auto: 3, good: 'Carries five weapons', bad: 'Too big for all but the largest tunnel' },
  modely: { name: 'Model Y', off: 3, speed: 3, storage: 3, small: 3, auto: 3, good: 'Good at everything', bad: 'Best at nothing' },
  cybercab: { name: 'Cybercab', off: 1, speed: 3, storage: 1, small: 5, auto: 5, good: 'Tiny, with quick Autopilot. Steers by joystick', bad: 'One weapon, and stuck in mud' },
};
export const SKILLS = { off: 'Off-road', speed: 'Speed', storage: 'Storage', small: 'Small size', auto: 'Autonomy' };
export const ITEMS = { bolt: 'Shock bolt', slick: 'Ice slick', horn: 'Horn blast', sentry: 'Sentry Mode', charge: 'Supercharge' };
export const LAPS = [2, 3, 5], RIVALS = { none: 'None', easy: 'Easy', hard: 'Hard' }, GRID = 6, TOP = 44, MPH = 3.6, PILOT = 5, RECHARGE = [0, 48, 40, 32, 24, 15], FLY = 5, HIGH = 4.4, FLIP = .8;
export const recharge = car => (CARS[car].fly ? 20 : RECHARGE[CARS[car].auto]), helper = c => (CARS[c.car].fly ? c.fly : c.pilot);   // the Roadster flies where the others have Autopilot
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = a => Math.atan2(Math.sin(a), Math.cos(a)), MUD = [0, .5, .58, .7, .82, .97];

// Tesla's six paints. The Cybertruck only comes in steel, and the Cybercab in gold. SEATS: each player's own colour for their name, map dot and place.
export const PAINTS = { red: ['Ultra Red', '#9a101a'], blue: ['Deep Blue', '#0d3177'], white: ['Pearl White', '#f1f2f2'], black: ['Diamond Black', '#0b0c0f'], silver: ['Quicksilver', '#a4a9ad'], grey: ['Stealth Grey', '#4b5056'] };
export const ONLY = { cybertruck: 'steel', cybercab: 'gold' }, SEATS = ['#f0483e', '#ffb81f', '#37b34a', '#8d5cf0'], paintOf = p => ONLY[p.car] ?? p.color;
export function newRace({ people, id, laps, rivals, rnd = Math.random }) {
  const T = track(id), cars = people.map(p => ({ pid: p.pid, name: p.name, car: p.car, color: paintOf(p), seat: p.seat, bot: false }));
  if (rivals !== 'none') for (let k = 0; cars.length < GRID; k++) cars.push({ pid: 'bot' + k, name: `Robotaxi ${k + 1}`, car: 'cybercab', color: 'gold', seat: 4, bot: true });
  const order = cars.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  cars.forEach((c, i) => {
    const g = order.indexOf(i), back = 7 + g * 5.5, j = Math.floor((T.len - back) / T.ds) % T.N, d = (g % 2 ? 1 : -1) * T.half * .42;
    Object.assign(c, { path: 0, x: T.x[j] - T.tz[j] * d, z: T.z[j] + T.tx[j] * d, yaw: Math.atan2(T.tx[j], T.tz[j]), v: 0, side: 0, y: T.y[j] + d * T.bank[j], vy: 0, air: false, at: { i: j, f: 0, d }, done: -(T.N - j) * T.ds, steer: 0, gas: false, brake: false, drift: 0, charge: 0, boost: 0, lap: 0, laps: [], lapAt: 0, time: null, place: g + 1, stuck: 0, auto: 0, early: 0, lane: d * .8, skill: rnd(), items: [], pilot: 0, fly: 0, flip: 0, flips: 0, power: 1, spin: 0, safe: 0, shield: 0, ice: 0, fall: 0, plan: {}, trigger: 3 + rnd() * 5, tight: 0 });
  });
  const G = { id, laps, rivals, cars, t: -4.2, phase: 'grid', clock: 0, ends: null, rnd, shots: [], slicks: [], boxes: T.boxes.map(() => 0), nextId: 1 }; place(G); return G;
}
const fits = (c, w) => CARS[c.car].small >= w.need;
// The spot so many metres ahead, following whichever way this car means to go at each fork.
export function ahead(T, c, m) {
  let P = T.paths[c.path], i = c.at.i, n = Math.round(m / P.ds); if (!P.main) { if (i + n < P.N) return { P, i: i + n }; n -= P.N - 1 - i; P = T; return { P: T, i: (T.paths[c.path].to + n) % T.N }; }
  for (const f of T.forks) { const w = c.plan[f.kind] && T.paths[c.plan[f.kind]]; if (!w) continue; const to = (f.a - i + T.N) % T.N, by = T.N - to; if (by < 40) return by + n < w.N ? { P: w, i: by + n } : { P: T, i: (f.b + by + n - w.N) % T.N }; if (to < 160 && n > to) return n - to < w.N ? { P: w, i: n - to } : { P: T, i: (f.b + n - to - w.N) % T.N }; }
  return { P: T, i: (i + n) % T.N };
}
function choose(G, T, c) {                        // the computer's pick at each fork, made well before it gets there
  for (const f of T.forks) { const to = (f.a - c.at.i + T.N) % T.N; if (c.path || to > 70 || to < 25) continue; if (c.picked === f.kind + c.lap) continue; c.picked = f.kind + c.lap; const ok = f.ways.filter(w => fits(c, w)); let w = null;
    if (c.bot || c.time !== null) { const nerve = G.rivals === 'hard' ? .75 : .4; if (f.kind === 'bridge') { if (c.power >= 1 && G.rnd() < nerve) w = ok[0]; } else if (G.rnd() < nerve + .1) w = ok[Math.floor(G.rnd() * ok.length)]; } c.plan[f.kind] = w ? w.id : 0; }
}
function think(G, T, c, dt) {                     // the computer's hands: looks ahead, picks a lane, slows for bends
  choose(G, T, c); const hard = G.rivals === 'hard' || !c.bot, v = Math.abs(c.v), q = ahead(T, c, 7 + v * .42), { P, i } = q, room = P.half - 1.2; let want = clamp(c.lane, -room, room);
  if (G.rnd() < dt * .5) c.lane = (G.rnd() * 2 - 1) * T.half * .62;
  const far = ahead(T, c, 14 + v * .84), bend = far.P.k[far.i]; if (P.main && Math.abs(bend) > .012) want = want * .4 + Math.sign(bend) * T.half * .5;
  if (P.main) for (const o of G.cars) if (o !== c) { const lead = o.done - c.done, gap = o.at.d - c.at.d; if (lead > 0 && lead < 14 && o.path === c.path && Math.abs(gap) < 2.6 && o.v < c.v + 2) want = clamp(c.at.d - (Math.sign(gap) || 1) * 3.6, -room, room); }
  if (P.kind === 'bridge') want = 0; else if (!P.main) want *= .5;
  const tx = P.x[i] - P.tz[i] * want, tz = P.z[i] + P.tx[i] * want, off = turn(Math.atan2(tx - c.x, tz - c.z) - c.yaw);
  let most = 99; for (let a = 6; a < 66; a += 5) { const s = ahead(T, c, a), k = Math.abs(s.P.k[s.i]); most = Math.min(most, Math.sqrt((hard ? 40 : 29) / Math.max(k, .001) + a * 24)); }
  if (c.bot && c.power >= 1 && c.pilot <= 0 && P.kind === 'bridge') engage(G, c, []);
  if (c.bot && c.items.length && c.time === null && (c.trigger -= dt) < 0) { c.trigger = 4 + G.rnd() * (hard ? 5 : 11); c.fire = true; }
  return { steer: clamp(-off * 2.6, -1, 1), gas: v < most, brake: v > most + 2.5 };
}

export function step(G, dt, inputs) {             // inputs[i]: { steer, gas, brake, power } or null when that phone has gone quiet
  const T = track(G.id), ev = [], was = G.t; G.t += dt;
  if (G.phase === 'grid') { for (const n of [3, 2, 1]) if (was < -n && G.t >= -n) ev.push({ e: 'count', n }); if (G.t >= 0) { G.phase = 'race'; ev.push({ e: 'go' }); } }
  else if (G.phase === 'race') G.clock += dt;
  G.cars.forEach((c, i) => { drive(G, T, c, i, dt, inputs[i], ev); if (c.fire) { c.fire = false; use(G, i, ev); } }); bump(G, T, ev); arms(G, T, dt, ev); place(G);
  if (G.phase === 'race') {
    const left = G.cars.filter(c => !c.bot && c.time === null); if (!left.length && G.ends === null) G.ends = G.clock + 3.5;
    if (G.ends !== null && G.clock >= G.ends) { G.phase = 'over'; ev.push({ e: 'over' }); }
  }
  return ev;
}
export function engage(G, c, ev = []) {           // Autopilot: five seconds of perfect driving. In the Roadster: five seconds of flying, and a flip for each press after that
  if (CARS[c.car].fly) {
    if (G.phase !== 'race' || c.time !== null || c.fall > 0 || c.spin > 0) return false; const i = G.cars.indexOf(c);
    if (c.fly > 0) { if (c.fly < .25) return false; if (c.flip > 0 || c.fly > FLY - .45) { c.next = true; return false; } c.next = false; c.flip = FLIP; c.way = Math.abs(c.steer) > .3 ? { roll: Math.sign(c.steer) } : { pitch: c.brake ? -1 : 1 }; ev.push({ e: 'flip', i }); return true; }
    if (c.power < 1) return false; Object.assign(c, { fly: FLY, power: 0, flips: 0, drift: 0, charge: 0, air: true, next: false }); ev.push({ e: 'fly', i }); return true;
  }
  if (G.phase !== 'race' || c.power < 1 || c.pilot > 0 || c.time !== null) return false; const T = track(G.id); c.pilot = PILOT; c.power = 0;
  for (const f of T.forks) if ((f.a - c.at.i + T.N) % T.N > 2) { const ok = f.ways.filter(w => fits(c, w)); c.plan[f.kind] = ok.length ? ok.reduce((a, b) => a.len < b.len ? a : b).id : 0; } ev.push({ e: 'pilot', i: G.cars.indexOf(c) }); return true;
}
function drive(G, T, c, i, dt, inp, ev) {
  const racing = G.phase !== 'grid', S = CARS[c.car]; let a = inp, helped = c.bot || c.time !== null;
  if (!helped && !a) { c.auto = Math.min(1, c.auto + dt); if (c.auto >= 1) helped = true; else a = { steer: 0, gas: false, brake: false }; } else if (!c.bot && a) c.auto = 0;
  if (!racing) {                                  // pressing go in the last beat before the lights gives a quick start
    if (a?.gas && !c.held) c.early = G.t; c.held = !!a?.gas; c.gas = c.held; c.steer += ((a?.steer || 0) - c.steer) * Math.min(1, dt * 10); if (c.bot) c.early = G.rnd() < .3 ? -.4 : -2; return;
  }
  if (!c.off) { c.off = true; if ((c.held || c.bot) && c.early > -1.05) { c.boost = 1.1; ev.push({ e: 'start', i }); } }
  for (const k of ['safe', 'shield', 'ice', 'tight']) c[k] = Math.max(0, c[k] - dt);
  if (c.fall > 0) { c.fall -= dt; c.vy -= 22 * dt; c.y += c.vy * dt; c.x += Math.sin(c.yaw) * c.v * dt * .6; c.z += Math.cos(c.yaw) * c.v * dt * .6; if (c.fall <= 0) { reset(T, c, true); ev.push({ e: 'reset', i }); } return; }
  const pilot = c.pilot > 0; if (pilot) { c.pilot -= dt; if (c.pilot <= 0) { c.pilot = 0; for (const f of T.forks) c.plan[f.kind] = 0; } } else if (c.power < 1 && !c.fly) { c.power = Math.min(1, c.power + dt / recharge(c.car)); if (c.power >= 1 && !c.bot) ev.push({ e: 'ready', i }); }
  if (c.fly > 0) c.fly = Math.max(0, c.time !== null ? 0 : c.fly - dt); if (c.flip > 0) { c.flip = Math.max(0, c.flip - dt); if (!c.flip) c.flips++; }
  if (c.next && c.fly > 0 && !c.flip && c.fly <= FLY - .45) engage(G, c, ev);      // an early tap counts as soon as it can
  const flying = c.fly > 0, loose = c.air && !flying;
  if (helped || pilot) a = think(G, T, c, dt);
  if (c.spin > 0) { c.spin -= dt; a = { steer: 0, gas: false, brake: false }; c.v *= Math.exp(-dt * 1.5); }
  c.steer += (clamp(a.steer, -1, 1) - c.steer) * Math.min(1, dt * (c.ice > 0 ? 3 : 15)); c.gas = !!a.gas; c.brake = !!a.brake;
  let P = T.paths[c.path]; const here = c.at, wide = Math.abs(here.d) > P.half + .6 && P.main, mud = !!P.mud[here.i], sp = Math.abs(c.v), along = Math.atan2(P.tx[here.i], P.tz[here.i]);
  // Drifting: both pedals in a bend. Let go of the brake to spend the charge.
  if (!c.drift && c.gas && c.brake && !pilot && Math.abs(c.steer) > .22 && c.v > 15 && !c.air) { c.drift = Math.sign(c.steer); c.charge = 0; ev.push({ e: 'drift', i }); }
  if (c.drift) {
    c.charge = Math.min(1, c.charge + dt * (.35 + .5 * Math.abs(c.steer)));
    if (!c.brake || !c.gas || c.v < 10) { if (c.gas && c.charge > .32) { c.boost = Math.max(c.boost, .5 + c.charge * 1.1); ev.push({ e: 'boost', i }); } c.drift = 0; c.charge = 0; }
  }
  const lead = G.cars.reduce((m, o) => Math.max(m, o.done), -1e9), trail = clamp((lead - c.done) / 160, 0, 1), human = !c.bot && !helped && !pilot;
  let top = TOP * (.895 + S.speed * .035) * (c.bot ? (G.rivals === 'hard' ? .98 : .85) + c.skill * .035 + trail * .05 : 1 + trail * .045); if (c.time !== null) top *= .6; if (a.power !== undefined && !pilot && !helped) top *= clamp(a.power, .15, 1);
  if (c.bot) { const l = Math.max(...G.cars.filter(o => !o.bot).map(o => o.done), -1e9); if (c.done > l + 60) top *= .93; }
  if (flying) top *= .78; const rough = (wide || mud) && !(S.fly && c.air), bog = S.mud ?? MUD[S.off], heavy = c.boost > 0 ? .5 + bog / 2 : 1; if (rough && c.boost <= 0) top *= bog * (wide && !mud ? .92 : 1); else if (rough) top *= heavy; if (c.boost > 0) { top *= 1.3; c.boost -= dt; }
  let force = 0; const pull = 15 + S.speed * 1.5;
  if (c.boost > 0) force = 34; else if (c.brake && !c.drift) force = c.v > .5 ? (S.fly ? -48 : -38) : c.gas ? 0 : -13; else if (c.gas) force = pull * (1 - .55 * clamp(c.v / TOP, 0, 1)); else force = -Math.sign(c.v) * Math.min(7, sp / dt);
  if (c.v > top) force = Math.min(force, 0) - Math.min((c.v - top) * 2.2, rough ? 40 : 14); if (loose) force *= .15;
  c.v = clamp(c.v + force * dt, -11, 62); if (c.v > top && force > 0) c.v = Math.max(top, c.v - force * dt);
  // Steering: quick at low speed, steadier when fast, with a light hand on the wheel keeping it pointed along the road.
  const back = c.v < -.3 ? -1 : 1, grip = clamp(sp / 6, 0, 1), rate = (S.fly ? 2.15 - .9 * clamp(sp / TOP, 0, 1) : 2.05 - 1.17 * clamp(sp / TOP, 0, 1)) * grip * (c.drift ? 1.18 : c.brake && !c.gas ? 1.12 : 1);
  let yaw = -c.steer * rate * back; if (c.drift) yaw = -(c.drift * .62 + c.steer * .62) * rate;
  if (human && back > 0 && !c.drift && !c.spin) { const near = P.main ? T.forks.some(f => ((c.at.i - f.a + 14 + T.N) % T.N) < 40) : P.kind !== 'bridge' && c.at.i < (P.tunnel?.[0] ?? 0), q = P.main ? (here.i + Math.round((4 + sp * .28) / P.ds)) % P.N : Math.min(P.N - 1, here.i + Math.round((4 + sp * .28) / P.ds)), aim = turn(Math.atan2(P.tx[q], P.tz[q]) - c.yaw); if (Math.abs(aim) < 1.2) yaw += clamp(aim, -.5, .5) * (near ? .5 : P.kind === 'bridge' ? 2.4 : 1.7) * grip * (1 - .45 * Math.abs(c.steer)); if (P.kind === 'bridge') yaw += clamp(here.d, -1, 1) * .22 * grip; }
  if (loose || c.spin > 0) yaw *= .35; c.yaw = turn(c.yaw + yaw * dt);
  c.side += -yaw * c.v * dt * (c.drift ? -.55 : c.ice > 0 ? -.75 : -.16); c.side *= Math.exp(-dt * (loose ? .4 : S.fly && !c.ice && !c.drift ? 14 : c.ice > 0 ? 1.1 : c.drift ? 2.6 : rough ? 4 : 8));
  const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); c.x += (fx * c.v - fz * c.side) * dt; c.z += (fz * c.v + fx * c.side) * dt;
  if (pilot && !c.air) {                          // on rails, or as good as
    const q = ahead(T, c, 1), n = ahead(T, c, 3 + sp * .1), k = Math.min(1, dt * 5), want = q.P.main ? clamp(c.at.d, -q.P.half * .5, q.P.half * .5) : 0; const e = locate(q.P, c.x, c.z, q.i, 6), m = (want - e.d) * k; c.x += -q.P.tz[e.i] * m; c.z += q.P.tx[e.i] * m; c.yaw = turn(c.yaw + clamp(turn(Math.atan2(n.P.tx[n.i], n.P.tz[n.i]) - c.yaw), -.5, .5) * Math.min(1, dt * 6)); c.side *= .9; }

  // ---- Which way it's on, and what stops it at the edges ----
  const before = progress(P, here.i, here.f), old = c.path; let at = locate(P, c.x, c.z, here.i), best = Math.abs(at.d) / P.edge - .08;
  const consider = (Q, hint) => { const q = locate(Q, c.x, c.z, hint, 14); if (!Q.main && ((q.i === 0 && q.f < 0) || (q.i === Q.N - 1 && q.f > 0))) return; const r = Math.abs(q.d) / Q.edge; if (r < best && r < 1) { best = r; at = q; P = Q; c.path = T.paths.indexOf(Q); } };
  const on = T.paths[old]; for (const f of T.forks) {
    if (on.main) { const s = (here.i - f.a + T.N) % T.N, e = (here.i - f.b + 45 + T.N) % T.N; for (const w of f.ways) { if (!fits(c, w)) { if (s < 34 && !w.join[Math.min(w.N - 1, s)] && Math.sign(at.d) === f.side && Math.abs(at.d) > on.edge - 1.6 && human) { if (c.tight <= 0) ev.push({ e: 'tight', i }); c.tight = 3; } continue; } if (s < 55) consider(w, s); else if (e < 60) consider(w, w.N - 45 + e); } }
    else if (on.fork === f) { const l = on.N - 1 - here.i; if (here.i < 50) consider(T, f.a + here.i); if (l < 50) consider(T, f.b - l); for (const w of f.ways) if (w !== on && fits(c, w)) { if (here.i < 45) consider(w, here.i); if (l < 45) consider(w, w.N - 1 - l); } if (P === on && here.i >= on.N - 2) { P = T; c.path = 0; at = locate(T, c.x, c.z, f.b, 12); } if (P === on && here.i <= 0 && at.f < 0) { P = T; c.path = 0; at = locate(T, c.x, c.z, f.a, 12); } }
  }
  const lim = P.edge - (P.main ? 1.05 : P.kind === 'bridge' ? 0 : .95);
  if (Math.abs(at.d) > lim) {
    if (P.kind === 'bridge' && !P.join[at.i] && !flying) { c.fall = 1.15; c.vy = 1; c.air = false; c.at = at; c.back = c.done; ev.push({ e: 'fall', i }); return; }
    const s = Math.sign(at.d), over = Math.abs(at.d) - lim, nx = -P.tz[at.i] * s, nz = P.tx[at.i] * s; c.x -= nx * over; c.z -= nz * over; const hit = (fx * c.v - fz * c.side) * nx + (fz * c.v + fx * c.side) * nz;
    if (hit > 0) { const lean = turn(Math.atan2(P.tx[at.i], P.tz[at.i]) - c.yaw), fwd = Math.abs(lean) < Math.PI / 2; c.v *= 1 - clamp(hit / 60, .01, .55); if (fwd) c.yaw = turn(c.yaw + lean * clamp(hit * .035, .04, .6)); else if (hit > 4) c.v *= -.3; c.side = -s * Math.min(4, hit * .35); if (c.drift) { c.drift = 0; c.charge = 0; } if (hit > 3) ev.push({ e: 'wall', i, hit, x: c.x + nx, z: c.z + nz, y: c.y }); }
    at = locate(P, c.x, c.z, at.i); at.d = clamp(at.d, -lim, lim);
  }
  let moved = progress(P, at.i, at.f) - before; if (moved > T.len / 2) moved -= T.len; if (moved < -T.len / 2) moved += T.len; c.done += moved; c.at = at;
  const g = height(P, at), climb = c.v * Math.cos(turn(along - c.yaw)) * P.slope[at.i];
  if (flying) {                                   // thrusters hold it above the road, and keep it under a tunnel's roof
    const n = Math.round(16 / P.ds), low = P.under && (P.under[at.i] || P.under[P.main ? (at.i + n) % P.N : Math.min(P.N - 1, at.i + n)]), want = g + (low ? Math.min(HIGH, (P.main ? T.ceil : P.ceil) - 2.3) : HIGH); c.vy = clamp((want - c.y) * 3.4, -12, 9) + climb; c.y = Math.max(g, c.y + c.vy * dt); c.air = true;
  } else if (c.air || c.y > g + .4) { c.vy -= 26 * dt; if (S.fly) c.vy = Math.max(c.vy, climb - 10); c.y += c.vy * dt; if (c.y <= g) { if (c.air && c.vy < climb - 5) ev.push({ e: 'land', i, hit: climb - c.vy }); c.y = g; c.vy = climb; c.air = false; } else c.air = c.y > g + .12; }
  else { const next = c.vy - 26 * dt; if (climb < next - .1 && sp > 20 && c.path === old && !S.fly) { c.vy = next; c.y += next * dt; c.air = c.y > g + .12; } else { c.y += (g - c.y) * Math.min(1, dt * 30); if (c.y < g - .15) c.y = g - .15; c.vy = climb; } }
  if (c.flips && !c.air && !flying) { c.boost = Math.max(c.boost, .4 * Math.min(3, c.flips)); ev.push({ e: 'stunt', i, n: c.flips }); c.flips = 0; }
  if (P.main) for (const [n, p] of T.boosts.entries()) { const a = (at.i - p.i + T.N) % T.N; if (a < 5 && Math.abs(at.d - p.d) < 2.7 && !c.air && c.v > 3) { if (c.pad !== n) { c.pad = n; ev.push({ e: 'pad', i }); } c.boost = Math.max(c.boost, 1.15); } else if (c.pad === n && a > 8) c.pad = null; }
  c.offroad = rough && !c.air; c.mud = mud; c.wrong = human && Math.cos(turn(along - c.yaw)) < -.35 && sp > 3;
  // Parked against something and going nowhere: put it back in the middle of the road.
  c.stuck = (c.gas || helped || pilot) && !c.spin && sp < 2.5 ? c.stuck + dt : c.wrong ? c.stuck + dt * .6 : Math.max(0, c.stuck - dt * 2); if (c.stuck > 2.4) { reset(T, c); ev.push({ e: 'reset', i }); }
  if (c.time === null) {
    const lap = Math.floor(c.done / T.len); if (lap > c.lap - 1 && c.done > 0) {
      if (c.lap > 0) { const t = G.clock - c.lapAt; c.laps.push(t); ev.push({ e: 'lap', i, lap: lap + 1, t }); } c.lapAt = G.clock; c.lap = lap + 1; c.picked = '';
      if (lap >= G.laps) { c.time = G.clock; c.lap = G.laps; c.items = []; c.pilot = 0; c.fly = 0; ev.push({ e: 'finish', i, place: 1 + G.cars.filter(o => o !== c && o.time !== null).length }); if (!c.bot && G.ends === null) G.ends = G.clock + 30; if (!G.cars.some(o => !o.bot && o.time === null)) G.ends = Math.min(G.ends ?? 1e9, G.clock + 4); }
    }
  }
}
// Back in the middle of the road. After a fall it's the start of the bridge, or the main road for a second try.
export function reset(T, c, fell) {
  let P = T.paths[c.path], i = c.at.i; if (fell && !P.main) { const s = progress(P, i, 0); i = P.from - 4; P = T; c.path = 0; c.done += progress(T, i) - s; c.plan.bridge = 0; }
  const d = clamp(c.at.d, -P.half * .5, P.half * .5) * (fell ? 0 : 1); i = (i + P.N) % P.N; Object.assign(c, { x: P.x[i] - P.tz[i] * d, z: P.z[i] + P.tx[i] * d, yaw: Math.atan2(P.tx[i], P.tz[i]), v: 6, side: 0, vy: 0, air: false, fly: 0, flip: 0, flips: 0, stuck: 0, drift: 0, charge: 0, fall: 0, spin: 0, safe: Math.max(c.safe, 1.5), at: { i, f: 0, d } }); c.y = height(P, c.at);
}

// ---- Weapons ----
const LUCK = { front: ['slick', 'slick', 'sentry', 'horn', 'bolt'], back: ['bolt', 'bolt', 'charge', 'charge', 'horn', 'sentry'] };
export function use(G, i, ev = []) {              // the oldest weapon goes first
  const c = G.cars[i]; if (G.phase !== 'race' || !c.items.length || c.time !== null || c.fall > 0 || c.spin > 0) return false; const k = c.items.shift(), T = track(G.id); ev.push({ e: 'use', i, k });
  if (k === 'bolt') { const rest = G.cars.filter(o => o !== c && o.time === null && o.done > c.done && o.done < c.done + 170).sort((a, b) => a.done - b.done), t = rest[0]; G.shots.push({ id: G.nextId++, by: i, to: t ? G.cars.indexOf(t) : -1, path: c.path, s: c.at.i + 2, d: c.at.d, life: 3.2, x: c.x, y: c.y, z: c.z, yaw: c.yaw }); }
  if (k === 'slick') { const P = T.paths[c.path], j = P.main ? (c.at.i - 3 + P.N) % P.N : Math.max(0, c.at.i - 3); G.slicks.push({ id: G.nextId++, by: i, path: c.path, i: j, d: c.at.d, life: 28, age: 0 }); if (G.slicks.length > 14) G.slicks.shift(); }
  if (k === 'sentry') c.shield = 9; if (k === 'charge') c.boost = Math.max(c.boost, 2.2);
  if (k === 'horn') for (const o of G.cars) { const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz); if (o === c || d > 17 || Math.abs(o.y - c.y) > 6 || o.time !== null) continue; if (blocked(G, o, ev)) continue; const push = 10 * (1 - d / 24); o.side = clamp(o.side + (-Math.cos(o.yaw) * dx + Math.sin(o.yaw) * dz) / (d || 1) * push, -11, 11); o.v *= .62; o.ice = Math.max(o.ice, .9); ev.push({ e: 'hit', i: G.cars.indexOf(o), by: i, k }); }
  return true;
}
function blocked(G, o, ev) { if (o.safe > 0) return true; if (o.shield > 0) { o.shield = 0; o.safe = .8; ev.push({ e: 'saved', i: G.cars.indexOf(o) }); return true; } return false; }
function spin(G, o, by, k, ev) { if (o.time !== null || o.fall > 0 || blocked(G, o, ev)) return; const lightly = o.pilot > 0; o.spin = lightly ? .5 : 1.15; o.safe = o.spin + 1.8; o.drift = 0; o.boost = 0; ev.push({ e: 'hit', i: G.cars.indexOf(o), by, k }); }
function arms(G, T, dt, ev) {
  if (G.phase !== 'race') return;
  G.boxes.forEach((t, n) => { if (t > 0) { G.boxes[n] = t - dt; return; } const b = T.boxes[n]; for (const [i, c] of G.cars.entries()) { if (c.path !== b.p || c.time !== null || c.fall > 0 || Math.abs(c.at.i - b.i) > 1 || Math.abs(c.at.d - b.d) > 1.9 || c.y > T.paths[b.p].y[b.i] + 2.6) continue; const room = CARS[c.car].storage - c.items.length; G.boxes[n] = 3.5; const got = Math.min(room, CARS[c.car].storage >= 4 ? 2 : 1); for (let k = 0; k < got; k++) { const l = c.place <= Math.max(1, G.cars.length / 3) ? LUCK.front : LUCK.back; c.items.push(l[Math.floor(G.rnd() * l.length)]); } ev.push({ e: 'box', i, n, got }); break; } });
  for (const s of G.shots) {
    s.life -= dt; const P = T.paths[s.path], t = G.cars[s.to]; let go = 92 * dt; s.s += go / P.ds; if (t && (t.time !== null || t.fall > 0)) s.to = -1;
    if (P.main) { for (const f of T.forks) if (t && t.path && T.paths[t.path].fork === f && s.s >= f.a && s.s - go / P.ds < f.a + 1) { s.path = t.path; s.s -= f.a; } s.s %= T.N; } else if (s.s >= P.N - 1) { s.s = P.to + s.s - P.N + 1; s.path = 0; }
    const Q = T.paths[s.path], i = Math.floor(s.s) % Q.N, j = Q.main ? (i + 1) % Q.N : Math.min(Q.N - 1, i + 1), f = s.s % 1; if (t && t.path === s.path) s.d += (t.at.d - s.d) * Math.min(1, dt * 7); s.d = clamp(s.d, -Q.half, Q.half);
    s.x = Q.x[i] + (Q.x[j] - Q.x[i]) * f - Q.tz[i] * s.d; s.z = Q.z[i] + (Q.z[j] - Q.z[i]) * f + Q.tx[i] * s.d; s.y = Q.y[i] + (Q.y[j] - Q.y[i]) * f + s.d * Q.bank[i] + .8; s.yaw = Math.atan2(Q.tx[i], Q.tz[i]);
    for (const [n, c] of G.cars.entries()) if (n !== s.by && c.path === s.path && c.time === null && Math.abs(c.x - s.x) + Math.abs(c.z - s.z) < 3.6 && Math.abs(c.y - s.y) < 3) { spin(G, c, s.by, 'bolt', ev); s.life = 0; ev.push({ e: 'zap', x: s.x, y: s.y, z: s.z }); break; }
  } G.shots = G.shots.filter(s => s.life > 0);
  for (const s of G.slicks) { s.life -= dt; s.age += dt; const P = T.paths[s.path], x = P.x[s.i] - P.tz[s.i] * s.d, z = P.z[s.i] + P.tx[s.i] * s.d; for (const [n, c] of G.cars.entries()) if ((n !== s.by || s.age > 1.5) && c.path === s.path && !c.air && c.time === null && Math.hypot(c.x - x, c.z - z) < 2.7 && c.safe <= 0) { spin(G, c, s.by, 'slick', ev); s.life = 0; break; } } G.slicks = G.slicks.filter(s => s.life > 0);
}
function bump(G, T, ev) {
  const L = G.cars; if (G.phase === 'grid') return;
  for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) {
    const p = L[a], q = L[b], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d > 4 || Math.abs(p.y - q.y) > 1.6 || p.fall > 0 || q.fall > 0) continue;
    // Cars are longer than they are wide, so the gap they need depends on where they touch.
    const n = d < 1e-3 ? [1, 0] : [dx / d, dz / d], reach = c => { const f = Math.abs(Math.sin(c.yaw) * n[0] + Math.cos(c.yaw) * n[1]); return 1.05 + f * f * .95; }, need = reach(p) + reach(q); if (d >= need) continue;
    const mp = 7 - CARS[p.car].small, mq = 7 - CARS[q.car].small, sp = mq / (mp + mq), sq = mp / (mp + mq), push = need - d; for (const [c, s] of [[p, -sp], [q, sq]]) if (!c.pilot) { c.x += n[0] * push * s; c.z += n[1] * push * s; }
    const vel = c => [Math.sin(c.yaw) * c.v - Math.cos(c.yaw) * c.side, Math.cos(c.yaw) * c.v + Math.sin(c.yaw) * c.side], u = vel(p), w = vel(q), rel = (u[0] - w[0]) * n[0] + (u[1] - w[1]) * n[1]; if (rel <= 0) continue;
    const j = rel * 1.24; for (const [c, s, o] of [[p, -sp, u], [q, sq, w]]) { if (c.pilot) continue; const x = o[0] + n[0] * j * s, z = o[1] + n[1] * j * s; c.v = Math.sin(c.yaw) * x + Math.cos(c.yaw) * z; c.side = clamp(-Math.cos(c.yaw) * x + Math.sin(c.yaw) * z, -9, 9); }
    if (rel > 2.5) ev.push({ e: 'bump', i: a, j: b, hit: rel, x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: (p.z + q.z) / 2 });
  }
}
export function ranking(G) { return G.cars.map((_, i) => i).sort((a, b) => { const p = G.cars[a], q = G.cars[b]; return p.time !== null || q.time !== null ? (p.time ?? 1e9) - (q.time ?? 1e9) || q.done - p.done : q.done - p.done; }); }
function place(G) { ranking(G).forEach((i, n) => { G.cars[i].place = n + 1; }); }
