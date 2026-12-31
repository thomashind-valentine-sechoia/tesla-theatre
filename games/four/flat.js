// The same moves as stage.js on a plain flat board, for a car whose browser can't draw in 3D.
import { W, H } from './engine.js';
import * as sfx from './sound.js';
const pause = ms => new Promise(r => setTimeout(r, ms));
export function makeStage(canvas, clear) {
  const el = document.createElement('div'); el.className = 'flat'; canvas.after(el); canvas.style.zIndex = 1;
  const top = Array.from({ length: W }, () => el.appendChild(document.createElement('b')));
  const cells = []; for (let r = H - 1; r >= 0; r--) for (let c = 0; c < W; c++) cells[r * W + c] = el.appendChild(document.createElement('i'));
  const set = (p, who) => { cells[p].className = who === null ? '' : 'd' + who; };
  const wipe = () => cells.forEach((_, p) => set(p, null));
  const place = () => {
    const c = clear(), w = innerWidth - c.left - c.right, h = innerHeight - c.top - c.bottom, s = Math.min(w / W, h / (H + 1)) * .96;
    Object.assign(el.style, { width: s * W + 'px', height: s * (H + 1) + 'px', left: c.left + (w - s * W) / 2 + 'px', top: c.top + (h - s * (H + 1)) / 2 + 'px' });
  };
  addEventListener('resize', place); place();
  return {
    lobby() { wipe(); this.aim(null); place(); [[3, 0], [2, 1], [4, 1], [10, 0], [17, 1], [9, 0], [11, 0]].forEach(([p, w]) => set(p, w)); },
    async show(x) { place(); x.forEach((w, p) => set(p, w)); },
    aim(col, who, landing = null) { top.forEach((b, c) => { b.className = c === col ? 'd' + who : ''; }); cells.forEach((c, p) => c.classList.toggle('aim', col !== null && p === landing)); },
    async drop(p, who) { this.aim(null); const r = Math.floor(p / W); for (let k = H - 1; k > r; k--) { const q = k * W + p % W; set(q, who); await pause(45); set(q, null); } set(p, who); sfx.land(who, r, 1); },
    async lift(p) { set(p, null); },
    async win(line) { cells.forEach((c, p) => c.classList.add(line.includes(p) ? 'won' : 'dim')); await pause(900); },
    async empty() { sfx.slide(); wipe(); await pause(250); },
    column(x, y) { const b = el.getBoundingClientRect(), c = Math.floor((x - b.x) / b.width * W); return c < 0 || c >= W || y < b.y - 20 || y > b.bottom + 20 ? null : c; },
    light() {},
  };
}
