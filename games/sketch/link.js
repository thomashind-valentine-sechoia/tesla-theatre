// Keeps a live drawing whole on its way from a phone to the car. The relays may drop, repeat or reorder messages.
// The phone numbers every chunk of ink. The car draws them strictly in order and says how far it has got.
export class Sender {
  constructor(send, chunks = []) { this.send = send; this.chunks = chunks; this.got = 0; this.wait = []; this.at = 0; this.moved = 0; }
  add(ev) { const l = this.wait.at(-1); if (ev[0] === 'm' && l?.[0] === 'm' && l.length < 200) l.push(...ev.slice(1)); else this.wait.push([...ev]); }
  tick(now) {                                     // call often
    if (this.wait.length && now - this.at > 75) {
      this.chunks.push(this.wait); this.wait = []; this.at = now;
      const n = Math.max(this.got, this.chunks.length - 2); this.out(n);            // the last chunk rides along again, in case it was lost
      if (this.got >= this.chunks.length - 1) this.moved = now;
    } else if (this.got < this.chunks.length && now - Math.max(this.moved, this.at) > 900) { this.moved = now; this.out(this.got); }
  }
  out(n) { let size = 0, end = n; while (end < this.chunks.length && size < 9000) size += JSON.stringify(this.chunks[end++]).length; if (end > n) this.send({ n, c: this.chunks.slice(n, end) }); }
  heard(got, gap, now) { if (got > this.got || (gap && got < this.got)) { this.got = Math.min(got, this.chunks.length); this.moved = now; } if (gap && now - (this.fixed ?? -1e9) > 250) { this.fixed = now; this.out(this.got); } }
  get done() { return !this.wait.length && this.got >= this.chunks.length; }
}
export class Receiver {
  constructor(draw, got = 0) { this.draw = draw; this.got = got; this.early = new Map(); }
  take(n, chunks) {                               // returns true while something is missing
    if (!Number.isInteger(n) || !Array.isArray(chunks)) return false;
    chunks.forEach((c, i) => { if (n + i >= this.got && n + i < this.got + 4000) this.early.set(n + i, c); });
    while (this.early.has(this.got)) { const c = this.early.get(this.got); this.early.delete(this.got++); this.draw(Array.isArray(c) ? c : []); }
    return this.early.size > 0;
  }
}
