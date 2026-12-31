import { BONUS, CENTRE, EMPTY, N, points } from './engine.js';
import { clack } from './sound.js';
// The same moves as stage.js on a plain flat board, for a car whose browser can't draw in 3D.
export function makeStage(canvas, clear) {
  const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('flat.css', import.meta.url) }); document.head.append(css);
  const bd = document.createElement('div'); bd.className = 'bd'; bd.style.pointerEvents = 'none'; bd.style.zIndex = 1; canvas.after(bd);
  const cells = BONUS.map(() => bd.appendChild(document.createElement('i')));
  let board = EMPTY, list = [], last = [], b, size;
  const chips = new Map();
  const spot = t => { const i = list.filter(x => x.pos === null), c = t.pos === null ? 7 + i.indexOf(t) - (i.length - 1) / 2 : t.pos % N, r = t.pos === null ? 15.4 : Math.floor(t.pos / N); return [b.x + 4 + c * size, b.y + 4 + r * size]; };
  const face = (el, ch) => { el.className = 't' + (ch >= 'a' || ch === '&' ? ' wild' : ''); el.textContent = ch.toUpperCase(); if (/[A-Z]/.test(ch)) { const s = document.createElement('small'); s.textContent = points(ch); el.append(s); } };
  const draw = () => {
    const c = clear(), w = innerWidth - c.left - c.right, h = innerHeight - c.top - c.bottom, s = Math.min(w, h * 15 / 16.6) - 8;
    b = { x: c.left + (w - s) / 2, y: c.top + 4 }; size = (s - 8) / 15;
    Object.assign(bd.style, { left: b.x + 'px', top: b.y + 'px', width: s + 'px', height: s + 'px' });
    cells.forEach((el, p) => { if (board[p] !== '.') { face(el, board[p]); if (last.includes(p)) el.classList.add('last'); } else { el.className = p === CENTRE ? 'mid b2W' : BONUS[p] ? 'b' + BONUS[p] : ''; el.textContent = p === CENTRE ? '&' : BONUS[p]; } });
    for (const [id, el] of chips) if (!list.some(t => t.id === id)) { el.remove(); chips.delete(id); }
    list.forEach(t => {
      let el = chips.get(t.id); if (!el) { chips.set(t.id, el = document.createElement('i')); bd.append(el); }
      face(el, t.w && t.l !== '&' ? t.l.toLowerCase() : t.l); el.classList.add('new');
      const [x, y] = spot(t); el.style.cssText = `position:absolute;left:${x - b.x}px;top:${y - b.y}px;width:${size - 1}px;height:${size - 1}px;z-index:3`;
    });
  };
  addEventListener('resize', draw);
  return {
    lobby() { board = [...EMPTY].map((c, p) => p >= 108 && p < 117 ? 'AMPERSAND'[p - 108] : c).join(''); list = []; draw(); },
    async show(x) { board = x; list = []; last = []; draw(); this.board = x; },
    screen(c) { return { x: b.x + (c.reduce((a, p) => a + p % N, 0) / c.length + .5) * size, y: b.y + Math.min(...c.map(p => Math.floor(p / N))) * size }; },
    async play(move, scored) { const n = [...board]; move.tiles.forEach(t => { n[t.pos] = t.w ? t.l.toLowerCase() : t.l; }); board = n.join(''); last = move.tiles.map(t => t.pos); list = []; draw(); clack(); scored(); await new Promise(r => setTimeout(r, 1500)); },
    stage(l) { list = l; draw(); },
    hit(x, y, reach) { let best = null, far = reach * size; list.forEach(t => { const [l, u] = spot(t), d = Math.max(Math.abs(l + size / 2 - x), Math.abs(u + size / 2 - y)); if (d < far) { far = d; best = t.id; } }); return best; },
    drag(id, x, y, free) {
      const el = chips.get(id); if (!el) return null;
      el.style.left = x - b.x - size / 2 + 'px'; el.style.top = y - b.y - size / 2 + 'px'; el.style.zIndex = 9;
      const c = Math.floor((x - b.x - 4) / size), r = Math.floor((y - b.y - 4) / size), pos = c >= 0 && r >= 0 && c < N && r < N && free(r * N + c) ? r * N + c : null;
      cells.forEach((q, i) => q.classList.toggle('aim', i === pos)); return pos;
    },
    win() {}, light() {}, refresh: draw,
  };
}
