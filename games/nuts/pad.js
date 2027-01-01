// The joystick and the hold-down buttons, shared by the phones and by solo play on the car screen.
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
export const fresh = () => ({ x: 0, y: 0, j: 0, h: 0, b: 0, d: 0 });
export function stick(hands, changed = () => {}) {
  const p = el('div', 'stick'), k = el('i'); p.append(k); p.setAttribute('role', 'application'); p.setAttribute('aria-label', 'Joystick. Push it to run or climb'); let who = null, cx = 0, cy = 0;
  const move = e => { const R = Math.min(p.clientWidth, p.clientHeight) * .3, x = (e.clientX - cx) / R, y = (e.clientY - cy) / R, m = Math.max(1, Math.hypot(x, y)); hands.x = x / m; hands.y = -y / m; k.style.transform = `translate(${hands.x * R}px,${-hands.y * R}px)`; changed(); }, off = e => { if (e && e.pointerId !== who) return; who = null; hands.x = hands.y = 0; k.style.transform = ''; p.classList.remove('on'); changed(true); };
  p.addEventListener('pointerdown', e => { if (who !== null) return; e.preventDefault(); try { p.setPointerCapture(e.pointerId); } catch {} who = e.pointerId; const r = p.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; p.classList.add('on'); move(e); }); p.addEventListener('pointermove', e => { if (e.pointerId === who) move(e); }); for (const t of ['pointerup', 'pointercancel']) p.addEventListener(t, off); p.lift = () => off(); return p;
}
export function hold(hands, key, text, note, changed = () => {}) {        // key: h to jump, b to bury, d to dig
  const b = el('button', 'hold ' + key), s = el('small', '', note); b.type = 'button'; b.append(el('b', '', text), s); b.note = s; const on = new Set(), set = v => { if (!!hands[key] === v) return; hands[key] = v ? 1 : 0; if (v && key === 'h') hands.j++; b.classList.toggle('on', v); changed(true); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} on.add(e.pointerId); set(true); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, e => { on.delete(e.pointerId); if (!on.size) set(false); }); b.lift = () => { on.clear(); set(false); }; return b;
}
