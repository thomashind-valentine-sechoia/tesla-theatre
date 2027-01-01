// Starts a page on both current and older browsers. The car and new phones get the files as they are written.
// TVs such as 2021 LG sets have a browser from 2019, so they get the copies in tv/, made by tools/tv.mjs, and the layout help below.
// A game's page ends with <script src="../run.js" data-main="host.js"></script>. Pages with no game leave out data-main.
(function () {
  var me = document.currentScript, main = me.getAttribute('data-main'), old = false;
  try { new Function('class A{static{}}'); } catch (e) { old = true; }
  var lg = /web0s|webos/i.test(navigator.userAgent); if (lg) old = true;      // newer LG TVs could read the normal files, but need the lighter graphics

  // ---- Small things missing from browsers of 2019 to 2021 ----
  var add = function (on, name, value) { if (on && !on[name]) Object.defineProperty(on, name, { value: value, writable: true, configurable: true }); };
  var at = function (i) { i = Math.trunc(i) || 0; return this[i < 0 ? this.length + i : i]; };
  add(Array.prototype, 'at', at); add(String.prototype, 'at', at); add(Object.getPrototypeOf(Int8Array.prototype), 'at', at);
  add(Object, 'hasOwn', function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); });
  add(String.prototype, 'replaceAll', function (a, b) { return a instanceof RegExp ? this.replace(a, b) : this.split(a).join(b); });
  add(Element.prototype, 'replaceChildren', function () { this.textContent = ''; this.append.apply(this, arguments); });
  if (!window.WeakRef) window.WeakRef = function (x) { this.deref = function () { return x; }; };
  if (!window.FinalizationRegistry) window.FinalizationRegistry = function () { this.register = this.unregister = function () {}; };      // only tidies memory
  var roundRect = function (x, y, w, h, r) {
    r = r == null ? [0] : typeof r === 'number' ? [r] : Array.from(r);
    var a = r[0], b = r.length > 1 ? r[1] : a, c = r.length > 2 ? r[2] : a, d = r.length > 3 ? r[3] : b, k = Math.min(1, w / (a + b || 1), h / (b + c || 1), w / (c + d || 1), h / (d + a || 1));
    a *= k; b *= k; c *= k; d *= k;
    this.moveTo(x + a, y); this.lineTo(x + w - b, y); this.arcTo(x + w, y, x + w, y + b, b); this.lineTo(x + w, y + h - c); this.arcTo(x + w, y + h, x + w - c, y + h, c);
    this.lineTo(x + d, y + h); this.arcTo(x, y + h, x, y + h - d, d); this.lineTo(x, y + a); this.arcTo(x, y, x + a, y, a); this.closePath();
  };
  add(CanvasRenderingContext2D.prototype, 'roundRect', roundRect); add(window.Path2D && Path2D.prototype, 'roundRect', roundRect);

  // ---- On an LG TV, "Go full screen" fills the screen itself. YouTube's route only helps in the car. ----
  if (lg) document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="https://www.youtube.com/redirect?q=' + encodeURIComponent(location.origin) + '"]'), root = document.documentElement;
    if (!a || !root.requestFullscreen) return;
    e.preventDefault(); if (document.fullscreenElement) document.exitFullscreen(); else root.requestFullscreen().catch(function () {});
  });

  // How sharply the TV copies draw 3D: about 1280 by 720 dots, which the TV stretches to fill the screen.
  window.tvRatio = Math.min(window.devicePixelRatio || 1, Math.sqrt(1280 * 720 / (innerWidth * innerHeight)));

  // A steady 30 pictures a second looks smoother than an uneven 20 to 60, and leaves the TV twice as long to draw each one.
  if (old && main) (function () {
    var next = window.requestAnimationFrame.bind(window), drop = window.cancelAnimationFrame.bind(window), queue = new Map(), id = 1e9, last = 0, going = false;
    var tick = function (t) {
      if (t - last < 28) return next(tick);
      last = t; going = false; var now = queue; queue = new Map(); now.forEach(function (f) { try { f(t); } catch (e) { setTimeout(function () { throw e; }); } });
    };
    window.requestAnimationFrame = function (f) { queue.set(++id, f); if (!going) { going = true; next(tick); } return id; };
    window.cancelAnimationFrame = function (n) { if (!queue.delete(n)) drop(n); };
  })();
  // Add ?fps to a game's address to see how many pictures a second it manages, and how many dots it draws.
  if (main && /[?&]fps\b/.test(location.search)) (function () {
    var box = document.createElement('div'), n = 0, from = 0; box.style.cssText = 'position:fixed;left:0;bottom:0;z-index:9999;background:#000;color:#fff;font:24px/1.4 sans-serif;padding:4px 12px'; document.body.append(box);
    requestAnimationFrame(function count(t) { requestAnimationFrame(count); n++; if (!from) from = t; if (t - from > 1000) { var c = document.querySelector('canvas'); box.textContent = Math.round(n * 1000 / (t - from)) + ' a second, ' + (c ? c.width + ' × ' + c.height : ''); n = 0; from = t; } });
  })();

  var start = function () {
    if (!main) return;
    var s = document.createElement('script'), base = new URL('.', me.src).href, file = new URL(main, location.href).href;
    s.type = 'module'; s.src = old ? base + 'tv/' + file.slice(base.length).split('/')[0] + '.js' : file; document.body.append(s);
  };
  if (!old) return start();

  // ---- Layout: rewrites what the old browser can't read in the page's styles, and does the rest by hand ----
  var flexGap = (function () { var d = document.createElement('div'); d.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute'; d.append(document.createElement('i'), document.createElement('i')); document.body.append(d); var ok = d.scrollHeight === 1; d.remove(); return ok; })();
  var has = function (p, v) { return CSS.supports(p, v); }, inset = has('inset', '0'), ratio = has('aspect-ratio', '1'), cq = has('width', '1cqw'), boxes = [];
  var parts = function (v) { var out = [], deep = 0, word = ''; v.trim().split('').forEach(function (c) { if (c === '(') deep++; if (c === ')') deep--; if (c === ' ' && !deep) { if (word) out.push(word); word = ''; } else word += c; }); if (word) out.push(word); return out; };
  var rewrite = function (css) {
    if (!inset) css = css.replace(/([;{\s])inset:([^;}]+)/g, function (_, pre, v) { var p = parts(v); return pre + 'top:' + p[0] + ';right:' + (p[1] || p[0]) + ';bottom:' + (p[2] || p[0]) + ';left:' + (p[3] || p[1] || p[0]); });
    if (!ratio) css = css.replace(/([;{\s])aspect-ratio:([^;}]+)/g, '$1--ratio:$2');
    if (!flexGap) css = css.replace(/([;{\s])(margin(?:-left|-top)?:(?:[^;}]* )?auto[^;}]*)/g, '$1--auto:1;$2');
    if (!cq) {
      css = css.replace(/([^{}]+)\{[^{}]*container-type:[^{}]*\}/g, function (all, who) { boxes.push(who.replace(/\/\*[^]*?\*\//g, '').trim()); return all; });
      css = css.replace(/(-?[\d.]+)cq([wh])\b/g, 'calc($1*var(--cq$2))');
    }
    if (!has('overflow-wrap', 'anywhere')) css = css.replace(/overflow-wrap:anywhere/g, 'word-break:break-word');
    if (/scrollbar-width:none/.test(css)) css += 'body ::-webkit-scrollbar{display:none}';
    return '*,::before,::after{--ratio:0;--auto:0}' + css;
  };
  var buttons = (function () { var b = document.createElement('button'); b.style.cssText = 'display:grid;grid-template-columns:20px 20px;position:absolute'; b.innerHTML = '<i style="display:block">a</i><i style="display:block">a</i>'; document.body.append(b); var ok = b.children[0].offsetTop === b.children[1].offsetTop; b.remove(); return ok; })();
  var px = function (v) { return parseFloat(v) || 0; };
  var size = function (e) { e.style.setProperty('--cqw', e.clientWidth / 100 + 'px'); e.style.setProperty('--cqh', e.clientHeight / 100 + 'px'); };
  var watch = window.ResizeObserver && new ResizeObserver(function (list) { list.forEach(function (x) { size(x.target); }); tidy(document.body); }), seen = new WeakSet();
  var one = function (e) {
    if (!e.style || e instanceof SVGElement) return;
    if (boxes.length && !seen.has(e) && boxes.some(function (b) { return e.matches(b); })) { seen.add(e); size(e); if (watch) watch.observe(e); }
    var s = getComputedStyle(e);
    if (!ratio) {
      var r = e.style.aspectRatio || s.getPropertyValue('--ratio').trim();
      if (r && r !== '0') { var n = r.split('/'), k = n[0] / (n[1] || 1), w = e.offsetWidth; if (w) e.style.height = w / k + 'px'; }
    }
    if (!buttons && e.tagName === 'BUTTON' && /(flex|grid)$/.test(s.display) && e.firstElementChild && e.firstElementChild.className !== 'inside') {      // a button that lays out its own contents
      var box = document.createElement('x-inside'); box.className = 'inside'; box.append.apply(box, Array.from(e.childNodes)); e.append(box);
      box.style.cssText = 'width:100%;display:' + s.display.replace('inline-', '') + ';grid-template:' + s.gridTemplateRows + '/' + s.gridTemplateColumns + ';gap:' + s.rowGap + ' ' + s.columnGap + ';flex-direction:' + s.flexDirection + ';align-items:' + s.alignItems + ';justify-items:' + s.justifyItems + ';align-content:' + s.alignContent + ';justify-content:' + s.justifyContent;
      one(box);
    }
    if (!buttons && e.className === 'inside' && /end$/.test(s.alignItems) && getComputedStyle(e.parentNode).position !== 'static') e.style.cssText += ';position:absolute;left:0;top:0;right:0;bottom:0';
    if (flexGap || !/flex$/.test(s.display)) return;
    var down = /^column/.test(s.flexDirection), back = /reverse$/.test(s.flexDirection), side = down ? 'marginTop' : 'marginLeft', gap = px(down ? s.rowGap : s.columnGap), row = px(s.rowGap), top = null;
    var kids = Array.from(e.children).filter(function (c) { if (!c.style) return false; if (c._tall) c.style.height = c.style.flex = c._tall = ''; c.style[side] = ''; if (!down) c.style.marginTop = ''; var q = getComputedStyle(c); return q.display !== 'none' && q.position !== 'absolute' && q.position !== 'fixed'; });
    if (back) kids.reverse();
    kids.forEach(function (c, i) {
      var q = getComputedStyle(c); if (!i || q.getPropertyValue('--auto').trim() === '1') return;
      c.style[side] = px(q[side]) + gap + 'px';
    });
    if (down) kids.forEach(function (c) {        // a grid that fills spare height only stretches its rows if the height is spelt out
      var q = getComputedStyle(c), high = c.offsetHeight; if (/grid$/.test(q.display) && px(q.flexGrow)) { c._tall = '1'; c.style.flex = 'none'; c.style.height = high + 'px'; }
    });
    if (down || s.flexWrap === 'nowrap') return;
    kids.forEach(function (c) {                  // a row that wraps: later lines get the gap above them instead of beside them
      var y = c.offsetTop + c.offsetHeight / 2; if (top === null) { top = y; return; }
      var prev = c.previousElementSibling, fresh = prev && c.offsetLeft <= prev.offsetLeft;
      if (fresh) c.style.marginLeft = '';
      if (row && c.offsetTop >= kids[0].offsetTop + kids[0].offsetHeight) c.style.marginTop = px(getComputedStyle(c).marginTop) + row + 'px';
    });
  };
  var tidy = function (root) { one(root); root.querySelectorAll('*').forEach(one); };
  var sheets = Array.from(document.querySelectorAll('link[rel=stylesheet]')).filter(function (l) { return l.href.indexOf(location.origin + '/') === 0; }).map(function (l) {
    return fetch(l.href).then(function (r) { return r.text(); }).then(function (css) {
      var s = document.createElement('style'); s.textContent = rewrite(css.replace(/url\((['"]?)(?!data:|https?:|['"])([^)'"]+)\1\)/g, function (_, q, u) { return 'url("' + new URL(u, l.href).href + '")'; })); l.replaceWith(s);
    }).catch(function () {});
  });
  document.querySelectorAll('style').forEach(function (s) { s.textContent = rewrite(s.textContent); });
  Promise.all(sheets).then(function () {
    tidy(document.body);
    new MutationObserver(function (list) {
      var roots = new Set(); list.forEach(function (m) { roots.add(m.target); });
      roots.forEach(function (r) { if (!r.isConnected || r.nodeType !== 1) return; if (r.parentElement && !roots.has(r.parentElement)) one(r.parentElement); tidy(r); });
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    addEventListener('resize', function () { tidy(document.body); }); addEventListener('load', function () { tidy(document.body); });
    if (document.fonts) document.fonts.ready.then(function () { tidy(document.body); });
    start();
  });
})();
