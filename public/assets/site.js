// The only script on the site. Pages are complete without it; it:
//   1. points every buy and sign-up link at the agent the visitor picked (kept in localStorage),
//   2. shows prices in that agent's dollars, or EUR/GBP, using live rates from /api/rates,
//   3. keeps favorites (ids in localStorage) and draws the /favorites/ page,
//   4. runs the search box over /search.json, loaded the first time the box is used.
(function () {
  var T = window.TRS || {};
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
                set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var agents = T.agents || [];
  var byId = {}; agents.forEach(function (a) { byId[a.id] = a; });
  var agent = byId[store.get('trs_agent')] || byId[T.def] || agents[0];
  var cur = store.get('trs_cur') || 'USD';
  var rates = { CNY: T.cny || 6.71, EUR: 0.86, GBP: 0.75 };
  try { var saved = JSON.parse(store.get('trs_rates') || 'null'); if (saved) rates = Object.assign(rates, saved); } catch (e) {}
  var SYM = { USD: '$', EUR: '€', GBP: '£' };
  var promoAgent = function () { return agent.perk ? agent : byId[T.def]; };

  function weidian(id) { return 'https://weidian.com/item.html?itemID=' + id; }
  function link(id, a) {
    var c = a.code;
    switch (a.id) {
      case 'kakobuy': return 'https://www.kakobuy.com/item/details?url=' + encodeURIComponent(weidian(id)) + (c ? '&affcode=' + c : '');
      case 'usfans': return 'https://www.usfans.com/product/3/' + id + (c ? '?ref=' + c : '');
      case 'hipobuy': return 'https://hipobuy.com/product/weidian/' + id + '?source=SEARCH_LIST&keyword=' + encodeURIComponent(weidian(id)) + (c ? '&inviteCode=' + c : '');
      case 'litbuy': return 'https://litbuy.com/products/details?id=' + id + '&channel=WEIDIAN' + (c ? '&inviteCode=' + c : '');
      case 'oopbuy': return 'https://www.oopbuy.com/product/weidian/' + id + (c ? '?inviteCode=' + c : '');
      case 'acbuy': return 'https://www.acbuy.com/product/?id=' + id + '&source=WD' + (c ? '&u=' + c : '');
    }
    return weidian(id);
  }
  function fmt(cny) {
    var usd = cny / rates.CNY * (agent.rate || 1);
    var v = cur === 'USD' ? usd : usd * (rates[cur] || 1);
    return SYM[cur] + v.toFixed(2);
  }
  // anim: the visitor switched agent or currency, so the new prices and names fade in
  function apply(anim) {
    var pa = promoAgent();
    $$('[data-cny]').forEach(function (el) {
      var t = fmt(+el.getAttribute('data-cny'));
      if (anim && el.textContent !== t && el.animate) el.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
      el.textContent = t;
    });
    if (anim) $$('.agent-name, .agent-logo, .cur-name, [data-perk], [data-perk-title]').forEach(function (el) { if (el.animate) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' }); });
    $$('a[data-wd]').forEach(function (el) { var fixed = el.getAttribute('data-agent-link'); el.href = link(el.getAttribute('data-wd'), fixed ? byId[fixed] : agent); });
    $$('.others-opt').forEach(function (el) { el.classList.toggle('on', el.getAttribute('data-agent-link') === agent.id); });
    $$('.agent-name').forEach(function (el) { el.textContent = el.closest('[data-signup]') ? pa.name : agent.name; });
    $$('.agent-logo').forEach(function (el) { el.src = agent.logo; });
    $$('.cur-name').forEach(function (el) { el.textContent = cur; });
    $$('[data-signup]').forEach(function (el) { el.href = pa.signup; });
    $$('[data-perk-title]').forEach(function (el) { el.textContent = pa.perk; });
    if (anim || !T.promoDrawn) drawPromo(pa);
    $$('[data-perk]').forEach(function (el) {
      el.innerHTML = agent.perk ? 'New to ' + agent.name + '? <a href="' + agent.signup + '" rel="nofollow sponsored noopener" target="_blank">Sign up</a> for ' + agent.perk + '.' : '';
    });
    $$('.agent-opt').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-agent') === agent.id); });
    $$('.seg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-cur') === cur); });
  }

  // the new-account banner follows the agent: Kakobuy's red tickets or USFans' space coupons
  function esc0(x) { return String(x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function drawPromo(pa) {
    var pr = pa.promo; if (!pr) return;
    T.promoDrawn = true;
    $$('.kupon-baner').forEach(function (b) {
      b.classList.toggle('kako', pr.style !== 'usf'); b.classList.toggle('usf', pr.style === 'usf');
      var t = $('[data-promo-title]', b); if (t) t.textContent = pr.title;
      var sb = $('[data-promo-sub]', b); if (sb) sb.innerHTML = pr.sub.map(function (x) { return '<span>' + esc0(x) + '</span>'; }).join('');
      var k = $('.kb-kupony', b); if (!k) return;
      k.innerHTML = pr.coupons.map(function (c, i) {
        var pos = i === 0 ? 'kupon-tyl' : 'kupon-przod';
        return pr.style === 'usf'
          ? '<div class="kupon ' + pos + '"><div class="kupon-gora"><b>' + esc0(c.big) + '</b><small>' + esc0(c.min) + '</small></div><div class="kupon-dol"><div class="kupon-opis"><span class="kupon-typ">' + T.plane + '<span>' + esc0(c.typ) + '</span></span><span class="kupon-waznosc">Valid 1 year</span></div><span class="kupon-uzyj">Use</span></div></div>'
          : '<div class="kupon ' + pos + '"><div class="kupon-top"><b>' + esc0(c.big) + '</b></div><div class="kupon-mid"><span class="kupon-body">' + esc0(c.body) + '</span></div><div class="kupon-dol"><span class="kupon-waznosc">Valid 1 year</span><span class="kupon-uzyj">Use Now</span></div></div>';
      }).join('');
    });
  }

  // ── agent & currency popover ──
  var btn = $('#prefsBtn'), pop = $('#prefsPop');
  function openPop(on) { if (!pop) return; pop.classList.toggle('open', on); btn.setAttribute('aria-expanded', on ? 'true' : 'false'); }
  if (btn) btn.addEventListener('click', function (e) { e.stopPropagation(); openPop(!pop.classList.contains('open')); });
  $$('.agent-opt').forEach(function (b) { b.addEventListener('click', function () {
    agent = byId[b.getAttribute('data-agent')] || agent; store.set('trs_agent', agent.id); apply(true); setTimeout(function () { openPop(false); }, 160);
  }); });
  $$('.seg button').forEach(function (b) { b.addEventListener('click', function () { cur = b.getAttribute('data-cur'); store.set('trs_cur', cur); apply(true); }); });
  document.addEventListener('click', function (e) { if (pop && !e.target.closest('.prefs')) openPop(false); });

  fetch('/api/rates').then(function (r) { return r.ok ? r.json() : null; }).then(function (k) {
    if (!k || !k.CNY) return;
    rates = { CNY: k.CNY, EUR: k.EUR || rates.EUR, GBP: k.GBP || rates.GBP };
    store.set('trs_rates', JSON.stringify(rates)); apply();
  }).catch(function () {});

  // ── favorites ──
  var favs = [];
  try { favs = JSON.parse(store.get('trs_favs') || '[]'); } catch (e) {}
  function syncFavs() {
    $$('[data-fav]').forEach(function (b) {
      var on = favs.indexOf(b.getAttribute('data-fav')) >= 0;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      var l = $('.fav-label', b); if (l) l.textContent = on ? '♥ Saved' : '♡ Save to favorites';
    });
    $$('.fav-count').forEach(function (c) { c.textContent = favs.length; c.hidden = !favs.length; });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-fav]'); if (!b) return;
    e.preventDefault();
    var id = b.getAttribute('data-fav'), i = favs.indexOf(id);
    if (i >= 0) favs.splice(i, 1); else favs.unshift(id);
    store.set('trs_favs', JSON.stringify(favs));
    syncFavs();
    $$('[data-fav="' + id + '"]').forEach(function (x) { x.classList.remove('pulse'); void x.offsetWidth; x.classList.add('pulse'); });
    if ($('#favGrid') && i >= 0) { var card = b.closest('.card'); if (card) removeCard(card); }
  });

  // Removing a favorite: the card fades and shrinks away, then the cards after it glide into the
  // gap (FLIP: measure where each one was, let the grid reflow, start each from its old spot).
  function removeCard(card) {
    var g = card.parentNode, rest = $$('.card', g).filter(function (c) { return c !== card; });
    card.style.pointerEvents = 'none';
    card.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.9)' }], { duration: 240, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' })
      .onfinish = function () {
        var before = rest.map(function (c) { return c.getBoundingClientRect(); });
        card.remove();
        rest.forEach(function (c, k) {
          var a = c.getBoundingClientRect(), dx = before[k].left - a.left, dy = before[k].top - a.top;
          if (dx || dy) c.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
        });
        var left = rest.length, empty = $('#favEmpty');
        empty.hidden = left > 0;
        if (!left) empty.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'ease-out' });
        $('#favNote').textContent = left ? left + (left === 1 ? ' rep' : ' reps') + ' saved on this device.' : 'Saved on this device.';
      };
  }

  // Cards rise into view as they scroll in, a few at a time; photos fade in once decoded.
  var seen = window.IntersectionObserver && new IntersectionObserver(function (es) {
    var k = 0;
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target; seen.unobserve(el);
      if (el.classList.contains('row-scroll')) { $$('.card', el).forEach(function (c, i) { c.style.transitionDelay = Math.min(i * 45, 270) + 'ms'; c.classList.add('in'); setTimeout(function () { c.style.transitionDelay = ''; }, 800); }); return; }
      el.style.transitionDelay = Math.min(k++ * 45, 270) + 'ms';
      el.classList.add('in');
      setTimeout(function () { el.style.transitionDelay = ''; }, 800);
    });
  }, { rootMargin: '0px 0px -30px 0px' });
  function watch(root) {
    $$('.card:not(.in)', root).forEach(function (c) { if (c.closest('.row-scroll')) return; if (seen) seen.observe(c); else c.classList.add('in'); });
    $$('.row-scroll', root).forEach(function (r) { if (seen) seen.observe(r); else $$('.card', r).forEach(function (c) { c.classList.add('in'); }); });
    $$('.card-img img, .shot img, .results img', root).forEach(function (im) {
      if (im.complete && im.naturalWidth) im.classList.add('ok');
      else { im.addEventListener('load', function () { im.classList.add('ok'); }); im.addEventListener('error', function () { im.classList.add('ok'); }); }
    });
  }

  // ── product page: photo switching, option groups, other agents ──
  $$('.swatch img').forEach(function (im) { im.addEventListener('error', function () { im.closest('.swatch').style.display = 'none'; }); });
  var shot = $('#mainShot');
  function show(src, btn) {
    if (!shot || shot.getAttribute('src') === src) return;
    shot.classList.add('swap');
    var im = new Image(); im.onload = im.onerror = function () { shot.src = src; shot.classList.remove('swap'); }; im.src = src;
    $$('.thumb, .swatch').forEach(function (b) { b.classList.toggle('on', b === btn); });
    if (btn && btn.classList.contains('swatch')) { var t = $('.thumb'); if (t) t.classList.remove('on'); }
  }
  document.addEventListener('click', function (e) {
    var sw = e.target.closest('.swatch[data-shot], .thumb[data-shot]');
    if (sw) { show(sw.getAttribute('data-shot'), sw); return; }
    var more = e.target.closest('.more-opt');
    if (more) { more.closest('.variant').classList.add('open'); return; }
    var chip = e.target.closest('.chip-opt');
    if (chip) { $$('.chip-opt', chip.parentNode).forEach(function (c) { c.classList.toggle('on', c === chip); }); return; }
    var ob = e.target.closest('.others-btn');
    if (ob) { var o = ob.parentNode, on = !o.classList.contains('open'); o.classList.toggle('open', on); ob.setAttribute('aria-expanded', on); return; }
    if (!e.target.closest('.others')) $$('.others.open').forEach(function (o) { o.classList.remove('open'); $('.others-btn', o).setAttribute('aria-expanded', 'false'); });
  });

  // ── card rows: drag sideways with the mouse (touch scrolls natively). The row follows the pointer
  // frame by frame, keeps the throw's speed when let go, slows down gently and settles on a card edge.
  $$('.row-scroll').forEach(function (row) {
    var down = false, moved = false, x0 = 0, s0 = 0, target = 0, raf = 0, samples = [];
    function stop() { cancelAnimationFrame(raf); raf = 0; }
    function edges() { return $$('.card, .qc-shot', row).map(function (c) { return c.offsetLeft - row.firstElementChild.offsetLeft; }); }
    function settle() {   // ease to the nearest card edge, never a jump
      var max = row.scrollWidth - row.clientWidth, x = row.scrollLeft;
      if (x <= 2 || x >= max - 2) { row.classList.remove('dragging'); return; }
      var best = edges().reduce(function (b, e) { return Math.abs(e - x) < Math.abs(b - x) ? e : b; }, Infinity);
      if (best === Infinity) { row.classList.remove('dragging'); return; }
      best = Math.max(0, Math.min(max, best));
      var from = x, t0 = performance.now(), dur = 320;
      (function step(t) {
        var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        row.scrollLeft = from + (best - from) * e;
        if (k < 1) raf = requestAnimationFrame(step); else { raf = 0; row.classList.remove('dragging'); }
      })(t0);
    }
    row.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      stop(); down = true; moved = false; x0 = e.clientX; s0 = target = row.scrollLeft; samples = [[performance.now(), e.clientX]];
    });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - x0;
      if (!moved && Math.abs(dx) > 4) { moved = true; row.classList.add('dragging'); }
      if (!moved) return;
      target = s0 - dx;
      var now = performance.now(); samples.push([now, e.clientX]);
      while (samples.length > 2 && now - samples[0][0] > 100) samples.shift();
      if (!raf) raf = requestAnimationFrame(function () { raf = 0; row.scrollLeft = target; });
    });
    window.addEventListener('pointerup', function () {
      if (!down) return;
      down = false;
      if (!moved) return;
      stop(); row.scrollLeft = target;
      // speed of the last ~100 ms of the drag, in px per frame; a pause before letting go means no throw
      var now = performance.now(), f = samples[0], l = samples[samples.length - 1];
      var v = now - l[0] > 60 || l[0] === f[0] ? 0 : -(l[1] - f[1]) / (l[0] - f[0]) * 16;
      v = Math.max(-50, Math.min(50, v));
      (function glide() {
        v *= 0.94;
        var before = row.scrollLeft; row.scrollLeft += v;
        if (Math.abs(v) < 2 || row.scrollLeft === before) { raf = 0; settle(); return; }
        raf = requestAnimationFrame(glide);
      })();
    });
    row.addEventListener('wheel', stop, { passive: true });
    // a drag that ends over a card must not open it
    row.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    row.addEventListener('dragstart', function (e) { e.preventDefault(); });
  });

  // every other sideways bar: the same smooth mouse drag as the card rows
  Array.prototype.forEach.call(document.querySelectorAll('.rail, .cats'),function(el){if(!el||el._drag)return; el._drag=1;var snap0=matchMedia('(hover:hover) and (pointer:fine)').matches?'none':'';el.style.scrollSnapType=snap0;var down=false,moved=false,x0=0,s0=0,target=0,raf=0,samples=[];el.style.cursor='grab';function stop(){cancelAnimationFrame(raf);raf=0;}function end(){el.classList.remove('dragging');el.style.scrollSnapType=snap0;el.style.userSelect='';el.style.cursor='grab';}function settle(){var max=el.scrollWidth-el.clientWidth,x=el.scrollLeft;if(x<=2||x>=max-2){end();return;}var kids=[].slice.call(el.children),base=kids.length?kids[0].offsetLeft:0,best=Infinity;kids.forEach(function(c){var e=c.offsetLeft-base;if(Math.abs(e-x)<Math.abs(best-x))best=e;});if(best===Infinity){end();return;}best=Math.max(0,Math.min(max,best));var from=x,t0=performance.now(),dur=320;(function step(t){var k=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-k,3);el.scrollLeft=from+(best-from)*e;if(k<1)raf=requestAnimationFrame(step);else{raf=0;end();}})(t0);}el.addEventListener('pointerdown',function(e){if(e.pointerType!=='mouse'||e.button!==0)return;stop();down=true;moved=false;x0=e.clientX;s0=target=el.scrollLeft;samples=[[performance.now(),e.clientX]];});window.addEventListener('pointermove',function(e){if(!down)return;var dx=e.clientX-x0;if(!moved&&Math.abs(dx)>4){moved=true;el.classList.add('dragging');el.style.scrollSnapType='none';el.style.userSelect='none';el.style.cursor='grabbing';}if(!moved)return;target=s0-dx;var now=performance.now();samples.push([now,e.clientX]);while(samples.length>2&&now-samples[0][0]>100)samples.shift();if(!raf)raf=requestAnimationFrame(function(){raf=0;el.scrollLeft=target;});});window.addEventListener('pointerup',function(){if(!down)return;down=false;if(!moved)return;stop();el.scrollLeft=target;var now=performance.now(),f=samples[0],l=samples[samples.length-1];var v=now-l[0]>60||l[0]===f[0]?0:-(l[1]-f[1])/(l[0]-f[0])*16;v=Math.max(-50,Math.min(50,v));(function glide(){v*=0.94;var before=el.scrollLeft;el.scrollLeft+=v;if(Math.abs(v)<2||el.scrollLeft===before){raf=0;settle();return;}raf=requestAnimationFrame(glide);})();});el.addEventListener('wheel',stop,{passive:true});el.addEventListener('click',function(e){if(moved){e.preventDefault();e.stopPropagation();moved=false;}},true);el.addEventListener('dragstart',function(e){e.preventDefault();});});

  // ── /qc-check/: every QC set of a pasted link, from the W2C QC API through our /api/w2c ──
  var qcc = $('#qccForm');
  if (qcc) (function () {
    var qin = $('#qccIn'), out = $('#qccOut');
    var e1 = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var srcUrl = function (plat, id) { return plat === '1688' ? 'https://detail.1688.com/offer/' + id + '.html' : plat === 'taobao' ? 'https://item.taobao.com/item.htm?id=' + id : weidian(id); };
    function parse(s) {
      s = (s || '').trim(); var m;
      if ((m = s.match(/1688\.com\/offer\/(\d+)/i))) return { plat: '1688', id: m[1] };
      if ((m = s.match(/(?:taobao|tmall)\.com\/.*?[?&]id=(\d+)/i))) return { plat: 'taobao', id: m[1] };
      if ((m = s.match(/weidian\.com\/.*?itemI[dD]=(\d+)/))) return { plat: 'weidian', id: m[1] };
      if ((m = s.match(/^\d{6,20}$/))) return { plat: s.length <= 10 ? 'weidian' : 'taobao', id: s };
      if (/^https?:\/\//i.test(s) || /\.(com|vip|gg)\//i.test(s)) return { url: /^https?:/i.test(s) ? s : 'https://' + s };
      return null;
    }
    function day(t) { return t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; }
    function msg(t, load) { out.innerHTML = '<p class="qcc-msg' + (load ? ' qcc-load' : '') + '">' + (load ? '<span class="qcc-spin"></span>' : '') + t + '</p>'; }
    function run(raw) {
      var L = parse(raw);
      if (!L) { msg('Paste a Weidian, Taobao or 1688 product link.'); return; }
      msg('Looking for QC photos…', true);
      var q = L.id ? 'plat=' + L.plat + '&id=' + L.id : 'url=' + encodeURIComponent(L.url);
      try { history.replaceState(null, '', '/qc-check/?' + q); } catch (e) {}
      fetch('/api/w2c?' + q + '&v=5').then(function (r) { return r.json(); }).catch(function () { return { error: 'network' }; }).then(function (w) {
        var sets = w.sets || [];
        var plat = L.plat || (w.item && w.item.platform), id = L.id || (w.item && w.item.id);
        if (!sets.length) { msg(w.error && !/422|409/.test(w.error) ? 'QC photos could not be loaded just now. Try again in a minute.' : 'No QC photos found for this listing yet.'); return; }
        var facts = [(w.photos || 0) + ' QC photos', sets.length + ' QC sets'];
        if (w.weight) facts.push(w.weight + ' g');
        if (w.dims) facts.push(w.dims.join(' × ') + ' cm');
        if (w.days) facts.push('ships in ~' + w.days + ' days');
        var kb = byId.kakobuy;
        var buy = plat === 'weidian' && id
          ? '<a class="btn-buy" data-wd="' + e1(id) + '" href="' + e1(link(id, agent)) + '" rel="nofollow sponsored noopener" target="_blank">View on <span class="agent-name">' + e1(agent.name) + '</span> →</a>'
          : id ? '<a class="btn-buy" href="https://www.kakobuy.com/item/details?url=' + encodeURIComponent(srcUrl(plat, id)) + (kb && kb.code ? '&affcode=' + kb.code : '') + '" rel="nofollow sponsored noopener" target="_blank">View on Kakobuy →</a>' : '';
        out.innerHTML = '<div class="qcc-head">' + (w.image ? '<img src="' + e1(w.image) + '" alt="" width="84" height="84" referrerpolicy="no-referrer">' : '')
          + '<div><h2>' + e1(w.title || 'QC photos') + '</h2><p class="qcc-facts">' + facts.map(e1).join(' · ') + '</p>' + buy + '</div></div><div id="qccSets"></div>';
        var box = $('#qccSets'), shown = 0;
        function draw() {
          box.insertAdjacentHTML('beforeend', sets.slice(shown, shown + 8).map(function (s, k) {
            var n = shown + k + 1;
            var h = 'Set ' + n + (s.at ? ' · ' + day(s.at) : '') + (s.size ? ' · size ' + s.size : '') + (s.weight ? ' · ' + s.weight + ' g' : '') + ' · ' + s.images.length + ' photos';
            return '<div class="qcc-set"><h3>' + e1(h) + '</h3><div class="qcc-grid">' + s.images.map(function (x, i) {
              return '<button type="button" class="qc-shot" data-full="' + e1(x.full) + '" aria-label="QC set ' + n + ', photo ' + (i + 1) + '"><img src="' + e1(x.thumb) + '" alt="QC photo" width="160" height="160" loading="lazy" onerror="qcImgErr(this)"></button>';
            }).join('') + '</div></div>';
          }).join(''));
          shown += 8;
          var old = $('.qcc-more', out); if (old) old.remove();
          if (shown < sets.length) {
            var b = document.createElement('button'); b.type = 'button'; b.className = 'qcc-more'; b.textContent = 'Show more sets (' + (sets.length - shown) + ')';
            b.addEventListener('click', draw); box.insertAdjacentElement('afterend', b);
            qcCenterMore(box, b);
          }
        }
        draw();
        apply();
        addEventListener('resize', function () { qcCenterMore(box, $('.qcc-more', out)); });
      });
    }
    qcc.addEventListener('submit', function (e) { e.preventDefault(); run(qin.value); });
    var q0 = new URLSearchParams(location.search);
    if (q0.get('url')) { qin.value = q0.get('url'); run(qin.value); }
    else if (q0.get('id')) { qin.value = srcUrl(q0.get('plat') || 'weidian', q0.get('id')); run(qin.value); }
  })();

  // ── QC photo viewer: any [data-full] opens full screen, arrows and keys move through the set ──
  var lb = null, lbList = [], lbAt = 0;
  // The small copy the page already shows appears at once, blurred, so the viewer is never blank; the
  // full photo replaces it the moment it lands, and the photos either side start loading too.
  var lbThumb = {};
  function lbShow(k) {
    lbAt = (k + lbList.length) % lbList.length;
    var at = lbAt, full = lbList[at], im = $('img', lb), th = lbThumb[full];
    lb.classList.add('loading');
    if (th && th !== full) { im.src = th; im.classList.add('lo'); im.style.opacity = '1'; } else im.style.opacity = '0';
    var pre = new Image(); pre.referrerPolicy = 'no-referrer';
    pre.onload = pre.onerror = function () { if (!lb || lbAt !== at) return; im.src = full; im.classList.remove('lo'); im.style.opacity = '1'; lb.classList.remove('loading'); };
    pre.src = full;
    [at + 1, at - 1].forEach(function (j) { var n = new Image(); n.referrerPolicy = 'no-referrer'; n.src = lbList[(j + lbList.length) % lbList.length]; });
    $('.lb-count', lb).textContent = (at + 1) + ' / ' + lbList.length;
  }
  function lbClose() { if (!lb) return; lb.classList.remove('open'); var el = lb; lb = null; setTimeout(function () { el.remove(); }, 200); }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-full]');
    if (t) {
      lbThumb = {};
      lbList = $$('[data-full]').map(function (x) { var u = x.getAttribute('data-full'), i = x.querySelector('img'); if (i && (i.currentSrc || i.src) && !lbThumb[u]) lbThumb[u] = i.currentSrc || i.src; return u; });
      lb = document.createElement('div'); lb.className = 'lightbox';
      lb.innerHTML = '<img alt=""><button type="button" class="lb-btn lb-prev" aria-label="Previous">‹</button><button type="button" class="lb-btn lb-next" aria-label="Next">›</button><button type="button" class="lb-close" aria-label="Close">×</button><span class="lb-count"></span>';
      document.body.appendChild(lb); void lb.offsetWidth; lb.classList.add('open');
      lbShow(lbList.indexOf(t.getAttribute('data-full')));
      return;
    }
    if (!lb) return;
    if (e.target.closest('.lb-prev')) lbShow(lbAt - 1);
    else if (e.target.closest('.lb-next')) lbShow(lbAt + 1);
    else if (e.target.closest('.lb-close') || e.target === lb) lbClose();
  });
  document.addEventListener('keydown', function (e) {
    if (!lb) return;
    if (e.key === 'ArrowLeft') lbShow(lbAt - 1); else if (e.key === 'ArrowRight') lbShow(lbAt + 1); else if (e.key === 'Escape') lbClose();
  });

  // ── search data, shared by the search box and the favorites page ──
  var data = null, loading = null;
  function load() {
    return loading || (loading = fetch('/search.json?v=' + (T.sv || '')).then(function (r) { return r.json(); }).then(function (d) {
      data = d.map(function (x) { return { n: x[0], u: x[1], i: x[2], c: x[3], b: x[4], id: String(x[5]), cat: x[6], src: String(x[7] || ''), k: (x[0] + ' ' + x[4]).toLowerCase() }; });
    }));
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var HEART = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/></svg>';
  function cardHtml(x) {
    return '<article class="card"><a class="card-img" href="' + x.u + '" tabindex="-1"><img src="' + x.i + '" alt="' + esc(x.n) + ' rep" width="300" height="300" loading="lazy"></a>'
      + '<button type="button" class="fav" data-fav="' + x.id + '" aria-pressed="false" aria-label="Favorite">' + HEART + '</button>'
      + '<div class="card-body"><p class="card-cat">' + esc((T.cats || {})[x.cat] || '') + '</p><a class="card-name" href="' + x.u + '">' + esc(x.n) + '</a><p class="price" data-cny="' + x.c + '"></p>'
      + '<div class="card-actions"><a class="btn-ghost" href="' + x.u + '">View details</a><a class="btn-buy" data-wd="' + x.id + '" href="#" rel="nofollow sponsored noopener" target="_blank"><span>View on <span class="agent-name"></span> →</span></a></div></div></article>';
  }
  function drawFavs() {
    var g = $('#favGrid'); if (!g) return;
    load().then(function () {
      var map = {}; data.forEach(function (x) { map[x.id] = x; });
      var list = favs.map(function (id) { return map[id]; }).filter(Boolean);
      g.innerHTML = list.map(cardHtml).join('');
      $('#favEmpty').hidden = list.length > 0;
      $('#favNote').textContent = list.length ? list.length + (list.length === 1 ? ' rep' : ' reps') + ' saved on this device.' : 'Saved on this device.';
      apply(); syncFavs(); watch(g);
    });
  }

  apply(); syncFavs(); drawFavs(); watch(document);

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


  // ── search: a window over the page (header button, Ctrl/⌘ K), and /search/?q= for all results ──
  var SHOW = 5, overlay = null, pick = -1;
  // search with a tolerance for typos: every word of the query must match something in the item name
  // (exact part of a word, start of a word, or a word within 1-2 letters off); best matches come first
  function lev(a, b, max) {
    var la = a.length, lb = b.length;
    if (Math.abs(la - lb) > max) return max + 1;
    var p2 = null, p1 = [], i, j;
    for (j = 0; j <= lb; j++) p1[j] = j;
    for (i = 1; i <= la; i++) {
      var cur = [i], best = i;
      for (j = 1; j <= lb; j++) {
        var v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + (a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1));
        if (p2 && i > 1 && j > 1 && a.charCodeAt(i - 1) === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) v = Math.min(v, p2[j - 2] + 1);
        cur[j] = v; if (v < best) best = v;
      }
      if (best > max) return max + 1;
      p2 = p1; p1 = cur;
    }
    return p1[lb];
  }
  function wordScore(w, x) {
    var toks = x.tk || (x.tk = x.k.split(/[^a-z0-9]+/).filter(Boolean));
    var best = 0, t, d, max = w.length <= 3 ? 0 : w.length <= 5 ? 1 : 2;
    for (var i = 0; i < toks.length; i++) {
      t = toks[i];
      if (t === w) return 10;
      if (t.indexOf(w) === 0) best = Math.max(best, 8);
      else if (t.indexOf(w) > 0) best = Math.max(best, 5);
    }
    if (best) return best;
    if ((x.ks || (x.ks = x.k.replace(/[^a-z0-9]/g, ''))).indexOf(w) >= 0) return 4;
    if (!max) return 0;
    for (i = 0; i < toks.length; i++) {
      t = toks[i];
      d = lev(w, t, max);
      if (d <= max) best = Math.max(best, 3 - d * 0.5);
      else if (t.length > w.length) { d = lev(w, t.slice(0, w.length), max); if (d <= max) best = Math.max(best, 2.5 - d * 0.5); }
    }
    return best;
  }
  function matches(q) {
    var words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    var phrase = words.join(' '), out = [];
    data.forEach(function (x, idx) {
      var s = 0;
      for (var i = 0; i < words.length; i++) { var w = wordScore(words[i], x); if (!w) return; s += w; }
      if (x.k.indexOf(phrase) >= 0) s += 6;
      if (x.k.indexOf(phrase) === 0) s += 3;
      out.push({ x: x, s: s, i: idx });
    });
    out.sort(function (a, b) { return b.s - a.s || a.i - b.i; });
    return out.map(function (o) { return o.x; });
  }
  function searchUrl(q) { return '/search/?q=' + encodeURIComponent(q.trim()); }
  function trending() {
    var cats = {}, order = [], out = [];
    data.forEach(function (x) { if (!cats[x.cat]) { cats[x.cat] = []; order.push(x.cat); } cats[x.cat].push(x); });
    for (var i = 0; out.length < 8 && i < 12; i++) order.forEach(function (c) { if (out.length < 8 && cats[c][i]) out.push(cats[c][i]); });
    return out;
  }
  function openSearch(initial) {
    if (overlay) return;
    overlay = document.createElement('div'); overlay.className = 'so';
    overlay.innerHTML = '<div class="so-panel" role="dialog" aria-label="Search products">'
      + '<div class="so-top">'
      + '<input class="so-input" type="search" placeholder="Search products…" autocomplete="off" aria-label="Search products"><button type="button" class="so-close" aria-label="Close search"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>'
      + '<div class="so-list"></div>'
      + '<div class="so-keys"><span><kbd>↑↓</kbd> Browse reps</span><span><kbd>Enter</kbd> Open rep</span><span><kbd>Esc</kbd> Close</span></div></div>';
    document.body.appendChild(overlay);
    document.documentElement.classList.add('so-lock');
    void overlay.offsetWidth; overlay.classList.add('open');
    var input = $('.so-input', overlay), list = $('.so-list', overlay);
    input.value = initial || '';
    function draw() {
      var q = input.value, hits = matches(q);
      pick = -1;
      if (!q.trim()) { list.innerHTML = '<p class="so-head">Best Reps Right Now</p>' + trending().map(function (x) {
        return '<a class="so-item" href="' + x.u + '"><img src="' + x.i + '" alt="" width="44" height="44"><span class="so-name">' + esc(x.n) + '</span><span class="so-price">' + fmt(x.c) + '</span></a>';
      }).join(''); return; }
      if (!hits.length) { list.innerHTML = '<div class="so-hint">No reps match “' + esc(q) + '”.</div>'; return; }
      list.innerHTML = hits.slice(0, SHOW).map(function (x) {
        return '<a class="so-item" href="' + x.u + '"><img src="' + x.i + '" alt="" width="44" height="44"><span class="so-name">' + esc(x.n) + '</span><span class="so-price">' + fmt(x.c) + '</span></a>';
      }).join('') + (hits.length > SHOW ? '<a class="so-all" href="' + searchUrl(q) + '"><b>See all ' + hits.length + ' results</b><span>+' + (hits.length - SHOW) + ' more</span></a>' : '');
    }
    load().then(draw);
    input.addEventListener('input', function () { load().then(draw); });
    input.addEventListener('keydown', function (e) {
      var items = $$('.so-item, .so-all', list);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); if (!items.length) return;
        pick = (pick + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items.forEach(function (a, i) { a.classList.toggle('sel', i === pick); });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (pick >= 0 && items[pick]) location.href = items[pick].href;
        else if (input.value.trim()) location.href = matches(input.value).length === 1 ? items[0].href : searchUrl(input.value);
      } else if (e.key === 'Escape') closeSearch();
    });
    overlay.addEventListener('click', function (e) { if (e.target === overlay) closeSearch(); });
    $('.so-close', overlay).addEventListener('click', closeSearch);
    setTimeout(function () { input.focus(); input.select(); }, 30);
  }
  function closeSearch() {
    if (!overlay) return;
    var o = overlay; overlay = null;
    o.classList.remove('open'); document.documentElement.classList.remove('so-lock');
    setTimeout(function () { o.remove(); }, 200);
  }
  $$('[data-search-open]').forEach(function (b) { b.addEventListener('click', function () { openSearch(); }); });
  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); overlay ? closeSearch() : openSearch(); }
    if (e.key === 'Escape') openPop(false);
  });

  // the results page: every match as cards, in catalog order
  var grid = $('#searchGrid');
  if (grid) {
    var q0 = new URLSearchParams(location.search).get('q') || '';
    $('#searchTitle').textContent = q0 ? 'Results for “' + q0 + '”' : 'Search reps';
    var crumb = $('#searchCrumb'); if (crumb) crumb.textContent = q0 ? 'Search: “' + q0 + '”' : 'Search';
    if (q0) document.title = 'Results for “' + q0 + '” | RepSpreadsheet';
    load().then(function () {
      var hits = matches(q0);
      $('#searchCount').textContent = q0 ? hits.length + (hits.length === 1 ? ' rep' : ' reps') + ' found' : '';
      grid.innerHTML = hits.map(cardHtml).join('');
      $('#searchEmpty').hidden = !!hits.length || !q0;
      apply(); syncFavs(); watch(grid);
    });
    var again = $('#searchAgain'); if (again) again.addEventListener('click', function () { openSearch(q0); });
  }
  // ── /tools/link-converter/: read the Weidian itemID from any supported link, list it for every agent ──
  var convIn = $('#convIn');
  if (convIn) {
    var convOut = $('#convOut'), convMsg = $('#convMsg');
    var idOf = function (raw) {
      var s = String(raw || '').trim(); if (!s) return null;
      try { s = decodeURIComponent(s); } catch (e) {}
      var m = s.match(/weidian\.com\/[^\s]*?itemI[dD]=(\d{6,})/) || s.match(/[?&]itemI[dD]=(\d{6,})/)
        || s.match(/usfans\.com\/product\/3\/(\d{6,})/) || s.match(/sinabuy\.com\/product\/2\/(\d{6,})/)
        || s.match(/(?:oopbuy|hipobuy)\.com\/product\/weidian\/(\d{6,})/)
        || (/channel=WEIDIAN/i.test(s) && s.match(/[?&]id=(\d{6,})/)) || (/source=WD/i.test(s) && s.match(/[?&]id=(\d{6,})/))
        || s.match(/^(\d{8,})$/);
      return m ? m[1] : null;
    };
    var draw = function () {
      var id = idOf(convIn.value);
      if (!convIn.value.trim()) { convOut.innerHTML = ''; convMsg.textContent = 'Works with Weidian item links and agent links to Weidian items.'; return; }
      if (!id) { convOut.innerHTML = ''; convMsg.textContent = 'No Weidian item found in that link. Paste a weidian.com item link or an agent link to a Weidian item.'; return; }
      convMsg.textContent = 'Weidian item ' + id + ':';
      convOut.innerHTML = agents.map(function (a) {
        var href = link(id, a);
        return '<div class="conv-row"><img src="' + a.logo + '" alt="" width="24" height="24"><b>' + esc(a.name) + '</b><input readonly value="' + esc(href) + '"><button type="button" class="btn-ghost conv-copy" data-copy="' + esc(href) + '">Copy</button><a class="btn-buy" href="' + esc(href) + '" rel="nofollow sponsored noopener" target="_blank"><span>Open</span></a></div>';
      }).join('') + '<div class="conv-row conv-weidian"><b>Weidian</b><input readonly value="' + esc(weidian(id)) + '"><button type="button" class="btn-ghost conv-copy" data-copy="' + esc(weidian(id)) + '">Copy</button></div>';
      load().then(function () {
        var hit = data && data.filter(function (x) { return x.id === id || x.src === id; })[0];
        if (hit && idOf(convIn.value) === id) convOut.insertAdjacentHTML('afterbegin', '<a class="conv-hit" href="' + hit.u + '"><img src="' + hit.i + '" alt=""><span><b>' + esc(hit.n) + '</b>In the rep spreadsheet: colours, sizes and QC photos →</span></a>');
      });
    };
    convIn.addEventListener('input', draw);
    convOut.addEventListener('click', function (e) {
      var b = e.target.closest('.conv-copy'); if (!b) return;
      var t = b.getAttribute('data-copy');
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { b.textContent = 'Copied'; }, function () {
        var i = b.previousElementSibling; i.select(); try { document.execCommand('copy'); b.textContent = 'Copied'; } catch (x) {} });
      setTimeout(function () { b.textContent = 'Copy'; }, 1400);
    });
    var q = new URLSearchParams(location.search).get('url'); if (q) { convIn.value = q; draw(); }
  }

  // ── small comforts, all added here so the page text itself stays as built ──
  var toastEl, toastTimer;
  function toast(msg) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'ux-toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; void toastEl.offsetWidth; toastEl.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.classList.remove('on'); }, 2200);
  }
  $$('.agent-opt').forEach(function (b) { b.addEventListener('click', function () {
    var a = byId[b.getAttribute('data-agent')]; if (a) toast('Links and prices now use ' + a.name);
  }); });

  // the top button and the toast sit above the phone's tab bar and the buy bar
  function lift() {
    var bar = $('.tabbar'), buy = $('.ux-buybar.on');
    var h = (bar && bar.offsetHeight ? bar.offsetHeight : 0) + (buy ? buy.offsetHeight : 0);
    document.documentElement.style.setProperty('--ux-bottom', h + 'px');
  }
  var upBtn = document.createElement('button');
  upBtn.type = 'button'; upBtn.className = 'ux-top'; upBtn.setAttribute('aria-label', 'Back to top'); upBtn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  upBtn.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  document.body.appendChild(upBtn);
  function onScroll() { upBtn.classList.toggle('on', window.scrollY > 900); }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', lift);
  onScroll(); lift();

  // item page: the buy button stays in reach once it has scrolled away, and the page can be shared
  var mainBuy = $('main .btn-xl[data-wd]');
  if (mainBuy) {
    var priceEl = $('.big-price [data-cny]');
    if (priceEl && window.IntersectionObserver) {
      var bb = document.createElement('div');
      bb.className = 'ux-buybar';
      bb.innerHTML = '<span class="price" data-cny="' + priceEl.getAttribute('data-cny') + '"></span>';
      var bbLink = mainBuy.cloneNode(true); bbLink.classList.remove('btn-xl'); bb.appendChild(bbLink);
      document.body.appendChild(bb);
      new IntersectionObserver(function (es) {
        var gone = !es[0].isIntersecting && es[0].boundingClientRect.top < 0;
        bb.classList.toggle('on', gone); lift();
      }).observe(mainBuy);
      apply();
    }
    var row = mainBuy.closest('.buy-row');
    if (row) {
      var sh = document.createElement('button');
      sh.type = 'button'; sh.className = 'ux-share'; sh.setAttribute('aria-label', 'Share this item'); sh.innerHTML = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M16 7l-4-4-4 4"/><path d="M12 3v12"/></svg>';
      sh.addEventListener('click', function () {
        var u = location.origin + location.pathname, t = ($('main h1') || {}).textContent || document.title;
        if (navigator.share) { navigator.share({ title: t, url: u }).catch(function () {}); return; }
        if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { toast('Link copied'); });
      });
      row.appendChild(sh);
    }
  }

  // items you opened come back on the home page and under other items
  var RECENT = 'ux_recent', recent = [];
  try { recent = JSON.parse(store.get(RECENT) || '[]'); } catch (e) {}
  var hereId = mainBuy && mainBuy.getAttribute('data-wd');
  var isHome = !!$('main > .hero');
  if (hereId) store.set(RECENT, JSON.stringify([hereId].concat(recent.filter(function (x) { return x !== hereId; })).slice(0, 12)));
  var showIds = recent.filter(function (x) { return x !== hereId; });
  if (showIds.length && (isHome || hereId) && typeof cardHtml === 'function') {
    load().then(function () {
      var map = {}; data.forEach(function (x) { map[x.id] = x; });
      var list = showIds.map(function (id) { return map[id]; }).filter(Boolean);
      if (!list.length) return;
      var s = document.createElement('section'); s.className = 'ux-recent';
      s.innerHTML = '<div class="sec-head"><h2>Recently viewed</h2></div><div class="row-scroll">' + list.map(cardHtml).join('') + '</div>';
      var after = isHome ? $('main > #categories') : null;
      if (after) after.parentNode.insertBefore(s, after.nextSibling); else $('main').appendChild(s);
      apply(); if (typeof syncFavs === 'function') syncFavs(); watch(s); arrows(s);
    });
  }

  // listings: sort every item of the list by price, across all its pages
  var countEl = $('main .head .count'), listGrid = $$('main .grid').pop();
  if (countEl && listGrid && !$('#searchGrid') && $$('.card', listGrid).length > 1) {
    var pagerEl = $('main .pager'), original = listGrid.innerHTML, all = null, shown = 0, moreBtn = null;
    var sel = document.createElement('label'); sel.className = 'ux-sort';
    sel.innerHTML = 'Sort <select aria-label="Sort items"><option value="">Recommended</option><option value="asc">Price: low to high</option><option value="desc">Price: high to low</option></select>';
    countEl.parentNode.insertBefore(sel, countEl.nextSibling);
    var base = location.pathname.replace(/page\/\d+\/$/, '');
    var fetchAll = function () {
      if (all) return Promise.resolve(all);
      var last = 1;
      $$('a', pagerEl || document.createElement('div')).forEach(function (a) { var m = a.getAttribute('href').match(/page\/(\d+)\/$/); if (m) last = Math.max(last, +m[1]); });
      var jobs = [];
      for (var k = 1; k <= last; k++) jobs.push(fetch(k === 1 ? base : base + 'page/' + k + '/').then(function (r) { return r.text(); }));
      return Promise.all(jobs).then(function (pages) {
        var seenIds = {}; all = [];
        pages.forEach(function (html) {
          var grids = new DOMParser().parseFromString(html, 'text/html').querySelectorAll('main .grid');
          $$('.card', grids[grids.length - 1]).forEach(function (c) {
            var key = ($('a', c) || {}).getAttribute ? $('a', c).getAttribute('href') : '';
            if (!seenIds[key]) { seenIds[key] = 1; all.push(c); }
          });
        });
        return all;
      });
    };
    var cost = function (c) { var el = $('[data-cny]', c); return el ? +el.getAttribute('data-cny') : 0; };
    var drawMore = function (list) {
      var next = list.slice(shown, shown + 60);
      next.forEach(function (c) { var n = document.importNode(c, true); n.classList.remove('in'); listGrid.appendChild(n); });
      shown += next.length;
      if (moreBtn) moreBtn.hidden = shown >= list.length;
      apply(); if (typeof syncFavs === 'function') syncFavs(); watch(listGrid);
    };
    $('select', sel).addEventListener('change', function () {
      var how = this.value;
      if (moreBtn) moreBtn.hidden = true;
      if (!how) { listGrid.innerHTML = original; if (pagerEl) pagerEl.hidden = false; apply(); if (typeof syncFavs === 'function') syncFavs(); watch(listGrid); return; }
      listGrid.classList.add('ux-busy');
      fetchAll().then(function (cards) {
        var list = cards.slice().sort(function (a, b) { return how === 'asc' ? cost(a) - cost(b) : cost(b) - cost(a); });
        listGrid.innerHTML = ''; shown = 0;
        if (pagerEl) pagerEl.hidden = true;
        if (!moreBtn) {
          moreBtn = document.createElement('button'); moreBtn.type = 'button'; moreBtn.className = 'btn-ghost ux-more'; moreBtn.textContent = 'Show more';
          listGrid.parentNode.insertBefore(moreBtn, listGrid.nextSibling);
        }
        moreBtn.onclick = function () { drawMore(list); };
        drawMore(list);
        listGrid.classList.remove('ux-busy');
      }).catch(function () { listGrid.classList.remove('ux-busy'); toast('Could not sort, try again'); });
    });
  }

  // QC photos: swipe sideways for the next one, down to close
  var sx0 = 0, sy0 = 0;
  document.addEventListener('touchstart', function (e) { if (lb && e.touches.length === 1) { sx0 = e.touches[0].clientX; sy0 = e.touches[0].clientY; } }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (!lb || !e.changedTouches.length) return;
    var dx = e.changedTouches[0].clientX - sx0, dy = e.changedTouches[0].clientY - sy0;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) lbShow(lbAt + (dx < 0 ? 1 : -1));
    else if (dy > 90 && dy > Math.abs(dx)) lbClose();
  }, { passive: true });

  // rows on a computer: arrows, since a mouse gives no hint that a row scrolls
  function arrows(root) {
    if (!window.matchMedia('(hover: hover) and (min-width: 821px)').matches) return;
    $$('.row-scroll:not(.qc-row), .rail', root).forEach(function (r) {
      if (r.parentNode.classList.contains('ux-row')) return;
      var w = document.createElement('div'); w.className = 'ux-row';
      r.parentNode.insertBefore(w, r); w.appendChild(r);
      [['prev', '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>', -1], ['next', '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>', 1]].forEach(function (d) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'ux-arrow ' + d[0]; b.setAttribute('aria-label', d[0] === 'prev' ? 'Scroll back' : 'Scroll forward'); b.innerHTML = d[1];
        b.addEventListener('click', function () { r.scrollBy({ left: d[2] * r.clientWidth * .8, behavior: 'smooth' }); });
        w.appendChild(b);
      });
      var state = function () {
        w.classList.toggle('at-start', r.scrollLeft < 8);
        w.classList.toggle('at-end', r.scrollLeft + r.clientWidth > r.scrollWidth - 8);
      };
      r.addEventListener('scroll', state, { passive: true }); window.addEventListener('resize', state); state();
    });
  }
  arrows(document);

  // pages open faster: the browser fetches a link while the pointer rests on it or a finger lands on it
  if (window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) {
    var rules = document.createElement('script'); rules.type = 'speculationrules';
    rules.textContent = JSON.stringify({ prefetch: [{ source: 'document', where: { and: [{ href_matches: '/*' }, { not: { href_matches: '/api/*' } }] }, eagerness: 'moderate' }] });
    document.head.appendChild(rules);
  }
})();

// ── traffic beacon for the owner's private panel (vetereps.com/stats) ──
// Two random ids, one per browser and one per tab session, and nothing else identifying; no IP is
// stored. A heartbeat every 20 s while the tab is visible makes "now on site" real. Opt out on this
// site with ?notrack in the address (?track turns it back on).
(function () {
  function setNotrack(on) {
    try { if (on) localStorage.setItem('vr_notrack', '1'); else localStorage.removeItem('vr_notrack'); } catch (e) {}
    document.cookie = on ? 'vr_notrack=1; Path=/; Max-Age=315360000; SameSite=Lax' : 'vr_notrack=; Path=/; Max-Age=0; SameSite=Lax';
  }
  function isNotrack() {
    try { if (localStorage.getItem('vr_notrack') === '1') return true; } catch (e) {}
    return /(?:^|;\s*)vr_notrack=1(?:;|$)/.test(document.cookie);
  }
  try {
    if (/[?&]notrack\b/.test(location.search)) setNotrack(true);
    if (/[?&]track\b/.test(location.search)) setNotrack(false);
    if (isNotrack()) { setNotrack(true); return; }
  } catch (e) { return; }
  var rid = function () { return (Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 20); };
  var vid, sid, st, first;
  try {
    vid = localStorage.getItem('vr_vid'); if (!vid) { vid = rid(); localStorage.setItem('vr_vid', vid); }
    sid = sessionStorage.getItem('vr_sid'); first = !sid;
    if (!sid) { sid = rid(); st = Date.now(); sessionStorage.setItem('vr_sid', sid); sessionStorage.setItem('vr_st', String(st)); }
    else st = Number(sessionStorage.getItem('vr_st')) || Date.now();
  } catch (e) { vid = rid(); sid = rid(); st = Date.now(); first = true; }
  function send(b) {
    b.vid = vid; b.sid = sid; b.st = st;
    var s = JSON.stringify(b);
    try { if (navigator.sendBeacon && navigator.sendBeacon('/api/track', new Blob([s], { type: 'text/plain;charset=UTF-8' }))) return; } catch (e) {}
    try { fetch('/api/track', { method: 'POST', body: s, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(function () {}); } catch (e) {}
  }
  send({ t: 'hit', path: location.pathname, ref: first ? document.referrer : '' });
  function ping() { if (document.visibilityState === 'visible') send({ t: 'ping' }); }
  setInterval(ping, 20000);
  document.addEventListener('visibilitychange', ping);
  // every buy link carries data-wd (the Weidian item id), whichever agent it points at
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a[data-wd]')) send({ t: 'order', path: location.pathname }); }, true);
})();

// A W2C photo now and then fails once (its source is slow): try it again after a moment, then drop
// the tile, and the whole set when none of its photos is left.
window.qcImgErr = function (img) {
  if (!img.getAttribute('data-retry')) {
    img.setAttribute('data-retry', '1');
    setTimeout(function () { img.src = img.src + (img.src.indexOf('?') < 0 ? '?' : '&') + 'r=1'; }, 1500);
    return;
  }
  var tile = img.parentNode; tile.hidden = true; tile.style.display = 'none';
  var set = tile.parentNode && tile.parentNode.parentNode;
  if (set && set.querySelectorAll('img').length && ![].some.call(set.querySelectorAll(':scope > div > *'), function (t) { return t.style.display !== 'none'; })) set.style.display = 'none';
};

// On a computer the "Show more sets" button sits in the middle of the photos (from the left edge to the
// widest row), not of the whole page; on a phone the photos fill the width, so it stays as it is.
window.qcCenterMore = function (list, btn) {
  if (!list || !btn) return;
  if (!window.matchMedia('(min-width: 561px)').matches || btn.hidden) { btn.style.marginLeft = ''; btn.style.marginRight = ''; return; }
  var left = list.getBoundingClientRect().left, right = 0;
  [].forEach.call(list.querySelectorAll('img'), function (img) {
    var t = img.parentNode;
    if (t.style.display === 'none' || t.hidden) return;
    var r = t.getBoundingClientRect().right - left; if (r > right) right = r;
  });
  if (!right) return;
  btn.style.marginLeft = Math.max(0, (right - btn.offsetWidth) / 2) + 'px';
  btn.style.marginRight = 'auto';
};
