// The dealer: Tesla's Optimus, in a bow tie. Built from simple turned shapes; the arms are solved from wherever the hands need to be.
import * as T from '../verba/vendor/three.js';
const V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0), PI = Math.PI, lathe = (pts, n = 40, a = PI, l = PI * 2) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), n, a, l);
const smooth = (pts, n) => new T.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0))).getPoints(n).map(p => [Math.max(0, p.x), p.y]);
const pill = (r0, r1, l) => { const p = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * PI / 2; p.push([Math.sin(a) * r0, -Math.cos(a) * r0]); } for (let i = 0; i <= 8; i++) { const a = i / 8 * PI / 2; p.push([Math.cos(a) * r1, l + Math.sin(a) * r1]); } return lathe(p, 24); };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
// Where a height falls on a turned shape: its radius, and how far along the picture wrapped round it.
const along = (prof, y) => { let i = 0; while (i < prof.length - 2 && prof[i + 1][1] < y) i++; const [a, b] = [prof[i], prof[i + 1]], t = Math.max(0, Math.min(1, (y - a[1]) / (b[1] - a[1] || 1))); return { r: a[0] + (b[0] - a[0]) * t, v: (i + t) / (prof.length - 1) }; };

export function makeDealer() {
  const white = new T.MeshPhysicalMaterial({ color: '#e9e7e2', roughness: .42, clearcoat: .35, clearcoatRoughness: .3 }), dark = new T.MeshStandardMaterial({ color: '#191a1e', roughness: .55, metalness: .25 }), steel = new T.MeshStandardMaterial({ color: '#4a4c53', metalness: .9, roughness: .32 }), band = new T.MeshStandardMaterial({ color: '#9c1f38', roughness: .55 });
  const me = new T.Group(), head = new T.Group(), body = new T.Group(), add = (g, geo, mat, x = 0, y = 0, z = 0, sh = true) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sh; m.receiveShadow = true; g.add(m); return m; };

  // ---- Head: a long black helmet. Glass in front, matt behind, and a line of light where they meet. ----
  const egg = smooth([[0, -1.1], [.34, -1.05], [.58, -.82], [.74, -.42], [.83, .08], [.83, .5], [.68, .92], [.4, 1.16], [0, 1.24]], 60), EDGE = 1.62, DEEP = 1.2;
  const seam = a => { const t = Math.min(1, Math.abs(a) / EDGE); return -.86 + .2 * t + 1.12 * t ** 3.4; };      // the height of the line, going round from the chin
  const [hc, hk] = canvas(1024, 512); { hk.fillStyle = 'rgb(20,150,0)'; hk.fillRect(0, 0, 1024, 512); hk.fillStyle = 'rgb(255,18,0)'; hk.beginPath(); for (let i = 0; i <= 80; i++) { const a = -EDGE + i / 40 * EDGE; hk.lineTo(512 + a / (PI * 2) * 1024, 512 * (1 - along(egg, seam(a)).v)); } hk.lineTo(512 + 340, 0); hk.lineTo(512 - 340, 0); hk.closePath(); hk.fill(); }
  const skin = new T.CanvasTexture(hc), shell = add(head, lathe(egg, 64, PI), new T.MeshPhysicalMaterial({ color: '#08080a', roughness: 1, roughnessMap: skin, clearcoat: 1, clearcoatMap: skin, clearcoatRoughness: .04, envMapIntensity: 1.7 })); shell.scale.z = DEEP;
  const pts = []; for (let i = 0; i <= 56; i++) { const a = (i / 28 - 1) * EDGE, y = seam(a), r = along(egg, y).r * 1.004; pts.push(V(Math.sin(a) * r, y, Math.cos(a) * r * DEEP)); }
  const COOL = new T.Color('#dff1ff'), glow = new T.MeshBasicMaterial({ color: COOL.clone(), toneMapped: false }); add(head, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 120, .021, 8), glow, 0, 0, 0, false);
  const haze = new T.MeshBasicMaterial({ color: '#8fc8ff', transparent: true, opacity: .2, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }); add(head, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 120, .058, 8), haze, 0, 0, 0, false);

  // ---- Body: a smooth white chest with a black yoke, sides and waist, painted on one turned shape ----
  const trunk = smooth([[.98, -1.2], [.9, .2], [1.0, .75], [1.2, 1.5], [1.36, 2.2], [1.32, 2.75], [1.02, 3.12], [.5, 3.34], [.26, 3.4]], 60), [bc, bk] = canvas(2048, 1024), at = (a, y) => [1024 + a / (PI * 2) * 2048, 1024 * (1 - along(trunk, y).v)]; {
    bk.fillStyle = '#e9e7e2'; bk.fillRect(0, 0, 2048, 1024); bk.fillStyle = '#141518'; const area = list => { bk.beginPath(); for (const [a, y] of list) bk.lineTo(...at(a, y)); bk.closePath(); bk.fill(); };
    area([[-PI, 9], [PI, 9], [PI, 2.98], [1.5, 2.86], [.5, 2.96], [-.5, 2.96], [-1.5, 2.86], [-PI, 2.98]]); area([[-PI, .72], [-1, .72], [0, .56], [1, .72], [PI, .72], [PI, -2], [-PI, -2]]); for (const s of [-1, 1]) area([[s * 1.34, 3], [s * 1.2, 2.2], [s * 1.3, .6], [s * 1.95, .6], [s * 2.05, 2.2], [s * 1.9, 3]]);
    // the name across the chest
    const [x, y] = at(0, 2.5), u = 23, k = bk; k.save(); k.translate(x - 5 * u - 4 * u * .85, y); k.strokeStyle = '#34363b'; k.lineWidth = 6.4; k.lineCap = 'butt'; k.lineJoin = 'miter'; const L = (...p) => { k.beginPath(); p.forEach(([a, b]) => k.lineTo(a * u, b * u)); k.stroke(); };
    L([0, 0], [2, 0]); L([1, .42], [1, 1.75]); k.translate(3.7 * u, 0); for (const b of [0, .875, 1.75]) L([0, b], [2, b]); k.translate(3.7 * u, 0); L([2, 0], [.14, 0], [.14, .875], [1.86, .875], [1.86, 1.75], [0, 1.75]); k.translate(3.7 * u, 0); L([.14, 0], [.14, 1.75], [2, 1.75]); k.translate(3.7 * u, 0); L([0, 0], [2, 0]); L([.14, .55], [.14, 1.88]); L([1.86, .55], [1.86, 1.88]); L([.14, .95], [1.86, .95]); k.restore();
  }
  const bt = new T.CanvasTexture(bc); bt.colorSpace = T.SRGBColorSpace; bt.anisotropy = 8; const torso = add(body, lathe(trunk, 64, PI), new T.MeshPhysicalMaterial({ map: bt, roughness: .44, clearcoat: .3, clearcoatRoughness: .35 })); torso.scale.z = .72;
  add(body, lathe(smooth([[.66, 3.16], [.47, 3.36], [.4, 3.6], [.41, 3.9], [.46, 4.2]], 20), 36), dark);
  const bow = new T.Group(); bow.position.set(0, 3.3, .6); bow.rotation.x = -.3; bow.scale.setScalar(1.15); body.add(bow);
  for (const s of [-1, 1]) { const p = new T.Shape(); p.moveTo(0, .06); p.bezierCurveTo(.12, .1, .3, .24, .4, .22); p.bezierCurveTo(.45, .1, .45, -.1, .4, -.22); p.bezierCurveTo(.3, -.24, .12, -.1, 0, -.06); p.closePath(); const w = add(bow, new T.ExtrudeGeometry(p, { depth: .05, bevelEnabled: true, bevelSize: .025, bevelThickness: .03, bevelSegments: 4, curveSegments: 14 }), band, 0, 0, -.03); if (s < 0) w.rotation.z = PI; }
  add(bow, new T.RoundedBoxGeometry(.15, .19, .16, 4, .05), band, 0, 0, .02);
  const NECK = 4.82; head.position.set(0, NECK, .16); me.add(body, head);

  // ---- Arms and hands: white shells over black joints. side 1 is on the right of the screen. ----
  const A = 2.75, B = 2.65, arms = {}, fingers = [[-.27, .54, .1], [-.09, .62, .02], [.09, .61, -.02], [.27, .5, -.1]];
  const cap = smooth([[0, .5], [.27, .43], [.45, .2], [.485, -.12], [.45, -.6], [.4, -1.02]].reverse(), 30), sleeve = smooth([[.395, 1.14], [.375, 1.5], [.33, 1.95], [.285, 2.32]], 18), fore1 = smooth([[.25, .16], [.325, .34], [.345, .7], [.3, 1.2], [.235, 1.72], [.2, 1.92]], 26);
  for (const s of [-1, 1]) {
    const sh = V(s * 1.6, 2.68, 0), upper = new T.Group(), fore = new T.Group(), hand = new T.Group(), elbow = add(me, pill(.29, .29, .01), dark);
    add(me, pill(.34, .34, .01), dark).position.copy(sh);
    add(upper, lathe(cap.map(([x, y]) => [x, -y]).reverse(), 40), white); add(upper, pill(.36, .2, A - .1), dark); add(upper, lathe(sleeve, 40), white);          // the gap between the two shells shows black
    add(fore, lathe(fore1, 40), white); add(fore, pill(.2, .13, B - .28), dark);
    for (const [x, z] of [[.13, .09], [-.13, .09]]) { add(fore, new T.CylinderGeometry(.062, .062, .5, 16), steel, x, 2.04, z); add(fore, new T.CylinderGeometry(.034, .034, .36, 12), steel, x, 2.36, z); }
    add(fore, new T.CylinderGeometry(.19, .17, .13, 28), dark, 0, 2.42); 
    // the hand points along +z with the palm down
    add(hand, new T.RoundedBoxGeometry(.72, .22, .7, 5, .1), dark, 0, 0, .3); add(hand, new T.RoundedBoxGeometry(.58, .1, .54, 4, .045), white, 0, .1, .27);
    const curl = []; for (const [x, l, a] of fingers) { const f = new T.Group(); f.position.set(x, .01, .62); f.rotation.y = -a; add(f, pill(.096, .088, l * .5), dark).rotation.x = PI / 2; add(f, new T.RoundedBoxGeometry(.13, .06, l * .36, 3, .028), white, 0, .072, l * .26); const tip = new T.Group(); tip.position.z = l * .5; add(tip, pill(.09, .072, l * .5), dark).rotation.x = PI / 2; add(tip, new T.RoundedBoxGeometry(.11, .05, l * .27, 3, .023), white, 0, .066, l * .2); f.add(tip); hand.add(f); curl.push([f, tip]); }
    const th = new T.Group(); th.position.set(-s * .34, -.02, .22); th.rotation.y = -s * .75; add(th, pill(.108, .082, .48), dark).rotation.x = PI / 2; add(th, new T.RoundedBoxGeometry(.13, .055, .22, 3, .025), white, 0, .08, .24); hand.add(th);
    me.add(upper, fore, hand); arms[s] = { sh, upper, fore, elbow, hand, curl, at: V(s * 1.9, .34, 2.2), grip: 0 };
  }
  const d = V(), e = V(), pole = V();
  const solve = s => {
    const a = arms[s], w = a.at; d.copy(w).sub(a.sh); const L = Math.min(A + B - .02, d.length()); d.normalize(); const x = (A * A - B * B + L * L) / (2 * L), y = Math.sqrt(Math.max(0, A * A - x * x));
    pole.set(s * 1, -.15, -.45); pole.addScaledVector(d, -pole.dot(d)).normalize(); e.copy(a.sh).addScaledVector(d, x).addScaledVector(pole, y); const end = d.clone().multiplyScalar(L).add(a.sh);
    a.upper.position.copy(a.sh); a.upper.quaternion.setFromUnitVectors(UP, d.copy(e).sub(a.sh).normalize()); a.elbow.position.copy(e);
    a.fore.position.copy(e); a.fore.quaternion.setFromUnitVectors(UP, d.copy(end).sub(e).normalize());
    a.hand.position.copy(end); a.hand.rotation.set(.12, Math.atan2(d.x, d.z) * .75, 0, 'YXZ'); for (const [f, t] of a.curl) { f.rotation.x = .16 + a.grip * .5; t.rotation.x = .22 + a.grip * .8; }
  };

  // ---- Optimus has no face to pull, so feelings show in the light and in how the head moves ----
  const MOODS = { happy: ['#ffd27a', 1], sorry: ['#7f9dff', 0], ouch: ['#ff6a5c', 0], wow: ['#ffd27a', 1] }, want = COOL.clone(), look = { x: 0, y: .3 }, eye = { x: 0, y: .3 }; let mood = '', nod = 0, shake = 0, till = 0;
  solve(1); solve(-1);
  return {
    group: me, arms, solve,
    look(x, y = .3) { look.x = x; look.y = y; },                 // turn towards somewhere: x is left and right, y is down
    face(m, ms = 1800) { mood = m; till = performance.now() + ms; if (MOODS[m][1]) nod = 1; else shake = 1; },
    live(now, dt, calm) {                        // breathing and glancing about
      if (mood && now > till) mood = ''; const k = 1 - Math.exp(-dt * 5), t = now / 1000, sway = calm ? 0 : 1; eye.x += (look.x - eye.x) * k; eye.y += (look.y - eye.y) * k; nod = Math.max(0, nod - dt * .7); shake = Math.max(0, shake - dt * .8);
      head.rotation.set(-.4 + eye.y * .7 + Math.sin(nod * 14) * nod * .13, eye.x * .62 + Math.sin(shake * 16) * shake * .16, sway * Math.sin(t * .6) * .025 - eye.x * .07, 'YXZ'); body.rotation.y = eye.x * .1; body.position.y = sway * Math.sin(t * 1.4) * .022; head.position.y = NECK + body.position.y;
      want.set(mood ? MOODS[mood][0] : '#dff1ff'); glow.color.lerp(want, k); haze.color.copy(glow.color); haze.opacity = (mood ? .42 : .2) + (calm ? 0 : Math.sin(t * (mood ? 7 : 1.8)) * .05);
    },
  };
}
