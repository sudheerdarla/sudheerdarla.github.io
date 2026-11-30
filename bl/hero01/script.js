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
    ['nvidia', 'NVDA', 'xyz:NVDA'], ['bitcoin', 'BTC', 'BTC'], ['gold', 'GOLD', 'xyz:GOLD'], ['apple', 'AAPL', 'xyz:AAPL'],
    ['tesla', 'TSLA', 'xyz:TSLA'], ['ethereum', 'ETH', 'ETH'], ['meta', 'META', 'xyz:META'], ['silver', 'SILVER', 'xyz:SILVER'],
    ['google', 'GOOGL', 'xyz:GOOGL'], ['solana', 'SOL', 'SOL'], ['amazon', 'AMZN', 'xyz:AMZN'], ['oil', 'OIL', 'xyz:CL'],
    ['hyperliquid', 'HYPE', 'HYPE'], ['netflix', 'NFLX', 'xyz:NFLX'], ['anthropic', 'Anthropic', null], ['openai', 'OpenAI', null]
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
  var cur = 0, side = 'long', userTouched = false, lastPx = null;

  tabsEl.innerHTML = TICKET.map(function (m, i) {
    return '<button type="button" class="tab" role="tab" aria-selected="' + (i === 0) + '" tabindex="' + (i === 0 ? 0 : -1) + '" aria-label="' + m[1] + '" data-i="' + i + '">' +
      '<img src="assets/logos/' + m[4] + '.svg" alt=""><span>' + m[2] + '</span></button>';
  }).join('');

  var paintQuote = function () {
    var m = TICKET[cur], q = quotes[m[3]];
    var pxEl = el('[data-q-px]'), chgEl = el('[data-q-chg]');
    if (!q) { pxEl.textContent = '—'; chgEl.textContent = '24h —'; chgEl.className = 'chg'; return; }
    if (lastPx !== null && q.px !== lastPx && !reduceMotion) {
      pxEl.classList.add(q.px > lastPx ? 'flash-up' : 'flash-down');
      setTimeout(function () { pxEl.classList.remove('flash-up', 'flash-down'); }, 50);
    }
    lastPx = q.px;
    pxEl.textContent = fmtPx(q.px);
    chgEl.textContent = fmtChg(q.chg) + ' 24h';
    chgEl.className = 'chg ' + (q.chg >= 0 ? 'up' : 'down');
  };

  // 24h sparkline from hourly candles
  var sparkCache = {};
  var drawSpark = function (pts) {
    var svg = el('[data-spark]'), line = el('[data-spark-line]'), area = el('[data-spark-area]');
    svg.classList.toggle('is-empty', !pts || pts.length < 2);
    if (!pts || pts.length < 2) { line.setAttribute('d', ''); area.setAttribute('d', ''); return; }
    var lo = Math.min.apply(null, pts), hi = Math.max.apply(null, pts), span = hi - lo || 1;
    var d = pts.map(function (v, i) {
      var x = (i / (pts.length - 1)) * 400, y = 58 - ((v - lo) / span) * 52;
      return (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    }).join(' ');
    line.setAttribute('d', d);
    area.setAttribute('d', d + ' L400 64 L0 64 Z');
    svg.classList.toggle('up', pts[pts.length - 1] >= pts[0]);
    svg.classList.toggle('down', pts[pts.length - 1] < pts[0]);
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

  var select = function (i, byUser) {
    cur = i; lastPx = null;
    if (byUser) userTouched = true;
    var m = TICKET[i];
    // One Tab stop for the market list; arrow keys move between markets
    tabsEl.querySelectorAll('.tab').forEach(function (b, j) { b.setAttribute('aria-selected', String(j === i)); b.tabIndex = j === i ? 0 : -1; });
    el('[data-q-logo]').src = 'assets/logos/' + m[4] + '.svg';
    el('[data-q-name]').textContent = m[1];
    el('[data-q-sub]').textContent = m[2] + ' perpetual';
    paintQuote();
    loadSpark(m[3]);
    paintCta();
  };
  tabsEl.addEventListener('click', function (e) { var b = e.target.closest('.tab'); if (b) select(+b.getAttribute('data-i'), true); });
  tabsEl.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    var n = (cur + (e.key === 'ArrowRight' ? 1 : TICKET.length - 1)) % TICKET.length;
    select(n, true);
    tabsEl.querySelectorAll('.tab')[n].focus();
  });

  // Margin, leverage, direction
  var marginEl = el('[data-margin]'), levEl = el('[data-lev]');
  var margin = function () { return parseInt(marginEl.value.replace(/[^\d]/g, ''), 10) || 0; };
  var paintCta = function () {
    el('[data-cta]').textContent = 'Join the waitlist to go ' + side + ' on ' + TICKET[cur][2];
  };
  var paintSum = function () {
    var lev = +levEl.value;
    el('[data-lev-out]').textContent = lev + '×';
    levEl.style.setProperty('--p', ((lev - 1) / 9 * 100).toFixed(1) + '%');
    el('[data-exposure]').textContent = fmtInr(margin() * lev);
    ticket.querySelectorAll('[data-preset]').forEach(function (b) { b.classList.toggle('is-on', +b.getAttribute('data-preset') === margin()); });
  };
  marginEl.addEventListener('input', function () {
    var n = margin();
    if (n > 10000000) n = 10000000;
    marginEl.value = n ? n.toLocaleString('en-IN') : '';
    userTouched = true;
    paintSum();
  });
  ticket.querySelectorAll('[data-preset]').forEach(function (b) {
    b.addEventListener('click', function () { marginEl.value = (+b.getAttribute('data-preset')).toLocaleString('en-IN'); userTouched = true; paintSum(); });
  });
  levEl.addEventListener('input', function () { userTouched = true; paintSum(); });
  ticket.querySelectorAll('[data-side]').forEach(function (b) {
    b.addEventListener('click', function () {
      side = b.getAttribute('data-side'); userTouched = true;
      ticket.querySelectorAll('[data-side]').forEach(function (o) { var on = o === b; o.classList.toggle('is-on', on); o.setAttribute('aria-checked', String(on)); });
      paintCta();
    });
  });
  ticket.addEventListener('submit', function (e) { e.preventDefault(); });

  // Until someone uses the ticket, it shows the next market every 6 seconds. It holds still while
  // the pointer is over it or focus is inside, so nothing changes under someone reading it.
  var holding = false;
  ticket.addEventListener('pointerenter', function () { holding = true; });
  ticket.addEventListener('pointerleave', function () { holding = ticket.contains(document.activeElement); });
  ticket.addEventListener('focusin', function () { holding = true; });
  ticket.addEventListener('focusout', function (e) { if (!ticket.contains(e.relatedTarget)) holding = false; });
  if (!reduceMotion) setInterval(function () { if (!userTouched && !holding && !document.hidden) select((cur + 1) % TICKET.length, false); }, 6000);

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
    track.innerHTML = STRIP.map(stripItem).join('');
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
  select(0, false);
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
