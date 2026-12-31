// The outlines of the pieces: turned bodies as [radius, height] from the foot up, and the knight's head side on.
// The 3D pieces, the sculpted tops and the little pictures on the panel all come from these.
const bead = (r, y, h, out = h / 2) => [[r, y], [r + out * .7, y + h * .15], [r + out, y + h * .5], [r + out * .7, y + h * .85], [r, y + h]];
const foot = r => [[0, 0], [r - .012, 0], [r, .012], [r, .062], [r - .01, .076], [r - .03, .08], ...bead(r - .045, .084, .058, .024), [r - .06, .146], [r - .075, .152]];
const sweep = (r0, y0, r1, y1, n = 9, bend = 2.6) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [r1 + (r0 - r1) * (1 - t) ** bend, y0 + (y1 - y0) * t]; });
const collar = (r, y, wide) => [[r, y], ...bead(wide - .02, y + .004, .036, .02), [r + .012, y + .044], ...bead(r + .012, y + .046, .03, .02), [r, y + .08]];
export const BODY = {
  1: [...foot(.285), ...sweep(.205, .155, .085, .44), ...collar(.085, .44, .165), ...Array.from({ length: 14 }, (_, i) => { const a = -1.02 + i / 13 * (Math.PI / 2 + 1.02); return [Math.cos(a) * .152, .645 + Math.sin(a) * .152]; })],
  2: [...foot(.325), [.245, .156], [.235, .175], [.238, .19], ...bead(.225, .192, .034, .02), [.2, .232], [0, .236]],
  3: [...foot(.315), ...sweep(.232, .155, .09, .62), ...collar(.09, .62, .185), [.095, .705], [0, .72]],
  4: [...foot(.33), ...sweep(.25, .155, .165, .56, 9, 2), ...bead(.165, .562, .034, .03), [.17, .6], [.2, .635], [.2, .66], [0, .67]],
  5: [...foot(.35), ...sweep(.262, .155, .1, .8), ...collar(.1, .8, .21), [.105, .885], [0, .9]],
  6: [...foot(.36), ...sweep(.272, .155, .108, .88), ...collar(.108, .88, .225), [.112, .965], [.125, 1.02], [.182, 1.2], [.192, 1.215], [.192, 1.235], [.18, 1.25], [.12, 1.285], [.06, 1.305], [.045, 1.33], [.045, 1.35], [0, 1.352]],
};
export const HEIGHT = [0, .8, 1.13, 1.17, .87, 1.3, 1.56];
export const CROSS = [[-.032, 0], [.032, 0], [.024, .07], [.085, .058], [.085, .128], [.024, .116], [.034, .19], [-.034, .19], [-.024, .116], [-.085, .128], [-.085, .058], [-.024, .07]];      // stands at 1.34
export const HORSE = [[.2, .13], [.215, .25], [.2, .36], [.15, .47], [.085, .57], [.075, .635], [.13, .665], [.2, .66], [.255, .635], [.305, .622], [.345, .645], [.357, .69], [.352, .735], [.325, .78], [.265, .84], [.205, .905], [.165, .965], [.125, 1.005], [.105, 1.05], [.075, 1.13], [.03, 1.06], [-.02, 1.03], [-.1, .985], [-.175, .9], [-.225, .79], [-.25, .66], [-.25, .52], [-.232, .38], [-.215, .25], [-.21, .13]];
// Side-on outline of a whole piece, for the flat pictures. Tops here are simpler than the sculpted ones.
const TOPS = { 3: [[.09, .7], [.135, .76], [.158, .85], [.14, .95], [.09, 1.04], [.045, 1.08], [.052, 1.12], [.04, 1.16], [0, 1.17]], 4: [[.2, .635], [.235, .66], [.235, .86], [.14, .86], [.14, .79], [.05, .79], [.05, .86], [0, .86]], 5: [[.105, .885], [.13, .98], [.225, 1.18], [.13, 1.13], [.1, 1.2], [.052, 1.21], [.055, 1.26], [.035, 1.3], [0, 1.3]] };
export function outline(t) {
  if (t === 2) { const b = BODY[2].filter(p => p[0]); return [[...b, ...b.map(([r, y]) => [-r, y]).reverse()], HORSE]; }
  const half = [...BODY[t].filter(([r]) => r > .001)]; if (TOPS[t]) { while (half.at(-1)[1] > TOPS[t][0][1]) half.pop(); half.push(...TOPS[t]); }
  return [[...half, ...half.map(([r, y]) => [-r, y]).reverse()], ...(t === 6 ? [CROSS.map(([x, y]) => [x * 1.25, y * 1.1 + 1.335])] : [])];
}
export const picture = (t, side) => {            // a small drawing of a piece
  const d = outline(t).map(l => 'M' + l.map(([x, y]) => `${(x * 100).toFixed(1)} ${(-y * 100).toFixed(1)}`).join('L') + 'Z').join('');
  const [fill, line] = side > 0 ? ['#f4e6c6', '#6b4a24'] : ['#26232a', '#c9a46a'], eye = t === 2 ? `<circle cx="17" cy="-86" r="2.6" fill="${line}"/>` : t === 3 ? `<path d="M3-96L10-84" stroke="${line}" stroke-width="3.5"/>` : '';
  const tall = HEIGHT[t] * 100, box = tall + (172 - tall) * .5;
  return `<svg viewBox="-62 ${(-(tall + box) / 2).toFixed(1)} 124 ${box.toFixed(1)}" aria-hidden="true"><g stroke-linejoin="round"><path d="${d}" fill="${line}" stroke="${line}" stroke-width="7"/><path d="${d}" fill="${fill}"/>${eye}</g></svg>`;
};
