// Draws the pictures in art/ from the game itself. Run with a Playwright browser and the site served locally:
//   node bake.mjs http://localhost:8123 /path/to/playwright-core
import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const [, , site, pw] = process.argv, art = path.join(path.dirname(fileURLToPath(import.meta.url)), '../art'), { chromium } = await import(pathToFileURL(path.resolve(pw, 'index.mjs')).href);
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage(); await page.goto(site + '/games/elon/icon.svg'); await page.goto(site + '/games/elon/tools/blank.html');
const out = await page.evaluate(async () => {
  await new FontFace('Bagel Fat One', 'url(/games/elon/art/bagel.woff2)').load().then(f => document.fonts.add(f));
  const T = await import('/games/elon/vendor/three.js'), { Kit, meshes, random, toEye } = await import('/games/elon/kit.js'), { person, elonLook, EXTRAS } = await import('/games/elon/people.js'), S = await import('/games/elon/stage.js'), { SCENES } = await import('/games/elon/scenes.js'), out = {};
  const c = document.createElement('canvas'), gl = new T.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }); gl.toneMapping = T.NeutralToneMapping;
  const shot = (name, w, h, box, draw, tilt = .3, turn = .3) => { gl.setSize(w * 2, h * 2, false); const k = new Kit(); draw(k.at(0, 0, turn)); const s = new T.Scene(), sun = new T.DirectionalLight('#fff4e4', 3.1); sun.position.set(-3, 5, 5); s.add(sun, new T.HemisphereLight('#e6f0ff', '#c9a878', 1.7), ...meshes(k)); const cam = new T.OrthographicCamera(-box * w / h / 2, box * w / h / 2, box / 2, -box / 2, .1, 50); cam.position.set(0, box * .47 + Math.sin(tilt) * 20, Math.cos(tilt) * 20); cam.lookAt(0, box * .47, 0); gl.render(s, cam); const o = document.createElement('canvas'); o.width = w; o.height = h; const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, w, h); out[name] = o.toDataURL('image/webp', .92); };
  shot('elon-big', 620, 960, 1.95, p => person(p, { ...elonLook(), pose: 'wave' }, random(4)), .12, .22);
  shot('elon', 260, 260, 1.12, p => person(p.on(0, -.72, 0), { ...elonLook(), pose: 'hips' }, random(4)), .16, .25);
  for (const [id, box] of [['robot', 1.7], ['hedgehog', .92], ['sink', 1.22], ['dog', 1.24]]) shot(id, 260, 260, box, p => EXTRAS[id].draw(p), .45, .45);
  const v = document.createElement('canvas'); document.body.append(v); v.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'; const st = S.makeStage(v); st.paused = true;
  const save = (name, w, h, q) => { const src = st.snap(), o = document.createElement('canvas'); o.width = w; o.height = h; const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; const k = Math.max(w / src.width, h / src.height); x.drawImage(src, (w - src.width * k) / 2, (h - src.height * k) / 2, src.width * k, src.height * k); out[name] = o.toDataURL('image/webp', q); };
  const at = { beach: [-3, 0, 2.1], charge: [-20, 6, 2.3], ski: [-3, 2, 2.2], factory: [-20, -4, 2.3], festival: [0, 8.6, 1.9], mars: [13, 5, 2.1] };
  for (const s of SCENES) { const m = S.fill(s, 11, 'medium'); st.show(m); const [x, y, z] = at[s.id]; Object.assign(st.view, { x, v: y, zoom: z }); dispatchEvent(new Event('resize')); save('card-' + s.id, 760, 428, .82); if (s.id === 'beach') { const t = m.targets.find(t => t.id === 'elon'); Object.assign(st.view, { x: t.x, v: 1 * Math.cos(.7156) - t.z * Math.sin(.7156) - .4, zoom: 3.7 }); dispatchEvent(new Event('resize')); save('../card', 1200, 760, .82); } }
  return out;
});
for (const [name, url] of Object.entries(out)) fs.writeFileSync(path.join(art, name + '.webp'), Buffer.from(url.split(',')[1], 'base64')); await browser.close();
