// Turns the way a phone is held into steering. Held sideways like a wheel, or flat like a tray, tipping one end down steers that way.
// It uses the phone's own sense of which way is up, so it reads the same on iPhone and Android.
const rad = Math.PI / 180;
export const shape = (a, full = 34) => { const d = a / rad, s = Math.sign(d), m = Math.max(0, Math.abs(d) - 2) / (full - 2); return s * Math.min(1, m) ** 1.2; };
// beta and gamma in degrees; angle is how far the picture is turned from the phone's natural way up.
// Held flatter, the same turn tips the phone less, so it counts for more.
export function lean(beta, gamma, angle) { const b = beta * rad, g = gamma * rad, x = -Math.cos(b) * Math.sin(g), y = Math.sin(b), a = angle * rad; const side = -(x * Math.cos(a) - y * Math.sin(a)), up = Math.max(.5, Math.hypot(x, y)); return Math.asin(Math.max(-1, Math.min(1, side / up))); }
export const topLeft = (beta, gamma) => -Math.cos(beta * rad) * Math.sin(gamma * rad);   // above zero when the top of the phone points left
export function tilt(changed) {
  const T = { mode: typeof DeviceOrientationEvent === 'undefined' ? 'none' : typeof DeviceOrientationEvent.requestPermission === 'function' ? 'ask' : 'listen', side: 1, raw: 0, zero: 0, forced: false };
  const feel = e => {
    if (e.beta === null || e.gamma === null) return; const up = topLeft(e.beta, e.gamma), side = up > .4 ? 1 : up < -.4 ? -1 : T.side, base = screen.orientation?.angle ?? window.orientation ?? 0; let turned = false; if (side !== T.side) { T.side = side; turned = true; }
    T.raw = lean(e.beta, e.gamma, T.forced ? base + side * 90 : base); if (T.mode !== 'on') { T.mode = 'on'; turned = true; } if (turned) changed();
  };
  const listen = () => { addEventListener('deviceorientation', feel); setTimeout(() => { if (T.mode === 'listen') { T.mode = 'none'; changed(); } }, 2500); };
  if (T.mode === 'listen') listen();
  T.allow = async () => { if (T.mode !== 'ask') return; try { const r = await DeviceOrientationEvent.requestPermission(); if (r === 'granted') { T.mode = 'listen'; listen(); } else T.mode = 'no'; } catch { T.mode = 'ask'; } changed(); };
  T.centre = () => { T.zero = Math.max(-.45, Math.min(.45, T.raw)); };
  Object.defineProperty(T, 'steer', { get: () => shape(T.raw - T.zero) }); return T;
}
