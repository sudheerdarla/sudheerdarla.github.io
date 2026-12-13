/* BharatLiquid · iOS beginner app prototype (mapp00)
   Simulated prices, balances and accounts. Nothing leaves the browser. */
(() => {
'use strict';

/* ---------------- Utilities ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ic = (id, cls = '') => `<svg class="i ${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const inr0 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rs = (v, d) => { const a = Math.abs(v); const f = d === 2 || (d == null && a < 10000) ? inr2 : inr0; return (v < 0 ? '−' : '') + '₹' + f.format(a); };
const rsS = v => (v >= 0 ? '+' : '−') + '₹' + (Math.abs(v) < 1000 ? inr2 : inr0).format(Math.abs(v));
const pctS = v => (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(2) + '%';
const cls = v => (v > 0 ? 'up' : v < 0 ? 'down' : '');
const chg = v => `<span class="chg ${cls(v)}">${ic(v >= 0 ? 'up' : 'down')}${Math.abs(v * 100).toFixed(2)}%</span>`;
const now = () => Date.now();
const ago = t => { const s = (now() - t) / 1000; if (s < 60) return 'Just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago'; if (s < 86400) return Math.floor(s / 3600) + ' h ago'; return new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); };
function rng(seed) { let s = 0; for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const gauss = r => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

/* ---------------- Markets ---------------- */
const MK = [
  { s: 'BTC', n: 'Bitcoin', px: 7950000, vol: .03, today: .011, k: 'crypto', mono: 'BTC', mood: 62, maxLev: 10, about: 'The first and largest cryptocurrency. Trades every hour of every day.' },
  { s: 'ETH', n: 'Ethereum', px: 295000, vol: .04, today: .022, k: 'crypto', mono: 'ETH', mood: 58, maxLev: 10, about: 'The network most apps and tokens run on. Moves more than Bitcoin, in both directions.' },
  { s: 'SOL', n: 'Solana', px: 15200, vol: .05, today: -.016, k: 'crypto', mono: 'SOL', mood: 47, maxLev: 5, about: 'A fast, low-fee crypto network. Bigger daily swings than Bitcoin.' },
  { s: 'HYPE', n: 'Hyperliquid', px: 3420, vol: .06, today: .028, k: 'crypto', mono: 'HYPE', mood: 66, maxLev: 5, about: 'The token of the exchange network BharatLiquid prices from. Very volatile.' },
  { s: 'NVDA', n: 'NVIDIA', px: 15840, vol: .03, today: .014, k: 'stocks', mono: 'NVDA', mood: 64, maxLev: 5, about: 'The chip maker behind most AI computing. Earnings days move it sharply.' },
  { s: 'TSLA', n: 'Tesla', px: 29900, vol: .04, today: -.038, k: 'stocks', mono: 'TSLA', mood: 41, maxLev: 5, about: 'Electric cars, batteries and robots. One of the most traded US stocks.' },
  { s: 'AAPL', n: 'Apple', px: 19650, vol: .015, today: .005, k: 'stocks', mono: 'AAPL', mood: 55, maxLev: 5, about: 'The iPhone maker. A steadier US stock, good for a first trade.' },
  { s: 'US100', n: 'US Tech 100', px: 2015000, vol: .012, today: .007, k: 'index', mono: '100', mood: 57, maxLev: 10, about: 'The 100 biggest US tech companies in one number. Like trading the whole sector.' },
  { s: 'US500', n: 'US 500', px: 578000, vol: .009, today: .004, k: 'index', mono: '500', mood: 56, maxLev: 10, about: 'The 500 largest US companies. The calmest market here.' },
  { s: 'GOLD', n: 'Gold', px: 7850, vol: .01, today: .009, k: 'metal', mono: 'Au', unit: 'per gram', mood: 61, maxLev: 10, about: 'Priced per gram in rupees. Often rises when markets are nervous.' },
  { s: 'SILVER', n: 'Silver', px: 96.4, vol: .018, today: -.004, k: 'metal', mono: 'Ag', unit: 'per gram', mood: 52, maxLev: 10, about: 'Priced per gram in rupees. Moves with gold, but swings more.' },
];
const MAP = Object.fromEntries(MK.map(m => [m.s, m]));
MK.forEach(m => { m.open = m.px / (1 + m.today); });
const KIND = { crypto: 'Crypto', stocks: 'US stock', index: 'Index', metal: 'Metal' };
const HOURS = { crypto: 'Open 24/7', stocks: 'Open 24/7 · US hours 7 PM–1:30 AM', index: 'Open 24/7 · US hours 7 PM–1:30 AM', metal: 'Open 24/7' };
const dayChg = m => m.px / m.open - 1;
const logo = (m, big) => `<span class="mk-logo ${big ? 'mk-logo--lg' : ''}" aria-hidden="true">${esc(m.mono)}</span>`;

/* ---------------- State ---------------- */
const KEY = 'blm-state-v1';
const fresh = () => ({
  onboarded: false, mode: 'practice', level: 'simple', exp: 'new', interests: ['crypto', 'stocks'],
  bal: { practice: 100000, real: 0 }, kyc: false, pos: [], orders: [], hist: [],
  watch: ['BTC', 'NVDA', 'GOLD', 'US500'], hide: false, follows: [], alerts: [], rules: {},
  invited: 0, credit: 0, notifsSeen: false, theme: 'system', seq: 1,
});
let S;
try { S = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = fresh(); }
let saveT;
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }, 120); };

/* ---------------- Theme & device ---------------- */
function applyTheme() {
  const t = S.theme === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : S.theme;
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('blm-theme', S.theme); } catch (e) {}
  $$('.logo-img').forEach(img => { img.src = t === 'dark' ? 'assets/logo-light.svg' : 'assets/logo-dark.svg'; });
  $('meta[name="theme-color"]').content = t === 'dark' ? '#000000' : '#ffffff';
  const sb = $('[data-stage="theme"]');
  if (sb) sb.innerHTML = t === 'dark' ? `${ic('sun')}<span>Light mode</span>` : `${ic('moon')}<span>Dark mode</span>`;
}
function fit() {
  const d = $('#device'); if (innerWidth <= 560) { d.style.removeProperty('--s'); return; }
  d.style.setProperty('--s', Math.min(1, (innerHeight - 40) / 876).toFixed(4));
}
addEventListener('resize', fit);
function clock() { const d = new Date(); $('#clock').textContent = `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`; }

/* ---------------- Trading engine ---------------- */
const pnl = p => p.amt * p.lev * (MAP[p.sym].px / p.entry - 1) * p.dir - p.fee;
const modePos = () => S.pos.filter(p => p.mode === S.mode);
const value = (mode = S.mode) => S.bal[mode] + S.pos.filter(p => p.mode === mode).reduce((a, p) => a + p.amt + pnl(p), 0);
const startOfDay = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return +d; };
const todayPnl = (mode = S.mode) => S.pos.filter(p => p.mode === mode).reduce((a, p) => a + pnl(p), 0) + S.hist.filter(h => h.mode === mode && h.t >= startOfDay()).reduce((a, h) => a + h.pnl, 0);
const dirWord = (d, lvl = S.level) => lvl === 'pro' ? (d > 0 ? 'Long' : 'Short') : (d > 0 ? 'Up' : 'Down');

function openPos(o) {
  const m = MAP[o.sym]; const fee = +(o.amt * o.lev * .0005).toFixed(2);
  if (o.amt > S.bal[S.mode]) return null;
  S.bal[S.mode] -= o.amt;
  const p = { id: S.seq++, sym: o.sym, dir: o.dir, amt: o.amt, lev: o.lev, entry: o.at || m.px, sl: o.sl || 0, tp: o.tp || 0, fee, mode: S.mode, t: now(), src: o.src || 'you' };
  S.pos.unshift(p); save(); return p;
}
function closePos(id, reason = 'You closed it') {
  const i = S.pos.findIndex(p => p.id === id); if (i < 0) return;
  const p = S.pos[i]; const r = pnl(p);
  S.bal[p.mode] += Math.max(0, p.amt + r);
  S.hist.unshift({ id: p.id, sym: p.sym, dir: p.dir, amt: p.amt, lev: p.lev, pnl: r, reason, t: now(), mode: p.mode });
  S.hist = S.hist.slice(0, 40);
  S.pos.splice(i, 1); save(); return r;
}

/* ---------------- Chart series ---------------- */
const RANGES = { '1H': { n: 60, span: 3600e3 }, '1D': { n: 96, span: 864e5 }, '1W': { n: 84, span: 6048e5 }, '1M': { n: 90, span: 2592e6 }, '1Y': { n: 104, span: 31536e6 } };
const SER = {};
function series(sym, r) {
  const k = sym + r; const m = MAP[sym];
  if (!SER[k]) {
    const R = RANGES[r], rand = rng(k), drift = { '1H': .003, '1D': m.today, '1W': m.today * 2.4, '1M': m.today * 4 + .02, '1Y': .18 }[r];
    const sd = m.vol * ({ '1H': .05, '1D': .12, '1W': .3, '1M': .55, '1Y': 1.6 }[r]) / Math.sqrt(R.n) * 2.2;
    let w = [0], dv = 0; for (let i = 1; i < R.n; i++) { dv = dv * .55 + gauss(rand) * sd * .7; w.push(w[i - 1] + dv); }
    const end = w[R.n - 1]; w = w.map((v, i) => v - end * i / (R.n - 1)); // pin end to zero
    const start = r === '1D' ? m.open : m.px / (1 + drift);
    SER[k] = w.map((v, i) => { const base = start + (m.px - start) * (i / (R.n - 1)); return base * (1 + v); });
    SER[k][R.n - 1] = m.px;
  }
  return SER[k];
}
function pushSeries(sym) {
  Object.keys(RANGES).forEach(r => { const s = SER[sym + r]; if (!s) return; if (r === '1H') { s.shift(); s.push(MAP[sym].px); } else s[s.length - 1] = MAP[sym].px; });
}
function pfSeries(mode) {
  const v = value(mode), rand = rng('pf' + mode + S.hist.length), n = 60;
  const base = mode === 'practice' ? 100000 : Math.max(v - todayPnl(mode), 1);
  let w = [0], dv = 0; for (let i = 1; i < n; i++) { dv = dv * .7 + gauss(rand) * .0005; w.push(w[i - 1] + dv); }
  const end = w[n - 1]; return w.map((x, i) => { const b = base + (v - base) * i / (n - 1); return b * (1 + x - end * i / (n - 1)); });
}

const CH = new Map(); // chart element id -> {series, fmt, onScrub}
let chartN = 0;
function chartHTML(ser, h = 220, opts = {}) {
  const id = 'ch' + (++chartN); CH.set(id, { ser, opts });
  return `<div class="chart" id="${id}" style="height:${h}px" data-chart>${chartInner(ser, opts)}</div>`;
}
function chartInner(ser, opts = {}) {
  const W = 393, H = 100, pad = 6;
  const mn = Math.min(...ser), mx = Math.max(...ser), span = mx - mn || 1;
  const x = i => i / (ser.length - 1) * W, y = v => pad + (1 - (v - mn) / span) * (H - pad * 2);
  const d = ser.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(2)).join('');
  const base = opts.base != null ? y(clamp(opts.base, mn, mx)) : null;
  const last = ser[ser.length - 1];
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="chartFade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".1"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
    ${base != null ? `<line class="chart__base" x1="0" x2="${W}" y1="${base}" y2="${base}" vector-effect="non-scaling-stroke"/>` : ''}
    <path class="chart__area" d="${d}L${W} ${H}L0 ${H}Z"/>
    <path class="chart__line" d="${d}" vector-effect="non-scaling-stroke"/>
  </svg>
  <span class="chart-dot" style="position:absolute;left:100%;top:${(y(last) / H * 100).toFixed(2)}%;translate:-50% -50%;width:10px;height:10px;border-radius:50%;background:var(--label);box-shadow:0 0 0 3px var(--bg-grouped)"></span>
  <span class="chart-scrub" style="position:absolute;top:0;bottom:0;width:1px;background:var(--label-3);display:none"></span>`;
}
function refreshChart(id, ser) { const el = document.getElementById(id); if (!el) return; const c = CH.get(id); if (!c) return; c.ser = ser; if (!el.dataset.scrubbing) el.innerHTML = chartInner(ser, c.opts); }

/* ---------------- Rendering helpers ---------------- */
const row = ({ act = '', ico, icoSoft, t, s, end, chev = true, cls: c = '', tag = 'button', extra = '' }) => `
  <${tag} ${tag === 'button' ? 'type="button"' : ''} class="row ${ico ? 'row--ico' : ''} ${c}" ${act ? `data-act="${act}"` : ''} ${extra}>
    ${ico ? `<span class="row__ico ${icoSoft ? 'row__ico--soft' : ''}">${ic(ico)}</span>` : ''}
    <span class="row__main"><span class="row__t">${t}</span>${s ? `<span class="row__s">${s}</span>` : ''}</span>
    ${end != null ? `<span class="row__end">${end}</span>` : ''}
    ${chev ? ic('chev', 'row__chev') : ''}
  </${tag}>`;
const mkRow = m => `
  <button type="button" class="row row--mk" data-act="open-mk" data-arg="${m.s}">
    ${logo(m)}
    <span class="row__main"><span class="row__t">${m.n}</span><span class="row__s">${KIND[m.k]}${m.unit ? ' · ' + m.unit : ''}</span></span>
    <span class="row__end"><span class="row__t num" data-px="${m.s}">${rs(m.px)}</span><span class="row__s" data-chg="${m.s}">${chg(dayChg(m))}</span></span>
  </button>`;
const posRow = p => { const m = MAP[p.sym]; return `
  <button type="button" class="row row--mk" data-act="pos" data-arg="${p.id}">
    ${logo(m)}
    <span class="row__main"><span class="row__t">${m.n}</span><span class="row__s"><span class="dir">${ic(p.dir > 0 ? 'up' : 'down')}${dirWord(p.dir)}</span> · ${rs(p.amt, 0)} × ${p.lev}</span></span>
    <span class="row__end"><span class="pos-pnl ${cls(pnl(p))}" data-pnl="${p.id}">${rsS(pnl(p))}</span><span class="row__s" data-pnlp="${p.id}">${pctS(pnl(p) / p.amt)}</span></span>
  </button>`; };
const segHTML = (name, opts, cur, lg) => `<div class="seg ${lg ? 'seg--lg' : ''}" role="group">${opts.map(([v, l]) => `<button type="button" data-act="${name}" data-arg="${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;
const modeSeg = () => segHTML('mode', [['practice', 'Practice'], ['real', 'Real money']], S.mode);

/* ---------------- Views ---------------- */
const TABS = [
  ['home', 'Home', 'home'], ['markets', 'Markets', 'markets'], ['portfolio', 'Portfolio', 'pie'], ['discover', 'Discover', 'compass'], ['account', 'Account', 'person'],
];
let curTab = 'home';
const stack = []; // pushed pages
let mkFilter = 'all', mkQuery = '';
const DV = {}; // detail view state per sym (range)

const EVENTS = [
  { id: 'nvda', sym: 'NVDA', h: 'NVIDIA reports earnings', when: 'Tonight · 2:30 AM', up: 64, note: 'Usually moves ±8% overnight' },
  { id: 'fed', sym: 'GOLD', h: 'US Fed rate decision', when: 'Thu · 12:30 AM', up: 55, note: 'Gold usually moves ±1.5%' },
  { id: 'btc', sym: 'BTC', h: 'Bitcoin weekly close', when: 'Sun · 5:30 AM', up: 58, note: 'Weekend moves are often bigger' },
];
const TRADERS = [
  { id: 'owl', n: 'Quiet Owl', r: .184, trust: 92, win: 68, style: 'Bitcoin and gold, holds for days', seed: 3 },
  { id: 'macro', n: 'Mumbai Macro', r: .112, trust: 88, win: 61, style: 'US indices around big news', seed: 7 },
  { id: 'steady', n: 'Slow & Steady', r: .069, trust: 95, win: 74, style: 'Low multiplier, tight safety stops', seed: 11 },
  { id: 'night', n: 'Night Shift', r: .241, trust: 71, win: 55, style: 'US stocks after 7 PM, fast trades', seed: 5 },
];
const traderAv = t => { const r = rng(t.id); const c = [0, 1, 2].map(() => [10 + r() * 22, 10 + r() * 22, 6 + r() * 10]); return `<span class="trader-av" aria-hidden="true"><svg viewBox="0 0 42 42">${c.map(([x, y, rr], i) => `<circle cx="${x}" cy="${y}" r="${rr}" fill="currentColor" opacity="${[.9, .45, .2][i]}"/>`).join('')}</svg></span>`; };
const LEARN = [
  { id: 'updown', ico: 'swap', t: 'Up or Down', s: 'How a trade works', },
  { id: 'mult', ico: 'bolt', t: 'Multiplier', s: 'Bigger moves, both ways' },
  { id: 'stop', ico: 'shield', t: 'Safety stop', s: 'Cap what you can lose' },
  { id: 'funding', ico: 'clock', t: 'Hourly funding', s: 'The small holding fee' },
];

function viewHome() {
  const v = value(), tp = todayPnl(), base = v - tp, open = modePos();
  const hidden = S.hide; const vStr = rs(v, 2); const [whole, dec] = vStr.split('.');
  const watch = S.watch.map(s => MAP[s]).filter(Boolean);
  return {
    title: 'Home',
    navL: `<button type="button" class="avatar-btn" data-act="tab" data-arg="account" aria-label="Account">A</button>`,
    navR: `<button type="button" class="nav-btn" data-act="search" aria-label="Search markets">${ic('search')}</button><button type="button" class="nav-btn" data-act="sheet" data-arg="notifs" aria-label="Notifications">${ic('bell')}</button>`,
    body: `
    <div class="home-hero">
      ${modeSeg()}
      <div class="bal-label">${S.mode === 'practice' ? 'Practice balance' : 'Your balance'}<button type="button" data-act="hide" aria-label="${hidden ? 'Show' : 'Hide'} balance">${ic(hidden ? 'eye' : 'eye', 'i--sm')}</button></div>
      <div class="bal" data-val>${hidden ? '₹ • • • • •' : `${whole}<small>.${dec}</small>`}</div>
      <div class="bal-sub ${cls(tp)}" data-today>${hidden ? '&nbsp;' : (S.mode === 'real' && v === 0 ? '<span class="muted">Add money with UPI to start</span>' : `${rsS(tp)} (${pctS(base ? tp / base : 0)}) today`)}</div>
    </div>
    <div class="actions">
      <button type="button" class="action" data-act="sheet" data-arg="add"><span class="action__c">${ic('plus')}</span>Add money</button>
      <button type="button" class="action" data-act="sheet" data-arg="withdraw"><span class="action__c">${ic('withdraw')}</span>Withdraw</button>
      <button type="button" class="action" data-act="tab" data-arg="markets"><span class="action__c">${ic('swap')}</span>Trade</button>
      <button type="button" class="action" data-act="sheet" data-arg="invite"><span class="action__c">${ic('gift')}</span>Invite</button>
    </div>
    ${open.length ? `
    <div class="section">
      <div class="section__head"><h2 class="section__title">Your trades</h2><button type="button" class="section__link" data-act="tab" data-arg="portfolio">See all${ic('chev')}</button></div>
      <div class="list">${open.slice(0, 3).map(posRow).join('')}</div>
    </div>` : `
    <div class="section">
      <div class="first-trade">
        <span class="first-trade__art">${ic('markets')}</span>
        <h3>${S.mode === 'practice' ? 'Make your first trade' : 'Ready for a real trade?'}</h3>
        <p>${S.mode === 'practice' ? 'Pick Bitcoin, choose Up or Down, put in ₹1,000 of practice money. Takes 20 seconds.' : 'Start small. A safety stop is on for every trade, so you always know your worst case.'}</p>
        <button type="button" class="btn" data-act="trade" data-arg="BTC" data-dir="1">Try Bitcoin ${ic('chev')}</button>
      </div>
    </div>`}
    <div class="section">
      <div class="section__head"><h2 class="section__title">Watchlist</h2><button type="button" class="section__link" data-act="tab" data-arg="markets">All markets${ic('chev')}</button></div>
      <div class="list">${watch.length ? watch.map(mkRow).join('') : `<div class="empty">${ic('star')}<h4>Nothing here yet</h4><p>Tap the star on any market to keep it here.</p></div>`}</div>
    </div>
    <div class="section">
      <div class="section__head"><h2 class="section__title">Pick your side</h2></div>
      <div class="hscroll">${EVENTS.map(eventCard).join('')}</div>
    </div>
    <p class="fine">${S.mode === 'practice' ? 'Practice money is not real and can’t be withdrawn. ' : ''}Prices are simulated in this prototype. Trading with a multiplier can lose your full amount.</p>`,
  };
}
const eventCard = e => { const m = MAP[e.sym]; return `
  <div class="event-card">
    <div class="event-card__top">${logo(m)}<div><h4>${e.h}</h4><div class="row__s">${e.when} · ${e.note}</div></div></div>
    <div class="odds"><span style="width:${e.up}%"></span></div>
    <div class="odds-l"><span>${e.up}% think Up</span><span>${100 - e.up}% Down</span></div>
    <div class="duo"><button type="button" class="btn btn--line" data-act="trade" data-arg="${e.sym}" data-dir="-1">${ic('down')}Down</button><button type="button" class="btn btn--ink" data-act="trade" data-arg="${e.sym}" data-dir="1">${ic('up')}Up</button></div>
  </div>`; };

function viewMarkets() {
  const q = mkQuery.trim().toLowerCase();
  const list = MK.filter(m => (mkFilter === 'all' || (mkFilter === 'watch' ? S.watch.includes(m.s) : m.k === mkFilter)) && (!q || m.n.toLowerCase().includes(q) || m.s.toLowerCase().includes(q)));
  return {
    title: 'Markets', large: true,
    body: `
    <label class="searchbar">${ic('search')}<input id="mkSearch" type="search" placeholder="Bitcoin, gold, Tesla…" value="${esc(mkQuery)}" autocomplete="off" aria-label="Search markets"></label>
    <div class="markets-chips"><div class="chips">${[['all', 'All'], ['watch', 'Watchlist'], ['crypto', 'Crypto'], ['stocks', 'US stocks'], ['index', 'Indices'], ['metal', 'Gold & silver']].map(([k, l]) => `<button type="button" class="chip" data-act="filter" data-arg="${k}" aria-pressed="${k === mkFilter}">${l}</button>`).join('')}</div></div>
    <div class="section" id="mkList">${mkListHTML(list, q)}</div>
    <p class="fine">Every market is a rupee contract that follows the real price. You never need dollars or a crypto wallet.</p>`,
  };
}
const mkListHTML = (list, q) => list.length ? `<div class="list">${list.map(mkRow).join('')}</div>` : `<div class="list"><div class="empty">${ic('search')}<h4>No match for “${esc(q)}”</h4><p>Try Bitcoin, gold, NVIDIA or US 500.</p></div></div>`;

function viewPortfolio() {
  const v = value(), tp = todayPnl(), open = modePos(), invested = open.reduce((a, p) => a + p.amt, 0), openP = open.reduce((a, p) => a + pnl(p), 0);
  const orders = S.orders.filter(o => o.mode === S.mode), hist = S.hist.filter(h => h.mode === S.mode);
  return {
    title: 'Portfolio', large: true,
    body: `
    <div class="pf-hero">
      ${modeSeg()}
      <div class="row__s" style="margin:0 0 2px">Total value</div>
      <div class="pf-val" data-val2>${S.hide ? '₹ • • • • •' : rs(v, 2)}</div>
      <div class="mk-sub ${cls(tp)}" data-today2>${rsS(tp)} today</div>
    </div>
    ${chartHTML(pfSeries(S.mode), 120)}
    <div class="stats">
      <div><span>In trades</span><strong>${rs(invested, 0)}</strong></div>
      <div><span>Open P&amp;L</span><strong class="${cls(openP)}" data-openp>${rsS(openP)}</strong></div>
      <div><span>Free cash</span><strong>${rs(S.bal[S.mode], 0)}</strong></div>
    </div>
    <div class="section">
      <div class="section__head"><h2 class="section__title">Open trades</h2><span class="section__link">${open.length}</span></div>
      <div class="list">${open.length ? open.map(posRow).join('') : `<div class="empty">${ic('markets')}<h4>No open trades</h4><p>Your trades show up here with live profit and loss.</p><div style="margin-top:14px"><button type="button" class="btn btn--ink btn--sm" data-act="tab" data-arg="markets">Browse markets</button></div></div>`}</div>
    </div>
    ${orders.length ? `<div class="section"><div class="section__head"><h2 class="section__title">Waiting orders</h2></div><div class="list">${orders.map(o => row({ act: 'cancel-order', ico: 'clock', icoSoft: true, t: `${MAP[o.sym].n} ${dirWord(o.dir)} at ${rs(o.limit)}`, s: `${rs(o.amt, 0)} × ${o.lev} · tap to cancel`, chev: false, extra: `data-arg="${o.id}"` })).join('')}</div></div>` : ''}
    <div class="section">
      <div class="section__head"><h2 class="section__title">History</h2></div>
      <div class="list">${hist.length ? hist.slice(0, 8).map(h => `
        <div class="row row--mk">${logo(MAP[h.sym])}<span class="row__main"><span class="row__t">${MAP[h.sym].n} ${dirWord(h.dir)}</span><span class="row__s">${h.reason} · ${ago(h.t)}</span></span><span class="row__end"><span class="pos-pnl ${cls(h.pnl)}">${rsS(h.pnl)}</span><span class="row__s">${rs(h.amt, 0)} × ${h.lev}</span></span></div>`).join('') : `<div class="empty"><h4>Closed trades appear here</h4><p>With the profit or loss and why each one closed.</p></div>`}</div>
    </div>
    <div class="group-label">Reports</div>
    <div class="section"><div class="list">
      ${row({ act: 'sheet', ico: 'doc', t: 'Tax report', s: 'FY 2026–27 · ready for your CA', extra: 'data-arg="tax"' })}
      ${row({ act: 'toast', ico: 'withdraw', t: 'Download statement', s: 'PDF of every trade and payment', extra: 'data-arg="Statement saved to Files"' })}
    </div></div>`,
  };
}

function viewDiscover() {
  return {
    title: 'Discover', large: true,
    body: `
    <button type="button" class="ask" data-act="sheet" data-arg="ai">${ic('sparkle')}<span>Ask about any market…</span></button>
    <div class="section">
      <div class="section__head"><h2 class="section__title">Pick your side</h2></div>
      <div class="hscroll">${EVENTS.map(eventCard).join('')}</div>
    </div>
    <div class="section">
      <div class="section__head"><h2 class="section__title">Copy top traders</h2></div>
      <div class="list">${TRADERS.map(t => `
        <button type="button" class="row row--mk" data-act="sheet" data-arg="copy" data-id="${t.id}">
          ${traderAv(t)}
          <span class="row__main"><span class="row__t">${t.n}</span><span class="row__s"><span class="score">${ic('shield')}Trust ${t.trust}</span> · ${S.follows.includes(t.id) ? 'Copying' : t.style}</span></span>
          <span class="row__end"><span class="row__t up">+${(t.r * 100).toFixed(1)}%</span><span class="row__s">30 days</span></span>
        </button>`).join('')}</div>
      <p class="group-note">Ranked by steady results, not just the biggest wins. Copying always uses your own safety stop.</p>
    </div>
    <div class="section">
      <div class="section__head"><h2 class="section__title">Learn in a minute</h2></div>
      <div class="learn">${LEARN.map(l => `<button type="button" data-act="sheet" data-arg="learn" data-id="${l.id}">${ic(l.ico)}<span><strong>${l.t}</strong><span>${l.s}</span></span></button>`).join('')}</div>
    </div>`,
  };
}

function viewAccount() {
  const fol = S.follows.length;
  return {
    title: 'Account', large: true,
    body: `
    <div class="profile">
      <div class="profile__av">A</div>
      <h2>Aarav</h2>
      <span class="verified">${S.kyc ? `${ic('shield')}Verified · bank linked` : `${ic('info')}Verify to trade real money`}</span>
    </div>
    ${S.kyc ? '' : `<div class="section"><button type="button" class="btn btn--ink" data-act="sheet" data-arg="kyc">${ic('shield')}Verify in 2 minutes</button></div>`}
    <div class="group-label">Money</div>
    <div class="section"><div class="list">
      ${row({ act: 'sheet', ico: 'plus', t: 'Add money', s: 'UPI or net banking', extra: 'data-arg="add"' })}
      ${row({ act: 'sheet', ico: 'withdraw', t: 'Withdraw', s: 'To your bank, usually in 30 min', extra: 'data-arg="withdraw"' })}
      ${row({ act: 'toast', ico: 'bank', t: 'Bank account', end: `<span class="row__val">${S.kyc ? 'HDFC ••4821' : 'Not linked'}</span>`, extra: `data-arg="${S.kyc ? 'Money only moves to and from this account' : 'Verify first to link a bank'}"` })}
    </div></div>
    <div class="group-label">Trading</div>
    <div class="section"><div class="list">
      <div class="row row--ico"><span class="row__ico">${ic('target')}</span><span class="row__main"><span class="row__t">Trading view</span></span>${segHTML('level', [['simple', 'Simple'], ['pro', 'Pro']], S.level)}</div>
      ${row({ act: 'sheet', ico: 'bell', t: 'Price alerts', end: `<span class="row__val">${S.alerts.filter(a => !a.fired).length || ''}</span>`, extra: 'data-arg="alerts"' })}
      ${row({ act: 'sheet', ico: 'repeat', t: 'Automations', s: 'Rules that act for you', extra: 'data-arg="auto"' })}
      ${row({ act: 'tab', ico: 'users', t: 'Copy trading', end: `<span class="row__val">${fol ? fol + ' following' : ''}</span>`, extra: 'data-arg="discover"' })}
    </div></div>
    <p class="group-note" style="margin:-20px 20px 28px">${S.level === 'pro' ? 'Pro shows Long/Short, limit orders, multipliers up to the market maximum and liquidation prices.' : 'Simple keeps trades to Up or Down with a safety stop. Switch to Pro for limit orders and higher multipliers.'}</p>
    <div class="group-label">Rewards</div>
    <div class="section"><div class="list">
      ${row({ act: 'sheet', ico: 'gift', t: 'Invite friends', s: 'You both get ₹100 after their first trade', end: S.credit ? `<span class="row__val">${rs(S.credit, 0)}</span>` : null, extra: 'data-arg="invite"' })}
    </div></div>
    <div class="group-label">App</div>
    <div class="section"><div class="list">
      <div class="row row--ico"><span class="row__ico">${ic('moon')}</span><span class="row__main"><span class="row__t">Appearance</span></span>${segHTML('theme', [['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']], S.theme)}</div>
      ${row({ act: 'sheet', ico: 'book', t: 'Learn the basics', extra: 'data-arg="learn" data-id="updown"' })}
      ${row({ act: 'sheet', ico: 'info', t: 'Risks, in plain words', extra: 'data-arg="learn" data-id="risk"' })}
      ${row({ act: 'toast', ico: 'question', t: 'Help & chat', s: 'Replies in Hindi or English', extra: 'data-arg="Support opens in the app on launch"' })}
    </div></div>
    <div class="section"><div class="list">
      ${row({ act: 'reset', ico: 'logout', icoSoft: true, t: '<span class="down">Restart demo</span>', chev: false })}
    </div></div>
    <p class="fine">BharatLiquid prototype · simulated data · not investment advice.<br>Perpetuals are INR-settled contracts, not ownership of the asset.</p>`,
  };
}

function viewMarket(sym) {
  const m = MAP[sym]; const r = DV[sym] || '1D'; const ser = series(sym, r);
  const ch = ser[ser.length - 1] / ser[0] - 1;
  const mine = S.pos.filter(p => p.sym === sym && p.mode === S.mode);
  const lo = Math.min(...series(sym, '1D')), hi = Math.max(...series(sym, '1D'));
  const watched = S.watch.includes(sym);
  const fund = ((m.mood - 50) / 50 * .0012 + .0001);
  return {
    title: m.n, hero: true, footer: true,
    back: stack.length > 1 ? 'Back' : TABS.find(t => t[0] === curTab)[1],
    navR: `<button type="button" class="nav-btn" data-act="watch" data-arg="${sym}" aria-label="${watched ? 'Remove from' : 'Add to'} watchlist" aria-pressed="${watched}">${watched ? `<svg class="i" aria-hidden="true" style="fill:currentColor"><use href="#i-star"/></svg>` : ic('star')}</button><button type="button" class="nav-btn" data-act="sheet" data-arg="alerts" data-sym="${sym}" aria-label="Price alert">${ic('bell')}</button>`,
    body: `
    <div class="mk-head">
      <div class="mk-head__id">${logo(m, 1)}<div class="mk-head__name"><strong>${m.n}</strong>${KIND[m.k]}${m.unit ? ' · price ' + m.unit : ''}</div></div>
      <div class="mk-px" data-px="${sym}" data-scrub-px>${rs(m.px)}</div>
      <div class="mk-sub" data-scrub-sub>${chg(ch)}<span class="muted">${{ '1H': 'past hour', '1D': 'today', '1W': 'past week', '1M': 'past month', '1Y': 'past year' }[r]}</span></div>
    </div>
    ${chartHTML(ser, 220, { base: ser[0], sym, range: r })}
    <div class="ranges">${segHTML('range', Object.keys(RANGES).map(k => [k, k]), r)}</div>
    ${mine.length ? `<div class="section"><div class="section__head"><h2 class="section__title">Your trades</h2></div><div class="list">${mine.map(posRow).join('')}</div></div>` : ''}
    <div class="explain">${ic('info')}<div><h4>In simple words</h4><p>Pick <b>Up</b> if you think ${m.n} will rise, <b>Down</b> if you think it will fall. You profit when you're right. It's a rupee contract that follows the price, so you don't need to buy ${m.k === 'metal' ? 'any metal' : m.k === 'crypto' ? 'any crypto' : 'US shares'}.</p></div></div>
    <div class="mood">
      <div class="mood__l"><span>${m.mood}% of traders say Up</span><span class="muted">${100 - m.mood}% Down</span></div>
      <div class="odds"><span style="width:${m.mood}%"></span></div>
      <p>Based on open trades on BharatLiquid in the past 24 hours. Not a prediction.</p>
    </div>
    <div class="group-label">About</div>
    <div class="section"><div class="list">
      ${row({ tag: 'div', t: 'Today’s range', end: `<span class="row__val num">${rs(lo)} – ${rs(hi)}</span>`, chev: false })}
      ${row({ tag: 'div', t: 'Trading hours', end: `<span class="row__val">${HOURS[m.k].split(' · ')[0]}</span>`, chev: false })}
      ${row({ act: 'sheet', t: 'Hourly funding', end: `<span class="row__val num">${(fund * 100).toFixed(4)}%</span>`, extra: 'data-arg="learn" data-id="funding"' })}
      ${row({ tag: 'div', t: 'Max multiplier', end: `<span class="row__val">${S.level === 'pro' ? m.maxLev * 2 : m.maxLev}×</span>`, chev: false })}
    </div><p class="group-note">${m.about}</p></div>`,
    foot: `<div class="duo"><button type="button" class="btn btn--line" data-act="trade" data-arg="${sym}" data-dir="-1">${ic('down')}${dirWord(-1)}</button><button type="button" class="btn btn--ink" data-act="trade" data-arg="${sym}" data-dir="1">${ic('up')}${dirWord(1)}</button></div>`,
  };
}

const VIEWS = { home: viewHome, markets: viewMarkets, portfolio: viewPortfolio, discover: viewDiscover, account: viewAccount };

function shellHTML(v, isPage) {
  return `
  <div class="navbar ${v.hero ? 'has-hero' : ''}">
    <div class="navbar__l">${isPage ? `<button type="button" class="nav-back" data-act="back">${ic('back')}${esc(v.back || 'Back')}</button>` : (v.navL || '')}</div>
    <div class="navbar__title">${esc(v.title)}</div>
    <div class="navbar__r">${v.navR || ''}</div>
  </div>
  <div class="scroller">${v.large ? `<h1 class="large-title">${esc(v.title)}</h1>` : ''}<div class="content">${v.body}</div></div>
  ${v.foot ? `<div class="footer-bar">${v.foot}</div>` : ''}`;
}
function paint(el, v, isPage) {
  const sc = $('.scroller', el); const top = sc ? sc.scrollTop : 0;
  const hs = sc ? $$('.hscroll, .chips', sc).map(h => h.scrollLeft) : [];
  el.innerHTML = shellHTML(v, isPage);
  [...CH.keys()].forEach(k => { if (!document.getElementById(k)) CH.delete(k); });
  const ns = $('.scroller', el); ns.scrollTop = top; $$('.hscroll, .chips', ns).forEach((h, i) => { h.scrollLeft = hs[i] || 0; });
  ns.addEventListener('scroll', () => $('.navbar', el).classList.toggle('is-scrolled', ns.scrollTop > (v.large ? 38 : v.hero ? 70 : 4)), { passive: true });
  ns.dispatchEvent(new Event('scroll'));
  if (v.footer) el.classList.add('has-footer');
}
function renderTab(name = curTab) {
  let el = $(`.tab-view[data-tab="${name}"]`);
  if (!el) { el = document.createElement('section'); el.className = 'tab-view'; el.dataset.tab = name; $('#tabs').appendChild(el); }
  paint(el, VIEWS[name](), false);
}
function renderTabbar() {
  $('#tabbar').innerHTML = TABS.map(([k, l, i]) => `<button type="button" data-act="tab" data-arg="${k}" ${k === curTab ? 'aria-current="page"' : ''}><svg class="i" aria-hidden="true" ${['home', 'person'].includes(i) ? 'data-fill' : ''}><use href="#i-${i}"/></svg>${l}</button>`).join('');
  $('#tabbar').classList.toggle('is-hidden', stack.length > 0);
}
function render() {
  renderTab(curTab);
  stack.forEach(p => paint(p.el, viewMarket(p.sym), true));
  renderTabbar();
}
function goTab(name) {
  while (stack.length) { const p = stack.pop(); p.el.remove(); }
  $('#tabs').classList.remove('is-covered');
  if (curTab === name) { const sc = $(`.tab-view[data-tab="${name}"] .scroller`); if (sc) sc.scrollTo({ top: 0, behavior: 'smooth' }); }
  curTab = name;
  $$('.tab-view').forEach(t => t.classList.toggle('is-active', t.dataset.tab === name));
  renderTab(name); $(`.tab-view[data-tab="${name}"]`).classList.add('is-active');
  renderTabbar();
}
function push(sym) {
  const el = document.createElement('section'); el.className = 'page';
  $('#pages').appendChild(el);
  const prev = stack[stack.length - 1];
  stack.push({ sym, el });
  paint(el, viewMarket(sym), true);
  bindEdgeSwipe(el);
  requestAnimationFrame(() => requestAnimationFrame(() => { el.classList.add('is-in'); (prev ? prev.el.classList.add('is-covered') : $('#tabs').classList.add('is-covered')); }));
  renderTabbar();
}
function pop() {
  const p = stack.pop(); if (!p) return;
  p.el.classList.remove('is-in');
  const prev = stack[stack.length - 1];
  prev ? prev.el.classList.remove('is-covered') : $('#tabs').classList.remove('is-covered');
  setTimeout(() => p.el.remove(), 450);
  renderTabbar();
  if (!prev) renderTab();
}
function bindEdgeSwipe(el) {
  let x0 = null, dx = 0;
  el.addEventListener('pointerdown', e => { const r = el.getBoundingClientRect(); if (e.clientX - r.left > 22 || e.button) return; x0 = e.clientX; dx = 0; el.classList.add('is-dragging'); el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => { if (x0 == null) return; dx = Math.max(0, e.clientX - x0); el.style.translate = dx + 'px 0'; });
  const end = () => { if (x0 == null) return; x0 = null; el.classList.remove('is-dragging'); el.style.translate = ''; if (dx > 110) pop(); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}

/* ---------------- Sheets ---------------- */
let sheetKind = null, sheetCtx = {};
function openSheet(kind, ctx = {}) {
  sheetKind = kind; sheetCtx = ctx;
  const sh = $('#sheet'); sh.classList.toggle('is-full', ['ai', 'trade'].includes(kind));
  renderSheet();
  $('#sheetBody').scrollTop = 0;
  $('#sheetLayer').classList.add('is-open'); $('#sheetLayer').setAttribute('aria-hidden', 'false');
}
function closeSheet() {
  $('#sheetLayer').classList.remove('is-open'); $('#sheetLayer').setAttribute('aria-hidden', 'true');
  const k = sheetKind; sheetKind = null;
  if (k) setTimeout(() => { if (!sheetKind) $('#sheetBody').innerHTML = ''; }, 500);
}
const sheetHead = (title, opts = {}) => `<div class="sheet__head">${opts.left || '<span class="sheet__spacer"></span>'}<div class="sheet__title">${title}</div><button type="button" class="sheet__close" data-close-sheet aria-label="Close">${ic('x')}</button></div>`;
function renderSheet() {
  const f = SHEETS[sheetKind]; if (!f) return;
  $('#sheetBody').innerHTML = f(sheetCtx);
  const af = $('#sheetBody [data-autofocus]'); if (af && matchMedia('(pointer:fine)').matches) setTimeout(() => af.focus({ preventScroll: true }), 420);
  bindSlider();
}
(function sheetDrag() {
  const sh = $('#sheet'); let y0 = null, dy = 0, t0 = 0;
  const start = e => { if (e.target.closest('button,input')) return; y0 = e.clientY; dy = 0; t0 = now(); sh.classList.add('is-dragging'); sh.setPointerCapture(e.pointerId); };
  sh.addEventListener('pointerdown', e => { if (e.target.closest('.sheet__grab') || e.target.closest('.sheet__head') || ($('#sheetBody').scrollTop <= 0 && e.pointerType !== 'mouse' && !e.target.closest('.slider,.chips,input'))) start(e); });
  sh.addEventListener('pointermove', e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); sh.style.translate = `0 ${dy}px`; });
  const end = () => { if (y0 == null) return; y0 = null; sh.classList.remove('is-dragging'); sh.style.translate = ''; const v = dy / Math.max(1, now() - t0); if (dy > 140 || (dy > 40 && v > .6)) closeSheet(); };
  sh.addEventListener('pointerup', end); sh.addEventListener('pointercancel', end);
})();

/* ---- Trade ticket ---- */
let T = null;
function newTicket(sym, dir) {
  const m = MAP[sym]; const avail = S.bal[S.mode];
  const amt = S.mode === 'practice' ? 1000 : Math.min(1000, Math.max(100, Math.floor(avail / 100) * 100));
  T = { sym, dir, amt, lev: 2, slOn: true, slPct: .2, tpOn: false, tpPct: .3, type: 'market', limit: +(m.px * (dir > 0 ? .995 : 1.005)).toPrecision(5), done: null };
}
function tkMath() {
  const m = MAP[T.sym], exp = T.amt * T.lev, sl = Math.round(T.amt * T.slPct), tp = Math.round(T.amt * T.tpPct);
  const at = T.type === 'limit' && S.level === 'pro' ? T.limit : m.px;
  return { m, exp, sl, tp, at, move1: exp * .01, fee: exp * .0005, stopPx: at * (1 - T.dir * sl / exp), tpPx: at * (1 + T.dir * tp / exp), liq: at * (1 - T.dir * .9 / T.lev), avail: S.bal[S.mode] };
}
const LEVS = () => { const max = MAP[T.sym].maxLev * (S.level === 'pro' ? 2 : 1); return [1, 2, 3, 5, 10, 20].filter(x => x <= max); };
function sheetTrade() {
  if (T.done) return tradeDone();
  const k = tkMath(), m = k.m, pro = S.level === 'pro';
  const tooMuch = T.amt > k.avail, tooLittle = T.amt < 100;
  const needMoney = S.mode === 'real' && k.avail < 100;
  return `${sheetHead(`<span class="dir">${m.n} · <span data-px="${m.s}">${rs(m.px)}</span></span>`)}
  <div class="tk-q">${pro ? `${m.n}: Long or Short?` : `Will ${m.n} go up or down?`}</div>
  <div class="tk-dir">
    <button type="button" data-act="tk-dir" data-arg="1" aria-pressed="${T.dir > 0}">${ic('up')}<span>${dirWord(1)}<small>Profit if it rises</small></span></button>
    <button type="button" data-act="tk-dir" data-arg="-1" aria-pressed="${T.dir < 0}">${ic('down')}<span>${dirWord(-1)}<small>Profit if it falls</small></span></button>
  </div>
  <div class="tk-amt">
    <label for="tkAmt">${S.mode === 'practice' ? 'Practice money to put in' : 'Amount to put in'}</label>
    <div class="tk-amt__in"><span>₹</span><input id="tkAmt" inputmode="numeric" value="${inr0.format(T.amt)}" aria-label="Amount in rupees" data-autofocus></div>
    <div class="tk-amt__avail" data-tk="avail">${tooMuch ? `<span class="down">More than your ${rs(k.avail, 0)} available</span>` : tooLittle ? '<span class="down">Minimum is ₹100</span>' : `${rs(k.avail, 0)} available`}</div>
  </div>
  <div class="tk-chips">${[500, 1000, 2500, 5000].map(v => `<button type="button" class="chip" data-act="tk-amt" data-arg="${v}" aria-pressed="${T.amt === v}">₹${inr0.format(v)}</button>`).join('')}<button type="button" class="chip" data-act="tk-amt" data-arg="max">Max</button></div>
  ${pro ? `<div class="tk-card"><div class="row"><span class="row__main"><span class="row__t">Order type</span></span>${segHTML('tk-type', [['market', 'Now'], ['limit', 'At a price']], T.type)}</div>${T.type === 'limit' ? `<div class="row"><span class="row__main"><span class="row__t">${T.dir > 0 ? 'Buy' : 'Sell'} when price hits</span><span class="row__s">Now ${rs(m.px)}</span></span><label class="limit-in">₹<input id="tkLimit" inputmode="decimal" value="${T.limit}" aria-label="Limit price"></label></div>` : ''}</div>` : ''}
  <div class="tk-card">
    <div class="tk-lev">
      <div class="tk-lev__h"><strong>Multiplier</strong><span data-tk="exp">Trade size ${rs(k.exp, 0)}</span></div>
      ${segHTML('tk-lev', LEVS().map(x => [String(x), x + '×']), String(T.lev))}
      <p data-tk="levnote">${T.lev === 1 ? `No multiplier: if ${m.n} moves 1%, you gain or lose 1%.` : `Gains and losses are ${T.lev}× bigger. A 1% move = ${rs(k.move1)} for you.`}</p>
    </div>
  </div>
  <div class="tk-card">
    <div class="row"><span class="row__main"><span class="row__t">Safety stop</span><span class="row__s" data-tk="slnote">${T.slOn ? `Closes if you lose ${rs(k.sl, 0)}` : `Off · you could lose the full ${rs(T.amt, 0)}`}</span></span>
      ${T.slOn ? `<span class="step-in"><button type="button" data-act="tk-sl" data-arg="-1" aria-label="Less">${ic('down')}</button><output data-tk="sl">${Math.round(T.slPct * 100)}%</output><button type="button" data-act="tk-sl" data-arg="1" aria-label="More">${ic('up')}</button></span>` : ''}
      <input type="checkbox" class="switch" data-act="tk-slon" ${T.slOn ? 'checked' : ''} aria-label="Safety stop"></div>
    <div class="row"><span class="row__main"><span class="row__t">Take profit</span><span class="row__s" data-tk="tpnote">${T.tpOn ? `Closes when you're up ${rs(k.tp, 0)}` : 'Off · you decide when to close'}</span></span>
      ${T.tpOn ? `<span class="step-in"><button type="button" data-act="tk-tp" data-arg="-1" aria-label="Less">${ic('down')}</button><output data-tk="tp">${Math.round(T.tpPct * 100)}%</output><button type="button" data-act="tk-tp" data-arg="1" aria-label="More">${ic('up')}</button></span>` : ''}
      <input type="checkbox" class="switch" data-act="tk-tpon" ${T.tpOn ? 'checked' : ''} aria-label="Take profit"></div>
  </div>
  <div class="tk-summary" data-tk="sum">${tkSummary(k)}</div>
  <div class="sheet__cta">
    ${needMoney ? `<button type="button" class="btn btn--ink" data-act="sheet" data-arg="${S.kyc ? 'add' : 'kyc'}">${ic('plus')}${S.kyc ? 'Add money to trade' : 'Verify to trade real money'}</button>`
      : `<div class="slider" id="slider" data-ok="${!(tooMuch || tooLittle)}" style="${tooMuch || tooLittle ? 'opacity:.35;pointer-events:none' : ''}"><div class="slider__label"><span>Slide to go ${dirWord(T.dir)}</span></div><div class="slider__knob" role="button" aria-label="Confirm trade" tabindex="0">${ic(T.dir > 0 ? 'up' : 'down')}</div></div>`}
    <p class="tk-legal">${S.mode === 'practice' ? 'Practice money · nothing real is at risk.' : 'Perpetuals are INR-settled contracts with Bharat Liquid Pvt Ltd. A multiplier can lose your full amount.'}</p>
  </div>`;
}
function tkSummary(k) {
  const m = k.m, pro = S.level === 'pro';
  return `<div><span>Worst case</span><strong class="down">${T.slOn ? '−' + rs(k.sl, 0) : '−' + rs(T.amt, 0)}</strong></div>
    ${T.slOn ? `<div><span>Safety stop at</span><strong>${rs(k.stopPx)}</strong></div>` : ''}
    ${pro ? `<div><span>Liquidation price</span><strong>${rs(k.liq)}</strong></div>` : ''}
    <div><span>If ${m.n} moves 1% your way</span><strong class="up">+${rs(k.move1)}</strong></div>
    <div><span>Fee</span><strong>${rs(k.fee)}</strong></div>`;
}
function tkUpdate() {
  const k = tkMath();
  const tooMuch = T.amt > k.avail, tooLittle = T.amt < 100;
  const set = (n, h) => { const e = $(`[data-tk="${n}"]`); if (e) e.innerHTML = h; };
  set('avail', tooMuch ? `<span class="down">More than your ${rs(k.avail, 0)} available</span>` : tooLittle ? '<span class="down">Minimum is ₹100</span>' : `${rs(k.avail, 0)} available`);
  set('exp', `Trade size ${rs(k.exp, 0)}`);
  set('levnote', T.lev === 1 ? `No multiplier: if ${k.m.n} moves 1%, you gain or lose 1%.` : `Gains and losses are ${T.lev}× bigger. A 1% move = ${rs(k.move1)} for you.`);
  set('slnote', T.slOn ? `Closes if you lose ${rs(k.sl, 0)}` : `Off · you could lose the full ${rs(T.amt, 0)}`);
  set('tpnote', T.tpOn ? `Closes when you're up ${rs(k.tp, 0)}` : 'Off · you decide when to close');
  set('sum', tkSummary(k));
  $$('[data-act="tk-amt"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.arg === String(T.amt))));
  const sl = $('#slider'); if (sl) { const bad = tooMuch || tooLittle; sl.style.opacity = bad ? .35 : ''; sl.style.pointerEvents = bad ? 'none' : ''; }
}
function confirmTrade() {
  const k = tkMath();
  if (S.mode === 'real' && !S.kyc) { openSheet('kyc', { then: 'trade' }); return; }
  if (S.level === 'pro' && T.type === 'limit' && Math.abs(T.limit / k.m.px - 1) > .0005) {
    S.orders.unshift({ id: S.seq++, sym: T.sym, dir: T.dir, amt: T.amt, lev: T.lev, limit: T.limit, sl: T.slOn ? k.sl : 0, tp: T.tpOn ? k.tp : 0, mode: S.mode, t: now() });
    S.bal[S.mode] -= T.amt; save();
    T.done = { order: true }; renderSheet(); render(); haptic(); return;
  }
  const p = openPos({ sym: T.sym, dir: T.dir, amt: T.amt, lev: T.lev, sl: T.slOn ? k.sl : 0, tp: T.tpOn ? k.tp : 0 });
  if (!p) { toast('Not enough balance', 'info'); return; }
  T.done = { id: p.id }; renderSheet(); render(); haptic();
}
function tradeDone() {
  const m = MAP[T.sym], k = tkMath();
  return `${sheetHead('')}
  <div class="done">
    <div class="done__mark">${ic('check')}</div>
    <h3>${T.done.order ? 'Order placed' : 'You’re in'}</h3>
    <p>${T.done.order ? `It fills if ${m.n} reaches ${rs(T.limit)}. Your ${rs(T.amt, 0)} is held until then.` : `${m.n} ${dirWord(T.dir)} with ${rs(T.amt, 0)} × ${T.lev}. We’ll tell you when it moves.`}</p>
    <div class="list">
      ${row({ tag: 'div', t: 'Entry price', end: `<span class="row__val num">${rs(T.done.order ? T.limit : k.at)}</span>`, chev: false })}
      ${row({ tag: 'div', t: 'Safety stop', end: `<span class="row__val num">${T.slOn ? rs(k.stopPx) : 'Off'}</span>`, chev: false })}
      ${row({ tag: 'div', t: 'Most you can lose', end: `<span class="row__val num">${rs(T.slOn ? k.sl : T.amt, 0)}</span>`, chev: false })}
    </div>
    <div class="duo"><button type="button" class="btn btn--soft" data-act="share-trade">${ic('share')}Share</button><button type="button" class="btn btn--ink" data-act="view-trades">${T.done.order ? 'Done' : 'View trade'}</button></div>
  </div>`;
}

/* ---- Slider ---- */
function bindSlider() {
  const sl = $('#slider'); if (!sl) return; const knob = $('.slider__knob', sl);
  let x0 = null, dx = 0; const max = () => sl.clientWidth - knob.clientWidth - 10;
  knob.addEventListener('pointerdown', e => { x0 = e.clientX; dx = 0; sl.classList.add('is-dragging'); knob.setPointerCapture(e.pointerId); });
  knob.addEventListener('pointermove', e => { if (x0 == null) return; dx = clamp(e.clientX - x0, 0, max()); knob.style.translate = dx + 'px 0'; $('.slider__label', sl).style.opacity = 1 - dx / max(); });
  const end = () => { if (x0 == null) return; x0 = null; sl.classList.remove('is-dragging');
    if (dx >= max() - 6) { sl.classList.add('is-done'); knob.style.translate = max() + 'px 0'; knob.innerHTML = '<span class="spinner" style="width:22px;height:22px"></span>'; setTimeout(confirmTrade, 650); }
    else { knob.style.translate = ''; $('.slider__label', sl).style.opacity = ''; } };
  knob.addEventListener('pointerup', end); knob.addEventListener('pointercancel', end);
  knob.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sl.classList.add('is-done'); knob.style.translate = max() + 'px 0'; setTimeout(confirmTrade, 400); } });
}
const haptic = () => { try { navigator.vibrate && navigator.vibrate(12); } catch (e) {} };

/* ---- Other sheets ---- */
function sheetPos({ id }) {
  const p = S.pos.find(x => x.id === id); if (!p) return `${sheetHead('Trade')}<div class="empty"><h4>This trade is closed</h4><p>Find it under History in Portfolio.</p></div>`;
  const m = MAP[p.sym], r = pnl(p), exp = p.amt * p.lev;
  return `${sheetHead(`${m.n} ${dirWord(p.dir)}`)}
  <div class="done" style="padding-top:6px">
    <div style="display:flex;justify-content:center;margin-bottom:14px">${logo(m, 1)}</div>
    <div class="bal ${cls(r)}" data-pnl="${p.id}">${rsS(r)}</div>
    <p data-pnlp="${p.id}" style="margin-bottom:22px">${pctS(r / p.amt)} on your ${rs(p.amt, 0)}</p>
  </div>
  <div class="list" style="margin-bottom:14px">
    ${row({ tag: 'div', t: 'Direction', end: `<span class="row__val"><span class="dir">${ic(p.dir > 0 ? 'up' : 'down')}${dirWord(p.dir)} × ${p.lev}</span></span>`, chev: false })}
    ${row({ tag: 'div', t: 'Entry price', end: `<span class="row__val num">${rs(p.entry)}</span>`, chev: false })}
    ${row({ tag: 'div', t: 'Price now', end: `<span class="row__val num" data-px="${p.sym}">${rs(m.px)}</span>`, chev: false })}
    ${row({ tag: 'div', t: 'Safety stop', end: `<span class="row__val num">${p.sl ? `${rs(p.entry * (1 - p.dir * p.sl / exp))} (−${rs(p.sl, 0)})` : 'Off'}</span>`, chev: false })}
    ${row({ tag: 'div', t: 'Take profit', end: `<span class="row__val num">${p.tp ? `${rs(p.entry * (1 + p.dir * p.tp / exp))} (+${rs(p.tp, 0)})` : 'Off'}</span>`, chev: false })}
    ${row({ tag: 'div', t: 'Opened', end: `<span class="row__val">${ago(p.t)}${p.src !== 'you' ? ' · copied' : ''}</span>`, chev: false })}
  </div>
  <div class="sheet__cta"><div class="duo"><button type="button" class="btn btn--soft" data-act="open-mk-from-sheet" data-arg="${p.sym}">${ic('markets')}Chart</button><button type="button" class="btn btn--ink" data-act="close-pos" data-arg="${p.id}">Close trade</button></div></div>`;
}
function sheetAdd(ctx) {
  if (!S.kyc) return sheetKyc({ then: 'add' });
  if (ctx.state === 'wait') return `${sheetHead('Add money')}<div class="done" style="padding:50px 0 60px"><div class="spinner" style="margin-bottom:22px"></div><h3>Approve in your UPI app</h3><p>We sent a request for ${rs(ctx.amt, 0)} to aarav@okhdfc.<br>This screen updates on its own.</p></div>`;
  if (ctx.state === 'done') return `${sheetHead('')}<div class="done"><div class="done__mark">${ic('check')}</div><h3>${rs(ctx.amt, 0)} added</h3><p>Your real-money balance is ${rs(S.bal.real, 0)}. You can withdraw any time to HDFC ••4821.</p><button type="button" class="btn btn--ink" data-act="trade" data-arg="BTC" data-dir="1">Make a trade</button><div style="height:10px"></div><button type="button" class="btn btn--soft" data-close-sheet>Done</button></div>`;
  const amt = ctx.amt ?? 5000, meth = ctx.meth || 'upi';
  return `${sheetHead('Add money')}
  <div class="amt-big"><div class="amt-big__in"><span>₹</span><input id="addAmt" inputmode="numeric" value="${inr0.format(amt)}" aria-label="Amount" data-autofocus></div><div class="row__s">Min ₹100 · no fees on UPI</div></div>
  <div class="tk-chips" style="margin:14px 0 22px">${[1000, 5000, 10000, 25000].map(v => `<button type="button" class="chip" data-act="add-amt" data-arg="${v}" aria-pressed="${amt === v}">₹${inr0.format(v)}</button>`).join('')}</div>
  <div class="group-label" style="margin-left:4px">Pay with</div>
  <div class="list" style="margin-bottom:10px">
    <button type="button" class="row row--ico" data-act="add-meth" data-arg="upi"><span class="row__ico">${ic('phone')}</span><span class="row__main"><span class="row__t">UPI</span><span class="row__s">Any UPI app · instant</span></span><span class="radio ${meth === 'upi' ? 'is-on' : ''}"></span></button>
    <button type="button" class="row row--ico" data-act="add-meth" data-arg="bank"><span class="row__ico">${ic('bank')}</span><span class="row__main"><span class="row__t">Net banking</span><span class="row__s">IMPS or NEFT · a few minutes</span></span><span class="radio ${meth === 'bank' ? 'is-on' : ''}"></span></button>
  </div>
  <p class="group-note" style="margin:0 4px 6px">${ic('lock', 'i--xs')} Only from your verified HDFC ••4821. Money goes back to the same account.</p>
  <div class="sheet__cta"><button type="button" class="btn btn--ink" data-act="add-pay" ${amt < 100 ? 'disabled' : ''}>Pay ${rs(amt, 0)}</button></div>`;
}
function sheetWithdraw(ctx) {
  if (ctx.state === 'done') return `${sheetHead('')}<div class="done"><div class="done__mark">${ic('check')}</div><h3>On its way</h3><p>${rs(ctx.amt, 0)} to HDFC ••4821. Usually arrives in about 30 minutes.</p><button type="button" class="btn btn--ink" data-close-sheet>Done</button></div>`;
  const avail = S.bal.real;
  if (!S.kyc || avail < 100) return `${sheetHead('Withdraw')}<div class="empty" style="padding:30px 10px 40px">${ic('bank')}<h4>${S.kyc ? 'Nothing to withdraw yet' : 'Verify to withdraw'}</h4><p>${S.kyc ? 'Your real-money balance is ' + rs(avail, 0) + '. Practice money stays in the app.' : 'Withdrawals go to the bank account you verify with.'}</p></div><button type="button" class="btn btn--ink" data-act="sheet" data-arg="${S.kyc ? 'add' : 'kyc'}">${S.kyc ? 'Add money' : 'Verify in 2 minutes'}</button>`;
  const amt = ctx.amt ?? Math.floor(avail);
  return `${sheetHead('Withdraw')}
  <div class="amt-big"><div class="amt-big__in"><span>₹</span><input id="wdAmt" inputmode="numeric" value="${inr0.format(amt)}" aria-label="Amount" data-autofocus></div><div class="row__s" data-wd-note>${rs(avail, 0)} available</div></div>
  <div class="list" style="margin:22px 0 10px">${row({ tag: 'div', ico: 'bank', t: 'HDFC Bank ••4821', s: 'Verified · same account you paid from', chev: false })}</div>
  <div class="sheet__cta"><button type="button" class="btn btn--ink" data-act="wd-go">Withdraw to bank</button></div>`;
}
function sheetKyc(ctx) {
  if (ctx.state === 'wait') return `${sheetHead('Verify')}<div class="done" style="padding:50px 0 60px"><div class="spinner" style="margin-bottom:22px"></div><h3>Checking with DigiLocker</h3><p>This usually takes a few seconds.</p></div>`;
  return `${sheetHead('Verify')}
  <h2 class="sheet__h">Unlock real money in 2 minutes</h2>
  <p class="sheet__p">Indian law asks us to check who you are before money moves. Practice mode stays free forever.</p>
  <div class="list" style="margin-bottom:14px">
    ${row({ tag: 'div', ico: 'doc', t: 'PAN card', s: 'Number only, no photo', chev: false })}
    ${row({ tag: 'div', ico: 'shield', t: 'Aadhaar via DigiLocker', s: 'One OTP to your phone', chev: false })}
    ${row({ tag: 'div', ico: 'bank', t: 'Bank account', s: 'Linked by a ₹1 UPI check', chev: false })}
  </div>
  <p class="group-note" style="margin:0 4px">${ic('lock', 'i--xs')} Encrypted and only shared with regulators when the law requires it.</p>
  <div class="sheet__cta"><button type="button" class="btn btn--ink" data-act="kyc-go">Start verification</button></div>`;
}
function sheetInvite() {
  return `${sheetHead('Invite friends')}
  <div class="done" style="padding-top:4px"><div class="done__mark" style="animation:none">${ic('gift')}</div><h3>Give ₹100, get ₹100</h3><p>When a friend signs up with your link and makes their first real trade, you both get ₹100 trading credit.</p></div>
  <div class="list" style="margin-bottom:14px">
    <button type="button" class="row" data-act="copy-code"><span class="row__main"><span class="row__s">Your link</span><span class="row__t">bharatliquid.in/i/AARAV</span></span>${ic('copy')}</button>
  </div>
  <div class="stats" style="margin:0 0 18px"><div><span>Invited</span><strong>${S.invited}</strong></div><div><span>Traded</span><strong>${S.invited}</strong></div><div><span>Earned</span><strong>${rs(S.credit, 0)}</strong></div></div>
  <div class="sheet__cta"><button type="button" class="btn btn--ink" data-act="share-invite">${ic('share')}Share invite</button><div style="height:8px"></div><button type="button" class="btn btn--soft" data-act="sim-friend">Simulate a friend joining</button></div>`;
}
function sheetNotifs() {
  const items = [
    ['shield', 'Safety stop is on by default', 'Every new trade gets a stop at 20% of what you put in. Change it on the ticket.', '2 min ago'],
    ['cal', 'NVIDIA reports tonight', '64% of traders think Up. Earnings often move the price 8%.', '1 h ago'],
    ['sparkle', 'Your overnight brief', 'US markets rose while you slept. Gold is up 0.9%, Bitcoin up 1.1%.', '8:00 AM'],
    ['gift', 'Invite a friend, both get ₹100', 'Credit lands after their first real trade.', 'Yesterday'],
  ];
  return `${sheetHead('Notifications')}<div class="list">${items.map(([i, t, s, w]) => `<div class="row row--ico" style="align-items:flex-start;padding-block:14px"><span class="row__ico row__ico--soft">${ic(i)}</span><span class="row__main"><span class="row__t" style="font-weight:600;font-size:16px">${t}</span><span class="row__s" style="white-space:normal;line-height:1.38">${s}</span></span><span class="row__s" style="flex:none">${w}</span></div>`).join('')}</div>`;
}
function sheetAlerts(ctx) {
  const sym = ctx.sym || 'BTC', m = MAP[sym], op = ctx.op || 'above';
  const val = ctx.val ?? +(m.px * (op === 'above' ? 1.02 : .98)).toPrecision(4);
  const list = S.alerts.slice(0, 6);
  return `${sheetHead('Price alerts')}
  <div class="group-label" style="margin-left:4px">New alert</div>
  <div class="tk-card">
    <div class="row"><span class="row__main"><span class="row__t">Market</span></span><div class="chips" style="margin:0;padding:0;max-width:220px">${S.watch.concat(MK.map(x => x.s).filter(s => !S.watch.includes(s))).slice(0, 6).map(s => `<button type="button" class="chip" data-act="al-sym" data-arg="${s}" aria-pressed="${s === sym}" style="height:30px;font-size:14px">${MAP[s].n}</button>`).join('')}</div></div>
    <div class="row"><span class="row__main"><span class="row__t">Tell me when it goes</span></span>${segHTML('al-op', [['above', 'Above'], ['below', 'Below']], op)}</div>
    <div class="row"><span class="row__main"><span class="row__t">Price</span><span class="row__s">Now ${rs(m.px)}</span></span><label class="limit-in">₹<input id="alVal" inputmode="decimal" value="${val}" aria-label="Alert price"></label></div>
  </div>
  <button type="button" class="btn btn--ink" data-act="al-add" style="margin:6px 0 24px">${ic('bell')}Create alert</button>
  <div class="group-label" style="margin-left:4px">Your alerts</div>
  <div class="list">${list.length ? list.map(a => row({ tag: 'div', ico: a.fired ? 'check' : 'bell', icoSoft: true, t: `${MAP[a.sym].n} ${a.op} ${rs(a.val)}`, s: a.fired ? 'Triggered ' + ago(a.fired) : 'Push and WhatsApp', chev: false })).join('') : `<div class="empty" style="padding:24px"><p>No alerts yet. They arrive even when the app is closed.</p></div>`}</div>`;
}
const RULES = [
  ['lock', 'Lock in profits', 'Close any trade that is up 25%', 'repeat'],
  ['night', 'Night guard', 'Tighten safety stops 11 PM – 7 AM', 'moon'],
  ['daily', 'Daily loss limit', 'Pause new trades after −₹2,000 in a day', 'shield'],
  ['news', 'Big-news pause', 'Warn me before trading into earnings or Fed news', 'cal'],
];
function sheetAuto() {
  return `${sheetHead('Automations')}
  <h2 class="sheet__h">Rules that act for you</h2>
  <p class="sheet__p">New rules run in <b>Shadow mode</b> for a week: we log what they would have done, nothing is placed. Turn them live when you trust them.</p>
  <div class="list" style="margin-bottom:12px">${RULES.map(([id, t, s, i]) => `<div class="row row--ico"><span class="row__ico">${ic(i)}</span><span class="row__main"><span class="row__t">${t}</span><span class="row__s">${S.rules[id] ? 'Shadow mode · 0 would-have-fired' : s}</span></span><input type="checkbox" class="switch" data-act="rule" data-arg="${id}" ${S.rules[id] ? 'checked' : ''} aria-label="${t}"></div>`).join('')}</div>
  <p class="group-note" style="margin:0 4px">Pro view adds custom “if this, then that” rules on price, news and other markets.</p>`;
}
function sheetTax() {
  const real = S.hist.filter(h => h.mode === 'real'); const gain = real.reduce((a, h) => a + h.pnl, 0);
  return `${sheetHead('Tax report')}
  <h2 class="sheet__h">FY 2026–27</h2>
  <p class="sheet__p">Real-money trades only. Practice trades are never taxed.</p>
  <div class="list" style="margin-bottom:14px">
    ${row({ tag: 'div', t: 'Closed trades', end: `<span class="row__val">${real.length}</span>`, chev: false })}
    ${row({ tag: 'div', t: 'Net profit or loss', end: `<span class="row__val ${cls(gain)}">${rsS(gain)}</span>`, chev: false })}
    ${row({ tag: 'div', t: 'TDS deducted (1%)', end: `<span class="row__val">${rs(Math.max(0, gain) * .01)}</span>`, chev: false })}
  </div>
  <p class="group-note" style="margin:0 4px 6px">Shown as business income in ITR-3. Your CA gets every trade, fee and funding payment in one file.</p>
  <div class="sheet__cta"><button type="button" class="btn btn--ink" data-act="toast" data-arg="Tax report saved to Files">${ic('withdraw')}Download for my CA</button></div>`;
}
function sheetCopy({ id }) {
  const t = TRADERS.find(x => x.id === id); const on = S.follows.includes(id);
  const r = rng(t.id), trades = [0, 1, 2].map(() => { const m = MK[Math.floor(r() * 6)]; return { m, d: r() > .4 ? 1 : -1, p: (r() - .3) * .12 }; });
  return `${sheetHead('Copy trader')}
  <div class="done" style="padding-top:0">${traderAv(t).replace('trader-av"', 'trader-av" style="width:72px;height:72px;margin:0 auto 12px"')}<h3>${t.n}</h3><p style="margin-bottom:18px">${t.style}</p></div>
  <div class="stats" style="margin:0 0 18px"><div><span>30 days</span><strong class="up">+${(t.r * 100).toFixed(1)}%</strong></div><div><span>Win rate</span><strong>${t.win}%</strong></div><div><span>Trust score</span><strong>${t.trust}</strong></div></div>
  <div class="group-label" style="margin-left:4px">Recent trades</div>
  <div class="list" style="margin-bottom:18px">${trades.map(x => `<div class="row row--mk">${logo(x.m)}<span class="row__main"><span class="row__t">${x.m.n}</span><span class="row__s"><span class="dir">${ic(x.d > 0 ? 'up' : 'down')}${dirWord(x.d)}</span></span></span><span class="row__end"><span class="row__t ${cls(x.p)}">${pctS(x.p)}</span></span></div>`).join('')}</div>
  <div class="tk-card">
    <div class="row"><span class="row__main"><span class="row__t">Amount per trade</span></span>${segHTML('cp-amt', [['500', '₹500'], ['1000', '₹1,000'], ['2500', '₹2,500']], String(sheetCtx.amt || '1000'))}</div>
    <div class="row"><span class="row__main"><span class="row__t">Stop copying if I lose</span></span><span class="row__val">₹2,000</span></div>
  </div>
  <div class="sheet__cta"><button type="button" class="btn ${on ? 'btn--soft' : 'btn--ink'}" data-act="follow" data-arg="${id}">${on ? 'Stop copying' : `${ic('users')}Start copying${S.mode === 'practice' ? ' with practice money' : ''}`}</button></div>`;
}
const LEARN_BODY = {
  updown: ['Up or Down', 'Every trade here is one simple question: will the price rise or fall?', [['Pick a market', 'Bitcoin, gold, NVIDIA, the US 500…'], ['Choose Up or Down', 'Up if you think it rises. Down if you think it falls.'], ['Put in rupees', 'From ₹100. You can close any time, day or night.']], 'These are perpetual contracts (“perps”): they follow the real price, never expire, and settle in rupees.'],
  mult: ['Multiplier', 'A multiplier makes your trade act bigger than the money you put in.', [['₹1,000 at 1×', 'A 5% move = ₹50 gain or loss.'], ['₹1,000 at 5×', 'The same 5% move = ₹250.'], ['Start low', 'Most beginners stay at 1× or 2× for their first month.']], 'Losses grow just as fast as gains. A big multiplier can lose your full amount quickly.'],
  stop: ['Safety stop', 'A safety stop closes your trade automatically before losses get bigger than you’re comfortable with.', [['It’s on by default', 'Set at 20% of what you put in.'], ['You choose the limit', 'Make it tighter or wider on the trade ticket.'], ['Works while you sleep', 'It acts even when the app is closed.']], 'In very fast markets the closing price can be a little worse than the stop.'],
  funding: ['Hourly funding', 'Perps never expire, so every hour a tiny fee moves between Up and Down traders to keep the price honest.', [['Usually very small', 'Around 0.01% of your trade size per hour.'], ['Can be paid or earned', 'If most people are Up, Up traders pay Down traders.'], ['Shown in Portfolio', 'Every payment is listed for your records.']], 'For trades you hold for a few hours, funding barely matters. For weeks, it adds up.'],
  risk: ['Risks, in plain words', 'We’d rather you understand these before your first real trade.', [['You can lose what you put in', 'With a multiplier, faster than you expect.'], ['Prices move 24/7', 'Including while you sleep. Use a safety stop.'], ['It’s a contract, not ownership', 'You hold a rupee contract with BharatLiquid, not the asset itself.']], 'Practice mode is free forever. Use it until you’re comfortable.'],
};
function sheetLearn({ id }) {
  const [t, lead, steps, note] = LEARN_BODY[id] || LEARN_BODY.updown;
  const art = { updown: `<path d="M20 70 L70 40 L110 55 L170 20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="170" cy="20" r="6" fill="currentColor"/><path d="M200 30 l0 40 M188 58 l12 12 12-12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity=".35"/>`,
    mult: `<rect x="20" y="58" width="40" height="22" rx="4" fill="currentColor" opacity=".25"/><rect x="80" y="40" width="40" height="40" rx="4" fill="currentColor" opacity=".5"/><rect x="140" y="10" width="40" height="70" rx="4" fill="currentColor"/>`,
    stop: `<path d="M20 30 L70 45 L110 35 L150 62" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><line x1="10" x2="210" y1="62" y2="62" stroke="currentColor" stroke-dasharray="4 6" stroke-width="2"/><circle cx="150" cy="62" r="7" fill="currentColor"/>`,
    funding: `<circle cx="70" cy="45" r="28" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="150" cy="45" r="28" fill="currentColor" opacity=".2"/><path d="M100 38 h22 l-6 -6 M122 52 h-22 l6 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
    risk: `<path d="M110 10 L200 80 H20 Z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M110 36 v20 M110 66 v1" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>` }[id] || '';
  return `${sheetHead('Learn')}
  <div class="learn-art"><svg viewBox="0 0 220 90" aria-hidden="true">${art}</svg></div>
  <h2 class="sheet__h">${t}</h2><p class="sheet__p">${lead}</p>
  <ol class="learn-steps">${steps.map(([a, b], i) => `<li><b>${i + 1}</b><span><strong>${a}</strong><br><span class="muted">${b}</span></span></li>`).join('')}</ol>
  <div class="explain" style="margin:0 0 16px">${ic('info')}<div><p>${note}</p></div></div>
  <div class="sheet__cta"><button type="button" class="btn btn--ink" data-act="trade" data-arg="BTC" data-dir="1">Try it with practice money</button></div>`;
}
/* AI copilot (rule-based demo) */
const AI = [];
function aiAnswer(q) {
  const s = q.toLowerCase();
  const m = MK.find(x => s.includes(x.n.toLowerCase()) || s.includes(x.s.toLowerCase()) || (x.s === 'GOLD' && s.includes('fed')));
  if (s.includes('fund')) return { a: 'Funding is a tiny hourly fee between Up and Down traders, usually around <strong>0.01% per hour</strong>. If most people are Up, Up traders pay. It barely matters for trades you hold a few hours.' };
  if (s.includes('safe') || s.includes('first')) return { a: 'A calm first trade: <strong>US 500 Up, ₹1,000, 1× multiplier</strong>, safety stop on. The US 500 is the steadiest market here, so moves are small and easy to follow.', t: { sym: 'US500', dir: 1 } };
  if (m) { const c = dayChg(m), dir = c >= 0 ? 1 : -1; return { a: `${m.n} is <strong>${c >= 0 ? 'up' : 'down'} ${Math.abs(c * 100).toFixed(2)}%</strong> today at ${rs(m.px)}. ${m.mood}% of traders here say Up.${m.s === 'GOLD' ? ' Last 6 times the Fed cut rates, gold rose 1–2% over the next two days in 4 of them.' : ''} If you agree, keep the multiplier low and the safety stop on.`, t: { sym: m.s, dir: m.s === 'GOLD' ? 1 : dir } }; }
  return { a: 'I can explain any market, how a trade works, or suggest a careful first trade. Try naming a market like <strong>Bitcoin</strong>, <strong>gold</strong> or <strong>Tesla</strong>.' };
}
function sheetAi() {
  const sug = ['Gold if the Fed cuts rates', 'Is Bitcoin up today?', 'Explain funding simply', 'A safe first trade'];
  return `${sheetHead(`<span class="dir">${ic('sparkle', 'i--sm')} Ask</span>`)}
  <div id="aiLog">
    <div class="bubble bubble--ai">Hi Aarav. Ask me about any market in plain words. I explain, you decide.</div>
    ${AI.map(x => `<div class="bubble bubble--me">${esc(x.q)}</div><div class="bubble bubble--ai">${x.a}${x.t ? `<div style="margin-top:10px"><button type="button" class="btn btn--ink btn--sm" data-act="trade" data-arg="${x.t.sym}" data-dir="${x.t.dir}">Try ${MAP[x.t.sym].n} ${dirWord(x.t.dir)}</button></div>` : ''}</div>`).join('')}
  </div>
  ${AI.length ? '' : `<div class="suggest">${sug.map(s => `<button type="button" data-act="ai-q" data-arg="${s}">${s}</button>`).join('')}</div>`}
  <div class="sheet__cta">
    <form class="ask-in" id="aiForm"><input id="aiIn" placeholder="Ask about a market…" autocomplete="off" aria-label="Your question" data-autofocus><button type="submit" aria-label="Send">${ic('up')}</button></form>
    <p class="tk-legal">Rule-based demo answers on simulated data. Not investment advice.</p>
  </div>`;
}

const SHEETS = { trade: sheetTrade, pos: sheetPos, add: sheetAdd, withdraw: sheetWithdraw, kyc: sheetKyc, invite: sheetInvite, notifs: sheetNotifs, alerts: sheetAlerts, auto: sheetAuto, tax: sheetTax, copy: sheetCopy, learn: sheetLearn, ai: sheetAi };

/* ---------------- Alert dialog & toast ---------------- */
function confirmBox({ title, msg, ok = 'OK', destructive }) {
  return new Promise(res => {
    const L = $('#alertLayer');
    L.innerHTML = `<div class="alert" role="alertdialog" aria-modal="true"><div class="alert__b"><h4>${title}</h4><p>${msg}</p></div><div class="alert__acts"><button type="button" data-a="0">Cancel</button><button type="button" data-a="1" class="${destructive ? 'is-destructive' : ''}">${ok}</button></div></div>`;
    requestAnimationFrame(() => L.classList.add('is-open'));
    L.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; L.classList.remove('is-open'); setTimeout(() => (L.innerHTML = ''), 250); res(b.dataset.a === '1'); };
  });
}
let toastT;
function toast(msg, icon = 'check') {
  const t = $('#toast'); t.innerHTML = `${ic(icon)}<span>${msg}</span>`; t.classList.add('is-on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('is-on'), 2600);
}

/* ---------------- Onboarding ---------------- */
let OB = 0; const OBS = { exp: S.exp, interests: [...S.interests] };
function renderOnboard() {
  const el = $('#onboard'); el.classList.toggle('is-on', !S.onboarded);
  if (S.onboarded) { el.innerHTML = ''; return; }
  const dots = `<div class="ob__dots">${[0, 1, 2, 3].map(i => `<span class="${i === OB ? 'is-on' : ''}"></span>`).join('')}</div>`;
  const dark = document.documentElement.dataset.theme === 'dark';
  const screens = [
    () => `<div class="ob"><img class="ob__logo logo-img" src="assets/logo-${dark ? 'light' : 'dark'}.svg" alt="BharatLiquid" width="150" height="26">
      <div class="ob__hero"><h2>The world’s markets, in rupees.</h2><p class="ob__lead">Bitcoin, gold, NVIDIA and the US 500. Say Up or Down, pay by UPI, start with ₹100.</p>
      <ul class="ob__points">
        <li>${ic('target')}<div><strong>₹1,00,000 practice money</strong><span>Learn first. Nothing real at risk.</span></div></li>
        <li>${ic('shield')}<div><strong>A safety stop on every trade</strong><span>You always see your worst case in rupees.</span></div></li>
        <li>${ic('phone')}<div><strong>UPI in, bank out</strong><span>No dollars, no crypto wallet needed.</span></div></li>
      </ul></div>
      <div class="ob__foot"><button type="button" class="btn btn--ink" data-act="ob-next">Get started</button><button type="button" class="btn btn--plain" data-act="ob-skip">I already have an account</button></div></div>`,
    () => `<div class="ob"><div class="ob__top"><button type="button" class="nav-back" data-act="ob-back">${ic('back')}</button>${dots}<button type="button" class="ob__skip" data-act="ob-skip">Skip</button></div>
      <h3>Have you traded before?</h3><p class="ob__lead" style="margin-bottom:0">We’ll set the app up to match. You can change this later.</p>
      <div class="ob__opts">${[['new', 'sparkle', 'Never', 'Show me the basics as I go'], ['some', 'markets', 'A little', 'Stocks or mutual funds, maybe some crypto'], ['pro', 'bolt', 'Yes, regularly', 'Futures, options or perps']].map(([k, i, t, s]) => `<button type="button" class="ob__opt" data-act="ob-exp" data-arg="${k}" aria-pressed="${OBS.exp === k}">${ic(i)}<span><strong>${t}</strong><span>${s}</span></span><span class="radio ${OBS.exp === k ? 'is-on' : ''}"></span></button>`).join('')}</div>
      <div style="flex:1"></div><div class="ob__foot"><button type="button" class="btn btn--ink" data-act="ob-next">Continue</button></div></div>`,
    () => `<div class="ob"><div class="ob__top"><button type="button" class="nav-back" data-act="ob-back">${ic('back')}</button>${dots}<button type="button" class="ob__skip" data-act="ob-skip">Skip</button></div>
      <h3>What catches your eye?</h3><p class="ob__lead" style="margin-bottom:0">Pick any. We’ll put them on your watchlist.</p>
      <div class="ob__grid">${[['crypto', 'bolt', 'Crypto', 'Bitcoin, Ethereum'], ['stocks', 'markets', 'US stocks', 'NVIDIA, Tesla, Apple'], ['metal', 'star', 'Gold & silver', 'Priced per gram'], ['index', 'pie', 'Indices', 'US 500, Tech 100']].map(([k, i, t, s]) => `<button type="button" class="ob__opt" data-act="ob-int" data-arg="${k}" aria-pressed="${OBS.interests.includes(k)}">${ic(i)}<span><strong>${t}</strong><span>${s}</span></span></button>`).join('')}</div>
      <div style="flex:1"></div><div class="ob__foot"><button type="button" class="btn btn--ink" data-act="ob-next" ${OBS.interests.length ? '' : 'disabled'}>Continue</button></div></div>`,
    () => `<div class="ob"><div class="ob__top"><span></span>${dots}<span></span></div>
      <div class="ob__hero ob-gift"><div class="done__mark">${ic('gift')}</div><div class="bal">₹1,00,000</div><h3 style="margin-top:4px">of practice money is yours</h3><p class="ob__lead">Trade it like real money and see how it feels. Switch to real rupees any time with UPI.</p></div>
      <div class="ob__foot"><button type="button" class="btn btn--ink" data-act="ob-done">Start trading</button></div></div>`,
  ];
  el.innerHTML = screens[OB]();
}
function finishOnboard() {
  S.onboarded = true; S.exp = OBS.exp; S.interests = OBS.interests.length ? OBS.interests : ['crypto'];
  S.level = OBS.exp === 'pro' ? 'pro' : 'simple';
  const pick = { crypto: ['BTC', 'ETH'], stocks: ['NVDA', 'TSLA'], metal: ['GOLD', 'SILVER'], index: ['US500', 'US100'] };
  S.watch = [...new Set(S.interests.flatMap(k => pick[k]))].slice(0, 5);
  save(); renderOnboard(); goTab('home');
  setTimeout(() => toast('₹1,00,000 practice money added', 'gift'), 400);
}

/* ---------------- Events ---------------- */
$('#screen').addEventListener('click', async e => {
  if (e.target.closest('[data-close-sheet]')) { closeSheet(); return; }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, arg = b.dataset.arg;
  switch (a) {
    case 'tab': closeSheet(); goTab(arg); break;
    case 'back': pop(); break;
    case 'open-mk': push(arg); break;
    case 'open-mk-from-sheet': closeSheet(); if (!stack.length || stack[stack.length - 1].sym !== arg) push(arg); break;
    case 'search': goTab('markets'); setTimeout(() => $('#mkSearch')?.focus(), 50); break;
    case 'filter': mkFilter = arg; renderTab(); break;
    case 'mode':
      if (arg === 'real' && !S.kyc) { openSheet('kyc', { then: 'mode' }); break; }
      S.mode = arg; save(); render(); break;
    case 'hide': S.hide = !S.hide; save(); render(); break;
    case 'level': S.level = arg; save(); render(); break;
    case 'theme': S.theme = arg; save(); applyTheme(); render(); break;
    case 'watch': { const i = S.watch.indexOf(arg); i < 0 ? S.watch.push(arg) : S.watch.splice(i, 1); save(); render(); toast(i < 0 ? 'Added to watchlist' : 'Removed from watchlist', 'star'); break; }
    case 'range': { const p = stack[stack.length - 1]; if (p) { DV[p.sym] = arg; paint(p.el, viewMarket(p.sym), true); } break; }
    case 'pos': openSheet('pos', { id: +arg }); break;
    case 'trade': newTicket(arg, +b.dataset.dir || 1); openSheet('trade'); break;
    case 'sheet': openSheet(arg, { id: b.dataset.id, sym: b.dataset.sym }); break;
    case 'toast': toast(arg, 'check'); break;
    case 'reset': if (await confirmBox({ title: 'Restart the demo?', msg: 'This clears your practice trades and settings in this browser.', ok: 'Restart', destructive: true })) { try { localStorage.removeItem(KEY); } catch (er) {} location.reload(); } break;
    case 'cancel-order': { const i = S.orders.findIndex(o => o.id === +arg); if (i > -1 && await confirmBox({ title: 'Cancel this order?', msg: 'The money held for it goes back to your balance.', ok: 'Cancel order', destructive: true })) { S.bal[S.orders[i].mode] += S.orders[i].amt; S.orders.splice(i, 1); save(); render(); toast('Order cancelled'); } break; }
    // ticket
    case 'tk-dir': T.dir = +arg; renderSheet(); break;
    case 'tk-amt': T.amt = arg === 'max' ? Math.floor(S.bal[S.mode]) : +arg; const inp = $('#tkAmt'); if (inp) inp.value = inr0.format(T.amt); tkUpdate(); break;
    case 'tk-lev': T.lev = +arg; $$('[data-act="tk-lev"]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.arg === arg))); tkUpdate(); break;
    case 'tk-type': T.type = arg; renderSheet(); break;
    case 'tk-sl': T.slPct = clamp(Math.round((T.slPct + +arg * .05) * 100) / 100, .05, .9); $('[data-tk="sl"]').textContent = Math.round(T.slPct * 100) + '%'; tkUpdate(); break;
    case 'tk-tp': T.tpPct = clamp(Math.round((T.tpPct + +arg * .05) * 100) / 100, .05, 3); $('[data-tk="tp"]').textContent = Math.round(T.tpPct * 100) + '%'; tkUpdate(); break;
    case 'tk-slon': T.slOn = b.checked; renderSheet(); break;
    case 'tk-tpon': T.tpOn = b.checked; renderSheet(); break;
    case 'view-trades': closeSheet(); if (!T.done.order && !stack.length) goTab('portfolio'); break;
    case 'share-trade': shareText(`I just went ${dirWord(T.dir, 'simple')} on ${MAP[T.sym].n} on BharatLiquid.`); break;
    case 'close-pos': {
      const p = S.pos.find(x => x.id === +arg); if (!p) break; const back = p.amt + pnl(p);
      if (await confirmBox({ title: `Close ${MAP[p.sym].n} ${dirWord(p.dir)}?`, msg: `You’ll get back about ${rs(back, 0)} (${rsS(pnl(p))}).`, ok: 'Close' })) { const r = closePos(p.id); closeSheet(); render(); toast(`Closed · ${rsS(r)}`); haptic(); }
      break;
    }
    // money
    case 'add-amt': sheetCtx.amt = +arg; renderSheet(); break;
    case 'add-meth': sheetCtx.meth = arg; renderSheet(); break;
    case 'add-pay': { const amt = sheetCtx.amt ?? 5000; sheetCtx.amt = amt; sheetCtx.state = 'wait'; renderSheet(); setTimeout(() => { if (sheetKind !== 'add') return; S.bal.real += amt; S.mode = 'real'; save(); sheetCtx.state = 'done'; renderSheet(); render(); haptic(); }, 2000); break; }
    case 'wd-go': { const amt = clamp(sheetCtx.amt ?? Math.floor(S.bal.real), 0, S.bal.real); if (amt < 100) { toast('Minimum withdrawal is ₹100', 'info'); break; } S.bal.real -= amt; save(); sheetCtx = { state: 'done', amt }; renderSheet(); render(); break; }
    case 'kyc-go': { const then = sheetCtx.then; sheetCtx.state = 'wait'; renderSheet(); setTimeout(() => { S.kyc = true; save(); render(); toast('Verified · HDFC ••4821 linked', 'shield'); if (then === 'mode') { S.mode = 'real'; save(); render(); openSheet('add', {}); } else if (then === 'trade') { openSheet('trade'); } else if (sheetKind === 'kyc' || then === 'add') openSheet('add', {}); }, 1800); break; }
    case 'copy-code': copy('bharatliquid.in/i/AARAV'); break;
    case 'share-invite': shareText('Join me on BharatLiquid, we both get ₹100: bharatliquid.in/i/AARAV'); break;
    case 'sim-friend': S.invited++; S.credit += 100; S.bal.real += 100; save(); renderSheet(); render(); toast('Friend traded · ₹100 credit added', 'gift'); break;
    case 'follow': { const i = S.follows.indexOf(arg); i < 0 ? S.follows.push(arg) : S.follows.splice(i, 1); save(); renderSheet(); render(); toast(i < 0 ? `Copying ${TRADERS.find(t => t.id === arg).n}` : 'Stopped copying', 'users');
      if (i < 0) setTimeout(() => { const m = MAP[['BTC', 'GOLD', 'US500', 'NVDA'][S.follows.length % 4]]; const p = openPos({ sym: m.s, dir: 1, amt: +(sheetCtx.amt || 1000), lev: 2, sl: 200, src: arg }); if (p) { render(); toast(`Copied: ${m.n} Up`, 'users'); } }, 3500);
      break; }
    case 'cp-amt': sheetCtx.amt = arg; renderSheet(); break;
    case 'rule': S.rules[arg] = b.checked; save(); setTimeout(renderSheet, 250); if (b.checked) toast('Running in Shadow mode', 'repeat'); break;
    case 'al-sym': sheetCtx.sym = arg; sheetCtx.val = undefined; renderSheet(); break;
    case 'al-op': sheetCtx.op = arg; sheetCtx.val = undefined; renderSheet(); break;
    case 'al-add': { const sym = sheetCtx.sym || 'BTC', op = sheetCtx.op || 'above', val = parseFloat(($('#alVal').value || '').replace(/,/g, '')); if (!val) { toast('Enter a price', 'info'); break; } S.alerts.unshift({ sym, op, val, t: now() }); save(); renderSheet(); toast(`Alert set · ${MAP[sym].n} ${op} ${rs(val)}`, 'bell'); break; }
    case 'ai-q': askAI(arg); break;
    // onboarding
    case 'ob-next': OB = Math.min(3, OB + 1); renderOnboard(); break;
    case 'ob-back': OB = Math.max(0, OB - 1); renderOnboard(); break;
    case 'ob-skip': OB = 3; renderOnboard(); break;
    case 'ob-exp': OBS.exp = arg; renderOnboard(); break;
    case 'ob-int': { const i = OBS.interests.indexOf(arg); i < 0 ? OBS.interests.push(arg) : OBS.interests.splice(i, 1); renderOnboard(); break; }
    case 'ob-done': finishOnboard(); break;
  }
});
$('#screen').addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'mkSearch') { mkQuery = t.value; const q = mkQuery.trim().toLowerCase(); $('#mkList').innerHTML = mkListHTML(MK.filter(m => (mkFilter === 'all' || (mkFilter === 'watch' ? S.watch.includes(m.s) : m.k === mkFilter)) && (!q || m.n.toLowerCase().includes(q) || m.s.toLowerCase().includes(q))), q); }
  const num = () => { const v = parseInt(t.value.replace(/[^\d]/g, ''), 10) || 0; const pos = t.value.length - t.selectionStart; t.value = v ? inr0.format(v) : ''; try { t.setSelectionRange(t.value.length - pos, t.value.length - pos); } catch (er) {} return v; };
  if (t.id === 'tkAmt') { T.amt = num(); tkUpdate(); }
  if (t.id === 'tkLimit') { T.limit = parseFloat(t.value.replace(/,/g, '')) || T.limit; tkUpdate(); }
  if (t.id === 'addAmt') { sheetCtx.amt = num(); $$('[data-act="add-amt"]').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.arg === sheetCtx.amt))); const btn = $('[data-act="add-pay"]'); btn.textContent = `Pay ${rs(sheetCtx.amt, 0)}`; btn.disabled = sheetCtx.amt < 100; }
  if (t.id === 'wdAmt') { sheetCtx.amt = num(); const over = sheetCtx.amt > S.bal.real; $('[data-wd-note]').innerHTML = over ? `<span class="down">More than your ${rs(S.bal.real, 0)} available</span>` : `${rs(S.bal.real, 0)} available`; $('[data-act="wd-go"]').disabled = over || sheetCtx.amt < 100; }
  if (t.id === 'alVal') sheetCtx.val = t.value;
});
$('#screen').addEventListener('submit', e => { if (e.target.id === 'aiForm') { e.preventDefault(); const v = $('#aiIn').value.trim(); if (v) askAI(v); } });
function askAI(q) { AI.push({ q, ...aiAnswer(q) }); renderSheet(); setTimeout(() => { const b = $('#sheetBody'); b.scrollTo({ top: b.scrollHeight, behavior: 'smooth' }); }, 30); }
function copy(txt) { try { navigator.clipboard.writeText(txt).catch(() => {}); } catch (e) {} toast('Link copied', 'copy'); }
function shareText(txt) { if (navigator.share && matchMedia('(pointer:coarse)').matches) navigator.share({ text: txt }).catch(() => copy(txt)); else copy(txt); }

document.addEventListener('click', e => {
  const s = e.target.closest('[data-stage]'); if (!s) return;
  if (s.dataset.stage === 'theme') { const dark = document.documentElement.dataset.theme === 'dark'; S.theme = dark ? 'light' : 'dark'; save(); applyTheme(); render(); renderOnboard(); }
  if (s.dataset.stage === 'reset') { try { localStorage.removeItem(KEY); } catch (er) {} location.reload(); }
});

/* Chart scrubbing */
$('#screen').addEventListener('pointermove', e => scrub(e));
$('#screen').addEventListener('pointerdown', e => scrub(e));
$('#screen').addEventListener('pointerleave', () => endScrub());
$('#screen').addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') endScrub(); });
let scrubEl = null;
function scrub(e) {
  const el = e.target.closest('[data-chart]'); if (!el) { if (scrubEl) endScrub(); return; }
  const c = CH.get(el.id); if (!c) return; const r = el.getBoundingClientRect(); const f = clamp((e.clientX - r.left) / r.width, 0, 1);
  const i = Math.round(f * (c.ser.length - 1)), v = c.ser[i]; scrubEl = el; el.dataset.scrubbing = '1';
  const line = $('.chart-scrub', el), dot = $('.chart-dot', el); const mn = Math.min(...c.ser), mx = Math.max(...c.ser);
  line.style.display = 'block'; line.style.left = (f * 100) + '%';
  dot.style.left = (i / (c.ser.length - 1) * 100) + '%'; dot.style.top = ((6 + (1 - (v - mn) / (mx - mn || 1)) * 88)) + '%';
  const page = el.closest('.page, .tab-view');
  const px = $('[data-scrub-px]', page), sub = $('[data-scrub-sub]', page);
  if (px) { px.textContent = rs(v); px.dataset.hold = '1'; }
  if (sub && c.opts.range) { const span = RANGES[c.opts.range].span, t = new Date(now() - span * (1 - i / (c.ser.length - 1))); sub.innerHTML = `${chg(v / c.ser[0] - 1)}<span class="muted">${c.opts.range === '1H' || c.opts.range === '1D' ? t.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : t.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>`; }
}
function endScrub() {
  if (!scrubEl) return; const el = scrubEl; scrubEl = null; delete el.dataset.scrubbing;
  const c = CH.get(el.id); if (c) el.innerHTML = chartInner(c.ser, c.opts);
  const p = stack[stack.length - 1]; if (p && el.closest('.page')) paint(p.el, viewMarket(p.sym), true);
}

/* ---------------- Live ticking ---------------- */
const tickR = rng('tick' + Date.now());
function tick() {
  MK.forEach(m => { m.px *= 1 + gauss(tickR) * m.vol * .0045 + (m.mood - 55) * 1e-6; pushSeries(m.s); });
  // fills, stops, alerts
  S.orders.slice().forEach(o => { const px = MAP[o.sym].px; if ((o.dir > 0 && px <= o.limit) || (o.dir < 0 && px >= o.limit)) { S.orders.splice(S.orders.indexOf(o), 1); S.bal[o.mode] += o.amt; const cur = S.mode; S.mode = o.mode; openPos({ ...o, at: o.limit }); S.mode = cur; toast(`Order filled · ${MAP[o.sym].n} ${dirWord(o.dir)}`); render(); } });
  S.pos.slice().forEach(p => { const r = pnl(p);
    if (p.sl && r <= -p.sl) { closePos(p.id, 'Safety stop'); toast(`Safety stop closed ${MAP[p.sym].n} · ${rsS(r)}`, 'shield'); render(); }
    else if (p.tp && r >= p.tp) { closePos(p.id, 'Take profit'); toast(`Profit taken on ${MAP[p.sym].n} · ${rsS(r)}`); render(); }
    else if (r <= -p.amt * .9) { closePos(p.id, 'Liquidated'); toast(`${MAP[p.sym].n} trade closed at its limit`, 'info'); render(); } });
  S.alerts.forEach(a => { if (a.fired) return; const px = MAP[a.sym].px; if ((a.op === 'above' && px >= a.val) || (a.op === 'below' && px <= a.val)) { a.fired = now(); toast(`${MAP[a.sym].n} is ${a.op} ${rs(a.val)}`, 'bell'); } });
  // live text
  $$('[data-px]').forEach(el => { if (el.dataset.hold) return; const v = rs(MAP[el.dataset.px].px); if (el.textContent !== v) el.textContent = v; });
  $$('[data-chg]').forEach(el => { el.innerHTML = chg(dayChg(MAP[el.dataset.chg])); });
  $$('[data-pnl]').forEach(el => { const p = S.pos.find(x => x.id === +el.dataset.pnl); if (!p) return; const r = pnl(p); el.textContent = rsS(r); el.classList.remove('up', 'down'); const c = cls(r); if (c) el.classList.add(c); });
  $$('[data-pnlp]').forEach(el => { const p = S.pos.find(x => x.id === +el.dataset.pnlp); if (!p) return; const t = pctS(pnl(p) / p.amt); el.textContent = el.closest('.done') ? `${t} on your ${rs(p.amt, 0)}` : t; });
  if (!S.hide) {
    const v = value(), tp = todayPnl(), base = v - tp; const [w, d] = rs(v, 2).split('.');
    $$('[data-val]').forEach(el => { el.innerHTML = `${w}<small>.${d}</small>`; });
    $$('[data-val2]').forEach(el => { el.textContent = rs(v, 2); });
    $$('[data-today]').forEach(el => { if (S.mode === 'real' && v === 0) return; el.className = 'bal-sub ' + cls(tp); el.textContent = `${rsS(tp)} (${pctS(base ? tp / base : 0)}) today`; });
    $$('[data-today2]').forEach(el => { el.className = 'mk-sub ' + cls(tp); el.textContent = `${rsS(tp)} today`; });
    const op = modePos().reduce((a, p) => a + pnl(p), 0); $$('[data-openp]').forEach(el => { el.className = cls(op); el.textContent = rsS(op); });
  }
  if (sheetKind === 'trade' && T && !T.done) tkUpdate();
  // detail chart
  const top = stack[stack.length - 1];
  if (top && !scrubEl) { const r = DV[top.sym] || '1D'; const chEl = $('[data-chart]', top.el); if (chEl) refreshChart(chEl.id, series(top.sym, r)); const sub = $('[data-scrub-sub]', top.el); if (sub) { const s = series(top.sym, r); sub.innerHTML = `${chg(s[s.length - 1] / s[0] - 1)}<span class="muted">${{ '1H': 'past hour', '1D': 'today', '1W': 'past week', '1M': 'past month', '1Y': 'past year' }[r]}</span>`; } }
  save();
}

/* ---------------- Boot ---------------- */
applyTheme(); fit(); clock();
$('#screen').addEventListener('scroll', e => { e.currentTarget.scrollTop = 0; e.currentTarget.scrollLeft = 0; });
$('#device').addEventListener('scroll', e => { e.currentTarget.scrollTop = 0; }); setInterval(clock, 15000);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (S.theme === 'system') { applyTheme(); render(); } });
TABS.forEach(([k]) => { const el = document.createElement('section'); el.className = 'tab-view'; el.dataset.tab = k; $('#tabs').appendChild(el); });
goTab('home');
renderOnboard();
setInterval(tick, 1400);
})();
