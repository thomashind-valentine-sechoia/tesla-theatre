// The robot who deals. Built from simple turned shapes; the arms are solved from wherever the hands need to be.
import * as T from '../verba/vendor/three.js';
const V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0), lathe = (pts, n = 40, a = 0, l = Math.PI * 2) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), n, a, l);
const smooth = (pts, n) => new T.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0))).getPoints(n).map(p => [Math.max(0, p.x), p.y]);
const pill = (r0, r1, l) => { const p = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; p.push([Math.sin(a) * r0, -Math.cos(a) * r0]); } for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; p.push([Math.cos(a) * r1, l + Math.sin(a) * r1]); } return lathe(p, 24); };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

export function makeDealer() {
  const white = new T.MeshPhysicalMaterial({ color: '#eceae6', roughness: .3, clearcoat: .9, clearcoatRoughness: .12 }), dark = new T.MeshStandardMaterial({ color: '#23252b', metalness: .75, roughness: .36 }),
    glass = new T.MeshPhysicalMaterial({ color: '#050507', roughness: .1, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.6 }), brass = new T.MeshStandardMaterial({ color: '#d2a357', metalness: 1, roughness: .25 }), silk = new T.MeshPhysicalMaterial({ color: '#14141a', roughness: .42, clearcoat: .4, clearcoatRoughness: .4 }), band = new T.MeshStandardMaterial({ color: '#9c1f38', roughness: .55 });
  const me = new T.Group(), head = new T.Group(), body = new T.Group(), add = (g, geo, mat, x = 0, y = 0, z = 0, sh = true) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sh; m.receiveShadow = true; g.add(m); return m; };

  // ---- Head: a white shell round a black glass face ----
  const egg = smooth([[0, -1.02], [.38, -.98], [.66, -.74], [.83, -.3], [.9, .18], [.82, .62], [.55, .93], [0, 1.06]], 40), mask = egg.map(([x, y]) => [x * .985, y * .985]);
  const F = 1.02;                                // half the width of the glass, as an angle round the head
  add(head, lathe(mask, 40, -F - .1, 2 * F + .2), glass); add(head, lathe(egg, 48, F, Math.PI * 2 - 2 * F), white);
  { const top = egg.filter(p => p[1] > .66), chin = egg.filter(p => p[1] < -.78); add(head, lathe(top, 40, -F, 2 * F), white); add(head, lathe(chin, 40, -F, 2 * F), white); }
  const [fc, fk] = canvas(512, 320), ft = new T.CanvasTexture(fc); ft.colorSpace = T.SRGBColorSpace;
  add(head, lathe(egg.filter(p => p[1] > -.62 && p[1] < .6).map(([x, y]) => [x * .995, y]), 40, -.8, 1.6), new T.MeshBasicMaterial({ map: ft, transparent: true, toneMapped: false, depthWrite: false }), 0, 0, 0, false);
  for (const s of [-1, 1]) { const e = add(head, new T.CylinderGeometry(.25, .29, .16, 36), white, s * .9, .02, -.05); e.rotation.z = -s * Math.PI / 2; const b = add(head, new T.TorusGeometry(.2, .028, 10, 36), brass, s * .985, .02, -.05); b.rotation.y = Math.PI / 2; const d = add(head, new T.CylinderGeometry(.15, .15, .05, 30), dark, s * .97, .02, -.05); d.rotation.z = Math.PI / 2; }
  head.scale.set(1, 1, 1.04);

  // ---- Body: a waistcoat, shirt front and bow tie, painted on one turned shape ----
  const [bc, bk] = canvas(1024, 512); {
    const g = bk.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#1d1c24'); g.addColorStop(1, '#0f0f14'); bk.fillStyle = g; bk.fillRect(0, 0, 1024, 512);
    bk.strokeStyle = '#ffffff0d'; bk.lineWidth = 2; for (let x = 0; x < 1024; x += 16) { bk.beginPath(); bk.moveTo(x, 0); bk.lineTo(x, 512); bk.stroke(); }
    const vee = (w, d) => { bk.beginPath(); bk.moveTo(512 - w, 0); bk.lineTo(512 + w, 0); bk.lineTo(512, d); bk.closePath(); };
    vee(150, 372); bk.fillStyle = '#0a0a0e'; bk.fill(); vee(126, 330); bk.fillStyle = '#f2efe9'; bk.fill(); bk.strokeStyle = '#d5b06a'; bk.lineWidth = 4; bk.stroke();
    bk.strokeStyle = '#c9c4ba'; bk.lineWidth = 2; for (const x of [-34, -17, 17, 34]) { bk.beginPath(); bk.moveTo(512 + x, 0); bk.lineTo(512 + x, 330 - Math.abs(x) * 2.6); bk.stroke(); }
    bk.fillStyle = '#d9b26a'; for (const y of [385, 430, 475]) { bk.beginPath(); bk.ellipse(512, y, 9, 9, 0, 0, 7); bk.fill(); } bk.fillStyle = '#17171b'; for (const y of [150, 205, 260]) { bk.beginPath(); bk.arc(512, y, 5, 0, 7); bk.fill(); }
  }
  const bt = new T.CanvasTexture(bc); bt.colorSpace = T.SRGBColorSpace; bt.anisotropy = 8;
  const torso = add(body, lathe(smooth([[0, 3.42], [.42, 3.4], [1.0, 3.22], [1.42, 2.86], [1.5, 2.3], [1.32, 1.3], [1.16, .3], [1.2, -1.2]].reverse(), 44), 56, Math.PI), new T.MeshPhysicalMaterial({ map: bt, roughness: .5, clearcoat: .25, clearcoatRoughness: .5 })); torso.scale.z = .68;
  add(body, lathe([[.3, 3.3], [.34, 3.36], [.3, 3.42], [.33, 3.48], [.29, 3.54], [.32, 3.6], [.28, 3.66], [.3, 3.9]], 32), dark);
  const collar = add(body, new T.TorusGeometry(.43, .1, 12, 40), white, 0, 3.4, .02); collar.rotation.x = Math.PI / 2 + .12;
  const bow = new T.Group(); bow.position.set(0, 3.22, .62); bow.rotation.x = -.35; bow.scale.setScalar(1.25); body.add(bow);
  for (const s of [-1, 1]) { const p = new T.Shape(); p.moveTo(0, .06); p.bezierCurveTo(.12, .1, .3, .24, .4, .22); p.bezierCurveTo(.45, .1, .45, -.1, .4, -.22); p.bezierCurveTo(.3, -.24, .12, -.1, 0, -.06); p.closePath(); const w = add(bow, new T.ExtrudeGeometry(p, { depth: .05, bevelEnabled: true, bevelSize: .025, bevelThickness: .03, bevelSegments: 4, curveSegments: 14 }), band, 0, 0, -.03); if (s < 0) w.rotation.z = Math.PI; }
  add(bow, new T.RoundedBoxGeometry(.15, .19, .16, 4, .05), band, 0, 0, .02);
  head.position.set(0, 4.86, .1); me.add(body, head);

  // ---- Arms and hands. side 1 is on the right of the screen. ----
  const A = 2.75, B = 2.65, arms = {}, fingers = [[-.27, .5, .1], [-.09, .58, .02], [.09, .57, -.02], [.27, .47, -.1]];
  for (const s of [-1, 1]) {
    const sh = V(s * 1.62, 2.75, 0); add(me, pill(.42, .42, .01), white).position.copy(sh); const upper = new T.Group(), fore = new T.Group(), hand = new T.Group(), elbow = add(me, pill(.325, .325, .01), dark);
    add(upper, pill(.33, .27, A - .1), white); const gar = add(upper, new T.CylinderGeometry(.335, .345, .22, 32), band, 0, A * .46); gar.castShadow = false; for (const y of [-.12, .12]) { const t = add(upper, new T.TorusGeometry(.338, .018, 8, 36), brass, 0, A * .46 + y); t.rotation.x = Math.PI / 2; }
    add(fore, pill(.28, .2, B - .42), white); const cuff = add(fore, new T.CylinderGeometry(.25, .27, .3, 32), white, 0, B - .46), stud = add(fore, new T.TorusGeometry(.262, .02, 8, 36), brass, 0, B - .56); stud.rotation.x = Math.PI / 2; add(fore, new T.CylinderGeometry(.17, .17, .3, 24), dark, 0, B - .2); cuff.castShadow = true;
    // the hand points along +z with the palm down
    add(hand, new T.RoundedBoxGeometry(.74, .24, .72, 5, .11), white, 0, 0, .3); add(hand, new T.RoundedBoxGeometry(.5, .06, .42, 3, .03), dark, 0, .12, .3);
    const curl = []; for (const [x, l, a] of fingers) { const f = new T.Group(); f.position.set(x, .01, .62); f.rotation.y = -a; const p1 = add(f, pill(.098, .09, l * .5), dark); p1.rotation.x = Math.PI / 2; const tip = new T.Group(); tip.position.z = l * .5; const p2 = add(tip, pill(.092, .075, l * .5), white); p2.rotation.x = Math.PI / 2; f.add(tip); hand.add(f); curl.push([f, tip]); }
    const th = new T.Group(); th.position.set(-s * .34, -.02, .22); th.rotation.y = -s * .75; add(th, pill(.11, .085, .46), white).rotation.x = Math.PI / 2; hand.add(th);
    me.add(upper, fore, hand); arms[s] = { sh, upper, fore, elbow, hand, curl, at: V(s * 1.9, .34, 2.2), grip: 0 };
  }
  const q = new T.Quaternion(), d = V(), e = V(), pole = V();
  const solve = s => {
    const a = arms[s], w = a.at; d.copy(w).sub(a.sh); const L = Math.min(A + B - .02, d.length()); d.normalize(); const x = (A * A - B * B + L * L) / (2 * L), y = Math.sqrt(Math.max(0, A * A - x * x));
    pole.set(s * 1, -.15, -.45); pole.addScaledVector(d, -pole.dot(d)).normalize(); e.copy(a.sh).addScaledVector(d, x).addScaledVector(pole, y); const end = d.clone().multiplyScalar(L).add(a.sh);
    a.upper.position.copy(a.sh); a.upper.quaternion.setFromUnitVectors(UP, d.copy(e).sub(a.sh).normalize()); a.elbow.position.copy(e);
    a.fore.position.copy(e); a.fore.quaternion.setFromUnitVectors(UP, d.copy(end).sub(e).normalize());
    a.hand.position.copy(end); a.hand.rotation.set(.12, Math.atan2(d.x, d.z) * .75, 0, 'YXZ'); for (const [f, t] of a.curl) { f.rotation.x = .16 + a.grip * .5; t.rotation.x = .22 + a.grip * .8; }
  };

  // ---- Face ----
  let mood = '', drawn = '', blink = 0; const EYE = '#bfe9ff';
  const paint = (m, open, lx) => {
    const key = m + open.toFixed(1) + lx.toFixed(2); if (key === drawn) return; drawn = key; fk.clearRect(0, 0, 512, 320); fk.save(); fk.translate(256 + lx * 46, 150); fk.lineCap = fk.lineJoin = 'round'; fk.strokeStyle = fk.fillStyle = EYE; fk.shadowColor = '#4db8ff'; fk.shadowBlur = 26; fk.lineWidth = 19;
    for (const s of [-1, 1]) { fk.save(); fk.translate(s * 82, 0); fk.beginPath();
      if (m === 'happy') { fk.arc(0, 18, 34, Math.PI * 1.12, Math.PI * 1.88); fk.stroke(); }
      else if (m === 'ouch') { fk.moveTo(-s * -26, -24); fk.lineTo(-s * 20, 2); fk.lineTo(-s * -26, 28); fk.stroke(); }
      else if (m === 'sorry') { fk.ellipse(0, 6, 21, 25 * open + 2, 0, 0, 7); fk.fill(); fk.beginPath(); fk.lineWidth = 11; fk.moveTo(-s * 28, -48); fk.lineTo(s * 24, -34); fk.stroke(); }
      else { fk.ellipse(0, 0, 23, (m === 'wow' ? 40 : 33) * open + 2, 0, 0, 7); fk.fill(); } fk.restore(); }
    fk.lineWidth = 11; fk.shadowBlur = 16; fk.beginPath(); if (m === 'happy') { fk.arc(0, 66, 30, .3, Math.PI - .3); fk.stroke(); } else if (m === 'sorry') { fk.arc(0, 108, 22, Math.PI * 1.25, Math.PI * 1.75); fk.stroke(); } else if (m === 'wow' || m === 'ouch') { fk.ellipse(0, 92, 13, 16, 0, 0, 7); fk.stroke(); } else { fk.arc(0, 70, 22, .7, Math.PI - .7); fk.stroke(); }
    fk.restore(); ft.needsUpdate = true;
  };
  const look = { x: 0, y: .3 }, eye = { x: 0, y: .3 }; let nod = 0, shake = 0, till = 0;
  solve(1); solve(-1);
  return {
    group: me, arms, solve, brass, dark, silk,
    look(x, y = .3) { look.x = x; look.y = y; },                 // turn towards somewhere: x is left and right, y is down
    face(m, ms = 1800) { mood = m; till = performance.now() + ms; if (m === 'happy') nod = 1; if (m === 'ouch' || m === 'sorry') shake = 1; },
    live(now, dt, calm) {                        // breathing, blinking and glancing about
      if (mood && now > till) mood = ''; const k = 1 - Math.exp(-dt * 5); eye.x += (look.x - eye.x) * k; eye.y += (look.y - eye.y) * k; nod = Math.max(0, nod - dt * .7); shake = Math.max(0, shake - dt * .8);
      const t = now / 1000; if (!blink && Math.random() < dt / 3.6) blink = now; const b = blink ? (now - blink) / 190 : 0; if (b > 1) blink = 0;
      const sway = calm ? 0 : 1; head.rotation.set(-.42 + eye.y * .7 + Math.sin(nod * 14) * nod * .13, eye.x * .62 + Math.sin(shake * 16) * shake * .16, sway * Math.sin(t * .6) * .025 - eye.x * .07, 'YXZ'); body.rotation.y = eye.x * .1; body.position.y = head.position.y - 4.86; head.position.y = 4.86 + sway * Math.sin(t * 1.4) * .022;
      paint(mood, b > 0 && b < 1 ? Math.abs(1 - 2 * b) : 1, eye.x);
    },
  };
}
