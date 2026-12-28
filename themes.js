// The themes. index.html shows them in the "Themes" picker and applies the chosen one.
//
// Each theme has:
//   name, line     what the picker shows, and the line under the title
//   base, bg       plain background colour (also used by dialogs), and the full background
//   ink, dim       text colours;  tile: buttons and plain tiles;  main: [colour, text] of the main button
//   font           a Google Fonts family for the headings
//   art            the scene standing on the three large cards: 1200 x 160, the cards start at y = 140,
//                  and phones show only the middle card (x = 406 to 794)
//   sky            optional picture behind the header, 1600 x 240
//   fall           optional drifting shapes: { shape, n, size, up }, with still: true if they shouldn't spin
//   plate          optional backing for text, where the background is busy
//   css            optional extra variables, such as the card corners
const THEMES = (() => {
  // Drawing helpers. All of them return SVG text.
  const C = (x, y, r, f, o = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${o}/>`;
  const E = (x, y, rx, ry, f, o = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" ${o}/>`;
  const R = (x, y, w, h, f, r = 0, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${o}/>`;
  const P = (d, f, o = '') => `<path d="${d}" fill="${f}" ${o}/>`;
  const S = (d, c, w = 3, o = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;
  const G = (x, y, s, inner, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})">${inner}</g>`;
  const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const rand = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const scatter = (seed, n, w, h, f) => { const r = rand(seed); return many(n, i => f(Math.round(r() * w), Math.round(r() * h), r(), i)); };
  const pick = (list, v) => list[Math.floor(v * list.length) % list.length];

  const star = (r, f, points = 5, inner = .42) => P('M' + Array.from({ length: points * 2 }, (_, i) => {
    const a = Math.PI * i / points - Math.PI / 2, d = i % 2 ? r * inner : r;
    return (Math.cos(a) * d).toFixed(1) + ' ' + (Math.sin(a) * d).toFixed(1);
  }).join('L') + 'Z', f);
  const heart = f => P('M0 9C-14 -1 -11 -12 -5 -12C-2 -12 0 -9 0 -7C0 -9 2 -12 5 -12C11 -12 14 -1 0 9Z', f);
  const leaf = f => P('M0 -12C9 -6 9 5 0 12C-9 5 -9 -6 0 -12Z', f) + S('M0 -6V15', '#00000040', 1.5);
  const flower = (f, mid) => many(5, i => `<g transform="rotate(${i * 72})">${E(0, -6, 4, 6, f)}</g>`) + C(0, 0, 3.2, mid);
  const burst = (r, f, n = 14) => many(n, i => `<g transform="rotate(${i * 360 / n})">${S(`M0 ${-r * .3}V${-r * .86}`, f, 2.5)}${C(0, -r, 3, f)}</g>`);
  const flake = f => many(3, i => `<g transform="rotate(${i * 60})">${S('M0 -10V10M-3 -8L0 -5L3 -8M-3 8L0 5L3 8', f, 1.8)}</g>`);
  const stars = (seed, n, h = 240, f = '#fff') => scatter(seed, n, 1600, h, (x, y, v) => C(x, y, (.7 + v * 1.5).toFixed(1), f, `opacity="${(.35 + v * .6).toFixed(2)}"`));
  const pine = (h, f, snow) => R(-4, -14, 8, 14, '#5b3a26') + many(3, i => {
    const y = -12 - i * h * .24, w = h * (.36 - i * .08);
    return P(`M${-w} ${y}L0 ${y - h * .42}L${w} ${y}Z`, f) + (snow ? P(`M${-w * .45} ${y - h * .23}L0 ${y - h * .42}L${w * .45} ${y - h * .23}Q${w * .2} ${y - h * .17} 0 ${y - h * .23}Q${-w * .2} ${y - h * .17} ${-w * .45} ${y - h * .23}Z`, snow) : '');
  });
  const tree = (h, trunk, f, f2) => S(`M0 0V${-h * .6}M0 ${-h * .35}L${h * .16} ${-h * .55}`, trunk, 7) + C(-h * .2, -h * .62, h * .22, f) + C(h * .22, -h * .64, h * .21, f2) + C(0, -h * .8, h * .25, f);
  const lantern = (f, trim) => S('M0 -26V-16M0 18V30', trim, 2) + E(0, 1, 20, 16, f) + S('M-8 -14Q-14 1 -8 16M8 -14Q14 1 8 16M0 -15V17', '#00000030', 1.5) + R(-9, -18, 18, 5, trim, 2) + R(-9, 15, 18, 5, trim, 2);

  // Something lying along the top edge of each card: snow, grass, sand or slime.
  const cap = (f, depth = 10, lumps = 9, top = 6) => [[0, 389], [406, 794], [811, 1200]].map(([a, b]) => {
    const w = (b - a) / lumps;
    let d = `M${a} 152Q${a - 1} ${140 - top} ${a + 20} ${140 - top}Q${(a + b) / 2} ${134 - top} ${b - 20} ${140 - top}Q${b + 1} ${140 - top} ${b} 152`;
    for (let i = 0; i < lumps; i++) d += `q${-w / 2} ${i % 2 ? depth : depth * .45} ${-w} 0`;
    return P(d + 'Z', f);
  }).join('');

  // The star of every theme: a Tesla facing right, 217 units long, standing on y = 0. The proportions
  // (length, height, wheelbase and wheel size) follow the real cars.
  const wheel = (x, rim, r = 15.4) => G(x, -r, r / 15.4, C(0, 0, 15.4, '#121417') + C(0, 0, 11.8, '#2b3036') +
    many(5, i => `<g transform="rotate(${i * 72})">${P('M-3.6 -3L-3.4 -11.2A11.8 11.8 0 0 1 3.4 -11.2L3.6 -3Z', rim)}${S('M0 -4.5V-11', '#2b3036', 1.1)}</g>`) + C(0, 0, 3.4, rim) + C(0, 0, 1.5, '#2b3036'));
  const SHAPES = {
    // Model 3
    3: { axles: [45, 178], r: 15.4,
      body: 'M9 -9C4 -12 1 -20 1 -30C1 -38 2 -44 5 -48.6L8 -50.2C15 -49.4 22 -49.8 30 -52.4C52 -61.5 78 -66.7 106 -66.7C130 -66.7 147 -57 165 -45.2C183 -43.4 198 -39.4 207 -34C214 -29.6 217 -24 217 -17C217 -12 215 -9 210 -8.4Z',
      canopy: 'M23 -50.2C48 -61 76 -66.7 106 -66.7C130 -66.7 147 -57 166 -45Q160 -44.4 154 -45.4C100 -46 60 -48 23 -50.2Z',
      rail: 'M27 -50.2C52 -60 80 -64.4 106 -64.2C127 -64 141 -56 157 -45.4',
      glass: 'M39 -49.6C58 -57.8 82 -61.8 105 -61.6C124 -61.4 137 -54.4 150.5 -45.6C112 -46 72 -47.4 39 -49.6Z',
      pillars: 'M102 -61.6L101 -46.2M61 -57.4L64 -48.3', doors: 'M151 -45C153 -34 152 -22 149 -13.5M101 -46L100 -13.5M64 -48C62 -40 64 -32 69 -25L72 -13.5',
      crease: 'M6 -43C58 -44.6 130 -42.4 200 -36.4', handles: 'M75 -41.4H85M119 -40.8H129',
      tail: 'M2.2 -44.6L20 -45.2L17 -42L6.4 -41.4L5.6 -36.8L1.3 -36.4Z', lamp: 'M213.4 -29.4C208 -33.6 201 -36.4 193 -37.6C197 -33.6 204 -30.6 213.8 -27.6Z' },
    // Model Y: the same face, taller, with a hatchback
    Y: { axles: [45, 178], r: 16.6,
      body: 'M9 -11C4 -14 1 -24 1.6 -34C2 -44 5 -52 10 -57L8 -61.4C18 -62.4 26 -66 36 -69.4C56 -75 82 -76.4 104 -75.6C130 -74.6 148 -63.6 167 -50.4C186 -48 200 -43.6 208 -37.6C215 -32.4 217 -26 217 -19C217 -14 215 -11 210 -10.4Z',
      canopy: 'M13 -58C24 -64 40 -71 60 -73.8C76 -75.8 92 -76 104 -75.6C130 -74.6 148 -63.6 168 -50.2Q162 -49.6 156 -50.4C100 -51.4 50 -53.4 13 -58Z',
      rail: 'M22 -57.6C40 -67.4 70 -73.4 104 -73C127 -72.4 142 -62.4 159 -50.8',
      glass: 'M33 -56.4C50 -65.4 76 -70.6 103 -70.4C124 -70 138 -60.4 152.5 -50.8C112 -51.6 70 -53 33 -56.4Z',
      pillars: 'M102 -70.4L101 -51.6M59 -65.6L62 -53.8', doors: 'M152 -50C154 -38 153 -24 150 -15.5M101 -51.4L100 -15.5M62 -53.6C60 -44 62 -35 68 -27L72 -15.5',
      crease: 'M4 -48C58 -50 130 -47.6 201 -40.4', handles: 'M74 -46.4H84M119 -45.8H129',
      tail: 'M3.4 -50.4L21 -51.4L18 -48L7.4 -47.2L6.4 -42L2 -41.6Z', lamp: 'M213.6 -32.4C208 -37 201 -40 193 -41.4C197 -37 204 -33.6 214.2 -30.4Z' },
    // Model S: longer and lower
    S: { axles: [44, 172], r: 15,
      body: 'M9 -8.6C4 -11 1 -19 1 -28C1 -36 2 -42 5 -46.4L8 -48C16 -47 24 -47.4 32 -50C54 -58.6 76 -62.6 101 -62.6C124 -62.6 141 -53.6 158 -43C180 -41.6 197 -37.6 207 -32C214 -27.8 217 -22.6 217 -16C217 -11.4 215 -8.6 210 -8Z',
      canopy: 'M24 -48C50 -58 74 -62.6 101 -62.6C124 -62.6 141 -53.6 159 -42.8Q153 -42.4 147 -43.2C98 -44 60 -45.8 24 -48Z',
      rail: 'M28 -48C52 -56.6 76 -60.4 101 -60.2C121 -60 135 -52.8 150 -43.2',
      glass: 'M39 -47.4C58 -54.6 78 -58 100 -57.8C118 -57.6 130 -51.4 143.5 -43.4C108 -44 72 -45.4 39 -47.4Z',
      pillars: 'M97 -57.8L96 -44M60 -53.6L63 -46', doors: 'M144 -43C146 -32 145 -21 142 -13M96 -44L95 -13M63 -46C61 -38 63 -31 68 -24L71 -13',
      crease: 'M6 -41C58 -42.4 130 -40.4 200 -34.2', handles: 'M72 -39.2H82M113 -38.8H123',
      tail: 'M2.2 -42.4L22 -43.2L18 -40L6.4 -39.2L5.6 -35L1.3 -34.6Z', lamp: 'M213.4 -27.4C207 -31.8 199 -34.6 190 -35.8C195 -31.8 203 -28.6 213.8 -25.6Z' },
  };
  const arches = s => s.axles.map(x => C(x, -s.r, s.r + 2.6, '#0d0f11')).join('');
  const auto = (body, { model = 3, glass = '#1b2027', rim = '#c9ced6', inside = '', wheels = true, skin = '' } = {}) => {
    const s = SHAPES[model];
    return `<clipPath id="car${model}"><path d="${s.body}"/></clipPath>` + P(s.body, body) + `<g clip-path="url(#car${model})">` + skin +
      P('M0 -27C60 -21 150 -20 217 -24V0H0Z', '#000', 'opacity=".13"') + P('M62 -13.6H161V0H62Z', '#14171a') + (wheels ? arches(s) : '') + '</g>' +
      S(s.crease, '#fff', 1.3, 'opacity=".5"') + S(s.doors, '#000', 1, 'opacity=".34"') + S(s.handles, '#000', 1.9, 'opacity=".42"') +
      P(s.canopy, '#0f1215') + S(s.rail, body, 2.3) + P(s.glass, glass) + inside + S(s.pillars, '#0f1215', 2.6) + S(s.glass, '#0f1215', 1.1) +
      P(s.tail, '#e3142a') + P(s.lamp, '#f4fbff', 'stroke="#20262c" stroke-width=".9"') + S('M158 -33.5L164 -33', '#0f1215', 2.2) +
      (wheels ? s.axles.map(x => wheel(x, rim, s.r)).join('') : '');
  };
  // Cybertruck: flat steel, one straight line from the peak to the nose, and a light bar
  const truck = (extra = '') => P('M1 -49L127 -69L214 -38.4L217 -33L214 -17L206 -13H8L3 -24Z', '#d3d8dc') + P('M1 -49L127 -69L214 -38.4L206 -37.6L2 -45Z', '#b9c0c6') +
    P('M71 -52.4L127 -65.4L177 -48.6L168 -45.4L80 -48.6Z', '#14181c') + S('M124 -65V-47.4', '#b9c0c6', 1.6) + P('M2 -45L206 -37.6L217 -33L216.4 -30L2 -37Z', '#eef1f3') +
    S('M122 -47L120 -14M172 -45L170 -14M78 -48L76 -14', '#7f878e', 1) + S('M1 -49L127 -69L214 -38.4', '#f7f9fa', 1.6) +
    P('M18 -13L26 -40L66 -38.4L78 -13ZM156 -13L166 -36L204 -34L215 -17L206 -13Z', '#1c2024') + P('M66 -18H168V-11H66Z', '#1c2024') +
    S('M206 -38.6L215.6 -35.6', '#fff', 2.6) + S('M2 -45.6L3 -40', '#ff2d3a', 3) + extra + wheel(47, '#565e66', 17) + wheel(186, '#565e66', 17);
  // The first Tesla Roadster, roof off
  const roadster = driver => P('M126 -40L111 -60L107.5 -59.6L118 -38Z', '#a9dcf2', 'opacity=".85"') + driver +
    P('M5 -10C1 -18 1 -32 10 -39C20 -45 36 -47 50 -46C62 -45 70 -48 78 -49C83 -48 82 -41 90 -39.6L124 -38.6C142 -40.4 158 -44.6 176 -43C198 -40.6 212 -32 216 -21C217.4 -14 215 -9.4 209 -9Z', '#b5122a') +
    P('M4 -24C70 -19 150 -18 216 -20L215 -10L209 -9L5 -10Z', '#000', 'opacity=".18"') + P('M64 -36C74 -37 82 -34 87 -28L70 -22Q62 -28 64 -36Z', '#2a0a10') + S('M12 -39C60 -43 120 -36 206 -33', '#fff', 1.3, 'opacity=".45"') + S('M92 -39Q90 -24 98 -13M136 -39Q142 -26 136 -13', '#000', 1, 'opacity=".35"') +
    P('M212 -29C206 -35 197 -39 186 -40.4C190 -34 200 -30 212 -27Z', '#f4fbff', 'stroke="#20262c" stroke-width=".9"') + C(5, -30, 3, '#ff3b4a') + [45, 176].map(x => C(x, -16.4, 19, '#0d0f11') + wheel(x, '#c9ced6', 16.4)).join('');
  const car = (body, o = {}) => G(490, 140, 1, auto(body, o));
  // Draws the car and whatever is on it a bit larger, standing on the middle card.
  const mid = (inner, s = 1.2) => G(600 - 600 * s, 140 - 140 * s, s, inner);
  const face = (x, y, skin, hair) => C(x, y, 8, skin) + P(`M${x - 8} ${y}A8 8 0 0 1 ${x + 8} ${y - 2}Q${x} ${y - 7} ${x - 8} ${y}Z`, hair);
  const dog = (x, y, f, ear) => E(x, y, 11, 10, f) + E(x + 9, y + 3, 7, 5, f) + C(x + 15, y + 1, 2.3, '#17120f') + C(x + 4, y - 3, 1.8, '#17120f') + P(`M${x - 6} ${y - 9}Q${x - 16} ${y - 4} ${x - 11} ${y + 9}Q${x - 3} ${y + 5} ${x - 2} ${y - 7}Z`, ear) + P(`M${x + 6} ${y + 7}q4 10 8 0Z`, '#f0708a');
  const pumpkin = (s, x) => G(x, 140, s, E(-13, -17, 13, 17, '#e8690b') + E(13, -17, 13, 17, '#e8690b') + E(0, -17, 13, 18, '#ff8420') + R(-3, -42, 6, 10, '#4f7a28', 2) + P('M-14 -21L-7 -28L-3 -20ZM14 -21L7 -28L3 -20ZM-15 -14Q0 -4 15 -14L10 -7L5 -10L0 -5L-5 -10L-10 -7Z', '#3a1500'));
  const palm = h => S(`M0 0Q8 ${-h * .5} -2 ${-h}`, '#8a5a33', 8) + many(6, i => `<g transform="translate(-2 ${-h}) rotate(${-100 + i * 42})">${P('M0 0Q18 -16 46 2Q20 -4 0 5Z', i % 2 ? '#1c8a5a' : '#25a56c')}</g>`);
  const fire = s => G(0, 0, s, P('M-26 0C-44 -26 -20 -40 -22 -66C-4 -54 -6 -40 2 -90C22 -62 18 -48 26 -54C24 -36 42 -24 26 0Z', '#f4511e') + P('M-15 0C-26 -20 -8 -28 -8 -46C4 -36 2 -28 8 -52C20 -34 16 -26 18 -20C22 -12 18 -4 14 0Z', '#ffb300') + P('M-7 0C-12 -12 0 -16 1 -28C10 -16 12 -8 7 0Z', '#fff3b0'));
  const flat = (a, b) => `linear-gradient(180deg,${a},${b})`;

  const list = [
    // ---------------------------------------------------------------- Seasons
    { id: 'spring', group: 'Seasons', name: 'Spring', line: 'Filtering out the pollen since March.',
      base: '#e4f3dc', bg: flat('#c5e8f5', '#eaf6dd 60%'), ink: '#1e3a2a', dim: '#3f5c49', tile: '#ffffff', main: ['#b8326b', '#fff'], font: 'Grandstander:600',
      art: G(110, 138, 1.35, tree(88, '#7a4a3a', '#f7b6cf', '#f292b6')) + G(290, 138, 1, E(0, -24, 26, 17, '#fff') + C(-18, -32, 9, '#fff') + C(12, -36, 10, '#fff') + E(30, -30, 9, 11, '#3b2f33') + C(32, -33, 1.7, '#fff') + S('M-12 -8V0M12 -8V0', '#3b2f33', 5)) +
        G(355, 138, .62, E(0, -24, 26, 17, '#fff') + C(-14, -34, 10, '#fff') + E(28, -30, 9, 11, '#3b2f33') + S('M-12 -8V0M12 -8V0', '#3b2f33', 5)) +
        mid(car('#f7f7f4', { skin: G(84, -31, .9, flower('#f292b6', '#ffd447')) + G(126, -28, .9, flower('#7cc4ea', '#ffd447')) + G(20, -34, .7, flower('#b48be0', '#ffd447')) }) + G(592, 76, .9, P('M-40 0H40L34 -12H-34Z', '#b98352') + many(6, i => G(-30 + i * 12, -18, 1, flower(['#f292b6', '#ffd447', '#b48be0'][i % 3], '#fff'))))) +
        G(1080, 138, 1.35, tree(88, '#7a4a3a', '#f292b6', '#f7b6cf')) + cap('#6fb552', 9, 26, 3) + scatter(5, 26, 1200, 1, (x, y, v) => G(x, 130, .75, S('M0 0V10', '#4c8d38', 2.5) + flower(pick(['#fff', '#ffd447', '#f292b6', '#b48be0'], v), '#f6a623'))),
      sky: G(760, 80, 1, E(0, 0, 60, 20, '#fff') + C(-22, -14, 24, '#fff') + C(18, -18, 30, '#fff')) + G(980, 130, .6, E(0, 0, 60, 20, '#fff') + C(-22, -14, 24, '#fff') + C(18, -18, 30, '#fff')),
      fall: { n: 14, size: 18, shape: P('M0 -10C8 -6 8 4 0 10C-8 4 -8 -6 0 -10Z', '#f292b6') } },
    { id: 'summer', group: 'Seasons', name: 'Summer', line: 'Cabin Overheat Protection is working overtime.',
      base: '#ffe9bd', bg: flat('#38b8e8', '#a8e6ee 34%,#ffe2a6 62%'), ink: '#0c3350', dim: '#1c3d54', tile: '#fffdf5', main: ['#c93a1c', '#fff'], font: 'Lilita One',
      art: G(90, 136, 1, palm(112)) + G(255, 136, 1, S('M0 0V-92', '#fff', 5) + P('M-66 -74Q0 -140 66 -74Q44 -84 22 -74Q0 -84 -22 -74Q-44 -84 -66 -74Z', '#f2542d') + P('M-22 -74Q-16 -104 0 -107Q16 -104 22 -74Q0 -84 -22 -74Z', '#fff')) + G(330, 134, 1, P('M-24 0L-34 -30H-10L-6 0Z', '#1c8a8a') + S('M-30 -12H26M26 -12L30 0', '#7a4a28', 4)) +
        mid(car('#f2542d') + G(596, 65, .92, P('M-108 0Q0 -18 108 0Q0 13 -108 0Z', '#ffd23f') + S('M-96 0H96', '#1c8a8a', 3) + S('M-40 2V12M34 2V10', '#33414d', 4))) +
        G(930, 136, 1, C(0, -26, 26, '#fff') + P('M0 -52A26 26 0 0 1 22 -12L0 -26ZM-22 -12A26 26 0 0 0 12 -3L0 -26Z', '#f2542d')) + G(1040, 136, 1, P('M-40 0V-34H40V0Z', '#e0b065') + many(3, i => P(`M${-40 + i * 30} -34V-44H${-20 + i * 30}V-34Z`, '#e0b065')) + P('M-9 0V-16A9 9 0 0 1 9 -16V0Z', '#a87b3c') + S('M0 -44V-70', '#7a4a28', 3) + P('M0 -70L22 -62L0 -54Z', '#f2542d')) + G(1140, 136, .9, palm(118)) + cap('#f0c878', 11, 11, 5),
      sky: C(800, 74, 50, '#ffe14d') + G(800, 74, 1, many(12, i => `<g transform="rotate(${i * 30})">${S('M0 -62V-78', '#ffe14d', 7)}</g>`)) },
    { id: 'autumn', group: 'Seasons', name: 'Autumn', line: 'Lane lines are under there somewhere.',
      base: '#f3dcb8', bg: flat('#f7c987', '#f3dcb8 55%'), ink: '#43200d', dim: '#643b20', tile: '#fff6e6', main: ['#a3340f', '#fff'], font: 'Gloock',
      art: G(100, 138, 1.4, tree(88, '#5a3320', '#d9541e', '#f0a02c')) + G(300, 138, 1.05, tree(80, '#5a3320', '#c23b22', '#e8791c')) +
        mid(car('#8a2f1d') + G(585, 138, .9, P('M-150 2Q-120 -34 -86 -24Q-60 -44 -34 -22Q-10 -30 6 -14Q40 -8 60 2Z', '#d9541e')) + scatter(11, 40, 165, 34, (x, y, v) => G(452 + x, 104 + y, .85, leaf(pick(['#f0a02c', '#c23b22', '#e8791c', '#8f4a1b'], v)), v * 360)) + G(566, 72, .9, leaf('#f0a02c'), 70) + G(620, 70, .9, leaf('#c23b22'), 110)) +
        G(925, 138, 1, S('M0 0L0 -70', '#8a5a33', 5) + S('M-20 -70H20M-16 -70V-88M-8 -70V-88M0 -70V-88M8 -70V-88M16 -70V-88', '#5d6670', 3.5), 14) + pumpkin(.8, 990) + G(1100, 138, 1.4, tree(88, '#5a3320', '#e8791c', '#c23b22')) + cap('#c96a24', 8, 17, 3) + scatter(21, 34, 1200, 10, (x, y, v) => G(x, 130 + y, .7, leaf(pick(['#f0a02c', '#c23b22', '#e8791c'], v)), v * 360)),
      fall: { n: 14, size: 26, shape: leaf('#c2491d') } },
    { id: 'winter', group: 'Seasons', name: 'Winter', line: 'Estimated range: about as far as the kettle.',
      base: '#dce9f5', bg: flat('#8fb6dc', '#dce9f5 60%'), ink: '#12304e', dim: '#223f5c', tile: '#ffffff', main: ['#1b5fa8', '#fff'], font: 'Fredoka:600',
      art: P('M0 140L120 40L230 140ZM150 140L280 62L389 140Z', '#7da5cf') + P('M120 40L152 67L132 78L116 66L98 80L86 69ZM280 62L306 81L284 88L254 78Z', '#fff') + G(60, 138, 1, pine(84, '#2d6a62', '#fff')) + G(330, 138, 1.1, pine(84, '#2d6a62', '#fff')) +
        mid(car('#1f5fae') + G(592, 70, .9, S('M-92 -4H86Q96 -4 100 -12M-92 -13H86Q96 -13 100 -21', '#f0503c', 4.5) + S('M-44 -17V4M46 -17V4', '#2b3540', 4)) + P('M524 88Q556 70 598 71Q624 72 646 86Q620 78 598 78Q556 79 524 88Z', '#fff')) +
        G(935, 136, 1, C(0, -22, 24, '#fff') + C(0, -58, 18, '#fff') + C(0, -86, 13, '#fff') + C(-4, -89, 1.9, '#222') + C(5, -89, 1.9, '#222') + P('M1 -85L20 -81L1 -80Z', '#f07c1e') + S('M-12 -74H12M8 -74V-58', '#d8323c', 6) + S('M-18 -60L-40 -76M18 -60L38 -80', '#6b4630', 3.5) + R(-13, -101, 26, 4, '#222') + R(-9, -116, 18, 16, '#222')) + G(1040, 138, 1.25, pine(84, '#2d6a62', '#fff')) + G(1140, 138, .95, pine(84, '#3b7f74', '#fff')) + cap('#fff', 17, 9, 7),
      fall: { n: 18, size: 18, shape: flake('#fff') } },

    // ---------------------------------------------------------- Celebrations
    { id: 'new-year', group: 'Celebrations', name: 'New Year', line: 'New year, new you, new software update.',
      base: '#0c1230', bg: flat('#070a1f', '#1b2358'), ink: '#fdf3d3', dim: '#c9c3b0', tile: '#232c63', main: ['#e9b93f', '#1a1402'], font: 'Limelight', dark: true,
      art: P('M0 140V96H40V70H78V104H110V52H132V38H140V52H162V92H196V76H236V108H270V60H310V88H348V72H389V140Z', '#2a3474') + scatter(8, 46, 380, 60, (x, y, v) => R(x, 82 + y * .9, 4, 6, v > .5 ? '#ffd86b' : '#5b69b8')) +
        mid(car('#e9b93f', { inside: face(86, -50, '#f0c39a', '#3a2418') + face(119, -49, '#9a6440', '#1c1210') }) + P('M568 78L576 54L584 76Z', '#ff4f7b') + C(576, 54, 3.5, '#fff') + P('M600 75L609 52L617 77Z', '#45d0e8') + C(609, 52, 3.5, '#fff') + S('M640 92Q656 78 676 84', '#ff4f7b', 4) + C(678, 84, 4, '#fff')) +
        G(1000, 140, 1, R(-22, -104, 44, 104, '#39458f') + P('M-28 -104H28L0 -138Z', '#4c5ab0') + C(0, -80, 18, '#fdf3d3') + S('M0 -80V-94M0 -80V-91', '#1a1402', 3)) + P('M811 140V100H850V82H890V112H930V90H962V140ZM1040 140V78H1080V104H1120V62H1160V94H1200V140Z', '#2a3474') + scatter(9, 34, 370, 50, (x, y, v) => (x > 160 && x < 220) ? '' : R(818 + x, 104 + y * .6, 4, 6, v > .5 ? '#ffd86b' : '#5b69b8')),
      sky: stars(3, 60) + G(840, 74, 1, burst(58, '#ffd86b')) + G(745, 140, 1, burst(34, '#ff4f7b', 12)) + G(935, 150, .8, burst(44, '#45d0e8')) + G(300, 190, .8, burst(40, '#b38bff', 12)) + G(1370, 180, .8, burst(46, '#ffd86b', 12)),
      fall: { n: 16, size: 14, shape: R(-4, -8, 8, 16, '#e9b93f', 1) } },
    { id: 'lunar-new-year', group: 'Celebrations', name: 'Lunar New Year', line: 'Good fortune, good health, full battery.',
      base: '#a3121c', bg: flat('#7c0a14', '#b8151f'), ink: '#ffe9b8', dim: '#ffd59a', tile: '#7a0a13', main: ['#f6c244', '#4a0508'], font: 'Kaushan Script', dark: true,
      art: S('M40 112Q90 30 150 96T262 92T372 96T470 74', '#f6c244', 30) + S('M40 112Q90 30 150 96T262 92T372 96T470 74', '#e2632a', 17) + S('M40 112Q90 30 150 96T262 92T372 96T470 74', '#ffe08a', 4, 'stroke-dasharray="1 13"') +
        many(4, i => S(`M${98 + i * 90} ${[90, 122, 112, 122][i]}V136`, '#3b0a0d', 5)) + G(470, 70, 1.05, P('M-22 -20Q0 -40 26 -22L58 -14Q64 -6 56 0L26 2L54 10Q46 24 22 20Q-10 24 -22 8Z', '#f6c244') + P('M26 2L54 10Q42 6 26 8Z', '#fff') + C(12, -14, 7, '#fff') + C(14, -13, 3.4, '#200') + S('M-6 -28Q-14 -46 -4 -52M4 -32Q2 -50 14 -52', '#ffe08a', 4.5) + S('M50 -14Q74 -28 84 -10M50 -4Q70 8 82 2', '#ffe08a', 2.5) + P('M-22 -18L-44 -26L-30 -8L-46 2L-26 8L-34 24L-12 18Z', '#e2632a')) +
        G(566, 140, 1.05, auto('#f7f1e3')) +
        many(4, i => G(880 + i * 86, 140, 1, (i % 2 ? '' : C(0, -9, 9, '#f28c1e') + C(16, -9, 9, '#f28c1e') + C(8, -23, 9, '#f59f33') + P('M8 -31Q16 -40 22 -32Q14 -27 8 -31Z', '#2f8a3e')) + (i % 2 ? S('M0 0Q6 -40 0 -92M2 -46Q20 -56 26 -72M1 -64Q-14 -72 -18 -86', '#4a2016', 5) + [[0, -94], [26, -74], [-18, -88], [12, -58], [-8, -72], [3, -36]].map(([x, y]) => G(x, y, 1.05, flower('#ff9ab0', '#ffe08a'))).join('') : ''))),
      sky: [[720, 60, 1.35], [800, 96, 1.7], [880, 56, 1.35], [130, 190, 1], [1440, 186, 1.1]].map(([x, y, s]) => S(`M${x} 0V${y - 20 * s}`, '#f6c244', 2) + G(x, y, s, lantern('#f03a2e', '#f6c244'))).join('') },
    { id: 'valentines', group: 'Celebrations', name: "Valentine's Day", line: 'Netflix and charge?',
      base: '#ffd9df', bg: flat('#ffb3c1', '#ffe3e6 60%'), ink: '#5a0a22', dim: '#7d2a42', tile: '#fff7f6', main: ['#c2143f', '#fff'], font: 'Lobster',
      art: G(200, 138, 1, R(-70, -46, 140, 7, '#8f3a2c', 3) + R(-66, -26, 132, 7, '#8f3a2c', 3) + S('M-54 -46V0M54 -46V0M-66 -70V-40M66 -70V-40', '#5c241c', 6) + R(-68, -72, 136, 7, '#8f3a2c', 3)) + G(180, 92, 1, E(-14, -6, 12, 15, '#8a5a3a') + C(-14, -28, 11, '#8a5a3a') + E(18, -6, 12, 15, '#f3f0ea') + C(16, -28, 11, '#f3f0ea') + P('M-24 -34L-22 -46L-13 -38ZM-4 -34L-6 -46L-15 -38Z', '#8a5a3a') + P('M6 -34L8 -46L17 -38ZM26 -34L24 -46L15 -38Z', '#f3f0ea')) + G(182, 34, 1.1, heart('#e0244f')) +
        mid(car('#c8102e') + G(596, 60, 1.4, heart('#fff')) + S('M494 126Q470 122 452 134M494 126Q474 130 462 136', '#7a7f86', 2.5) + R(438, 126, 14, 12, '#b9c0c8', 2) + R(454, 130, 12, 9, '#e6b13a', 2) + G(726, 74, .9, heart('#e0244f'), 12) + G(752, 46, 1.4, heart('#ff6d8c'), -10)) +
        G(980, 140, 1, P('M-34 0L-44 -44H44L34 0Z', '#fff') + P('M-42 -34H42L40 -24H-40Z', '#e0244f') + [[-28, -58], [0, -72], [28, -58], [-14, -50], [14, -50]].map(([x, y]) => S(`M${x} ${y}L${x * .4} -40`, '#3f7d3a', 3) + C(x, y, 13, '#c2143f') + S(`M${x - 5} ${y}a5 5 0 1 1 6 5a8 8 0 0 1 -9 -2`, '#ff9bb0', 2)).join('')) + G(1110, 140, 1, P('M-34 0V-34H34V0Z', '#8a1533') + P('M-38 -34H38V-44H-38Z', '#c2143f') + S('M0 0V-44M0 -46Q-22 -64 -20 -48Q-14 -44 0 -46Q22 -64 20 -48Q14 -44 0 -46', '#ffd447', 4)),
      fall: { n: 14, size: 26, up: true, shape: heart('#f0567a') } },
    { id: 'st-patricks', group: 'Celebrations', name: "St Patrick's Day", line: 'The greenest car in the car park.',
      base: '#0d5a35', bg: flat('#0a4a2b', '#137a48'), ink: '#f4ffe9', dim: '#e0f6dc', tile: '#0a4328', main: ['#ffc93c', '#2c2000'], font: 'Uncial Antiqua', dark: true,
      art: ['#e8413c', '#f58f2a', '#ffd93b', '#4cc35a', '#3d8fe0', '#8357c9'].map((c, i) => S(`M${660 + i * 1} 140C${700 + i * 8} ${-26 + i * 9} ${960 - i * 8} ${-26 + i * 9} ${1010 - i * 3} 104`, c, 9)).join('') +
        G(1010, 140, 1.15, P('M-40 -44Q-52 0 -22 0H22Q52 0 40 -44Z', '#1b1f24') + R(-46, -52, 92, 10, '#2f353c', 5) + scatter(4, 16, 74, 14, (x, y) => C(x - 37, -54 - y * .8, 8, '#ffc93c') + C(x - 37, -54 - y * .8, 4.5, '#e9a81f'))) +
        mid(car('#1f9e52') + G(596, 75, .85, R(-46, -8, 92, 9, '#0b3a22', 4) + P('M-30 -8L-34 -58H34L30 -8Z', '#0f6b3c') + R(-32, -24, 64, 13, '#1b1f24') + R(-10, -27, 20, 19, '#ffc93c', 2) + R(-5, -22, 10, 9, '#0f6b3c'))) +
        [[90, 1.5], [180, 1], [265, 1.8], [345, 1.1], [1120, 1.5], [880, 0]].map(([x, s]) => s ? G(x, 138, s, S('M0 0Q4 -20 0 -34', '#5fd07f', 3.5) + many(3, i => `<g transform="translate(0 -36) rotate(${i * 120 - 0})">${G(0, -10, 1.05, heart('#3ecb74'), 180 + 180)}</g>`)) : '').join('') + cap('#4cc35a', 8, 27, 2),
      fall: { n: 10, size: 24, shape: many(3, i => `<g transform="rotate(${i * 120})">${G(0, -7, .7, heart('#3ecb74'))}</g>`) } },
    { id: 'holi', group: 'Celebrations', name: 'Holi', line: 'This was a white car this morning.',
      base: '#fffaf2', bg: 'radial-gradient(circle at 12% 20%,#ff4fa055 0,#ff4fa000 26%),radial-gradient(circle at 88% 12%,#28c4e855 0,#28c4e800 26%),radial-gradient(circle at 50% 4%,#ffd02e77 0,#ffd02e00 24%),radial-gradient(circle at 20% 88%,#7ed32155 0,#7ed32100 28%),radial-gradient(circle at 82% 82%,#a34bff44 0,#a34bff00 28%),#fffaf2', ink: '#3b1247', dim: '#5d3a68', tile: '#ffffff', main: ['#a3127a', '#fff'], font: 'Baloo 2:700',
      art: [['#ff3d94', 80], ['#ffb800', 190], ['#17b3dd', 300], ['#6bbf1a', 900], ['#9a3cf0', 1010], ['#ff5a2b', 1120]].map(([c, x]) => G(x, 140, 1, P('M-46 -22H46Q40 0 20 0H-20Q-40 0 -46 -22Z', '#c98a3a') + S('M-44 -14H44', '#8f5a1c', 3) + P('M-42 -22Q0 -84 42 -22Z', c) + scatter(x, 9, 90, 40, (a, b, v) => C(a - 45, -62 - b, 2 + v * 4, c, 'opacity=".75"')))).join('') +
        mid(car('#ffffff', { rim: '#ff8fc4', skin: [['#ff3d94', 24, -34, 17], ['#ffb800', 74, -28, 15], ['#17b3dd', 118, -30, 18], ['#6bbf1a', 194, -30, 14], ['#9a3cf0', 152, -36, 13], ['#ff5a2b', 94, -16, 9]].map(([c, x, y, r]) => C(x, y, r, c, 'opacity=".9"') + many(9, i => C((x + Math.cos(i * .75) * r * 1.4).toFixed(), (y + Math.sin(i * .75) * r).toFixed(), 2 + i % 3, c, 'opacity=".9"'))).join('') })),
      sky: [['#ffb800', 800, 60, 44], ['#17b3dd', 890, 110, 30], ['#ff3d94', 750, 130, 26]].map(([c, x, y, r], k) => scatter(k + 30, 26, 100, 100, (a, b, v) => C(Math.round(x + (a - 50) * r / 26), Math.round(y + (b - 50) * r / 34), (3 + v * r * .34).toFixed(), c, 'opacity=".32"'))).join('') },
    { id: 'easter', group: 'Celebrations', name: 'Easter', line: 'Contains at least one Easter egg.',
      base: '#fff3cf', bg: flat('#cfe9ff', '#fff3cf 58%'), ink: '#43265c', dim: '#64497a', tile: '#ffffff', main: ['#7a3fb0', '#fff'], font: 'Chewy',
      art: [[60, '#f58fb4', '#fff'], [150, '#8fd0f5', '#ffe066'], [330, '#ffe066', '#f58fb4'], [880, '#a5dd8a', '#fff'], [1050, '#c3a0ee', '#ffe066'], [1140, '#f9a66c', '#fff']].map(([x, a, b], i) => G(x, 138, 1.15, E(0, -27, 21, 28, a) + (i % 2 ? S('M-20 -26L-12 -34L-4 -26L4 -34L12 -26L20 -34M-18 -14H18', b, 4) : C(-9, -34, 4.5, b) + C(8, -40, 4.5, b) + C(3, -22, 4.5, b) + C(-10, -14, 4, b) + C(13, -20, 3.5, b)), i % 2 ? 9 : -8)).join('') +
        G(240, 138, 1.1, E(0, -22, 20, 24, '#fdfdfd') + C(0, -54, 15, '#fdfdfd') + E(-8, -80, 5.5, 18, '#fdfdfd') + E(8, -80, 5.5, 18, '#fdfdfd') + E(-8, -79, 2.5, 13, '#f9b3cb') + E(8, -79, 2.5, 13, '#f9b3cb') + C(-5, -56, 2, '#333') + C(5, -56, 2, '#333') + C(0, -50, 2.4, '#f07da2') + E(0, -18, 11, 15, '#f3e7ef')) +
        mid(car('#f285ad') + G(576, 78, .95, E(-12, -34, 11, 34, '#f58fb4') + E(-12, -32, 5, 25, '#ffd6e4'), -10) + G(606, 77, .95, E(6, -34, 11, 34, '#f58fb4') + E(6, -32, 5, 25, '#ffd6e4'), 10) + C(487, 104, 11, '#fff') + S('M704 116L722 110M704 120L724 121', '#7a4460', 2.2)) +
        G(965, 138, 1.1, C(0, -20, 20, '#ffd83b') + C(6, -46, 14, '#ffd83b') + C(11, -49, 2.2, '#333') + P('M18 -48L30 -43L18 -40Z', '#f28c1e') + E(-6, -20, 11, 8, '#f5c21b') + S('M-5 0V3M6 0V3', '#f28c1e', 4)) + cap('#7cc75c', 9, 26, 3) },
    { id: 'eid', group: 'Celebrations', name: 'Eid', line: 'Eid Mubarak. Leave room for seconds.',
      base: '#0b3f47', bg: flat('#062a35', '#11606a'), ink: '#fdf0cf', dim: '#cfe0d6', tile: '#0a343c', main: ['#e8b84a', '#1f1500'], font: 'Reem Kufi:600', dark: true,
      art: `<g fill="#1a7a80">` + P('M20 140V96H36V60L43 44L50 60V96H70Q70 60 106 40Q142 60 142 96H162V60L169 44L176 60V96H194V140Z', '#1a7a80') + P('M230 140V104H252Q252 76 280 60Q308 76 308 104H330V74L336 60L342 74V104H372V140Z', '#15686f') + '</g>' + S('M106 40V26M280 60V48', '#e8b84a', 3) + [60, 96, 132, 262, 296].map(x => P(`M${x} 140V120Q${x + 8} 108 ${x + 16} 120V140Z`, '#ffd97a')).join('') +
        mid(car('#f4efe2') + G(594, 75, .85, R(-52, -26, 40, 26, '#d9574a', 3) + S('M-32 -26V0M-52 -13H-12', '#ffd97a', 4) + R(-8, -36, 34, 36, '#e8b84a', 3) + S('M9 -36V0', '#0b3f47', 4) + R(30, -20, 28, 20, '#5fb7a6', 3) + S('M30 -10H58', '#fdf0cf', 4))) +
        G(1010, 140, 1, P('M-120 0V-44H-98V-82L-91 -98L-84 -82V-44H-60Q-60 -84 0 -112Q60 -84 60 -44H84V-82L91 -98L98 -82V-44H120V0Z', '#1a7a80') + S('M0 -112V-126', '#e8b84a', 3) + [-42, -8, 26].map(x => P(`M${x} 0V-24Q${x + 8} -38 ${x + 16} -24V0Z`, '#ffd97a')).join('')),
      sky: stars(17, 50) + P('M842 20A62 62 0 1 0 880 128A72 72 0 1 1 842 20Z', '#f7dc94') + [[690, 70], [745, 126], [935, 150]].map(([x, y]) => S(`M${x} 0V${y - 26}`, '#e8b84a', 2) + G(x, y, 1, P('M-12 -14L0 -28L12 -14L16 12L0 26L-16 12Z', '#e8b84a') + P('M-7 -9H7L9 9L0 17L-9 9Z', '#fff2c0'))).join('') },
    { id: 'pride', group: 'Celebrations', name: 'Pride', line: 'Available in every colour. No extra charge.',
      base: '#fff8f0', bg: 'linear-gradient(165deg,#ff5f5f 0 7%,#ffa23f 7% 14%,#ffe04a 14% 21%,#5fce6e 21% 28%,#4aa3f0 28% 35%,#a56be0 35% 42%,#fff8f0 42%)', ink: '#24163a', dim: '#4a3c5e', tile: '#ffffff', main: ['#24163a', '#fff'], font: 'Righteous', plate: '#fff8f0eb',
      art: [[60, '#8a5a3a'], [140, '#f0c39a'], [220, '#5a3a28'], [300, '#d9a070'], [880, '#f0c39a'], [960, '#5a3a28'], [1040, '#d9a070'], [1120, '#8a5a3a']].map(([x, skin], i) => G(x, 140, 1, S(`M-13 -40L-24 -72M13 -40L24 -72`, skin, 8) + P('M-17 0Q-19 -50 0 -50Q19 -50 17 0Z', ['#ff5f5f', '#ffa23f', '#3fae58', '#fff8f0', '#a56be0', '#ff6fb5', '#24163a', '#ffe04a'][i]) + C(0, -62, 13, skin) + P('M-13 -62A13 13 0 0 1 13 -64Q0 -72 -13 -62Z', ['#24163a', '#a56be0', '#1b1210', '#ff5f5f', '#4aa3f0', '#1b1210', '#5fce6e', '#24163a'][i]))).join('') +
        [[84, 66], [904, 66], [1144, 66]].map(([x, y]) => S(`M${x} ${y + 6}V${y - 50}`, '#24163a', 3) + ['#ff5f5f', '#ffa23f', '#ffe04a', '#3fae58', '#4aa3f0', '#a56be0'].map((c, i) => R(x + 1, y - 50 + i * 5, 44, 5, c)).join('')).join('') +
        mid(car('#ffffff', { skin: ['#ff5f5f', '#ffa23f', '#ffe04a', '#3fae58', '#4aa3f0', '#a56be0'].map((c, i) => R(0, -40 + i * 4.4, 217, 4.6, c)).join('') })),
      fall: { n: 14, size: 14, shape: R(-5, -8, 10, 16, '#a56be0', 2) } },
    { id: 'halloween', group: 'Celebrations', name: 'Halloween', line: 'Smart Summon may be working too well.',
      base: '#24103a', bg: flat('#160826', '#4a1f5e 70%,#7a3450'), ink: '#ffe3c2', dim: '#dcbfd4', tile: '#3a1a55', main: ['#ff8420', '#241000'], font: 'Creepster', dark: true,
      art: G(120, 140, 1, P('M-80 0V-54H-62V-92L-44 -122L-26 -92V-70H14V-86L34 -108L54 -86V-54H76V0Z', '#0e0518') + [[-50, -84], [-50, -40], [-8, -52], [28, -76], [28, -38]].map(([x, y]) => R(x, y, 13, 18, '#ffb52e', 1)).join('') + P('M-16 0V-22A9 9 0 0 1 4 -22V0Z', '#ffb52e')) + pumpkin(1, 250) + pumpkin(.7, 310) + G(355, 140, 1, P('M-16 0V-36A16 16 0 0 1 16 -36V0Z', '#77698a') + S('M0 -40V-18M-8 -32H8', '#3f3350', 4)) +
        mid(P('M556 70L537 33Q535 27 542 26L606 19Q613 19 611 26L598 70Z', '#1d1529', 'stroke="#8d6aa8" stroke-width="1.6"') + P('M560 58L547 37Q546 34 550 33L598 28Q602 28 601 32L594 57Z', '#5fdc8a') + car('#17101f', { model: 'Y', glass: '#5fdc8a', inside: P('M74 -53V-58A9 9 0 0 1 92 -58V-53Z', '#fff') + C(80, -58, 1.7, '#111') + C(87, -58, 1.7, '#111') }) + S('M494 92C552 90 620 92 688 98', '#8d6aa8', 1.4) + G(634, 71, .72, P('M-32 -2Q0 -10 32 -2Q0 6 -32 -2Z', '#0c0713') + P('M-18 -4Q-6 -30 14 -52Q10 -26 18 -4Q0 -9 -18 -4Z', '#0c0713') + S('M-16 -9Q0 -14 17 -9', '#ff8420', 5))) +
        pumpkin(1.2, 890) + G(1010, 140, 1, S('M0 0Q-8 -50 4 -84M0 -44Q-30 -62 -36 -92M2 -56Q30 -66 44 -96M-20 -70L-42 -72M24 -72L46 -72', '#0e0518', 8)) + G(1060, 58, 1, P('M-9 8V-6A9 9 0 0 1 9 -6V8Z', '#0e0518') + C(-3, -5, 2, '#ffd84a') + C(4, -5, 2, '#ffd84a')) + G(1120, 140, 1, P('M-18 0V-42A18 18 0 0 1 18 -42V0Z', '#77698a') + S('M-8 -36H8M-8 -26H8', '#3f3350', 4)) + pumpkin(.75, 1168),
      sky: C(800, 100, 68, '#ffd98a') + C(778, 84, 11, '#eec06a') + C(826, 118, 15, '#eec06a') + [[715, 60, 1.1], [880, 50, .9], [900, 140, 1.4], [690, 140, .8]].map(([x, y, s]) => G(x, y, s, P('M0 -5L4 -10L5 -3Q16 -14 32 -8Q24 -4 24 4Q16 0 12 6Q6 2 0 10Q-6 2 -12 6Q-16 0 -24 4Q-24 -4 -32 -8Q-16 -14 -5 -3L-4 -10Z', '#0e0518'))).join('') },
    { id: 'bonfire-night', group: 'Celebrations', name: 'Bonfire Night', line: 'Remember, remember to precondition.',
      base: '#1a1423', bg: flat('#0a0c1c', '#2a1626 65%,#5a2416'), ink: '#ffeeda', dim: '#d9c4b8', tile: '#35202c', main: ['#ff7a1a', '#241000'], font: 'Bungee', dark: true,
      art: G(195, 138, 1, S('M-60 -4L40 -34M60 -4L-40 -34M-30 -2L0 -54M30 -2L0 -54', '#5a3320', 11)) + G(195, 128, 1.3, fire(1)) + [[70, '#46303f'], [105, '#553a48'], [290, '#46303f'], [330, '#553a48'], [362, '#46303f']].map(([x, c], i) => G(x, 140, [1, .7, 1.05, .8, .95][i], P('M-15 0Q-17 -52 0 -52Q17 -52 15 0Z', c) + C(0, -63, 12, c) + R(-13, -76, 26, 9, c, 4) + C(0, -78, 4, c))).join('') + S('M116 96L128 72', '#cfd6e0', 2.5) + G(130, 68, .8, burst(18, '#ffe9a0', 10)) +
        mid(car('#4a5a80', { inside: face(86, -50, '#f0c39a', '#3a2418') + face(119, -49, '#d9a070', '#1c1210') }) + G(596, 74, .9, many(3, i => G(-40 + i * 40, 0, 1, R(-6, -34, 12, 30, ['#e8413c', '#3d8fe0', '#4cc35a'][i], 2) + P('M-9 -34L0 -48L9 -34Z', '#ffd23f') + S('M0 -4V2', '#cbb79a', 3))))) +
        [[880, '#e8413c'], [1010, '#ffd23f'], [1140, '#3d8fe0']].map(([x, c]) => S(`M${x} 140V84`, '#8a5a33', 6) + G(x, 72, 1.25, many(8, i => `<g transform="rotate(${i * 45})">${S('M0 -8Q16 -20 8 -38', c, 4)}${C(8, -40, 3, '#fff3b0')}</g>`) + C(0, 0, 6, '#fff3b0'))).join(''),
      sky: G(850, 72, 1, burst(62, '#ff5a3c', 16)) + G(850, 72, .5, burst(62, '#ffe9a0', 12)) + G(765, 140, .8, burst(42, '#4fd06a')) + G(940, 150, .8, burst(46, '#5aa9ff', 16)) + stars(6, 30),
      fall: { n: 14, size: 8, up: true, shape: C(0, 0, 7, '#ffa23f') } },
    { id: 'diwali', group: 'Celebrations', name: 'Diwali', line: 'Best light show on the street.',
      base: '#3b0d3a', bg: 'radial-gradient(ellipse at 50% 26%,#8a2a5a 0,#4a1048 45%,#2c0a30 100%)', ink: '#ffe7b3', dim: '#f0c6b8', tile: '#5a1a52', main: ['#ffb52e', '#2c1200'], font: 'Yatra One', dark: true,
      art: [40, 120, 200, 280, 355, 850, 930, 1010, 1090, 1165].map((x, i) => G(x, 140, i % 2 ? .95 : 1.25, P('M-30 -20Q0 -10 32 -24Q26 0 6 0H-8Q-26 0 -30 -20Z', '#c9542a') + S('M-24 -11Q0 -4 25 -13', '#ffd447', 3) + P('M22 -22Q10 -36 22 -56Q34 -36 22 -22Z', '#ffb52e') + P('M22 -23Q16 -32 22 -43Q28 -32 22 -23Z', '#fff6c9'))).join('') +
        mid(car('#ffb52e', { rim: '#fff' }) + `<g transform="translate(490 140)">` + many(13, i => C(24 + i * 14.5, -33, 3.4, ['#e0244f', '#fff', '#1c8a8a'][i % 3])) + '</g>' + many(9, i => G(524 + i * 16, (87 - Math.sin(i / 8 * 3.14) * 16).toFixed(1), .75, flower(i % 2 ? '#ff8420' : '#ffd447', '#e0541e')))),
      sky: G(800, 0, 1, [120, 96, 70, 44].map((r, k) => many(16 - k * 2, i => `<g transform="rotate(${i * 360 / (16 - k * 2)}) translate(0 ${-r})">${P('M0 -15Q11 0 0 15Q-11 0 0 -15Z', ['#ff5c8a', '#ffb52e', '#2fb6a8', '#fff0c0'][k])}</g>`)).join('')) + many(41, i => C(i * 40, 6 + ((i % 10) / 10) * (1 - (i % 10) / 10) * 48, 5, ['#ffd447', '#ff7a3c', '#ff9ec2'][i % 3])) },
    { id: 'hanukkah', group: 'Celebrations', name: 'Hanukkah', line: 'Eight nights on a single charge.',
      base: '#12306b', bg: flat('#0b2050', '#1d4896'), ink: '#f3f7ff', dim: '#c6d6f5', tile: '#0c2557', main: ['#f2c14e', '#231800'], font: 'Secular One', dark: true,
      art: G(195, 140, 1, S('M0 0V-84', '#f2c14e', 7) + [34, 64, 94, 124].map(r => S(`M${-r} -74Q${-r} ${-74 + r * .46} 0 ${-74 + r * .46}Q${r} ${-74 + r * .46} ${r} -74`, '#f2c14e', 6)).join('') + R(-34, -7, 68, 8, '#f2c14e', 3) + [-124, -94, -64, -34, 0, 34, 64, 94, 124].map(x => { const y = x ? -74 : -86; return R(x - 4, y - 24, 8, 25, '#fff', 1) + P(`M${x} ${y - 25}Q${x - 7} ${y - 34} ${x} ${y - 46}Q${x + 7} ${y - 34} ${x} ${y - 25}Z`, '#ffb52e'); }).join('')) +
        mid(car('#e6edf9') + G(594, 78, .72, many(9, i => R(-82 + i * 20, i === 4 ? -30 : -20, 6, i === 4 ? 30 : 20, ['#5aa9ff', '#f2c14e'][i % 2], 1) + P(`M${-79 + i * 20} ${i === 4 ? -31 : -21}q-6 -8 0 -17q6 9 0 17Z`, '#ffb52e')))) +
        [[900, '#5aa9ff', -10, 1.2], [1000, '#f2c14e', 8, 1.5], [1100, '#8fc4ff', -7, 1.2]].map(([x, c, t, s]) => G(x, 138, s, S('M0 -44V-62', '#f3f7ff', 5) + P('M-20 -46H20V-20L0 0L-20 -20Z', c) + S('M-8 -36H8V-24M-8 -36V-24M0 -36V-24', '#0b2050', 3.5), t)).join('') + [[950, 1], [1056, 1], [1160, 1], [850, 1]].map(([x]) => C(x, 131, 9, '#f2c14e') + C(x, 131, 5.5, '#d9a52e')).join(''),
      sky: stars(12, 60) + [[700, 130, 14], [760, 64, 18], [850, 90, 28], [935, 150, 14]].map(([x, y, r]) => G(x, y, 1, S(`M0 ${-r}L${r * .87} ${r * .5}H${-r * .87}ZM0 ${r}L${r * .87} ${-r * .5}H${-r * .87}Z`, '#8fc4ff', 3))).join('') },
    { id: 'christmas', group: 'Celebrations', name: 'Christmas', line: 'Santa Mode is on. Ho ho hold the wheel.',
      base: '#0f4030', bg: flat('#08281f', '#14553f'), ink: '#fff8ea', dim: '#cfe3d6', tile: '#0b3327', main: ['#cf2230', '#fff'], font: 'Mountains of Christmas:700', dark: true,
      art: G(90, 138, 1.3, pine(92, '#1f7a4d', '#fff')) + G(90, 20, .9, star(13, '#ffd447')) + many(9, i => C(90 + [-20, 8, -8, 22, -28, 0, 14, -14, 30][i], [112, 104, 84, 90, 116, 66, 70, 58, 116][i], 4, ['#e8313e', '#ffd447', '#5ab8ff'][i % 3])) +
        [[190, '#cf2230', '#ffd447', 52, 40], [250, '#ffd447', '#cf2230', 44, 30], [312, '#3d7fd0', '#fff', 60, 52]].map(([x, a, b, w, h]) => G(x, 138, 1, R(-w / 2, -h, w, h, a, 3) + S(`M0 0V${-h}M${-w / 2} ${-h * .55}H${w / 2}`, b, 6) + S(`M0 ${-h}q-18 -16 -14 -2q4 4 14 2q18 -16 14 -2q-4 4 -14 2`, b, 4))).join('') +
        mid(car('#c8102e') + G(600, 58, .95, G(-62, 0, 1, pine(100, '#2b8f5c'), 90)) + S('M562 78Q558 62 562 46M598 74Q594 60 598 48', '#e6d2a8', 2.5) + C(708, 118, 6.5, '#ff5a4a') + C(706, 116, 2, '#fff') + S('M650 92Q662 66 652 46M656 74L674 62M657 64L642 54', '#a8794a', 4.5)) +
        G(930, 138, 1, S('M-62 -4H50Q70 -4 66 -22M-46 -4V-18M34 -4V-18', '#ffd447', 5) + P('M-60 -58Q-66 -18 -40 -18H40Q54 -18 52 -38H16Q0 -36 -8 -58Z', '#cf2230') + E(-28, -62, 27, 24, '#7a4a28') + R(-44, -92, 18, 14, '#3d7fd0', 2) + R(-24, -98, 16, 20, '#ffd447', 2)) + G(1090, 138, 1.3, pine(92, '#1f7a4d', '#fff')) + G(1165, 138, .8, pine(92, '#2b8f5c', '#fff')) + cap('#fff', 17, 9, 7),
      sky: many(4, i => S(`M${i * 400} 2Q${i * 400 + 200} 26 ${i * 400 + 400} 2`, '#062018', 3)) + many(41, i => { const x = i * 40, t = (x % 400) / 400; return E(x, (9 + 48 * t * (1 - t)).toFixed(1), 6, 9, ['#ff4a4a', '#ffd447', '#4fd07a', '#5ab8ff'][i % 4]); }),
      fall: { n: 16, size: 10, shape: C(0, 0, 8, '#fff') } },

    // ---------------------------------------------------------------- Tesla
    { id: 'cyber', group: 'Tesla in-jokes', name: 'Bulletproof', line: 'Armour glass. Please stop testing it.',
      base: '#c3c8cd', bg: 'repeating-linear-gradient(90deg,#ffffff14 0 1px,#0000 1px 4px),linear-gradient(115deg,#aab0b6,#d9dde1 38%,#b4bac0 60%,#d2d6da)', ink: '#121518', dim: '#3a4148', tile: '#eceff1', main: ['#121518', '#fff'], font: 'Tomorrow:600',
      css: { '--clip': 'polygon(22px 0,100% 0,100% calc(100% - 22px),calc(100% - 22px) 100%,0 100%,0 22px)', '--clip-s': 'polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px)', '--r': '0px', '--rs': '0px', '--rb': '0px' },
      art: [[120, 0], [160, 0], [200, 0], [240, 0], [140, 1], [180, 1], [220, 1], [160, 2], [200, 2], [180, 3]].map(([x, k]) => C(x, 120 - k * 34, 20, '#5b636b') + C(x - 7, 113 - k * 34, 6, '#d2d8de')).join('') + G(320, 140, 1, P('M-22 0L-5 -62H5L22 0Z', '#f0641e') + P('M-14 -26L-9 -44H9L14 -26Z', '#fff') + R(-28, -7, 56, 7, '#c94d10', 2)) +
        G(940, 140, 1, R(-62, -104, 124, 104, '#3a4148', 5) + R(-54, -96, 108, 88, '#9fc4d6', 2) + S('M4 -54L-54 -80M4 -54L-30 -96M4 -54L30 -96M4 -54L54 -70M4 -54L54 -22M4 -54L16 -8M4 -54L-24 -8M4 -54L-54 -34M-14 -62L-8 -72L10 -74L24 -60L20 -42L6 -36L-10 -42ZM-32 -70L-20 -88L18 -90L40 -64L36 -32L10 -20L-20 -28Z', '#fff', 2.5)) + G(1090, 134, 1, S('M0 0V-92', '#a8713f', 9) + R(-34, -112, 68, 32, '#5b636b', 4) + R(-34, -112, 12, 32, '#7a838c', 3), 16) +
        G(452, 140, 1.4, truck(G(104, -54, .8, S('M0 0L-9 -5M0 0L10 -5M0 0L11 4M0 0L-12 4M0 0L1 5M-5 -3L4 -4L6 1L-1 4L-6 1Z', '#e8eef2', 1.3)))) +
        C(438, 128, 11, '#5b636b') + C(434, 124, 3.5, '#d2d8de') + S('M452 112L500 92M446 108Q470 84 510 82', '#12151855', 2.5, 'stroke-dasharray="2 8"') + C(420, 131, 9, '#5b636b') },
    { id: 'plaid', group: 'Tesla in-jokes', name: 'Gone to Plaid', line: 'Ludicrous was too slow.',
      base: '#5c0d16', bg: 'repeating-linear-gradient(0deg,#0009 0 34px,#0000 34px 68px),repeating-linear-gradient(90deg,#0009 0 34px,#0000 34px 68px),repeating-linear-gradient(0deg,#f6d14a55 0 3px,#0000 3px 68px),repeating-linear-gradient(90deg,#f6d14a55 0 3px,#0000 3px 68px),#8f1220', ink: '#ffffff', dim: '#ffe6d8', tile: '#17090b', main: ['#ffd23f', '#1f0a00'], font: 'Racing Sans One', dark: true, plate: '#17090bdd',
      art: many(13, i => R(-20 + (i * 53) % 200, 48 + i * 7, 420 + (i * 37) % 160, 4, ['#ff3b3b', '#ffd23f', '#fff', '#4aa3f0'][i % 4], 2, `opacity="${(.5 + (i % 3) * .25).toFixed(2)}"`)) + G(462, 140, 1, `<g transform="skewX(-9) scale(1.3 1.16)">${auto('#f4f5f7', { model: 'S', rim: '#ff3b3b' })}</g>`) + G(474, 140, 1, P('M-10 -30L-70 -38L-40 -26L-90 -20L-30 -16L-60 -6L-6 -12Z', '#ffb300')) + many(9, i => R(790 + (i * 61) % 150, 52 + i * 10, 200 + (i * 47) % 130, 3, ['#fff', '#ffd23f'][i % 2], 2, 'opacity=".55"')) +
        G(1090, 140, 1, S('M0 0V-54', '#cfd4d9', 6) + R(-52, -118, 104, 66, '#f4f5f7', 8) + R(-46, -112, 92, 54, '#17090b', 5) + S('M-32 -72L-20 -98M-8 -72L4 -98M16 -72L28 -98', '#ffd23f', 7)) },
    { id: 'starman', group: 'Tesla in-jokes', name: 'Starman', line: "Don't panic. He's still going.",
      base: '#070a18', bg: 'radial-gradient(ellipse at 80% 10%,#26306a 0,#0000 45%),radial-gradient(ellipse at 10% 70%,#3a1a55 0,#0000 45%),#070a18', ink: '#eef3ff', dim: '#b9c4e0', tile: '#1a2142', main: ['#d8263a', '#fff'], font: 'Michroma', dark: true,
      art: stars(41, 60, 130) + G(180, 92, 1, E(0, 0, 80, 15, 'none', 'stroke="#e6c48a" stroke-width="8"') + C(0, 0, 38, '#d9a066') + S('M-36 -9Q0 2 36 -9M-37 7Q0 18 36 9', '#c4834a', 5) + S('M-80 0A80 15 0 0 0 80 0', '#e6c48a', 8)) +
        G(470, 124, 1.2, roadster(P('M84 -34Q82 -58 97 -58Q110 -58 111 -34Z', '#f2f4f7') + S('M104 -50L119 -44', '#f2f4f7', 7) + S('M88 -50L70 -47', '#f2f4f7', 7) + C(97, -70, 13.5, '#f2f4f7') + E(101, -70, 8.4, 7.4, '#1a2142') + E(104, -73, 3, 2, '#9fd8f0')), -7) +
        G(1010, 86, 1, C(0, 0, 48, '#2f7fd6') + P('M-34 -32Q-10 -40 -2 -24Q-10 -8 -24 -6Q-38 -10 -44 -14ZM8 -44Q30 -40 40 -24Q26 -10 14 -18Q2 -26 8 -44ZM-8 12Q12 2 26 14Q22 34 6 44Q-8 34 -8 12Z', '#4cb56a') + S('M-40 12Q-20 4 -4 6M18 -2Q32 -6 44 0', '#fff', 5, 'opacity=".8"')) + G(1130, 60, 1, C(0, 0, 14, '#c9ced6') + C(-4, -3, 3, '#a4abb5') + C(5, 5, 2.5, '#a4abb5')),
      sky: stars(42, 120) + S('M760 40L870 84', '#fff', 2.5, 'opacity=".8"') + C(870, 84, 3.5, '#fff') },
    { id: 'mars', group: 'Tesla in-jokes', name: 'Mars Mode', line: 'Nearest Supercharger: 140 million miles.',
      base: '#5a2114', bg: flat('#2a0f14', '#8a3a1f 55%,#b5562c'), ink: '#ffeada', dim: '#ffd8bd', tile: '#451812', main: ['#ffd9a8', '#3a1208'], font: 'Zen Dots', dark: true, plate: '#451812cc',
      art: P('M0 140Q70 84 150 104Q230 66 300 104Q350 92 389 140Z', '#9c4322') + G(200, 138, 1, P('M-60 0A60 60 0 0 1 60 0Z', '#bfe6f0', 'opacity=".85"') + S('M-60 0A60 60 0 0 1 60 0M0 -60V0M-42 -42Q0 -26 42 -42', '#e9f6fa', 3) + G(-22, 0, .42, tree(80, '#6b4630', '#4cb56a', '#3a9a58')) + G(22, 0, .5, tree(80, '#6b4630', '#3a9a58', '#4cb56a'))) + G(320, 138, 1, R(-22, -30, 44, 30, '#e9ecef', 6) + R(-8, -20, 16, 20, '#7a848e', 3) + S('M22 -26L40 -40', '#e9ecef', 4) + E(43, -43, 9, 5, '#e9ecef', 'transform="rotate(-40 43 -43)"')) +
        mid(car('#e9ecef', { inside: C(84, -52, 7.5, '#fff') + E(86, -52, 4.8, 4, '#e8963a') + C(118, -52, 7.5, '#fff') + E(120, -52, 4.8, 4, '#e8963a') })) + E(560, 137, 90, 7, '#9c4322') + E(470, 128, 22, 11, '#c9713f', 'opacity=".7"') + E(446, 118, 14, 8, '#c9713f', 'opacity=".5"') +
        P('M811 140Q880 96 960 112Q1060 72 1130 106Q1180 100 1200 140Z', '#9c4322') + G(1040, 136, 1, P('M-15 -10V-90Q-13 -116 0 -126Q13 -116 15 -90V-10Z', '#dfe4e8') + P('M-15 -10L-28 0V-28L-15 -44ZM15 -10L28 0V-28L15 -44ZM-15 -84L-24 -76V-94L-15 -100ZM15 -84L24 -76V-94L15 -100Z', '#8b949d') + S('M0 -118V-12', '#ffffff', 3)) + G(915, 138, 1, S('M0 0V-52', '#dfe4e8', 5) + R(-34, -74, 68, 26, '#e9ecef', 4) + S('M-22 -61H16M8 -68L18 -61L8 -54', '#a3340f', 5)) + cap('#c9622f', 8, 13, 4),
      sky: stars(51, 50, 140) + C(850, 66, 15, '#e6c9b0') + C(900, 120, 7, '#e6c9b0') },
    { id: 'dog-mode', group: 'Tesla in-jokes', name: 'Dog Mode', line: 'My driver will be back soon. The telly is on.',
      base: '#cfe6f2', bg: `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150"><g fill="#a9cfe2"><g id="p"><ellipse cx="40" cy="46" rx="13" ry="11"/><circle cx="25" cy="32" r="5.5"/><circle cx="35" cy="25" r="5.5"/><circle cx="47" cy="25" r="5.5"/><circle cx="56" cy="33" r="5.5"/></g><use href="#p" transform="translate(150 60) rotate(28)"/></g></svg>')}"),#cfe6f2`, ink: '#17344a', dim: '#34526a', tile: '#ffffff', main: ['#17608f', '#fff'], font: 'Sniglet',
      art: G(90, 140, 1, P('M-52 0V-50L0 -88L52 -50V0Z', '#d9574a') + P('M-62 -44L0 -94L62 -44L54 -36L0 -78L-54 -36Z', '#7a2f28') + P('M-22 0V-26A22 22 0 0 1 22 -26V0Z', '#3a1714')) + G(210, 140, 1, P('M-34 0L-26 -22H26L34 0Z', '#17608f') + E(0, -22, 26, 6, '#8a5a33') + many(5, i => C(-16 + i * 8, -26, 5, '#a8713f'))) + G(315, 140, 1, E(0, -26, 18, 26, '#f3efe6') + S('M-10 -4V0M10 -4V0', '#f3efe6', 9) + G(-2, -58, 1.35, dog(0, 0, '#f3efe6', '#3d342e')) + S('M-16 -12Q-34 -18 -34 -34', '#f3efe6', 7)) +
        G(462, 140, 1.27, auto('#ffffff', { model: 'Y', glass: '#8fc6df', inside: G(80, -59, .8, dog(0, 0, '#c98a4a', '#8a5628')) + G(120, -58, .8, dog(0, 0, '#5a4334', '#33241b')) })) +
        G(920, 140, 1, P('M-32 -8Q-46 -8 -46 -20Q-46 -30 -34 -28Q-38 -40 -26 -40Q-16 -40 -16 -28H16Q16 -40 26 -40Q38 -40 34 -28Q46 -30 46 -20Q46 -8 32 -8Q36 0 26 2Q16 2 16 -8H-16Q-16 2 -26 2Q-36 0 -32 -8Z', '#fffdf5', 'stroke="#d8cdb8" stroke-width="3"')) + G(1020, 140, 1, C(0, -18, 18, '#c6dc3a') + S('M-14 -29Q0 -18 -14 -7M14 -29Q0 -18 14 -7', '#fff', 3)) + G(1115, 140, 1, R(-9, -74, 18, 74, '#d8323c', 4) + E(0, -74, 14, 12, '#d8323c') + R(-18, -8, 36, 8, '#a8202a', 3) + C(-13, -52, 7, '#a8202a') + C(13, -52, 7, '#a8202a') + C(0, -52, 7, '#ffd447')) },
    { id: 'emissions', group: 'Tesla in-jokes', name: 'Emissions Testing', line: 'Zero emissions. Well, nearly zero.',
      base: '#e2efad', bg: 'radial-gradient(circle at 18% 30%,#b9d44a 0,#0000 32%),radial-gradient(circle at 74% 78%,#c5dc62 0,#0000 36%),#e2efad', ink: '#2c3a08', dim: '#4a5a1c', tile: '#fbffe9', main: ['#5a2d82', '#fff'], font: 'Bubblegum Sans',
      art: [[70, 86, 46, .55], [150, 70, 54, .65], [240, 92, 42, .7], [120, 118, 34, .6], [310, 96, 38, .8], [370, 112, 28, .85], [420, 118, 20, .9], [452, 124, 14, 1]].map(([x, y, r, o]) => C(x, y, r, '#9dbd2c', `opacity="${o}"`)).join('') + [[150, 66], [310, 94]].map(([x, y]) => C(x - 10, y, 3.5, '#2c3a08') + C(x + 10, y, 3.5, '#2c3a08') + S(`M${x - 9} ${y + 14}Q${x} ${y + 7} ${x + 9} ${y + 14}`, '#2c3a08', 3)).join('') +
        mid(car('#5a2d82', { inside: face(86, -51, '#f0c39a', '#3a2418') + S('M83 -48H89', '#a34', 1.6) + C(119, -52, 7.5, '#b9d44a') + C(116.5, -53.5, 1.4, '#222') + C(122, -53.5, 1.4, '#222') + S('M116 -48Q119 -50.5 122.5 -48', '#222', 1.5) })) + S('M462 116L448 110M463 124H445M462 132L448 138', '#5d7a10', 3) +
        G(950, 140, 1.1, E(0, -28, 46, 28, '#f07da2') + P('M40 -32L70 -44V-10L40 -22Z', '#e0608a') + C(-14, -34, 4, '#5a1430') + C(12, -34, 4, '#5a1430') + S('M-12 -18Q0 -10 12 -18', '#5a1430', 3.5)) + G(1110, 140, 1, S('M0 0V-56', '#5d6670', 5) + P('M0 -112L42 -44H-42Z', '#ffd23f', 'stroke="#2c3a08" stroke-width="5" stroke-linejoin="round"') + S('M-14 -58q5 -6 0 -12t0 -12M0 -58q5 -6 0 -12t0 -12M14 -58q5 -6 0 -12t0 -12', '#2c3a08', 3.5)),
      fall: { n: 10, size: 54, up: true, shape: C(-4, 2, 7, '#9dbd2c') + C(4, 0, 8, '#9dbd2c') + C(0, -5, 6, '#9dbd2c') } },

    // ----------------------------------------------------------------- Film
    { id: 'code-rain', group: 'Film and TV nights', name: 'Red Pill, Blue Pill', line: 'There is no petrol.',
      base: '#030b06', bg: '#030b06', ink: '#b6ffc9', dim: '#7fdc9a', tile: '#0c2415', main: ['#35e06a', '#02140a'], font: 'Share Tech Mono', dark: true,
      art: G(195, 138, 1.05, P('M-30 0Q-40 -40 -10 -44Q20 -50 28 -20Q30 -6 24 0Z', '#eafff0') + C(26, -48, 17, '#eafff0') + E(16, -80, 6, 21, '#eafff0', 'transform="rotate(-14 16 -80)"') + E(32, -82, 6, 21, '#eafff0', 'transform="rotate(6 32 -82)"') + C(31, -51, 2.6, '#c01b2e') + C(43, -45, 2.4, '#f58fb4') + C(-32, -14, 9, '#fff')) +
        mid(car('#0b0d0c', { glass: '#1c5a32', rim: '#35e06a', inside: face(86, -51, '#e8d2b8', '#111') + R(80, -54, 14, 4, '#000', 2) + face(119, -50, '#8a5a3a', '#111') + R(113, -53, 14, 4, '#000', 2) }) + `<g transform="translate(490 140)">${S(SHAPES[3].body, '#35e06a', 1.6)}</g>`) +
        G(930, 130, 1, P('M-70 8Q-60 -16 0 -14Q50 -14 58 8Z', '#c99a76') + G(-14, -26, 1, R(-26, -10, 52, 20, '#d8263a', 10) + R(-26, -10, 26, 20, '#ff5a5a', 10), -14)) + G(1090, 130, 1, P('M-58 8Q-50 -14 0 -14Q60 -16 70 8Z', '#c99a76') + G(14, -26, 1, R(-26, -10, 52, 20, '#2360d8', 10) + R(0, -10, 26, 20, '#5a9bff', 10), 14)),
      fall: { n: 26, size: 20, box: '0 0 20 260', still: true, shape: many(13, i => `<text x="3" y="${18 + i * 20}" font-family="monospace" font-size="19" font-weight="700" fill="${i === 12 ? '#d8ffe2' : '#2fc45c'}" opacity="${(.1 + i * .065).toFixed(2)}">${'3K0W7H5X9E1Y4'[i]}</text>`) } },
    { id: 'far-away', group: 'Film and TV nights', name: 'Far, Far Away', line: 'A long time ago, in a car park far, far away.',
      base: '#3a1d2e', bg: flat('#141433', '#5a2a4a 38%,#c8643c 78%,#e89a50'), ink: '#ffe44d', dim: '#ffe9cf', tile: '#2a1626', main: ['#ffe44d', '#201400'], font: 'Oswald:600', dark: true, plate: '#2a1626d9',
      art: P('M0 140Q100 96 210 122Q300 100 389 140Z', '#a85a34') + G(120, 134, 1, P('M-64 0Q-60 -52 0 -52Q60 -52 64 0Z', '#ecd2a4') + P('M-14 0V-24A14 14 0 0 1 14 -24V0Z', '#5a3a2a') + R(28, -58, 10, 16, '#d9b988')) + G(255, 134, .62, P('M-64 0Q-60 -52 0 -52Q60 -52 64 0Z', '#ecd2a4') + P('M-14 0V-24A14 14 0 0 1 14 -24V0Z', '#5a3a2a')) + G(335, 136, 1, S('M0 0V-88M-16 -60H16M-10 -74H10M-12 -44H12', '#cfc3b4', 4) + C(0, -92, 5, '#ff5a3c')) +
        mid(G(490, 128, 1, E(45, -8, 26, 7, '#7d8790') + E(178, -8, 26, 7, '#7d8790') + E(45, 4, 24, 4, '#9fe0ff', 'opacity=".75"') + E(178, 4, 24, 4, '#9fe0ff', 'opacity=".75"') + auto('#cf7a4a', { wheels: false, inside: C(100, -50, 7, '#a87b4a') + P('M90 -46Q91 -61 100 -61Q109 -61 110 -46L105 -47Q105 -56 100 -56Q95 -56 95 -47Z', '#7a5230') }) + R(-20, -46, 44, 13, '#a85a34', 6.5) + E(-20, -39.5, 4, 6.5, '#ffd9a8'))) +
        P('M811 140Q900 104 1010 120Q1110 88 1200 140Z', '#a85a34') + G(930, 138, 1, S('M-26 0L-10 -44M26 0L10 -44M0 0V-36', '#6b5548', 5) + R(-30, -70, 60, 28, '#8b7566', 7) + C(12, -56, 6, '#ffe44d') + S('M0 -70V-92', '#6b5548', 4)) + G(1060, 138, 1, S('M0 0V-22', '#dfe4e8', 8) + S('M0 -24V-108', '#7fd4ff', 11, 'opacity=".45"') + S('M0 -24V-108', '#eafaff', 5), -22) + G(1060, 138, 1, S('M0 0V-22', '#dfe4e8', 8) + S('M0 -24V-108', '#ff5a4a', 11, 'opacity=".5"') + S('M0 -24V-108', '#ffe9e4', 5), 22) + cap('#c98a50', 7, 9, 4),
      sky: stars(61, 90, 150) + C(740, 116, 34, '#ffe9b0') + C(850, 150, 24, '#ffb27a') },
    { id: '88mph', group: 'Film and TV nights', name: '88 Miles Per Hour', line: '1.21 gigawatts? That is one quick charger.',
      base: '#1c0b3a', bg: 'repeating-linear-gradient(90deg,#ff3fae2e 0 2px,#0000 2px 80px),repeating-linear-gradient(0deg,#ff3fae2e 0 2px,#0000 2px 80px),linear-gradient(180deg,#0f0628,#3a1064 60%,#7a1a6a)', ink: '#ffe9fb', dim: '#e8bfe6', tile: '#2b1056', main: ['#ff7a2f', '#220800'], font: 'Audiowide', dark: true, plate: '#1c0b3ae0', css: { '--ring': '0 0 0 2px #ff5fbf' },
      art: G(150, 140, 1, P('M-60 0V-64H60V0Z', '#4a2a7a') + many(4, i => R(-50 + i * 28, 0 - 56, 12, 56, '#6b45a3')) + P('M-70 -64H70L0 -100Z', '#6b45a3') + R(-22, -128, 44, 40, '#4a2a7a') + C(0, -107, 15, '#ffe9b0') + S('M0 -107V-118M0 -107L-7 -103', '#220800', 3)) + S('M205 6L178 30L196 34L166 46', '#9fe8ff', 5) +
        [0, 1].map(i => P(`M230 ${134 - i * 14}` + many(16, k => `Q${238 + k * 17} ${(110 - i * 12) + (k % 2) * 16} ${247 + k * 17} ${134 - i * 14}`) + `V${140 - i * 14}H230Z`, i ? '#ff7a2f' : '#ffc23f')).join('') +
        G(478, 140, 1.25, truck(R(4, -66, 40, 13, '#59626c', 3) + C(13, -68, 6.5, '#59626c') + C(33, -68, 6.5, '#59626c') + S('M22 -53L64 -62', '#59626c', 3.5) + S('M84 -14.5H152', '#5fd8ff', 3.4) + S('M40 -33H200', '#5fd8ff', 1.6, 'opacity=".9"'))) + S('M764 60L750 84L766 88L752 112M772 92L786 104', '#9fe8ff', 4) +
        G(960, 140, 1, R(-76, -92, 152, 78, '#0b0418', 8, 'stroke="#ff5fbf" stroke-width="3"') + S('M-50 -14V0M50 -14V0', '#ff5fbf', 5) + [['#ff5a4a', -76], ['#5fe08a', -54], ['#ffc23f', -32]].map(([c, y]) => many(9, i => R(-64 + i * 14.6, y - 6, 9, 12, i === 2 || i === 5 ? '#0b0418' : c, 2))).join('')) + G(1120, 140, 1, S('M0 0V-70', '#c3cad2', 5) + R(-34, -112, 68, 50, '#fff', 6) + S('M-22 -98H-4V-88H-22V-98M-22 -88V-76H-4V-88M6 -98H24V-88H6V-98M6 -88V-76H24V-88', '#0b0418', 4)),
      sky: C(800, 130, 80, '#ff7a5a') + C(800, 116, 66, '#ffb03f', 'opacity=".55"') + many(5, i => R(710, 104 + i * 20, 180, 4 + i * 2, '#1c0b3a')) },
    { id: 'park-assist', group: 'Film and TV nights', name: 'Jurassic Park Assist', line: 'Objects in camera are closer than they appear.',
      base: '#1d3324', bg: flat('#0d1f18', '#24472f 60%,#3a5f30'), ink: '#ffefb0', dim: '#d5e3b8', tile: '#13281b', main: ['#d8321f', '#fff'], font: 'Londrina Solid', dark: true,
      art: many(5, i => G(20 + i * 24, 140, 1, S('M0 0Q-6 -40 -22 -56M0 0Q0 -44 6 -66M0 0Q10 -34 28 -44', i % 2 ? '#2f7a3d' : '#3f9a4c', 6))) +
        G(330, 140, 1.02, P('M-196 -52Q-120 -70 -76 -80Q-30 -100 10 -92L26 -126Q40 -140 82 -130Q100 -124 100 -110L60 -104L98 -96Q92 -84 62 -84Q48 -74 40 -58Q22 -32 -10 -34L-20 -34Q-28 -22 -14 -10L4 -6V0H-34L-38 -16L-52 -34L-62 -8L-44 -4V0H-82L-78 -40Q-120 -52 -196 -52Z', '#7a9a4a') + P('M-150 -58Q-90 -66 -60 -84L-66 -60ZM-20 -92L-34 -52L-10 -90Z', '#5f7d38') + C(46, -120, 5, '#ffd23f') + C(47, -120, 2.3, '#1b1210') + P('M62 -105L66 -98L70 -104L75 -97L79 -106L84 -99L88 -108Z', '#fff') + S('M38 -66L56 -58L52 -50', '#7a9a4a', 7)) +
        G(478, 140, 1.18, auto('#e9e2cf', { rim: '#d8321f', skin: P('M66 -12L82 -40L98 -12L114 -40L130 -12L146 -40L160 -12Z', '#d8321f'), inside: face(86, -51, '#f0c39a', '#b03a1c') + E(90, -48, 1.8, 2.6, '#5a1a10') + face(119, -50, '#d9a070', '#3a2418') + E(123, -47, 1.8, 2.6, '#5a1a10') })) + S('M468 118H450M470 128H444', '#ffefb0', 3) +
        G(970, 140, 1, S('M-60 0V-112M60 0V-112', '#6b4a2a', 13) + S('M-74 -112H74', '#6b4a2a', 11) + S('M-60 -84H60M-60 -58H60M-60 -32H60', '#c9ced6', 2.5) + R(-34, -80, 68, 40, '#ffd23f', 4) + P('M-6 -46L6 -58H0L8 -74L-8 -58H-1Z', '#1b1210')) + many(5, i => G(1100 + i * 22, 140, 1, S('M0 0Q-6 -40 -22 -56M0 0Q0 -44 6 -66M0 0Q10 -34 28 -44', i % 2 ? '#2f7a3d' : '#3f9a4c', 6))) + cap('#3f7a35', 9, 27, 2),
      sky: [[800, 76, 1.3], [900, 140, .7]].map(([x, y, s]) => G(x, y, s, P('M0 0Q-26 -26 -58 -12Q-30 -10 -14 8Q-4 14 4 8Q30 -14 58 -8Q30 -28 12 -6L30 -14L14 2Z', '#4c7a56'))).join('') },
    { id: 'bigger-battery', group: 'Film and TV nights', name: 'A Bigger Battery', line: "We're going to need one.",
      base: '#0a4a66', bg: flat('#14607c', '#0a4a66 45%,#052a40'), ink: '#f3fbfd', dim: '#cfe6ee', tile: '#06324a', main: ['#c8231c', '#fff'], font: 'Anton', dark: true,
      art: G(200, 136, 1.3, P('M-34 4Q-22 -58 34 -80Q18 -34 38 4Z', '#4a5a66') + P('M8 4Q8 -40 34 -80Q18 -34 38 4Z', '#38454f')) + S('M110 130Q150 112 170 128M250 128Q290 112 330 130', '#fff', 5) +
        G(500, 122, 1, P('M-60 -14H262Q250 20 222 22H-26Q-52 18 -60 -14Z', '#8a4a28') + S('M-58 -10H258', '#f0e2c4', 6) + S('M-44 6H240', '#6b3518', 3)) + G(500, 112, 1.08, auto('#f4f5f7', { inside: face(119, -50, '#f0c39a', '#8a8f96') + E(123, -47, 1.8, 2.6, '#5a1a10') })) + S('M484 108V42', '#5a3320', 5) + P('M486 44L520 56L486 68Z', '#c8231c') +
        G(960, 138, 1, R(-13, -60, 26, 44, '#ffd23f', 12) + S('M0 -60V-76', '#5a3320', 3) + S('M-13 -42H13', '#c8231c', 7), 14) + G(1100, 136, 1, S('M-3 -4L-8 -78M0 -4L8 -80', '#e0ac84', 9) + E(-13, -80, 11, 5, '#e0ac84', 'transform="rotate(20 -13 -80)"') + E(14, -82, 11, 5, '#e0ac84', 'transform="rotate(-24 14 -82)"')) + S('M1064 128Q1100 112 1138 128', '#fff', 5) + cap('#2fa3c4', 9, 11, 9) + many(3, k => S(`M${[8, 414, 819][k]} 133` + many(12, () => 'q8 -8 16 0t15.4 0'), '#d6f2f8', 3.5)) },
    { id: 'strange', group: 'Film and TV nights', name: 'Strange Range', line: "Friends don't lie. Range estimates do.",
      base: '#14060c', bg: 'radial-gradient(ellipse at 50% 0,#6a0d1a 0,#2a0812 42%,#0c0408 100%)', ink: '#ffd9d2', dim: '#dba49c', tile: '#33101a', main: ['#d81824', '#fff'], font: 'Abril Fatface', dark: true, css: { '--ring': '0 0 0 2px #e8202c88' },
      art: S('M0 136Q40 60 90 108T190 84T300 116T389 120M60 140Q90 40 40 0M250 140Q230 60 290 30T330 0', '#3f1420', 9) + S('M811 128Q880 70 940 110T1060 80T1200 124M1140 140Q1110 50 1170 0M900 140Q930 70 880 20', '#3f1420', 9) +
        G(205, 140, 1, [[-46, .86], [0, 1], [46, .92]].map(([x, s], i) => G(x, 0, s, C(-15, -13, 12, 'none', 'stroke="#c9b0b4" stroke-width="3"') + C(18, -13, 12, 'none', 'stroke="#c9b0b4" stroke-width="3"') + S('M-15 -13L-4 -30H14L18 -13M-4 -30L2 -13L14 -30M14 -30L12 -38H20', '#c9b0b4', 3) + P('M-10 -32Q-12 -62 2 -62Q14 -62 10 -32Z', ['#e8a03c', '#3d7fd0', '#4c9a5c'][i]) + C(3, -72, 10, '#f0c39a') + P('M-8 -72A11 11 0 0 1 14 -75L20 -73L-8 -71Z', ['#e8202c', '#5a3320', '#2b2320'][i]))).join('')) +
        `<g transform="translate(0 0)">` + G(470, 4, 1.2, `<g transform="scale(1 -1)">${auto('#54678c', { glass: '#e8202c' })}</g>`) + '</g>' + S('M462 5H738', '#3f1420', 9) + S('M520 5Q524 30 514 44M600 74Q604 96 594 112M690 5Q684 40 694 58', '#3f1420', 5) +
        G(1010, 140, 1, S('M-24 0Q-14 -46 -10 -62M24 0Q14 -46 10 -62M-10 -58Q-46 -40 -56 -6M10 -58Q46 -40 56 -6', '#5e2030', 9) + E(0, -58, 16, 24, '#5e2030') + many(5, i => `<g transform="translate(0 -92) rotate(${i * 72})">${P('M0 0Q-13 -14 0 -30Q13 -14 0 0Z', '#8a1a28')}${S('M0 -8V-22', '#ffb0a0', 1.8, 'stroke-dasharray="1 5"')}</g>`) + C(0, -92, 5, '#1c0a10')),
      sky: S('M-10 8Q190 30 390 8T790 8T1190 8T1610 8', '#0c0408', 4) + many(40, i => { const x = 10 + i * 41, y = 9 + Math.sin(x / 63.7) * 5; return S(`M${x} ${(y - 6).toFixed()}V${(y + 4).toFixed()}`, '#1c0a10', 5) + E(x, (y + 14).toFixed(), 8, 11, ['#ff4a4a', '#ffd447', '#4fd07a', '#5ab8ff', '#ff8ad0'][i % 5]); }),
      fall: { n: 18, size: 6, shape: C(0, 0, 6, '#d9b8b4') } },
    { id: 'wizard', group: 'Film and TV nights', name: 'Platform 9¾ kW', line: 'Mischief managed. Sentry Mode on.',
      base: '#1c1f45', bg: flat('#0d1030', '#2c2f66 60%,#5a4a70'), ink: '#ffe6a8', dim: '#d8d0ea', tile: '#2a2d5e', main: ['#8a1a2c', '#fff'], font: 'Almendra:700', dark: true,
      art: G(190, 140, 1, P('M-170 0L-120 -34L-60 -30L0 -44L70 -30L130 -34L190 0Z', '#14163a') + P('M-90 -20V-74L-76 -100L-62 -74V-50H-34V-92L-16 -124L2 -92V-58H28V-82L44 -108L60 -82V-46H84V-66L96 -86L108 -66V-20Z', '#262a5c') + [[-80, -66], [-80, -44], [-20, -84], [-20, -62], [-20, -40], [40, -74], [40, -52], [93, -56], [70, -36], [10, -42], [-48, -38]].map(([x, y]) => R(x, y, 7, 11, '#ffc94d', 3)).join('')) +
        G(470, 110, 1.2, auto('#7fc4d6', { inside: face(88, -51, '#f0c39a', '#1b1210') + C(87, -51, 2.6, 'none', 'stroke="#222" stroke-width="1.2"') + C(93.4, -51, 2.6, 'none', 'stroke="#222" stroke-width="1.2"') + face(120, -50, '#f0c39a', '#d9541e') + G(70, -51, .5, C(0, 0, 11, '#fff') + C(-4, -2, 3, '#ffb52e') + C(4, -2, 3, '#ffb52e') + C(-4, -2, 1.4, '#111') + C(4, -2, 1.4, '#111')) }), -8) + many(9, i => G(452 - (i * 37) % 80, 96 + (i * 23) % 46, .35 + (i % 3) * .16, star(14, '#ffe08a', 4, .25))) +
        G(935, 140, 1, S('M0 0V-66', '#8b7566', 7) + C(0, -86, 26, '#8a1a2c', 'stroke="#ffe6a8" stroke-width="4"') + S('M-6 -98L-14 -84H2M-4 -92V-74M6 -98L16 -74M18 -98L6 -74', '#ffe6a8', 0) + P('M-2 -104L-14 -84H-3L-7 -68L12 -90H1L6 -104Z', '#ffe6a8')) + G(1060, 138, 1, R(-46, -44, 92, 36, '#6b4a2a', 4) + S('M-24 -44V-8M24 -44V-8', '#ffc94d', 5) + S('M-46 -8H58V-78', '#c9ced6', 5) + C(-30, -4, 7, '#1b1210') + C(34, -4, 7, '#1b1210') + E(0, -62, 15, 18, '#fff') + C(0, -84, 13, '#fff') + C(-5, -86, 4, '#ffb52e') + C(5, -86, 4, '#ffb52e') + C(-5, -86, 1.8, '#111') + C(5, -86, 1.8, '#111') + P('M-2 -81H2L0 -76Z', '#5a3a28')),
      sky: stars(71, 90) + C(860, 70, 40, '#fff1c4') + C(846, 60, 7, '#ecd9a0') + C(872, 84, 9, '#ecd9a0') + [[700, 126], [745, 50], [790, 110], [925, 150]].map(([x, y]) => R(x - 4, y, 8, 30, '#fdf6e0', 2) + P(`M${x} ${y - 1}q-6 -8 0 -18q6 10 0 18Z`, '#ffb52e')).join('') },
  ];
  return list;
})();
