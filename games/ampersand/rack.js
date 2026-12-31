import { TILES, RACK, points, loadWords } from './engine.js';
import { clack, rustle, tick } from './sound.js';

const BAG = `<svg viewBox="0 0 86 100" aria-hidden="true"><path d="M27 24C8 40 2 62 5 80c2 13 14 17 38 17s36-4 38-17c3-18-3-40-22-56z" fill="#2447c4"/><path d="M59 24c19 16 25 38 22 56-2 13-14 17-38 17 24-8 30-38 16-73z" fill="#1a3596"/><path d="M27 24C20 16 17 9 21 4c6 5 9 1 13 1s6 4 9 0 6 0 10 0 7 4 12-1c5 5 1 12-6 20z" fill="#3a5cd8"/><path d="M25 25h36" stroke="#ffc93c" stroke-width="5" stroke-linecap="round"/><path d="M57 26c7 5 8 10 6 17m-6-17c2 6 1 11-3 15" stroke="#ffc93c" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;
export const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
export const button = (text, cls, fn, disabled = false) => { const b = h('button', cls, text); b.type = 'button'; b.onclick = fn; b.disabled = disabled; return b; };

export const pop = (host, title, fill) => new Promise(done => {
  const back = h('div', 'pop'), card = h('div'), head = h('div', 'head');
  const end = v => { back.remove(); done(v); };
  head.append(h('h3', '', title), button('Close', 'btn', () => end(null)));
  card.append(head); fill(card, end); back.append(card); host.append(back);
});
const az = (fn, extra = []) => { const g = h('div', 'az'); g.append(...[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(l => button(l, '', () => fn(l))), ...extra); return g; };
export const letters = host => pop(host, 'Which letter is your & tile?', (card, end) => card.append(az(end)));
const KIND = { n: 'noun', v: 'verb', a: 'adjective', r: 'adverb', u: 'exclamation', p: 'preposition', c: 'joining word', o: 'pronoun' };
const sheets = {};
export async function meaning(w) {               // [text, kind] or null when there is no meaning on file
  const file = w.slice(0, 2);
  const sheet = await (sheets[file] ??= fetch(new URL(`meanings/${file}.json`, import.meta.url)).then(r => r.ok ? r.json() : {}).catch(() => { delete sheets[file]; return {}; }));
  const t = sheet[w]; if (!t) return null;
  if (t[0] !== '=') return [t.slice(1), KIND[t[0]]];
  const [base, gloss] = t.slice(2).split('|');   // a form of another word
  const how = { n: 'Plural of', v: 'From the verb', a: 'From', r: 'In a way that is', q: 'Being' }[t[1]];
  return [`${how} ${base}: ${gloss ?? sheet[base].slice(1)}`, t[1] === 'q' ? 'noun' : KIND[t[1]]];
}
export const checker = (host, words) => pop(host, 'Check a word', card => {      // own keys: a phone keyboard would cover the page
  let w = ''; const area = h('div', 'area'); card.append(area);
  const type = () => {
    const out = h('div', 'word', w || 'Type a word'); out.classList.toggle('hint', !w);
    area.replaceChildren(out, az(l => { if (w.length < 15) w += l; type(); }, [button('Delete', 'wide', () => { w = w.slice(0, -1); type(); })]), button('Check', 'btn go', verdict, w.length < 2));
  };
  const verdict = async () => {
    const all = words(), ok = all?.has(w.toLowerCase());
    const big = h('div', 'yes ' + (ok ? 'good' : 'bad'), !all ? 'One moment' : ok ? 'Yes' : 'No'), text = h('p', '', !all ? 'The word list is still loading. Try again in a few seconds.' : ok ? 'Looking up the meaning.' : `${w} isn’t in the word list.`);
    area.replaceChildren(h('div', 'word', w), big, text, button('Check another', 'btn go', () => { w = ''; type(); }));
    if (!ok) return;
    const m = await meaning(w.toLowerCase());
    text.textContent = m ? m[0][0].toUpperCase() + m[0].slice(1) + '.' : 'You can play it, but I don’t have a meaning for this one.';
    if (m?.[1]) text.prepend(h('b', '', m[1][0].toUpperCase() + m[1].slice(1) + '. '));
  };
  type();
});

// root: element to fill. send(action): asks the car. turned(): true while the page is drawn sideways on an upright phone.
export function playerView(root, { send, turned = () => false, key = '' }) {
  root.innerHTML = `<div class="rk"><div class="side"><div class="scores"></div>
    <div class="mid-row"><div class="say" role="status"><h2></h2><p></p></div><button class="bag" type="button">${BAG}<span></span></button></div>
    <div class="stand"></div><div class="keys"></div></div></div>`;
  const $ = s => root.querySelector(s), rk = $('.rk'), stand = $('.stand'), keys = $('.keys');
  let s = null, words = null, slots = Array(RACK).fill(null), revealed = new Set(), picked = new Set();
  let sure = false, waiting = false, note = null, drag = null;
  const els = new Map();
  try { const m = JSON.parse(localStorage.getItem('amp-stand' + key)); if (m) { revealed = new Set(m.revealed); slots = m.slots; } } catch {}
  const keep = () => { try { localStorage.setItem('amp-stand' + key, JSON.stringify({ revealed: [...revealed], slots })); } catch {} };
  const getWords = () => loadWords().then(w => { words = w; draw(); }, () => setTimeout(getWords, 8000));
  getWords();

  // When the page is drawn sideways, screen y runs across it and screen x runs up it.
  const pt = e => turned() ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY };
  const box = el => { const r = el.getBoundingClientRect(); return turned() ? { x: r.top, y: innerWidth - r.right, w: r.height, h: r.width } : { x: r.left, y: r.top, w: r.width, h: r.height }; };

  const mine = () => s && s.phase === 'play' && s.turn === s.you.i;
  const undrawn = () => s ? s.you.rack.filter(id => !revealed.has(id)) : [];
  const staged = () => mine() ? s.staged : [];
  const toStand = (id, at) => {
    const was = slots.indexOf(id); if (was >= 0) slots[was] = null;
    if (at == null) at = slots.indexOf(null);
    if (slots[at] !== null) {                    // shuffle along towards the nearest gap
      let gap = -1;
      for (let d = 1; d < RACK; d++) { if (slots[at + d] === null) { gap = at + d; break; } if (slots[at - d] === null) { gap = at - d; break; } }
      const by = gap > at ? -1 : 1;
      for (let i = gap; i !== at; i += by) slots[i] = slots[i + by];
    }
    slots[at] = id;
  };
  const best = () => {                           // longest word spelled by neighbours on the stand
    if (!words) return '';
    const run = slots.map(id => id === null ? ' ' : TILES[id]).join('');
    for (let n = RACK; n > 1; n--) for (let i = 0; i + n <= RACK; i++) {
      const w = run.slice(i, i + n);
      if (/^[A-Z]+$/.test(w) && words.has(w.toLowerCase())) return w;
    }
    return '';
  };
  const say = (big, small = '', cls = '') => { $('.say h2').textContent = big; const p = $('.say p'); p.textContent = small; p.className = cls; };
  const tileEl = id => {
    const l = TILES[id], e = h('div', 'tile' + (l === '&' ? ' wild' : ''), l);
    if (l !== '&') e.append(h('small', '', points(l)));
    e.dataset.id = id; return e;
  };

  function draw() {
    if (!s) return;
    const out = staged(), wait = undrawn().length, bag = $('.bag'), who = s.players[s.turn]?.name;
    $('.scores').replaceChildren(...s.players.map((p, i) => {
      const d = h('div', (s.phase === 'play' && s.turn === i ? 'on' : '') + (p.on ? '' : ' off'));
      d.append(h('span', '', i === s.you.i ? 'You' : p.name), h('b', '', p.score)); return d;
    }));
    bag.classList.toggle('ready', wait > 0);
    bag.querySelector('span').textContent = wait ? 'Tap' : s.bag;
    bag.setAttribute('aria-label', wait ? `Draw a tile, ${wait} to draw` : `${s.bag} tiles left in the bag`);

    const w = stand.clientWidth / RACK;
    stand.style.setProperty('--fs', w * .56 + 'px');
    for (const [id, el] of els) if (!slots.includes(id) && el !== drag?.el) { el.remove(); els.delete(id); }
    slots.forEach((id, i) => {
      if (id === null) return;
      let el = els.get(id);
      if (!el) els.set(id, el = tileEl(id));
      if (!el.parentNode) stand.append(el);
      el.classList.toggle('pick', picked.has(id)); el.classList.toggle('gone', out.includes(id));
      if (el !== drag?.el) el.style.transform = `translate(${i * w + 2.5}px,${picked.has(id) ? -w * .16 : 0}px)`;
    });

    if (s.phase === 'over') {
      const top = Math.max(...s.players.map(p => p.score)), won = s.players.filter(p => p.score === top);
      say(won.length > 1 ? 'It’s a draw' : s.players[s.you.i].score === top ? 'You won!' : `${won[0].name} won`, 'Start another game on the car screen.');
    } else if (note) say(note.big, note.small, note.cls);
    else if (out.length) s.try ? say(s.try.words || 'Not there yet', s.try.err ?? `${s.try.total} points if you finish now`, s.try.ok ? 'good' : 'bad') : say('Now place them', 'Drag your tiles into position on the car screen.');
    else if (wait) say(wait === RACK ? 'Tap the bag' : `Draw ${wait} more`, wait === RACK ? 'Each tap draws one tile.' : 'Keep tapping the bag.');
    else {
      const b = best();
      say(mine() ? 'Your turn' : `${who}’s turn`, b ? `${b} is a word` : mine() ? 'Tap the tiles you want, then Play.' : 'Slide your tiles around to try out words.', b ? 'good' : '');
    }

    const list = [], n = picked.size;
    if (s.phase === 'play') {
      if (out.length) {
        list.push(button('Take back', '', () => ask({ a: 'unstage' }), waiting));
        if (n) list.push(button(`Add ${n}`, '', stage, waiting));
        list.push(button(s.try?.ok ? `Finish for ${s.try.total}` : 'Finish turn', 'go', () => ask({ a: 'play' }), waiting || !s.try?.ok));
      } else {
        list.push(button('Shuffle', '', mix), button('Check word', '', () => checker(rk, () => words)),
          button(n ? `Swap ${n}` : 'Swap', '', () => ask({ a: 'swap', ids: [...picked] }), !mine() || !n || s.bag < n || waiting),
          button(sure ? 'Sure?' : 'Pass', sure ? 'sure' : '', () => {
            if (sure) { sure = false; return ask({ a: 'pass' }); }
            sure = true; draw(); setTimeout(() => { if (sure) { sure = false; draw(); } }, 2500);
          }, !mine() || waiting),
          button(waiting ? 'Sending' : n ? `Play ${n}` : 'Play', 'go', stage, !mine() || !n || waiting));
      }
    }
    keys.replaceChildren(...list);
    keep();
  }

  const ask = a => { waiting = true; note = null; send(a); draw(); };
  const stage = () => ask({ a: 'stage', ids: slots.filter(id => picked.has(id)) });
  const mix = () => { const t = slots.filter(x => x !== null).sort(() => Math.random() - .5); slots = [...t, ...Array(RACK - t.length).fill(null)]; rustle(); draw(); };
  $('.bag').onclick = () => {
    const id = undrawn()[0]; if (id == null) return;
    revealed.add(id); toStand(id); rustle(); note = null;
    const el = tileEl(id), from = box($('.bag')), to = box(stand);
    el.style.transform = `translate(${from.x - to.x + from.w * .25}px,${from.y - to.y}px) scale(.4) rotate(-40deg)`;
    els.set(id, el); stand.append(el); el.getBoundingClientRect();
    draw();
  };

  // Tap a tile to select it, or drag it along the stand.
  stand.addEventListener('pointerdown', e => {
    const el = e.target.closest('.tile');
    if (!el || drag || e.button || s?.phase !== 'play' || el.classList.contains('gone')) return;
    const p = pt(e);
    drag = { id: +el.dataset.id, el, x: p.x, y: p.y, pid: e.pointerId, b: box(el), stand: box(stand), moved: false };
    stand.setPointerCapture(e.pointerId); e.preventDefault();
  });
  stand.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.pid) return;
    const p = pt(e), dx = p.x - drag.x, dy = p.y - drag.y;
    if (!drag.moved) { if (Math.hypot(dx, dy) < 9) return; drag.moved = true; note = null; drag.el.classList.add('held'); }
    drag.el.style.transform = `translate(${drag.b.x - drag.stand.x + dx}px,${drag.b.y - drag.stand.y + dy}px) scale(1.06)`;
    const at = Math.max(0, Math.min(RACK - 1, Math.floor((p.x - drag.stand.x) / drag.stand.w * RACK)));
    if (slots[at] !== drag.id) { toStand(drag.id, at); tick(); draw(); }
  });
  const drop = e => {
    if (!drag || e.pointerId !== drag.pid) return;
    const d = drag; drag = null; d.el.classList.remove('held');
    if (d.moved) clack();
    else if (e.type === 'pointerup') { note = null; picked.has(d.id) ? picked.delete(d.id) : picked.add(d.id); tick(); }
    draw();
  };
  stand.addEventListener('pointerup', drop); stand.addEventListener('pointercancel', drop);
  new ResizeObserver(() => draw()).observe(rk);

  return {
    update(next, reply) {                        // reply: the car's answer to our last action, if this is one
      const myGo = v => v && v.phase === 'play' && v.turn === v.you.i, came = myGo(next) && !myGo(s);
      if (s ? s.game !== next.game : next.you.rack.every(id => !slots.includes(id))) { revealed.clear(); slots.fill(null); picked.clear(); note = null; }
      s = next;
      if (reply) { waiting = false; if (reply.ok) picked.clear(); else note = { big: 'Not allowed', small: reply.err, cls: 'bad' }; }
      const has = new Set(s.you.rack);
      for (const id of revealed) if (!has.has(id)) revealed.delete(id);
      for (const id of picked) if (!has.has(id)) picked.delete(id);
      slots = slots.map(id => id !== null && revealed.has(id) ? id : null);
      for (const id of revealed) if (!slots.includes(id)) toStand(id);
      draw();
      return came;
    },
    stalled() { waiting = false; note = { big: 'No answer', small: 'The car didn’t reply. Check it’s still on the game, then try again.', cls: 'bad' }; draw(); },
  };
}
