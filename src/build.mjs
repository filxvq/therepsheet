// Builds the whole site into dist/ as plain HTML files: no server renders anything at request
// time. Every page is complete for a crawler on its own; site.js swaps the agent in the buy links
// and the currency in the prices, keeps favorites, and runs the search box.
//
//   /                          home
//   /finds/                    every category and the most popular reps
//   /<category>/               a category, 60 per page, /<category>/page/2/ ...
//   /<category>/<slug>/        a product
//   /brands/  /brands/<slug>/  brands with at least BRAND_PAGE_MIN items
//   /brands/<slug>/<category>/ a brand in one category ("Balenciaga Hoodie Reps"), BRAND_CAT_MIN items or more
//   /guides/  /guides/<slug>/  buying guides      /tools/link-converter/      /spreadsheet/<agent>/ (agents other than Kakobuy and USFans)
//   /favorites/                the visitor's saved reps (drawn by site.js, not indexed)
//   /how-to-buy/  /faq/  /about/
//   sitemap.xml  robots.txt  llms.txt  search.json  404.html
//
// Run: node src/build.mjs   (Vercel runs it as the build command)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE, NAME, CATEGORIES, AGENTS, DEFAULT_AGENT, CNY_FALLBACK, BRAND_PAGE_MIN, BRAND_CAT_MIN, PER_PAGE } from './config.mjs';
import { GUIDES } from './guides.mjs';
import { HOME, FAQ, GUIDE, ABOUT } from './content.mjs';
import { describe } from './describe.mjs';
import { homeRow, extraPages } from './extras.mjs';
import { toolsMenu, toolPages, TOOLS_TAB_ICON } from './tools.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const products = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/products.json'), 'utf8'));
// Unique per-product text from scripts/describe-ai.mjs; products without one fall back to describe().
// QC photos per product from scripts/qc.mjs
const QC = fs.existsSync(path.join(ROOT, 'data/qc.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'data/qc.json'), 'utf8')) : {};
// the photos sit in qc-worker/public (the rep-qc-img Worker serves /img/qc/* in production)
const qcOf = (p) => (QC[p.id] || []).filter((f) => fs.existsSync(path.join(ROOT, 'qc-worker/public', f)));
const AI = fs.existsSync(path.join(ROOT, 'data/descriptions.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'data/descriptions.json'), 'utf8')) : {};
const BUILT = new Date().toISOString().slice(0, 10);
const YEAR = BUILT.slice(0, 4);
const UPDATED = new Date(BUILT).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
fs.rmSync(DIST, { recursive: true, force: true });
// Asset URLs carry a hash of the file, so a changed stylesheet is a new URL and no browser or CDN
// keeps serving the old one under its week-long cache (a date stamp failed at two deploys a day).
const hashOf = (f) => crypto.createHash('sha1').update(fs.readFileSync(path.join(ROOT, 'public/assets', f))).digest('hex').slice(0, 10);
const V = { css: hashOf('site.css'), js: hashOf('site.js'), icon: hashOf('icon.svg') };
// search.json and its version are built once, on first use (the helpers they need are declared
// below). The version goes into the page so a changed catalog is a new URL, never a stale cache.
let SEARCH = null, SV = null;
const searchJson = () => SEARCH || (SEARCH = JSON.stringify(products.map((p) => [p.name, urlOf(p), thumbOf(p), p.cny, p.brand || '', p.id, p.category, p.sourceId || ''])));
const searchVersion = () => SV || (SV = crypto.createHash('sha1').update(searchJson()).digest('hex').slice(0, 10));

// ── helpers ──────────────────────────────────────────────────────────────────
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const defAgent = AGENTS.find((a) => a.id === DEFAULT_AGENT);
const usd = (cny, agent = defAgent) => (cny / CNY_FALLBACK) * agent.rate;
const price = (cny) => '$' + usd(cny).toFixed(2);
const weidian = (id) => 'https://weidian.com/item.html?itemID=' + id;
const buyUrl = (id, a = defAgent) => ({
  kakobuy: () => 'https://www.kakobuy.com/item/details?url=' + encodeURIComponent(weidian(id)) + (a.code ? '&affcode=' + a.code : ''),
  usfans: () => 'https://www.usfans.com/product/3/' + id + (a.code ? '?ref=' + a.code : ''),
  hipobuy: () => 'https://hipobuy.com/product/weidian/' + id + '?source=SEARCH_LIST&keyword=' + encodeURIComponent(weidian(id)) + (a.code ? '&inviteCode=' + a.code : ''),
  litbuy: () => 'https://litbuy.com/products/details?id=' + id + '&channel=WEIDIAN' + (a.code ? '&inviteCode=' + a.code : ''),
  oopbuy: () => 'https://www.oopbuy.com/product/weidian/' + id + (a.code ? '?inviteCode=' + a.code : ''),
  acbuy: () => 'https://www.acbuy.com/product/?id=' + id + '&source=WD' + (a.code ? '&u=' + a.code : ''),
}[a.id])();
const imgOf = (p) => fs.existsSync(path.join(ROOT, 'public/img', `${p.slug}-${p.id}.webp`)) ? `/img/${p.slug}-${p.id}.webp` : '/assets/no-photo.svg';
const thumbOf = (p) => fs.existsSync(path.join(ROOT, 'public/img/sm', `${p.slug}-${p.id}.webp`)) ? `/img/sm/${p.slug}-${p.id}.webp` : imgOf(p);
const catById = new Map(CATEGORIES.map((c) => [c.id, c]));
const short = (c) => c.short || c.name;
const urlOf = (p) => `/${p.category}/${p.slug}/`;
const n = (x) => x.toLocaleString('en-US');
const COUNT = n(products.length);
const ROUND = Math.floor(products.length / 100) * 100;   // "1800+" in titles

const TAB = {"home":"<svg viewBox=\"0 0 24 24\" width=\"21\" height=\"21\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"m3 11 9-8 9 8\"/><path d=\"M5 9.5V21h14V9.5\"/></svg>","search":"<svg viewBox=\"0 0 24 24\" width=\"21\" height=\"21\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"m20 20-3.5-3.5\"/></svg>","gift":"<svg viewBox=\"0 0 24 24\" width=\"21\" height=\"21\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"8\" width=\"18\" height=\"4\" rx=\"1\"/><path d=\"M5 12v9h14v-9M12 8v13M12 8S10.5 3 8 3a2.5 2.5 0 0 0 0 5zM12 8s1.500-5 4-5a2.500 2.500 0 0 1 0 5z\"/></svg>","heart":"<svg viewBox=\"0 0 24 24\" width=\"21\" height=\"21\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M19 14c1.500-1.500 3-3.300 3-5.500A5.500 5.500 0 0 0 12 5.200 5.500 5.500 0 0 0 2 8.500c0 2.300 1.500 4 3 5.500l7 7z\"/></svg>","grid":"<svg viewBox=\"0 0 24 24\" width=\"21\" height=\"21\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.500\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.500\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.500\"/><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.500\"/></svg>","camera":"<svg viewBox=\"0 0 24 24\" width=\"21\" height=\"21\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z\"/><circle cx=\"12\" cy=\"13.500\" r=\"3.500\"/></svg>","book":"<svg viewBox=\"0 0 24 24\" width=\"21\" height=\"21\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2z\"/><path d=\"M4 19V5\"/></svg>"};
const ICON = {
  heart: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  clock: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
  cat: (c, size = 28) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${c.icon}</svg>`,
};

// ── groupings ────────────────────────────────────────────────────────────────
// products.json keeps the source sheet's default order, which is its popularity order.
const byCat = new Map(CATEGORIES.map((c) => [c.id, []]));
products.forEach((p) => byCat.get(p.category).push(p));
const brandCount = new Map();
products.forEach((p) => p.brand && brandCount.set(p.brand, (brandCount.get(p.brand) || 0) + 1));
const BRANDS = [...brandCount].filter(([, k]) => k >= BRAND_PAGE_MIN).sort((a, b) => b[1] - a[1])
  .map(([name, k]) => {
    const slug = slugify(name), items = products.filter((p) => p.brand === name);
    const groups = CATEGORIES.map((c) => ({ c, items: items.filter((p) => p.category === c.id) })).filter((g) => g.items.length);
    // a brand + category page only when the brand spans categories and has enough reps in this one
    const subs = groups.length > 1 ? groups.filter((g) => g.items.length >= BRAND_CAT_MIN).map((g) => ({ ...g, url: `/brands/${slug}/${g.c.id}/` })) : [];
    return { name, n: k, slug, items, subs };
  });
const brandPage = new Map(BRANDS.map((b) => [b.name, b]));
const POPULAR = products.slice(0, 60);
const statsOf = (list) => { const pr = list.map((p) => usd(p.cny)).sort((a, b) => a - b);
  return { n: list.length, half: '$' + Math.ceil(pr[Math.floor((pr.length - 1) / 2)] || 0), qc: list.filter((p) => qcOf(p).length).length }; };
const statTitle = (h1, list) => { const st = statsOf(list);
  return fit([`${h1}: ${st.n} Finds`, st.qc >= 3 ? `, ${st.qc} With QC Photos` : '', ` (${YEAR})`, ` | ${NAME}`], 65); };
const statDesc = (what, list) => { const st = statsOf(list);
  return fit([`${st.n} ${what}`, st.n > 3 ? `, half under ${st.half}` : '', st.qc >= 2 ? `, ${st.qc} with QC photos from real orders` : '', '.', ' Prices, colours, sizes and buy links for Kakobuy, USFans and 4 more agents.'], 158); };

// ── page shell ───────────────────────────────────────────────────────────────
function page({ title, desc, url, body, image, jsonld = [], noindex = false, active = '' }) {
  const canonical = SITE + url;
  const nav = CATEGORIES.map((c) => `<a href="/${c.id}/"${active === c.id ? ' aria-current="page"' : ''}>${esc(short(c))}</a>`).join('');
  const agentList = AGENTS.map((a) => `<button type="button" class="agent-opt" data-agent="${a.id}"><img src="${a.logo}" alt="" width="28" height="28"><span><b>${esc(a.name)}</b></span><i class="tick"></i></button>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canonical}">
${noindex ? '<meta name="robots" content="noindex, follow">\n' : ''}<meta property="og:type" content="website">
<meta property="og:site_name" content="${NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${canonical}">
${image ? `<meta property="og:image" content="${SITE + image}">\n` : ''}<meta name="theme-color" content="#0c0c10">
<link rel="icon" href="/assets/icon.svg?v=${V.icon}" type="image/svg+xml">
<link rel="icon" href="/favicon-48.png?v=${V.icon}" type="image/png" sizes="48x48">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=${V.icon}">
<script>document.documentElement.classList.add('js')</script>
<link rel="stylesheet" href="/assets/site.css?v=${V.css}">
${jsonld.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body>
<header class="top">
  <div class="wrap top-row">
    <a class="logo" href="/" aria-label="${NAME} home"><b>TheRep</b>Sheet<span>.com</span></a>
    <button type="button" class="search" data-search-open aria-label="Search products">${ICON.search}<span>Search products…</span></button>
    <a class="icon-btn" href="/favorites/" aria-label="Favorites">${ICON.heart}<span class="fav-count" hidden></span></a>
    <div class="prefs">
      <button type="button" class="prefs-btn" id="prefsBtn" aria-expanded="false" aria-haspopup="dialog" aria-label="Shopping agent and currency"><img class="agent-logo" src="${defAgent.logo}" alt="" width="20" height="20"><span class="agent-name">${esc(defAgent.name)}</span><span class="cur-name">USD</span>${ICON.chevron}</button>
      <div class="prefs-pop" id="prefsPop" role="dialog" aria-label="Shopping agent and currency">
        <p class="pop-label">Shopping agent</p><div class="agent-list">${agentList}</div>
        <p class="pop-label">Currency</p><div class="seg">${['USD', 'EUR', 'GBP'].map((c) => `<button type="button" data-cur="${c}">${c}</button>`).join('')}</div>
      </div>
    </div>
    <a class="signup" data-signup href="${defAgent.signup}" rel="nofollow sponsored noopener" target="_blank">Sign up to <span class="agent-name">${esc(defAgent.name)}</span> →</a>
  </div>
  <nav class="wrap cats" aria-label="Categories"><a href="/"${url === '/' ? ' aria-current="page"' : ''}>All</a>${nav}<a href="/brands/"${active === 'brands' ? ' aria-current="page"' : ''}>Brands</a><a href="/qc-check/"${active === 'qc-check' ? ' aria-current="page"' : ''}>QC Check</a><a href="/sellers/"${active === 'sellers' ? ' aria-current="page"' : ''}>Sellers</a><div class="nav-dd"><button type="button" class="nav-dd-btn"${(active === 'tools' || url.startsWith('/tools/')) ? ' aria-current="page"' : ''} aria-expanded="false" aria-haspopup="true">Tools ${ICON.chevron}</button><div class="nav-dd-pop" role="menu">${toolsMenu()}</div></div></nav>
</header>
<main class="wrap">
${body}
</main>
<footer class="foot">
  <div class="wrap">
    <div class="foot-grid">
      <div><a class="logo" href="/"><b>TheRep</b>Sheet<span>.com</span></a>
        <p>The rep spreadsheet for Weidian finds: ${COUNT} reps with live prices and direct links for six shopping agents. Updated ${UPDATED}.</p></div>
      <div><h3>Categories</h3>${CATEGORIES.map((c) => `<a href="/${c.id}/">${esc(c.reps)}</a>`).join('')}</div>
      <div><h3>Quick links</h3><a href="/">Home</a><a href="/finds/">All reps</a><a href="/brands/">Reps by brand</a><a href="/how-to-buy/">How to buy reps</a><a href="/guides/">Rep guides</a><a href="/tools/link-converter/">Link converter</a><a href="/tools/shipping-calculator/">Shipping calculator</a><a href="/tools/agent-comparison/">Agent comparison</a><a href="/tools/image-search/">Search by photo</a><a href="/tools/size-estimator/">Size estimator</a><a href="/sellers/">Rep sellers</a><a href="/faq/">Rep FAQ</a><a href="/favorites/">Your favorites</a><a href="/about/">About</a><a data-signup href="${defAgent.signup}" rel="nofollow sponsored noopener" target="_blank">Sign up to <span class="agent-name">${esc(defAgent.name)}</span></a></div>
    </div>
    <div class="foot-brands foot-more"><h3>More from us</h3><div class="brand-cols"><a href="https://theqcfinder.com/" rel="noopener">TheQCFinder: find QC photos by link</a><a href="https://thelitbuyspreadsheets.com/" rel="noopener">Litbuy spreadsheet: 2,600+ finds with QC photos</a></div></div>
    <div class="foot-brands"><h3>Brands</h3><div class="brand-cols">${BRANDS.slice(0, 42).map((b) => `<a href="/brands/${b.slug}/">${esc(b.name)}</a>`).join('')}</div></div>
    <div class="foot-legal">
      <p><b>Who runs this.</b> TheRepSheet is kept by a small group of buyers who order through these agents themselves. Finds are added by hand, prices follow the sellers' yuan prices at the live rate, and listings that go dead are taken off.</p>
      <p><b>Disclaimer.</b> TheRepSheet is an independent catalog. It is not endorsed by or connected to Kakobuy, USFans, Hipobuy, Litbuy, Oopbuy, Acbuy, Weidian or any brand shown. Its only purpose is to help you find listings on third-party marketplaces.</p>
      <p>We sell nothing, hold no stock, take no payments and are not part of any transaction. Every purchase is made by you, with the agent you choose, at your own discretion. Brand and product names appear only to identify what a listing is.</p>
      <p><b>Affiliate disclosure.</b> Some agent and sign-up links carry a referral code. It costs you nothing and pays for keeping the catalog up to date; it never changes the price of an item.</p>
      <p><b>External content.</b> We do not control and are not responsible for the content, accuracy or quality of items on external sites. Check the details on the agent's page before you order.</p>
    </div>
    <p class="fine">© ${YEAR} therepsheet.com</p>
  </div>
</footer>
<nav class="tabbar" aria-label="Quick links">
  <a class="tab" href="/"${url === '/' ? ' aria-current="page"' : ''}>${TAB.home}<span>Home</span></a>
  <button type="button" class="tab" data-search-open>${TAB.search}<span>Search</span></button>
  <a class="tab tab-main" data-signup href="${defAgent.signup}" rel="nofollow sponsored noopener" target="_blank"><i>${TAB.gift}</i><span>Sign up</span></a>
  <button type="button" class="tab" data-tools-open${(active === 'tools' || url.startsWith('/tools/')) ? ' aria-current="page"' : ''}>${TOOLS_TAB_ICON}<span>Tools</span></button>
  <a class="tab" href="/finds/"${active === 'finds' ? ' aria-current="page"' : ''}>${TAB.grid}<span>All reps</span></a>
</nav>
<script>window.TRS=${JSON.stringify({ agents: AGENTS.map(({ id, name, code, rate, signup, perk, logo, promo }) => ({ id, name, code, rate, signup, perk, logo, promo })), plane: ICO.plane, cny: CNY_FALLBACK, def: DEFAULT_AGENT, sv: searchVersion(), cats: Object.fromEntries(CATEGORIES.map((c) => [c.id, short(c)])) })}</script>
<script src="/assets/site.js?v=${V.js}" defer></script>
</body>
</html>`;
}

function card(p, eager = false) {
  const cat = catById.get(p.category);
  return `<article class="card">
  <a class="card-img" href="${urlOf(p)}" tabindex="-1"><img src="${thumbOf(p)}" alt="${esc(p.name)} rep" width="300" height="300" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"></a>
  <button type="button" class="fav" data-fav="${p.id}" aria-pressed="false" aria-label="Add ${esc(p.name)} to favorites">${ICON.heart}</button>
  <div class="card-body"><p class="card-cat">${esc(short(cat))}</p><a class="card-name" href="${urlOf(p)}">${esc(p.name)}</a><p class="price" data-cny="${p.cny}">${price(p.cny)}</p>
  <div class="card-actions"><a class="btn-ghost" href="${urlOf(p)}">View details</a><a class="btn-buy" data-wd="${p.id}" href="${buyUrl(p.id)}" rel="nofollow sponsored noopener" target="_blank"><span>View on <span class="agent-name">${esc(defAgent.name)}</span> →</span></a></div></div>
</article>`;
}
const grid = (list) => `<div class="grid">${list.map((p) => card(p)).join('\n')}</div>`;
const row = (list) => `<div class="row-scroll">${list.map((p, i) => card(p, i < 4)).join('\n')}</div>`;
const rail = (active = '') => `<div class="rail">${CATEGORIES.map((c) => `<a class="rail-item${active === c.id ? ' on' : ''}" href="/${c.id}/"><span class="rail-disc"><img src="/assets/cats/${c.id}.webp?v=2" alt="" width="70" height="70" loading="lazy" decoding="async"></span><span class="rail-name">${esc(short(c))}</span></a>`).join('')}</div>`;

function crumbs(items) {
  const html = `<nav class="crumbs" aria-label="Breadcrumb">${items.map(([nm, u], i) => i === items.length - 1 ? `<span>${esc(nm)}</span>` : `<a href="${u}">${esc(nm)}</a>`).join('<i>/</i>')}</nav>`;
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: items.map(([nm, u], i) => ({ '@type': 'ListItem', position: i + 1, name: nm, item: SITE + u })) };
  return [html, ld];
}

function pager(base, k, total) {
  if (total <= 1) return '';
  const href = (x) => x === 1 ? base : `${base}page/${x}/`;
  const nums = [];
  for (let x = 1; x <= total; x++) if (x === 1 || x === total || Math.abs(x - k) <= 2) nums.push(x);
  let out = '', last = 0;
  for (const x of nums) { if (x - last > 1) out += '<span class="gap">…</span>'; out += x === k ? `<span class="on">${x}</span>` : `<a href="${href(x)}">${x}</a>`; last = x; }
  return `<nav class="pager" aria-label="Pages">${k > 1 ? `<a rel="prev" href="${href(k - 1)}">← Prev</a>` : ''}${out}${k < total ? `<a rel="next" href="${href(k + 1)}">Next →</a>` : ''}</nav>`;
}

// ── writers ──────────────────────────────────────────────────────────────────
const written = [];
// lastmod in the sitemap is the day the page's content last changed, not the day of the build, so Google
// can trust it and scripts/indexnow.mjs sends only what changed. data/page-dates.json keeps { url: [hash, day] };
// the hash covers the title, description and <main>, without the "Updated <today>" line.
const DATES_FILE = path.join(ROOT, 'data/page-dates.json');
const oldDates = fs.existsSync(DATES_FILE) ? JSON.parse(fs.readFileSync(DATES_FILE, 'utf8')) : {};
const pageDates = {};
function stamp(url, html) {
  const part = (re) => (html.match(re) || [''])[0];
  const text = (part(/<title>[\s\S]*?<\/title>/) + part(/<meta name="description"[^>]*>/) + part(/<main[\s\S]*<\/main>/)).split(UPDATED).join('');
  const hash = crypto.createHash('sha1').update(text).digest('hex').slice(0, 12);
  const old = oldDates[url];
  pageDates[url] = [hash, old && old[0] === hash ? old[1] : BUILT];
}
function write(url, html, { sitemap = true } = {}) {
  const file = url.endsWith('/') ? path.join(DIST, url, 'index.html') : path.join(DIST, url);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  if (sitemap) { written.push(url); stamp(url, html); }
}

// the items a listing shows, as schema.org ItemList (the friend's spreadsheets have it on home and category pages)
const itemList = (name, list) => ({ '@context': 'https://schema.org', '@type': 'ItemList', name, numberOfItems: list.length, itemListElement: list.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + urlOf(p), name: p.name })) });
function listing({ base, h1, title, desc, intro, list, crumb, active, extra = '' }) {
  const total = Math.max(1, Math.ceil(list.length / PER_PAGE));
  for (let k = 1; k <= total; k++) {
    const url = k === 1 ? base : `${base}page/${k}/`;
    const [bc, bcld] = crumbs(k === 1 ? crumb : [...crumb, [`Page ${k}`, url]]);
    const body = `${bc}
<header class="head"><h1>${esc(h1)}${k > 1 ? ` <small>page ${k}</small>` : ''}</h1>
<p class="count">${n(list.length)} reps in the spreadsheet</p>
${k === 1 && intro ? `<p class="intro">${esc(intro)}</p>` : ''}</header>
${k === 1 ? extra : ''}
${grid(list.slice((k - 1) * PER_PAGE, k * PER_PAGE))}
${pager(base, k, total)}`;
    write(url, page({ title: k === 1 ? title : `${h1} – Page ${k} | ${NAME}`, desc: k === 1 ? desc : `Page ${k} of ${total}: more ${h1.toLowerCase()} from the rep spreadsheet, each with its price and agent links.`, url, body, active, jsonld: [bcld, itemList(h1, list.slice((k - 1) * PER_PAGE, k * PER_PAGE))],
      image: list[0] && imgOf(list[0]) }), { sitemap: k === 1 });
  }
}

// The new-account offer for the selected agent: the vetereps.com banner, red tickets for Kakobuy and
// the space-themed cards for USFans. Agents without an offer show Kakobuy's (site.js swaps it live).
const ICO = {
  check: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>',
  plane: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 10h4a2 2 0 0 1 0 4h-4l-4 7h-3l2-7H7l-2 2H2l2-4-2-4h3l2 2h4L9 3h3z"/></svg>',
};
export const couponsHtml = (pr) => pr.coupons.map((c, i) => {
  const pos = i === 0 ? 'kupon-tyl' : 'kupon-przod';
  return pr.style === 'usf'
    ? `<div class="kupon ${pos}"><div class="kupon-gora"><b>${esc(c.big)}</b><small>${esc(c.min)}</small></div><div class="kupon-dol"><div class="kupon-opis"><span class="kupon-typ">${ICO.plane}<span>${esc(c.typ)}</span></span><span class="kupon-waznosc">Valid 1 year</span></div><span class="kupon-uzyj">Use</span></div></div>`
    : `<div class="kupon ${pos}"><div class="kupon-top"><b>${esc(c.big)}</b></div><div class="kupon-mid"><span class="kupon-body">${esc(c.body)}</span></div><div class="kupon-dol"><span class="kupon-waznosc">Valid 1 year</span><span class="kupon-uzyj">Use Now</span></div></div>`;
}).join('');
function promoCard() {
  const k = AGENTS[0], pr = k.promo;
  return `<a class="kupon-baner ${pr.style}" data-signup href="${k.signup}" rel="nofollow sponsored noopener" target="_blank">
    <div class="kb-tekst"><span class="kb-znaczek">${ICO.check}<span>For new <span class="agent-name">${esc(k.name)}</span> users</span></span>
      <div class="kb-tytul" data-promo-title>${esc(pr.title)}</div>
      <div class="kb-pod" data-promo-sub>${pr.sub.map((x) => `<span>${esc(x)}</span>`).join('')}</div>
      <span class="kb-przycisk"><span>Claim now</span>${ICO.arrow}</span></div>
    <div class="kb-kupony" aria-hidden="true">${couponsHtml(pr)}</div>
  </a>`;
}

// Colour, size and other option groups read from the source sheet (scripts/fetch-variants.mjs).
// Swatches with a photo switch the main image; the first few show, the rest open with "+N".
const VARIANTS = fs.existsSync(path.join(ROOT, 'data/variants.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'data/variants.json'), 'utf8')) : {};
// Variant photos are our own copies (scripts/variant-images.mjs), served by the second Worker in
// img-worker/ under /v/; one not copied yet falls back to the source URL. A swatch whose photo
// fails to load hides itself (site.js).
const V_DIR = path.join(ROOT, 'img-worker/public/v');
const vImg = (url) => { if (!/^https:\/\//.test(url || '')) return null;
  const name = path.basename(new URL(url).pathname).replace(/\.[a-z0-9]+$/i, '') + '.webp';
  return fs.existsSync(path.join(V_DIR, name)) ? `/v/${name}` : url; };
// Option-group names come straight from Weidian sellers ("color classification", "yardage number");
// show the common ones under one name.
const groupName = (l) => { const x = l.toLowerCase();
  if (/size|yard|eur|length|dimension|sise/.test(x)) return 'Size';
  if (/colou?r|style|classification|model|collection|scheme|template/.test(x)) return 'Colour';
  return l.charAt(0).toUpperCase() + l.slice(1); };
function variantsHtml(p) {
  const groups = VARIANTS[p.id] || [];
  return groups.map((g) => {
    const withImg = g.options.some((o) => o.img && vImg(o.img));
    const cap = withImg ? 9 : 14;   // photo swatches fold after 9, text options (sizes) after 14
    const opts = g.options.map((o, i) => {
      const im = o.img && vImg(o.img);
      const hide = i >= cap ? ' hidden-opt' : '';
      return im ? `<button type="button" class="swatch${hide}" data-shot="${im}" title="${esc(o.t)}"><img src="${im}" alt="${esc(p.name)} option ${esc(o.t)}" width="56" height="56" loading="lazy"></button>`
        : `<button type="button" class="chip-opt${hide}">${esc(o.t)}</button>`;
    }).join('');
    const more = g.options.length > cap ? `<button type="button" class="${withImg ? 'swatch more-opt' : 'chip-opt more-opt'}">+${g.options.length - cap}</button>` : '';
    return `<div class="variant"><p class="variant-label">${esc(groupName(g.label))} <b>${g.options.length}</b></p><div class="${withImg ? 'swatches' : 'chips-opt'}">${opts}${more}</div></div>`;
  }).join('');
}

// Titles and descriptions that fit in a search result. Several sellers list the same item under the
// same name, so a name shared by more than one product gets the number its address already carries.
const nameCount = new Map();
products.forEach((p) => nameCount.set(p.name.toLowerCase(), (nameCount.get(p.name.toLowerCase()) || 0) + 1));
const variantNo = (p) => (nameCount.get(p.name.toLowerCase()) > 1 ? ' #' + ((p.slug.match(/-(\d+)$/) || [])[1] || '1') : '');
const fit = (parts, max) => { let out = ''; for (const x of parts) { if ((out + x).length > max) break; out += x; } return out; };
function productTitle(p) {
  const base = `${p.name}${variantNo(p)} Rep – ${price(p.cny)}`;
  return base.length > 65 ? `${p.name}${variantNo(p)} Rep` : fit([base, ' | Rep Spreadsheet'], 65);
}
function productDesc(p) {
  const opts = (VARIANTS[p.id] || []).map((g) => g.options.length).reduce((a, b) => a + b, 0);
  const qc = qcOf(p).length;
  return fit([`${p.name}${variantNo(p)} rep for ${price(p.cny)}.`, qc ? ` ${qc} QC photos from real orders.` : '',
    opts ? ' All colours and sizes listed.' : '', ' Buy through Kakobuy, USFans or 4 more agents.'], 158);
}

// "Find more QC on TheQCFinder": the same item on theqcfinder.com, which keeps every QC photo of it.
// Its addresses come from ../theqcfinder/data/urls.json (written by that site's build); no file, no link.
const QF = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, '../theqcfinder/data/urls.json'), 'utf8')); } catch { return {}; } })();
const qcFinderLink = (p) => (QF[p.id] ? `<p class="more qf-more"><a href="https://theqcfinder.com${QF[p.id]}">Find more QC on TheQCFinder →</a></p>` : '');

// ── product pages ────────────────────────────────────────────────────────────
for (const p of products) {
  const cat = catById.get(p.category);
  const url = urlOf(p);
  const sameBrand = p.brand ? products.filter((x) => x.brand === p.brand && x !== p).slice(0, 8) : [];
  const ids = new Set(sameBrand);
  const near = byCat.get(p.category).filter((x) => x !== p && !ids.has(x));
  const at = byCat.get(p.category).indexOf(p);
  const similar = [...near.slice(Math.max(0, at - 4), at), ...near.slice(at, at + 8)].slice(0, 8);
  const [bc, bcld] = crumbs([['Rep Spreadsheet', '/'], [cat.reps, `/${cat.id}/`], [p.name, url]]);
  const d = describe(p, { cat, catList: byCat.get(p.category), brandList: p.brand ? products.filter((x) => x.brand === p.brand) : [], usd: usd(p.cny), variants: VARIANTS[p.id] || [], qc: qcOf(p).length });
  const text = [AI[p.id] || d.text, d.facts];
  const bp = p.brand && brandPage.get(p.brand);
  const body = `${bc}
<div class="product">
  <div class="gallery">
    <div class="shot"><img id="mainShot" src="${imgOf(p)}" alt="${esc(p.name)} rep" width="480" height="480" fetchpriority="high"><button type="button" class="fav fav-lg" data-fav="${p.id}" aria-pressed="false" aria-label="Add to favorites">${ICON.heart}</button></div>
  </div>
  <div class="info">
    <p class="kicker">${p.brand ? (bp ? `<a href="/brands/${bp.slug}/">${esc(p.brand)} reps</a>` : `${esc(p.brand)} reps`) + ' · ' : ''}<a href="/${cat.id}/">${esc(cat.reps)}</a></p>
    <h1>${esc(p.name)} Rep</h1>
    <p class="big-price"><span class="price" data-cny="${p.cny}">${price(p.cny)}</span></p>
    <div class="buy-row">
      <a class="btn-buy btn-xl" data-wd="${p.id}" href="${buyUrl(p.id)}" rel="nofollow sponsored noopener" target="_blank">View on <span class="agent-name">${esc(defAgent.name)}</span> →</a>
      <div class="others"><button type="button" class="others-btn" aria-expanded="false">Other agents ${ICON.chevron}</button>
        <div class="others-pop">${AGENTS.map((a) => `<a class="others-opt" data-agent-link="${a.id}" data-wd="${p.id}" href="${buyUrl(p.id, a)}" rel="nofollow sponsored noopener" target="_blank"><img src="${a.logo}" alt="" width="22" height="22">${esc(a.name)}</a>`).join('')}</div></div>
    </div>
    ${promoCard()}
    ${variantsHtml(p)}
    <details class="about-item"><summary><h2>About this ${esc(p.name)} rep</h2></summary><div class="about-body">${text.map((t) => `<p>${esc(t)}</p>`).join('')}</div></details>
  </div>
</div>
${qcOf(p).length ? `<section class="qc-sec"><div class="sec-head"><h2>QC photos of this rep <small>${qcOf(p).length}</small></h2></div><p class="intro">Warehouse photos from real orders of this listing, taken by shopping agents before shipping.</p><div class="row-scroll qc-row">${qcOf(p).map((f, i) => `<button type="button" class="qc-shot" data-full="${f}" aria-label="Open QC photo ${i + 1}"><img src="${f}" alt="${esc(p.name)} rep QC photo ${i + 1}" width="240" height="240" loading="lazy"></button>`).join('')}</div>${qcFinderLink(p)}</section>` : ''}
${sameBrand.length ? `<section><div class="sec-head"><h2>More ${esc(p.brand)} reps</h2>${bp ? `<a class="sec-link" href="/brands/${bp.slug}/">All ${bp.n} →</a>` : ''}</div>${row(sameBrand)}</section>` : ''}
${similar.length ? `<section><div class="sec-head"><h2>More ${esc(cat.reps.toLowerCase())}</h2><a class="sec-link" href="/${cat.id}/">All ${byCat.get(cat.id).length} →</a></div>${row(similar)}</section>` : ''}`;
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.name + ' Rep', image: SITE + imgOf(p), url: SITE + url,
    description: text[0], category: cat.name, ...(p.brand ? { brand: { '@type': 'Brand', name: p.brand } } : {}), sku: String(p.id),
    offers: { '@type': 'Offer', price: usd(p.cny).toFixed(2), priceCurrency: 'USD', availability: 'https://schema.org/InStock', url: SITE + url } };
  write(url, page({
    title: productTitle(p),
    desc: productDesc(p),
    url, body, image: imgOf(p), jsonld: [bcld, ld], active: p.category }));
}

// ── listings ─────────────────────────────────────────────────────────────────
for (const c of CATEGORIES) {
  const list = byCat.get(c.id);
  const brandsHere = BRANDS.filter((b) => b.items.some((p) => p.category === c.id)).slice(0, 14);
  listing({ base: `/${c.id}/`, h1: c.reps, title: statTitle(c.reps, list),
    desc: statDesc(c.reps.toLowerCase(), list),
    intro: c.intro, list, crumb: [['Rep Spreadsheet', '/'], [c.reps, `/${c.id}/`]], active: c.id,
    extra: `${rail(c.id)}${brandsHere.length ? `<div class="chips">${brandsHere.map((b) => { const g = b.subs.find((x) => x.c === c); return g ? `<a href="${g.url}">${esc(b.name)} ${esc(c.reps.toLowerCase())} <b>${g.items.length}</b></a>` : `<a href="/brands/${b.slug}/">${esc(b.name)} reps</a>`; }).join('')}</div>` : ''}` });
}
for (const b of BRANDS) {
  listing({ base: `/brands/${b.slug}/`, h1: `${b.name} Reps`, title: statTitle(`${b.name} Reps`, b.items),
    desc: statDesc(`${b.name} reps`, b.items),
    list: b.items, crumb: [['Rep Spreadsheet', '/'], ['Reps by brand', '/brands/'], [`${b.name} reps`, `/brands/${b.slug}/`]], active: 'brands',
    extra: b.subs.length ? `<div class="chips">${b.subs.map((g) => `<a href="${g.url}">${esc(b.name)} ${esc(g.c.reps.toLowerCase())} <b>${g.items.length}</b></a>`).join('')}</div>` : '' });
  for (const g of b.subs) {
    const h = `${b.name} ${g.c.reps}`;
    listing({ base: g.url, h1: h, title: statTitle(h, g.items), desc: statDesc(`${b.name} ${g.c.reps.toLowerCase()}`, g.items),
      intro: `Every ${b.name} ${g.c.reps.toLowerCase().replace(/ reps$/, '')} rep in the spreadsheet, with its price, colours, sizes and QC photos where buyers shared them.`,
      list: g.items, crumb: [['Rep Spreadsheet', '/'], [`${b.name} reps`, `/brands/${b.slug}/`], [h, g.url]], active: g.c.id,
      extra: `<div class="chips"><a href="/brands/${b.slug}/">All ${esc(b.name)} reps <b>${b.n}</b></a><a href="/${g.c.id}/">All ${esc(g.c.reps.toLowerCase())} <b>${byCat.get(g.c.id).length}</b></a></div>` });
  }
}
{
  const [bc, bcld] = crumbs([['Rep Spreadsheet', '/'], ['Reps by brand', '/brands/']]);
  const body = `${bc}<header class="head"><h1>Reps by Brand</h1><p class="intro">Every brand with at least ${BRAND_PAGE_MIN} reps in the spreadsheet, most listed first.</p></header>
<ul class="brand-list">${BRANDS.map((b) => `<li><a href="/brands/${b.slug}/"><span>${esc(b.name)} reps</span><b>${b.n}</b></a></li>`).join('')}</ul>`;
  write('/brands/', page({ title: `Reps by Brand A–Z | Rep Spreadsheet ${YEAR}`, desc: `${BRANDS.length} brands in the rep spreadsheet, from ${BRANDS.slice(0, 4).map((b) => b.name + ' reps').join(', ')} down.`, url: '/brands/', body, jsonld: [bcld], active: 'brands' }));
}

// ── all finds: categories + most popular ─────────────────────────────────────
{
  const [bc, bcld] = crumbs([['Rep Spreadsheet', '/'], ['All reps', '/finds/']]);
  const body = `${bc}
<header class="head"><h1>All Reps by Category</h1><p class="count">${COUNT} reps in ${CATEGORIES.length} categories</p>
<p class="intro">Pick a category to browse every rep in it, or start with the reps people open most this week.</p></header>
${rail()}
<section><div class="sec-head"><h2>Most Popular Reps This Week</h2></div>${grid(POPULAR)}</section>`;
  write('/finds/', page({ title: `All Reps by Category – Rep Spreadsheet ${YEAR} (${ROUND}+ Finds)`,
    desc: `Browse the rep spreadsheet by category: ${CATEGORIES.map((c) => short(c).toLowerCase()).slice(0, 6).join(', ')} and more, plus the most popular reps this week.`,
    url: '/finds/', body, jsonld: [bcld], active: 'finds' }));
}
// ── search results (drawn by site.js from search.json, not indexed) ──
// ── /qc-check/: every QC set of any Weidian, Taobao or 1688 listing (site.js + /api/w2c) ──
write('/qc-check/', page({ title: `QC Check: QC Photos for Any Link | ${NAME}`, desc: 'Paste a Weidian, Taobao or 1688 link and see every QC photo set from real warehouse orders, with parcel weight and box size.', url: '/qc-check/', noindex: true, active: 'qc-check',
  body: `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">${esc(NAME)}</a><i>/</i><span>QC Check</span></nav>
<header class="head"><h1>QC Check</h1><p class="intro">Paste a Weidian, Taobao, 1688 or agent link and see every QC photo set from real warehouse orders, newest first.</p></header>
<form class="qcc-form" id="qccForm" role="search"><input id="qccIn" type="text" inputmode="url" placeholder="Paste a Weidian, Taobao or 1688 link" autocomplete="off" aria-label="Product link"><button type="submit" class="btn-buy">Check QC</button></form>
<div id="qccOut"></div>` }), { sitemap: false });
write('/search/', page({ title: `Search Reps | ${NAME}`, desc: 'Search the rep spreadsheet by name or brand.', url: '/search/', noindex: true,
  body: `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Rep Spreadsheet</a><i>/</i><span id="searchCrumb">Search</span></nav>
<header class="head"><h1 id="searchTitle">Search reps</h1><p class="count" id="searchCount"></p></header>
<div class="grid" id="searchGrid"></div>
<div class="empty" id="searchEmpty" hidden><p>No reps match that search. Try a brand or a shorter word.</p><button type="button" class="btn-buy" id="searchAgain">Search again</button></div>` }), { sitemap: false });
// ── favorites (client-side, not indexed) ─────────────────────────────────────
write('/favorites/', page({ title: `Your Favorite Reps | ${NAME}`, desc: 'The reps you saved on this device.', url: '/favorites/', noindex: true, active: 'favorites',
  body: `<header class="head"><h1>Your Favorite Reps</h1><p class="count" id="favNote">Saved on this device.</p></header>
<div class="grid" id="favGrid"></div>
<div class="empty" id="favEmpty" hidden><p>No favorites yet. Tap the ♡ on any rep to save it here.</p><a class="btn-buy" href="/finds/">Browse the rep spreadsheet →</a></div>` }), { sitemap: false });

// ── home ─────────────────────────────────────────────────────────────────────
// Its own layout and words, not the source sheet's: a mixed pick across categories rather than the
// source's ranking order, a QC-photo row, and section names of our own.
{
  // the most popular reps, taken in turn from each category so the row is not one list in one order
  const mix = (n) => { const groups = CATEGORIES.map((c) => byCat.get(c.id).slice(0, 12)), out = [];
    for (let i = 0; out.length < n && i < 12; i++) for (const g of groups) if (g[i] && out.length < n) out.push(g[i]);
    return out; };
  const trending = mix(24);
  const withQc = products.filter((p) => qcOf(p).length).sort((a, b) => qcOf(b).length - qcOf(a).length);

  const body = `<section class="hero">
  <div class="hero-text">
    <h1>Rep Spreadsheet ${YEAR} <span>${ROUND}+ Rep Links</span></h1>
    <p>${esc(HOME.short.replace('{COUNT}', COUNT)).replace('rep spreadsheet', '<strong>rep spreadsheet</strong>')}</p>
    <div class="hero-cta"><span class="updated">${ICON.clock} Updated ${UPDATED}</span></div>
  </div>
  ${promoCard()}
</section>
<section id="categories"><div class="sec-head"><h2>Shop Reps by Category</h2><a class="sec-link" href="/finds/">All reps →</a></div>${rail()}</section>
<section class="home-first"><div class="sec-head"><h2>Best Reps Right Now</h2><a class="sec-link" href="/finds/">More →</a></div>${row(trending)}</section>
${homeRow(NAME)}
${withQc.length ? `<section><div class="sec-head"><h2>Reps With QC Photos</h2></div><p class="intro">Real warehouse photos from other buyers' orders, so you can see what actually arrives.</p>${row(withQc.slice(0, 16))}</section>` : ''}
<section><div class="sec-head"><h2>Popular Rep Brands</h2><a class="sec-link" href="/brands/">All ${BRANDS.length} brands →</a></div><div class="chips">${BRANDS.slice(0, 24).map((b) => `<a href="/brands/${b.slug}/">${esc(b.name)} reps <b>${b.n}</b></a>`).join('')}</div></section>
<section class="split"><div class="prose"><h2>New to Reps?</h2><p>${esc(HOME.lead.replace('{COUNT}', COUNT))}</p>${HOME.what.map((t) => `<p>${esc(t)}</p>`).join('')}</div>
<div><h2>Three Steps to Your First Haul</h2><ol class="start">${HOME.start.map((s, i) => `<li><span class="num">${i + 1}</span><div><h3>${esc(s.t)}</h3><p>${esc(s.d)}</p></div></li>`).join('')}</ol></div></section>
<section><h2>What Makes TheRepSheet Different</h2><div class="cards4">${HOME.why.map((s) => `<div><h3>${esc(s.t)}</h3><p>${esc(s.d)}</p></div>`).join('')}</div></section>
<section><h2>Buying Reps, Step by Step</h2><ol class="steps">${GUIDE.steps.map((s) => `<li><h3>${esc(s.t)}</h3><p>${esc(s.d)}</p></li>`).join('')}</ol><p class="more"><a href="/how-to-buy/">The full guide to buying reps →</a></p></section>
<section><div class="sec-head"><h2>Rep Spreadsheet Guides</h2><a class="sec-link" href="/guides/">All guides →</a></div><ul class="guide-list">${GUIDES.slice(0, 6).map((g) => `<li><a href="/guides/${g.slug}/"><b>${esc(g.title)}</b><span>${esc(g.desc.slice(0, 110))}…</span></a></li>`).join('')}</ul></section>
<section class="faq"><h2>Rep FAQ</h2>${FAQ.map((f) => `<details><summary>${esc(f.q)}</summary><div><p>${esc(f.a)}</p></div></details>`).join('')}</section>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'WebSite', name: NAME, url: SITE + '/',
      potentialAction: { '@type': 'SearchAction', target: SITE + '/search/?q={search_term_string}', 'query-input': 'required name=search_term_string' } },
    { '@context': 'https://schema.org', '@type': 'Organization', name: NAME, url: SITE + '/', logo: SITE + '/assets/icon.svg' },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
    itemList('Best Reps Right Now', trending)];
  write('/', page({ title: `Rep Spreadsheet ${YEAR}: ${ROUND}+ Rep Links & QC Photos | TheRepSheet`,
    desc: `The rep spreadsheet with ${COUNT} Weidian reps: shoes, hoodies, jackets, bags and more, with real prices, every colour and size, and QC photos from real orders.`,
    url: '/', body, jsonld: ld, image: imgOf(products[0]) }));
}

// ── guide, faq, about ────────────────────────────────────────────────────────
{
  const [bc, bcld] = crumbs([['Rep Spreadsheet', '/'], ['How to buy reps', '/how-to-buy/']]);
  const body = `${bc}<article class="prose"><h1>${esc(GUIDE.title)}</h1><p class="intro">${esc(GUIDE.intro)}</p>
${GUIDE.steps.map((s, i) => `<h2>${i + 1}. ${esc(s.t)}</h2><p>${esc(s.d)}</p>${s.more ? `<p>${esc(s.more)}</p>` : ''}`).join('\n')}
<h2>Which agent should you use for reps?</h2><p>Every rep link on ${NAME} works with these agents. New-account offers:</p><ul>${AGENTS.filter((a) => a.perk).map((a) => `<li><a href="${a.signup}" rel="nofollow sponsored noopener" target="_blank">${esc(a.name)}</a>: ${esc(a.perk)}</li>`).join('')}</ul></article>`;
  const ld = { '@context': 'https://schema.org', '@type': 'HowTo', name: GUIDE.title, step: GUIDE.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.t, text: s.d })) };
  write('/how-to-buy/', page({ title: `How to Buy Reps from Weidian (${YEAR} Guide) | Rep Spreadsheet`, desc: GUIDE.intro.slice(0, 155), url: '/how-to-buy/', body, jsonld: [bcld, ld] }));
}
{
  const [bc, bcld] = crumbs([['Rep Spreadsheet', '/'], ['Rep FAQ', '/faq/']]);
  const body = `${bc}<article class="prose faq"><h1>Rep Spreadsheet FAQ</h1>${FAQ.map((f) => `<details open><summary>${esc(f.q)}</summary><div><p>${esc(f.a)}</p></div></details>`).join('\n')}</article>`;
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };
  write('/faq/', page({ title: `Rep FAQ – Agents, QC Photos, Shipping | Rep Spreadsheet`, desc: FAQ[0].a.slice(0, 155), url: '/faq/', body, jsonld: [bcld, ld] }));
}
{
  const [bc, bcld] = crumbs([['Rep Spreadsheet', '/'], ['About', '/about/']]);
  write('/about/', page({ title: `About & Disclaimer | ${NAME}`, desc: ABOUT[0].slice(0, 155), url: '/about/',
    body: `${bc}<article class="prose"><h1>About ${NAME}</h1>${ABOUT.map((t) => `<p>${esc(t)}</p>`).join('')}</article>`, jsonld: [bcld] }));
}
write('/404.html', page({ title: `Page not found | ${NAME}`, desc: 'This page does not exist.', url: '/404.html', noindex: true,
  body: `<header class="head"><h1>This rep is gone</h1><p class="intro">The seller may have taken the listing down. Search above or <a href="/finds/">browse the rep spreadsheet</a>.</p></header>${rail()}${grid(products.slice(0, 12))}` }), { sitemap: false });

// ── guides ───────────────────────────────────────────────────────────────────
const agentsTable = () => `<table class="agents-table"><thead><tr><th>Agent</th><th>Margin on the yuan price</th><th>New-account offer</th></tr></thead><tbody>${AGENTS.map((a) => `<tr><td><img src="${a.logo}" alt="" width="22" height="22"> ${esc(a.name)}</td><td>${a.rate > 1 ? '+' + ((a.rate - 1) * 100).toFixed(1) + '%' : 'not measured'}</td><td>${a.perk ? `<a href="${a.signup}" rel="nofollow sponsored noopener" target="_blank">${esc(a.perk)}</a>` : '–'}</td></tr>`).join('')}</tbody></table>`;
{
  const [bc, bcld] = crumbs([['Rep Spreadsheet', '/'], ['Rep guides', '/guides/']]);
  write('/guides/', page({ title: `Rep Guides: QC, Sizing, Shipping & Agents (${YEAR}) | ${NAME}`, desc: 'Short, practical guides for buying reps: checking QC photos, GL and RL, sizing, batches, shipping, agents and Weidian.',
    url: '/guides/', jsonld: [bcld],
    body: `${bc}<header class="head"><h1>Rep Guides</h1><p class="intro">Short answers to the questions that come up on every rep order, from picking an agent to checking QC photos and shipping your haul.</p></header>
<ul class="guide-list">${[{ slug: '../how-to-buy', title: GUIDE.title, desc: GUIDE.intro }, ...GUIDES].map((g) => `<li><a href="/guides/${g.slug}/"><b>${esc(g.title)}</b><span>${esc(g.desc.slice(0, 150))}</span></a></li>`).join('').replace('/guides/../how-to-buy/', '/how-to-buy/')}</ul>` }));
  for (const g of GUIDES) {
    const url = `/guides/${g.slug}/`;
    const [gbc, gbcld] = crumbs([['Rep Spreadsheet', '/'], ['Rep guides', '/guides/'], [g.title, url]]);
    const more = GUIDES.filter((x) => x !== g).slice(0, 4);
    const body = `${gbc}<article class="prose"><h1>${esc(g.title)}</h1><p class="intro">${esc(g.intro)}</p>
${g.agentsTable ? agentsTable() : ''}
${g.sections.map((x) => `<h2>${esc(x.h)}</h2>${x.p.map((t) => `<p>${esc(t).replace('link converter', '<a href="/tools/link-converter/">link converter</a>').replace('comparison of rep agents', '<a href="/guides/best-rep-agents/">comparison of rep agents</a>')}</p>`).join('')}`).join('\n')}
<h2>More rep guides</h2><ul>${more.map((x) => `<li><a href="/guides/${x.slug}/">${esc(x.title)}</a></li>`).join('')}<li><a href="/how-to-buy/">${esc(GUIDE.title)}</a></li></ul></article>
<section><div class="sec-head"><h2>Popular reps</h2><a class="sec-link" href="/finds/">All reps →</a></div>${row(POPULAR.slice(0, 16))}</section>`;
    write(url, page({ title: fit([g.seo, ` | ${NAME}`], 70), desc: g.desc, url, body,
      jsonld: [gbcld, { '@context': 'https://schema.org', '@type': 'Article', headline: g.title, description: g.desc, dateModified: BUILT, author: { '@type': 'Organization', name: NAME }, publisher: { '@type': 'Organization', name: NAME } }] }));
  }
}

// ── tools: link converter (runs in site.js; the page itself explains and lists the agents) ──
{
  const [bc, bcld] = crumbs([['Rep Spreadsheet', '/'], ['Link converter', '/tools/link-converter/']]);
  write('/tools/link-converter/', page({ title: `Weidian Link Converter for Kakobuy, USFans & More | ${NAME}`,
    desc: 'Paste a Weidian link or an agent link and get the same item on Kakobuy, USFans, Hipobuy, Litbuy, Oopbuy and Acbuy. Free, no sign-up.',
    url: '/tools/link-converter/', jsonld: [bcld, { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Weidian link converter', applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }],
    body: `${bc}<header class="head"><h1>Weidian Link Converter</h1><p class="intro">Paste a Weidian link, or a Kakobuy, USFans, Hipobuy, Litbuy, Oopbuy or Acbuy link to a Weidian item, and get the same item on every agent.</p></header>
<div class="conv"><input id="convIn" type="url" inputmode="url" placeholder="https://weidian.com/item.html?itemID=…" autocomplete="off"><p class="conv-msg" id="convMsg">Works with Weidian item links and agent links to Weidian items.</p><div id="convOut" class="conv-out"></div></div>
<article class="prose"><h2>How it works</h2><p>Every Weidian item has a number, the itemID. Agents open the same item from that number, each with its own address. The converter reads the number from the link you paste and builds the address for each agent. If the item is in the rep spreadsheet, it also links to its page here, with colours, sizes and QC photos.</p>
<h2>Which link should I use?</h2><p>Use the agent you already have an account with. If you have none yet, see the <a href="/guides/best-rep-agents/">agent comparison</a>; new accounts usually get shipping coupons.</p></article>` }));
}

// ── agent spreadsheets (not Kakobuy or USFans: those are the user's other sites' names) ──
for (const a of AGENTS.filter((x) => !['kakobuy', 'usfans'].includes(x.id))) {
  const url = `/spreadsheet/${a.id}/`, h = `${a.name} Spreadsheet`;
  const [bc, bcld] = crumbs([['Rep Spreadsheet', '/'], [h, url]]);
  const list = POPULAR.slice(0, 48);
  const body = `${bc}<header class="head"><h1>${esc(h)} ${YEAR}</h1><p class="count">${COUNT} reps with ${esc(a.name)} links</p>
<p class="intro">Every rep on ${NAME} opens on ${esc(a.name)}. The reps below link straight to ${esc(a.name)}; to see the whole spreadsheet with ${esc(a.name)} prices, pick ${esc(a.name)} in the agent switch at the top of the page and every link and price on the site follows.</p></header>
<div class="chips"><a href="/finds/">All reps by category</a><a href="/brands/">Reps by brand</a><a href="/tools/link-converter/">Convert a link to ${esc(a.name)}</a></div>
<div class="grid">${list.map((p) => card(p).replace(/data-wd="(\d+)" href="[^"]*"/, (m, id) => `data-wd="${id}" data-agent-link="${a.id}" href="${buyUrl(id, a)}"`).replace(/View on <span class="agent-name">[^<]*<\/span>/, `View on ${esc(a.name)}`)).join('\n')}</div>
<article class="prose"><h2>Buying reps with ${esc(a.name)}</h2><p>${esc(a.name)} is a shopping agent: it buys the item from the Weidian seller, receives it at its warehouse in China, sends you QC photos and ships your haul. ${a.rate > 1 ? `On this site ${esc(a.name)} prices include a ${((a.rate - 1) * 100).toFixed(1)}% margin on the yuan price, the rate we measured for it.` : ''} See <a href="/guides/best-rep-agents/">how the agents compare</a> and <a href="/how-to-buy/">how to buy reps</a>.</p></article>`;
  write(url, page({ title: `${h} ${YEAR}: ${ROUND}+ Reps With ${a.name} Links | ${NAME}`, desc: fit([`${h} with ${COUNT} reps: shoes, hoodies, jackets, bags and more, each with a direct ${a.name} link, its price, colours, sizes and QC photos.`], 158),
    url, body, jsonld: [bcld], image: imgOf(list[0]) }));
}

// ── sellers and the shipping calculator (src/extras.mjs) ──
extraPages({ NAME, page, crumbs, write, price, buyUrl, AGENTS, promoCard });
toolPages({ NAME, page, crumbs, write, AGENTS });

// ── machine files ────────────────────────────────────────────────────────────
fs.writeFileSync(path.join(DIST, 'search.json'), searchJson());
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${written.map((u) => `<url><loc>${SITE}${u}</loc><lastmod>${pageDates[u][1]}</lastmod></url>`).join('\n')}
</urlset>`);
fs.writeFileSync(DATES_FILE, JSON.stringify(pageDates));
// robots.txt names the AI search and answer crawlers on purpose, so letting them in is a stated
// policy and not an accident of the wildcard: the spreadsheet is meant to be recommended by ChatGPT,
// Gemini, Perplexity and Claude. A crawler obeys only the group that names it, so all share one group.
fs.writeFileSync(path.join(DIST, 'robots.txt'), ['User-agent: *', ...['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User',
  'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended'].map((b) => 'User-agent: ' + b), 'Allow: /', '',
  `Sitemap: ${SITE}/sitemap.xml`, '', `# A plain-text map of the site for AI assistants: ${SITE}/llms.txt`, ''].join('\n'));
// /llms.txt: a short plain-text map of the site for AI assistants and answer engines (llmstxt.org),
// built from the catalog like the sitemap so its categories and brands never go stale.
{
  const li = (nm, u, d) => `- [${nm}](${SITE}${u})${d ? ': ' + d : ''}`;
  fs.writeFileSync(path.join(DIST, 'llms.txt'), [
    `# ${NAME}`, '',
    `> ${NAME} is a free rep spreadsheet: ${COUNT} replica ("rep") clothing, shoe and accessory listings from Weidian sellers, each with a USD price, every colour and size the seller offers, QC photos from real orders where they exist, and direct links for six shopping agents (Kakobuy, USFans, Hipobuy, Litbuy, Oopbuy, Acbuy). ${NAME} sells nothing and handles no payments; buyers order through the agent they choose. Some agent links carry a referral code. Prices are the seller's yuan price at a live exchange rate with the agent's margin; shipping is extra.`, '',
    '## Key pages', '',
    li('Home', '/', 'the spreadsheet: categories, popular finds, finds with QC photos'),
    li('All finds by category', '/finds/', 'every category and the most popular finds'),
    li('How to buy', '/how-to-buy/', 'ordering through a shopping agent, from sign-up to shipping'),
    li('Rep guides', '/guides/', 'QC photos, GL/RL, sizing, batches, shipping and agents compared'),
    li('Weidian link converter', '/tools/link-converter/', 'turns a Weidian or agent link into links for all six agents'),
    li('Shipping calculator', '/tools/shipping-calculator/', 'estimates shipping to Poland or the US on six agents'),
    li('Rep sellers', '/sellers/', 'independent Weidian shops with their items and prices'),
    li('FAQ', '/faq/', 'agents, prices, QC photos and shipping'),
    li('All brands', '/brands/', 'every brand with its own page'), '',
    '## Categories', '', ...CATEGORIES.map((c) => li(c.reps, `/${c.id}/`, `${byCat.get(c.id).length} items`)), '',
    '## Brands', '', ...BRANDS.map((b) => li(`${b.name} reps`, `/brands/${b.slug}/`, `${b.n} items`)), '',
    '## Brands by category', '', ...BRANDS.flatMap((b) => b.subs.map((g) => li(`${b.name} ${g.c.reps}`, g.url, `${g.items.length} items`))), '',
    '## Guides', '', ...GUIDES.map((g) => li(g.title, `/guides/${g.slug}/`, g.desc)), '',
    '## Product pages', '', `Every item has its own page with its price, colours, sizes, QC photos and agent links. The full list is in the sitemap: ${SITE}/sitemap.xml`, '',
  ].join('\n'));
}

// static files last, so a stale copy never shadows a built page
fs.cpSync(path.join(ROOT, 'public'), DIST, { recursive: true });
// items moved to another category (or given a new slug) keep their old address as a 301 (data/moved.json)
const MOVED = path.join(ROOT, 'data/moved.json');
if (fs.existsSync(MOVED)) fs.writeFileSync(path.join(DIST, '_redirects'), JSON.parse(fs.readFileSync(MOVED, 'utf8')).map(([a, b]) => `${a} ${b} 301`).join('\n') + '\n');
console.log(`built ${written.length} indexable pages, ${products.length} products, ${BRANDS.length} brand pages, ${BRANDS.reduce((x, b) => x + b.subs.length, 0)} brand + category pages, ${GUIDES.length} guides`);
