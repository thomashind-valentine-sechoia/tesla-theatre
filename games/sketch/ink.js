// The drawing itself. The phone and the car run this same file on the same list of events, so they always end up with the same picture.
// Events: ['d', colour, size, x, y] pen down · ['m', x, y, x, y, …] pen moves · ['u'] pen up · ['f', colour, x, y] fill · ['z'] undo · ['c'] clear
export const W = 1596, H = 900, SIZES = [9, 18, 38, 84];
export const INKS = ['#ffffff', '#1d1f26', '#878d97', '#8a5530', '#e5352b', '#ff8a1f', '#ffd21f', '#7ccf3a', '#1f8a46', '#4fb9f0', '#2456d6', '#8440c8', '#ff7fb5'];   // 0 is the rubber
const Q = 3, CH = H / Q, num = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;

export function clean(ev) {                       // messages come from outside, so check them before drawing
  if (!Array.isArray(ev)) return false; const [k, a, b, c, d] = ev;
  if (k === 'u' || k === 'z' || k === 'c') return true;
  if (k === 'd') return Number.isInteger(a) && !!INKS[a] && !!SIZES[b] && num(c, -200, W + 200) && num(d, -200, H + 200);
  if (k === 'f') return a > 0 && !!INKS[a] && num(b, 0, W - 1) && num(c, 0, H - 1);
  return k === 'm' && ev.length % 2 === 1 && ev.length < 600 && ev.slice(1).every(v => num(v, -200, W + 200));
}

export class Sheet {
  constructor(scale = 1, canvas = document.createElement('canvas'), wide = W) {
    this.wide = wide;
    this.canvas = canvas; canvas.width = Math.round(wide * scale); canvas.height = Math.round(H * scale); this.scale = scale;
    this.x = canvas.getContext('2d'); this.reset();
  }
  reset() { this.ops = []; this.cur = null; this.wipe(); }
  wipe() { this.x.setTransform(1, 0, 0, 1, 0, 0); this.x.clearRect(0, 0, this.canvas.width, this.canvas.height); this.x.setTransform(this.scale, 0, 0, this.scale, 0, 0); this.x.lineCap = this.x.lineJoin = 'round'; this.cells = null; this.celled = 0; this.dirty = true; }
  get empty() { let i = this.ops.length; return !i || this.ops[i - 1].k === 'c'; }
  apply(ev) {
    const k = ev[0]; this.dirty = true;
    if (k === 'd') { this.cur = { k, ink: ev[1], r: SIZES[ev[2]] / 2, p: [ev[3], ev[4]] }; this.ops.push(this.cur); this.dot(this.cur); }
    else if (k === 'm') { if (this.cur) for (let i = 1; i < ev.length; i += 2) { this.cur.p.push(ev[i], ev[i + 1]); this.bit(this.cur, this.cur.p.length / 2 - 1); } }
    else if (k === 'u') { if (this.cur) this.tail(this.cur); this.cur = null; }
    else if (k === 'f') { const op = { k, ink: ev[1], x: ev[2], y: ev[3] }; this.cur = null; this.ops.push(op); this.fill(op); }
    else if (k === 'c') { this.cur = null; if (this.ops.length) { this.ops.push({ k }); this.wipe(); } }
    else if (k === 'z') { this.cur = null; this.ops.pop(); this.replay(); }
  }
  replay() {
    this.wipe(); let from = 0; this.ops.forEach((o, i) => { if (o.k === 'c') from = i + 1; }); this.celled = from;
    for (const o of this.ops.slice(from)) { if (o.k === 'f') this.fill(o); else { this.dot(o); for (let i = 1; i < o.p.length / 2; i++) this.bit(o, i); this.tail(o); } }
  }
  // ---- Lines, smoothed by curving through the middle of each pair of points ----
  pen(o) { const x = this.x; x.globalCompositeOperation = o.ink ? 'source-over' : 'destination-out'; x.strokeStyle = x.fillStyle = INKS[o.ink]; x.lineWidth = o.r * 2; return x; }
  dot(o) { const x = this.pen(o); x.beginPath(); x.arc(o.p[0], o.p[1], o.r, 0, 7); x.fill(); }
  bit(o, i) {
    const p = o.p, x = this.pen(o), at = j => [p[2 * j], p[2 * j + 1]], [bx, by] = at(i - 1), [cx, cy] = at(i), [ax, ay] = i > 1 ? at(i - 2) : [bx, by];
    x.beginPath(); x.moveTo((ax + bx) / 2, (ay + by) / 2); x.quadraticCurveTo(bx, by, (bx + cx) / 2, (by + cy) / 2); x.stroke();
  }
  tail(o) { const n = o.p.length; if (n < 4) return; const x = this.pen(o); x.beginPath(); x.moveTo((o.p[n - 4] + o.p[n - 2]) / 2, (o.p[n - 3] + o.p[n - 1]) / 2); x.lineTo(o.p[n - 2], o.p[n - 1]); x.stroke(); }
  // ---- Fill. It works on a coarse copy of the picture made with plain arithmetic, so every device finds the same edges ----
  grid(until) {
    const CW = this.wide / Q;
    this.cells ??= new Uint8Array(CW * CH);
    for (; this.celled < until; this.celled++) {
      const o = this.ops[this.celled]; if (o.k === 'c') { this.cells.fill(0); continue; } if (o.k !== 'd') continue;    // fills mark their own cells
      const r = Math.max(1.05, o.r / Q), p = o.p, n = p.length / 2; let x = p[0] / Q, y = p[1] / Q; this.rod(x, y, x, y, r, o.ink);
      for (let i = 1; i < n; i++) {               // follow the same curves that were drawn
        const bx = p[2 * i - 2] / Q, by = p[2 * i - 1] / Q, ex = (bx + p[2 * i] / Q) / 2, ey = (by + p[2 * i + 1] / Q) / 2, parts = Math.max(1, Math.min(10, Math.ceil(Math.sqrt((ex - x) * (ex - x) + (ey - y) * (ey - y)) / 4))), sx = x, sy = y;
        for (let j = 1; j <= parts; j++) { const t = j / parts, u = 1 - t, X = u * u * sx + 2 * u * t * bx + t * t * ex, Y = u * u * sy + 2 * u * t * by + t * t * ey; this.rod(x, y, X, Y, r, o.ink); x = X; y = Y; }
      }
      this.rod(x, y, p[2 * n - 2] / Q, p[2 * n - 1] / Q, r, o.ink);
    }
    return this.cells;
  }
  rod(ax, ay, bx, by, r, ink) {
    const CW = this.wide / Q;
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, x0 = Math.max(0, Math.floor(Math.min(ax, bx) - r)), x1 = Math.min(CW - 1, Math.ceil(Math.max(ax, bx) + r)), y0 = Math.max(0, Math.floor(Math.min(ay, by) - r)), y1 = Math.min(CH - 1, Math.ceil(Math.max(ay, by) + r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + .5 - ax, py = y + .5 - ay, t = l ? Math.max(0, Math.min(1, (px * dx + py * dy) / l)) : 0, ex = px - dx * t, ey = py - dy * t;
      if (ex * ex + ey * ey <= r * r) this.cells[y * CW + x] = ink;
    }
  }
  fill(o) {
    const CW = this.wide / Q;
    const at = this.ops.indexOf(o), c = this.grid(at); this.celled = at + 1;
    const start = Math.floor(o.y / Q) * CW + Math.floor(o.x / Q), was = c[start]; if (was === o.ink) return;
    const hit = new Uint8Array(CW * CH), todo = [start]; hit[start] = 1;
    while (todo.length) {
      const i = todo.pop(), x = i % CW; c[i] = o.ink;
      if (x && !hit[i - 1] && c[i - 1] === was) { hit[i - 1] = 1; todo.push(i - 1); }
      if (x < CW - 1 && !hit[i + 1] && c[i + 1] === was) { hit[i + 1] = 1; todo.push(i + 1); }
      if (i >= CW && !hit[i - CW] && c[i - CW] === was) { hit[i - CW] = 1; todo.push(i - CW); }
      if (i < CW * (CH - 1) && !hit[i + CW] && c[i + CW] === was) { hit[i + CW] = 1; todo.push(i + CW); }
    }
    // Spread a little, so the colour reaches under the lines around it.
    const m = document.createElement('canvas'); m.width = CW; m.height = CH; const mx = m.getContext('2d'), im = mx.createImageData(CW, CH), v = parseInt(INKS[o.ink].slice(1), 16), R = was ? 1 : 2;
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      if (!hit[y * CW + x]) continue; const inside = x && y && x < CW - 1 && y < CH - 1 && hit[y * CW + x - 1] && hit[y * CW + x + 1] && hit[(y - 1) * CW + x] && hit[(y + 1) * CW + x];
      for (let b = inside ? 0 : -R; b <= (inside ? 0 : R); b++) for (let a = inside ? 0 : -R; a <= (inside ? 0 : R); a++) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= CW || Y >= CH) continue; const i = (Y * CW + X) * 4; im.data[i] = v >> 16; im.data[i + 1] = v >> 8 & 255; im.data[i + 2] = v & 255; im.data[i + 3] = 255; }
    }
    mx.putImageData(im, 0, 0); const x = this.x; x.globalCompositeOperation = was ? 'source-over' : 'destination-over'; x.imageSmoothingQuality = 'high'; x.drawImage(m, 0, 0, this.wide, H);
  }
  picture(width = 480) {                          // a small copy for the gallery
    const c = document.createElement('canvas'); c.width = width; c.height = width * H / this.wide; const x = c.getContext('2d'); x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(this.canvas, 0, 0, c.width, c.height); return c.toDataURL('image/webp', .82);
  }
}
