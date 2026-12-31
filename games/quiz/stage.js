// The glasses on the bar. Each is a rendered glass with a rendered drink inside it, cut off at the level of that player's score.
export const COLORS = ['#e8402f', '#ff7a1a', '#f6bf26', '#58b62c', '#2f8df0', '#9b4fe0'];
export const INK = ['#fff', '#1a1206', '#1a1206', '#0b1c06', '#fff', '#fff'];
const W = 360, H = 620, TOP = 226, FLOOR = 506, FOOT = 545;
const load = src => new Promise((yes, no) => { const i = new Image(); i.onload = () => yes(i); i.onerror = no; i.src = src; });
export async function makeStage(cv) {
  const g = cv.getContext('2d'), [empty, ...full] = await Promise.all(['g', 0, 1, 2, 3, 4, 5].map(k => load(`art/glass-${k}.webp`)));
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; let vw = 0, vh = 0, seats = [], bits = [], T = 0;
  const size = () => { const d = Math.min(1.5, devicePixelRatio || 1); vw = innerWidth; vh = innerHeight; cv.width = vw * d; cv.height = vh * d; g.setTransform(d, 0, 0, d, 0, 0); };
  addEventListener('resize', size); size();
  const seat = (i, n) => { const gap = Math.min(vw / (n + .35), vh * .34); return { x: vw / 2 + (i - (n - 1) / 2) * gap, w: gap, y: vh - Math.max(vh, vw / 1.6) * .092 }; };
  const scale = () => vh * .31 / H;
  return {
    seat,
    set(list) { seats = list.map((p, i) => ({ ...(seats.find(s => s.id === p.id) ?? { lvl: 0, x: seat(i, list.length).x, y0: calm ? 0 : -vh * .5, wob: 0, sip: 0 }), ...p })); },
    level(i, v) { if (seats[i]) seats[i].to = v; },
    wobble(i) { if (seats[i] && !calm) seats[i].wob = 1; },
    fizz(i, n = 40) { const s = seats[i]; if (!s || calm) return; const k = scale(), y = seat(i, seats.length).y - (FOOT - TOP) * k; for (let j = 0; j < n; j++) bits.push({ x: s.x + (Math.random() - .5) * 120 * k, y, vx: (Math.random() - .5) * vh * .5, vy: -vh * (.3 + Math.random() * .75), r: (2 + Math.random() * 7) * k * 1.6, c: s.c, t: 0 }); },
    draw(dt, lift = 0) {
      T += dt; g.clearRect(0, 0, vw, vh); const k = scale();
      seats.forEach((s, i) => {
        const at = seat(i, seats.length), e = 1 - Math.exp(-dt * 7); s.x += (at.x - s.x) * e; s.y0 += (0 - s.y0) * e; s.lvl += ((s.to ?? 0) - s.lvl) * (1 - Math.exp(-dt * 1.7)); s.wob = Math.max(0, s.wob - dt * 1.6);
        const pouring = Math.min(1, Math.abs((s.to ?? 0) - s.lvl) * 14), x = s.x - W * k / 2, y = at.y - FOOT * k + s.y0, L = Math.min(1, s.lvl);
        g.save(); g.globalAlpha = s.away ? .4 : 1;
        // its reflection in the varnish
        g.save(); g.translate(0, (at.y + s.y0) * 2); g.scale(1, -1); g.globalAlpha *= .16; g.beginPath(); g.rect(x, y + H * k * .55, W * k, H * k * .45); g.clip(); g.drawImage(empty, x, y, W * k, H * k); if (L > .02) g.drawImage(full[s.c], x, y, W * k, H * k); g.restore();
        g.fillStyle = '#0007'; g.beginPath(); g.ellipse(s.x, at.y - 6 * k, 88 * k, 15 * k, 0, 0, 7); g.fill();
        g.translate(s.x, at.y); g.rotate(Math.sin(T * 26) * s.wob * .05); g.translate(-s.x, -at.y);
        g.drawImage(empty, x, y, W * k, H * k);
        if (L > .004) {
          const sy = FLOOR - L * (FLOOR - TOP), hw = 49 + 27 * L, cx = 180, wave = 2.2 + pouring * 7, X = v => x + v * k, Y = v => y + v * k;
          const surf = v => sy + Math.sin(v * .07 + T * 5) * wave * .5 + Math.sin(v * .031 - T * 3.4) * wave * .5;
          g.save(); g.beginPath(); g.moveTo(X(0), Y(H)); g.lineTo(X(0), Y(sy)); g.lineTo(X(cx - hw), Y(surf(cx - hw))); for (let v = -hw; v <= hw; v += 6) g.lineTo(X(cx + v), Y(surf(cx + v) + Math.sqrt(Math.max(0, 1 - (v / hw) ** 2)) * hw * .1)); g.lineTo(X(W), Y(sy)); g.lineTo(X(W), Y(H)); g.clip();
          g.drawImage(full[s.c], x, y, W * k, H * k);
          g.fillStyle = '#ffffff'; for (let b = 0; b < 15; b++) { const sp = 40 + b * 7 % 34, p = ((T * sp + b * 83) % Math.max(24, FLOOR - sy)), bx = cx + Math.sin(b * 2.4) * (hw - 12) * .86 + Math.sin(T * 2 + b) * 2; g.globalAlpha = (s.away ? .3 : 1) * (.18 + b % 3 * .1); g.beginPath(); g.arc(X(bx), Y(FLOOR - 8 - p), (1.6 + b % 4 * .9) * k, 0, 7); g.fill(); }
          g.restore();
          g.save(); g.beginPath(); g.ellipse(X(cx), Y(sy), hw * k, hw * .1 * k, 0, 0, 7); g.fillStyle = COLORS[s.c]; g.globalAlpha *= .92; g.fill(); g.lineWidth = 2.4 * k; g.strokeStyle = '#ffffff8c'; g.stroke();
          g.fillStyle = '#ffffffb8'; const foam = 9 + Math.round(pouring * 12); for (let b = 0; b < foam; b++) { const a = b * 2.39996 + T * .12, r = Math.sqrt((b + .5) / foam); g.beginPath(); g.arc(X(cx + Math.cos(a) * r * (hw - 5)), Y(sy + Math.sin(a) * r * hw * .07 - pouring * 3), (1.8 + b % 4 * 1.2 + pouring * 2) * k, 0, 7); g.fill(); } g.restore();
        }
        g.restore();
      });
      bits = bits.filter(b => (b.t += dt) < 2.2 && b.y < vh); for (const b of bits) { b.vy += vh * 1.3 * dt; b.x += b.vx * dt; b.y += b.vy * dt; g.globalAlpha = Math.min(1, 2.2 - b.t); g.fillStyle = COLORS[b.c]; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); g.fillStyle = '#ffffffa0'; g.beginPath(); g.arc(b.x - b.r * .3, b.y - b.r * .3, b.r * .3, 0, 7); g.fill(); } g.globalAlpha = 1;
    },
  };
}
