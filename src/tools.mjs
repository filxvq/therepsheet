// The tools menu of the rep spreadsheet sites (an identical copy lives in litbuysheet/src and weidiansheet/src, like extras.mjs):
// TOOLS is the list the header dropdown and the phone's Tools sheet show, toolPages() writes the pages the sites did not have yet:
// the /tools/ hub, the agent comparison, the size estimator and the photo search. (The link converter and the shipping calculator
// come from build.mjs and extras.mjs.) The photo search needs public/assets/imgsearch.json (scripts/embed-img.mjs) and the
// site's search.json; it draws its result cards with window.siteTools, which site.js exposes.
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const KATALOG = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'katalog');
const { DANE, POMIAR } = createRequire(import.meta.url)(path.join(KATALOG, 'scripts', 'agenci', 'strona.js'));
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const day = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const faqLd = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
const appLd = (name) => ({ '@context': 'https://schema.org', '@type': 'WebApplication', name, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } });
const faqHtml = (faq) => `<section class="faq"><h2>Questions</h2>${faq.map((f) => `<details><summary>${esc(f.q)}</summary><div><p>${esc(f.a)}</p></div></details>`).join('')}</section>`;
const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export const TOOLS = [
  { url: '/tools/link-converter/', icon: svg('<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'), name: 'Link converter', short: 'Open an item on every agent', desc: 'Paste a Weidian or agent link and get the same item on Kakobuy, USFans, Hipobuy, Litbuy, Oopbuy and Acbuy.' },
  { url: '/tools/agent-comparison/', icon: svg('<path d="M12 3v18"/><path d="M5 7h14"/><path d="m5 7-3 7a3.5 3.5 0 0 0 6 0z"/><path d="m19 7-3 7a3.5 3.5 0 0 0 6 0z"/><path d="M8 21h8"/>'), name: 'Agent comparison', short: 'Markup and shipping, side by side', desc: 'Item price markup and shipping to Poland and the US for the six agents, side by side.' },
  { url: '/tools/shipping-calculator/', icon: svg('<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>'), name: 'Shipping calculator', short: 'Estimate your haul', desc: 'Estimate the shipping cost of your haul to Poland or the US on six agents.' },
  { url: '/tools/image-search/', icon: svg('<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3.5"/>'), name: 'Search by photo', short: 'Find an item from a picture', desc: 'Upload or paste a photo of an item and find it in our catalog.' },
  { url: '/tools/size-estimator/', icon: svg('<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.4 2.4 0 0 1 0-3.4l2.6-2.6a2.4 2.4 0 0 1 3.4 0z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/>'), name: 'Size estimator', short: 'Clothing and shoe sizes', desc: 'Clothing size in Asian sizing from your height and weight, and shoe size from your foot length.' },
];

// the markup of the dropdown (desktop header) and of the phone's Tools sheet: the same list
export const toolsMenu = () => TOOLS.map((x) => `<a role="menuitem" href="${x.url}"><span class="tool-ico" aria-hidden="true">${x.icon}</span><span class="tool-txt"><b>${esc(x.name)}</b><span>${esc(x.short)}</span></span></a>`).join('');
export const TOOLS_TAB_ICON = '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94z"/></svg>';

export function toolPages({ NAME, page, crumbs, write, AGENTS }) {
  // ── the hub ──
  {
    const url = '/tools/';
    const [bc, ld] = crumbs([[NAME, '/'], ['Tools', url]]);
    write(url, page({ title: `Rep Tools: Link Converter, Agent Comparison, Shipping, Photo Search | ${NAME}`, active: 'tools',
      desc: 'Free tools for buying reps: link converter, agent comparison, shipping calculator, search by photo and size estimator.', url, jsonld: [ld],
      body: `${bc}<header class="head"><h1>Tools</h1><p class="intro">Small free tools for ordering from Weidian through a shopping agent. They run in your browser and need no account.</p></header>
<div class="tool-grid">${TOOLS.map((x) => `<a class="tool-card" href="${x.url}"><span class="tool-ico" aria-hidden="true">${x.icon}</span><span class="tool-txt"><b>${esc(x.name)}</b><span>${esc(x.desc)}</span></span><i class="tool-go" aria-hidden="true">→</i></a>`).join('')}</div>` }));
  }

  // ── search by photo ──
  {
    const url = '/tools/image-search/';
    const faq = [
      { q: 'How does searching by photo work?', a: 'Your photo is turned into a list of numbers by a small image model that runs inside your browser, and we compare it with the same kind of numbers computed for every item photo in our catalog. The closest items are shown first. The photo never leaves your device.' },
      { q: 'Why does the page download about 90 MB the first time?', a: 'That is the image model. Your browser keeps it, so later searches start at once. The download happens only when you pick a photo, not when you open the page.' },
      { q: 'What kind of photo works best?', a: 'A clear picture of the whole item on a plain background: a seller photo or a screenshot from a spreadsheet. Photos of people wearing the item, or with several items in one frame, match less well.' },
      { q: 'What if the item is not found?', a: 'Then it is probably not in our catalog. The closest matches are still shown, and you can paste the item link into the link converter to open it on every agent.' },
    ];
    const [bc, ld] = crumbs([[NAME, '/'], ['Tools', '/tools/'], ['Search by photo', url]]);
    const xIcon = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    write(url, page({ title: `Search by Photo: Find an Item From a Picture | ${NAME}`, active: 'tools',
      desc: 'Upload or paste a photo of an item and find the same item in our catalog. Runs in your browser; the photo is not uploaded.', url, jsonld: [ld, appLd('Search by photo'), faqLd(faq)],
      body: `${bc}<header class="head"><h1>Search by photo</h1><p class="intro">Have a picture of an item but no link? Drop it here and we show the closest items in our catalog.</p></header>
<div class="is-wrap" id="isWrap">
<aside class="is-side" id="isSide" hidden>
  <div class="is-photo"><img id="isImg" alt="Your photo"><button type="button" class="is-x" id="isX" aria-label="Remove the photo">${xIcon}</button></div>
  <button type="button" class="is-again" id="isAgain">Search another photo</button>
</aside>
<section class="is-main">
<label class="is-drop" id="isDrop" for="isFile"><input id="isFile" type="file" accept="image/*" hidden><b>Drop a photo here</b><span>or tap to choose one, or paste a screenshot with Ctrl+V</span></label>
<p class="tl-msg" id="isMsg" role="status"></p>
<div class="is-chips" id="isChips" hidden></div>
<div class="grid is-grid" id="isOut"></div>
</section>
</div>
<article class="prose"><h2>How the photo search works</h2>
<p>The photo is read by an image model that runs in your browser. It turns the picture into a short list of numbers that describes what the item looks like, and we compare that list with the ones we computed beforehand for every item photo in the catalog. Nothing is uploaded, so there is no server to wait for.</p>
<p>The first search downloads the model (about 90 MB), and your browser keeps it for the next time. If you already have the item link, the <a href="/tools/link-converter/">link converter</a> opens it on every agent at once.</p></article>
${faqHtml(faq)}
<script>(function(){var CDN='https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
function $(i){return document.getElementById(i);}
var drop=$('isDrop'),file=$('isFile'),msg=$('isMsg'),out=$('isOut'),chips=$('isChips'),wrap=$('isWrap'),side=$('isSide'),pimg=$('isImg'),st=null,busy=false,res=[],cat='all',obj=null,pred='',order=[];
function S(){return window.siteTools;}
function say(t,err){msg.className='tl-msg'+(err?' err':'');msg.textContent=t;}
function init(){if(st)return st;st=(async function(){say('Loading the image model (about 90 MB, only the first time)…');var tf=await import(CDN);tf.env.allowLocalModels=false;
var big=0;var ext=await tf.pipeline('image-feature-extraction','Xenova/clip-vit-base-patch32',{dtype:'q8',progress_callback:function(p){if(p.status==='progress'&&p.total>big*0.5&&p.total>1e7){big=p.total;say('Loading the image model… '+Math.round(p.progress)+'%');}}});
var r=await Promise.all([fetch('/assets/imgsearch.json').then(function(x){return x.json();}),S().ready()]);var idx=r[0],bin=atob(idx.v),V=new Int8Array(bin.length);for(var i=0;i<bin.length;i++)V[i]=bin.charCodeAt(i)<<24>>24;
var rows={};S().rows().forEach(function(x){rows[x.id]=x;});return {tf:tf,ext:ext,idx:idx,V:V,rows:rows};})();st.catch(function(){st=null;});return st;}
function render(){var list=(cat==='all'?res:res.filter(function(x){return x.cat===cat;})).slice(0,36);out.innerHTML=list.map(function(x){return S().cardHtml(x);}).join('');S().refresh(out);}
function chipsHtml(){var names=S().cats||{};
function chip(k,t){return '<button type="button" class="is-chip'+(cat===k?' on':'')+'" data-c="'+k+'">'+t+'</button>';}
var h=pred?chip(pred,names[pred]||pred):'';h+=chip('all','All');
order.forEach(function(k){if(k!==pred)h+=chip(k,names[k]||k);});
chips.innerHTML=h;chips.hidden=res.length<2;}
chips.addEventListener('click',function(e){var b=e.target.closest('.is-chip');if(!b)return;cat=b.getAttribute('data-c');chipsHtml();render();});
function reset(){side.hidden=true;drop.hidden=false;wrap.classList.remove('has');out.innerHTML='';chips.hidden=true;res=[];cat='all';say('');if(obj){URL.revokeObjectURL(obj);obj=null;}}
async function search(blob){if(busy)return;busy=true;try{
if(obj)URL.revokeObjectURL(obj);obj=URL.createObjectURL(blob);pimg.src=obj;side.hidden=false;drop.hidden=true;wrap.classList.add('has');out.innerHTML='';chips.hidden=true;
var s=await init();say('Looking for matches…');var img=await s.tf.RawImage.fromBlob(blob),o=await s.ext(img),q=Array.from(o.data),n=Math.hypot.apply(null,q)||1;q=q.map(function(x){return x/n*127;});
var d=s.idx.dim,ids=s.idx.ids,best={},k,j;for(k=0;k<ids.length;k++){var dot=0,b=k*d;for(j=0;j<d;j++)dot+=q[j]*s.V[b+j];dot/=127*127;if(!(ids[k] in best)||dot>best[ids[k]])best[ids[k]]=dot;}
var top=Object.keys(best).filter(function(id){return s.rows[id];}).sort(function(a,b){return best[b]-best[a];}).slice(0,150);res=top.map(function(id){return s.rows[id];});
// the category the closest items agree on; only it is shown first, the others stay one click away
var vote={},s0=best[top[0]];top.slice(0,3).forEach(function(id){var c=s.rows[id].cat;vote[c]=(vote[c]||0)+Math.exp((best[id]-s0)*30);});
top.slice(3,12).forEach(function(id){var c=s.rows[id].cat;vote[c]=(vote[c]||0)+0.15*Math.exp((best[id]-s0)*30);});
order=Object.keys(vote).sort(function(a,b){return vote[b]-vote[a];});pred=order[0]||'';cat=pred||'all';chipsHtml();render();
say(best[top[0]]<0.6?'No close match. These are the nearest items we have; the item may not be in the catalog.':'Closest '+((((S().cats||{})[pred])||'items')+'').toLowerCase()+' in the catalog. Not the right kind? Pick another category above.');}catch(e){say('Something went wrong while reading the photo. Try another image.',true);console.error(e);}busy=false;}
file.addEventListener('change',function(){if(file.files[0])search(file.files[0]);file.value='';});
$('isX').addEventListener('click',reset);$('isAgain').addEventListener('click',function(){file.click();});
function isImg(f){return f&&/^image[/]/.test(f.type);}
['dragenter','dragover'].forEach(function(t){document.addEventListener(t,function(e){e.preventDefault();drop.classList.add('on');});});
['dragleave','drop'].forEach(function(t){document.addEventListener(t,function(e){e.preventDefault();drop.classList.remove('on');});});
document.addEventListener('drop',function(e){var f=e.dataTransfer&&e.dataTransfer.files[0];if(isImg(f))search(f);});
document.addEventListener('paste',function(e){var it=[].slice.call((e.clipboardData||{}).items||[]).filter(function(x){return /^image[/]/.test(x.type);})[0];if(it)search(it.getAsFile());});})();</script>` }));
  }

  // ── size estimator and shoe converter ──
  {
    const url = '/tools/size-estimator/';
    const faq = [
      { q: 'Why do items from Weidian run small?', a: 'Many listings use Asian sizing, which is cut smaller than EU or US sizing. A size L in a Chinese listing is often close to an EU or US size M, so people usually go up one or two sizes. The size chart of the listing, or the measurements in the QC photos, always beat any estimate.' },
      { q: 'How accurate is the clothing estimate?', a: 'It is a rough guide from your height, weight and the fit you like, tuned to Asian sizing. Brands cut differently, so treat the result as a starting point and check it against the listing’s size chart.' },
      { q: 'How do I measure my foot?', a: 'Stand on a sheet of paper against a wall, mark the longest toe, and measure from the wall to the mark in centimetres. Measure both feet and use the longer one.' },
      { q: 'Where does the shoe table come from?', a: 'The standard Paris-point formula: EU size = (foot length in cm + 1.5) × 1.5, converted to US and UK men’s sizes. Sneaker lasts and batches differ, so when you are between two sizes, take the larger one.' },
    ];
    const [bc, ld] = crumbs([[NAME, '/'], ['Tools', '/tools/'], ['Size estimator', url]]);
    write(url, page({ title: `Size Estimator for Reps: Clothing and Shoe Size Guide | ${NAME}`,
      desc: 'Free size estimator for Weidian and Taobao items: enter your height and weight for a clothing size in Asian sizing, or your foot length for an EU, US and UK shoe size.', url, active: 'tools', jsonld: [ld, appLd('Size estimator'), faqLd(faq)],
      body: `${bc}<header class="head"><h1>Size estimator</h1><p class="intro">Chinese listings use Asian sizing, which runs small. Enter your measurements for a rough size to start from, then check it against the listing's size chart.</p></header>
<div class="se-grid">
<section class="se-card"><h2>Clothing</h2>
<label>Height (cm)<input type="number" id="seH" min="140" max="215" step="1" value="178" inputmode="numeric"></label>
<label>Weight (kg)<input type="number" id="seW" min="35" max="160" step="1" value="72" inputmode="numeric"></label>
<label>Build<select id="seB"><option value="-1">Slim</option><option value="0" selected>Average</option><option value="1">Broad / muscular</option></select></label>
<label>Fit you like<select id="seF"><option value="-1">Fitted</option><option value="0" selected>Regular</option><option value="1">Loose / oversized</option></select></label>
<div class="se-res" id="seRes" aria-live="polite"></div></section>
<section class="se-card"><h2>Shoes</h2>
<label>Foot length (cm)<input type="number" id="seL" min="20" max="33" step="0.1" value="26.5" inputmode="decimal"></label>
<div class="se-res" id="seShoe" aria-live="polite"></div></section>
</div>
<article class="prose"><h2>How to use the result</h2>
<p>The clothing size is for tops. For pants, use your waist in centimetres against the waist measurement in the listing's chart, and add a few centimetres if you like a looser fit. Ask your agent for flat measurements of the item you ordered, so you can compare it with a piece you already own before you ship it.</p>
<p>Check the QC photos of the item first: many include a tape measure. To compare what agents charge for shipping a haul, use the <a href="/tools/shipping-calculator/">shipping calculator</a>.</p>
<p class="tl-note">This is a general guide, not data from a particular seller or brand.</p></article>
${faqHtml(faq)}
<script>(function(){var A=['XS','S','M','L','XL','2XL','3XL','4XL','5XL'];function $(i){return document.getElementById(i);}
function clothing(){var h=+$('seH').value,w=+$('seW').value;if(!(h>0&&w>0)){$('seRes').textContent='';return;}
var s=w<52?0:w<58?1:w<66?2:w<75?3:w<84?4:w<93?5:w<102?6:w<112?7:8;
if(h>=186)s+=1;else if(h<165)s-=1;s+=(+$('seB').value)+(+$('seF').value);s=Math.max(0,Math.min(A.length-1,s));
var lo=Math.max(0,s-1);$('seRes').innerHTML='<p>Asian size to look for</p><b>'+A[s]+'</b><small>If the listing’s chart is between two sizes, take '+A[Math.min(A.length-1,s+1)]+'. In EU or US sizing this is about '+A[Math.max(0,lo)]+'.</small>';}
function shoes(){var l=+$('seL').value;if(!(l>0)){$('seShoe').textContent='';return;}var eu=(l+1.5)*1.5,us=eu-33.5,uk=us-1;function r(x){return (Math.round(x*2)/2).toString();}
$('seShoe').innerHTML='<p>Closest sizes</p><b>EU '+r(eu)+'</b><small>US men '+r(us)+' · UK '+r(uk)+'. Between two sizes, take the larger one; Asian sneaker lasts often run narrow.</small>';}
['seH','seW','seB','seF'].forEach(function(i){$(i).addEventListener('input',clothing);});$('seL').addEventListener('input',shoes);clothing();shoes();})();</script>` }));
  }

  // ── agent comparison ──
  {
    const url = '/tools/agent-comparison/';
    const rows = DANE.map((d) => { const a = AGENTS.find((x) => x.id === d.id) || {}; return { d, a }; });
    const money = (m) => (m ? `<b>$${m.reg.toFixed(2)}</b><small>$${m.kup.toFixed(2)} with coupon</small>` : '–');
    const markup = (a) => (a.code || a.id === 'kakobuy' || a.id === 'usfans' || a.id === 'hipobuy' || a.id === 'litbuy') && a.rate > 1 ? `+${((a.rate - 1) * 100).toFixed(1)}%` : 'not measured';
    const cheapest = (k, kg) => rows.slice().sort((x, y) => x.d[k][kg].reg - y.d[k][kg].reg)[0].d.name;
    const faq = [
      { q: 'Which agent is cheapest for shipping?', a: `On ${day(POMIAR)}, for a 2 kg parcel the cheapest regular price to Poland was ${cheapest('PL', 2)} and to the United States ${cheapest('US', 2)}. For 5 kg it was ${cheapest('PL', 5)} to Poland and ${cheapest('US', 5)} to the United States. Coupons change the order, so check the column with the coupon too.` },
      { q: 'What is the item price markup?', a: 'Agents convert yuan to dollars at their own rate, a little worse than the market rate. We measured that gap as a percentage; the lower it is, the cheaper the same item is through that agent. It was not measured for every agent yet.' },
      { q: 'Are these prices final?', a: 'No. They are estimates read from each agent’s own shipping estimator on one day. Volumetric weight, the route you pick and promotions change the final price, so confirm in the agent’s estimator before you pay.' },
      { q: 'Does the agent change the item?', a: 'No. The item and the seller are the same through every agent. What changes is the exchange rate, the service fees and the shipping lines.' },
    ];
    const [bc, ld] = crumbs([[NAME, '/'], ['Tools', '/tools/'], ['Agent comparison', url]]);
    write(url, page({ title: `Agent Comparison 2026: Kakobuy, USFans, Hipobuy, Litbuy, Oopbuy, Acbuy | ${NAME}`,
      desc: `Rep shopping agents compared: item price markup and shipping to Poland and the US for Kakobuy, USFans, Hipobuy, Litbuy, Oopbuy and Acbuy. Measured ${day(POMIAR)}.`, url, active: 'tools', jsonld: [ld, faqLd(faq)],
      body: `${bc}<header class="head"><h1>Agent comparison</h1><p class="intro">Six shopping agents side by side: what they add to the item price and what they charge to ship 2 kg and 5 kg. Measured ${day(POMIAR)}.</p></header>
<div class="tl-tablewrap"><table class="tl-table"><thead><tr><th>Agent</th><th>Item price markup</th><th>Poland 2 kg</th><th>Poland 5 kg</th><th>USA 2 kg</th><th>USA 5 kg</th><th></th></tr></thead><tbody>
${rows.map(({ d, a }) => `<tr><th scope="row"><img src="${esc(a.logo || d.logo)}" alt="" width="28" height="28" loading="lazy"><span><b>${esc(d.name)}</b>${a.code ? `<small>Code ${esc(a.code)}</small>` : ''}</span></th><td>${markup(a)}</td><td>${money(d.PL[2])}</td><td>${money(d.PL[5])}</td><td>${money(d.US[2])}</td><td>${money(d.US[5])}</td><td><a class="btn-ghost" href="${esc(a.signup || d.signup)}" rel="sponsored nofollow noopener" target="_blank">Sign up</a></td></tr>`).join('\n')}
</tbody></table></div>
<p class="tl-note">Shipping prices are in US dollars: the cheapest line under 30 days that the agent's own estimator showed on ${day(POMIAR)}. The coupon column is the sign-up coupon on shipping where the agent gives one; it usually works for a first parcel or for a limited time. Prices to the USA via USFans exclude duties paid by the recipient where the estimator says so.</p>
<article class="prose"><h2>How to read it</h2>
<p><b>Item price markup</b> is how much more you pay for the same item than at the market exchange rate. It adds up on a big haul, so a few percent is real money. <b>Shipping</b> depends on weight and on the route; for a bulky parcel the volumetric weight can matter more than the scale.</p>
<p>To work out the cost of your own parcel, use the <a href="/tools/shipping-calculator/">shipping calculator</a>, and to open an item on each agent, the <a href="/tools/link-converter/">link converter</a>.</p>
<p class="tl-note">Sign-up links carry our referral code, which can earn us a commission and does not change your price. ${esc(NAME)} is independent and not connected to any agent.</p></article>
${faqHtml(faq)}` }));
  }
}
