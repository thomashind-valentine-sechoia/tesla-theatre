// Passes messages between the car and the phones through free public MQTT relays.
// Everything is encrypted with a key made from the game code, so the relays only ever see scrambled bytes.
const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const local = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('relay');
const enc = new TextEncoder(), dec = new TextDecoder();
export const ALPHABET = 'ACDEFGHJKLMNPQRTUVWXY3479';
export const random = n => Array.from({ length: n }, () => {      // skips values that would make some letters likelier
  let v; do v = crypto.getRandomValues(new Uint8Array(1))[0]; while (v >= 250);
  return ALPHABET[v % 25];
}).join('');

const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const packet = (type, body) => {
  const len = []; let n = body.length;
  do { len.push(n % 128 | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n);
  const out = new Uint8Array(1 + len.length + body.length);
  out[0] = type; out.set(len, 1); out.set(body, 1 + len.length);
  return out;
};

class Relay {                                    // just enough MQTT 3.1.1 to subscribe and publish
  constructor(url, topics, hear, changed) { Object.assign(this, { url, topics, hear, changed, up: false, wait: 1000 }); this.open(); }
  open() {
    clearTimeout(this.retry); clearInterval(this.beat);
    let ws; try { ws = new WebSocket(this.url, 'mqtt'); } catch { return; }
    this.ws = ws; ws.binaryType = 'arraybuffer';
    let buf = new Uint8Array(0);
    const slow = setTimeout(() => ws.close(), 12000);
    ws.onopen = () => ws.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 60, ...str('amp' + random(16))]));
    ws.onmessage = e => {
      this.last = Date.now();
      const add = new Uint8Array(e.data), all = new Uint8Array(buf.length + add.length);
      all.set(buf); all.set(add, buf.length); buf = all;
      for (;;) {
        let len = 0, i = 1, b, m = 1;
        do { if (i >= buf.length) return; b = buf[i++]; len += (b & 127) * m; m *= 128; } while (b & 128 && i < 6);
        if (buf.length < i + len) return;
        const type = buf[0] >> 4, body = buf.slice(i, i + len);
        buf = buf.slice(i + len);
        if (type === 2) {
          if (body[1]) { ws.close(); return; }
          ws.send(packet(0x82, [0, 1, ...this.topics.flatMap(t => [...str(t), 0])]));
        } else if (type === 9) { clearTimeout(slow); this.up = true; this.wait = 1000; this.changed(); }
        else if (type === 3) { const n = body[0] * 256 + body[1]; this.hear(body.slice(2 + n)); }
      }
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      clearTimeout(slow); clearInterval(this.beat);
      const was = this.up; this.up = false; if (was) this.changed();
      if (this.shut) return;
      this.retry = setTimeout(() => this.open(), this.wait);
      this.wait = Math.min(this.wait * 2, 30000);
    };
    this.last = Date.now();
    this.beat = setInterval(() => {
      if (!this.up) return;
      if (Date.now() - this.last > 50000) return this.again();
      ws.send(packet(0xC0, []));
    }, 20000);
  }
  again() { const old = this.ws; this.ws = null; this.up = false; try { old?.close(); } catch {} this.wait = 1000; this.open(); this.changed(); }
  send(topic, bytes) {
    if (!this.up || this.ws.readyState !== 1) return;
    const t = str(topic), body = new Uint8Array(t.length + bytes.length);
    body.set(t); body.set(bytes, t.length);
    this.ws.send(packet(0x30, body));
  }
  close() { this.shut = true; clearTimeout(this.retry); clearInterval(this.beat); this.ws?.close(); }
}

// me: 'car', or this phone's private id. hear(message) gets each message once, even when several relays deliver it.
export async function connect(code, me, hear, changed = () => {}) {
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('ampersand v1'), iterations: 150000 }, base, 512));
  const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const room = 'amprsnd/' + Array.from(bits.slice(32, 48), b => b.toString(16).padStart(2, '0')).join('') + '/';
  const seen = new Set();
  const incoming = async bytes => {
    try {
      const m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12), additionalData: enc.encode(me) }, key, bytes.slice(12))));
      if (seen.has(m.mid)) return;
      seen.add(m.mid); if (seen.size > 400) seen.delete(seen.values().next().value);
      hear(m);
    } catch (e) { if (e.name !== 'OperationError' && !(e instanceof SyntaxError)) throw e; }   // someone else's noise
  };
  const relays = (local ? local.split(',') : RELAYS).map(u => new Relay(u, [room + me], incoming, () => changed(relays.some(r => r.up))));
  const wake = () => { if (document.visibilityState === 'visible') relays.forEach(r => { if (!r.up || Date.now() - r.last > 25000) r.again(); }); };
  document.addEventListener('visibilitychange', wake); addEventListener('online', wake);
  return {
    get up() { return relays.some(r => r.up); },
    async send(to, msg) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(to) }, key, enc.encode(JSON.stringify({ ...msg, mid: random(12) }))));
      const out = new Uint8Array(12 + body.length); out.set(iv); out.set(body, 12);
      relays.forEach(r => r.send(room + to, out));
    },
    close() { document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); relays.forEach(r => r.close()); },
  };
}
