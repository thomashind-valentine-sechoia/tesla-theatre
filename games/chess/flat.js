import { clack } from '../verba/sound.js';
import { picture } from './shapes.js';
// The same moves as stage.js on a plain flat board, for a car whose browser can't draw in 3D, or for anyone who prefers it.
export function makeStage(canvas, clear) {
  const bd = document.createElement('div'); bd.className = 'flat'; canvas.after(bd);
  const cells = Array.from({ length: 64 }, (_, p) => { const i = bd.appendChild(document.createElement('i')); if (((p >> 3) + p) % 2) i.className = 'd'; return i; });
  let b = Array(64).fill(0), flip = false, m = {}, last = [], box, held = null, red = null, fallen = null;
  const at = i => flip ? 63 - i : i;
  const draw = () => {
    const c = clear(), w = innerWidth - c.left - c.right, h = innerHeight - c.top - c.bottom, s = Math.min(w, h) - 16;
    box = { x: c.left + (w - s) / 2, y: c.top + (h - s) / 2, s }; Object.assign(bd.style, { left: box.x + 'px', top: box.y + 'px', width: s + 'px', height: s + 'px' });
    cells.forEach((el, i) => {
      const p = at(i), v = b[p]; el.replaceChildren(); el.classList.toggle('to', !!m.to?.includes(p)); el.classList.toggle('last', last.includes(p));
el.classList.toggle('take', !!(m.to?.includes(p) && v)); el.classList.toggle('on', m.sel === p); el.classList.toggle('check', red === p);
      if (v) { const d = document.createElement('b'); d.innerHTML = picture(Math.abs(v), v); el.append(d); if (held?.p === p) { d.style.translate = `${held.x}px ${held.y}px`; d.style.zIndex = 3; } if (fallen === p) d.style.rotate = '90deg'; }
    });
  };
  addEventListener('resize', draw);
  const square = (x, y) => { const c = Math.floor((x - box.x) / box.s * 8), r = Math.floor((y - box.y) / box.s * 8); return c >= 0 && r >= 0 && c < 8 && r < 8 ? at(r * 8 + c) : null; };
  const pixel = p => { const i = at(p); return { x: box.x + ((i & 7) + .5) * box.s / 8, y: box.y + ((i >> 3) + .5) * box.s / 8 }; };
  return {
    async set(x, won, { turned = flip, back = [] } = {}) { b = x.slice(); flip = turned; last = back; m = {}; red = fallen = null; draw(); },
    lobby() { draw(); }, async seat() { draw(); },
    async step(s) { const v = b[s.from]; b[s.from] = 0; if (s.over !== null) b[s.over] = 0; b[s.to] = s.promo ? Math.sign(v) * s.promo : v; if (s.rook) { b[s.rook[1]] = b[s.rook[0]]; b[s.rook[0]] = 0; } red = null; last = [s.from, s.to]; m = {}; held = null; draw(); clack(); await new Promise(r => setTimeout(r, 260)); },
    last(p) { last = p; draw(); }, mark(x) { m = x; draw(); }, hit: square, pixel,
    drag(p, x, y, to) { const o = pixel(p), q = square(x, y); held = { p, x: x - o.x, y: y - o.y }; draw(); return to.includes(q) ? q : null; },
    drop() { held = null; draw(); }, win() {}, alarm(p) { red = p; draw(); }, async topple(p) { fallen = p; draw(); clack(); }, light() {},
  };
}
