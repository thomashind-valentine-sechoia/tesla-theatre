// Cards and chips drawn flat, for phones. No 3D library needed. A card is a number: suit * 13 + rank,
// with suits in the order spades, hearts, diamonds, clubs and ranks from ace (0) to king (12). BACK is the back.
export const BACK = 52, ART = new URL('art/cards.webp', import.meta.url).href, COLS = 13, ROWS = 5;
export const rank = c => c % 13, suit = c => Math.floor(c / 13);
export const RANKS = ['Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King'], SUITS = ['spades', 'hearts', 'diamonds', 'clubs'];
export const cardName = c => c === BACK ? 'Face-down card' : `${RANKS[rank(c)]} of ${SUITS[suit(c)]}`;

// Turns an element into a card. Give it a width in CSS; the height and corners follow.
export function cardStyle(el, c) {
  el.style.background = `#fdfbf5 url("${ART}") ${c % COLS / (COLS - 1) * 100}% ${Math.floor(c / COLS) / (ROWS - 1) * 100}% / ${COLS * 100}% ${ROWS * 100}%`;
  el.style.aspectRatio = '5 / 7'; el.style.borderRadius = '6.5% / 4.65%';
  el.setAttribute('role', 'img'); el.setAttribute('aria-label', cardName(c)); return el;
}

export const CHIPS = { 5: ['#efe7d6', '#a8283a', '#a8283a'], 25: ['#177a50', '#f6efdf', '#12603f'], 100: ['#1d1e24', '#f0c777', '#1d1e24'], 500: ['#6a3fb0', '#f6efdf', '#55309a'], 1000: ['#e39a1f', '#2a1c0c', '#8f5a06'], 5000: ['#2c78c9', '#f6efdf', '#1d5b9f'] };     // body, edge spots, number
export const chipText = v => v < 1000 ? String(v) : v / 1000 + 'K';
export const breakUp = (n, values = [500, 100, 25, 5]) => values.flatMap(v => { const k = Math.floor(n / v); n -= k * v; return Array(k).fill(v); });

// The top of a chip, filling a square of side s.
export function drawChip(k, v, s) {
  const [body, spot, ink] = CHIPS[v], r = s / 2, turn = Math.PI * 2; k.save(); k.translate(r, r); k.scale(r, r);
  const disc = (q, f) => { k.beginPath(); k.arc(0, 0, q, 0, turn); k.fillStyle = f; k.fill(); }, ring = (q, w, f) => { k.beginPath(); k.arc(0, 0, q, 0, turn); k.lineWidth = w; k.strokeStyle = f; k.stroke(); };
  disc(1, body);
  for (let i = 0; i < 6; i++) { const a = i * turn / 6; k.beginPath(); k.arc(0, 0, 1, a - .2, a + .2); k.arc(0, 0, .73, a + .2, a - .2, true); k.fillStyle = spot; k.fill(); k.beginPath(); k.arc(Math.cos(a + turn / 12) * .865, Math.sin(a + turn / 12) * .865, .042, 0, turn); k.fill(); }
  ring(.7, .035, '#00000040'); ring(.665, .03, '#ffffff38'); disc(.6, '#f8f1e1'); ring(.545, .018, ink);
  k.fillStyle = ink; const t = chipText(v); k.scale(.01, .01); k.font = `800 ${t.length > 2 ? 50 : 66}px Figtree, system-ui, sans-serif`; k.textAlign = 'center'; k.textBaseline = 'alphabetic';
  const m = k.measureText(t); k.fillText(t, 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); k.restore();
}
export function chipCanvas(v, px = 160) { const c = document.createElement('canvas'); c.width = c.height = px; drawChip(c.getContext('2d'), v, px); return c; }
