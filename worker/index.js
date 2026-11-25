// Cloudflare Worker for repspreadsheet.eu (formerly therepsheet.com). Static files come from dist/ (wrangler.jsonc). GET /api/rates gives market rates against USD for CNY, EUR and GBP,
// the same answer as api/rates.js on Vercel, cached at the edge for 6 hours.
const WANT = ['CNY', 'EUR', 'GBP'];

async function rates(request, ctx) {
  const cache = caches.default;
  const key = new Request(new URL('/api/rates', request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;
  const sources = [
    async () => (await (await fetch('https://api.frankfurter.app/latest?from=USD&to=' + WANT.join(','))).json()).rates,
    async () => (await (await fetch('https://open.er-api.com/v6/latest/USD')).json()).rates,
  ];
  for (const s of sources) {
    try {
      const r = await s();
      if (r && WANT.every((k) => Number(r[k]) > 0)) {
        const res = new Response(JSON.stringify(Object.fromEntries(WANT.map((k) => [k, Number(r[k])]))), {
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=21600' },
        });
        ctx.waitUntil(cache.put(key, res.clone()));
        return res;
      }
    } catch (e) { /* next source */ }
  }
  return new Response(JSON.stringify({ error: 'rates unavailable' }), { status: 502, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}

import { track } from './stats-d1.mjs';
import { qcOwn } from './qc-own.mjs';   // our own lookup (QCItems + GoodsQC), no third party's key

// The site moved from therepsheet.com to repspreadsheet.eu on 2026-11-25: every old address, and www, goes to the same
// path on the new domain with a permanent redirect, so search engines carry each page over to its new address.
const HOME = 'repspreadsheet.eu';
const OLD = new Set(['therepsheet.com', 'www.therepsheet.com', 'www.repspreadsheet.eu']);

export default {
  async fetch(request, env, ctx) {
    const u = new URL(request.url);
    // old hosts, www, and plain http all go to https://repspreadsheet.eu in one hop
    if (OLD.has(u.hostname) || u.protocol === 'http:') return Response.redirect(`https://${HOME}${u.pathname}${u.search}`, 301);
    const { pathname } = u;
    if (pathname.replace(/\/$/, '') === '/api/rates') return rates(request, ctx);
    // visits go into the owner's shared stats database, read at vetereps.com/stats
    if (pathname === '/api/track') return track(request, env.STATS);
    // every QC set of any listing, from the W2C QC API (worker/w2c.mjs), for /qc-check/
    if (pathname === '/api/w2c') return qcOwn(request, env, ctx);
    // The asset server sends a temporary 307 when it adds the trailing slash (/shoes -> /shoes/) or drops index.html;
    // search engines should see that move as permanent, so it goes out as a 301.
    // (wrangler.jsonc runs this worker first for everything except /assets/* and /img/*.)
    const res = await env.ASSETS.fetch(request);
    if (res.status === 307 && res.headers.get('Location')) return new Response(null, { status: 301, headers: { Location: res.headers.get('Location') } });
    return res;
  },
};
