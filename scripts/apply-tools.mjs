// One-off: puts the tools menu into therepsheet, litbuysheet and weidiansheet (build.mjs, site.js, site.css, src/tools.mjs).
// Safe to run twice (each step checks whether it is already there).
import fs from 'node:fs';
import path from 'node:path';

const BASE = path.resolve(import.meta.dirname, '..', '..');
const SITES = ['therepsheet', 'litbuysheet', 'weidiansheet'];
const SRC = path.join(BASE, 'therepsheet');
const read = (f) => fs.readFileSync(f, 'utf8');
const must = (s, what) => { if (!s) throw new Error('not found: ' + what); };

const JS = `
  // ── tools: the header dropdown, the phone's Tools sheet, and what the photo search page needs ──
  window.siteTools = {
    ready: load,
    rows: function () { return data || []; },
    cats: T.cats || {},
    cardHtml: cardHtml,
    refresh: function (el) { apply(); syncFavs(); watch(el || document); }
  };
  (function () {
    var dd = document.querySelector('.nav-dd');
    if (dd) {
      var btn = dd.querySelector('.nav-dd-btn'), pop = dd.querySelector('.nav-dd-pop');
      var set = function (on) { dd.classList.toggle('open', on); btn.setAttribute('aria-expanded', on ? 'true' : 'false'); };
      // the dropdown is fixed so the category row's own scrolling never clips it; put it under its button
      var place = function () { var r = btn.getBoundingClientRect(); pop.style.top = (r.bottom + 6) + 'px'; pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8)) + 'px'; };
      btn.addEventListener('click', function (e) { e.stopPropagation(); var on = !dd.classList.contains('open'); set(on); if (on) place(); });
      document.addEventListener('click', function (e) { if (!dd.contains(e.target)) set(false); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') set(false); });
      window.addEventListener('resize', function () { if (dd.classList.contains('open')) place(); });
      window.addEventListener('scroll', function () { if (dd.classList.contains('open')) set(false); }, { passive: true });
    }
    var open = null;
    function close() { if (!open) return; var o = open; open = null; o.classList.remove('open'); document.documentElement.classList.remove('so-lock'); setTimeout(function () { o.remove(); }, 260); }
    function show() {
      var src = document.querySelector('.nav-dd-pop'); if (!src || open) return;
      var o = document.createElement('div'); o.className = 'tsheet';
      o.innerHTML = '<div class="tsheet-panel" role="dialog" aria-label="Tools"><div class="tsheet-grip"></div><p class="tsheet-title">Tools</p>' + src.innerHTML + '</div>';
      document.body.appendChild(o); document.documentElement.classList.add('so-lock'); open = o;
      void o.offsetWidth; o.classList.add('open');
      o.addEventListener('click', function (e) { if (e.target === o || e.target.closest('a')) close(); });
    }
    document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-tools-open]'); if (b) { e.preventDefault(); show(); } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  })();
`;

for (const s of SITES) {
  const dir = path.join(BASE, s);
  // src/tools.mjs: the same file everywhere
  if (s !== 'therepsheet') fs.copyFileSync(path.join(SRC, 'src/tools.mjs'), path.join(dir, 'src/tools.mjs'));

  // build.mjs
  const bf = path.join(dir, 'src/build.mjs');
  let b = read(bf);
  if (!b.includes("from './tools.mjs'")) {
    const imp = "import { homeRow, extraPages } from './extras.mjs';";
    must(b.includes(imp), s + ' import');
    b = b.replace(imp, () => imp + "\nimport { toolsMenu, toolPages, TOOLS_TAB_ICON } from './tools.mjs';");

    const isTool = "(active === 'tools' || url.startsWith('/tools/'))";
    const sell = '>Sellers</a></nav>';
    must(b.split(sell).length === 2, s + ' cats nav');
    b = b.replace(sell, () => `>Sellers</a><div class="nav-dd"><button type="button" class="nav-dd-btn"\${${isTool} ? ' aria-current="page"' : ''} aria-expanded="false" aria-haspopup="true">Tools \${ICON.chevron}</button><div class="nav-dd-pop" role="menu">\${toolsMenu()}</div></div></nav>`);

    const tab = '<a class="tab" href="/favorites/">${TAB.heart}<span class="fav-count" hidden></span><span>Favorites</span></a>';
    must(b.includes(tab), s + ' tab');
    b = b.replace(tab, () => `<button type="button" class="tab" data-tools-open\${${isTool} ? ' aria-current="page"' : ''}>\${TOOLS_TAB_ICON}<span>Tools</span></button>`);

    const ship = '<a href="/tools/shipping-calculator/">Shipping calculator</a>';
    must(b.split(ship).length === 2, s + ' footer');
    b = b.replace(ship, () => ship + '<a href="/tools/agent-comparison/">Agent comparison</a><a href="/tools/image-search/">Search by photo</a><a href="/tools/size-estimator/">Size estimator</a>');

    const ep = 'extraPages({ NAME, page, crumbs, write, price, buyUrl, AGENTS, promoCard });';
    must(b.includes(ep), s + ' extraPages');
    b = b.replace(ep, () => ep + '\ntoolPages({ NAME, page, crumbs, write, AGENTS });');
    fs.writeFileSync(bf, b);
  }

  // site.js
  const jf = path.join(dir, 'public/assets/site.js');
  let j = read(jf);
  if (!j.includes('window.siteTools')) {
    const m = j.match(/^ {2}apply\(\);.*drawFavs\(\); watch\(document\);$/m);
    must(m, s + ' site.js anchor');
    const a = m[0];
    j = j.replace(a, () => a + '\n' + JS);
    fs.writeFileSync(jf, j);
  }

  // site.css
  const cf = path.join(dir, 'public/assets/site.css');
  let c = read(cf);
  if (!c.includes('.tool-card{')) {
    c += read(path.join(SRC, 'scripts/tools.css'));
    if (s === 'litbuysheet') c += '.is-chip.on{color:#111}\n';
    fs.writeFileSync(cf, c);
  }
  console.log(s, 'ok');
}
