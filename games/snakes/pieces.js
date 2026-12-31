// The four playing pieces: loads the sculpted parts, joins them up, and poses them.
import * as T from '../squirt/vendor/three.js';
import { maps, SLOPE, BEND } from './surface.js';
export const LOOK = {
  monkey: { name: 'Monkey', color: '#ff9a1f' }, dog: { name: 'Dog', color: '#3b9dff' },
  robot: { name: 'Optimus', color: '#ff4b5c' }, hog: { name: 'Hedgehog', color: '#35c56a' },
};
const V = (x, y, z) => new T.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), lerp = (a, b, k) => a + (b - a) * k;
export const soft = (rate, dt) => 1 - Math.exp(-rate * dt);

export async function models() {
  const r = await fetch(new URL('art/models.bin', import.meta.url)); if (!r.ok) throw new Error('models ' + r.status);
  const buf = await r.arrayBuffer(), len = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))), base = 4 + len, out = {};
  for (const [name, m] of Object.entries(head)) {
    const p = new Int16Array(buf, base + m.p, m.n * 3), q = new Int8Array(buf, base + m.m, m.n * 4), pos = new Float32Array(m.n * 3), nor = new Float32Array(m.n * 3), ao = new Float32Array(m.n);
    for (let i = 0; i < m.n; i++) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = p[i * 3 + k] / 32767 * m.scale; nor[i * 3 + k] = q[i * 4 + k] / 127; } ao[i] = q[i * 4 + 3] / 127; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('ao', new T.BufferAttribute(ao, 1)); g.setIndex(new T.BufferAttribute(new Uint16Array(buf, base + m.x, m.i), 1)); out[name] = g;
  }
  return out;
}
// Paint that darkens in the baked creases, with a soft light around the edge so pieces stand out from the board.
// grain picks a texture for fur, skin or stone: [name, scale, how much it shades, how deep it looks].
export function clay(opts, rim = .22, grain = null) {
  const m = new (opts.clearcoat ? T.MeshPhysicalMaterial : T.MeshStandardMaterial)({ roughness: .62, ...opts });
  m.onBeforeCompile = s => {
    if (grain) s.uniforms.tG = { value: maps[grain[0]] };
    s.vertexShader = 'attribute float ao; varying float vAo; varying vec3 vO; varying vec3 vOn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo=ao; vO=position; vOn=normal;');
    s.fragmentShader = SLOPE + 'uniform sampler2D tG; varying float vAo; varying vec3 vO; varying vec3 vOn; float gG=.5;\n' + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (grain ? `{ vec3 w=pow(abs(normalize(vOn)),vec3(4.)); w/=w.x+w.y+w.z; vec3 q=vO*${grain[1].toFixed(2)}; float a=texture2D(tG,q.zy).r,b=texture2D(tG,q.xz).r,c=texture2D(tG,q.xy).r; gG=a*w.x+b*w.y+c*w.z; vec2 g1=slope(tG,q.zy,a)*w.x, g2=slope(tG,q.xz,b)*w.y, g3=slope(tG,q.xy,c)*w.z; gW=(vec3(0.,g1.y,g1.x)+vec3(g2.x,0.,g2.y)+vec3(g3.x,g3.y,0.))*${(grain[1]*grain[3]).toFixed(4)}; diffuseColor.rgb*=1.+(gG-.5)*${grain[2].toFixed(2)}; }` : '') + '\ndiffuseColor.rgb*=mix(vec3(.36,.30,.34),vec3(1.),smoothstep(0.,.8,vAo));')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (grain ? BEND : ''))
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=mix(.4,1.,vAo); reflectedLight.indirectSpecular*=vAo;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*${rim.toFixed(2)}*pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);`);
  };
  m.customProgramCacheKey = () => 'clay' + rim + (grain ?? ''); return m;
}

const ball = new T.SphereGeometry(1, 20, 14), HIP = .54, WAIST = .52, NECK = 1.08;
const plain = (color, roughness = .5, more = {}) => new T.MeshStandardMaterial({ color, roughness, ...more });
const gloss = new T.MeshPhysicalMaterial({ color: '#120d10', roughness: .08, clearcoat: 1 }), shine = new T.MeshBasicMaterial({ color: '#ffffff' });
const FUR = ['wood', 1.7, .5, .004], SKIN = ['stone', 1.2, .2, .004];
const line = (pts, r, mat) => new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V(...p))), 16, r, 7), mat);

export function makePiece(who, M) {
  const color = LOOK[who].color, root = new T.Group(), tilt = new T.Group(), body = new T.Group(), head = new T.Group(); root.add(tilt); tilt.add(body); body.position.y = WAIST; body.add(head); head.position.y = NECK - WAIST;
  const limb = (x, y, s, up) => { const g = new T.Group(); g.position.set(x * s, y, 0); up.add(g); const f = new T.Group(); f.scale.x = s; g.add(f); g.f = f; return g; };
  const arms = [1, -1].map(s => limb(who === 'robot' ? .37 : .25, who === 'robot' ? .5 : .46, s, body)), legs = [1, -1].map(s => limb(.145, HIP, s, tilt));
  const put = (geo, mat, to, x = 0, y = 0, z = 0, s = 1) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); Array.isArray(s) ? m.scale.set(...s) : m.scale.setScalar(s); m.castShadow = true; m.receiveShadow = true; to.add(m); return m; };
  const part = (k, mat, to) => put(M[`${who}.${k}`], mat, to), both = (k, mat, pair) => pair.forEach(p => part(k, mat, p.f));
  const eyes = [], eye = (x, y, z, r, turn = .3) => [1, -1].forEach(s => { const g = new T.Group(); g.position.set(x * s, y, z); g.rotation.y = s * turn; head.add(g); const e = put(ball, gloss, g, 0, 0, 0, [r * .86, r, r * .6]); e.castShadow = false; const w = put(ball, shine, g, .3 * r - s * .1 * r, .36 * r, .5 * r, r * .27); w.castShadow = false; eyes.push(g); });
  let tail = null;
  if (who === 'monkey') {
    const fur = clay({ color: '#8f4a22', roughness: .85 }, .5, FUR), tan = clay({ color: '#f5bd84', roughness: .62 }, .25, SKIN), ink = plain('#5a2f1c', .6);
    part('head', fur, head); part('face', tan, head); part('body', fur, body); part('belly', tan, body); both('arm', fur, arms); both('hand', tan, arms); both('leg', fur, legs); both('foot', tan, legs);
    eye(.145, .585, .42, .082, .2); [.05, -.05].forEach(x => put(ball, ink, head, x, .405, .505, [.02, .014, .012])); head.add(line([[-.15, .3, .475], [-.07, .245, .51], [0, .23, .52], [.07, .245, .51], [.15, .3, .475]], .0125, ink));
    tail = new T.Group(); tail.position.set(0, .02, -.24); body.add(tail); const t = line([[0, 0, 0], [.02, -.08, -.22], [.12, .02, -.45], [.2, .32, -.5], [.16, .56, -.42], [.04, .6, -.38], [.04, .48, -.4]], .045, fur); tail.add(t);
  }
  if (who === 'dog') {
    const coat = clay({ color: '#eba04a', roughness: .85 }, .45, FUR), white = clay({ color: '#fff3e2', roughness: .85 }, .3, ['wood', 1.7, .28, .003]), brown = clay({ color: '#74391f', roughness: .85 }, .5, FUR);
    part('head', coat, head); part('face', white, head); part('patch', brown, head); [1, -1].forEach(s => { const e = part('ear', brown, head); e.scale.x = s; });
    part('body', coat, body); part('belly', white, body); both('arm', coat, arms); both('hand', white, arms); both('leg', coat, legs); both('foot', white, legs);
    eye(.175, .56, .375, .08, .3); put(ball, gloss, head, 0, .43, .575, [.082, .058, .05]); const tongue = put(ball, plain('#ff7f8e', .45), head, 0, .185, .47, [.07, .11, .035]); tongue.rotation.x = -.25;
    tail = new T.Group(); tail.position.set(0, .06, -.24); body.add(tail); tail.add(line([[0, 0, 0], [0, .1, -.16], [0, .3, -.24], [0, .46, -.2]], .05, coat)); put(ball, white, tail, 0, .47, -.195, .062);
  }
  if (who === 'robot') {
    const shell = clay({ color: '#eef1f4', roughness: .28, metalness: .15, clearcoat: .7 }, .1), dark = clay({ color: '#24272d', roughness: .42, metalness: .45 }, .5), visor = clay({ color: '#08090c', roughness: .06, metalness: .2, clearcoat: 1 }, .8);
    part('head', shell, head); part('face', visor, head); part('dark', dark, head); part('body', shell, body); part('waist', dark, body); both('arm', shell, arms); both('hand', dark, arms); both('leg', shell, legs); both('foot', dark, legs);
    const glow = new T.MeshBasicMaterial({ color: '#d9f4ff' }); [1, -1].forEach(s => { const e = put(ball, glow, head, .115 * s, .55, .352, [.042, .06, .02]); e.rotation.y = s * .3; e.castShadow = false; eyes.push(e); });
    put(new T.CylinderGeometry(.045, .045, .02, 24), new T.MeshBasicMaterial({ color }), body, .13, .44, .182).rotation.x = Math.PI / 2;
  }
  if (who === 'hog') {
    const tan = clay({ color: '#f2be88', roughness: .8 }, .4, ['wood', 1.7, .3, .003]), steel = plain('#d3dae3', .24, { metalness: .92, flatShading: true }), base = clay({ color: '#59616d', roughness: .5, metalness: .5 }), lens = clay({ color: '#0a0b0e', roughness: .05, metalness: .3, clearcoat: 1 }, .6), paw = clay({ color: '#cf9059', roughness: .8 }, .4, SKIN);
    part('head', tan, head); part('shell', base, head); part('shades', lens, head); part('bar', new T.MeshBasicMaterial({ color: '#f4fbff' }), head); part('body', tan, body); part('back', base, body); both('arm', paw, arms); both('leg', paw, legs); both('foot', paw, legs);
    put(ball, gloss, head, 0, .425, .605, .062);
    const spike = new T.ConeGeometry(.095, .34, 4); spike.translate(0, .13, 0); const list = [], up = V(0, 1, 0);
    const fan = (to, n, c, r, keep, len) => { for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, a = i * 2.39996, q = Math.sqrt(1 - y * y), d = V(Math.cos(a) * q, y, Math.sin(a) * q); if (keep(d)) list.push([to, V(c[0] + d.x * r[0], c[1] + d.y * r[1], c[2] + d.z * r[2]), d.setZ(d.z - .45).setY(d.y + .15).normalize(), len]); } };
    fan(head, 74, [0, .52, -.07], [.41, .41, .35], d => d.z < .38 && d.y > -.75 && (d.y > .1 || d.z < .1), 1.05); fan(body, 40, [0, .3, -.09], [.28, .34, .23], d => d.z < -.12 && d.y < .8, .9);
    for (const to of [head, body]) { const own = list.filter(l => l[0] === to), mesh = new T.InstancedMesh(spike, steel, own.length), o = new T.Object3D(); own.forEach(([, p, d, s], i) => { o.position.copy(p); o.quaternion.setFromUnitVectors(up, d); o.scale.set(1, s, 1); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.castShadow = true; to.add(mesh); }
    head.add(line([[-.06, .275, .4], [0, .25, .42], [.08, .275, .395], [.12, .31, .365]], .012, plain('#6d3f2a', .6)));
  }
  // a scarf in the player's colour
  const wool = plain(color, .75), scarf = put(new T.TorusGeometry(who === 'robot' ? .165 : .2, .07, 10, 28), wool, body, 0, NECK - WAIST + .02, .01, [1, 1, .95]); scarf.rotation.x = Math.PI / 2; const flap = new T.Group(); flap.position.set(.14, NECK - WAIST, .17); body.add(flap); put(ball, wool, flap, .02, -.12, .035, [.06, .15, .03]);
  if (who === 'robot') scarf.position.y -= .03;
  const cur = {}, want = {}; let blink = rnd(1, 4), seed = Math.random() * 9;
  const set = (k, v, dt, rate = 14) => (cur[k] = cur[k] === undefined ? v : lerp(cur[k], v, soft(rate, dt)));
  // mode: idle, shake, hop, climb, slide, held, cheer, sad. t is running time, k is how far through a hop.
  const pose = (mode, t, dt, k = 0) => {
    t += seed; let aL = -.08, aR = -.08, zL = .16, zR = .16, lL = 0, lR = 0, b = 0, hx = 0, hy = Math.sin(t * .5) * .22, hz = Math.sin(t * .73) * .05, lz = .02, y = 0, sy = 1 + Math.sin(t * 2.2) * .012;
    if (mode === 'shake') { aL = aR = -1.5 + Math.sin(t * 26) * .4; zL = zR = -.12; hy = 0; hx = .15; b = Math.sin(t * 26) * .05; }
    if (mode === 'hop') { const s = Math.sin(k * Math.PI); aL = aR = -.4 - s * 1.2; zL = zR = .4 + s * 1.1; lL = -s * .9; lR = s * .5; b = .12 * s; hy = 0; hx = -.12 * s; }
    if (mode === 'climb') { const s = Math.sin(t * 13); aL = -2.65 + s * .42; aR = -2.65 - s * .42; zL = zR = -.02; lL = -.75 + s * .6; lR = -.75 - s * .6; hx = -.5; hy = s * .12; b = .05; hz = s * .08; }
    if (mode === 'slide') { const s = Math.sin(t * 17); aL = aR = -.5; zL = 2.45 + s * .25; zR = 2.45 - s * .25; lL = -1.5 + s * .1; lR = -1.5 - s * .1; b = -.28; hx = .1; hy = 0; lz = .24; y = -.38; }
    if (mode === 'held') { const s = Math.sin(t * 9); aL = aR = -.2; zL = 1.3 + s * .3; zR = 1.3 - s * .3; lL = s * .5; lR = -s * .5; hy = 0; hx = .2; }
    if (mode === 'cheer') { const s = Math.sin(t * 9); aL = aR = -.25; zL = 2.6 + s * .3; zR = 2.6 - s * .3; y = Math.abs(Math.sin(t * 5.2)) * .32; hz = s * .1; hx = -.12; lL = y; lR = -y; hy = 0; }
    if (mode === 'sad') { aL = aR = -.1; zL = zR = .05; hx = .42; hy = Math.sin(t * 3) * .3; b = .16; sy = .96; }
    arms[0].rotation.set(set('aL', aL, dt), 0, set('zL', zL, dt)); arms[1].rotation.set(set('aR', aR, dt), 0, -set('zR', zR, dt)); legs[0].rotation.set(set('lL', lL, dt), 0, set('lz', lz, dt)); legs[1].rotation.set(set('lR', lR, dt), 0, -cur.lz);
    body.rotation.x = set('b', b, dt); head.rotation.set(set('hx', hx, dt, 9), set('hy', hy, dt, 6), set('hz', hz, dt, 9)); tilt.position.y = set('y', y, dt, 22); body.scale.y = sy;
    if (tail) tail.rotation.set(0, who === 'dog' ? Math.sin(t * (mode === 'cheer' || mode === 'shake' ? 22 : 7)) * .5 : Math.sin(t * 1.7) * .3, who === 'dog' ? 0 : Math.sin(t * 1.3) * .12);
    flap.rotation.set(-.15 - (mode === 'slide' || mode === 'hop' ? 1 : 0) - Math.sin(t * 3) * .06, 0, 0);
    blink -= dt; if (blink < -.12) blink = rnd(1.8, 5); const open = blink < 0 ? .08 : 1; eyes.forEach(e => { e.scale.y = who === 'robot' ? .06 * open : open; });
  };
  pose('idle', 0, 1);
  return { root, head, body, pose, who, color };
}
