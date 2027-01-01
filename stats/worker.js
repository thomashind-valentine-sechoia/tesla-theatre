// POST /play adds one play. /dashboard shows the counts to the owner only.
import page from './dashboard.html';

const SITE = 'https://teslatainment.sechoia.com';
const PRIVATE = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY' };

// Cloudflare Access signs people in before they get here. This checks again, so a mistake in its settings shows nobody the counts.
async function isOwner(env, ctx) {
  if (!env.OWNER || !ctx.access) return false;
  const who = await ctx.access.getIdentity();
  return who?.email?.toLowerCase() === env.OWNER.toLowerCase();
}

// The Arcade page is the list of games, so a new card there turns up here too.
async function games() {
  try {
    const r = await fetch(SITE + '/games/', { signal: AbortSignal.timeout(4000) });
    if (!r.ok) return {};
    return Object.fromEntries([...(await r.text()).matchAll(/<a class="game"[^>]*href="([a-z]+)\/"[^]*?<h2>([^<]+)<\/h2>/g)].map(m => [m[1], m[2]]));
  } catch { return {}; }
}

export default {
  async fetch(req, env, ctx) {
    const { pathname } = new URL(req.url);
    if (pathname === '/play') {
      if (req.method !== 'POST') return new Response(null, { status: 405 });
      if (req.headers.get('origin') !== (env.ALLOW ?? SITE)) return new Response(null, { status: 403 });
      const game = Number(req.headers.get('content-length')) > 20 ? '' : await req.text();
      if (!/^[a-z]{2,20}$/.test(game)) return new Response(null, { status: 400 });
      await env.DB.prepare('INSERT INTO plays (game, at) VALUES (?, ?)').bind(game, Date.now()).run();
      return new Response(null, { status: 204, headers: { 'access-control-allow-origin': env.ALLOW ?? SITE } });
    }
    if (pathname === '/') return Response.redirect(new URL('/dashboard', req.url), 302);
    if (pathname !== '/dashboard' && pathname !== '/dashboard/data') return new Response('Not found', { status: 404 });
    if (!await isOwner(env, ctx)) return new Response('This page is private.', { status: 403, headers: PRIVATE });
    if (pathname === '/dashboard') return new Response(page, { headers: { ...PRIVATE, 'content-type': 'text/html; charset=utf-8' } });
    const [names, hours, last] = await Promise.all([games(),
      env.DB.prepare('SELECT game, at / 3600000 AS h, COUNT(*) AS n FROM plays GROUP BY 1, 2').all(),
      env.DB.prepare('SELECT game, MAX(at) AS at FROM plays GROUP BY 1').all()]);
    return Response.json({ names, hours: hours.results.map(r => [r.game, r.h, r.n]), last: Object.fromEntries(last.results.map(r => [r.game, r.at])) }, { headers: PRIVATE });
  },
};
