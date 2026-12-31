// The look of the game: materials and studio lighting, shared by the car's board and the pictures used elsewhere.
import * as T from './vendor/three.js';
const load = (file, color) => new Promise((done, fail) => new T.TextureLoader().load(new URL('art/' + file, import.meta.url).href, t => {
  if (color) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; done(t);
}, undefined, fail));

export function studio(gl) {                     // softboxes in a dark room, which is what gives the glossy edges something to reflect
  const room = new T.Scene(), box = (w, h, x, y, z, v, tint = '#ffffff') => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(tint).multiplyScalar(v), side: T.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  room.add(new T.Mesh(new T.BoxGeometry(60, 60, 60), new T.MeshBasicMaterial({ color: '#15171b', side: T.BackSide })));
  box(20, 7, 0, 13, -24, 5, '#fff1dc'); box(5, 18, 20, 9, 2, 3.2, '#cfe0ff'); box(22, 3, 0, 9, 22, 2.2, '#ffe6c4'); box(5, 14, -24, 5, 4, 2);
  const pm = new T.PMREMGenerator(gl), map = pm.fromScene(room, .02).texture; pm.dispose(); return map;
}

export async function materials() {
  const [walnut, stone, field, fieldN, fieldP, letters] = await Promise.all([load('walnut.jpg', 1), load('stone.jpg', 1), load('field.webp', 1), load('field-normal.webp'), load('field-orm.webp'), load('letters.webp', 1)]);
  for (const t of [walnut, stone]) t.wrapS = t.wrapT = T.RepeatWrapping;
  walnut.repeat.set(.11, .11); stone.repeat.set(5, 5);
  return {
    walnut: new T.MeshPhysicalMaterial({ map: walnut, bumpMap: walnut, bumpScale: .6, roughness: .46, clearcoat: .55, clearcoatRoughness: .22 }),
    stone: new T.MeshStandardMaterial({ map: stone, roughness: .62 }),
    brass: new T.MeshStandardMaterial({ color: '#d2a357', metalness: 1, roughness: .27 }),
    leather: new T.MeshStandardMaterial({ color: '#141c2c', roughness: .85 }),
    field: new T.MeshStandardMaterial({ map: field, normalMap: fieldN, normalScale: new T.Vector2(.9, .9), roughnessMap: fieldP, metalnessMap: fieldP, metalness: 1, roughness: 1, envMapIntensity: .8 }),
    ivory: new T.MeshPhysicalMaterial({ color: '#f7ecd2', roughness: .42, clearcoat: .3, clearcoatRoughness: .18 }),
    ebony: new T.MeshPhysicalMaterial({ color: '#4a2415', roughness: .4, clearcoat: .5, clearcoatRoughness: .2 }),
    ink: new T.MeshStandardMaterial({ map: letters, transparent: true, roughness: .8, envMapIntensity: .4, polygonOffset: true, polygonOffsetFactor: -2 }),
  };
}

export const TILE = .92, TILE_H = .32;
export function tileKit(m, glyphs) {             // ivory face on a dark wooden back
  const face = new T.RoundedBoxGeometry(TILE, .24, TILE, 4, .075), back = new T.RoundedBoxGeometry(TILE - .012, .2, TILE - .012, 3, .07), decals = {};
  const decal = ch => decals[ch] ??= (() => {
    const geo = new T.PlaneGeometry(.88, .88), i = glyphs.indexOf(ch), u = i % 8 / 8, v = 1 - (i >> 3) / 8, d = 1 / 8;
    geo.attributes.uv.set([u, v, u + d, v, u, v - d, u + d, v - d]); geo.rotateX(-Math.PI / 2); return geo;
  })();
  return { decal, make(ch) {
    const t = new T.Group(), f = new T.Mesh(face, m.ivory), b = new T.Mesh(back, m.ebony), l = new T.Mesh(decal(ch), m.ink);
    f.position.y = TILE_H - .12; b.position.y = .1; l.position.y = TILE_H + .002;
    f.castShadow = f.receiveShadow = b.castShadow = l.receiveShadow = true;
    t.add(f, l, b); return t;                    // the letter stays second: stage.js swaps it for wild tiles
  } };
}

export function frame(m, inner, width, height, bevel = .1) {   // four mitred lengths of walnut, grain running along each
  const g = new T.Group(), a = inner / 2, b = a + width;
  for (let i = 0; i < 4; i++) {
    const s = new T.Shape(); s.moveTo(-a, 0); s.lineTo(a, 0); s.lineTo(b - bevel, width - bevel); s.lineTo(-b + bevel, width - bevel); s.closePath();
    const geo = new T.ExtrudeGeometry(s, { depth: height - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelOffset: 0, bevelThickness: bevel, bevelSegments: 4 });
    const uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) + i * 3.7, uv.getY(k) + i * 2.3);
    const mesh = new T.Mesh(geo, m.walnut); mesh.rotation.x = -Math.PI / 2; mesh.position.y = -height + bevel;
    mesh.castShadow = mesh.receiveShadow = true;
    const arm = new T.Group(); mesh.position.z = -a; arm.add(mesh); arm.rotation.y = i * Math.PI / 2; g.add(arm);
    const rail = new T.Mesh(new T.BoxGeometry(inner + .1, .1, .07), m.brass); rail.position.set(0, .015, -a); rail.receiveShadow = true;
    const line = new T.Mesh(new T.BoxGeometry(2 * (a + width * .5) + .05, .012, .05), m.brass); line.position.set(0, .001, -a - width * .5); line.receiveShadow = true;
    arm.add(rail, line);
  }
  return g;
}
export const softShadow = (w, d, spread, strength) => { // the dark halo where something heavy meets the table
  const c = document.createElement('canvas'); c.width = c.height = 256; const k = c.getContext('2d');
  k.filter = 'blur(16px)'; k.fillStyle = `rgba(0,0,0,${strength})`; const i = 128 * spread; k.fillRect(i, i, 256 - 2 * i, 256 - 2 * i);
  const p = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }));
  p.rotation.x = -Math.PI / 2; return p;
};
