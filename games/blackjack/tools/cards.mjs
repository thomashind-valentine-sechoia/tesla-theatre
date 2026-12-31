// Draws art/cards.webp: 13 x 4 faces (spades, hearts, diamonds, clubs; ace to king), then the back.
// node cards.mjs courts.json out.webp     (courts.json: the court figures as SVG, see CREDITS.md)
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import { fileURLToPath } from 'url';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const here = path.dirname(fileURLToPath(import.meta.url)), courts = JSON.parse(fs.readFileSync(process.argv[2]));
const W = 312, H = 436, RED = '#c51230', INK = '#17171b', NAVY = '#1d2f66';
const font = fs.readFileSync(path.join(here, 'index-font.woff2')).toString('base64');
const PIP = {
  s: 'M0-50C8-32 46-12 46 16 46 34 32 42 20 42 13 42 7 39 4 34 5 44 9 50 16 54H-16C-9 50-5 44-4 34-7 39-13 42-20 42-32 42-46 34-46 16-46-12-8-32 0-50Z',
  h: 'M0 50C-8 30-46 6-46-20-46-38-34-48-22-48-11-48-3-41 0-31 3-41 11-48 22-48 34-48 46-38 46-20 46 6 8 30 0 50Z',
  d: 'M0-54C10-34 22-16 38 0 22 16 10 34 0 54-10 34-22 16-38 0-22-16-10-34 0-54Z',
  c: 'M0-50C14-50 24-40 24-27 24-20 21-14 16-9 20-11 24-12 28-12 41-12 50-2 50 10 50 23 41 33 28 33 17 33 8 27 4 17 5 34 8 46 17 54H-17C-8 46-5 34-4 17-8 27-17 33-28 33-41 33-50 23-50 10-50-2-41-12-28-12-24-12-20-11-16-9-21-14-24-20-24-27-24-40-14-50 0-50Z',
};
const pip = (s, x, y, k, flip) => `<path d="${PIP[s]}" transform="translate(${x} ${y}) scale(${k}${flip ? ' -' + k : ''})"/>`;
const L = -28, C = 2, Q = 32, SPOTS = {
  2: [[C, -96], [C, 96]], 3: [[C, -96], [C, 0], [C, 96]], 4: [[L, -96], [Q, -96], [L, 96], [Q, 96]], 5: [[L, -96], [Q, -96], [C, 0], [L, 96], [Q, 96]],
  6: [[L, -96], [Q, -96], [L, 0], [Q, 0], [L, 96], [Q, 96]], 7: [[L, -96], [Q, -96], [C, -48], [L, 0], [Q, 0], [L, 96], [Q, 96]],
  8: [[L, -96], [Q, -96], [C, -48], [L, 0], [Q, 0], [C, 48], [L, 96], [Q, 96]], 9: [[L, -102], [Q, -102], [L, -34], [Q, -34], [C, 0], [L, 34], [Q, 34], [L, 102], [Q, 102]],
  10: [[L, -102], [Q, -102], [C, -68], [L, -34], [Q, -34], [L, 34], [Q, 34], [C, 68], [L, 102], [Q, 102]] };
const RANK = ['A', 2, 3, 4, 5, 6, 7, 8, 9, 10, 'J', 'Q', 'K'], SUIT = ['s', 'h', 'd', 'c'];
const face = (s, r) => {
  const col = s === 'h' || s === 'd' ? RED : INK, n = RANK[r], wide = n === 10;
  const index = `<g><text y="-103" text-anchor="middle" font-family="YS" font-size="76" transform="translate(-90 0) scale(${wide ? .56 : r > 9 || !r ? .72 : .95} 1)" ${wide ? 'letter-spacing="-4" dx="-2"' : ''}>${n}</text>${pip(s, -90, -72, .44)}</g>`;
  let mid;
  if (r === 0) mid = s === 's'
    ? `${pip(s, 0, 0, 1.45)}<g fill="none" stroke="#fdfbf5"><path d="${PIP.s}" transform="scale(1.24)" stroke-width="1.6"/><circle cy="6" r="21" stroke-width="2.4"/><circle cy="6" r="6" stroke-width="2.4"/><path d="M-20.500 3C-8-3 8-3 20.500 3M-4 11-9 24M4 11 9 24" stroke-width="2.4"/></g>` : pip(s, 0, 0, 1.12);
  else if (r < 10) mid = SPOTS[n].map(([x, y]) => pip(s, x, y, n > 8 ? .43 : .48, y > 0)).join('');
  else {
    const art = courts[s.toUpperCase() + 'jqk'[r - 10]].replace(/#44F/gi, NAVY).replace(/="red"/g, `="${RED}"`).replace(/#fc4/gi, '#e9b64a').replace(/width="240"/, 'x="-120" y="-168" width="240"').replace(/<rect[^>]*rx="12"[^>]*><\/rect>/, '');
    mid = `<svg x="-66" y="-131" width="132" height="262" viewBox="-82.400 -130.300 164.800 260.600" preserveAspectRatio="none">${art}</svg><rect x="-66" y="-131" width="132" height="262" fill="none" stroke="${NAVY}" stroke-width="1.6"/>`;
  }
  return `<g fill="${col}">${mid}${index}<g transform="rotate(180)">${index}</g></g>`;
};
const back = () => {
  const G = '#d9b26a', loops = (r, k, n, w) => Array.from({ length: n }, (_, i) => `<ellipse rx="${r}" ry="${k}" transform="rotate(${i * 180 / n})" stroke-width="${w}"/>`).join('');
  let net = ''; for (let i = -14; i <= 14; i++) net += `<path d="M${i * 22 - 200}-200 ${i * 22 + 200} 200M${i * 22 + 200}-200 ${i * 22 - 200} 200"/>`;
  let dots = ''; for (let y = -14; y <= 14; y++) for (let x = -10; x <= 10; x++) if ((x + y) % 2) dots += `<circle cx="${x * 11}" cy="${y * 11}" r="2.100"/>`;
  return `<defs><clipPath id="p"><rect x="-104" y="-152" width="208" height="304" rx="8"/></clipPath><radialGradient id="v" r=".75"><stop offset="0" stop-color="#24407f"/><stop offset="1" stop-color="#111e45"/></radialGradient></defs>
  <rect x="-104" y="-152" width="208" height="304" rx="8" fill="url(#v)"/><g clip-path="url(#p)"><g stroke="${G}" stroke-width="1" opacity=".55" fill="none">${net}</g><g fill="${G}">${dots}</g></g>
  <rect x="-97" y="-145" width="194" height="290" rx="5" fill="none" stroke="${G}" stroke-width="2.200"/>
  <circle r="66" fill="#142350"/><g fill="none" stroke="${G}"><circle r="66" stroke-width="2.400"/>${loops(61, 30, 12, 1.1)}<circle r="35" fill="#142350" stroke-width="2"/><circle r="25" stroke-width="5"/><path d="M-24-3C-10-10 10-10 24-3M-5 6-11 21M5 6 11 21" stroke-width="5"/><circle r="6.500" fill="${G}"/></g>`;
};
const cell = (i, art) => `<svg x="${i % 13 * W}" y="${Math.floor(i / 13) * H}" width="${W}" height="${H}" viewBox="-120 -167.700 240 335.400"><rect x="-130" y="-180" width="260" height="360" fill="#fdfbf5"/>${art}</svg>`;
let body = cell(52, back()); SUIT.forEach((s, k) => RANK.forEach((_, r) => { body += cell(k * 13 + r, face(s, r).replace(/\b([SHDC]-[JQK]_svg__\w+)/g, '$1')); }));
const html = `<style>@font-face{font-family:YS;src:url(data:font/woff2;base64,${font})}body{margin:0;background:#fdfbf5}</style><svg xmlns="http://www.w3.org/2000/svg" width="${13 * W}" height="${5 * H}">${body}</svg>`;
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 13 * W, height: 5 * H } }); await p.setContent(html); await p.evaluate(() => document.fonts.load('72px YS').then(() => document.fonts.ready)); await p.waitForTimeout(300);
await p.screenshot({ path: process.argv[3] }); await b.close();
