import { clack } from '../verba/sound.js';
// The same moves as stage.js on a plain flat board, for a car whose browser can't draw in 3D.
export function makeStage(canvas, clear) {
  const bd = document.createElement('div'); bd.className = 'flat'; canvas.after(bd);
  const cells = Array.from({ length: 64 }, (_, p) => { const i = bd.appendChild(document.createElement('i')); if (((p >> 3) + p) % 2) i.className = 'd'; return i; });
  let b = Array(64).fill(0), flip = false, m = {}, last = [], box, held = null;
  const at = i => flip ? 63 - i : i;
  const draw = () => {
    const c = clear(), w = innerWidth - c.left - c.right, h = innerHeight - c.top - c.bottom, s = Math.min(w, h) - 16;
    box = { x: c.left + (w - s) / 2, y: c.top + (h - s) / 2, s }; Object.assign(bd.style, { left: box.x + 'px', top: box.y + 'px', width: s + 'px', height: s + 'px' });
    cells.forEach((el, i) => {
      const p = at(i), v = b[p]; el.replaceChildren(); el.classList.toggle('to', !!m.to?.includes(p)); el.classList.toggle('last', last.includes(p));
      if (v) { const d = document.createElement('b'); d.className = (v > 0 ? 'w' : 'k') + (m.sel === p || (m.sel == null && m.must?.includes(p)) ? ' on' : ''); d.textContent = Math.abs(v) === 2 ? '♛' : ''; el.append(d); if (held?.p === p) d.style.translate = `${held.x}px ${held.y}px`; }
    });
  };
  addEventListener('resize', draw);
  const square = (x, y) => { const c = Math.floor((x - box.x) / box.s * 8), r = Math.floor((y - box.y) / box.s * 8); return c >= 0 && r >= 0 && c < 8 && r < 8 ? at(r * 8 + c) : null; };
  const pixel = p => { const i = at(p); return { x: box.x + ((i & 7) + .5) * box.s / 8, y: box.y + ((i >> 3) + .5) * box.s / 8 }; };
  return {
    async set(x, { turned = flip, back = [] } = {}) { b = x.slice(); flip = turned; last = back; m = {}; draw(); },
    lobby() { draw(); }, async seat() { draw(); },
    async step(s, king) { b[s.to] = king ? Math.sign(b[s.from]) * 2 : b[s.from]; b[s.from] = 0; if (s.over !== null) b[s.over] = 0; last = [s.from, s.to]; m = {}; held = null; draw(); clack(); await new Promise(r => setTimeout(r, 260)); },
    last(p) { last = p; draw(); }, mark(x) { m = x; draw(); }, hit: square, pixel,
    drag(p, x, y, to) { const o = pixel(p), q = square(x, y); held = { p, x: x - o.x, y: y - o.y }; draw(); return to.includes(q) ? q : null; },
    drop() { held = null; draw(); }, win() {}, light() {},
  };
}
