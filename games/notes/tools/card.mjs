// Takes the picture for the Arcade page. Serve the site on port 8123, then: NODE_PATH=<playwright's folder> CHROME=<browser> node card.mjs out.png
import { createRequire } from 'module';
const { chromium } = createRequire((process.env.NODE_PATH || '.') + '/')('playwright'), b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1000, height: 760 } }); p.on('pageerror', e => console.log(e.message));
await p.goto('http://127.0.0.1:8123/games/notes/?relay=ws://127.0.0.1:8124&ratio=1'); await p.waitForFunction(() => window.notes?.stage);
await p.addStyleTag({ content: 'body>:not(canvas){display:none!important}' });
await p.evaluate(() => { const at = Date.now() + 1e6; for (const [seat, mid] of [[0, 52], [1, 64], [2, 58]]) { const pid = 'A'.repeat(19) + 'CDE'[seat]; notes.st.people.push({ pid, name: 'P', seat, mid }); notes.seen.set(pid, at); } notes.st.set.song = 'saints';
  window.notesRobot = (G, p) => { const w = notes.E.ahead(G, p); return w && w.at - G.t < .9 ? p.base + w.notes[p.pid] + [.5, -.3, .2][p.seat] : undefined; }; notes.start(); });
await p.waitForFunction(() => { const G = notes.G, w = G.walls[3], d = w.at - G.t; if (d < .62) { notes.paused = true; return true; } }, null, { timeout: 50000, polling: 'raf' }); await p.waitForTimeout(600); await p.screenshot({ path: process.argv[2] }); await b.close();
