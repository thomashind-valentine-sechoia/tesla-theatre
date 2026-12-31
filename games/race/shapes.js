// Small helpers for building coloured shapes and joining them into one mesh.
import * as T from '../squirt/vendor/three.js';
const M = new T.Matrix4(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0);
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
// A pile of shapes, each with its own colour, that comes out as a single geometry.
export function pile() {
  const P = [], N = [], C = [], c = new T.Color(), v = V(), n = V();
  const self = {
    add(geo, color, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, tint } = {}) {
      const e = new T.Object3D(); e.position.set(x, y, z); e.rotation.set(rx, ry, rz); e.scale.set(sx, sy, sz); e.updateMatrix(); const flip = sx * sy * sz < 0;
      const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, q = g.attributes.normal; Q.setFromEuler(e.rotation); c.set(color);
      for (let i = 0; i < p.count; i++) { const k = flip ? i - i % 3 + (3 - i % 3) % 3 : i; v.fromBufferAttribute(p, k); const m = tint ? tint(v) : 1; v.applyMatrix4(e.matrix); n.fromBufferAttribute(q, k).divide(e.scale).applyQuaternion(Q).normalize(); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); C.push(c.r * m, c.g * m, c.b * m); }
      return self;
    },
    // flat panels from a list of corners, facing whichever way they wind (counter-clockwise from outside)
    quad(color, a, b, d, e) { c.set(color); const u = V(...b).sub(V(...a)), w = V(...d).sub(V(...a)), m = u.cross(w).normalize(); for (const q of e ? [a, b, d, a, d, e] : [a, b, d]) { P.push(...q); N.push(m.x, m.y, m.z); C.push(c.r, c.g, c.b); } return self; },
    raw(p, nn, idx, color, mirror) { c.set(color); for (const s of mirror ? [1, -1] : [1]) for (let t = 0; t < idx.length; t += 3) for (const o of s > 0 ? [0, 1, 2] : [0, 2, 1]) { const i = idx[t + o] * 3; P.push(p[i] * s, p[i + 1], p[i + 2]); N.push(nn[i] * s, nn[i + 1], nn[i + 2]); C.push(c.r, c.g, c.b); } return self; },
    get size() { return P.length / 3; },
    geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(C), 3)); return g; },
  };
  return self;
}
export const box = (w, h, d) => new T.BoxGeometry(w, h, d), tube = (r1, r2, h, n = 12, open) => new T.CylinderGeometry(r1, r2, h, n, 1, !!open), ball = (r, n = 12) => new T.SphereGeometry(r, n, Math.round(n * .7));
// Many copies of one thing, sorted into patches of ground so far-away patches needn't be drawn.
export function scatter(scene, geo, mat, list, patch = 90) {
  const cells = new Map(), o = new T.Object3D(); for (const it of list) { const k = Math.floor(it.x / patch) + ',' + Math.floor(it.z / patch); (cells.get(k) ?? cells.set(k, []).get(k)).push(it); }
  return [...cells.values()].map(L => { const m = new T.InstancedMesh(geo, mat, L.length); L.forEach((it, i) => { o.position.set(it.x, it.y, it.z); o.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0); o.scale.set(it.s || 1, (it.s || 1) * (it.h || 1), it.s || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (it.c) m.setColorAt(i, new T.Color(it.c)); }); m.computeBoundingSphere(); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); return m; });
}
export const paint = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
export const texture = (canvas, repeat) => { const t = new T.CanvasTexture(canvas); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
export function seeded(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
