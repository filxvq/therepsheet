// The vectors behind "Search by photo" on therepsheet, litbuysheet and weidiansheet: every item's product photo (and up to 4
// colour photos of it) run through CLIP (the same model and dtype the browser loads), written for each site as
// public/assets/imgsearch.json = { dim, ids: [item id per vector], v: base64 of int8 unit vectors * 127 }.
// Items are keyed by id, so an item the three sites share is embedded once. Resumable: data/emb-img.cache.json.
//
//   node scripts/embed-img.mjs        (run from therepsheet; build the three sites first so dist/img/sm exists)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = path.join(ROOT, '..');
const SITES = ['therepsheet', 'litbuysheet', 'weidiansheet'];
const req = createRequire(path.join(BASE, 'katalog', 'scripts', 'doppel', 'x.js'));
const { pipeline, RawImage } = await import(pathToFileURL(req.resolve('@huggingface/transformers')).href);

const variants = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/variants.json'), 'utf8'));
const CACHE = path.join(ROOT, 'data/emb-img.cache.json');
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};

const rows = {};   // site -> search.json rows
const jobs = new Map();   // key -> { id, f }
const byItem = new Map(); // id -> [keys]
for (const s of SITES) {
  rows[s] = JSON.parse(fs.readFileSync(path.join(BASE, s, 'dist/search.json'), 'utf8'));
  for (const r of rows[s]) {
    const id = String(r[5]);
    if (byItem.has(id)) continue;
    const keys = [];
    const add = (type, f) => { if (f && fs.existsSync(f)) { const key = type + ':' + id + ':' + path.basename(f); jobs.set(key, { id, f }); keys.push(key); } };
    add('p', path.join(BASE, s, 'dist', r[2]));
    const seen = new Set();
    for (const g of variants[id] || []) for (const o of g.options) {
      if (!o.img || seen.size >= 4) continue;
      const name = path.basename(new URL(o.img).pathname).replace(/\.[a-z0-9]+$/i, '') + '.webp';
      if (seen.has(name)) continue;
      const f = path.join(ROOT, 'img-worker/public/v', name);
      if (fs.existsSync(f)) { seen.add(name); add('v', f); }
    }
    byItem.set(id, keys);
  }
}
console.log('items', byItem.size, '| photos', jobs.size, '| cached', [...jobs.keys()].filter((k) => cache[k]).length);

const ext = await pipeline('image-feature-extraction', 'Xenova/clip-vit-base-patch32', { dtype: 'q8' });
let n = 0, fail = 0;
for (const [key, j] of jobs) {
  if (key in cache) continue;
  try {
    const img = await RawImage.fromBlob(new Blob([fs.readFileSync(j.f)]));
    const out = await ext(img);
    const v = Array.from(out.data), len = Math.hypot(...v) || 1;
    const b = Buffer.alloc(v.length);
    v.forEach((x, i) => b.writeInt8(Math.max(-127, Math.min(127, Math.round((x / len) * 127))), i));
    cache[key] = b.toString('base64');
  } catch (e) { fail++; cache[key] = ''; }
  if (++n % 300 === 0) { fs.writeFileSync(CACHE, JSON.stringify(cache)); console.log(n, 'done, failed', fail); }
}
fs.writeFileSync(CACHE, JSON.stringify(cache));

for (const s of SITES) {
  const ids = [], bufs = [];
  for (const r of rows[s]) {
    const id = String(r[5]);
    for (const k of byItem.get(id) || []) if (cache[k]) { ids.push(id); bufs.push(Buffer.from(cache[k], 'base64')); }
  }
  fs.writeFileSync(path.join(BASE, s, 'public/assets/imgsearch.json'), JSON.stringify({ dim: bufs[0].length, ids, v: Buffer.concat(bufs).toString('base64') }));
  console.log(s, 'vectors', ids.length, 'items', new Set(ids).size);
}
console.log('finished, failed', fail);
