(function () {
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var API = 'https://api.hyperliquid.xyz/info';

  // Ticket markets: [key, name, ticker, Hyperliquid coin, logo]
  var TICKET = [
    ['nvda', 'NVIDIA', 'NVDA', 'xyz:NVDA', 'nvidia'],
    ['gold', 'Gold', 'GOLD', 'xyz:GOLD', 'gold'],
    ['btc', 'Bitcoin', 'BTC', 'BTC', 'bitcoin'],
    ['aapl', 'Apple', 'AAPL', 'xyz:AAPL', 'apple']
  ];
  // Strip markets: [logo, ticker, coin or null for pre-IPO]
  var STRIP = [
    ['tesla', 'TSLA', 'xyz:TSLA'], ['ethereum', 'ETH', 'ETH'], ['meta', 'META', 'xyz:META'], ['silver', 'SILVER', 'xyz:SILVER'],
    ['google', 'GOOGL', 'xyz:GOOGL'], ['solana', 'SOL', 'SOL'], ['amazon', 'AMZN', 'xyz:AMZN'], ['oil', 'OIL', 'xyz:CL'],
    ['hyperliquid', 'HYPE', 'HYPE'], ['netflix', 'NFLX', 'xyz:NFLX'], ['nvidia', 'NVDA', 'xyz:NVDA'], ['bitcoin', 'BTC', 'BTC'],
    ['gold', 'GOLD', 'xyz:GOLD'], ['apple', 'AAPL', 'xyz:AAPL'], ['anthropic', 'Anthropic', null], ['openai', 'OpenAI', null]
  ];

  var quotes = {};   // coin -> { px, chg }
  var fmtPx = function (px) {
    var d = px >= 1 ? 2 : 4;
    return '$' + px.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  };
  var fmtChg = function (c) { return (c > 0 ? '+' : c < 0 ? '−' : '') + Math.abs(c).toFixed(2) + '%'; };
  var fmtInr = function (n) { return '₹' + Math.round(n).toLocaleString('en-IN'); };
  var post = function (body) {
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  };

  // ---- Ticket ----
  var ticket = document.querySelector('[data-ticket]');
  var tabsEl = ticket.querySelector('[data-tabs]');
  var el = function (s) { return ticket.querySelector(s); };
  var cur = 0;

  tabsEl.innerHTML = TICKET.map(function (m, i) {
    return '<button type="button" class="tab" role="tab" aria-selected="' + (i === 0) + '" tabindex="' + (i === 0 ? 0 : -1) + '" aria-label="' + m[1] + '" data-i="' + i + '">' +
      m[2] + '</button>';
  }).join('');

  var paintQuote = function () {
    var m = TICKET[cur], q = quotes[m[3]];
    var pxEl = el('[data-q-px]'), chgEl = el('[data-q-chg]');
    if (!q) { pxEl.textContent = '—'; chgEl.textContent = '24h —'; chgEl.className = 'chg'; return; }
    pxEl.textContent = fmtPx(q.px);
    chgEl.textContent = fmtChg(q.chg) + ' 24h';
    chgEl.className = 'chg ' + (q.chg >= 0 ? 'up' : 'down');
  };

  // 24h sparkline from hourly candles
  var sparkCache = {};
  var drawSpark = function (pts) {
    var svg = el('[data-spark]'), line = el('[data-spark-line]');
    svg.classList.toggle('is-empty', !pts || pts.length < 2);
    if (!pts || pts.length < 2) { line.setAttribute('d', ''); return; }
    var lo = Math.min.apply(null, pts), hi = Math.max.apply(null, pts), span = hi - lo || 1;
    var d = pts.map(function (v, i) {
      var x = (i / (pts.length - 1)) * 400, y = 58 - ((v - lo) / span) * 52;
      return (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    }).join(' ');
    line.setAttribute('d', d);
    // The line takes the day's direction: green if it ended higher, red if lower
    var rising = pts[pts.length - 1] >= pts[0];
    svg.classList.toggle('up', rising);
    svg.classList.toggle('down', !rising);
  };
  var loadSpark = function (coin) {
    if (sparkCache[coin]) { drawSpark(sparkCache[coin]); return; }
    drawSpark(null);
    var now = Date.now();
    post({ type: 'candleSnapshot', req: { coin: coin, interval: '1h', startTime: now - 24 * 3600e3, endTime: now } })
      .then(function (c) {
        var pts = (c || []).map(function (k) { return parseFloat(k.c); }).filter(function (v) { return v > 0; });
        sparkCache[coin] = pts;
        if (TICKET[cur][3] === coin) drawSpark(pts);
      }).catch(function () {});
  };

  var select = function (i) {
    cur = i;
    var m = TICKET[i];
    // One Tab stop for the market list; arrow keys move between markets
    tabsEl.querySelectorAll('.tab').forEach(function (b, j) { b.setAttribute('aria-selected', String(j === i)); b.tabIndex = j === i ? 0 : -1; });
    el('[data-q-name]').textContent = m[1];
    el('[data-q-sub]').textContent = m[2] + ' perpetual';
    paintQuote();
    loadSpark(m[3]);
    paintCta();
  };
  tabsEl.addEventListener('click', function (e) { var b = e.target.closest('.tab'); if (b) select(+b.getAttribute("data-i")); });
  tabsEl.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    var n = (cur + (e.key === 'ArrowRight' ? 1 : TICKET.length - 1)) % TICKET.length;
    select(n);
    tabsEl.querySelectorAll('.tab')[n].focus();
  });

  // Amount and leverage
  var marginEl = el('[data-margin]'), levEl = el('[data-lev]');
  var margin = function () { return parseInt(marginEl.value.replace(/[^\d]/g, ''), 10) || 0; };
  var paintCta = function () {
    el('[data-cta]').textContent = 'Join the waitlist to trade ' + TICKET[cur][2];
  };
  var paintSum = function () {
    var lev = +levEl.value;
    el('[data-lev-out]').textContent = lev + '×';
    levEl.style.setProperty('--p', ((lev - 1) / 9 * 100).toFixed(1) + '%');
    el('[data-sum]').textContent = fmtInr(margin()) + ' × ' + lev + '×, settled in INR to your bank';
    el('[data-exposure]').textContent = fmtInr(margin() * lev);
  };
  marginEl.addEventListener('input', function () {
    var n = margin();
    if (n > 10000000) n = 10000000;
    marginEl.value = n ? n.toLocaleString('en-IN') : '';
    paintSum();
  });
  levEl.addEventListener('input', paintSum);
  ticket.addEventListener('submit', function (e) { e.preventDefault(); });

  // ---- Looping demo ----
  // While nobody is using the preview, a cursor shows how it works: pick a market, type rupees,
  // drag leverage, land on the result. Then it resets and plays again with another market. It
  // uses the real controls and live prices. It stops for good the first time a visitor touches
  // the preview, never runs with reduced motion, and only plays while the preview is on screen.
  var SCRIPT = [
    { tab: 1, amount: '25000', lev: 4 },   // Gold, ₹25,000, 4×
    { tab: 2, amount: '50000', lev: 3 },   // Bitcoin, ₹50,000, 3×
    { tab: 3, amount: '15000', lev: 2 }    // Apple, ₹15,000, 2×
  ];
  var cursor = document.createElement('span');
  cursor.className = 'demo-cursor';
  cursor.setAttribute('aria-hidden', 'true');
  cursor.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M5 3l13 7.2-5.6 1.6 3.4 6.6-2.6 1.4-3.4-6.6L5.6 17.6z" fill="#fff" stroke="#000" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  ticket.appendChild(cursor);
  var resultEl = el('.result');
  var demo = { stopped: reduceMotion, visible: false, running: false };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var halt = function () { if (demo.stopped) throw new Error('stopped'); };
  // Hold while the preview is off screen or the tab is hidden, without losing its place
  var ready = function () {
    return new Promise(function (r) {
      (function check() { if (demo.stopped || (demo.visible && !document.hidden)) r(); else setTimeout(check, 300); })();
    });
  };
  var at = function (x, y) { cursor.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)'; };
  var spot = function (node, fx, fy) {
    var t = ticket.getBoundingClientRect(), b = node.getBoundingClientRect();
    return [b.left - t.left + b.width * (fx == null ? 0.5 : fx), b.top - t.top + b.height * (fy == null ? 0.5 : fy)];
  };
  var moveTo = function (node, fx, fy, ms) {
    var p = spot(node, fx, fy);
    cursor.style.transitionDuration = (ms || 700) + 'ms';
    at(p[0], p[1]);
    return wait((ms || 700) + 120);
  };
  var press = function () {
    cursor.classList.add('is-press');
    return wait(160).then(function () { cursor.classList.remove('is-press'); return wait(140); });
  };
  // Every change the demo makes checks first, so nothing moves after a visitor takes over
  var setAmount = function (v) { halt(); marginEl.value = v; marginEl.dispatchEvent(new Event('input')); };
  var setLev = function (v) { halt(); levEl.value = v; levEl.dispatchEvent(new Event('input')); };
  var pick = function (i) { halt(); select(i); };
  var thumbX = function (v) { return (v - 1) / 9; };

  var play = async function (step) {
    await ready(); halt();
    // 1. Choose a market
    await moveTo(tabsEl.querySelectorAll('.tab')[step.tab]); halt();
    await press(); pick(step.tab);
    await wait(900); await ready(); halt();
    // 2. Type an amount in rupees
    await moveTo(el('.money'), 0.32, 0.5); halt();
    await press();
    el('.money').classList.add('is-demo-focus');
    setAmount('');
    for (var i = 1; i <= step.amount.length; i++) { await wait(130); halt(); setAmount(step.amount.slice(0, i)); }
    await wait(500);
    el('.money').classList.remove('is-demo-focus');
    await ready(); halt();
    // 3. Drag leverage up
    await moveTo(levEl, thumbX(+levEl.value), 0.5, 600); halt();
    cursor.classList.add('is-press');
    for (var v = +levEl.value + 1; v <= step.lev; v++) {
      halt();
      cursor.style.transitionDuration = '260ms';
      var p = spot(levEl, thumbX(v), 0.5); at(p[0], p[1]);
      await wait(280); setLev(v);
    }
    cursor.classList.remove('is-press');
    await wait(400); await ready(); halt();
    // 4. Land on the result, then rest on the button
    await moveTo(el('[data-exposure]'), 0.5, 0.9, 650); halt();
    resultEl.classList.add('is-demo-lit');
    await wait(1600); halt();
    resultEl.classList.remove('is-demo-lit');
    await moveTo(el('[data-cta]'), 0.5, 0.8, 650); halt();
    el('.btn--outline').classList.add('is-demo-hover');
    await wait(1400);
    el('.btn--outline').classList.remove('is-demo-hover');
    await wait(500); halt();
  };
  var reset = function () { pick(0); setAmount('10000'); setLev(1); };

  var run = async function () {
    if (demo.running || demo.stopped) return;
    demo.running = true;
    resultEl.setAttribute('aria-live', 'off');   // a demo should not narrate itself to screen readers
    cursor.classList.add('is-on');
    at(ticket.clientWidth * 0.62, ticket.clientHeight * 0.9);
    try {
      for (var n = 0; !demo.stopped; n = (n + 1) % SCRIPT.length) {
        await play(SCRIPT[n]);
        await wait(1200); halt();
        reset();
        await wait(1400);
      }
    } catch (e) { /* stopped */ }
    cursor.classList.remove('is-on');
    ['is-demo-lit', 'is-demo-hover', 'is-demo-focus'].forEach(function (c) { ticket.querySelectorAll('.' + c).forEach(function (n) { n.classList.remove(c); }); });
    resultEl.setAttribute('aria-live', 'polite');
    demo.running = false;
  };
  // The visitor takes over: the demo stops and leaves the preview as it is
  var takeOver = function () { demo.stopped = true; };
  ['pointerdown', 'keydown', 'focusin', 'wheel'].forEach(function (t) { ticket.addEventListener(t, function (e) { if (e.isTrusted) takeOver(); }, { passive: true }); });
  if (!demo.stopped) {
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { demo.visible = es[0].isIntersecting; }, { threshold: 0.6 }).observe(ticket);
    } else { demo.visible = true; }
    setTimeout(run, 2200);
  }

  // ---- Live strip ----
  var track = document.querySelector('[data-strip]');
  var stripItem = function (m) {
    var q = m[2] && quotes[m[2]];
    var tail = !m[2] ? '<span class="soon">Pre-IPO · soon</span>'
      : q ? '<span class="px">' + fmtPx(q.px) + '</span><span class="' + (q.chg >= 0 ? 'up' : 'down') + '">' + fmtChg(q.chg) + '</span>'
      : '<span class="px">—</span>';
    return '<li><img src="assets/logos/' + m[0] + '.svg" alt=""><b>' + m[1] + '</b>' + tail + '</li>';
  };
  var paintStrip = function () {
    var once = STRIP.map(stripItem).join('');
    // Two copies make the loop seamless; the second is hidden from screen readers. With reduced
    // motion the strip is still, so one copy is enough.
    track.innerHTML = reduceMotion ? once : once + once.replace(/<li>/g, '<li aria-hidden="true">');
  };

  // ---- Prices: every 15 seconds while the tab is visible ----
  var live = document.querySelector('[data-live]');
  var load = function (dex) {
    return post(dex ? { type: 'metaAndAssetCtxs', dex: dex } : { type: 'metaAndAssetCtxs' }).then(function (d) {
      d[0].universe.forEach(function (a, i) {
        var c = d[1][i], px = parseFloat(c.markPx), prev = parseFloat(c.prevDayPx);
        if (px > 0) quotes[a.name] = { px: px, chg: prev > 0 ? (px / prev - 1) * 100 : 0 };
      });
    });
  };
  var refresh = function () {
    if (document.hidden) return;
    Promise.allSettled([load(''), load('xyz')]).then(function (r) {
      var ok = r.some(function (x) { return x.status === 'fulfilled'; });
      live.classList.toggle('is-live', ok);
      live.querySelector('[data-live-text]').textContent = ok ? 'Live prices' : 'Prices unavailable';
      paintQuote();
      paintStrip();
    });
  };
  paintStrip();
  paintSum();
  select(0);
  refresh();
  setInterval(refresh, 15000);
  document.addEventListener('visibilitychange', refresh);

  // ---- Waitlist pop-up ----
  var dialog = document.getElementById('join');
  var form = dialog.querySelector('[data-signup]');
  var input = form.querySelector('input');
  var msg = form.querySelector('[data-msg]');
  var open = function () {
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    msg.hidden = true; msg.textContent = ''; form.classList.remove('is-invalid');
    input.focus();
  };
  var close = function () { if (typeof dialog.close === 'function') dialog.close(); else dialog.removeAttribute('open'); };
  document.querySelectorAll('[data-join]').forEach(function (b) { b.addEventListener('click', open); });
  dialog.querySelector('[data-close]').addEventListener('click', close);
  dialog.addEventListener('click', function (e) { if (e.target === dialog) close(); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var ok = input.value.trim() !== '' && input.checkValidity();
    form.classList.toggle('is-invalid', !ok);
    msg.hidden = false;
    msg.textContent = ok ? 'You’re on the list. We’ll email you when access opens.' : 'Enter a valid email address.';
    if (ok) form.reset();
  });
})();
