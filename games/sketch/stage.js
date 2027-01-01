// The desk on the car screen. The desk, pens and rubber are 3D renders made ahead of time (tools/scene.py);
// the ink, the pen's movement and the turning page are drawn live on top.
import { Sheet, W, H, INKS } from './ink.js';
const D = { w: 2880, h: 1800, x: 439.66, y: 462.43, pw: 1677.33, ph: 945.86, hinge: 419.99 }, EYE = 6000, TOOL = 640;   // everything below is measured on the desk picture
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('missing ' + src)); i.src = src; });
const ease = t => t * t * (3 - 2 * t), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

const HEAD = '#version 300 es\nprecision highp float;\n';
const QUAD = HEAD + `in vec2 p; uniform vec4 box; uniform vec3 view; uniform vec2 size; uniform vec4 turn; out vec2 uv;
void main(){ uv=p; vec2 q=box.xy+p*box.zw; vec2 d=q-turn.xy; q=turn.xy+vec2(d.x*turn.z-d.y*turn.w,d.x*turn.w+d.y*turn.z); q=(q*view.z+view.xy)/size; gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0,1); }`;
const INK = `
float grain(vec2 q){ return texture(noise,q/256.).r*.6+texture(noise,q/97.).r*.4; }
vec3 inked(vec3 paper,vec2 at,sampler2D ink){                 // felt tip soaking into paper, a little uneven where the paper is rough
  vec4 k=texture(ink,at); if(k.a<.004) return paper; vec3 c=k.rgb/k.a; float g=grain(at*vec2(1596,900));
  float a=k.a*(.93+.07*smoothstep(.3,.6,g)); return paper*mix(vec3(1),mix(c,vec3(1),.05*(1.-g)),a); }`;
const DESK = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D desk,ink,wet,noise; uniform vec4 paper; uniform vec3 fall;` + INK + `
void main(){ vec3 c=texture(desk,uv).rgb; vec2 at=(uv*vec2(${D.w}.,${D.h}.)-paper.xy)/paper.zw;
  if(at.x>=0.&&at.y>=0.&&at.x<=1.&&at.y<=1.){ c=inked(c,at,ink);
    vec2 e=vec2(1.6/1596.,1.6/900.); float w=texture(wet,at).a, a=texture(ink,at).a;
    float n=texture(ink,at+e).a-texture(ink,at-e).a; c*=1.-.1*w*a; c+=w*(max(n,0.)*.38+a*.05*grain(at*vec2(500,2600))); }  // fresh ink stands up and shines
  if(fall.z>0.&&at.x>-.01&&at.x<1.03&&at.y>fall.x){ float s=smoothstep(fall.x,fall.x+.05,at.y)*(1.-smoothstep(fall.y-.2,fall.y+.14,at.y)); c*=1.-.42*fall.z*s*smoothstep(-.01,.05,at.x); }
  o=vec4(c,1); }`;
const TOOLS = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D tools,mask; uniform vec3 tint; uniform vec2 pick; uniform float show;
void main(){ vec2 q=vec2((uv.x+pick.x)*.5,uv.y); if(pick.y>.5){ float s=texture(mask,q).g; o=vec4(0,0,.05,1)*s*.42*show; return; }
  vec4 t=texture(tools,q); float m=texture(mask,q).r; vec3 c=t.rgb*mix(vec3(1),tint,m)+m*max(t.r-.86,0.)*2.2; o=vec4(c,1)*t.a*show; }`;
const PAGEV = HEAD + `in vec4 p; uniform vec3 view; uniform vec2 size,eye; out vec2 at; out float bend; out vec2 rest;
void main(){ vec2 q=eye+(p.xy-eye)*(${EYE}./(${EYE}.-p.z)); at=vec2(p.x,p.w); bend=p.z; q=(q*view.z+view.xy)/size; gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0,1); rest=vec2(p.x,p.w); }`;
const PAGE = HEAD + `in vec2 at; in vec2 rest; in float bend; out vec4 o; uniform sampler2D desk,ink,noise; uniform vec4 paper; uniform float hinge,show; uniform float slope[49];` + INK + `
void main(){ float v=(rest.y), f=clamp(v,0.,1.)*48.; int i=int(min(f,47.)); float a=mix(slope[i],slope[i+1],f-float(i));
  vec2 home=vec2(rest.x,hinge+v*(paper.y+paper.w-hinge)); vec2 q=(home-paper.xy)/paper.zw; vec3 c;
  bool front=cos(a)>0.; vec3 blank=vec3(.955,.95,.93);
  if(front){ c=texture(desk,vec2(home.x,max(home.y,paper.y+4.))/vec2(${D.w}.,${D.h}.)).rgb; if(q.y>0.) c=inked(c,q,ink); }
  else { c=blank; if(q.y>0.) c=mix(c,inked(c,q,ink),.13); }                                  // the drawing shows faintly through the back
  float l=front?mix(1.,.62,smoothstep(0.,1.5,a)):mix(.66,.98,smoothstep(1.6,3.,a)); c*=l;
  o=vec4(c,1)*show; }`;

export async function makeStage(canvas) {
  const [desk, tools, mask] = await Promise.all(['desk-wide', 'tools', 'tools-mask'].map(n => load(new URL(`art/${n}.webp`, import.meta.url).href)));
  const sheet = new Sheet(1.05), queue = [], pen = { x: W * .7, y: H * 1.3, tx: W * .7, ty: H * 1.3, ink: 1, down: false, lift: 1, show: 0, still: 9, lean: 0, speed: 0 };
  const wet = document.createElement('canvas'); wet.width = W / 3; wet.height = H / 3; const wx = wet.getContext('2d'); wx.lineCap = 'round'; let damp = 0, wetNew = true;
  let cw = 1, ch = 1, dpr = 1, area = null, view = null, goal = null, flip = null;
  const brush = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' }) ? gpu() : flat();

  function fit() {                                // zoom and slide the desk so the pad fills the space it has been given
    const r = canvas.getBoundingClientRect(); dpr = Math.min(1.5, devicePixelRatio || 1); cw = r.width || 1; ch = r.height || 1;
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); if (!area) return;
    const a = area(cw, ch), top = D.hinge - 26, bx = D.x - 8, bw = D.pw + 16, bh = D.y + D.ph + 14 - top, s = Math.min(a.w / bw, a.h / bh);
    let ox = a.x + (a.w - bw * s) / 2 - bx * s, oy = a.y + (a.h - bh * s) / 2 - top * s;
    if (D.w * s >= cw) ox = clamp(ox, (a.see ?? cw) - D.w * s, 0); if (D.h * s >= ch) oy = clamp(oy, ch - D.h * s, 0);
    goal = { x: ox, y: oy, s }; view ??= { ...goal };
  }
  addEventListener('resize', () => { fit(); view = goal && { ...goal }; });

  function advance(dt) {                          // draw what has arrived, spread over a few frames so the line flows
    let n = queue.length ? Math.max(1, Math.ceil(queue.length * (1 - Math.exp(-dt * 9)))) : 0; pen.speed *= Math.exp(-dt * 12);
    while (n-- > 0) one(queue.shift(), true);
    const k = 1 - Math.exp(-dt * 30), vx = (pen.tx - pen.x) * k; pen.x += vx; pen.y += (pen.ty - pen.y) * k; pen.still += dt;
    pen.lean += (clamp(vx * .006, -.12, .12) - pen.lean) * (1 - Math.exp(-dt * 8));
    pen.lift += ((pen.down ? 0 : 1) - pen.lift) * (1 - Math.exp(-dt * 14)); const near = pen.still < (pen.down ? 6 : 1.6); if (!near && !pen.down) { pen.tx += dt * 420; pen.ty += dt * 520; }
    pen.show += ((near ? 1 : 0) - pen.show) * (1 - Math.exp(-dt * 9));
    if (damp > 0) { damp -= dt; wetNew = true; wx.globalCompositeOperation = 'destination-out'; wx.fillStyle = `rgba(0,0,0,${Math.min(1, dt * 1.6)})`; wx.fillRect(0, 0, W / 3, H / 3); if (damp <= 0) wx.clearRect(0, 0, W / 3, H / 3); }
  }
  function one(ev, live) {
    const k = ev[0], from = sheet.cur?.p.slice(-2); sheet.apply(ev); if (!live) return; const c = sheet.cur;
    if (k === 'd' || k === 'm') { if (!c) return; const [x, y] = c.p.slice(-2); if (k === 'd' && pen.show < .1) { pen.x = x + 160; pen.y = y + 200; } pen.speed = Math.min(3, pen.speed + Math.hypot(x - pen.tx, y - pen.ty) / 60 * (k === 'm')); pen.tx = x; pen.ty = y; pen.ink = c.ink; pen.down = true; pen.still = 0;
      if (c.ink) { wx.globalCompositeOperation = 'source-over'; wx.strokeStyle = '#000'; wx.lineWidth = c.r * 2 / 3 + 1; wx.beginPath(); wx.moveTo((from?.[0] ?? x) / 3, (from?.[1] ?? y) / 3); wx.lineTo(x / 3, y / 3 + .01); wx.stroke(); damp = 3; } }
    else { pen.down = false; if (k === 'f') { pen.ink = ev[1]; pen.tx = ev[2]; pen.ty = ev[3]; pen.still = 0; pen.lift = 0; } }
  }

  // ---- With the graphics chip ----
  function gpu() {
    const gl = canvas.getContext('webgl2'); let lost = false; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; setTimeout(() => location.reload(), 800); });
    const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; return { p, u: n => u[n] ??= gl.getUniformLocation(p, n) }; };
    const tex = (unit, src, wrap = gl.CLAMP_TO_EDGE, mip = false, pre = true) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pre); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, a, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mip) gl.generateMipmap(gl.TEXTURE_2D); return t; };
    const put = (unit, src) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); };
    const speck = document.createElement('canvas'); speck.width = speck.height = 256; { const x = speck.getContext('2d'), a = x.createImageData(256, 256); for (let i = 0; i < a.data.length; i += 4) { a.data[i] = a.data[i + 1] = a.data[i + 2] = Math.random() * 255; a.data[i + 3] = 255; } x.putImageData(a, 0, 0); }
    // units: 0 desk, 1 ink, 2 wet, 3 noise, 4 tools, 5 mask, 6 the page being turned
    tex(0, desk, gl.MIRRORED_REPEAT, true); tex(1, sheet.canvas); tex(2, wet); tex(3, speck, gl.REPEAT, true); tex(4, tools, gl.CLAMP_TO_EDGE, true); tex(5, mask, gl.CLAMP_TO_EDGE, true); tex(6, sheet.canvas);
    const P = { desk: prog(QUAD, DESK), tools: prog(QUAD, TOOLS), page: prog(PAGEV, PAGE) };
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const strip = gl.createBuffer(), verts = new Float32Array(49 * 2 * 4), slope = new Float32Array(49); gl.enableVertexAttribArray(0);
    const use = q => { gl.useProgram(q.p); gl.uniform3f(q.u('view'), view.x, view.y, view.s); gl.uniform2f(q.u('size'), cw, ch); };
    const box = (q, x, y, w, h, tx = 0, ty = 0, a = 0) => { gl.uniform4f(q.u('box'), x, y, w, h); gl.uniform4f(q.u('turn'), tx, ty, Math.cos(a), Math.sin(a)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    const sprite = (q, which, shadow, x, y, s, a, show) => { gl.uniform2f(q.u('pick'), which, shadow); gl.uniform1f(q.u('show'), show); box(q, x - 30 * s, y - 30 * s, TOOL * s, TOOL * s, x, y, a); };
    return {
      keep() { put(6, sheet.canvas); },
      paint() {
        if (lost) return; if (sheet.dirty) { put(1, sheet.canvas); sheet.dirty = false; } if (wetNew) { put(2, wet); wetNew = false; }
        gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND);
        let fall = [0, 0, 0], L = D.y + D.ph - D.hinge, end = 0;
        if (flip) {                               // bend the page: the free edge leads, the part near the spiral follows
          let y = D.hinge, z = 0, foot = -1; const e = flip.t;
          for (let i = 0; i <= 48; i++) { const s = i / 48, a = Math.PI * ease(clamp(e * 1.75 - .75 * (1 - s) * (1 - e * .2), 0, 1)); slope[i] = a; if (i) { y += L / 48 * Math.cos(a); z += L / 48 * Math.sin(a); } if (foot < 0 && z > 6) foot = y; verts.set([D.x, y, z, s, D.x + D.pw, y, z, s], i * 8); }
          end = y + z * .5; if (foot < 0) foot = D.y + D.ph; fall = [(foot - D.y) / D.ph, Math.max(end, foot) / D.ph - D.y / D.ph + .1, clamp(e * 6, 0, 1) * (1 - ease(clamp(e * 1.5 - .4, 0, 1)))];
        }
        let q = P.desk; use(q); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        [['desk', 0], ['ink', 1], ['wet', 2], ['noise', 3]].forEach(([n, i]) => gl.uniform1i(q.u(n), i)); gl.uniform4f(q.u('paper'), D.x, D.y, D.pw, D.ph); gl.uniform3f(q.u('fall'), ...fall);
        // Cover the whole screen even where the picture runs out; it mirrors past its edges.
        gl.uniform4f(q.u('box'), 0, 0, D.w, D.h); const x0 = Math.floor(-view.x / view.s / D.w), x1 = Math.ceil((cw - view.x) / view.s / D.w), y0 = Math.floor(-view.y / view.s / D.h), y1 = Math.ceil((ch - view.y) / view.s / D.h);
        for (let i = x0; i < x1; i++) for (let j = y0; j < y1; j++) { if (i || j) gl.uniform4f(q.u('paper'), -9e5, 0, 1, 1); else gl.uniform4f(q.u('paper'), D.x, D.y, D.pw, D.ph); box(q, i % 2 ? (i + 1) * D.w : i * D.w, j % 2 ? (j + 1) * D.h : j * D.h, i % 2 ? -D.w : D.w, j % 2 ? -D.h : D.h); }
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        if (pen.show > .01) {
          q = P.tools; use(q); gl.uniform1i(q.u('tools'), 4); gl.uniform1i(q.u('mask'), 5); gl.uniform3f(q.u('tint'), ...rgb(INKS[pen.ink || 1]));
          const s = .86 + pen.lift * .05, x = D.x + pen.x / W * D.pw, y = D.y + pen.y / H * D.ph, up = pen.lift * 26, w = pen.ink ? 0 : 1, off = w ? -26 : 0;
          sprite(q, w, 1, x + off + 14 + up * 1.4, y + off + 20 + up * 1.6, s, pen.lean, pen.show); sprite(q, w, 0, x + off + up * .3, y + off - up * .5, s, pen.lean, pen.show);
        }
        if (flip) {
          q = P.page; use(q); [['desk', 0], ['ink', 6], ['noise', 3]].forEach(([n, i]) => gl.uniform1i(q.u(n), i)); gl.uniform4f(q.u('paper'), D.x, D.y, D.pw, D.ph); gl.uniform2f(q.u('eye'), D.w / 2, D.h / 2); gl.uniform1f(q.u('hinge'), D.hinge); gl.uniform1f(q.u('show'), 1 - ease(clamp(flip.t * 5 - 4, 0, 1))); gl.uniform1fv(q.u('slope[0]'), slope);
          gl.bindBuffer(gl.ARRAY_BUFFER, strip); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 98);
        }
      },
    };
  }
  // ---- Without it: the same desk and ink, but the page fades instead of turning ----
  function flat() {
    const x = canvas.getContext('2d'), old = document.createElement('canvas');
    return {
      flat: true, keep() { old.width = sheet.canvas.width; old.height = sheet.canvas.height; old.getContext('2d').drawImage(sheet.canvas, 0, 0); },
      paint() {
        x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#3458c8'; x.fillRect(0, 0, canvas.width, canvas.height); x.setTransform(dpr * view.s, 0, 0, dpr * view.s, dpr * view.x, dpr * view.y);
        x.drawImage(desk, 0, 0, D.w, D.h); x.globalCompositeOperation = 'multiply'; x.drawImage(sheet.canvas, D.x, D.y, D.pw, D.ph); if (flip) { x.globalAlpha = 1 - flip.t; x.drawImage(old, D.x, D.y, D.pw, D.ph); x.globalAlpha = 1; } x.globalCompositeOperation = 'source-over';
        if (pen.show > .01) { x.globalAlpha = pen.show; const X = D.x + pen.x / W * D.pw, Y = D.y + pen.y / H * D.ph - pen.lift * 14; x.drawImage(tools, pen.ink ? 0 : 512, 0, 512, 512, X - 26, Y - 26, 550, 550); if (pen.ink) { x.fillStyle = INKS[pen.ink]; x.beginPath(); x.arc(X, Y, 9, 0, 7); x.fill(); } x.globalAlpha = 1; }
      },
    };
  }

  return {
    sheet, pen, flat: !!brush.flat, get busy() { return queue.length > 0; }, get turning() { return !!flip; },
    place(fn, now) { area = fn; fit(); if (now) view = { ...goal }; },
    // Where the paper will be on the screen, for things drawn over it in HTML.
    paper() { const v = goal ?? { x: 0, y: 0, s: 1 }; return { x: v.x + D.x * v.s, y: v.y + D.y * v.s, w: D.pw * v.s, h: D.ph * v.s }; },
    feed(events) { for (const e of events) { if (e[0] === 'm') for (let i = 1; i < e.length; i += 2) queue.push(['m', e[i], e[i + 1]]); else queue.push(e); } },
    flush() { while (queue.length) one(queue.shift(), true); },
    restore(events) { sheet.reset(); queue.length = 0; for (const e of events) sheet.apply(e); },
    turn() { this.flush(); pen.down = false; pen.still = 9; if (sheet.empty) { sheet.reset(); return false; } brush.keep(); sheet.reset(); wx.clearRect(0, 0, W / 3, H / 3); damp = 0; wetNew = true; flip = { t: 0 }; return true; },
    draw(dt) {
      if (!goal) return; const k = 1 - Math.exp(-dt * 6); for (const n of ['x', 'y', 's']) view[n] += (goal[n] - view[n]) * k;
      if (flip) { flip.t += dt / .95; if (flip.t >= 1) flip = null; } advance(dt); brush.paint();
    },
  };
}
