// Draws the sea, the islands and every bang. It reads the game from engine.js and decides nothing itself.
import * as T from '../squirt/vendor/three.js';
import { cellsOf, isSunk, area, SHIPS } from './engine.js';
import { shipGeo, rockGeo, towerGeo, gunGeo, planeGeo, shellGeo, buoyGeo } from './models.js';

export const COLORS = ['#f0483e', '#ffb81f', '#37b34a', '#8d5cf0'];
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), tau = Math.PI * 2;
const soft = (rate, dt) => 1 - Math.exp(-rate * dt), rnd = (a, b) => a + Math.random() * (b - a), smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, S = 10;      // every sea is 10 across, whatever its number of squares
const paint = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };

const SUN = V(-.72, .42, -.55).normalize();
const SKY = `
uniform vec3 uSun; uniform float uDay;
vec3 sky(vec3 d){ float h=max(d.y,0.); vec3 c=mix(vec3(.95,.47,.2),vec3(.72,.31,.27),smoothstep(0.,.11,h)); c=mix(c,vec3(.2,.26,.46),smoothstep(.07,.36,h)); c=mix(c,vec3(.04,.12,.3),smoothstep(.28,.9,h));
 float s=max(dot(d,uSun),0.); c+=vec3(1.,.55,.22)*pow(s,7.)*.45+vec3(1.,.8,.5)*pow(s,60.)*.7; return c; }`;
const WAVES = [[.31, .17, .9, .05], [-.21, .37, 1.15, .042], [.62, -.41, 1.6, .022], [-.8, -.55, 1.9, .014]];
const swell = (x, z, t) => WAVES.reduce((a, [p, q, w, h]) => a + h * Math.sin(p * x + q * z + w * t), 0);
const GLSL_WAVES = WAVES.map(([p, q, w, h]) => `a=${p.toFixed(3)}*p.x+${q.toFixed(3)}*p.y+${w.toFixed(3)}*t; y+=${h.toFixed(4)}*sin(a); g+=${h.toFixed(4)}*cos(a)*vec2(${p.toFixed(3)},${q.toFixed(3)});`).join('');
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export async function makeStage(canvas) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
  const fixed = +new URLSearchParams(location.search).get('ratio'); let ratio = fixed || Math.min(devicePixelRatio, 1.75), slow = 0;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(34, 1, .5, 700);
  const uSun = { value: SUN }, uDay = { value: 1 }, uT = { value: 0 };

  // ---- Sky ----
  const dome = new T.Mesh(new T.SphereGeometry(500, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { uSun, uDay, uT }, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vD; uniform float uT; ${SKY}
    float h2(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
    float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*ns(p); p=p*2.03+7.1; a*=.5; } return s; }
    void main(){ vec3 d=normalize(vD); vec3 c=sky(d); if(d.y>0.){ vec2 q=d.xz/(d.y+.09); q=vec2(q.x*.55,q.y*.95)+uT*.004; float n=fbm(q), m=fbm(q-uSun.xz*.28); float k=smoothstep(.47,.74,n)*smoothstep(.0,.07,d.y); float lit=clamp((n-m)*3.2+.55,0.,1.); vec3 cl=mix(vec3(.3,.2,.3),vec3(1.15,.62,.38),lit); c=mix(c,cl,k*.82); float s=max(dot(d,uSun),0.); c+=vec3(2.6,2.1,1.4)*smoothstep(.9988,.9994,s)*(1.-k*.7); }
      gl_FragColor=vec4(c,1.); ${OUT} }` }));
  dome.renderOrder = -2; scene.add(dome);
  { const room = new T.Scene(), m = dome.clone(); room.add(m); const fl = new T.Mesh(new T.CircleGeometry(400, 32), new T.MeshBasicMaterial({ color: '#1f5a70' })); fl.rotation.x = -Math.PI / 2; fl.position.y = -6; room.add(fl); const tm = gl.toneMapping; gl.toneMapping = 0; const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(room, .03, .5, 700).texture; pm.dispose(); gl.toneMapping = tm; scene.environmentIntensity = .85; }
  const sun = new T.DirectionalLight('#ffd3a0', 3.3); sun.position.copy(SUN).multiplyScalar(60); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .04; sun.shadow.bias = -.0005; sun.shadow.radius = 3; Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 18, bottom: -18, near: 10, far: 120 }); scene.add(sun, sun.target);
  const fill = new T.DirectionalLight('#a9c8ff', 1.15); fill.position.set(10, 22, 30); scene.add(fill);

  // ---- Sea: one sheet, finer near the middle. The four seas are drawn into it, so their grids ride the swell ----
  const R = 150, pos = [], idx = []; for (let j = 0; j <= R; j++) for (let i = 0; i <= R; i++) { const f = u => { const s = u * 2 - 1; return Math.sign(s) * (Math.abs(s) * 26 + Math.abs(s) ** 7 * 440); }; pos.push(f(i / R), 0, f(j / R)); if (i < R && j < R) { const a = j * (R + 1) + i; idx.push(a, a + R + 1, a + 1, a + 1, a + R + 1, a + R + 2); } }
  const sheet = new T.BufferGeometry(); sheet.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); sheet.setIndex(idx);
  const w7 = [[1, 2, 0], [-2, 1, 1], [3, 1, 2], [-1, 4, 4], [5, -2, 1], [4, 5, 3], [-6, 3, 5], [7, 2, 2], [-3, -7, 1]];
  const ripple = new T.CanvasTexture(paint(256, 256, (k, w) => { const d = k.createImageData(w, w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { let a = 0, b = 0; for (const [p, q, f] of w7) { const c = Math.cos((p * x + q * y) / w * tau + f * 1.3) / Math.hypot(p, q); a += p * c; b += q * c; } d.data.set([128 + a * 24, 128 + b * 24, 255, 255], (y * w + x) * 4); } k.putImageData(d, 0, 0); })); ripple.wrapS = ripple.wrapT = T.RepeatWrapping; ripple.anisotropy = 8;
  const cellC = paint(40, 10, () => {}), cellK = cellC.getContext('2d', { willReadFrequently: true }), cellT = new T.CanvasTexture(cellC); cellT.minFilter = cellT.magFilter = 1003; cellT.generateMipmaps = false; cellT.flipY = false; const cellD = cellK.createImageData(40, 10);
  const water = { uSun, uDay, uT, uRip: { value: ripple }, uCells: { value: cellT }, uN: { value: 8 }, uB: { value: [0, 1, 2, 3].map(() => V(0, 0, 0)) }, uC: { value: COLORS.map(c => new T.Color(c)) }, uGlow: { value: [0, 0, 0, 0] }, uPing: { value: V(0, 0, -1) }, uFlash: { value: V(0, 0, 0) }, uI: { value: [0, 1, 2, 3].map(() => V(0, 0, 0)) } };
  const sea = new T.Mesh(sheet, new T.ShaderMaterial({ uniforms: water,
    vertexShader: `uniform float uT; varying vec3 vW; varying vec2 vG; void main(){ vec3 p0=position; vec2 p=p0.xz,g=vec2(0.); float a,y=0.,t=uT; ${GLSL_WAVES} float far=1.-smoothstep(60.,200.,length(p)); p0.y=y*far; vG=g*far; vW=p0; gl_Position=projectionMatrix*viewMatrix*vec4(p0,1.); }`,
    fragmentShader: `precision highp float; uniform float uT,uN; uniform sampler2D uRip,uCells; uniform vec3 uB[4]; uniform vec3 uC[4]; uniform float uGlow[4]; uniform vec3 uPing,uFlash; uniform vec3 uI[4]; varying vec3 vW; varying vec2 vG; ${SKY}
    float line(float v,float w){ float f=abs(fract(v-.5)-.5), a=fwidth(v); return 1.-smoothstep(w-a*.5,w+a,f); }
    void main(){ vec2 p=vW.xz; vec3 v=cameraPosition-vW; float dist=length(v); v/=dist;
     vec2 r=(texture2D(uRip,p*.085+uT*vec2(.011,.017)).xy+texture2D(uRip,p.yx*.19-uT*vec2(.021,.013)).xy+texture2D(uRip,p*.37+uT*vec2(-.03,.024)).xy)*2.-3.02; r/=1.+dist*.012;
     float inB=0.; vec3 tint=vec3(0.); float grid=0.,rim=0.; vec3 glowC=vec3(0.); vec4 cell=vec4(0.); vec2 q=vec2(0.); vec3 bc=vec3(1.);
     for(int i=0;i<4;i++){ if(uB[i].z<.5) continue; vec2 l=p-uB[i].xy; float m=max(abs(l.x),abs(l.y)); float a=fwidth(m);
       if(m<5.){ inB=1.; vec2 g=(l+5.)/10.*uN; q=fract(g); cell=texture2D(uCells,(floor(g)+vec2(float(i)*uN,0.)+.5)/vec2(40.,10.)); grid=max(line(g.x,.018),line(g.y,.018)); }
       float e=1.-smoothstep(.07,.07+a,abs(m-5.03)); float halo=exp(-max(m-5.,0.)*2.2)*step(5.,m)*.5+exp(-max(5.-m,0.)*3.)*step(m,5.)*.35; halo*=.35+uGlow[i]; glowC+=uC[i]*halo; if(e>rim){ rim=e; bc=uC[i]; } }
     vec3 n=normalize(vec3(-vG.x*1.3-r.x*(inB>.5?.09:.15),1.,-vG.y*1.3-r.y*(inB>.5?.09:.15)));
     vec3 R=reflect(-v,n); R.y=abs(R.y); float fr=.02+.98*pow(1.-max(dot(n,v),0.),5.);
     float up=smoothstep(-.12,.14,vW.y+r.x*.05); vec3 body=mix(vec3(.006,.07,.12),vec3(.02,.2,.26),up);
     for(int i=0;i<4;i++){ if(uI[i].z<.01) continue; vec2 l=(p-uI[i].xy)*vec2(.86,1.); float d=length(l)+.12*sin(atan(l.y,l.x)*5.+uI[i].x); body=mix(body,vec3(.09,.5,.48),smoothstep(3.4,1.7,d)*.75*uI[i].z); float w=sin(d*7.-uT*1.5+r.x*4.)*.5+.5; body=mix(body,vec3(.85,.95,.95),smoothstep(2.3,1.75,d)*(.35+.5*w)*uI[i].z); }
     vec3 c=body;
     if(inB>.5){ vec3 b=mix(vec3(.012,.17,.25),vec3(.03,.3,.37),up); float ck=mod(floor((p.x)/10.*uN+500.)+floor((p.y)/10.*uN+500.),2.); b*=.93+.14*ck; c=b; float s=floor(cell.r*255./50.+.5); vec2 e=abs(q-.5); float m=max(e.x,e.y), d=length(q-.5);
       if(s==1.){ float w=smoothstep(.46,.4,m); c=mix(c,vec3(.42,.66,.72),w*.5); float rg=smoothstep(.05,.0,abs(d-(.26+.05*sin(uT*2.+q.x*3.)))); c+=vec3(.35,.45,.45)*rg*.5; }
       else if(s==2.){ float w=smoothstep(.47,.42,m); c=mix(c,vec3(.75,.05,.015),w*.92); c+=vec3(1.,.3,.03)*w*(.35+.18*sin(uT*7.+p.x*3.))*smoothstep(.5,.05,d); }
       else if(s==3.){ c=mix(c,vec3(.05,.03,.035),.86); c+=vec3(.5,.05,.02)*smoothstep(.41,.47,m)*.8; }
       c=mix(c,vec3(.55,.8,.85),grid*.36);
       if(cell.g>.1){ float pulse=.6+.4*sin(uT*7.); float edge=smoothstep(.36,.44,m); c=mix(c,vec3(1.,.83,.2),(cell.g*(.26+.12*pulse)+edge*.75)*cell.g); } }
     c+=glowC*.5; c=mix(c,bc*.85+.02,rim);
     if(uPing.z>=0.){ float d=length(p-uPing.xy); float f=1.-uPing.z/2.6; for(int k=0;k<3;k++){ float rr=uPing.z*3.4-float(k)*1.1; if(rr>0.) c+=vec3(.2,1.,.75)*smoothstep(.16,0.,abs(d-rr))*f*.9; } }
     vec3 sk=sky(normalize(R+vec3(0.,.04,0.))); c=mix(c,sk,clamp(fr*(inB>.5?.75:1.),0.,1.));
     float sp=pow(max(dot(n,normalize(v+uSun)),0.),340.); c+=vec3(1.,.72,.42)*sp*(inB>.5?1.1:1.3);
     c+=vec3(1.,.5,.18)*uFlash.z/(1.+dot(p-uFlash.xy,p-uFlash.xy)*.5);
     c=mix(c,sky(normalize(vec3(-v.x,.015,-v.z))),smoothstep(60.,330.,dist)*.92);
     gl_FragColor=vec4(c,1.); ${OUT} }` })); sea.frustumCulled = false; scene.add(sea);

  // ---- Things that stand on it ----
  const matte = new T.MeshStandardMaterial({ vertexColors: true, roughness: .82 }), metal = new T.MeshStandardMaterial({ vertexColors: true, roughness: .46, metalness: .25 }), rock = new T.MeshStandardMaterial({ vertexColors: true, roughness: .97 });
  const burnt = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, color: '#a89f98' });
  const add = (geo, mat, parent = scene, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const beamMat = color => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uC: { value: new T.Color(color) }, uA: { value: 0 } }, vertexShader: 'varying float vL; varying vec3 vN,vV; void main(){ vL=position.x; vec4 m=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-m.xyz); gl_Position=projectionMatrix*m; }', fragmentShader: `varying float vL; varying vec3 vN,vV; uniform vec3 uC; uniform float uA; void main(){ float e=pow(abs(dot(normalize(vN),normalize(vV))),1.6); gl_FragColor=vec4(uC*e*uA*pow(1.-vL/10.,1.5),1.); ${OUT} }` });
  const cone = new T.CylinderGeometry(1.15, .12, 10, 32, 1, true).clone(); cone.rotateZ(-Math.PI / 2); cone.translate(5, 0, 0);
  const isles = [];
  const makeIsle = i => {
    const g = new T.Group(); scene.add(g); add(rockGeo(i + 1), rock, g); const tower = new T.Group(); tower.position.set(.02, .58, .1); g.add(tower); const { geo, lamp } = towerGeo(COLORS[i]); add(geo, matte, tower);
    const bulb = new T.Mesh(new T.SphereGeometry(.13, 16, 12), new T.MeshBasicMaterial({ color: '#fff' })); bulb.position.y = lamp; tower.add(bulb); const bm = beamMat('#ffe2a0'), beam = new T.Group(); beam.position.y = lamp; tower.add(beam); const b1 = new T.Mesh(cone, bm); b1.renderOrder = 5; b1.frustumCulled = false; beam.add(b1);
    const gun = new T.Group(); gun.position.set(1.0, .74, .15); g.add(gun); const gg = gunGeo(COLORS[i]); add(gg.base, metal, gun); const pitch = new T.Group(); pitch.position.set(.12, .24, 0); gun.add(pitch); const barrel = add(gg.barrel, metal, pitch);
    return { g, tower, bulb, bm, beam, gun, pitch, barrel, yaw: 0, by: rnd(0, 6), kick: 0, rise: 0, fall: 0, light: 0, fell: false };
  };

  // ---- Particles: soft puffs for smoke, fire and spray ----
  const puffT = new T.CanvasTexture(paint(128, 128, k => { const g = k.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.45, '#ffffffb0'); g.addColorStop(1, '#fff0'); k.fillStyle = g; k.fillRect(0, 0, 128, 128); k.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 46; i++) { const a = rnd(0, tau), r = rnd(16, 60), s = rnd(5, 17), x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, q = k.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, '#0005'); q.addColorStop(1, '#0000'); k.fillStyle = q; k.fillRect(0, 0, 128, 128); } }));
  const cloud = (N, blending) => {
    const P = new Float32Array(N * 3), C = new Float32Array(N * 4), Z = new Float32Array(N * 2), g = new T.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['aC', C, 4], ['aZ', Z, 2]]) { const b = new T.BufferAttribute(a, s); b.usage = T.DynamicDrawUsage; g.setAttribute(k, b); }
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending, uniforms: { uMap: { value: puffT }, uH: { value: 600 } }, vertexShader: 'attribute vec4 aC; attribute vec2 aZ; uniform float uH; varying vec4 vC; varying float vR; void main(){ vC=aC; vR=aZ.y; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(aZ.x*uH*projectionMatrix[1][1]/-m.z,900.); }', fragmentShader: `uniform sampler2D uMap; varying vec4 vC; varying float vR; void main(){ vec2 u=gl_PointCoord-.5; float c=cos(vR),s=sin(vR); u=mat2(c,-s,s,c)*u; if(length(u)>.5) discard; float a=texture2D(uMap,u+.5).a*vC.a; gl_FragColor=vec4(vC.rgb,a); ${OUT} }` });
    const pts = new T.Points(g, m); pts.frustumCulled = false; scene.add(pts); const L = Array.from({ length: N }, () => ({ life: 0 })); let next = 0;
    return { m, pts, put(o) { const b = L[next = (next + 1) % N]; Object.assign(b, { g: 0, drag: 0, grow: 0, wait: 0 }, o); b.max = b.life; b.r = rnd(0, 6); b.w = rnd(-1, 1); },
      run(dt) { for (let i = 0; i < N; i++) { const b = L[i]; if (b.life > 0 && b.wait > 0) { b.wait -= dt; Z[i * 2] = 0; continue; } if (b.life > 0) { b.life -= dt; const d = Math.exp(-b.drag * dt); b.vx *= d; b.vy = b.vy * d - b.g * dt; b.vz *= d; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.size += b.grow * dt; if (b.y < -.05) b.life = 0; const u = clamp(b.life / b.max, 0, 1); P[i * 3] = b.x; P[i * 3 + 1] = b.y; P[i * 3 + 2] = b.z; Z[i * 2] = b.size; Z[i * 2 + 1] = b.r + b.w * (1 - u) * 2; const e = b.cool ? 1 - u : 0; C[i * 4] = lerp(b.c[0], b.cool ? b.cool[0] : 0, e); C[i * 4 + 1] = lerp(b.c[1], b.cool ? b.cool[1] : 0, e); C[i * 4 + 2] = lerp(b.c[2], b.cool ? b.cool[2] : 0, e); C[i * 4 + 3] = b.a * Math.min(1, u * 1.7) * Math.min(1, (1 - u) * 12 + .2); } else Z[i * 2] = 0; } g.attributes.position.needsUpdate = g.attributes.aC.needsUpdate = g.attributes.aZ.needsUpdate = true; } };
  };
  const smoke = cloud(2400, 1), glowy = cloud(900, T.AdditiveBlending); smoke.pts.renderOrder = 6; glowy.pts.renderOrder = 7;
  const HOT = [2.6, .75, .06], COOL = [.55, .04, .01], GREY = [.2, .18, .19], PALE = [.5, .47, .48], FOAM = [.8, .93, .98];
  const fire = (x, y, z, s = 1, w = 0) => smoke.put({ x: x + rnd(-.12, .12) * s, y, z: z + rnd(-.12, .12) * s, vx: rnd(-.15, .15), vy: rnd(.7, 1.3) * s, vz: rnd(-.15, .15), size: rnd(.3, .5) * s, grow: -.2 * s, life: rnd(.35, .65), c: HOT, cool: COOL, a: .75, wait: w });
  const puff = (x, y, z, s = 1, c = GREY, life = 1.6, w = 0) => smoke.put({ x: x + rnd(-.1, .1), y, z: z + rnd(-.1, .1), vx: rnd(.1, .5), vy: rnd(.6, 1.1), vz: rnd(-.25, .1), size: rnd(.3, .45) * s, grow: .55 * s, life: life * rnd(.8, 1.2), c, a: .5, drag: .3, wait: w });
  let shake = 0; const flash = water.uFlash.value;
  function boom(x, z, s = 1) {
    shake = Math.max(shake, .22 * s); flash.set(x, z, 3.2 * s); glowy.put({ x, y: .5, z, vx: 0, vy: 0, vz: 0, size: 3.6 * s, grow: 3, life: .22, c: [4, 2.6, 1.3], a: .9 });
    for (let i = 0; i < 20; i++) { const a = rnd(0, tau), r = rnd(.4, 2.6) * s; smoke.put({ x, y: .2, z, vx: Math.cos(a) * r, vy: rnd(.8, 4) * s, vz: Math.sin(a) * r, size: rnd(.5, 1.1) * s, grow: .5, life: rnd(.35, .85), c: HOT, cool: COOL, a: .85, drag: 2.4 }); }
    for (let i = 0; i < 14; i++) { const a = rnd(0, tau), r = rnd(2, 5) * s; glowy.put({ x, y: .2, z, vx: Math.cos(a) * r, vy: rnd(3, 7) * s, vz: Math.sin(a) * r, size: rnd(.08, .16), life: rnd(.6, 1.2), c: [4, 2, .5], cool: COOL, a: 1, g: 9 }); }
    for (let i = 0; i < 12; i++) { const a = rnd(0, tau), r = rnd(.2, 1.1) * s; smoke.put({ x, y: .3, z, vx: Math.cos(a) * r, vy: rnd(1, 3) * s, vz: Math.sin(a) * r, size: rnd(.5, .9) * s, grow: 1.1 * s, life: rnd(1.2, 2.4), c: GREY, a: .62, drag: 1.2, wait: rnd(.05, .2) }); }
  }
  function splash(x, z, s = 1) {
    shake = Math.max(shake, .05 * s); for (let i = 0; i < 26; i++) { const a = rnd(0, tau), r = rnd(0, .75) * s, up = i < 14; smoke.put({ x: x + Math.cos(a) * .1, y: .05, z: z + Math.sin(a) * .1, vx: Math.cos(a) * r * (up ? .5 : 1.7), vy: (up ? rnd(3.4, 6.6) : rnd(1.4, 3)) * s, vz: Math.sin(a) * r * (up ? .5 : 1.7), size: rnd(.22, .5) * s, grow: .45, life: rnd(.7, 1.25), c: FOAM, a: .7, g: 9 }); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * tau; smoke.put({ x, y: .08, z, vx: Math.cos(a) * 1.5, vy: 0, vz: Math.sin(a) * 1.5, size: .3, grow: .5, life: .9, c: FOAM, a: .4, drag: 1.7 }); }
  }

  // ---- Buoys mark the misses ----
  const o = new T.Object3D(), buoys = new T.InstancedMesh(buoyGeo(), matte, 400); buoys.castShadow = true; buoys.receiveShadow = true; buoys.frustumCulled = false; buoys.count = 0; scene.add(buoys);
  const flying = [], waiting = [], ships = new Map(), shells = COLORS.map(c => shellGeo(c)), planes = COLORS.map(() => null);
  const CONF = 240, conf = new T.InstancedMesh(new T.PlaneGeometry(.2, .12), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .5 }), CONF); conf.frustumCulled = false; conf.visible = false; scene.add(conf);
  const flakes = Array.from({ length: CONF }, (_, i) => { conf.setColorAt(i, new T.Color([...COLORS, '#ffffff', '#4cc3f0'][i % 6])); return { x: rnd(-6, 6), y: rnd(0, 9), z: rnd(-4, 5), s: rnd(.8, 1.8), a: rnd(0, 6), w: rnd(1, 4) }; });

  // ---- Where everything goes ----
  const SPOTS = { 2: { b: [[-5.7, 2], [5.7, 2]], i: [[-5.7, -5.9], [5.7, -5.9]] }, 3: { b: [[-5.7, -5.5], [5.7, -5.5], [0, 5.7]], i: [[-13, -4.6], [13, -4.6], [7.6, 6.6]] }, 4: { b: [[-5.6, -5.5], [5.6, -5.5], [-5.6, 5.7], [5.6, 5.7]], i: [[-12.9, -4.6], [12.9, -4.6], [-12.9, 6.6], [12.9, 6.6]] } };
  const spots = () => SPOTS[Math.max(2, Math.min(4, isles.length))];
  let view = 'lobby', winner = -1, shift = 0, shiftNow = 0, shaking = 0, time = 0, seen = null, key = null, ping = null;
  const at = (i, x, y, n) => { const b = spots().b[i], c = S / n; return [b[0] - S / 2 + (x + .5) * c, b[1] - S / 2 + (y + .5) * c]; };
  const home = i => view === 'play' || view === 'over' ? spots().i[i] ?? [0, 0] : [(i - (isles.length - 1) / 2) * 5.6, 0];
  const eye = V(0, 3, 16), look = V(0, 1.6, 0), e1 = V(), l1 = V(), v1 = V(), v2 = V(); let fresh = true;

  function clear() { for (const s of ships.values()) scene.remove(s.g); ships.clear(); for (const f of flying) f.off?.(); flying.length = waiting.length = 0; isles.forEach(s => { s.fall = 0; s.fell = false; s.tower.rotation.set(0, 0, 0); }); }
  const later = (s, fn) => waiting.push({ t: s, fn });

  function throwShell(from, i, x, z, { delay = 0, fly, arc, size = 1, hot = false }) {
    const m = add(shells[i], metal); m.scale.setScalar(size); m.visible = false; const a = V(), b = V(x, 0, z), p = V(), q = V(); let t = -delay, began = false;
    const f = { off: () => scene.remove(m), step(dt) { t += dt; if (t < 0) return true; if (!began) { began = true; const s = isles[from]; s.pitch.updateWorldMatrix(true, false); a.set(1.1, 0, 0).applyMatrix4(s.pitch.matrixWorld); s.kick = 1; m.visible = true; stage.bang?.(size); for (let k = 0; k < 8; k++) { glowy.put({ x: a.x, y: a.y, z: a.z, vx: rnd(-1, 1), vy: rnd(0, 2), vz: rnd(-1, 1), size: rnd(.5, 1.1), life: .25, c: HOT, cool: COOL, a: .9 }); puff(a.x, a.y, a.z, 1.5, PALE, 1.2); } }
      const u = Math.min(1, t / (fly - delay)), at = (k, o) => { o.lerpVectors(a, b, k); o.y = lerp(a.y, 0, k) + 4 * arc * k * (1 - k); return o; }; at(u, p); at(Math.min(1, u + .02), q); if (u >= .98) at(.96, q).sub(p).negate().add(p); m.position.copy(p); m.quaternion.setFromUnitVectors(v1.set(1, 0, 0), v2.subVectors(q, p).normalize());
      for (let n = hot ? 3 : 1; n--;) hot ? (fire(p.x, p.y, p.z, 1.2), puff(p.x, p.y, p.z, .9, PALE, .9)) : puff(p.x, p.y, p.z, .55, PALE, .55); if (u >= 1) { this.off(); return false; } return true; } }; flying.push(f);
  }
  function launch(G, s) {
    const n = G.n, c = S / n, fly = G.t, P = (x, y) => at(s.to, x, y, n);
    if (s.w === 'cannon') { const [x, z] = P(s.x, s.y); throwShell(s.from, s.from, x, z, { delay: .3, fly, arc: 6 }); }
    if (s.w === 'triple') s.path.forEach((q, k) => { const [x, z] = P(q.x, q.y); throwShell(s.from, s.from, x, z, { delay: .25 + k * .13, fly, arc: 6 }); });
    if (s.w === 'rocket') { const [x, z] = P(s.x, s.y); throwShell(s.from, s.from, x, z, { delay: .35, fly, arc: 9, size: 2.1, hot: true }); }
    if (s.w === 'torpedo') {
      const m = add(shells[s.from], metal), dir = [[1, 0], [0, 1], [-1, 0], [0, -1]][s.d], a = P(s.path[0].x, s.path[0].y), b = P(s.path.at(-1).x, s.path.at(-1).y), A = [a[0] - dir[0] * c * 1.6, a[1] - dir[1] * c * 1.6]; m.scale.setScalar(1.7); m.rotation.y = -s.d * Math.PI / 2; let t = 0; stage.bang?.(.4, 'torpedo');
      flying.push({ off: () => scene.remove(m), step(dt) { t += dt; const u = clamp((t - .4) / (fly - .4), 0, 1), x = lerp(A[0], b[0], u), z = lerp(A[1], b[1], u); m.position.set(x, .04, z); for (let k = 0; k < 2; k++) smoke.put({ x: x - dir[0] * .4, y: .08, z: z - dir[1] * .4, vx: dir[1] * rnd(-.5, .5), vy: .1, vz: dir[0] * rnd(-.5, .5), size: .22, grow: .35, life: 1.1, c: FOAM, a: .5 }); if (t >= fly) { this.off(); return false; } return true; } });
    }
    if (s.w === 'raid') {
      planes[s.from] ??= planeGeo(COLORS[s.from]); const m = add(planes[s.from], matte), [x, z] = P(s.x, s.y); m.scale.setScalar(1.7); let t = 0, dropped = 0; stage.bang?.(.4, 'plane'); const order = [...s.path].sort((a, b) => a.x - b.x || a.y - b.y);
      flying.push({ off: () => scene.remove(m), step(dt) { t += dt; const X = x + (t - (fly - .55)) * 9; m.position.set(X, 5 + .15 * Math.sin(t * 2), z); m.rotation.set(Math.sin(t * 1.5) * .06, 0, 0); while (dropped < order.length && t > fly - .95 + dropped * .05) { const q = order[dropped++], [bx, bz] = P(q.x, q.y), b = add(shells[s.from], metal), sx = X, sz = m.position.z + (q.y - s.y) * .3; let u = 0; b.scale.setScalar(.9); const len = Math.max(.3, fly - t); flying.push({ off: () => scene.remove(b), step(d) { u += d / len; b.position.set(lerp(sx, bx, u), 4.8 * (1 - u * u), lerp(sz, bz, u)); b.rotation.z = -.4 - u; if (u >= 1) { this.off(); return false; } return true; } }); } if (t > fly + 3) { this.off(); return false; } return true; } });
    }
  }
  function raise(G, i, s, wreck, delay) {
    const id = i + s.k; if (ships.has(id)) return; const g = new T.Group(), roll = new T.Group(), c = S / G.n, L = SHIPS[s.k].len, [x, z] = at(i, s.x + (s.v ? 0 : (L - 1) / 2), s.y + (s.v ? (L - 1) / 2 : 0), G.n); g.position.set(x, 0, z); g.rotation.y = s.v ? -Math.PI / 2 : 0; g.scale.setScalar(c); g.add(roll); add(shipGeo[s.k](), wreck ? burnt : metal, roll); scene.add(g); roll.position.y = -1.5;
    ships.set(id, { g, roll, wreck, t: -delay, x, z, side: Math.random() < .5 ? -1 : 1, i, s, L: L * c });
  }

  // ---- One frame ----
  function look_(G) {                              // where the camera wants to be
    const n = isles.length, A = innerWidth / innerHeight;
    if (view === 'lobby') { const back = Math.max(1, (n > 2 ? n * 5.6 + (n > 3 ? 6 : 3.4) : 13) / 21 * 1.9 / (A * (1 - shiftNow))); e1.set(Math.sin(time * .07) * (calm ? 0 : 1.6), 3.4, 13.6 * back + 2); l1.set(0, 2.1, 0); return; }
    if (view === 'over' && winner >= 0) { const h = home(winner), a = calm ? .5 : time * .12; e1.set(h[0] + Math.sin(a) * 12, 4.6, h[1] + 12.5); l1.set(h[0], 1.7, h[1]); return; }
    const wide = n === 2 ? 24.4 : 31.4, tall = n === 2 ? 20 : 23.6, d = Math.max(wide / (2 * Math.tan(.297) * A), tall / (2 * Math.tan(.297)) * .9) + (n === 2 ? 3 : 4.5), cz = n === 2 ? -1 : .1;
    e1.set(0, d * .87, cz + d * .5); l1.set(0, 0, cz + .2);
    const to = G?.phase === 'fire' ? G.shot.to : G?.phase === 'aim' && G.aim ? G.aim.to : -1; if (to < 0) return;
    const b = spots().b[to]; let k = G.phase === 'fire' ? .74 : .035; if (G.phase === 'fire' && G.shot.landed && G.shot.out && G.t < 4) { const h = home(to); k = .85; v1.set(h[0] * .9, .6, h[1]); v2.set(h[0] * .8, 7, h[1] + 11); } else { v1.set(b[0], 0, b[1] + .3); v2.set(b[0] * .9, 12.5, b[1] + 11.5); }
    if (calm) k *= .3; e1.lerp(v2, k); l1.lerp(v1, k);
  }
  function draw(G, dt) {
    dt = Math.min(dt, .1); time += dt; uT.value = time;
    const id = G ? G.players.map(p => p.pid).join() + G.mode : null;
    if (G !== key) { key = G; clear(); seen = null; ping = G?.ping?.id; }
    // camera
    shiftNow = lerp(shiftNow, shift, fresh ? 1 : soft(3, dt)); look_(G); const k = fresh ? 1 : soft(G?.phase === 'fire' ? 2.4 : 1.7, dt); eye.lerp(e1, k); look.lerp(l1, k); fresh = false; shaking = shake; shake *= Math.exp(-dt * 5);
    cam.aspect = innerWidth / innerHeight; cam.position.copy(eye); if (!calm) { cam.position.x += Math.sin(time * 61) * shaking; cam.position.y += Math.sin(time * 73 + 1) * shaking; } cam.lookAt(look); shiftNow > .002 ? cam.setViewOffset(innerWidth, innerHeight, innerWidth * shiftNow / 2, 0, innerWidth, innerHeight) : cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    // new marks: anything the game says that has not been shown yet
    const n = G?.n ?? 8; water.uN.value = n;
    if (G) {
      if (!seen) { seen = G.players.map(p => ({ sea: [...p.sea], shot: G.shot?.id ?? 0 })); G.players.forEach((p, i) => { p.fleet.forEach(s => { if (isSunk(G, i, s)) raise(G, i, s, true, -9); }); if (p.out) { isles[i].fall = 1; isles[i].fell = true; } }); launched = G.shot?.id ?? 0; }
      if (G.phase === 'fire' && G.shot.id !== launched) { launched = G.shot.id; if (!G.shot.landed) launch(G, G.shot); }
      G.players.forEach((p, i) => p.sea.forEach((v, c) => { if (!v || seen[i].sea[c]) return; seen[i].sea[c] = 9; const x = c % n, y = Math.floor(c / n), s = G.shot, d = !s ? 0 : s.w === 'torpedo' ? (v === 2 ? 0 : -1) : Math.hypot(x - s.x, y - s.y) * .11, [X, Z] = at(i, x, y, n);
        if (d < 0) { seen[i].sea[c] = v; return; } later(d, () => { if (seen) seen[i].sea[c] = v; v === 2 ? (boom(X, Z, s?.w === 'rocket' ? 1.25 : 1), stage.hit?.()) : (splash(X, Z), stage.miss?.()); }); }));
      G.players.forEach((p, i) => { p.fleet.forEach(s => { if (!ships.has(i + s.k)) { if (isSunk(G, i, s)) raise(G, i, s, true, .7); else if (G.phase === 'over' && !p.gone) raise(G, i, s, false, 1 + Math.random()); } }); if (p.out && !isles[i].fell && (p.gone || G.shot?.landed || G.phase !== 'fire')) { isles[i].fell = true; later(p.gone ? 0 : 1.5, () => { isles[i].fall = .001; const h = home(i); boom(h[0], h[1], 1.7); stage.fall?.(); }); } });
      if (G.ping && G.ping.id !== ping) { ping = G.ping.id; const [x, z] = at(G.ping.to, G.ping.x, G.ping.y, n); water.uPing.value.set(x, z, 0); }
    }
    const pg = water.uPing.value; if (pg.z >= 0) { pg.z += dt; if (pg.z > 2.6) pg.z = -1; } flash.z *= Math.exp(-dt * 7);
    for (let i = waiting.length; i--;) if ((waiting[i].t -= dt) <= 0) waiting.splice(i, 1)[0].fn();
    for (let i = flying.length; i--;) if (!flying[i].step(dt)) flying.splice(i, 1);
    // squares
    cellD.data.fill(0); for (let i = 3; i < cellD.data.length; i += 4) cellD.data[i] = 255; const put = (i, x, y, ch, v) => { cellD.data[(y * 40 + i * n + x) * 4 + ch] = v; };
    let bn = 0; const play = G && view === 'play';
    isles.forEach((_, i) => { water.uB.value[i].set(spots().b[i]?.[0] ?? 0, spots().b[i]?.[1] ?? 0, play || (G && view === 'over') ? 1 : 0); water.uGlow.value[i] = lerp(water.uGlow.value[i], G && G.phase === 'aim' && G.aim?.to === i ? 1.4 : 0, soft(5, dt)); }); for (let i = isles.length; i < 4; i++) water.uB.value[i].z = 0;
    if (G && seen) G.players.forEach((p, i) => { const sunk = new Set(p.fleet.filter(s => (ships.get(i + s.k)?.t ?? -1) > 0 && isSunk(G, i, s)).flatMap(s => cellsOf(s).map(c => c.y * n + c.x)));
      seen[i].sea.forEach((v, c) => { if (!v || v === 9) return; const x = c % n, y = Math.floor(c / n); put(i, x, y, 0, v === 2 ? sunk.has(c) ? 150 : 100 : 50); const [X, Z] = at(i, x, y, n), up = swell(X, Z, time);
        if (v === 1 && bn < 400) { o.position.set(X, up + .02, Z); o.rotation.set(Math.sin(time * 1.4 + c) * .12, 0, Math.cos(time * 1.2 + c * 2) * .12); o.scale.setScalar(8 / n * 1.05); o.updateMatrix(); buoys.setMatrixAt(bn++, o.matrix); }
        if (v === 2) { const s = sunk.has(c); if (Math.random() < dt * (s ? 1.4 : 9)) fire(X, up + .1, Z, s ? .8 : 1.15); if (Math.random() < dt * (s ? 1 : 2.2)) puff(X, up + .35, Z, .8, GREY, 1.7); } }); });
    buoys.count = bn; buoys.instanceMatrix.needsUpdate = true;
    if (G?.phase === 'aim' && G.aim && G.aim.x >= 0 && !G.players[G.aim.to].out) for (const c of area(G, G.aim)) put(G.aim.to, c.x, c.y, 1, G.players[G.aim.to].sea[c.y * n + c.x] ? 90 : 230);
    if (G?.phase === 'fire' && !G.shot.landed) for (const c of G.shot.w === 'torpedo' ? area(G, G.shot) : G.shot.path) put(G.shot.to, c.x, c.y, 1, 120);
    cellK.putImageData(cellD, 0, 0); cellT.needsUpdate = true;
    // islands
    isles.forEach((s, i) => {
      const h = home(i), p = G?.players[i]; if (s.at !== view) { s.at = view; } s.rise = Math.min(1, s.rise + dt / 1.5); s.g.position.set(h[0], (smooth(s.rise) - 1) * 4.2, h[1]); s.g.rotation.y = G ? 0 : i * .4 - .3; water.uI.value[i].set(h[0], h[1], smooth(s.rise * 1.5 - .5));
      const mine = G && (G.phase === 'aim' || G.phase === 'fire') && G.turn === i, to = mine ? spots().b[G.phase === 'fire' ? G.shot.to : G.aim.to] : null, turnTo = to ? Math.atan2(-(to[1] - h[1]), to[0] - h[0]) : null;
      const near = (a, b, r) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * r; s.yaw = near(s.yaw, turnTo ?? (h[0] > 0 && G ? Math.PI : 0) + (G ? 0 : Math.sin(time * .3 + i) * .5 - .7), soft(3.5, dt)); s.gun.rotation.y = s.yaw - s.g.rotation.y; s.pitch.rotation.z = lerp(s.pitch.rotation.z, mine ? .85 : .25, soft(3, dt)); s.kick *= Math.exp(-dt * 6); s.barrel.position.x = -.28 * s.kick;
      if (s.fall > 0 && s.fall < 1) { s.fall = Math.min(1, s.fall + dt / 1.7); if (Math.random() < dt * 24) puff(h[0], .9, h[1], 1.6, GREY, 2); } if (s.fall) { const f = s.fall ** 2.2; s.tower.rotation.set(0, 0, f * 1.32); s.tower.position.y = .58 - f * .08; if (Math.random() < dt * 5) puff(h[0], 1, h[1], 1.1, GREY, 2.4); if (Math.random() < dt * 9) fire(h[0] + .1, .85, h[1] + .1, 1.1); } else s.tower.position.y = .58;
      const lamp = s.fall ? (mine ? .5 : 0) : mine ? 1 : !G || G.phase === 'place' || (G.phase === 'over' && i === winner) ? .75 : .12; s.light = lerp(s.light, p?.gone ? 0 : lamp, soft(4, dt)); s.bm.uniforms.uA.value = s.light * (view === 'play' ? .3 : .13); s.bm.uniforms.uC.value.set(s.fall ? '#7dffc8' : '#ffd996'); s.bulb.material.color.set(s.fall ? '#7dffc8' : '#ffe9b8').multiplyScalar(.25 + s.light * 3.2); s.beam.visible = s.light > .02;
      s.by = turnTo !== null && !s.fall ? near(s.by, turnTo, soft(2.5, dt)) : s.by + dt * .5; s.beam.rotation.set(0, s.by - s.g.rotation.y, mine ? -.1 : -.02);
      if (G?.phase === 'over' && i === winner && Math.random() < dt * 1.6) { const x = h[0] + rnd(-6, 6), y = rnd(5, 8.5), z = h[1] - rnd(3, 9), c = new T.Color(COLORS[Math.floor(rnd(0, 4))]), cc = [c.r * 3.5, c.g * 3.5, c.b * 3.5]; stage.pop?.(); for (let q = 0; q < 34; q++) { const a = rnd(0, tau), b = Math.acos(rnd(-1, 1)), r = rnd(2.4, 3.1); glowy.put({ x, y, z, vx: Math.sin(b) * Math.cos(a) * r, vy: Math.cos(b) * r, vz: Math.sin(b) * Math.sin(a) * r, size: .26, life: rnd(.9, 1.5), c: cc, a: 1, g: 1.6, drag: 1.1 }); } }
    });
    // ships that have come up: wrecks list and burn, survivors ride the swell
    for (const s of ships.values()) { const was = s.t; s.t += dt; if (s.t < 0) continue; if (was < 0 && s.wreck) { stage.sink?.(); for (let q = 0; q < 16; q++) splash(s.x + (s.s.v ? 0 : rnd(-.5, .5) * s.L), s.z + (s.s.v ? rnd(-.5, .5) * s.L : 0), .55); }
      const u = smooth(s.t / 1.1), w = swell(s.x, s.z, time); if (s.wreck) { const d = smooth((s.t - 1) / 2.2); s.roll.position.y = lerp(-1.4, .06, u) - d * .1 + w; s.roll.rotation.set(s.side * (.12 * u + d * .3) + Math.sin(time * .8 + s.x) * .03, 0, s.side * d * .07); } else { s.roll.position.y = lerp(-1.4, .05, u) + w; s.roll.rotation.set(Math.sin(time * .9 + s.x) * .05, 0, Math.sin(time * .7 + s.z) * .02); } }
    conf.visible = view === 'over' && winner >= 0 && !calm; if (conf.visible) { const h = home(winner); flakes.forEach((f, i) => { f.y -= f.s * dt; if (f.y < 0) f.y = 9; o.position.set(h[0] + f.x + Math.sin(time * f.w + f.a) * .4, f.y, h[1] + f.z); o.rotation.set(time * f.w, f.a + time, time * f.w * .7); o.scale.setScalar(1); o.updateMatrix(); conf.setMatrixAt(i, o.matrix); }); conf.instanceMatrix.needsUpdate = true; o.rotation.set(0, 0, 0); }
    smoke.run(dt); glowy.run(dt); gl.render(scene, cam);
    if (dt > .042 && !fixed) { if (++slow > 40 && ratio > .7) { ratio *= .8; slow = 0; size(); } } else slow = Math.max(0, slow - .5);
  }
  let launched = 0;
  const size = () => { gl.setPixelRatio(ratio); gl.setSize(innerWidth, innerHeight, false); smoke.m.uniforms.uH.value = glowy.m.uniforms.uH.value = innerHeight * ratio / 2; }; addEventListener('resize', size); size();
  const px = v => { v.project(cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; };
  const stage = {
    draw,
    islands(n) { while (isles.length > n) scene.remove(isles.pop().g); while (isles.length < n) isles.push(makeIsle(isles.length)); for (let i = 0; i < 4; i++) if (i >= n) water.uI.value[i].z = 0; },
    view(name, i = -1, side = 0) { if ((name === 'lobby') !== (view === 'lobby')) fresh = true; view = name; winner = i; shift = side; },
    foot(i) { const h = home(i); if (view === 'play' && isles.length === 2) return px(v1.set(h[0] + 4.1, 0, h[1] - .9)); return px(v1.set(h[0], 0, h[1] + (view === 'lobby' ? 2 : 1.9))); },
    sea(i) { const b = spots().b[i]; return px(v1.set(b[0], 0, b[1])); },
  };
  return stage;
}
