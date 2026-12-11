/* BharatLiquid platform prototype v2 (wapp01), built from the December 2026 Feature Guide. Everything is simulated in the browser and saved to localStorage. */
(() => {
'use strict';

/* ------------------------------------------------------------------ utils */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const F0 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const F2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rs = n => (n < 0 ? '−' : '') + '₹' + F2.format(Math.abs(n));
const srs = n => (n >= 0 ? '+' : '−') + '₹' + F2.format(Math.abs(n));
const pct = (n, d = 1) => (n >= 0 ? '+' : '−') + Math.abs(n).toFixed(d) + '%';
const PXF = {};
const fpx = n => { const a = Math.abs(n); const d = a >= 1e5 ? 0 : clamp(4 - Math.floor(Math.log10(a || 1)), 0, 6); const f = PXF[d] || (PXF[d] = new Intl.NumberFormat('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d })); return '₹' + f.format(n); };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const uid = () => Math.random().toString(36).slice(2, 9);
const now = () => Date.now();
const cls = n => (n >= 0 ? 'up' : 'down');
const num = v => { const n = parseFloat(String(v).replace(/[^0-9.]/g, '')); return isFinite(n) ? n : 0; };
function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const istHour = t => new Date(t + 5.5 * 3600e3).getUTCHours();
const fmtTime = t => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const ago = t => { const s = Math.round((now() - t) / 1000); if (s < 60) return s + 's ago'; if (s < 3600) return Math.round(s / 60) + 'm ago'; if (s < 86400) return Math.round(s / 3600) + 'h ago'; return Math.round(s / 86400) + 'd ago'; };

/* ------------------------------------------------------------------ fees */
// Customer trading fee per execution, before GST, in basis points of trade size (1 bp = 0.01%).
// Crypto perps 5.5 bp, US stock perps 2.9 bp, index and commodity perps 1.9 bp. 18% GST on the full fee.
// Excludes spread, slippage, funding and conversion costs. Spot fee is indicative only.
const FEE_BP = { 'Crypto': 5.5, 'US stock': 2.9, 'Index': 1.9, 'Commodity': 1.9, spot: 5.5 };
const GST = 0.18;
const TDS_SPOT = 0.01;      // 1% TDS on the sale value of crypto (VDA) sold from spot
const FUND_H = 0.00001;     // 0.001% of trade size per hour (estimate)
const feeBp = (sym, prod) => (prod === 'spot' ? FEE_BP.spot : FEE_BP[MAP[sym].k]);
const execFee = (size, sym, prod) => { const fee = size * feeBp(sym, prod) / 1e4; return fee * (1 + GST); };

/* ------------------------------------------------------------------ markets */
const MK = [
  { s: 'BTC', n: 'Bitcoin', px: 7950000, vol: .03, logo: 'bitcoin.svg', y: 2.4, today: 1.1, k: 'Crypto', al: ['btc', 'bitcoin'] },
  { s: 'ETH', n: 'Ethereum', px: 295000, vol: .04, logo: 'assets/logos/ethereum.svg', y: 3.1, today: 2.2, k: 'Crypto', al: ['eth', 'ethereum', 'ether'] },
  { s: 'HYPE', n: 'Hyperliquid', px: 3420, vol: .06, logo: 'assets/logos/hyperliquid.svg', y: 4.2, today: 2.8, k: 'Crypto', al: ['hype', 'hyperliquid'] },
  { s: 'SOL', n: 'Solana', px: 15200, vol: .05, logo: 'solana.svg', y: -2.2, today: -1.6, k: 'Crypto', al: ['sol', 'solana'] },
  { s: 'NVDA', n: 'NVIDIA', px: 15840, vol: .03, logo: 'nvidia.svg', y: 6.1, today: 1.4, k: 'US stock', al: ['nvda', 'nvidia'] },
  { s: 'TSLA', n: 'Tesla', px: 29900, vol: .04, logo: 'assets/logos/tesla.svg', y: -2.6, today: -3.8, k: 'US stock', al: ['tsla', 'tesla'] },
  { s: 'AAPL', n: 'Apple', px: 19650, vol: .015, logo: 'apple.svg', y: -0.8, today: 0.5, k: 'US stock', al: ['aapl', 'apple'] },
  { s: 'US100', n: 'US Tech 100', px: 2015000, vol: .012, logo: 'assets/logos/us100.svg', y: 1.1, today: 0.7, k: 'Index', al: ['us100', 'us tech', 'nasdaq', 'tech 100'] },
  { s: 'US500', n: 'US 500', px: 578000, vol: .009, logo: 'assets/logos/us500.svg', y: 0.6, today: 0.4, k: 'Index', al: ['us500', 'us 500', 's&p', 'spx'] },
  { s: 'GOLD', n: 'Gold', px: 7850, vol: .01, logo: 'assets/logos/gold.svg', y: 0.6, today: 0.9, k: 'Commodity', unit: 'per gram', al: ['gold', 'xau'] },
  { s: 'SILVER', n: 'Silver', px: 96.4, vol: .018, logo: 'assets/logos/silver.svg', y: 1.2, today: -0.4, k: 'Commodity', unit: 'per gram', al: ['silver', 'xag'] },
];
const MAP = Object.fromEntries(MK.map(m => [m.s, m]));
const KIND_LABEL = { 'Crypto': 'Crypto', 'US stock': 'US stock', 'Index': 'Index', 'Commodity': 'Commodity' };
const isUS = m => m.k === 'US stock' || m.k === 'Index';
const canSpot = sym => MAP[sym].k === 'Crypto';
// US regular session (9:30–16:00 New York, Mon–Fri). The contracts trade 24/7; outside the session they follow BL's reference price rules.
function usSessionOpen(t = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(t).map(x => [x.type, x.value]));
  const mins = (+p.hour % 24) * 60 + +p.minute; return !['Sat', 'Sun'].includes(p.weekday) && mins >= 570 && mins < 960;
}
const TICK_SIG = m => m.vol / 20;
MK.forEach(m => {
  m.hist = []; let p = m.px;
  for (let i = 0; i < 1200; i++) { m.hist.unshift(p); p = p / (1 + gauss() * TICK_SIG(m)); }
  m.open = m.px / (1 + m.today / 100);
});
const chg = m => (m.px / m.open - 1) * 100;
const FR = { BTC: .0012, ETH: .0015, HYPE: .003, SOL: .0025, NVDA: .001, TSLA: .0018, AAPL: .0008, US100: .0007, US500: .0006, GOLD: .0004, SILVER: .0006 };
MK.forEach((m, i) => { m.fr = FR[m.s]; m.frNow = m.fr * (i % 3 === 2 ? -0.6 : 1); m.oi = (40 - i * 3) * 1e8; m.volx = 1; });
const logoHTML = (m, lg) => `<span class="logo${lg ? ' logo--lg' : ''}" aria-hidden="true">${m.logo ? `<img src="${m.logo.includes('/') ? m.logo : '../assets/logos/' + m.logo}" alt="">` : esc(m.s.slice(0, 2))}</span>`;

/* ------------------------------------------------------------------ glossary (#8) */
const TIPS = {
  chart: ['What this chart shows', 'The line is the live price over the period you picked. Green means it is higher than at the start of the period, red means lower. Dashed lines are your entry, stop-loss and take-profit.'],
  stoploss: ['Stop-loss', 'An automatic exit. If the trade is down by this many rupees, we close it so a bad day can’t become a wiped-out account.'],
  takeprofit: ['Take-profit', 'An automatic exit on the way up. When you’re up by this much, we lock it in for you.'],
  leverage: ['Multiplier (leverage)', 'At 2x, a 1% move in the price moves your trade by 2%, up or down. Higher multipliers make losses faster too, so we start you at 1x.'],
  fee: ['Fees', 'A small percentage of the trade size each time you open or close: 5.5 bp (0.055%) for crypto perps, 2.9 bp for US stock perps and 1.9 bp for index and commodity perps, plus 18% GST. You always see the rupee amount before you confirm.'],
  breakeven: ['Break-even move', 'How far the price must move in your direction just to cover fees. Below this, you’re still slightly down.'],
  funding: ['Funding rate', 'A small fee paid every hour to keep this trade open. It can be paid or received depending on market demand.'],
  liq: ['Auto-close price (liquidation)', 'If the price reaches this level, your trade is closed automatically because the amount you put in is used up. Your stop-loss normally closes it well before this.'],
  book: ['Order book', 'Waiting buy orders (green) and sell orders (red). The gap between the best buy and best sell is the spread.'],
  twap: ['TWAP order', 'Splits a big order into equal slices over time, so your own buying doesn’t push the price up.'],
  chase: ['Limit chase', 'A limit order that keeps moving to the best price until it fills, so you avoid paying the spread.'],
  scale: ['Scale order', 'Several smaller limit orders spread evenly between two prices, so you buy more as the price falls.'],
  pnl: ['P&L', 'Profit and loss: how much your trades have made or lost, in rupees, after fees.'],
  perp: ['Perpetual (₹ contract)', 'A contract with Bharat Liquid Private Limited that follows the price. Profit and loss are settled in rupees. You can go up or down and use a multiplier. You don’t own the underlying asset.'],
  spot: ['Spot crypto', 'You buy the coin itself. It’s held in pooled custody with your share recorded in your name. Buy only, no multiplier. 1% TDS applies on the sale value when you sell.'],
  gst: ['GST', '18% GST applies to the full trading fee.'],
  tds: ['TDS on crypto sales', '1% of the sale value is deducted as tax when you sell crypto from spot. It counts towards your income tax and appears in your tax report.'],
  session: ['US market hours', 'US stock and index contracts trade 24/7 in rupees. When the US market is closed, the price follows BL’s published reference-price rules and can jump when the market reopens.'],
};

/* ------------------------------------------------------------------ state */
const KEY = 'blw01';
const PRESETS_NAMES = ['US open 7 PM', 'Pulse (news-first)', 'Multi-chart', 'Scalper', 'Volatility'];
function sampleHistory() {
  const out = []; const t0 = now();
  for (let i = 0; i < 36; i++) {
    const m = MK[i % MK.length]; const dayAgo = 1 + (i % 7);
    const night = i % 3 === 0;
    const hr = night ? (i % 4) : 10 + (i % 11);
    const d = new Date(t0 - dayAgo * 86400e3); const ist = new Date(d.getTime() + 5.5 * 3600e3);
    ist.setUTCHours(hr, (i * 7) % 60, 0, 0);
    const opened = ist.getTime() - 5.5 * 3600e3;
    const amt = [1000, 2000, 500, 1500, 3000][i % 5]; const lev = [1, 2, 1, 3, 5][i % 5];
    const lose = night ? (i % 10 !== 0) : (i % 5 === 1 || i % 5 === 3);
    const move = (lose ? -1 : 1) * (0.4 + (i * 37 % 23) / 10) / 100;
    const dir = i % 2 ? 1 : -1; const entry = m.px * (1 - (i % 9) / 100);
    const exit = entry * (1 + dir * move);
    const gross = Math.max(-amt, amt * lev * move); const fees = execFee(amt * lev, m.s) * 2;
    const src = ['manual', 'news', 'preset', 'copy', 'news', 'idea'][i % 6]; const newsRef = src === 'news' || src === 'idea' ? { h: 'Sample headline', t: opened - (8 + (i * 37) % 160) * 1000, src: ['X', 'Telegram', 'RSS'][i % 3] } : null;
    out.push({ id: uid(), sym: m.s, dir, amt, lev, entry, exit, opened, closedAt: opened + (20 + i * 13 % 300) * 60e3, gross, fees, pnl: gross - fees, money: 'practice', sample: true, reason: lose && i % 4 === 0 ? 'Stop-loss hit' : 'Closed', src, newsRef });
  }
  return out;
}
const DEF = () => ({
  v: 1, money: 'practice', level: 'simple', view: 'onboard', sym: 'BTC', range: 300,
  bal: { practice: 100000, real: 0 }, positions: [], closed: sampleHistory(), pending: [], algos: [],
  alerts: [], phone: [], user: null, ref: { code: 'BL' + Math.random().toString(36).slice(2, 7).toUpperCase(), inv: 0, tr: 0 },
  layout: 'US open 7 PM', layouts: {}, cur: null, nightLimit: false, lrBonus: false, ready: false, theme: null,
  presets: [], ideas: [], rules: [], shadow: [], funding: [], follows: { w1: true }, copyCfg: { amt: 2000, maxLev: 5, ch: 'In-app', auto: false },
  tg: { linked: false, chat: [] }, qual: {}, usdc: 0, pm: [], multi: { n: 2, syms: ['BTC', 'ETH', 'NVDA', 'GOLD'] },
});
let S;
try { S = Object.assign(DEF(), JSON.parse(localStorage.getItem(KEY) || 'null') || {}); } catch (e) { S = DEF(); }
if (!MAP[S.sym]) S.sym = 'BTC';
if (!S.withdrawals) S.withdrawals = [];
if ((S.layoutV || 0) < 6 && S.layouts) Object.values(S.layouts).forEach(L => Array.isArray(L) && L.forEach(it => { if (typeof it[1] === 'number') it[1] = Math.min(20, Math.round(it[1] * 5 / 3)); }));
if (S.layoutV !== 6) { S.layoutV = 6; S.cur = null; if (PRESETS_NAMES.indexOf(S.layout) < 0 && !S.layouts[S.layout]) S.layout = 'US open 7 PM'; }
let saveT;
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }, 150); };

/* ------------------------------------------------------------------ trading core */
const pnlOf = (p, x = MAP[p.sym].px) => Math.max(-p.amt, p.amt * p.lev * p.dir * (x / p.entry - 1));
const liqPx = p => p.entry * (1 - p.dir * 0.95 / p.lev);
const lossToPx = (entry, dir, amt, lev, loss) => entry * (1 - dir * loss / (amt * lev));
const gainToPx = (entry, dir, amt, lev, gain) => entry * (1 + dir * gain / (amt * lev));
const lossAt = (p, x) => -pnlOf(p, x);
const defSL = (sym, amt, lev) => Math.max(1, Math.round(Math.min(amt * .3, amt * lev * MAP[sym].vol * 2)));
const mine = arr => arr.filter(p => p.money === S.money);

function feesFor(amt, lev, sym, prod) {
  sym = sym || S.sym; const size = amt * lev; const bp = feeBp(sym, prod);
  const fee1 = size * bp / 1e4; const gst1 = fee1 * GST; const open = fee1 + gst1; const close = open;
  return { size, bp, fee: fee1 * 2, gst: gst1 * 2, open, close, total: open + close, funding: prod === 'spot' ? 0 : size * FUND_H, be: (open + close) / size * 100, tds: prod === 'spot' ? size * TDS_SPOT : 0 };
}

function openPos(o) {
  const m = MAP[o.sym]; const money = o.money || S.money;
  const prod = o.prod === 'spot' && canSpot(o.sym) ? 'spot' : 'perp'; const amt = Math.round(o.amt); const lev = prod === 'spot' ? 1 : (o.lev || 1); const f = feesFor(amt, lev, o.sym, prod);
  if (!(amt > 0)) { toast('Enter an amount above ₹0.', { tone: 'red' }); return null; }
  if (S.bal[money] < amt + f.open) {
    toast(money === 'real' ? `Not enough balance. Add funds to continue.` : `Not enough play money for this trade.`, { tone: 'red', action: money === 'real' ? ['Add funds', () => depositModal()] : null });
    return null;
  }
  S.bal[money] -= amt + f.open;
  const entry = o.entry || m.px;
  const p = { id: uid(), sym: o.sym, dir: prod === 'spot' ? 1 : o.dir, prod, amt, lev, entry, opened: now(), money, feesPaid: f.open, gstPaid: f.open - f.open / (1 + GST), src: o.src || 'manual', newsRef: o.newsRef || null, wallet: o.wallet || null, fund: 0 };
  if (o.slLoss != null && o.slLoss > 0) p.slPx = lossToPx(entry, p.dir, amt, lev, Math.min(o.slLoss, amt * 0.95));
  if (o.slPx) p.slPx = o.slPx;
  if (o.tpGain != null && o.tpGain > 0) p.tpPx = gainToPx(entry, p.dir, amt, lev, o.tpGain);
  if (o.tpPx) p.tpPx = o.tpPx;
  S.positions.push(p); save();
  return p;
}
function closePos(p, reason = 'Closed', x) {
  const m = MAP[p.sym]; x = x ?? m.px;
  const gross = pnlOf(p, x); const sale = p.amt * p.lev * (x / p.entry); const closeFee = execFee(sale, p.sym, p.prod);
  const tds = p.prod === 'spot' ? sale * TDS_SPOT : 0; const fund = p.fund || 0;
  S.bal[p.money] += Math.max(0, p.amt + gross - closeFee - tds - fund);
  S.positions = S.positions.filter(q => q !== p);
  const c = { ...p, exit: x, closedAt: now(), gross, fees: p.feesPaid + closeFee, gst: (p.feesPaid + closeFee) * GST / (1 + GST), tds, fund, pnl: gross - p.feesPaid - closeFee - fund, reason };
  S.closed.push(c); save();
  if (p.money === 'real' && S.ref.pendingFirst) { S.ref.pendingFirst = false; }
  return c;
}
function checkPositions() {
  for (const p of [...S.positions]) {
    const x = MAP[p.sym].px; const n = MAP[p.sym].n;
    if (p.slPx && (p.dir > 0 ? x <= p.slPx : x >= p.slPx)) { const c = closePos(p, 'Stop-loss hit', p.slPx); notify(`${n} hit your stop-loss. Closed at ${srs(c.pnl)}. The safety net did its job.`, { tone: 'amber', ch: 'App' }); }
    else if (p.tpPx && (p.dir > 0 ? x >= p.tpPx : x <= p.tpPx)) { const c = closePos(p, 'Take-profit hit', p.tpPx); notify(`${n} reached your take-profit: ${srs(c.pnl)} locked in.`, { tone: 'green', ch: 'App', share: c.id }); }
    else if (p.prod !== 'spot' && pnlOf(p, x) <= -p.amt * 0.95) { const c = closePos(p, 'Auto-closed', x); notify(`${n} trade auto-closed at ${srs(c.pnl)}: the amount you put in was used up.`, { tone: 'red', ch: 'App' }); }
  }
}
function checkPending() {
  for (const o of [...S.pending]) {
    const x = MAP[o.sym].px;
    if (o.exp && now() > o.exp) { S.pending = S.pending.filter(q => q !== o); continue; }
    if (o.cond === 'le' ? x <= o.trig : x >= o.trig) {
      S.pending = S.pending.filter(q => q !== o);
      if (o.ro) { const p = S.positions.find(q => q.id === o.ro); if (p) { const c = reducePos(p, o.amt); notify(`${o.type || 'Order'} filled: reduced ${o.sym} by ${rs(Math.min(o.amt, c.amt) * p.lev)}, ${srs(c.pnl)} realised.`, { tone: 'blue', ch: 'App' }); } continue; }
      const p = openPos({ ...o, entry: o.fillPx || undefined, slLoss: o.slPx ? null : (o.slLoss ?? defSL(o.sym, o.amt, o.lev || 1)), src: o.src || 'order' });
      if (p) notify(`${o.type || 'Order'} filled: ${o.dir > 0 ? 'long' : 'short'} ${MAP[o.sym].s} ${rs(o.amt * (o.lev || 1))} at ${fpx(p.entry)}.`, { tone: 'blue', ch: 'App' });
    }
  }
}

/* ------------------------------------------------------------------ AI pre-trade check (#16) */
function aiCheck({ sym, dir, amt, lev, slLoss, slPx, money = S.money }) {
  const m = MAP[sym]; const warns = []; let fix = null;
  if (!slLoss && slPx) slLoss = Math.min(amt, amt * lev * Math.abs(slPx / m.px - 1));
  const wipe = 95 / lev;
  const ym = Math.abs(m.y);
  if (lev >= 3 && ym >= wipe * 0.5) {
    const safe = [1, 2, 3, 5, 10].filter(l => 95 / l >= ym * 2).pop() || 1;
    warns.push(`You’re using <b>${lev}x</b>. A <b>${wipe.toFixed(wipe < 10 ? 1 : 0)}%</b> move against you wipes this trade out. ${esc(m.n)} moved <b>${ym.toFixed(1)}%</b> yesterday.`);
    if (safe < lev) fix = { lev: safe, label: `Lower to ${safe}x` };
  }
  if (slLoss > 0 && amt > 0) {
    const slMove = slLoss / (amt * lev) * 100; const noise = m.vol * 100 * 0.25;
    if (slMove < noise) warns.push(`Your stop-loss is a <b>${slMove.toFixed(2)}%</b> move away. ${esc(m.n)} often moves more than that in an hour, so it may close early.`);
  } else if (!slLoss) warns.push(`There’s no stop-loss. Without one you could lose the full <b>${rs(amt)}</b>.`);
  const bal = S.bal[money];
  if (amt > bal) warns.push(`You have <b>${rs(bal)}</b> ${money === 'practice' ? 'in play money' : 'available'}. Lower the amount${money === 'real' ? ' or add money via UPI' : ''}.`);
  else if (amt > bal * 0.25 && bal > 0) warns.push(`This is <b>${Math.round(amt / bal * 100)}%</b> of your ${money === 'practice' ? 'play money' : 'balance'}. Many traders keep each trade under 10%.`);
  if (S.nightLimit && istHour(now()) < 5) warns.push(`Your night limit is on. Your journal shows most trades opened after midnight lose money.`);
  if (!warns.length) return { ok: true, html: `<div class="ai-check ai-check--ok"><div class="ai-check__hd">✦ AI check: looks reasonable</div><div>${lev}x, stop-loss set, ${Math.round(amt / Math.max(bal, 1) * 100)}% of your ${money === 'practice' ? 'play money' : 'balance'}. ${esc(m.n)} moved ${pct(m.y)} yesterday.</div></div>` };
  return { ok: false, fix, html: `<div class="ai-check"><div class="ai-check__hd">✦ AI check: ${warns.length} thing${warns.length > 1 ? 's' : ''} to know</div>${warns.map(w => `<div>${w}</div>`).join('')}${fix ? `<div><button type="button" class="btn btn--sm" data-fix-lev="${fix.lev}">${fix.label}</button></div>` : ''}</div>` };
}

/* ------------------------------------------------------------------ toasts / notify / modal / popover */
function toast(msg, o = {}) {
  if (typeof S !== 'undefined' && !o.nolog) { const tmp = document.createElement('div'); tmp.innerHTML = msg; S.notifs = [...(S.notifs || []), { t: Date.now(), text: tmp.textContent, tone: o.tone }].slice(-40); if (typeof renderBell === 'function') renderBell(); }
  const el = document.createElement('div'); el.className = 'toast';
  const tone = { red: 'var(--red)', green: 'var(--green)', amber: 'var(--amber)', blue: 'var(--blue)' }[o.tone] || 'var(--fg)';
  el.innerHTML = `<span class="dot" style="background:${tone};margin-top:6px"></span><div>${o.ch ? `<div class="toast__ch">${esc(o.ch)}</div>` : ''}${msg}</div><div class="row"></div>`;
  const act = el.lastElementChild;
  if (o.action) { const b = document.createElement('button'); b.className = 'btn btn--secondary btn--sm'; b.textContent = o.action[0]; b.onclick = () => { o.action[1](); el.remove(); }; act.append(b); }
  const x = document.createElement('button'); x.className = 'btn btn--ghost btn--sm icon-btn'; x.setAttribute('aria-label', 'Dismiss'); x.textContent = '×'; x.onclick = () => el.remove(); act.append(x);
  $('#toasts').append(el); setTimeout(() => el.remove(), o.ms || 6000);
  while ($('#toasts').children.length > 4) $('#toasts').firstElementChild.remove();
}
function notify(msg, o = {}) {
  toast(msg, { ...o, action: o.share ? ['Share', () => { S.shareId = o.share; go('rewards'); }] : o.action });
}
function pushPhone(ch, text) {
  S.phone.push({ ch, text, t: now() }); S.phone = S.phone.slice(-12); save();
  toast(esc(text), { ch: ch + ' · sent', tone: 'blue' });
  if (S.view === 'automate') renderPhone();
}
function modal(html, onMount) {
  const ov = $('#modal'); $('#modalBox').innerHTML = html; ov.hidden = false;
  const f = $('#modalBox').querySelector('[autofocus], .btn:not(.btn--secondary)'); f && f.focus();
  onMount && onMount($('#modalBox'));
}
const closeModal = () => { $('#modal').hidden = true; };
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.closest('[data-close]')) closeModal(); });

const pop = $('#pop');
document.addEventListener('click', e => {
  const t = e.target.closest('.tip[data-tip]');
  if (!t) { if (!e.target.closest('#pop')) pop.hidden = true; return; }
  e.preventDefault();
  const [h, d] = TIPS[t.dataset.tip] || ['', ''];
  pop.innerHTML = `<b>${esc(h)}</b>${esc(d)}`; pop.hidden = false;
  const r = t.getBoundingClientRect();
  pop.style.left = clamp(r.left + scrollX, 8, scrollX + innerWidth - 296) + 'px';
  pop.style.top = (r.bottom + scrollY + 6) + 'px';
});
const tip = (k, label) => `<button type="button" class="tip" data-tip="${k}">${label}</button>`;

/* ------------------------------------------------------------------ header / navigation */
const VIEWS = ['onboard', 'portfolio', 'ai', 'automate', 'radar', 'whales', 'trade', 'overview', 'trust', 'rewards'];
const ACCOUNT = ['trust', 'onboard', 'rewards'];
function go(v, sub) {
  if (!VIEWS.includes(v)) return;
  const prev = S.view;
  if (prev !== v && typeof FXPAGES !== 'undefined') { if (FXPAGES[prev] && $('#view-' + prev + ' .fstage')) clearStage($('#view-' + prev)); if (prev === 'trade') $('#proGrid').innerHTML = ''; }
  S.view = v; save(); document.body.dataset.view = v;
  $$('.tab').forEach(t => t.setAttribute('aria-selected', String(t.dataset.view === v || (t.dataset.group === 'account' && ACCOUNT.includes(v)))));
  $$('.bnav [data-view]').forEach(t => t.setAttribute('aria-current', String(t.dataset.view === v || (t.dataset.view === 'onboard' && ACCOUNT.includes(v)))));
  document.body.classList.remove('sheet-open'); if ($('#ticketFab')) $('#ticketFab').textContent = 'Trade';
  if (ACCOUNT.includes(v)) renderSubnav();
  VIEWS.forEach(x => { $('#view-' + x).hidden = x !== v; });
  if (sub === 'pro' || sub === 'simple') setLevel(sub);
  if (typeof FXPAGES !== 'undefined' && FXPAGES[v] && $('#view-' + v + ' .fstage')) showFx(v);
  renderView(true);
  if (location.hash.slice(1) !== v) history.replaceState(null, '', '#' + v);
  scrollTo({ top: 0 });
}
$$('.tab').forEach(t => t.addEventListener('click', () => go(t.dataset.view)));
document.addEventListener('click', e => { const g = e.target.closest('[data-goto]'); if (g) { const [v, s] = g.dataset.goto.split(':'); if (v === 'cmd') openCmd(); else go(v, s); } });

function setMoney(m) {
  if (false) {
    modal(`<div class="modal__bd"><h2>Set up your real account first</h2><p class="muted">Takes about a minute: PAN, e-KYC and ₹ via UPI. Until then, keep going with play money.</p></div><div class="modal__ft"><button class="btn btn--secondary" data-close>Stay in practice</button><button class="btn" id="mGo">Get started</button></div>`, b => { $('#mGo', b).onclick = () => { closeModal(); go('onboard'); }; });
    return;
  }
  S.money = m; save();
  $$('[data-money]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.money === m)));
  renderView(true);
}
$$('[data-money]').forEach(b => b.addEventListener('click', () => setMoney(b.dataset.money)));
function renderHeader() {
  $('#hdrBalance').textContent = rs(S.bal[S.money]);
  renderAvatar();
}
function setTheme(t) { S.theme = t; document.documentElement.dataset.theme = t; try { localStorage.setItem('blw-theme', t); } catch (e) {} save(); renderView(true); }

/* ------------------------------------------------------------------ CHART */
function attachChart(cv, getOpts) {
  cv._get = getOpts;
  let drag = null, moved = false;
  const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const hit = y => (cv._lines || []).find(l => l.drag && !l.off && Math.abs(cv._map.y(l.px) - y) < 8);
  cv.addEventListener('pointermove', e => {
    const p = pos(e); cv._hover = p;
    if (drag) { moved = true; const price = cv._map.inv(p.y); drag.onDrag && drag.onDrag(price); drawChart(cv); return; }
    cv.style.cursor = hit(p.y) ? 'ns-resize' : (cv._get().onClick ? 'crosshair' : 'default');
    drawChart(cv);
  });
  cv.addEventListener('pointerleave', () => { cv._hover = null; drawChart(cv); });
  cv.addEventListener('pointerdown', e => { const p = pos(e); const l = hit(p.y); moved = false; if (l) { drag = l; cv.setPointerCapture(e.pointerId); e.preventDefault(); } });
  cv.addEventListener('pointerup', e => {
    const p = pos(e);
    if (drag) { drag.onDrop && drag.onDrop(); drag = null; save(); renderView(); return; }
    if (!moved && cv._get().onClick && cv._map) cv._get().onClick(cv._map.inv(p.y));
  });
  cv.addEventListener('keydown', e => {
    const l = (cv._lines || []).find(l => l.drag); if (!l || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault(); const step = (cv._map.hi - cv._map.lo) / 100; l.onDrag(l.px + (e.key === 'ArrowUp' ? step : -step)); l.onDrop && l.onDrop(); save(); renderView();
  });
}
function drawChart(cv) {
  if (!cv || !cv._get || !cv.isConnected) return;
  const o = cv._get(); const m = MAP[o.sym]; const r = cv.getBoundingClientRect(); if (!r.width || !r.height) return;
  const dpr = devicePixelRatio || 1; const W = r.width, H = r.height;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  const n = Math.min(o.range || 300, m.hist.length); const data = o.series || m.hist.slice(-n);
  const lines = (o.lines || []).filter(l => l.px > 0); cv._lines = lines;
  let lo = Math.min(...data), hi = Math.max(...data); const span0 = (hi - lo) || hi * .002;
  lines.forEach(l => { l.off = 0; const far = l.px > hi + span0 * 2.5 ? 1 : l.px < lo - span0 * 2.5 ? -1 : 0; if (l.fit !== false && (!far || o.fitAll)) { lo = Math.min(lo, l.px); hi = Math.max(hi, l.px); } else l.off = far; });
  if (o.zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
  const pad = (hi - lo) * 0.1 || Math.abs(hi) * 0.002 || 1; lo -= pad; hi += pad;
  const T = 14, B = H - 14, R = W - (o.axis === false ? 8 : 78), L = 8;
  const y = p => T + (hi - p) / (hi - lo) * (B - T); const x = i => L + i / Math.max(data.length - 1, 1) * (R - L);
  cv._map = { lo, hi, y, inv: yy => hi - (yy - T) / (B - T) * (hi - lo) };
  const C = { grid: css('--gray-400'), txt: css('--gray-900'), up: css('--green'), dn: css('--red'), fg: css('--fg'), bg: css('--bg'), amber: css('--amber'), blue: css('--blue') };
  const fmt = o.fmt || fpx;
  c.font = '11px "Geist Mono", ui-monospace, monospace'; c.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) { const v = lo + (hi - lo) * i / 4; const yy = y(v); c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath(); c.moveTo(L, Math.round(yy) + .5); c.lineTo(R, Math.round(yy) + .5); c.stroke(); if (o.axis !== false) { c.fillStyle = C.txt; c.fillText(fmt(v), R + 8, yy); } }
  const upTrend = o.color ? o.color === 'up' : data[data.length - 1] >= data[0]; const col = upTrend ? C.up : C.dn;
  const g = c.createLinearGradient(0, T, 0, B); g.addColorStop(0, col + '33'); g.addColorStop(1, col + '00');
  c.beginPath(); data.forEach((v, i) => i ? c.lineTo(x(i), y(v)) : c.moveTo(x(i), y(v)));
  c.lineWidth = 1.5; c.strokeStyle = col; c.lineJoin = 'round'; c.stroke();
  c.lineTo(x(data.length - 1), B); c.lineTo(x(0), B); c.closePath(); c.fillStyle = g; c.fill();
  if (o.zero) { c.setLineDash([2, 3]); c.strokeStyle = C.txt; c.beginPath(); c.moveTo(L, y(0)); c.lineTo(R, y(0)); c.stroke(); c.setLineDash([]); }
  const pill = (yy, text, bgc, fgc) => { const w = c.measureText(text).width + 12; const xx = o.axis === false ? R - w : R + 2; c.fillStyle = bgc; c.beginPath(); c.roundRect ? c.roundRect(xx, yy - 9, w, 18, 4) : c.rect(xx, yy - 9, w, 18); c.fill(); c.fillStyle = fgc; c.fillText(text, xx + 6, yy); };
  lines.forEach(l => {
    if (l.off && l.kind !== 'liq') { const yy = l.off > 0 ? T + 9 : B - 9; const lc2 = { sl: C.dn, tp: C.up, entry: C.txt, order: C.blue }[l.kind] || C.txt; c.font = '500 11px Geist, system-ui, sans-serif'; const t2 = `${l.off > 0 ? '↑' : '↓'} ${l.label} · ${fmt(l.px)}`; const w2 = c.measureText(t2).width + 12; c.fillStyle = lc2; c.beginPath(); c.roundRect ? c.roundRect(L + 6, yy - 9, w2, 18, 4) : c.rect(L + 6, yy - 9, w2, 18); c.fill(); c.fillStyle = '#fff'; c.fillText(t2, L + 12, yy); c.font = '11px "Geist Mono", ui-monospace, monospace'; return; }
    const yy = y(l.px); if (yy < T - 2 || yy > B + 2) return;
    const lc = { sl: C.dn, tp: C.up, entry: C.txt, liq: C.amber, order: C.blue, ghost: C.blue, gliq: C.amber, gtp: C.up, gsl: C.dn }[l.kind] || C.txt;
    const ghost = /^g/.test(l.kind); c.globalAlpha = ghost ? 0.7 : 1;
    c.strokeStyle = lc; c.lineWidth = l.drag ? 1.5 : 1; c.setLineDash(l.kind === 'entry' ? [2, 3] : ghost ? [2, 4] : [6, 4]);
    c.beginPath(); c.moveTo(L, yy); c.lineTo(R, yy); c.stroke(); c.setLineDash([]);
    c.font = '500 11px Geist, system-ui, sans-serif'; const lbl = l.label + (l.drag ? '  ⇅' : ''); const w = c.measureText(lbl).width + 12;
    c.fillStyle = lc; c.beginPath(); c.roundRect ? c.roundRect(L + 6, yy - 9, w, 18, 4) : c.rect(L + 6, yy - 9, w, 18); c.fill();
    c.fillStyle = l.kind === 'entry' ? C.bg : '#fff'; c.fillText(lbl, L + 12, yy);
    c.font = '11px "Geist Mono", ui-monospace, monospace'; c.globalAlpha = 1;
  });
  let hoverMk = null;
  (o.markers || []).forEach(mk => { const idx = data.length - 1 - Math.round((now() - mk.t) / 1000); if (idx < 0 || idx >= data.length) return; const xx = x(idx); const mc = { red: C.dn, amber: C.amber, green: C.up }[mk.color] || C.blue; c.globalAlpha = .35; c.strokeStyle = mc; c.setLineDash([1, 3]); c.beginPath(); c.moveTo(xx, T); c.lineTo(xx, B); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; c.fillStyle = mc; c.beginPath(); c.arc(xx, B - 6, 4, 0, 7); c.fill(); if (cv._hover && Math.abs(cv._hover.x - xx) < 6) hoverMk = { xx, mk }; });
  if (hoverMk) { c.font = '500 11px Geist, system-ui, sans-serif'; const t = hoverMk.mk.label.length > 60 ? hoverMk.mk.label.slice(0, 58) + '…' : hoverMk.mk.label; const w = c.measureText(t).width + 12; const xx = clamp(hoverMk.xx - w / 2, L, R - w); c.fillStyle = C.fg; c.beginPath(); c.roundRect ? c.roundRect(xx, B - 34, w, 20, 4) : c.rect(xx, B - 34, w, 20); c.fill(); c.fillStyle = C.bg; c.fillText(t, xx + 6, B - 24); c.font = '11px "Geist Mono", ui-monospace, monospace'; }
  const last = data[data.length - 1]; c.fillStyle = col; c.beginPath(); c.arc(x(data.length - 1), y(last), 3, 0, 7); c.fill();
  if (o.axis !== false) pill(y(last), fmt(last), col, '#fff');
  if (cv._hover && cv._hover.x < R && cv._hover.y > T && cv._hover.y < B) {
    const hy = cv._hover.y; c.strokeStyle = C.txt; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(L, hy); c.lineTo(R, hy); c.moveTo(cv._hover.x, T); c.lineTo(cv._hover.x, B); c.stroke(); c.setLineDash([]);
    if (o.axis !== false) pill(hy, fmt(cv._map.inv(hy)), C.fg, C.bg);
  }
}
function positionLines(sym, draggable) {
  const out = [];
  mine(S.positions).filter(p => p.sym === sym).forEach((p, i) => {
    const m = MAP[sym];
    out.push({ kind: 'entry', px: p.entry, label: `Entry ${p.dir > 0 ? '▲' : '▼'} ${rs(p.amt)}` });
    if (p.slPx) out.push({ kind: 'sl', px: p.slPx, label: `Stop-loss −${rs(lossAt(p, p.slPx)).replace('−', '')}`, drag: draggable, onDrag: v => { p.slPx = p.dir > 0 ? Math.min(v, m.px * 0.9995, p.tpPx ? p.tpPx : Infinity) : Math.max(v, m.px * 1.0005); p.slPx = p.dir > 0 ? Math.max(p.slPx, liqPx(p)) : Math.min(p.slPx, liqPx(p)); } });
    if (p.tpPx) out.push({ kind: 'tp', px: p.tpPx, label: `Take-profit +${rs(-lossAt(p, p.tpPx))}`, drag: draggable, onDrag: v => { p.tpPx = p.dir > 0 ? Math.max(v, m.px * 1.0005) : Math.min(v, m.px * 0.9995); } });
    if (p.lev > 1) out.push({ kind: 'liq', px: liqPx(p), label: 'Auto-close', fit: false });
  });
  mine(S.pending).filter(o => o.sym === sym).forEach(o => out.push({ kind: 'order', px: o.trig, label: `${o.dir > 0 ? 'Buy' : 'Sell'} ${rs(o.amt)}`, fit: true }));
  return out;
}

/* ------------------------------------------------------------------ TRADE: Simple */
const FM = { dir: 1, amt: 1000, lev: 1, sl: 300, tp: '', slTouched: false, prod: 'perp' };
const prodNow = () => (canSpot(S.sym) && FM.prod === 'spot' ? 'spot' : 'perp');
const levNow = () => (prodNow() === 'spot' ? 1 : FM.lev);
const dirNow = () => (prodNow() === 'spot' ? 1 : FM.dir);
const HOLD = {
  perp: m => `An INR cash-settled contract with Bharat Liquid Private Limited, linked to the ${esc(m.n)} price. You don’t own ${m.k === 'Crypto' ? 'the coin' : m.k === 'Index' ? 'the index or its shares' : m.k === 'Commodity' ? 'the metal' : 'the share'}.`,
  spot: m => `${esc(m.n)} you own, held in pooled custody with your share recorded in your name.`,
};
function setLevel(l) {
  S.level = l; save();
  $$('[data-level]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.level === l)));
  $('#simple').hidden = l !== 'simple'; $('#pro').hidden = l !== 'pro';
  document.body.classList.toggle('is-pro', l === 'pro');
  $('#tradeTitle').textContent = l === 'pro' ? 'Pro terminal' : 'Trade';
  $('#tradeSub').textContent = l === 'pro' ? 'Charts you can trade on, order book, advanced orders and ranked news. Press / for the command bar.' : 'Pick a market, pick a direction, see your worst case in rupees.';
  if (l === 'pro') buildPro(); else renderSimple(true);
}
$$('[data-level]').forEach(b => b.addEventListener('click', () => setLevel(b.dataset.level)));

function selectSym(s) {
  if (!MAP[s]) return; S.sym = s; if (!FM.slTouched) FM.sl = defSL(s, FM.amt, FM.lev);
  if (PT.sym !== s) { PT.sym = s; PT.lim = 0; PT.from = 0; PT.sl = defSL(s, PT.amt, PT.lev); }
  if (S.multi && S.multi.syms) S.multi.syms[0] = s;
  save();
  if (S.view === 'trade' && S.level === 'pro') { buildPro(); renderHeader(); } else renderView(true);
}
const MKF = { all: () => true, crypto: m => m.k === 'Crypto', stocks: m => m.k === 'US stock' || m.k === 'Index', commodities: m => m.k === 'Commodity' };
const mktFilterHTML = () => `<div class="seg seg--sm mkt-filter" role="group" aria-label="Filter markets">${[['all', 'All'], ['crypto', 'Crypto'], ['stocks', 'Stocks'], ['commodities', 'Commodities']].map(([k, l]) => `<button type="button" data-mktf="${k}" aria-pressed="${(S.mktf || 'all') === k}">${l}</button>`).join('')}</div>`;
function mktListHTML() {
  const us = usSessionOpen();
  return MK.filter(MKF[S.mktf || 'all']).map(m => { const c = chg(m); return `<button type="button" class="mkt" data-sym="${m.s}" aria-pressed="${m.s === S.sym}">${logoHTML(m)}<span><span class="mkt__name">${m.n}</span>${isUS(m) ? ` <span class="badge ${us ? 'badge--green' : 'badge--outline'}" style="height:18px;font-size:11px">${us ? 'US open' : 'US closed'}</span>` : ''}<br><span class="mkt__sym">${m.s} · ${m.k === 'Crypto' ? 'Crypto · perp & spot' : m.k === 'US stock' ? 'US stock perp · legal review' : m.k + ' perp'}${m.unit ? ' · ' + m.unit : ''}</span></span><svg class="mkt__spark" viewBox="0 0 64 24" aria-hidden="true">${spark(m)}</svg><span class="mkt__px"><span data-px="${m.s}">${fpx(m.px)}</span><br><span class="${cls(c)}" data-chg="${m.s}">${pct(c, 2)}</span></span></button>`; }).join('');
}
function spark(m) {
  const d = m.hist.slice(-120); const lo = Math.min(...d), hi = Math.max(...d);
  const pts = d.map((v, i) => `${(i / (d.length - 1) * 64).toFixed(1)},${(22 - (v - lo) / ((hi - lo) || 1) * 20).toFixed(1)}`).join(' ');
  return `<polyline fill="none" stroke="${d[d.length - 1] >= d[0] ? 'var(--green)' : 'var(--red)'}" stroke-width="1.5" points="${pts}"/>`;
}
document.addEventListener('click', e => { const b = e.target.closest('.mkt[data-sym]'); if (b) selectSym(b.dataset.sym); const f = e.target.closest('[data-mktf]'); if (f) { S.mktf = f.dataset.mktf; save(); $$('[data-mktf]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.mktf === S.mktf))); if ($('#mktList')) $('#mktList').innerHTML = mktListHTML(); if ($('#watchList')) $('#watchList').innerHTML = mktListHTML(); } });

function renderSimple(full) {
  const m = MAP[S.sym]; const c = chg(m);
  $('#sName').textContent = m.n; $('#sPx').textContent = fpx(m.px) + (m.unit ? ' ' + m.unit : '');
  $('#sChg').textContent = pct(c, 2) + ' today'; $('#sChg').className = 'num ' + cls(c);
  if (full) {
    $('#sLogo').outerHTML = logoHTML(m, true).replace('class="logo', 'id="sLogo" class="logo');
    $('#mktList').innerHTML = mktListHTML(); $('#mktFilterS').innerHTML = mktFilterHTML();
    const sp = prodNow() === 'spot';
    $('#prodBox').innerHTML = (canSpot(S.sym) ? `<div class="seg seg--full" role="group" aria-label="Product"><button type="button" data-prod="perp" aria-pressed="${!sp}">Perpetual · ₹ contract</button><button type="button" data-prod="spot" aria-pressed="${sp}">Spot · you own it</button></div>` : '') +
      `<div class="muted" style="font-size:12px;margin-top:8px">${sp ? tip('spot', 'What you hold') : tip('perp', 'What you hold')}: ${sp ? HOLD.spot(m) : HOLD.perp(m)}</div>`;
    $('#uodQ').innerHTML = sp ? `Buy ${esc(m.n)}` : `Will ${esc(m.n)} go up or down?`;
    $('#sSession').innerHTML = isUS(m) ? `${usSessionOpen() ? '<span class="badge badge--green">US market open</span>' : '<span class="badge badge--outline">US market closed</span>'} ${tip('session', 'Trades 24/7 in ₹')}` : '';
    $('.dir-btn--down').hidden = sp; $('.dir-btn--up span').textContent = sp ? '▲ Buy' : '▲ Up';
    $('#uodForm .uod__dir').style.gridTemplateColumns = sp ? '1fr' : '';
    $('#levField').hidden = sp;
    $$('#rangeSeg button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.range === S.range)));
    $('#amtChips').innerHTML = [500, 1000, 2000, 5000].map(v => `<button type="button" class="chip" data-amt="${v}" aria-pressed="${FM.amt === v}">₹${F0.format(v)}</button>`).join('');
    $('#levChips').innerHTML = [1, 2, 3, 5].map(v => `<button type="button" class="chip" data-lev="${v}" aria-pressed="${FM.lev === v}">${v}x</button>`).join('') + `<span class="muted" style="font-size:12px;align-self:center">Higher in Pro mode</span>`;
    $$('.dir-btn').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.dir === dirNow())));
    $('#amt').value = F0.format(FM.amt); $('#slAmt').value = FM.sl ? F0.format(FM.sl) : ''; $('#tpAmt').value = FM.tp ? F0.format(FM.tp) : '';
    renderAICheckSimple();
  } else {
    MK.forEach(x => { const p = $(`[data-px="${x.s}"]`); if (p) { p.textContent = fpx(x.px); const cc = chg(x); const ce = $(`[data-chg="${x.s}"]`); ce.textContent = pct(cc, 2); ce.className = cls(cc); } });
    if (Math.random() < .2) $$('.mkt__spark').forEach(s => { const b = s.closest('[data-sym]'); if (b) s.innerHTML = spark(MAP[b.dataset.sym]); });
  }
  renderWorst(); renderFees(); drawChart($('#sChart'));
  renderPositions($('#posSimple'), false);
}
function renderWorst() {
  const m = MAP[S.sym]; const amt = FM.amt, dir = dirNow(), lev = levNow(); const sp = prodNow() === 'spot'; const sl = Math.min(FM.sl || 0, amt * .95);
  if (!(amt > 0)) { $('#worstBox').innerHTML = '<span class="muted">Enter an amount to see your worst case.</span>'; return; }
  const loss10 = Math.min(amt, amt * lev * 0.10);
  const slPx = sl ? lossToPx(m.px, dir, amt, lev, sl) : 0; const slMove = sl ? sl / (amt * lev) * 100 : 0;
  const lp = m.px * (1 - dir * 0.95 / lev);
  $('#worstBox').innerHTML = `
    <div class="label">Most you can lose</div>
    <div class="worst__big ${sl ? '' : 'down'}">${rs(sl || amt)}</div>
    <div class="muted" style="font-size:13px;margin-top:6px">${sl ? `We’ll close this trade if you’re down ${rs(sl)} (${esc(m.n)} at ${fpx(slPx)}, a ${slMove.toFixed(1)}% move). <button type="button" class="tip" data-open-safety>Change it?</button>` : `No stop-loss: you could lose the full ${rs(amt)}.`}</div>
    <hr class="hr" style="margin:10px 0">
    <div style="font-size:13px">If ${esc(m.n)} ${dir > 0 ? 'drops' : 'rises'} 10%, you’d lose <b class="num">${rs(loss10)}</b>${sl && loss10 > sl ? `, but your stop-loss closes it at <b class="num">−${rs(sl).replace('−', '')}</b> first` : ''}.</div>
    <div class="muted" style="font-size:12px;margin-top:4px">${sp ? `You own the coins, so there’s no auto-close: the stop-loss sells them for you.` : lev > 1 ? `${tip('liq', 'Auto-close price')}: ${fpx(lp)}, a ${(95 / lev).toFixed(1)}% move.` : `At 1x you can never lose more than the ${rs(amt)} you put in.`}</div>`;
}
const r2 = n => '₹' + F2.format(n);
function feeRowsHTML(amt, lev, sym, prod) {
  sym = sym || S.sym; const f = feesFor(amt, lev, sym, prod);
  return `<div class="kv"><dt>Trade size${lev > 1 ? ` (${rs(amt)} × ${lev})` : ''}</dt><dd>${rs(f.size)}</dd></div>
    <div class="kv"><dt>${tip('fee', 'Trading fee')} (${f.bp} bp to open + close)</dt><dd>${r2(f.fee)}</dd></div>
    <div class="kv"><dt>${tip('gst', 'GST')} (18% of fee)</dt><dd>${r2(f.gst)}</dd></div>
    <div class="kv"><dt><b>Total fees</b></dt><dd><b>${r2(f.total)}</b></dd></div>
    ${prod === 'spot' ? `<div class="kv"><dt>${tip('tds', 'TDS when you sell')} (1%)</dt><dd>≈ ${r2(f.tds)}</dd></div>` : `<div class="kv"><dt>${tip('funding', 'Funding')} (estimate)</dt><dd>≈ ${r2(f.funding)}/hour</dd></div>`}
    <div class="kv"><dt>${tip('breakeven', 'Move needed to break even')}</dt><dd>${f.be.toFixed(3)}%</dd></div>
    <div class="muted" style="font-size:11px;padding-top:2px">Excludes spread, funding and conversion costs.</div>`;
}
function renderFees() { $('#feeBox').innerHTML = FM.amt > 0 ? feeRowsHTML(FM.amt, levNow(), S.sym, prodNow()) : ''; }
function renderAICheckSimple() { const r = aiCheck({ sym: S.sym, dir: dirNow(), amt: FM.amt, lev: levNow(), slLoss: FM.sl }); $('#aiCheck').innerHTML = FM.amt > 0 ? r.html : ''; }

$('#uodForm').addEventListener('click', e => {
  const d = e.target.closest('[data-dir]'); if (d) { FM.dir = +d.dataset.dir; renderSimple(true); }
  const pr = e.target.closest('[data-prod]'); if (pr) { FM.prod = pr.dataset.prod; if (!FM.slTouched) FM.sl = defSL(S.sym, FM.amt, levNow()); renderSimple(true); }
  const a = e.target.closest('[data-amt]'); if (a) { FM.amt = +a.dataset.amt; if (!FM.slTouched) FM.sl = defSL(S.sym, FM.amt, FM.lev); renderSimple(true); }
  const l = e.target.closest('[data-lev]'); if (l) { FM.lev = +l.dataset.lev; if (!FM.slTouched) FM.sl = defSL(S.sym, FM.amt, FM.lev); renderSimple(true); }
  const f = e.target.closest('[data-fix-lev]'); if (f) { FM.lev = +f.dataset.fixLev; $('#safetyDetails').open = true; renderSimple(true); toast(`Multiplier lowered to ${FM.lev}x.`, { tone: 'green' }); }
  if (e.target.closest('[data-open-safety]')) { $('#safetyDetails').open = true; $('#slAmt').focus(); }
});
$('#amt').addEventListener('input', e => { FM.amt = num(e.target.value); if (!FM.slTouched) { FM.sl = defSL(S.sym, FM.amt, FM.lev); $('#slAmt').value = FM.sl ? F0.format(FM.sl) : ''; } $$('#amtChips .chip').forEach(c => c.setAttribute('aria-pressed', String(+c.dataset.amt === FM.amt))); renderWorst(); renderFees(); renderAICheckSimple(); });
$('#slAmt').addEventListener('input', e => { FM.slTouched = true; FM.sl = num(e.target.value); renderWorst(); renderAICheckSimple(); });
$('#tpAmt').addEventListener('input', e => { FM.tp = num(e.target.value) || ''; });
$('#rangeSeg').addEventListener('click', e => { const b = e.target.closest('[data-range]'); if (!b) return; S.range = +b.dataset.range; save(); $$('#rangeSeg button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); drawChart($('#sChart')); });
$('#uodForm').addEventListener('submit', e => { e.preventDefault(); reviewTrade({ sym: S.sym, dir: dirNow(), amt: FM.amt, lev: levNow(), prod: prodNow(), slLoss: Math.min(FM.sl || 0, FM.amt * .95) || null, tpGain: FM.tp || null, fromSimple: true }); });
attachChart($('#sChart'), () => ({ sym: S.sym, range: S.range, lines: positionLines(S.sym, false) }));

function reviewTrade(o, after) {
  const m = MAP[o.sym]; if (!(o.amt > 0)) { toast('Enter an amount above ₹0.', { tone: 'red' }); return; }
  const sp = o.prod === 'spot' && canSpot(o.sym); if (sp) { o.lev = 1; o.dir = 1; }
  const f = feesFor(o.amt, o.lev, o.sym, sp ? 'spot' : 'perp'); const r = aiCheck(o);
  const night = S.nightLimit && istHour(now()) < 5;
  modal(`<div class="modal__bd stack">
    <div class="row">${logoHTML(m, true)}<div><h2 style="margin:0">${sp ? `Buy ${esc(m.n)} (spot)` : `${o.dir > 0 ? '▲ Up' : '▼ Down'} on ${esc(m.n)}`}</h2><span class="muted num">${S.money === 'practice' ? 'Practice money' : 'Real money'} · ${fpx(m.px)}${sp ? '' : ' · perpetual'}</span></div></div>
    <div class="note" style="font-size:12px"><b style="color:var(--fg)">What you hold:</b> ${sp ? HOLD.spot(m) : HOLD.perp(m)}</div>
    <dl style="margin:0"><div class="kv"><dt>You put in</dt><dd>${rs(o.amt)}</dd></div>${feeRowsHTML(o.amt, o.lev, o.sym, sp ? 'spot' : 'perp')}
    <div class="kv"><dt>Stop-loss</dt><dd>${o.slLoss ? 'close at −' + rs(o.slLoss).replace('−', '') : (o.slPx ? fpx(o.slPx) : '<span class="down">Off</span>')}</dd></div>
    ${o.tpGain ? `<div class="kv"><dt>Take-profit</dt><dd>close at +${rs(o.tpGain)}</dd></div>` : o.tpPx ? `<div class="kv"><dt>Take-profit</dt><dd>${fpx(o.tpPx)}</dd></div>` : ''}
    <div class="kv"><dt><b>Total taken from balance now</b></dt><dd><b>${'₹' + F2.format(o.amt + f.open)}</b></dd></div></dl>
    <div id="mAi">${r.html}</div>
    ${night ? `<div class="note note--amber"><strong>Night limit is on.</strong> It’s after midnight IST. Type “TRADE” to place it anyway.<input class="input" id="nightConfirm" style="margin-top:8px" placeholder="TRADE"></div>` : ''}
  </div><div class="modal__ft"><button class="btn btn--secondary" data-close>Edit</button><button class="btn ${o.dir > 0 ? 'btn--green' : 'btn--danger'}" id="mConfirm" ${night ? 'disabled' : ''}>Place trade · ${rs(o.amt)}</button></div>`, b => {
    const nc = $('#nightConfirm', b); if (nc) nc.addEventListener('input', () => { $('#mConfirm', b).disabled = nc.value.trim().toUpperCase() !== 'TRADE'; });
    b.addEventListener('click', e => { const fx = e.target.closest('[data-fix-lev]'); if (fx) { closeModal(); o.lev = +fx.dataset.fixLev; if (o.fromSimple) FM.lev = o.lev; if (o.fromTicket) PT.lev = o.lev; renderView(true); reviewTrade(o, after); } });
    $('#mConfirm', b).onclick = () => {
      const p = openPos(o); closeModal();
      if (p) { toast(`Trade placed: ${p.prod === 'spot' ? 'Bought' : p.dir > 0 ? 'Up' : 'Down'} ${esc(m.n)} · ${rs(p.amt)}${p.slPx ? ` · stop-loss at ${fpx(p.slPx)}` : ''}`, { tone: 'green' }); after && after(p); checkReady(); renderView(true); }
    };
  });
}

function renderPositions(el, pro) {
  const ps = mine(S.positions).filter(p => !pro || p.sym === S.sym);
  const key = ps.map(p => p.id + (p.lev)).join() + pro + S.money + (pro ? S.sym : '');
  $('#posCountLbl') && !pro && ($('#posCountLbl').textContent = `· ${ps.length} open`);
  const today = mine(S.closed).filter(c => !c.sample && now() - c.closedAt < 86400e3).reduce((a, c) => a + c.pnl, 0) + ps.reduce((a, p) => a + netPnl(p), 0);
  if (!pro && $('#dayPnl')) { $('#dayPnl').textContent = 'Today ' + srs(today); $('#dayPnl').className = 'num ' + cls(today); }
  if (el._key !== key && !el.querySelector('tr[data-editing]')) {
    el._key = key;
    const side = p => p.prod === 'spot' ? '<span class="badge badge--blue">Spot · owned</span>' : `<span class="badge ${p.dir > 0 ? 'badge--green' : 'badge--red'}">${p.dir > 0 ? '▲ Up' : '▼ Down'}</span>`;
    el.innerHTML = ps.length ? (pro ? proPositionsHTML(ps)
      : `<table class="table"><thead><tr><th>Market</th><th>Side</th><th class="num">In</th><th class="num">Entry</th><th class="num">Now</th><th class="num">Stop-loss</th><th class="num">${tip('pnl', 'P&amp;L')}</th><th></th></tr></thead><tbody>${ps.map(p => { const m = MAP[p.sym]; return `<tr data-id="${p.id}"><td><span class="row">${logoHTML(m)}${m.n}</span></td><td>${side(p)}</td><td class="num">${rs(p.amt)}</td><td class="num">${fpx(p.entry)}</td><td class="num" data-f="now"></td><td class="num" data-f="sl"></td><td class="num" data-f="pnl"></td><td><div class="row" style="justify-content:flex-end"><button class="btn btn--ghost btn--sm" data-details="${p.id}">Details</button><button class="btn btn--ghost btn--sm" data-share="${p.id}">Share</button><button class="btn btn--secondary btn--sm" data-close-pos="${p.id}">${p.prod === 'spot' ? 'Sell' : 'Close'}</button></div></td></tr>`; }).join('')}</tbody></table>`)
      : `<div class="empty"><b>No open trades${pro ? ' in ' + MAP[S.sym].n : ''}</b>${pro ? 'Pick another market on the left, or place a trade in the ticket.' : S.money === 'practice' ? 'Practice with play money. Nothing here touches your real balance.' : 'Your first real trade will show up here.'}</div>`;
  }
  ps.forEach(p => {
    const tr = el.querySelector(`tr[data-id="${p.id}"]`); if (!tr || tr.dataset.editing) return; const pl = netPnl(p); const f = k => tr.querySelector(`[data-f="${k}"]`) || document.createElement('i');
    f('now').textContent = fpx(MAP[p.sym].px);
    if (pro) { f('tp').textContent = p.tpPx ? fpx(p.tpPx) : 'TP —'; f('sl').textContent = p.slPx ? fpx(p.slPx) : 'SL —'; const fu = f('fund'); fu.textContent = srs(-(p.fund || 0)); fu.className = 'num ' + cls(-(p.fund || 0)); }
    else f('sl').textContent = p.slPx ? `${fpx(p.slPx)} (−${rs(lossAt(p, p.slPx)).replace('−', '')})` : 'Off';
    const pe = f('pnl'); pe.textContent = pro ? srs(pl) : `${srs(pl)} (${pct(pl / p.amt * 100)})`; pe.title = pct(pl / p.amt * 100) + ' on margin'; pe.className = 'num ' + cls(pl);
  });
}
function showDetails(id) {
  const open = S.positions.find(p => p.id === id); const t = open || S.closed.find(c => c.id === id); if (!t) return;
  const m = MAP[t.sym]; const sp = t.prod === 'spot'; const size = t.amt * t.lev; const hrs = ((t.closedAt || now()) - t.opened) / 3600e3;
  const ex = t.exit ?? m.px; const pl = open ? pnlOf(t) : t.pnl;
  const row = (k, v) => `<div class="kv"><dt>${k}</dt><dd>${v}</dd></div>`;
  modal(`<div class="modal__bd stack"><div class="row">${logoHTML(m, true)}<div><h2 style="margin:0">${esc(m.n)} · ${sp ? 'Spot' : 'Perpetual'}</h2><span class="muted" style="font-size:13px">${open ? 'Open' : esc(t.reason || 'Closed')} · ${t.money === 'practice' ? 'practice money' : 'real money'}${t.sample ? ' · sample' : ''}</span></div></div>
    <div class="note" style="font-size:12px"><b style="color:var(--fg)">What you hold:</b> ${sp ? HOLD.spot(m) : HOLD.perp(m)}</div>
    <dl style="margin:0">
      ${row('Side', sp ? 'Buy (spot)' : t.dir > 0 ? 'Up / long' : 'Down / short')}
      ${row('Opened', fmtTime(t.opened))}
      ${row('Fill price', fpx(t.entry))}
      ${row('Reference price at fill', fpx(t.entry) + ' <span class="muted">(mid)</span>')}
      ${row('Amount in · multiplier', `${rs(t.amt)} · ${t.lev}x`)}
      ${row('Trade size', rs(size))}
      ${row(`Fee to open (${feeBp(t.sym, t.prod)} bp + GST)`, r2(t.feesPaid))}
      ${open ? '' : row('Fee to close (incl. GST)', r2(t.fees - t.feesPaid))}
      ${row('of which GST (18%)', r2((open ? t.feesPaid : t.fees) * GST / (1 + GST)))}
      ${sp ? (open ? row('TDS when you sell (1%)', '≈ ' + r2(size * ex / t.entry * TDS_SPOT)) : row('TDS deducted (1% of sale)', r2(t.tds || 0))) : row('Funding (estimate)', '≈ ' + r2(size * FUND_H * hrs))}
      ${!sp && t.lev > 1 ? row(tip('liq', 'Auto-close price'), fpx(liqPx(t))) : ''}
      ${open ? row('Now', fpx(m.px)) : row('Exit price', fpx(ex)) + row('Closed', fmtTime(t.closedAt))}
      ${row(open ? 'P&amp;L now (before closing fee)' : 'P&amp;L after fees', `<span class="${cls(pl)}">${srs(pl)}</span>`)}
      ${row('Counterparty', sp ? 'Custody: pooled, entitlement recorded to you' : 'Bharat Liquid Private Limited')}
    </dl></div><div class="modal__ft"><button class="btn" data-close>Done</button></div>`);
}
document.addEventListener('click', e => {
  const dt = e.target.closest('[data-details]'); if (dt) showDetails(dt.dataset.details);
  const c = e.target.closest('[data-close-pos]');
  if (c) { const p = S.positions.find(x => x.id === c.dataset.closePos); if (p) { const r = closePos(p, 'Closed'); toast(`${p.prod === 'spot' ? 'Sold' : 'Closed'} ${MAP[p.sym].n}: ${srs(r.pnl)} after fees${r.tds ? `, TDS ${r2(r.tds)} deducted` : ''}.`, { tone: r.pnl >= 0 ? 'green' : 'red', action: r.pnl > 0 ? ['Share', () => { S.shareId = r.id; go('rewards'); }] : null }); checkReady(); renderView(true); } }
  const s = e.target.closest('[data-share]'); if (s) { S.shareId = s.dataset.share; go('rewards'); }
  if (e.target.closest('[data-share-last]')) { const l = [...mine(S.closed)].reverse().find(c => !c.sample) || mine(S.positions)[0] || mine(S.closed).slice(-1)[0]; S.shareId = l && l.id; go('rewards'); }
});

/* ------------------------------------------------------------------ TRADE: Pro terminal (#10–15) */
const PRESETS = {
  'US open 7 PM': [['watch', 3, 8], ['chart', 9, 8], ['book', 4, 8], ['ticket', 4, 12], ['positions', 12, 4], ['news', 4, 4]],
  'Pulse (news-first)': [['news', 8, 12], ['chart', 7, 7], ['ticket', 5, 12], ['positions', 7, 5]],
  'Multi-chart': [['multi', 15, 8], ['ticket', 5, 12], ['positions', 8, 4], ['book', 4, 4], ['wfeed', 3, 4]],
  'Scalper': [['chart', 11, 8], ['book', 4, 12], ['ticket', 5, 12], ['positions', 11, 4]],
  'Volatility': [['chart', 11, 8], ['news', 4, 8], ['ticket', 5, 12], ['positions', 7, 4], ['pnl', 4, 4], ['book', 4, 4]],
};
let PTAB = 'pos';
const PANEL_T = { watch: 'Markets', chart: 'Chart', ticket: 'Order ticket', book: 'Order book', news: 'Market feed', positions: 'Positions', pnl: 'Today’s P&L', multi: 'Multi-chart', wfeed: 'Smart money' };
let NEWSV = 'news';
const COLS = [3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20], ROWS = [3, 4, 5, 6, 7, 8, 9, 12];
const OLD = { s: 3, m: 4, h: 6, l: 8, xl: 12 };
const normLayout = L => L.filter(([id]) => PANEL_T[id]).map(([id, c, r]) => [id, typeof c === 'number' ? c : (OLD[c] || 4), r || (id === 'ticket' ? 12 : 6)]);
const PT = { sym: null, dir: 1, amt: 5000, lev: 3, type: 'Market', lim: 0, trig: 0, tif: 'GTC', ro: false, slip: 0.5, tpsl: true, tpPct: 2, slPct: 1, mins: 30, from: 0, to: 0, n: 5, sl: 0, tp: '' };
const pnlSeries = [], pnlSym = {};
let news = [];

function layouts() { return { ...PRESETS, ...S.layouts }; }
function curLayout() { if (!S.cur) S.cur = JSON.parse(JSON.stringify(layouts()[S.layout] || PRESETS['US open 7 PM'])); S.cur = normLayout(S.cur); return S.cur; }
function buildPro() {
  $('#layoutSel').innerHTML = Object.keys(layouts()).map(k => `<option ${k === S.layout ? 'selected' : ''}>${esc(k)}</option>`).join('');
  const missing = Object.keys(PANEL_T).filter(id => !curLayout().some(([x]) => x === id));
  let add = $('#addPanel');
  if (!add) { add = document.createElement('select'); add.id = 'addPanel'; add.className = 'select'; add.style.width = 'auto'; add.setAttribute('aria-label', 'Add panel'); $('#resetLayout').after(add); add.onchange = () => { if (add.value) { curLayout().push([add.value, 5, 5]); save(); buildPro(); } }; }
  add.innerHTML = `<option value="">+ Add panel</option>` + missing.map(id => `<option value="${id}">${PANEL_T[id]}</option>`).join('');
  add.hidden = !missing.length;
  PT.sym = S.sym;
  if (!PT.sl) PT.sl = defSL(PT.sym, PT.amt, PT.lev);
  $('#proGrid').innerHTML = curLayout().map(([id, c, r], i) => `
    <section class="card panel" data-panel="${id}" data-i="${i}" style="--c:${c};--r:${r}">
      <div class="card__hd" draggable="true"><div class="row"><span class="grip" aria-hidden="true">⋮⋮</span><h3>${PANEL_T[id]}</h3>${panelHd(id)}</div>
      <div class="panel-tools"><button class="btn btn--ghost btn--sm icon-btn" data-resize="${i}" title="Wider / narrower" aria-label="Change width of ${PANEL_T[id]}">⇔</button><button class="btn btn--ghost btn--sm icon-btn" data-resize-h="${i}" title="Taller / shorter" aria-label="Change height of ${PANEL_T[id]}">⇕</button><button class="btn btn--ghost btn--sm icon-btn" data-remove="${i}" title="Remove" aria-label="Remove ${PANEL_T[id]}">×</button></div></div>
      <div class="card__bd">${panelBody(id)}</div>
    </section>`).join('');
  const cv = $('#proChart'); if (cv) attachChart(cv, () => ({ sym: S.sym, range: S.range, lines: [...positionLines(S.sym, true), ...ghostLines()], markers: newsMarkers(S.sym), fitAll: true, onClick: price => chartOrder(price) }));
  const pc = $('#pnlChart'); if (pc) attachChart(pc, () => { const ser = pnlSym[S.sym] || []; return { sym: S.sym, series: ser.length > 1 ? ser : [0, 0], zero: true, fmt: v => srs(v), color: (ser[ser.length - 1] || 0) >= 0 ? 'up' : 'down' }; });
  bindTicket(); bindMulti(); fitPro(); tickPro(true);
}
// Fit the terminal to the visible window: 12 rows share the height left below the toolbar.
function fitPro() {
  const g = $('#proGrid'); if (!g || $('#pro').hidden) return;
  const ok = innerWidth >= 1100 && innerHeight >= 620;
  g.classList.toggle('fit', ok);
  if (!ok) { g.style.setProperty('--rowh', 'auto'); return; }
  const top = g.getBoundingClientRect().top + scrollY; const gap = 12;
  const h = Math.max(480, innerHeight - top - 12);
  g.style.setProperty('--rowh', ((h - gap * 11) / 12) + 'px');
}
function panelHd(id) {
  if (id === 'chart') return `<select class="select" data-pro-sym aria-label="Market" style="width:auto;height:28px">${MK.map(m => `<option value="${m.s}" ${m.s === S.sym ? 'selected' : ''}>${m.n} · ${m.s}</option>`).join('')}</select><span class="num" id="proPx"></span>`;
  if (['book', 'positions', 'news', 'pnl', 'wfeed'].includes(id)) return `<span class="badge">${MAP[S.sym].s}</span>` + (id === 'wfeed' ? `<button type="button" class="tip" data-goto="whales">All wallets</button>` : '');
  if (id === 'multi') return `<div class="seg seg--sm" role="group" aria-label="Split">${[1, 2, 4].map(n => `<button type="button" data-msplit="${n}" aria-pressed="${S.multi.n === n}">${n}</button>`).join('')}</div>`;
  if (id === 'pressure') return `<span class="badge">${MAP[S.sym].s}</span>`;
  if (id === 'wfeed') return `<button type="button" class="tip" data-goto="whales">All wallets</button>`;
  return '';
}
function panelBody(id) {
  switch (id) {
    case 'chart': return `<div class="chart-wrap chart-wrap--fill" title="Drag the red/green lines to move stop-loss and take-profit. Click the chart to place a limit order."><canvas id="proChart" tabindex="0" aria-label="Chart. Drag stop-loss and take-profit lines; click to place a limit order."></canvas></div>`;
    case 'pnl': return `<div class="row row--between"><span class="label">Realised + open · ${MAP[S.sym].n}</span><span class="num" id="pnlNow"></span></div><div class="chart-wrap" style="height:150px"><canvas id="pnlChart" aria-label="Live P&L"></canvas></div>`;
    case 'book': return `<div class="book" id="book"></div><div class="muted" style="font-size:12px;margin-top:6px">${tip('book', 'What the order book shows')}</div>`;
    case 'news': return `<div class="feed-bar"><label class="feed-tog" title="Switch between news and market pressure"><span data-nvl="news" class="${NEWSV === 'news' ? 'on' : ''}">News</span><span class="switch"><input type="checkbox" data-nvt aria-label="Show market pressure" ${NEWSV === 'press' ? 'checked' : ''}><span></span></span><span data-nvl="press" class="${NEWSV === 'press' ? 'on' : ''}">Pressure</span></label></div><div class="news" id="newsList" ${NEWSV === 'news' ? '' : 'hidden'}></div><div id="pressPanel" ${NEWSV === 'press' ? '' : 'hidden'}></div>`;
    case 'positions': return `<div class="seg seg--sm" role="group" aria-label="Positions, orders and algos" id="posTabs" style="margin-bottom:8px">${['pos', 'ord', 'algo'].map(t => `<button type="button" data-ptab="${t}" aria-pressed="${PTAB === t}">${{ pos: 'Open', ord: 'Waiting orders', algo: 'Algos' }[t]} <span class="num muted" data-pcount="${t}"></span></button>`).join('')}</div>
      <div class="table-wrap" id="posPro" ${PTAB === 'pos' ? '' : 'hidden'}></div><div class="table-wrap" id="ordPro" ${PTAB === 'ord' ? '' : 'hidden'}></div><div id="algoList" ${PTAB === 'algo' ? '' : 'hidden'}></div>`;
    case 'watch': return `${mktFilterHTML()}<div class="mkt-list" id="watchList"></div>`;
    case 'ticket': return ticketHTML();
    case 'multi': return multiHTML();
    case 'pressure': return `<div id="pressPanel"></div>`;
    case 'wfeed': return `<div id="wfeedPanel"></div>`;
  }
  return '';
}
function addPending(o, quiet) {
  const px = MAP[o.sym].px; if (!(o.trig > 0)) return toast('Enter a valid price.', { tone: 'red' });
  const p = { id: uid(), sym: o.sym, dir: o.dir, amt: Math.round(o.amt * 100) / 100, lev: o.lev || 1, trig: o.trig, cond: o.trig <= px ? 'le' : 'ge', slLoss: o.slLoss, tpGain: o.tpGain, slPx: o.slPx, tpPx: o.tpPx, fillPx: o.fillPx || null, type: o.type || 'Limit', tif: o.tif || null, ro: o.ro || null, exp: o.exp || null, money: S.money, created: now(), src: o.src || 'limit', label: o.label };
  S.pending.push(p); save();
  if (!quiet) { toast(`${esc(p.type)} order waiting: ${p.dir > 0 ? 'Buy' : 'Sell'} ${MAP[p.sym].s} ${rs(p.amt)} when the price is ${p.cond === 'le' ? 'at or below' : 'at or above'} ${fpx(p.trig)}.`, { tone: 'blue' }); renderView(true); }
  return p;
}
function chartOrder(price) {
  const m = MAP[S.sym]; const below = price < m.px;
  modal(`<div class="modal__bd stack"><h2>Order at ${fpx(price)}</h2><p class="muted" style="margin:0">${esc(m.n)} is at ${fpx(m.px)}. This price is ${Math.abs((price / m.px - 1) * 100).toFixed(2)}% ${below ? 'below' : 'above'}.</p>
    <div class="field"><label class="label" for="coAmt">Amount (₹ in)</label><input class="input num" id="coAmt" value="${F0.format(PT.amt)}" autofocus></div></div>
    <div class="modal__ft"><button class="btn btn--secondary" data-close>Cancel</button><button class="btn btn--green" id="coBuy">${below ? 'Buy if it dips here' : 'Buy if it breaks above'}</button><button class="btn btn--danger" id="coSell">${below ? 'Sell if it breaks below' : 'Sell if it rises here'}</button></div>`, b => {
    const place = dir => { const amt = num($('#coAmt', b).value); closeModal(); addPending({ sym: S.sym, dir, amt, lev: PT.lev, trig: price, slLoss: defSL(S.sym, amt, PT.lev) }); };
    $('#coBuy', b).onclick = () => place(1); $('#coSell', b).onclick = () => place(-1);
  });
}
function startAlgo(o) {
  const a = { id: uid(), ...o, money: S.money, started: now(), filled: 0, slices: 10, done: 0, next: now(), posId: null, tries: 0, status: 'running' };
  if (o.type === 'TWAP') a.every = Math.max(1, o.mins * 60 / 10 / 30) * 1000;
  S.algos.push(a); save();
  toast(o.type === 'TWAP' ? `TWAP started: ${rs(o.amt)} of ${MAP[o.sym].n} over ${o.mins} minutes, in 10 slices.` : `Limit chase started for ${rs(o.amt)} of ${MAP[o.sym].n}.`, { tone: 'blue' });
  renderView(true);
}
function tickAlgos() {
  for (const a of S.algos) {
    if (a.status !== 'running') continue; const m = MAP[a.sym];
    if (a.type === 'TWAP' && now() >= a.next) {
      const slice = Math.round(a.amt / a.slices); const fee = execFee(slice * a.lev, a.sym);
      if (S.bal[a.money] < slice + fee) { a.status = 'stopped'; toast('TWAP stopped: not enough balance.', { tone: 'red' }); continue; }
      let p = S.positions.find(x => x.id === a.posId);
      if (!p) { p = openPos({ sym: a.sym, dir: a.dir, amt: slice, lev: a.lev, money: a.money, src: 'TWAP' }); a.posId = p && p.id; }
      else { S.bal[a.money] -= slice + fee; p.entry = (p.entry * p.amt + m.px * slice) / (p.amt + slice); p.amt += slice; p.feesPaid += fee; }
      if (p) { p.slPx = lossToPx(p.entry, p.dir, p.amt, p.lev, Math.min(a.slLoss ? a.slLoss * p.amt / a.amt : defSL(p.sym, p.amt, p.lev), p.amt * .95)); }
      a.done++; a.filled += slice; a.next = now() + a.every;
      if (a.done >= a.slices) { a.status = 'done'; notify(`TWAP finished: ${rs(a.filled)} of ${m.n} at an average ${fpx(p.entry)}.`, { tone: 'green', ch: 'App' }); }
    }
    if (a.type === 'Chase') {
      a.tries++; const bid = m.px * (1 - a.dir * 0.0002); a.px = bid;
      if (Math.random() < .3 || a.tries > 20) { a.status = 'done'; const p = openPos({ sym: a.sym, dir: a.dir, amt: a.amt, lev: a.lev, entry: bid, slLoss: a.slLoss, tpGain: a.tpGain, money: a.money, src: 'Chase' }); if (p) notify(`Limit chase filled at ${fpx(bid)} after ${a.tries} re-prices. Saved ≈ ${rs(a.amt * a.lev * 0.0002)} in spread vs a market order.`, { tone: 'green', ch: 'App' }); }
    }
  }
}
function closeAll() {
  const ps = mine(S.positions); if (!ps.length) return toast('No open trades to close.');
  let tot = 0; ps.forEach(p => { tot += closePos(p, 'Close all').pnl; });
  toast(`Closed ${ps.length} trade${ps.length > 1 ? 's' : ''}: ${srs(tot)} after fees.`, { tone: tot >= 0 ? 'green' : 'red' }); renderView(true);
}
function cancelAll() {
  const n = mine(S.pending).length + S.algos.filter(a => a.money === S.money && a.status === 'running').length;
  S.pending = S.pending.filter(o => o.money !== S.money); S.algos.forEach(a => { if (a.money === S.money && a.status === 'running') a.status = 'cancelled'; });
  save(); toast(n ? `Cancelled ${n} waiting order${n > 1 ? 's' : ''} and algos.` : 'Nothing to cancel.'); renderView(true);
}
function confirmCloseAll() {
  const ps = mine(S.positions); if (!ps.length) return toast('No open trades to close.');
  const tot = ps.reduce((a, p) => a + pnlOf(p), 0);
  modal(`<div class="modal__bd"><h2>Close all ${ps.length} trades?</h2><p class="muted">Current P&amp;L across them: <b class="${cls(tot)}">${srs(tot)}</b> before closing fees. Waiting orders stay unless you cancel them too.</p></div><div class="modal__ft"><button class="btn btn--secondary" data-close>Keep them</button><button class="btn btn--danger" id="mCA">Close all</button></div>`, b => { $('#mCA', b).onclick = () => { closeModal(); closeAll(); }; });
}
$('#cancelAll').onclick = cancelAll;
$('#layoutSel').onchange = e => { S.layout = e.target.value; S.cur = null; save(); buildPro(); };
$('#resetLayout').onclick = () => { S.cur = null; save(); buildPro(); };
$('#saveLayout').onclick = () => modal(`<form class="modal__bd stack" id="slf"><h2>Save layout</h2><input class="input" id="lname" value="My ${new Date().getHours() >= 18 ? 'evening' : 'day'} layout" autofocus></form><div class="modal__ft"><button class="btn btn--secondary" data-close>Cancel</button><button class="btn" id="lsave">Save</button></div>`, b => {
  const doSave = () => { const n = $('#lname', b).value.trim(); if (!n) return; S.layouts[n] = JSON.parse(JSON.stringify(curLayout())); S.layout = n; save(); closeModal(); buildPro(); toast(`Layout “${esc(n)}” saved.`, { tone: 'green' }); };
  $('#lsave', b).onclick = doSave; $('#slf', b).onsubmit = e => { e.preventDefault(); doSave(); };
});
const grid = $('#proGrid'); let dragI = null;
grid.addEventListener('dragstart', e => { const p = e.target.closest('.panel'); if (!p) return; dragI = +p.dataset.i; p.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(dragI)); });
grid.addEventListener('dragend', () => { $$('.panel', grid).forEach(p => p.classList.remove('dragging', 'drop-target')); });
grid.addEventListener('dragover', e => { const p = e.target.closest('.panel'); if (!p || dragI === null) return; e.preventDefault(); $$('.panel', grid).forEach(x => x.classList.toggle('drop-target', x === p && +p.dataset.i !== dragI)); });
grid.addEventListener('drop', e => { const p = e.target.closest('.panel'); if (!p || dragI === null) return; e.preventDefault(); const to = +p.dataset.i; const L = curLayout(); const [it] = L.splice(dragI, 1); L.splice(to, 0, it); dragI = null; save(); buildPro(); });
grid.addEventListener('click', e => {
  const r = e.target.closest('[data-resize]'); if (r) { const it = curLayout()[+r.dataset.resize]; it[1] = COLS[(COLS.indexOf(it[1]) + 1) % COLS.length] || 4; save(); buildPro(); }
  const rh = e.target.closest('[data-resize-h]'); if (rh) { const it = curLayout()[+rh.dataset.resizeH]; it[2] = ROWS[(ROWS.indexOf(it[2]) + 1) % ROWS.length] || 6; save(); buildPro(); }
  const x = e.target.closest('[data-remove]'); if (x) { curLayout().splice(+x.dataset.remove, 1); save(); buildPro(); }
  const c = e.target.closest('[data-cancel-ord]'); if (c) { S.pending = S.pending.filter(o => o.id !== c.dataset.cancelOrd); save(); renderView(true); }
  const pt = e.target.closest('[data-ptab]'); if (pt) { PTAB = pt.dataset.ptab; $$('#posTabs [data-ptab]').forEach(b => b.setAttribute('aria-pressed', String(b === pt))); ['pos', 'ord', 'algo'].forEach(t => { $({ pos: '#posPro', ord: '#ordPro', algo: '#algoList' }[t]).hidden = t !== PTAB; }); }
  const ca = e.target.closest('[data-cancel-algo]'); if (ca) { const a = S.algos.find(a => a.id === ca.dataset.cancelAlgo); if (a) a.status = 'cancelled'; save(); renderView(true); }
});
grid.addEventListener('change', e => { if (e.target.matches('[data-pro-sym]')) selectSym(e.target.value); });

document.addEventListener('click', e => { const c = e.target.closest('#pendingTable [data-cancel-ord]'); if (c) { S.pending = S.pending.filter(o => o.id !== c.dataset.cancelOrd); save(); renderView(true); } });

function tickPro(full) {
  const m = MAP[S.sym];
  const ps = $('[data-pro-sym]'); if (ps && ps.value !== S.sym) ps.value = S.sym;
  if ($('#proPx')) { $('#proPx').innerHTML = `${fpx(m.px)} <span class="${cls(chg(m))}">${pct(chg(m), 2)}</span>`; }
  drawChart($('#proChart'));
  if ($('#book')) {
    const step = m.px * 0.0003, sp = m.px * 0.0002; const rows = []; const bh = $('#book').parentElement.clientHeight; const LV = clamp(Math.floor((bh - 70) / 2 / 20), 3, 20); const sizes = Array.from({ length: LV }, () => 0.2 + Math.random() * 2);
    const max = Math.max(...sizes);
    for (let i = LV - 1; i >= 0; i--) rows.push(`<div class="book__row book__ask"><i class="book__bar" style="width:${sizes[i] / max * 100}%"></i><span class="down">${fpx(m.px + sp + step * i)}</span><span>${(sizes[i] * 1e5 / m.px * 10).toFixed(2)}</span><span>${rs(sizes[i] * 1e5)}</span></div>`);
    rows.push(`<div class="book__mid num">${fpx(m.px)} <span class="muted" style="font-weight:400;font-size:12px">spread ${fpx(sp * 2)}</span></div>`);
    const bs = Array.from({ length: LV }, () => 0.2 + Math.random() * 2); const bm = Math.max(...bs);
    for (let i = 0; i < LV; i++) rows.push(`<div class="book__row book__bid"><i class="book__bar" style="width:${bs[i] / bm * 100}%"></i><span class="up">${fpx(m.px - sp - step * i)}</span><span>${(bs[i] * 1e5 / m.px * 10).toFixed(2)}</span><span>${rs(bs[i] * 1e5)}</span></div>`);
    $('#book').innerHTML = `<div class="book__row muted"><span>Price</span><span>Size</span><span>Value</span></div>` + rows.join('');
  }
  const nk = S.sym + ':' + news.length + ':' + mine(S.positions).map(p => p.sym).join() + ':' + Math.floor(ticks / 30);
  if ($('#newsList') && (full || $('#newsList')._n !== nk)) { $('#newsList')._n = nk; $('#newsList').innerHTML = symNewsHTML(); }
  if ($('#pressPanel') && (full || ticks % 2 === 0)) $('#pressPanel').innerHTML = pressureHTML(S.sym, false);
  const wk = S.sym + ':' + wfeed.length + ':' + Object.keys(S.follows).filter(k => S.follows[k]).length + ':' + Math.floor(ticks / 30);
  if ($('#wfeedPanel') && (full || $('#wfeedPanel')._k !== wk)) { $('#wfeedPanel')._k = wk; const wl = wfeed.filter(ev => ev.sym === S.sym).slice(0, 12); $('#wfeedPanel').innerHTML = wl.length ? wfeedHTML(wl, true) : `<div class="empty"><b>No smart-money moves in ${MAP[S.sym].n} yet</b>New trades by tracked wallets in this market show up here.</div>`; }
  if ($('[data-mcv]')) tickMulti();
  const tk = $('#ticket'); if (tk && tk._upd) { if (full || (ticks % 3 === 0 && !tk.contains(document.activeElement))) tk._upd(); else { const mk = $('[data-mark]', tk); if (mk) mk.textContent = fpx(MAP[PT.sym].px); } }
  if ($('#posPro')) { renderPositions($('#posPro'), true); const ol = $('#ordPro'); const so = mine(S.pending).filter(o => o.sym === S.sym); const k = so.map(o => o.id).join() + S.sym; if (full || ol._k !== k) { ol._k = k; ol.innerHTML = ordersTableHTML(so); } }
  if ($('#posTabs')) { const n = { pos: mine(S.positions).filter(p => p.sym === S.sym).length, ord: mine(S.pending).filter(o => o.sym === S.sym).length, algo: S.algos.filter(a => a.money === S.money && a.status === 'running' && a.sym === S.sym).length }; $$('[data-pcount]').forEach(e => { e.textContent = n[e.dataset.pcount] ? n[e.dataset.pcount] : ''; }); }
  if ($('#pnlNow')) { const ser = pnlSym[S.sym] || []; const v = ser[ser.length - 1] || 0; $('#pnlNow').textContent = srs(v); $('#pnlNow').className = 'num ' + cls(v); drawChart($('#pnlChart')); }
  if ($('#algoList')) {
    const al = S.algos.filter(a => a.money === S.money && a.sym === S.sym).slice(-6).reverse();
    $('#algoList').innerHTML = al.length ? al.map(a => `<div class="algo"><div class="row row--between"><span><b>${a.type === 'Chase' ? 'Limit chase' : a.type}</b> · ${a.dir > 0 ? 'Buy' : 'Sell'} ${MAP[a.sym].n} ${rs(a.amt)}</span><span class="badge ${a.status === 'running' ? 'badge--blue' : a.status === 'done' ? 'badge--green' : ''}">${a.status}</span></div>
      ${a.type === 'TWAP' ? `<div class="progress"><i style="width:${a.done / a.slices * 100}%"></i></div><div class="row row--between muted" style="font-size:12px"><span>${a.done}/${a.slices} slices · ${rs(a.filled)} filled</span>${a.status === 'running' ? `<button class="btn btn--ghost btn--sm" data-cancel-algo="${a.id}">Stop</button>` : ''}</div>` : `<div class="muted" style="font-size:12px">${a.status === 'running' ? `Resting at ${fpx(a.px || MAP[a.sym].px)} · re-priced ${a.tries}×` : `Re-priced ${a.tries}×`}</div>`}</div>`).join('') : `<div class="empty" style="padding:16px"><b>No algos running</b>Start a TWAP or limit chase from the order ticket, or type “buy ₹5 lakh of gold over 30 minutes” in the command bar.</div>`;
  }
  if ($('#watchList')) { if (full) $('#watchList').innerHTML = mktListHTML(); else MK.forEach(x => { const p = $(`#watchList [data-px="${x.s}"]`); if (p) { p.textContent = fpx(x.px); const e = $(`#watchList [data-chg="${x.s}"]`); e.textContent = pct(chg(x), 2); e.className = cls(chg(x)); } }); }
}

/* ------------------------------------------------------------------ News (#15) */
const NEWS_POOL = [
  ['red', 'Fed rate decision due at 12:30 AM IST tonight', 'GOLD'],
  ['red', 'NVIDIA reports earnings after the US close (2:30 AM IST)', 'NVDA'],
  ['red', 'Tesla deliveries miss estimates; shares slide before the US open', 'TSLA'],
  ['red', 'US jobs data comes in well above forecasts', '*'],
  ['amber', 'Bitcoin ETF inflows rise for a third straight day', 'BTC'],
  ['amber', 'Apple supplier comments point to softer iPhone demand', 'AAPL'],
  ['amber', 'Gold steadies as the dollar eases', 'GOLD'],
  ['amber', 'US CPI data due Wednesday, 7 PM IST', '*'],
  ['amber', 'Ethereum upgrade date confirmed by core developers', 'ETH'],
  ['green', 'Solana developer activity steady, per weekly report', 'SOL'],
  ['green', 'Silver tracks gold; industrial demand outlook unchanged', 'SILVER'],
  ['green', 'Analysts publish NVIDIA earnings previews', 'NVDA'],
  ['green', 'Tesla to hold annual shareholder Q&A next month', 'TSLA'],
];
news = NEWS_POOL.slice(0, 10).map(([imp, h, sym], i) => ({ imp, h, sym, t: now() - (i * 17 + 3) * 60e3 }));
const rankedNews = () => [...news].sort((a, b) => ({ red: 0, amber: 1, green: 2 }[a.imp] - { red: 0, amber: 1, green: 2 }[b.imp]) || b.t - a.t);
function maybeNews() {
  if (Math.random() > 1 / 35) return;
  const [imp, h, sym] = NEWS_POOL[Math.floor(Math.random() * NEWS_POOL.length)];
  const n = enrichNews({ imp, h, sym, t: now() }); news.unshift(n); news = news.slice(0, 30);
  if (imp === 'red') S.alerts.filter(a => a.news && (a.sym === sym || sym === '*') && !a.newsSent?.includes(h)).forEach(a => { a.newsSent = [...(a.newsSent || []), h]; pushPhone(a.ch, `🔴 Market-moving: ${h}`); });
}

/* ------------------------------------------------------------------ Plain-language parser (#20) + command bar (#10) */
function parseOrder(text) {
  let t = ' ' + text.toLowerCase().replace(/,/g, '').replace(/₹|\brs\.?|\binr\b|rupees?/g, ' ') + ' ';
  const out = { missing: [] };
  out.dir = /\b(sell|short|down|bearish)\b/.test(t) ? -1 : /\b(buy|long|up|bullish)\b/.test(t) ? 1 : 0;
  const m = MK.find(m => m.al.some(a => new RegExp('\\b' + a + '\\b').test(t))); out.sym = m && m.s;
  const tw = t.match(/\bover\s+(\d+(?:\.\d+)?)\s*(minutes?|mins?|m|hours?|hrs?|h)\b/);
  if (tw) { out.twap = +tw[1] * (/^h/.test(tw[2]) ? 60 : 1); t = t.replace(tw[0], ' '); }
  const at = t.match(/(?:\bat|@)\s*(\d+(?:\.\d+)?)/); if (at) { out.trigPx = +at[1]; t = t.replace(at[0], ' '); }
  const cond = t.match(/\b(drops?|falls?|dips?|goes down|rises?|climbs?|goes up|jumps?)\s*(?:by\s*)?(\d+(?:\.\d+)?)\s*%/);
  if (cond) { out.condPct = +cond[2]; out.condDir = /drop|fall|dip|down/.test(cond[1]) ? -1 : 1; t = t.replace(cond[0], ' '); }
  const lv = t.match(/(\d+(?:\.\d+)?)\s*x\b/); if (lv) { out.lev = clamp(Math.round(+lv[1]), 1, 20); t = t.replace(lv[0], ' '); }
  const am = t.match(/(\d+(?:\.\d+)?)\s*(k|thousand|lakhs?|lacs?|l|cr|crore)?\b(?!\s*%)/);
  if (am) { const mult = { k: 1e3, thousand: 1e3, l: 1e5, lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5, cr: 1e7, crore: 1e7 }[am[2]] || 1; out.amt = Math.round(+am[1] * mult); }
  if (!out.dir) out.missing.push('buy or sell'); if (!out.sym) out.missing.push('a market'); if (!out.amt) out.missing.push('an amount');
  out.lev = out.lev || 1; out.ok = !out.missing.length;
  if (out.ok) {
    const mk = MAP[out.sym];
    if (out.condPct) { out.trig = mk.px * (1 + out.condDir * out.condPct / 100); }
    else if (out.trigPx) out.trig = out.trigPx;
    out.desc = `${out.dir > 0 ? 'Buy' : 'Sell'} <b>${rs(out.amt)}</b> of <b>${esc(mk.n)}</b>${out.lev > 1 ? ` at ${out.lev}x` : ''}` +
      (out.twap ? `, spread over <b>${out.twap} minutes</b> (TWAP)` : out.trig ? ` when the price ${out.trig < mk.px ? 'drops to' : 'rises to'} <b>${fpx(out.trig)}</b>${out.condPct ? ` (${out.condDir < 0 ? '−' : '+'}${out.condPct}% from ${fpx(mk.px)})` : ''}` : ' now, at market') + `. Stop-loss: −${rs(defSL(out.sym, out.amt, out.lev)).replace('−', '')}.`;
  }
  return out;
}
function runParsed(p) {
  const base = { sym: p.sym, dir: p.dir, amt: p.amt, lev: p.lev, slLoss: defSL(p.sym, p.amt, p.lev) };
  if (p.twap) return startAlgo({ ...base, type: 'TWAP', mins: p.twap });
  if (p.trig) return addPending({ ...base, trig: p.trig, src: 'typed' });
  return reviewTrade(base);
}
const CMDS = [
  ...VIEWS.map((v, i) => ({ g: 'Go to', k: { overview: 'Feature map', onboard: 'Get started (qualifier + UPI onboarding)', trade: 'Trade', portfolio: 'Portfolio', automate: 'Automate (rules, alerts, bots)', ai: 'AI & Feed', radar: 'Radar (funding, events, predictions)', whales: 'Smart money', rewards: 'Rewards', trust: 'Account & wallet' }[v], key: i < 8 ? String(i + 1) : null, run: () => go(v) })),
  { g: 'Trade', k: 'Pulse mode (news-first layout)', run: () => fmGo('pro:pulse') },
  { g: 'Trade', k: 'Multi-chart layout', run: () => fmGo('pro:multi') },
  { g: 'Account', k: 'Bridge from another chain (LI.FI)', run: () => { go('trust'); bridgeModal(); } },
  { g: 'Mode', k: 'Switch to Pro terminal', key: 'P', run: () => go('trade', 'pro') },
  { g: 'Mode', k: 'Switch to Simple mode', run: () => go('trade', 'simple') },
  { g: 'Mode', k: 'Use practice money', key: 'M', run: () => setMoney('practice') },
  { g: 'Mode', k: 'Use real money', run: () => setMoney('real') },
  { g: 'Trading', k: 'Close all positions', key: 'X', run: confirmCloseAll },
  { g: 'Trading', k: 'Cancel all orders and algos', key: 'C', run: cancelAll },
  { g: 'Trading', k: 'Share my last P&L card', run: () => { const l = [...mine(S.closed)].reverse().find(c => !c.sample); S.shareId = l && l.id; go('rewards'); } },
  { g: 'Account', k: 'Download tax report', run: () => go('trust') },
  { g: 'Account', k: 'Create a WhatsApp alert', run: () => { go('trust'); setTimeout(() => $('#alPct').focus(), 50); } },
  { g: 'App', k: 'Toggle dark mode', run: () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark') },
  { g: 'App', k: 'Keyboard shortcuts', key: '?', run: () => showKeys() },
  ...MK.map(m => ({ g: 'Markets', k: `${m.n} (${m.s})`, run: () => { selectSym(m.s); if (S.view !== 'trade') go('trade'); } })),
];
let cmdSel = 0, cmdItems = [];
function openCmd(pre = '') { $('#cmd').hidden = false; $('#cmdInput').value = pre; renderCmd(); $('#cmdInput').focus(); }
const closeCmd = () => { $('#cmd').hidden = true; };
function renderCmd() {
  const q = $('#cmdInput').value.trim(); const p = q ? parseOrder(q) : null;
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  let items = CMDS.filter(c => words.every(w => (c.g + ' ' + c.k).toLowerCase().includes(w)));
  if (p && p.ok) items = [{ g: 'Order', k: p.twap ? 'Start TWAP' : p.trig ? 'Place waiting order' : 'Review trade', key: '↵', run: () => runParsed(p) }, ...items];
  cmdItems = items.slice(0, 12); cmdSel = 0;
  let html = ''; let lastG = '';
  if (p && p.ok) html += `<div class="cmd__parsed">${p.desc}<div class="muted" style="font-size:12px;margin-top:4px">${S.money === 'practice' ? 'Practice money' : 'Real money'} · you’ll see fees before it’s placed</div></div>`;
  else if (p && q.length > 3 && (p.dir || p.sym)) html += `<div class="cmd__parsed muted">To make an order, add ${p.missing.join(', ')}. Example: “NVDA buy 2000” or “Buy ₹2,000 of Gold if it drops 2%”.</div>`;
  cmdItems.forEach((c, i) => { if (c.g !== lastG) { html += `<div class="cmd__group">${c.g}</div>`; lastG = c.g; } html += `<button type="button" class="cmd__item" role="option" data-ci="${i}" aria-selected="${i === 0}">${esc(c.k)}${c.key ? `<span class="muted"><kbd>${c.key}</kbd></span>` : ''}</button>`; });
  $('#cmdList').innerHTML = html || '<div class="empty">No commands match.</div>';
}
const runCmd = i => { const c = cmdItems[i]; if (!c) return; closeCmd(); c.run(); };
$('#cmdInput').addEventListener('input', renderCmd);
$('#cmdInput').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cmdSel = clamp(cmdSel + (e.key === 'ArrowDown' ? 1 : -1), 0, cmdItems.length - 1); $$('.cmd__item').forEach((b, i) => b.setAttribute('aria-selected', String(i === cmdSel))); $$('.cmd__item')[cmdSel]?.scrollIntoView({ block: 'nearest' }); }
  if (e.key === 'Enter') { e.preventDefault(); runCmd(cmdSel); }
});
$('#cmdList').addEventListener('click', e => { const b = e.target.closest('[data-ci]'); if (b) runCmd(+b.dataset.ci); });
$('#cmd').addEventListener('click', e => { if (e.target.id === 'cmd') closeCmd(); });
$('#openCmd').onclick = () => openCmd();

function showKeys() {
  const K = [['/', 'Command bar (also ⌘K / Ctrl K)'], ['1 – 7', 'Switch section'], ['P', 'Toggle Simple / Pro'], ['M', 'Toggle practice / real money'], ['J / K', 'Next / previous market'], ['B', 'Set direction Up / Buy'], ['S', 'Set direction Down / Sell'], ['X', 'Close all positions'], ['C', 'Cancel all orders'], ['T', 'Toggle dark mode'], ['?', 'This list'], ['Esc', 'Close dialogs']];
  modal(`<div class="modal__bd"><h2>Keyboard shortcuts</h2><dl style="margin:12px 0 0">${K.map(([k, d]) => `<div class="kv"><dt>${d}</dt><dd><kbd>${k}</kbd></dd></div>`).join('')}</dl></div><div class="modal__ft"><button class="btn" data-close>Done</button></div>`);
}
document.addEventListener('click', e => { if (e.target.closest('[data-show-keys]')) showKeys(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeCmd(); closeModal(); pop.hidden = true; return; }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmd(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = (e.target.tagName || '').toLowerCase();
  if (['input', 'textarea', 'select'].includes(tag) || e.target.isContentEditable || !$('#cmd').hidden || !$('#modal').hidden) return;
  const k = e.key;
  if (k === '/') { e.preventDefault(); openCmd(); }
  else if (/^[1-8]$/.test(k)) go(VIEWS[+k - 1]);
  else if (k === '?') showKeys();
  else if (k === 'p' || k === 'P') { if (S.view !== 'trade') go('trade'); setLevel(S.level === 'pro' ? 'simple' : 'pro'); }
  else if (k === 'm' || k === 'M') setMoney(S.money === 'practice' ? 'real' : 'practice');
  else if (k === 't' || k === 'T') setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  else if (k === 'x' || k === 'X') confirmCloseAll();
  else if (k === 'c' || k === 'C') cancelAll();
  else if (k === 'j' || k === 'k') { const i = MK.findIndex(m => m.s === S.sym); selectSym(MK[(i + (k === 'j' ? 1 : MK.length - 1)) % MK.length].s); }
  else if ((k === 'b' || k === 's') && S.view === 'trade') { const d = k === 'b' ? 1 : -1; if (S.level === 'pro') { PT.dir = d; buildPro(); } else { FM.dir = d; renderSimple(true); } }
});

/* ------------------------------------------------------------------ ONBOARDING (#1) */
const O = { step: 0, t0: null, phone: '', otpSent: false, pan: '', name: '', consent: false, kycDone: false, app: 'PhonePe', amount: 500, paid: false, tdir: 1, tamt: 250, tEnd: null };
const STEPS = ['Phone', 'PAN & e-KYC', 'Add ₹ via UPI', 'First trade', 'Done'];
function onbGoStep(i) {
  if (i < 0) { O.mode = null; O.qualDone = false; O.step = 0; return renderOnb(); }
  i = Math.min(i, 5); O.mode = 'create'; startTimer();
  if (i === 0) { O.qualDone = false; O.step = 0; S.qual = {}; }
  else { O.qualDone = true; O.step = i - 1; if (i === 5 && !O.tEnd) O.tEnd = now(); }
  renderOnb();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-ostep]'); if (b && !b.disabled) onbGoStep(+b.dataset.ostep); });
const elapsed = () => { if (!O.t0) return '0:00'; const s = Math.floor(((O.tEnd || now()) - O.t0) / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function startTimer() { if (!O.t0) O.t0 = now(); }
function renderOnb() {
  if ((S.qual.ans || []).length >= 4 && S.qual.deskSeen !== false) O.qualDone = O.qualDone || (S.qual.ans[1] !== '₹50L+' || S.qual.deskSeen);
  const qual = !S.user && !O.qualDone; const at = qual ? 0 : O.step + 1;
  const flow = !S.user && (O.mode === 'create' || O.qualDone);
  $('#onbSteps').innerHTML = flow ? ['About you', ...STEPS].map((s, i) => `<button type="button" class="step ${i < at ? 'done' : i === at ? 'active' : ''}" data-ostep="${i}" aria-current="${i === at ? 'step' : 'false'}"><i aria-hidden="true">${i < at ? '✓' : ''}</i><span>${s}</span></button>`).join('') : '';
  $('#onbNav').innerHTML = flow ? `<button type="button" class="btn btn--ghost btn--sm" data-ostep="${at - 1}">← Back</button><span class="muted" style="font-size:12px">Preview any step without filling it in</span><button type="button" class="btn btn--secondary btn--sm" data-ostep="${at + 1}" ${at >= 5 ? 'disabled' : ''}>Next →</button>` : '';
  if (qual && O.mode === 'create') { $('#onbTimer').innerHTML = `<span class="timer">${elapsed()}</span>`; return renderQual(); }
  $('#onbTimer').innerHTML = `<span class="timer">${elapsed()}</span>`;
  const c = $('#onbCard');
  if (!S.user && !O.mode && O.step === 0 && !O.qualDone) {
    $('#onbSteps').innerHTML = ''; $('#onbTimer').innerHTML = '';
    c.innerHTML = `<div class="card__bd stack auth"><h2>Welcome to BharatLiquid</h2><p class="muted">Trade crypto and global markets from one INR account.</p>
      <button type="button" class="btn btn--lg btn--block" data-onb="create">Create an account</button>
      <button type="button" class="btn btn--secondary btn--lg btn--block" data-onb="login">Log in</button>
      <p class="muted" style="font-size:12px;margin:0">New accounts take about a minute: four quick questions, phone, PAN and Aadhaar e-KYC, then rupees by UPI.</p></div>`;
    return;
  }
  if (!S.user && O.mode === 'login') {
    $('#onbSteps').innerHTML = ''; $('#onbTimer').innerHTML = '';
    c.innerHTML = `<div class="card__bd stack auth"><h2>Log in</h2><div class="field"><label class="label" for="lPhone">Mobile number</label><div class="input-group"><span class="prefix">+91</span><input class="input num" id="lPhone" inputmode="numeric" maxlength="10" placeholder="98765 43210" style="padding-left:44px"></div></div>
      ${O.lOtp ? `<div class="field"><label class="label" for="lOtp">OTP <span class="badge badge--outline">Demo OTP: 123456</span></label><input class="input num" id="lOtp" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></div><button type="button" class="btn btn--lg btn--block" data-onb="loginverify">Log in</button>` : `<button type="button" class="btn btn--lg btn--block" data-onb="loginotp">Send OTP</button>`}
      <button type="button" class="tip" data-onb="back" style="justify-self:start">← Back</button></div>`;
    return;
  }
  if (S.user && O.step === 0) {
    $('#onbSteps').innerHTML = ''; $('#onbTimer').innerHTML = '';
    c.innerHTML = `<div class="card__bd stack"><div class="row"><span class="trust-badge__ic">✓</span><div><b>${esc(S.user.name)}, you’re set up</b><div class="muted" style="font-size:13px">PAN ${esc(S.user.pan)} · bank ${esc(myBank())} · real balance ${rs(S.bal.real)}</div></div></div>
      <div class="row"><button class="btn" data-dep="inr">Add funds</button><button class="btn btn--secondary" data-goto="trade">Go to Trade</button><button class="btn btn--ghost" data-onb="restart">Run the flow again</button><button class="btn btn--ghost" data-onb="logout">Log out</button></div></div>`;
    return;
  }
  const m = MAP.BTC;
  const steps = [
    () => `<div class="card__bd stack"><h2 style="margin:0;font-size:20px">Start with your mobile number</h2>
      <div class="field"><label class="label" for="oPhone">Mobile number</label><div class="input-group"><span class="prefix">+91</span><input class="input num" id="oPhone" inputmode="numeric" maxlength="10" placeholder="98765 43210" style="padding-left:44px" value="${esc(O.phone)}"></div></div>
      ${O.otpSent ? `<div class="field"><label class="label" for="oOtp">OTP sent by SMS <span class="badge badge--outline">Demo OTP: 123456</span></label><input class="input num" id="oOtp" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></div><button class="btn btn--lg" data-onb="verify">Verify</button>` : `<button class="btn btn--lg" data-onb="otp">Send OTP</button>`}
      <p class="muted" style="margin:0;font-size:12px">The timer starts when you begin. Goal: trading in about a minute.</p></div>`,
    () => `<div class="card__bd stack"><h2 style="margin:0;font-size:20px">Verify your identity</h2>
      <button class="btn btn--secondary btn--lg" data-onb="scan">📷 Scan PAN card</button>
      <div class="grid g-2" style="gap:8px"><div class="field"><label class="label" for="oPan">PAN</label><input class="input num" id="oPan" maxlength="10" placeholder="ABCDE1234F" value="${esc(O.pan)}" style="text-transform:uppercase"></div>
      <div class="field"><label class="label" for="oName">Name as on PAN</label><input class="input" id="oName" value="${esc(O.name)}"></div></div>
      <label class="row" style="font-size:13px;align-items:flex-start"><input type="checkbox" id="oConsent" ${O.consent ? 'checked' : ''} style="margin-top:3px"> I agree to complete Aadhaar e-KYC through DigiLocker. Your Aadhaar number is never stored.</label>
      <div id="kycChecks"></div>
      <button class="btn btn--lg" data-onb="kyc">Verify with DigiLocker</button></div>`,
    () => `<div class="card__bd stack"><h2 style="margin:0;font-size:20px">Add rupees via UPI</h2>
      <div class="upi-apps">${['PhonePe', 'Google Pay', 'Paytm', 'BHIM'].map(a => `<button type="button" class="upi-app" data-upi="${a}" aria-pressed="${O.app === a}"><b>${a.split(' ').map(w => w[0]).join('')}</b>${a}</button>`).join('')}</div>
      <div class="field"><label class="label" for="oAmt">Amount</label><div class="input-group"><span class="prefix">₹</span><input class="input input--lg num" id="oAmt" inputmode="numeric" value="${F0.format(O.amount)}"></div>
      <div class="chips">${[500, 1000, 2000, 5000].map(v => `<button type="button" class="chip" data-oamt="${v}" aria-pressed="${O.amount === v}">₹${F0.format(v)}</button>`).join('')}</div></div>
      <div class="note">Money comes in from your own bank over UPI, in rupees. No foreign remittance on your side. Withdrawals go back to this same bank account.</div>
      <div id="payState"></div>
      <button class="btn btn--lg" data-onb="pay">Pay ₹${F0.format(O.amount)} with ${O.app}</button></div>`,
    () => `<div class="card__bd stack"><h2 style="margin:0;font-size:20px">Your first trade</h2>
      <p class="uod__q" style="font-size:20px">Will Bitcoin go up or down?</p><div class="muted num">${fpx(m.px)} · <span class="${cls(chg(m))}">${pct(chg(m), 2)} today</span></div>
      <div class="uod__dir"><button type="button" class="dir-btn dir-btn--up" data-odir="1" aria-pressed="${O.tdir === 1}">▲ Up</button><button type="button" class="dir-btn dir-btn--down" data-odir="-1" aria-pressed="${O.tdir === -1}">▼ Down</button></div>
      <div class="chips">${[100, 250, 400].map(v => `<button type="button" class="chip" data-otamt="${v}" aria-pressed="${O.tamt === v}">₹${v}</button>`).join('')}</div>
      <div class="worst"><div class="label">Most you can lose</div><div class="worst__big">${rs(defSL('BTC', O.tamt, 1))}</div><div class="muted" style="font-size:13px">Stop-loss is on: we’ll close it if you’re down ${rs(defSL('BTC', O.tamt, 1))}. Fees to open and close, incl. GST: ${r2(feesFor(O.tamt, 1, 'BTC').total)}.</div></div>
      <button class="btn btn--lg ${O.tdir > 0 ? 'btn--green' : 'btn--danger'}" data-onb="trade">Place ${rs(O.tamt)} trade</button>
      <button class="btn btn--ghost" data-onb="skiptrade">Skip for now</button></div>`,
    () => `<div class="card__bd stack" style="text-align:center"><div style="font-size:40px">🎉</div><h2 style="margin:0;font-size:24px;letter-spacing:-.6px">You went from sign-up to ${O.tradeDone ? 'first trade' : 'funded account'} in ${elapsed()}</h2>
      <p class="muted" style="margin:0">${O.tradeDone ? 'Your Bitcoin trade is live with a stop-loss.' : 'Your account is funded.'} Want to learn first? Practice mode gives you ₹1,00,000 in play money.</p>
      <div class="row" style="justify-content:center;flex-wrap:wrap"><button class="btn" data-onb="seetrade">See my trade</button><button class="btn btn--secondary" data-onb="practice">Try practice mode</button></div></div>`,
  ];
  c.innerHTML = steps[O.step]();
}
$('#onbCard').addEventListener('input', e => {
  startTimer();
  if (e.target.id === 'oPhone') O.phone = e.target.value.replace(/\D/g, '').slice(0, 10);
  if (e.target.id === 'oPan') O.pan = e.target.value.toUpperCase();
  if (e.target.id === 'oName') O.name = e.target.value;
  if (e.target.id === 'oAmt') { O.amount = num(e.target.value); $('[data-onb="pay"]').textContent = `Pay ₹${F0.format(O.amount)} with ${O.app}`; }
  if (e.target.id === 'oConsent') O.consent = e.target.checked;
  if (e.target.id === 'oOtp' && e.target.value.length === 6) $('[data-onb="verify"]').click();
});
$('#onbCard').addEventListener('change', e => { if (e.target.id === 'oConsent') O.consent = e.target.checked; });
$('#onbCard').addEventListener('click', e => {
  const u = e.target.closest('[data-upi]'); if (u) { O.app = u.dataset.upi; renderOnb(); return; }
  const a = e.target.closest('[data-oamt]'); if (a) { O.amount = +a.dataset.oamt; renderOnb(); return; }
  const d = e.target.closest('[data-odir]'); if (d) { O.tdir = +d.dataset.odir; renderOnb(); return; }
  const ta = e.target.closest('[data-otamt]'); if (ta) { O.tamt = +ta.dataset.otamt; renderOnb(); return; }
  const b = e.target.closest('[data-onb]'); if (!b) return; startTimer();
  const act = b.dataset.onb;
  if (act === 'otp') { if (!/^[6-9]\d{9}$/.test(O.phone)) return toast('Enter a 10-digit Indian mobile number.', { tone: 'red' }); O.otpSent = true; renderOnb(); setTimeout(() => $('#oOtp')?.focus(), 30); }
  if (act === 'verify') { if ($('#oOtp').value !== '123456') return toast('That OTP doesn’t match. Use 123456 in this demo.', { tone: 'red' }); O.step = 1; renderOnb(); }
  if (act === 'scan') { b.innerHTML = '<span class="spinner"></span> Reading PAN…'; setTimeout(() => { O.pan = 'ABCPR' + (1000 + Math.floor(Math.random() * 8999)) + 'K'; O.name = 'Ravi Kumar'; O.consent = true; renderOnb(); toast('PAN read from photo. Check the details.', { tone: 'green' }); }, 800); }
  if (act === 'kyc') {
    if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(O.pan)) return toast('PAN should look like ABCDE1234F.', { tone: 'red' });
    if (!O.name.trim()) return toast('Add your name as it appears on your PAN.', { tone: 'red' });
    if (!O.consent) return toast('Tick the e-KYC consent to continue.', { tone: 'red' });
    b.disabled = true; const items = ['PAN verified with Income Tax records', 'Name matches PAN', 'Aadhaar e-KYC via DigiLocker', 'Risk profile: first-time trader (Simple mode on)'];
    let i = 0; const box = $('#kycChecks');
    const stepK = () => { box.innerHTML = items.map((t, j) => `<div class="check"><span class="check__i ${j < i ? '' : 'check__i--pending'}">${j < i ? '✓' : j === i ? '<span class="spinner" style="width:12px;height:12px"></span>' : '·'}</span>${t}</div>`).join(''); if (i++ < items.length) setTimeout(stepK, 420); else { O.step = 2; renderOnb(); } };
    stepK();
  }
  if (act === 'pay') {
    if (!(O.amount >= 100)) return toast('Minimum is ₹100.', { tone: 'red' });
    b.disabled = true; $('#payState').innerHTML = `<div class="note row"><span class="spinner"></span> Waiting for you to approve ₹${F0.format(O.amount)} in ${O.app}…</div>`;
    setTimeout(() => {
      S.bal.real += O.amount; S.user = { name: O.name.trim() || 'Ravi Kumar', pan: O.pan.slice(0, 2) + '•••••' + O.pan.slice(-3), bank: 'HDFC ••' + (4000 + Math.floor(Math.random() * 999)), at: now(), phone: O.phone };
      S.deposits = [...(S.deposits || []), { amt: O.amount, t: now(), app: O.app }]; save();
      toast(`₹${F0.format(O.amount)} added from ${S.user.bank}. Withdrawals go back to this same account.`, { tone: 'green' });
      O.step = 3; O.tamt = Math.min(O.tamt, Math.floor(O.amount * .8)); renderOnb(); renderHeader();
    }, 1300);
  }
  if (act === 'trade') { const p = openPos({ sym: 'BTC', dir: O.tdir, amt: O.tamt, lev: 1, slLoss: defSL('BTC', O.tamt, 1), money: 'real', src: 'onboarding' }); if (p) { O.tradeDone = true; O.tEnd = now(); O.step = 4; renderOnb(); } }
  if (act === 'skiptrade') { O.tEnd = now(); O.step = 4; renderOnb(); }
  if (act === 'seetrade') { O.step = 0; S.money = 'practice'; setMoney('real'); go('trade', 'simple'); }
  if (act === 'practice') { O.step = 0; setMoney('practice'); go('trade', 'simple'); }
  if (act === 'create') { O.mode = 'create'; renderOnb(); }
  if (act === 'login') { O.mode = 'login'; O.lOtp = false; renderOnb(); }
  if (act === 'back') { O.mode = null; renderOnb(); }
  if (act === 'loginotp') { const ph = ($('#lPhone').value || '').replace(/\D/g, ''); if (!/^[6-9]\d{9}$/.test(ph)) return toast('Enter a 10-digit Indian mobile number.', { tone: 'red' }); O.lPhone = ph; O.lOtp = true; renderOnb(); setTimeout(() => $('#lOtp') && $('#lOtp').focus(), 30); }
  if (act === 'loginverify') { if ($('#lOtp').value !== '123456') return toast('That OTP doesn’t match. Use 123456 in this demo.', { tone: 'red' }); S.user = { name: 'Ravi Kumar', pan: 'AB•••••26K', bank: 'HDFC ••4821', at: now(), phone: O.lPhone }; if (!S.deposits || !S.deposits.length) { S.bal.real += 5000; S.deposits = [{ amt: 5000, t: now() - 86400e3, app: 'PhonePe' }]; } O.mode = null; save(); toast('Welcome back, Ravi. KYC verified · HDFC ••4821.', { tone: 'green' }); renderHeader(); renderOnb(); }
  if (act === 'logout') { S.user = null; O.mode = null; Object.assign(O, { qualDone: false, step: 0 }); save(); setMoney('practice'); toast('Logged out. Practice money stays available.'); renderOnb(); }
  if (act === 'restart') { S.qual = {}; O.mode = 'create'; Object.assign(O, { qualDone: false, step: 0, t0: null, tEnd: null, otpSent: false, phone: '', pan: '', name: '', consent: false, tradeDone: false }); S.user = null; save(); setMoney('practice'); renderOnb(); }
  if (act === 'addmore') { const keep = S.user; Object.assign(O, { step: 2, t0: now(), tEnd: null, name: keep.name, pan: 'ABCPR0000K' }); renderOnb(); }
});

/* ------------------------------------------------------------------ AI (#17–21) */
function renderBrief() {
  const watch = [...new Set([...S.positions.map(p => p.sym), 'NVDA', 'TSLA', 'GOLD', 'BTC'])];
  const movers = watch.map(s => MAP[s]).sort((a, b) => Math.abs(chg(b)) - Math.abs(chg(a))).slice(0, 3);
  $('#brief').innerHTML = `<div class="muted" style="font-size:12px;margin-bottom:4px">3 things that moved your watchlist while you slept · covers 7 PM – 6 AM IST</div>` + movers.map((m, i) => {
    const n = news.find(x => x.sym === m.s); const p = S.positions.find(p => p.sym === m.s && p.slPx);
    return `<div class="brief-item"><span class="brief-item__n">${i + 1}</span><div><b>${esc(m.n)} ${pct(chg(m))}</b> ${n ? '· ' + esc(n.h) : '· No major headline; the move tracked the wider market.'}${p ? `<div class="muted" style="font-size:12px">Your stop-loss is ${Math.abs((p.slPx / m.px - 1) * 100).toFixed(1)}% away.</div>` : ''}</div><button class="btn btn--ghost btn--sm" data-ask="Why did ${esc(m.n)} ${chg(m) >= 0 ? 'rise' : 'fall'} today?">Ask</button></div>`;
  }).join('');
}
function answer(q) {
  const ql = q.toLowerCase(); const m = MK.find(x => x.al.some(a => ql.includes(a))) || MAP[S.sym]; const c = chg(m);
  const n = news.filter(x => x.sym === m.s || x.sym === '*').sort((a, b) => ({ red: 0, amber: 1, green: 2 }[a.imp] - { red: 0, amber: 1, green: 2 }[b.imp]))[0];
  const term = Object.entries({ funding: 'funding', 'stop': 'stoploss', 'leverage': 'leverage', 'multiplier': 'leverage', 'liquidat': 'liq', 'auto-close': 'liq', 'order book': 'book', 'twap': 'twap', 'chase': 'chase', 'fee': 'fee', 'break even': 'breakeven', 'break-even': 'breakeven', 'take-profit': 'takeprofit', 'take profit': 'takeprofit' }).find(([k]) => ql.includes(k));
  if (term && /what|mean|explain|how/.test(ql)) { const [h, d] = TIPS[term[1]]; return [`<b>${h}:</b> ${d}`, 'BL glossary']; }
  if (/why|fall|fell|drop|down|rise|rose|up|jump|move/.test(ql)) return [`${esc(m.n)} is <b class="${cls(c)}">${pct(c)}</b> today. ${n ? `The biggest item in today’s feed: “${esc(n.h)}”.` : 'There’s no single headline; it moved with the wider market.'} Yesterday it moved ${pct(m.y)}.`, n ? `BL news feed (simulated), ${ago(n.t)}` : 'BL price data (simulated)'];
  if (/risk|safe|volatil|how much could/.test(ql)) { const d = m.vol * 100; return [`${esc(m.n)} typically moves about <b>±${d.toFixed(1)}%</b> in a day. On ₹1,000 at 1x that’s about ±${rs(10 * d)}; at 5x, ±${rs(50 * d)}. A stop-loss caps the downside.`, 'BL price data (simulated)']; }
  if (/chart|this|trend|screen/.test(ql)) { const d = m.hist.slice(-S.range); const hi = Math.max(...d), lo = Math.min(...d); const ch = (d[d.length - 1] / d[0] - 1) * 100; return [`On this ${S.range / 60}-minute chart, ${esc(m.n)} ranged ${fpx(lo)}–${fpx(hi)} and is ${pct(ch, 2)} over the period, ${ch >= 0 ? 'trending up' : 'trending down'}. Today overall: ${pct(c)}.`, 'What’s on your screen']; }
  return [`I can explain moves (“Why did Tesla fall today?”), risk (“How risky is Bitcoin?”) or terms (“What is funding?”). I don’t give buy or sell tips.`, null];
}
function ask(q) {
  if (!q.trim()) return; const chat = $('#chat'); const [a, src] = answer(q);
  chat.insertAdjacentHTML('beforeend', `<div class="msg msg--me">${esc(q)}</div><div class="msg msg--ai">${a}${src ? `<span class="src">Source: ${esc(src)}</span>` : ''}</div>`);
  chat.scrollTop = chat.scrollHeight;
}
$('#askForm').addEventListener('submit', e => { e.preventDefault(); ask($('#askInput').value); $('#askInput').value = ''; });
document.addEventListener('click', e => { const a = e.target.closest('[data-ask]'); if (a) { if (S.view !== 'ai') go('ai'); ask(a.dataset.ask); } });

function journalData() {
  const list = mine(S.closed).filter(c => now() - c.closedAt < 8 * 86400e3);
  const buckets = { 'Morning': [6, 12], 'Afternoon': [12, 18], 'Evening (US open)': [18, 24], 'After midnight': [0, 6] };
  const by = Object.entries(buckets).map(([k, [a, b]]) => { const xs = list.filter(c => { const h = istHour(c.opened); return h >= a && h < b; }); const losers = xs.filter(c => c.pnl < 0).length; return { k, n: xs.length, lossRate: xs.length ? losers / xs.length * 100 : 0, pnl: xs.reduce((s, c) => s + c.pnl, 0) }; });
  return { list, by, wins: list.filter(c => c.pnl > 0).length, net: list.reduce((s, c) => s + c.pnl, 0), fees: list.reduce((s, c) => s + c.fees, 0), sl: list.filter(c => c.reason === 'Stop-loss hit').length, sample: list.some(c => c.sample) };
}
function renderJournal() {
  const J = journalData(); $('#journalScope').textContent = (S.money === 'practice' ? 'Practice' : 'Real') + ' · last 7 days';
  if (!J.list.length) { $('#journal').innerHTML = `<div class="empty"><b>No trades this week</b>Close a few trades and your weekly review appears here.</div>`; return; }
  const night = J.by.find(b => b.k === 'After midnight'); const worst = [...J.by].filter(b => b.n >= 3).sort((a, b) => b.lossRate - a.lossRate)[0];
  $('#journal').innerHTML = `${J.sample ? '<div class="note" style="margin-bottom:12px">Includes sample trades so you can see what a weekly review looks like.</div>' : ''}
    <div class="grid g-3" style="margin-bottom:16px"><div><div class="label">Trades</div><div class="stat__value num">${J.list.length}</div></div><div><div class="label">Win rate</div><div class="stat__value num">${Math.round(J.wins / J.list.length * 100)}%</div></div><div><div class="label">Net after fees</div><div class="stat__value num ${cls(J.net)}">${srs(J.net)}</div></div></div>
    <div class="label" style="margin-bottom:8px">How often you lose, by time opened (IST)</div>
    <div class="bars">${J.by.map(b => `<div class="bar-row"><span>${b.k}</span><span class="track"><i style="width:${b.lossRate}%;background:${b.lossRate >= 60 ? 'var(--red)' : 'var(--gray-700)'}"></i></span><span class="num">${b.n ? Math.round(b.lossRate) + '%' : '—'}</span></div>`).join('')}</div>
    ${worst && worst.lossRate >= 60 ? `<div class="ai-check" style="margin-top:16px"><div class="ai-check__hd">✦ This week’s pattern</div><div>You lose money on <b>${Math.round(worst.lossRate)}%</b> of trades opened ${worst.k === 'After midnight' ? 'after midnight' : 'in the ' + worst.k.toLowerCase()}. ${worst.k === 'After midnight' ? 'Set a night limit?' : ''}</div>
      ${worst.k === 'After midnight' ? `<label class="row" style="font-size:13px;color:var(--fg)"><span class="switch"><input type="checkbox" id="nightLimit" ${S.nightLimit ? 'checked' : ''}><span></span></span> Night limit: ask me to confirm trades between 12 AM and 5 AM IST</label>` : ''}</div>` : ''}
    <div class="muted" style="font-size:12px;margin-top:12px">Fees paid: ${rs(J.fees)} · Stop-losses that saved you: ${J.sl}${night.n ? ` · Net after midnight: <span class="${cls(night.pnl)}">${srs(night.pnl)}</span>` : ''}</div>`;
}
document.addEventListener('change', e => { if (e.target.id === 'nightLimit') { S.nightLimit = e.target.checked; save(); toast(S.nightLimit ? 'Night limit on. Trades between 12 AM and 5 AM IST need an extra confirmation.' : 'Night limit off.', { tone: 'green' }); } });

$('#nlForm').addEventListener('submit', e => { e.preventDefault(); nlPreview($('#nlInput').value); });
function nlPreview(text) {
  const p = parseOrder(text); const out = $('#nlOut');
  if (!p.ok) { out.innerHTML = `<div class="note note--amber">I couldn’t make an order yet: add ${p.missing.join(', ')}.</div>`; return; }
  out.innerHTML = `<div class="note note--blue">${p.desc}<div class="row" style="margin-top:8px"><button class="btn btn--sm" id="nlGo">${p.twap ? 'Start TWAP' : p.trig ? 'Place waiting order' : 'Review trade'}</button><button class="btn btn--ghost btn--sm" id="nlNo">Cancel</button></div></div>`;
  $('#nlGo').onclick = () => { runParsed(p); out.innerHTML = ''; }; $('#nlNo').onclick = () => { out.innerHTML = ''; };
}
document.addEventListener('click', e => { const c = e.target.closest('[data-nl]'); if (c) { $('#nlInput').value = c.dataset.nl; nlPreview(c.dataset.nl); } });

const SCN = [
  { sym: 'NVDA', ev: 'NVIDIA earnings', when: 'Tonight, 2:30 AM IST', cases: [['Beats estimates', 2, 9, 'up'], ['In line', -3, 3, ''], ['Misses estimates', -11, -4, 'down']], typ: '±8%' },
  { sym: 'GOLD', ev: 'Fed rate decision', when: 'Tonight, 12:30 AM IST', cases: [['Rate cut', 0.5, 2, 'up'], ['No change', -0.8, 0.8, ''], ['Surprise hike', -3, -1, 'down']], typ: '±1.5%' },
  { sym: 'TSLA', ev: 'Tesla quarterly deliveries', when: 'Next week', cases: [['Above forecast', 3, 8, 'up'], ['In line', -2, 2, ''], ['Below forecast', -9, -3, 'down']], typ: '±6%' },
];
function renderScenarios() {
  const sc = v => 50 + v / 12 * 50;
  $('#scenarios').innerHTML = SCN.map(s => { const m = MAP[s.sym]; return `<div class="scn"><div class="row row--between"><span class="row">${logoHTML(m)}<b>${s.ev}</b></span><span class="badge">${s.when}</span></div><div class="muted">Typical move: ${s.typ}</div>
    ${s.cases.map(([k, a, b, t]) => `<div><div class="row row--between" style="font-size:12px"><span>If ${k.toLowerCase()}</span><span class="num ${t}">${pct(a, 0)} to ${pct(b, 0)}</span></div><div class="range"><span class="range__track"></span><span class="range__zero"></span><span class="range__band" style="left:${sc(a)}%;width:${sc(b) - sc(a)}%;background:${t === 'up' ? 'var(--green)' : t === 'down' ? 'var(--red)' : 'var(--gray-700)'}"></span></div></div>`).join('')}
    <div class="muted" style="font-size:12px">On ₹1,000 at 1x: ${srs(10 * s.cases[2][1])} to ${srs(10 * s.cases[0][2])}</div>
    <button class="btn btn--secondary btn--sm" data-ask="What's the risk on ${m.n}?">Ask about the risk</button></div>`; }).join('');
}
function renderAI(full) {
  $('#askCtx').textContent = `Context: ${MAP[S.sym].n} · ${S.level === 'pro' ? 'Pro' : 'Simple'}`;
  if (full) {
    renderBrief(); renderJournal(); renderScenarios(); renderDigest(); renderAnalogue(); renderIdeas(); renderSaveStop();
    $('#copilotChips').innerHTML = ['long AI infra', 'hedge with gold', 'long crypto majors', 'short EV momentum', 'rate-cut beneficiaries'].map(q => `<button type="button" class="chip" style="font-family:var(--sans)" data-cp="${q}">${q}</button>`).join('');
    if (!CP.out) buildThesis('long AI infra');
    $('#askChips').innerHTML = ['Why did Tesla fall today?', `Explain this ${MAP[S.sym].s} chart`, 'What does funding mean?', 'How risky is Bitcoin?'].map(q => `<button type="button" class="chip" style="font-family:var(--sans)" data-ask="${esc(q)}">${esc(q)}</button>`).join('');
    $('#nlChips').innerHTML = ['Buy ₹2,000 of Gold if it drops 2%', 'NVDA buy 2000', 'Sell ₹1,500 Tesla at 2x', 'Buy 5 lakh of gold over 30 minutes'].map(q => `<button type="button" class="chip" style="font-family:var(--sans)" data-nl="${esc(q)}">${esc(q)}</button>`).join('');
    if (!$('#chat').children.length) $('#chat').innerHTML = `<div class="msg msg--ai">Hi! Ask me about whatever’s on your screen: a move, a term, or the risk on a trade. I explain; I don’t give tips.</div>`;
  }
  if (!full && ticks % 3 === 0) { renderSaveStop(); renderIdeas(); }
  const k = mine(S.pending).map(o => o.id).join(); const pt = $('#pendingTable'); if (full || pt._k !== k) { pt._k = k; pt.innerHTML = ordersTableHTML(mine(S.pending)); }
}

/* ------------------------------------------------------------------ REWARDS (#7, #22–25) */
function shareCandidates() {
  const closed = [...mine(S.closed)].reverse(); const real = closed.filter(c => !c.sample);
  return [...mine(S.positions).map(p => ({ ...p, open: true, pnl: pnlOf(p) })), ...real, ...(real.length ? [] : closed.filter(c => c.pnl > 0).slice(0, 5))];
}
function renderShareSel() {
  const cs = shareCandidates(); const sel = $('#shareSel');
  if (!cs.length) { sel.innerHTML = '<option>No trades yet</option>'; drawShare(null); return; }
  if (!cs.some(c => c.id === S.shareId)) S.shareId = (cs.find(c => c.pnl > 0) || cs[0]).id;
  sel.innerHTML = cs.map(c => `<option value="${c.id}" ${c.id === S.shareId ? 'selected' : ''}>${MAP[c.sym].n} ${srs(c.pnl)}${c.open ? ' (open)' : ''}${c.sample ? ' · sample' : ''}</option>`).join('');
  drawShare(cs.find(c => c.id === S.shareId));
}
$('#shareSel').onchange = e => { S.shareId = e.target.value; save(); renderShareSel(); };
const LOGO = new Image(); LOGO.src = 'assets/logo.png'; LOGO.onload = () => { if (S.view === 'rewards') renderShareSel(); };
function drawShare(t) {
  const cv = $('#shareCanvas'); const c = cv.getContext('2d'); const W = 1080;
  const up = !t || t.pnl >= 0; const accent = up ? '#45a557' : '#e5484d';
  c.fillStyle = '#0a0a0a'; c.fillRect(0, 0, W, W);
  const g = c.createRadialGradient(W * .8, W * .1, 0, W * .8, W * .1, W * .9); g.addColorStop(0, accent + '55'); g.addColorStop(1, '#0a0a0a00'); c.fillStyle = g; c.fillRect(0, 0, W, W);
  c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 2; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(0, i * W / 6); c.lineTo(W, i * W / 6); c.stroke(); }
  c.fillStyle = '#fff'; c.textBaseline = 'alphabetic';
  if (LOGO.complete && LOGO.naturalWidth) c.drawImage(LOGO, 80, 90, 300, 300 * LOGO.naturalHeight / LOGO.naturalWidth); else { c.font = '600 44px Geist, system-ui, sans-serif'; c.fillText('BharatLiquid', 80, 130); }
  if (!t) { c.font = '500 64px Geist, system-ui'; c.fillText('Make a trade to get a card', 80, 560); return; }
  const m = MAP[t.sym]; const pc = t.pnl / t.amt * 100;
  c.fillStyle = 'rgba(255,255,255,.6)'; c.font = '400 40px Geist, system-ui'; c.fillText(`${t.dir > 0 ? '▲ Up' : '▼ Down'} on ${m.n}${t.open ? ' · live' : ''}${t.money === 'practice' ? ' · practice' : ''}`, 80, 420);
  c.fillStyle = accent; c.font = '700 190px Geist, system-ui'; c.fillText(srs(t.pnl), 72, 610);
  c.fillStyle = '#fff'; c.font = '500 52px Geist, system-ui'; c.fillText(`${pct(pc)} ${new Date(t.closedAt || now()).toDateString() === new Date().toDateString() ? 'today' : 'on ' + new Date(t.closedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} ${up ? '🟢' : '🔴'}`, 80, 690);
  const d = m.hist.slice(-200); const lo = Math.min(...d), hi = Math.max(...d);
  c.beginPath(); d.forEach((v, i) => { const x = 80 + i / (d.length - 1) * 920, y = 860 - (v - lo) / ((hi - lo) || 1) * 110; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.strokeStyle = accent; c.lineWidth = 5; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.5)'; c.font = '400 32px "Geist Mono", monospace'; c.fillText(`Join with code ${S.ref.code} · we both get ₹100`, 80, 970);
  c.font = '400 26px Geist, system-ui'; c.fillText('Trade global markets in rupees · trading involves risk', 80, 1020);
}
const shareText = () => { const t = shareCandidates().find(c => c.id === S.shareId); return t ? `${srs(t.pnl)} on ${MAP[t.sym].n} ${t.closedAt && new Date(t.closedAt).toDateString() !== new Date().toDateString() ? '' : 'today'} ${t.pnl >= 0 ? '🟢' : '🔴'}\nTrading global markets in ₹ on BharatLiquid. Use my code ${S.ref.code}: we both get ₹100 after your first trade.\n${refLink()}` : ''; };
const refLink = () => location.origin + location.pathname + '?ref=' + S.ref.code;
$('#dlShare').onclick = () => { const a = document.createElement('a'); a.download = 'bharatliquid-pnl.png'; a.href = $('#shareCanvas').toDataURL('image/png'); a.click(); };
$('#shareBtn').onclick = () => $('#shareCanvas').toBlob(async b => {
  const file = new File([b], 'bharatliquid-pnl.png', { type: 'image/png' });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: shareText() }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(shareText()); toast('Sharing isn’t available here, so the caption is copied. Download the PNG to post it.', { tone: 'blue' }); } catch (e) { toast('Download the PNG to share it.'); }
});
$('#waShare').onclick = () => window.open('https://wa.me/?text=' + encodeURIComponent(shareText()), '_blank', 'noopener');
$('#copyRef').onclick = async () => { try { await navigator.clipboard.writeText(refLink()); toast('Invite link copied.', { tone: 'green' }); } catch (e) { toast(esc(refLink())); } };
$('#simRef').onclick = () => {
  S.ref.inv++; save(); renderRewards(true); toast('A friend signed up with your code. Credit arrives after their first trade.');
  setTimeout(() => { S.ref.tr++; S.ref.earned = (S.ref.earned || 0) + 100; if (S.user) S.bal.real += 100; save(); renderRewards(true); renderHeader(); toast(S.user ? '₹100 trading credit added to your real balance. Your friend got ₹100 too.' : 'You earned ₹100 credit. It lands in your real balance once you finish KYC.', { tone: 'green', action: S.user ? null : ['Get started', () => go('onboard')] }); }, 2500);
};
function readyStatus() {
  const real = S.closed.filter(c => c.money === 'practice' && !c.sample);
  const mk = new Set(real.map(c => c.sym)).size; const used = real.every(c => c.slPx) && real.length > 0;
  const total = real.reduce((s, c) => s + c.pnl, 0);
  return [[`Close 10 practice trades`, Math.min(real.length, 10), 10], [`Try 3 different markets`, Math.min(mk, 3), 3], ['Keep a stop-loss on every trade', used ? 1 : 0, 1], ['Lose less than 20% of play money', real.length >= 3 && total > -20000 ? 1 : 0, 1]];
}
function checkReady() {
  if (S.ready) return; if (readyStatus().every(([, a, b]) => a >= b)) { S.ready = true; save(); toast('🏅 You unlocked “Ready for real”. Switch to real money when you’re ready.', { tone: 'green', ms: 9000, action: ['Go real', () => setMoney('real')] }); }
}
function renderRewards(full) {
  $('#refCode').textContent = S.ref.code; $('#refInv').textContent = S.ref.inv; $('#refTr').textContent = S.ref.tr; $('#refEarn').textContent = rs(S.ref.earned || 0);
  if (!full) { renderLeague(); return; }
  renderShareSel();
  const st = readyStatus();
  $('#readyBox').innerHTML = `<div class="badge-ready ${S.ready ? 'unlocked' : ''}"><span class="badge-ready__ic">${S.ready ? '🏅' : '🔒'}</span><div><b>Ready for real</b><div class="muted" style="font-size:13px">${S.ready ? 'Unlocked. You’ve shown you can trade safely with play money.' : 'Finish these with practice money to unlock.'}</div></div></div>
    ${st.map(([k, a, b]) => `<div><div class="row row--between" style="font-size:13px"><span>${a >= b ? '✓ ' : ''}${k}</span><span class="num muted">${a}/${b}</span></div><div class="progress"><i style="width:${a / b * 100}%;${a >= b ? 'background:var(--green)' : ''}"></i></div></div>`).join('')}
    <div class="row row--between note"><span>Played Liquid Run? Claim ₹10,000 extra play money.</span><button class="btn btn--sm" id="lrClaim" ${S.lrBonus ? 'disabled' : ''}>${S.lrBonus ? 'Claimed' : 'Claim'}</button></div>`;
  $('#lrClaim').onclick = () => { S.lrBonus = true; S.bal.practice += 10000; save(); renderRewards(true); renderHeader(); toast('₹10,000 play money added. See you in the league.', { tone: 'green' }); };
  const EV = [
    { sym: 'NVDA', h: 'NVIDIA earnings tonight', at: 21, mi: 0, up: 64 },
    { sym: 'GOLD', h: 'Fed rate decision', at: 19, mi: 0, up: 55 },
    { sym: 'BTC', h: 'Bitcoin weekly close', at: 0, mi: 0, up: 58, dow: 0 },
  ];
  $('#events').innerHTML = EV.map(ev => {
    const m = MAP[ev.sym]; const t = new Date(); t.setUTCHours(ev.at, ev.mi, 0, 0); if (t < new Date()) t.setUTCDate(t.getUTCDate() + 1);
    if (ev.dow !== undefined) while (t.getUTCDay() !== ev.dow) t.setUTCDate(t.getUTCDate() + 1);
    const ist = new Date(t.getTime() + 5.5 * 3600e3); const lbl = `${ist.getUTCHours() % 12 || 12}:${String(ist.getUTCMinutes()).padStart(2, '0')} ${ist.getUTCHours() < 12 ? 'AM' : 'PM'} IST`;
    return `<article class="card event"><div class="row row--between"><span class="row">${logoHTML(m)}<span class="event__time" data-cd="${t.getTime()}"></span></span><span class="badge badge--outline">${lbl}</span></div>
      <h4>${esc(ev.h)}: pick your side</h4><div><div class="split"><i style="width:${ev.up}%"></i><i style="width:${100 - ev.up}%"></i></div><div class="row row--between muted" style="font-size:12px;margin-top:4px"><span>${ev.up}% say up</span><span>${100 - ev.up}% say down</span></div></div>
      <div class="uod__dir"><button class="btn btn--secondary" data-event="${ev.sym}" data-edir="1">▲ Up</button><button class="btn btn--secondary" data-event="${ev.sym}" data-edir="-1">▼ Down</button></div>
      <span class="muted" style="font-size:12px">Opens a ${S.money === 'practice' ? 'practice' : 'real'} trade card, stop-loss on.</span></article>`;
  }).join('');
  tickCountdowns(); renderLeague(true);
}
function tickCountdowns() { $$('[data-cd]').forEach(e => { const s = Math.max(0, Math.round((+e.dataset.cd - now()) / 1000)); e.textContent = `Starts in ${Math.floor(s / 3600)}h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}m ${String(s % 60).padStart(2, '0')}s`; }); }
document.addEventListener('click', e => { const b = e.target.closest('[data-event]'); if (b) { S.sym = b.dataset.event; FM.dir = +b.dataset.edir; FM.amt = 500; if (!FM.slTouched) FM.sl = defSL(S.sym, 500, FM.lev); go('trade', 'simple'); toast('Event trade ready. Check your worst case, then review.', { tone: 'blue' }); } });
const PLAYERS = [['ananya_trades', 18.4], ['rk_bullrun', 14.9], ['meera.gold', 12.2], ['tushar_x', 10.7], ['priya_up', 9.1], ['vivek.btc', 7.6], ['kavya_l', 6.3], ['arjun_04', 4.8], ['sneha_ii', 3.9], ['farhan.s', 2.7], ['ishaan99', 1.5], ['devika_r', 0.4], ['nikhil_t', -1.2], ['zoya_k', -3.4]];
function renderLeague(full) {
  const mine_ = S.closed.filter(c => c.money === 'practice' && !c.sample).reduce((s, c) => s + c.pnl, 0) + S.positions.filter(p => p.money === 'practice').reduce((s, p) => s + pnlOf(p), 0);
  const you = mine_ / 1000; const wob = Math.sin(now() / 60000);
  const rows = [...PLAYERS.map(([n, r], i) => ({ n, r: r + wob * (i % 3) * .2 })), { n: 'You', r: you, me: true }].sort((a, b) => b.r - a.r);
  const end = new Date('2026-12-31T18:29:59Z'); const d = Math.max(0, end - now());
  $('#leagueEnd').textContent = `${Math.floor(d / 86400e3)}d ${Math.floor(d / 3600e3) % 24}h`;
  $('#league').innerHTML = `<table class="table"><thead><tr><th>#</th><th>Trader</th><th class="num">Return</th><th class="num">Prize</th></tr></thead><tbody>${rows.map((r, i) => `<tr class="${r.me ? 'lb-me' : ''}"><td class="num">${i + 1}</td><td>${r.me ? '<b>You</b>' : esc(r.n)}</td><td class="num ${cls(r.r)}">${pct(r.r, 2)}</td><td class="num">${i < 10 ? rs([1500, 1000, 750, 500, 400, 300, 200, 150, 100, 100][i]) : '—'}</td></tr>`).join('')}</tbody></table>`;
}

/* ------------------------------------------------------------------ TRUST (#3) & ALERTS (#9) */
function fyOf(t) { const d = new Date(t + 5.5 * 3600e3); const y = d.getUTCMonth() >= 3 ? d.getUTCFullYear() : d.getUTCFullYear() - 1; return y; }
function renderTrust(full) {
  const realPos = S.positions.filter(p => p.money === 'real');
  const inPerp = realPos.filter(p => p.prod !== 'spot').reduce((s, p) => s + p.amt + pnlOf(p), 0);
  const inSpot = realPos.filter(p => p.prod === 'spot').reduce((s, p) => s + p.amt + pnlOf(p), 0);
  const dep = (S.deposits || []).reduce((s, d) => s + d.amt, 0);
  const paid = S.withdrawals.filter(w => w.status === 'Paid').reduce((s, w) => s + w.amt, 0);
  $('#tbTitle').textContent = 'Verified account';
  $('#tbSub').textContent = 'KYC done · bank linked';
  const bank = esc(myBank());
  const nPerp = realPos.filter(p => p.prod !== 'spot').length, nSpot = realPos.filter(p => p.prod === 'spot').length;
  const box = (x, y, w, h, t, l1, l2, v, cl) => `<g class="fd-box ${cl || ''}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10"/><text x="${x + 14}" y="${y + 24}" class="fd-t">${t}</text><text x="${x + 14}" y="${y + 44}" class="fd-s">${l1}</text>${l2 ? `<text x="${x + 14}" y="${y + 61}" class="fd-s">${l2}</text>` : ''}${v ? `<text x="${x + 14}" y="${y + h - 14}" class="fd-v">${v}</text>` : ''}</g>`;
  const lab = (x, y, t, anchor) => `<text x="${x}" y="${y}" class="fd-l" text-anchor="${anchor || 'middle'}">${t}</text>`;
  $('#flow').innerHTML = `<svg class="fd" viewBox="0 0 1100 400" role="img" aria-label="Money flow: your bank to your INR balance, then into perpetuals or crypto you own and back, and out only to the same bank. BL's hedge is separate.">
    <defs><marker id="fdA" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="fd-ah"/></marker><marker id="fdG" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="fd-ahg"/></marker></defs>
    <path class="fd-ln" d="M214 190 H 336" marker-end="url(#fdA)"/>${lab(275, 178, 'UPI or bank transfer')}
    <path class="fd-ln" d="M572 170 C 648 170, 642 80, 716 80" marker-start="url(#fdA)" marker-end="url(#fdA)"/>${lab(644, 122, 'Trade · close')}
    <path class="fd-ln" d="M572 210 C 648 210, 642 320, 716 320" marker-start="url(#fdA)" marker-end="url(#fdA)"/>${lab(644, 270, 'Buy · sell')}
    <path class="fd-ln fd-ln--out" d="M455 252 C 455 388, 114 388, 114 254" marker-end="url(#fdG)"/>${lab(285, 376, 'Withdraw · only to the same KYC-verified account')}
    <path class="fd-ln fd-ln--hedge" d="M952 80 C 1000 80, 1037 100, 1037 138"/>${lab(1010, 64, 'BL may hedge')}
    ${box(14, 130, 200, 120, 'Your bank', bank, 'KYC-verified', dep ? rs(dep) + ' in' + (paid ? ' · ' + rs(paid) + ' out' : '') : '')}
    ${box(340, 130, 230, 120, 'Your INR balance', 'With BL’s banking partner', 'in India · your own ledger', rs(S.bal.real) + ' free')}
    ${box(720, 20, 230, 120, 'Perpetuals', 'INR claim against Bharat', 'Liquid Pvt Ltd · settled in ₹', rs(inPerp) + ' · ' + nPerp + ' open')}
    ${box(720, 260, 230, 120, 'Crypto you own', 'Coins in pooled custody,', 'recorded in your name', rs(inSpot) + ' · ' + nSpot + ' held')}
    ${box(975, 140, 120, 120, 'BL’s hedge', 'Company USDC', 'on Hyperliquid', 'Not your money', 'fd-box--sep')}
  </svg>`;
  renderWithdraw(); renderHold();
  if (!full) return;
  $('#holdTable').innerHTML = `<div id="holdDash"></div><details class="hold-explain"><summary>What each product means</summary><table class="table"><thead><tr><th>Product</th><th>What you hold</th><th>Settled in</th></tr></thead><tbody>
    <tr><td><b>Crypto perpetuals</b><div class="muted">BTC, ETH, SOL</div></td><td style="white-space:normal">An INR contract with Bharat Liquid Private Limited that follows the price. No coins.</td><td>₹</td></tr>
    <tr><td><b>US stock &amp; index perpetuals</b><div class="muted">NVDA, TSLA, US 500…</div></td><td style="white-space:normal">An INR cash-settled contract linked to a US share or index. Price exposure only: no shares, votes or dividends.</td><td>₹</td></tr>
    <tr><td><b>Commodity perpetuals</b><div class="muted">Gold, Silver</div></td><td style="white-space:normal">An INR contract linked to the metal price. No metal.</td><td>₹</td></tr>
    <tr><td><b>Crypto spot</b><div class="muted">BTC, ETH, SOL</div></td><td style="white-space:normal">The coins themselves, in pooled custody with your share recorded in your name.</td><td>₹ when you sell</td></tr>
  </tbody></table></details>`;
  renderHold();
  $('#risks').innerHTML = [
    'For perpetuals, Bharat Liquid Private Limited is your counterparty. Your balance is a claim against BL, so getting paid depends on BL.',
    'These contracts aren’t traded on a recognised Indian stock exchange, so exchange investor protections don’t apply.',
    'Your balance is recorded separately in BL’s books, but that on its own isn’t a trust or escrow and doesn’t protect it if BL becomes insolvent.',
    'Crypto you own sits in pooled custody, which carries custody and insolvency risks.',
    'A multiplier magnifies losses. A trade can be closed automatically when your margin runs out.',
    'US stock and index contracts trade 24/7. When the US market is closed, prices follow BL’s reference-price rules and can jump at the open.',
  ].map(t => `<div class="check"><span class="check__i" style="background:var(--amber-bg);color:var(--amber)">!</span><div>${t}</div></div>`).join('');
  $('#compliance').innerHTML = [
    [!!S.user, 'KYC complete (PAN + Aadhaar e-KYC)', S.user ? `PAN ${esc(S.user.pan)}` : 'Finish onboarding to verify'],
    [!!S.user, 'Bank account verified', S.user ? `${esc(myBank())} via UPI · withdrawals only go here` : '—'],
    [false, 'FIU-IND registration', 'In progress (pre-launch)'],
    [true, 'Every fee shown before you trade, with 18% GST', 'Crypto perps 5.5 bp, US stock perps 2.9 bp, index and commodity perps 1.9 bp per trade'],
    [true, 'Separate records for your INR balance and the crypto you own', 'BL’s own hedge is kept apart from both'],
    [true, 'Tax report splits perpetuals and crypto spot', 'GST paid and 1% TDS on crypto sales shown'],
    [false, 'Customer terms', 'Reference price, INR conversion, funding and auto-close rules: being finalised'],
  ].map(([ok, t, s]) => `<div class="check"><span class="check__i ${ok ? '' : 'check__i--pending'}">${ok ? '✓' : '·'}</span><div><div>${t}</div><div class="muted" style="font-size:12px">${s}</div></div></div>`).join('');
  renderDeposit();
}

/* ------------------------------------------------------------------ What you hold: holdings, positions and margin */
const HOLD_T = [['cash', 'Cash · INR balance', 'var(--gray-700)'], ['Crypto', 'Crypto perpetuals', 'var(--blue)'], ['US stock', 'US stock perpetuals', 'var(--purple)'], ['Index', 'Index perpetuals', '#0e9f9a'], ['Commodity', 'Commodity perpetuals', 'var(--amber)'], ['spot', 'Crypto spot (owned)', 'var(--green)'], ['usdc', 'USDC wallet', '#7a7a7a']];
const USD_INR = 95;
function renderHold() {
  const el = $('#holdDash'); if (!el) return;
  const ps = mine(S.positions); const cash = S.bal[S.money]; const usdc = S.money === 'real' ? (S.usdc || 0) * USD_INR : 0;
  const by = Object.fromEntries(HOLD_T.map(([k]) => [k, { val: 0, n: 0, margin: 0, notional: 0, pnl: 0 }]));
  by.cash.val = cash; by.usdc.val = usdc;
  ps.forEach(p => { const k = p.prod === 'spot' ? 'spot' : MAP[p.sym].k; const b = by[k]; const pl = netPnl(p); b.n++; b.margin += p.amt; b.pnl += pl; b.val += p.amt + pl; b.notional += p.amt * p.lev * MAP[p.sym].px / p.entry; });
  const equity = Object.values(by).reduce((a, b) => a + b.val, 0);
  const margin = ps.filter(p => p.prod !== 'spot').reduce((a, p) => a + p.amt, 0); const notional = ps.filter(p => p.prod !== 'spot').reduce((a, p) => a + p.amt * p.lev * MAP[p.sym].px / p.entry, 0);
  const unreal = ps.reduce((a, p) => a + netPnl(p), 0); const effLev = equity > 0 ? notional / equity : 0; const usedPct = equity > 0 ? margin / equity * 100 : 0;
  const risky = ps.filter(p => savedRisk(p)).length;
  const kpi = (k, v, sub, c2) => `<div class="hk"><div class="label">${k}</div><div class="hk__v num ${c2 || ''}">${v}</div>${sub ? `<div class="muted hk__s">${sub}</div>` : ''}</div>`;
  const rows = HOLD_T.filter(([k]) => by[k].val > 0.005 || by[k].n);
  el.innerHTML = `<div class="hold">
    <div class="row row--between" style="margin-bottom:14px;flex-wrap:wrap"><span class="row" style="gap:8px"><span class="badge">${S.money === 'practice' ? 'Practice money' : 'Real money'}</span><span class="muted" style="font-size:12px">Live</span></span><span class="row" style="gap:8px"><button type="button" class="btn btn--secondary btn--sm" data-dep="inr">Add funds</button><button type="button" class="btn btn--sm" data-wdopen>Withdraw funds</button></span></div>
    <div class="hk-row">${kpi('Total equity', rs(equity), 'Cash + positions at market')}${kpi('Free balance', rs(cash), 'Available to trade or withdraw')}${kpi('Margin in use', rs(margin), `${usedPct.toFixed(1)}% of equity`)}${kpi('Unrealised P&L', srs(unreal), 'After funding', cls(unreal))}${kpi('Effective leverage', effLev.toFixed(2) + 'x', `${rs(notional)} exposure`)}</div>
    <div class="hold__sec"><div class="row row--between"><b>Margin usage</b><span class="num muted" style="font-size:12px">${rs(margin)} used · ${rs(Math.max(0, equity - margin))} free</span></div>
      <div class="mbar" role="img" aria-label="Margin usage ${usedPct.toFixed(0)} percent">${HOLD_T.filter(([k]) => !['cash', 'usdc', 'spot'].includes(k) && by[k].margin > 0).map(([k, , col]) => `<i style="width:${by[k].margin / Math.max(equity, 1) * 100}%;background:${col}" title="${k}: ${rs(by[k].margin)}"></i>`).join('')}</div>
      ${risky ? `<div class="note note--amber" style="margin-top:10px;font-size:13px">${risky} position${risky > 1 ? 's are' : ' is'} close to liquidation. Open Save My Stop in the AI page for fixes.</div>` : ''}</div>
    <div class="hold__sec"><b>Allocation by holding type</b>
      <div class="abar" role="img" aria-label="Allocation">${rows.map(([k, , col]) => `<i style="width:${Math.max(0, by[k].val) / Math.max(equity, 1) * 100}%;background:${col}"></i>`).join('')}</div>
      <table class="table table--compact hold__tbl"><thead><tr><th>Holding</th><th class="num">Value</th><th class="num">Share</th><th class="num">Positions</th><th class="num">Margin</th><th class="num">Exposure</th><th class="num">P&amp;L</th></tr></thead><tbody>
      ${rows.map(([k, l, col]) => { const b = by[k]; return `<tr><td><span class="row" style="gap:8px"><i class="dotc" style="background:${col}"></i>${l}</span></td><td class="num">${rs(b.val)}</td><td class="num">${(b.val / Math.max(equity, 1) * 100).toFixed(1)}%</td><td class="num">${b.n || '—'}</td><td class="num">${b.margin ? rs(b.margin) : '—'}</td><td class="num">${b.notional ? rs(b.notional) : '—'}</td><td class="num ${b.n ? cls(b.pnl) : ''}">${b.n ? srs(b.pnl) : '—'}</td></tr>`; }).join('')}
      </tbody></table></div>
    <div class="hold__sec"><b>Open positions</b>${ps.length ? `<table class="table table--compact hold__tbl"><thead><tr><th>Market</th><th>Product</th><th class="num">Margin</th><th class="num">Exposure</th><th class="num">Leverage</th><th class="num">Liq. distance</th><th class="num">P&amp;L</th></tr></thead><tbody>${ps.map(p => { const m = MAP[p.sym]; const pl = netPnl(p); const dist = p.prod === 'spot' || p.lev <= 1 ? null : Math.abs(m.px / liqPx(p) - 1) * 100; return `<tr><td><b>${m.s}</b> <span class="muted">${m.n}</span></td><td>${p.prod === 'spot' ? 'Spot · owned' : (p.dir > 0 ? 'Long' : 'Short') + ' perp'}</td><td class="num">${rs(p.amt)}</td><td class="num">${rs(p.amt * p.lev * m.px / p.entry)}</td><td class="num">${p.prod === 'spot' ? '—' : p.lev + 'x'}</td><td class="num">${dist === null ? '—' : `<span class="${dist < m.vol * 150 ? 'down' : ''}">${dist.toFixed(1)}%</span>`}</td><td class="num ${cls(pl)}">${srs(pl)}</td></tr>`; }).join('')}</tbody></table>` : `<div class="empty" style="padding:20px"><b>No open positions</b>Your perpetuals and spot holdings appear here with margin and exposure. <div style="margin-top:10px"><button type="button" class="btn btn--sm" data-fxact="sample">Place a sample trade</button></div></div>`}</div>
  </div>`;
}

/* ------------------------------------------------------------------ Withdrawals (dependable INR payouts) */
const WD = { amt: '' };
function renderWithdraw() {
  const box = $('#wdBox'); if (!box) return;
  $('#wdBank').textContent = myBank();
  const key = S.withdrawals.map(w => w.id + w.status).join() + (S.user ? 1 : 0) + Math.round(S.bal.real);
  if (box._k === key) return; box._k = key;
  if (!S.user) { box.innerHTML = `<div class="empty"><b>Link your bank first</b>Withdrawals go only to the bank account that passes KYC.<div style="margin-top:12px"><button class="btn btn--sm" data-goto="onboard">Get started</button></div></div>`; return; }
  const hist = [...S.withdrawals].reverse().slice(0, 5);
  box.innerHTML = `<div class="row row--between"><span class="label">Available to withdraw</span><b class="num">${rs(S.bal.real)}</b></div>
    <form class="row" id="wdForm"><div class="input-group" style="flex:1"><span class="prefix">₹</span><input class="input num" id="wdAmt" inputmode="numeric" placeholder="Amount" value="${esc(WD.amt)}"></div><button class="btn" type="submit">Withdraw</button></form>
    <div class="chips"><button type="button" class="chip" data-wd="500">₹500</button><button type="button" class="chip" data-wd="1000">₹1,000</button><button type="button" class="chip" data-wd="all">All</button></div>
    <div class="muted" style="font-size:12px">Paid to ${esc(myBank())} over IMPS. Money in open trades has to be closed first. Timings here are simulated.</div>
    ${hist.length ? `<div class="label">Recent withdrawals</div>` + hist.map(w => `<div class="algo"><div class="row row--between"><span class="num">${rs(w.amt)} · ${fmtTime(w.t)}</span><span class="badge ${w.status === 'Paid' ? 'badge--green' : 'badge--blue'}">${w.status}</span></div>
      <div class="row" style="gap:6px;font-size:12px">${['Requested', 'Processing', 'Paid'].map((st, i) => `<span class="${['Requested', 'Processing', 'Paid'].indexOf(w.status) >= i ? '' : 'muted'}">${['Requested', 'Processing', 'Paid'].indexOf(w.status) >= i ? '●' : '○'} ${st}</span>`).join('<span class="muted">—</span>')}${w.ref ? `<span class="muted" style="margin-left:auto">UTR ${w.ref}</span>` : ''}</div></div>`).join('') : ''}`;
  $('#wdAmt').oninput = e => { WD.amt = e.target.value; };
  $('#wdForm').onsubmit = e => { e.preventDefault(); requestWithdraw(num($('#wdAmt').value)); };
}
function requestWithdraw(amt) {
  amt = Math.floor(amt);
  if (!(amt >= 100)) return toast('Minimum withdrawal is ₹100.', { tone: 'red' });
  if (amt > S.bal.real) return toast(`You can withdraw up to ${rs(S.bal.real)}. Close trades to free up more.`, { tone: 'red' });
  S.bal.real -= amt; const w = { id: uid(), amt, t: now(), status: 'Requested' }; S.withdrawals.push(w); WD.amt = ''; save();
  toast(`Withdrawal of ${rs(amt)} requested to ${esc(myBank())}.`, { tone: 'blue' }); renderView(true);
  setTimeout(() => { w.status = 'Processing'; save(); if (S.view === 'trust') renderWithdraw(); }, 1500);
  setTimeout(() => { w.status = 'Paid'; w.ref = String(Math.floor(1e11 + Math.random() * 9e11)); save(); notify(`${rs(amt)} paid to ${esc(myBank())}.`, { tone: 'green', ch: 'App' }); if (S.view === 'trust') renderView(true); renderHeader(); }, 5000);
}
document.addEventListener('click', e => { const c = e.target.closest('[data-wd]'); if (!c) return; const v = c.dataset.wd === 'all' ? Math.floor(S.bal.real) : +c.dataset.wd; WD.amt = F0.format(v); const i = $('#wdAmt'); if (i) i.value = WD.amt; });

const taxTrades = () => { const y = +$('#fySel').value || fyOf(now()); return S.closed.filter(c => c.money === 'real' && fyOf(c.closedAt) === y); };
const taxGroup = c => (c.prod === 'spot' ? 'Crypto spot (VDA)' : { 'Crypto': 'Crypto perpetuals', 'US stock': 'US stock perpetuals', 'Index': 'Index perpetuals', 'Commodity': 'Commodity perpetuals' }[MAP[c.sym].k]);
const gstOf = c => c.gst ?? c.fees * GST / (1 + GST);
function renderTax() {
  const ts = taxTrades(); const box = $('#taxBox');
  if (!ts.length) { box.innerHTML = `<div class="empty"><b>No real-money trades in this year</b>Your report fills in as you trade. <div style="margin-top:12px"><button class="btn btn--secondary btn--sm" id="taxSample">Show with sample trades</button></div></div>`; $('#taxSample').onclick = addTaxSample; return; }
  const by = {}; ts.forEach(c => { const k = taxGroup(c); (by[k] = by[k] || { n: 0, turn: 0, gain: 0, loss: 0, fees: 0, gst: 0, tds: 0 }); const b = by[k]; b.n++; b.turn += c.amt * c.lev * (1 + c.exit / c.entry); if (c.gross >= 0) b.gain += c.gross; else b.loss += c.gross; b.fees += c.fees; b.gst += gstOf(c); b.tds += c.tds || 0; });
  const tot = Object.values(by).reduce((a, b) => { Object.keys(a).forEach(k => { a[k] += b[k]; }); return a; }, { n: 0, turn: 0, gain: 0, loss: 0, fees: 0, gst: 0, tds: 0 });
  const tr = (k, b, bold) => { const w = x => bold ? `<b>${x}</b>` : x; return `<tr><td>${w(k)}</td><td class="num">${w(b.n)}</td><td class="num">${w(rs(b.turn))}</td><td class="num up">${w(rs(b.gain))}</td><td class="num down">${w(rs(b.loss))}</td><td class="num">${w(rs(b.fees))}</td><td class="num">${w(rs(b.gst))}</td><td class="num">${w(b.tds ? rs(b.tds) : '—')}</td></tr>`; };
  box.innerHTML = `${ts.some(c => c.sample) ? '<div class="note" style="margin-bottom:12px">Includes sample trades.</div>' : ''}<div class="table-wrap"><table class="table"><thead><tr><th>Product</th><th class="num">Trades</th><th class="num">Turnover</th><th class="num">Profit</th><th class="num">Loss</th><th class="num">Fees</th><th class="num">of which GST</th><th class="num">TDS</th></tr></thead><tbody>
    ${Object.entries(by).map(([k, b]) => tr(k, b)).join('')}${tr('Total', tot, true)}</tbody></table></div>
    <div class="row row--between" style="margin-top:12px"><span class="muted" style="font-size:13px">Net after fees</span><b class="num ${cls(tot.gain + tot.loss - tot.fees)}">${srs(tot.gain + tot.loss - tot.fees)}</b></div>
    <p class="muted" style="font-size:12px;margin:8px 0 0">Perpetuals and crypto you own are reported separately because they may be taxed differently. TDS deducted on crypto sales counts towards your income tax. Your CA decides the treatment.</p>`;
}
function addTaxSample() {
  const y = +$('#fySel').value || fyOf(now()); const start = Date.UTC(y, 3, 2); const end = Math.min(now(), Date.UTC(y + 1, 2, 30));
  for (let i = 0; i < 14; i++) { const m = MK[i % MK.length]; const amt = [2000, 5000, 1000, 3000][i % 4]; const lev = [1, 2, 1, 3][i % 4]; const mv = ((i * 29 % 13) - 5) / 100; const entry = m.px * (0.9 + (i % 5) / 20); const exit = entry * (1 + mv); const t = start + (end - start) * (i + .5) / 14; const gross = Math.max(-amt, amt * lev * mv); const fees = execFee(amt * lev, m.s) + execFee(amt * lev * (1 + mv), m.s);
    const spot = m.k === 'Crypto' && i % 2 === 0; const L = spot ? 1 : lev; const g2 = spot ? Math.max(-amt, amt * mv) : gross; const f2 = spot ? execFee(amt, m.s, 'spot') + execFee(amt * (1 + mv), m.s, 'spot') : fees;
    S.closed.push({ id: uid(), sym: m.s, dir: 1, prod: spot ? 'spot' : 'perp', amt, lev: L, entry, exit, opened: t - 3600e3, closedAt: t, gross: g2, fees: f2, gst: f2 * GST / (1 + GST), tds: spot ? amt * (1 + mv) * TDS_SPOT : 0, pnl: g2 - f2, money: 'real', sample: true, reason: 'Closed' }); }
  save(); renderTax();
}
$('#fySel').onchange = renderTdsCenter;
function taxRows() { return taxTrades().sort((a, b) => a.closedAt - b.closedAt).map(c => ({ date: new Date(c.closedAt).toLocaleDateString('en-IN'), market: MAP[c.sym].n, product: taxGroup(c), side: c.prod === 'spot' ? 'Buy/Sell' : c.dir > 0 ? 'Long' : 'Short', amount: Math.round(c.amt), lev: c.lev, entry: c.entry.toFixed(2), exit: c.exit.toFixed(2), gross: c.gross.toFixed(2), fees_incl_gst: c.fees.toFixed(2), gst: gstOf(c).toFixed(2), tds: (c.tds || 0).toFixed(2), net: c.pnl.toFixed(2), sample: c.sample ? 'sample' : '' })); }
$('#taxCsv').onclick = () => { const r = taxRows(); if (!r.length) return toast('No trades in this year yet.'); const csv = [Object.keys(r[0]).join(','), ...r.map(x => Object.values(x).map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `bharatliquid-tax-FY${$('#fySel').value}.csv`; a.click(); };
$('#taxPdf').onclick = () => {
  const r = taxRows(); if (!r.length) return toast('No trades in this year yet.');
  const w = window.open('', '_blank'); if (!w) return toast('Allow pop-ups to download the PDF.', { tone: 'red' });
  const y = +$('#fySel').value;
  w.document.write(`<!doctype html><title>BharatLiquid tax report FY ${y}-${String(y + 1).slice(2)}</title><style>body{font:13px/1.5 system-ui,sans-serif;margin:40px;color:#111}h1{font-size:22px;margin:0}table{border-collapse:collapse;width:100%;margin-top:20px}td,th{border-bottom:1px solid #ddd;padding:6px;text-align:right}td:nth-child(-n+4),th:nth-child(-n+4){text-align:left}.m{color:#666}</style>
    <h1>BharatLiquid · Profit &amp; loss statement</h1><div class="m">FY ${y}–${String(y + 1).slice(2)} · ${esc(S.user ? S.user.name : 'Account holder')} · PAN ${esc(S.user ? S.user.pan : '—')} · generated ${new Date().toLocaleString('en-IN')}</div>
    <table><tr>${Object.keys(r[0]).map(k => `<th>${k}</th>`).join('')}</tr>${r.map(x => `<tr>${Object.values(x).map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</table>
    <p class="m">Prototype document with simulated data. Not a tax filing. Share with your CA, who decides the tax treatment.</p><script>onload=()=>print()<\/script>`);
  w.document.close();
};
let alertCh = 'WhatsApp';
$('#chanSeg').addEventListener('click', e => { const b = e.target.closest('[data-ch]'); if (!b) return; alertCh = b.dataset.ch; $$('#chanSeg button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); renderPhone(); });
$('#alertForm').addEventListener('submit', e => {
  e.preventDefault(); const sym = $('#alSym').value; const type = $('#alType').value; const p = num($('#alPct').value);
  if (!(p > 0)) return toast('Enter a value above 0.', { tone: 'red' });
  S.alerts.push({ id: uid(), sym, type, pct: p, ch: alertCh, base: MAP[sym].px, news: $('#alNews').checked, on: true, created: now() }); save();
  toast(`Alert created. It’ll arrive on ${alertCh} even when the app is closed.`, { tone: 'green' }); renderAlerts();
});
function alertText(a) { const m = MAP[a.sym]; return { near: `${m.s} within ${a.pct}% of my stop-loss`, liq: `${m.s} within ${a.pct}% of my liquidation`, vol: `${m.s} 1h volatility above ${a.pct}%`, volume: `${m.s} volume above ${a.pct}× normal`, funding: `${m.s} funding above ${a.pct}%/h` }[a.type] || `${m.s} ${a.type === 'down' ? 'drops' : 'rises'} ${a.pct}% from ${fpx(a.base)}`; }
function renderAlerts() {
  const el = $('#alertTable'); const k = S.alerts.map(a => a.id + a.on).join(); if (el._k === k) return; el._k = k;
  el.innerHTML = S.alerts.length ? `<table class="table"><thead><tr><th>Alert</th><th>Channel</th><th>Status</th><th></th></tr></thead><tbody>${S.alerts.map(a => `<tr><td>${esc(alertText(a))}${a.news ? ' <span class="badge badge--red">+ news</span>' : ''}</td><td>${a.ch}</td><td><span class="badge ${a.on ? 'badge--blue' : ''}">${a.on ? 'Watching' : 'Sent'}</span></td><td><button type="button" class="btn btn--ghost btn--sm" data-del-alert="${a.id}">Delete</button></td></tr>`).join('')}</tbody></table>` : '<div class="empty" style="padding:16px">No alerts yet. Try 0.5% on Solana to see one arrive.</div>';
}
document.addEventListener('click', e => { const d = e.target.closest('[data-del-alert]'); if (d) { S.alerts = S.alerts.filter(a => a.id !== d.dataset.delAlert); save(); renderAlerts(); } });
function renderPhone() {
  $('#phoneTitle').textContent = alertCh + ' preview'; const ph = $('#phone'); ph.className = 'phone' + (alertCh === 'Telegram' ? ' phone--tg' : alertCh === 'In-app' ? ' phone--app' : '');
  const msgs = S.phone.filter(m => m.ch === alertCh);
  ph.innerHTML = `<div class="bubble"><b>BharatLiquid</b> alerts are on for this chat. Reply STOP to pause.<small>${alertCh}</small></div>` + (msgs.length ? msgs.map(m => `<div class="bubble">${esc(m.text)}<small>${new Date(m.t).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</small></div>`).join('') : `<div class="bubble" style="opacity:.6">Example: “Tesla is down 4% — your stop-loss is 1% away.”<small>preview</small></div>`);
}
function checkAlerts() {
  for (const a of S.alerts) {
    if (!a.on) continue; const m = MAP[a.sym]; const mv = (m.px / a.base - 1) * 100;
    let msg = null;
    if (a.type === 'down' && mv <= -a.pct) msg = `${m.n} is down ${Math.abs(mv).toFixed(1)}% since your alert (${fpx(m.px)}).`;
    if (a.type === 'up' && mv >= a.pct) msg = `${m.n} is up ${mv.toFixed(1)}% since your alert (${fpx(m.px)}).`;
    if (a.type === 'vol') { const h = m.hist.slice(-61); let v = 0; for (let i = 1; i < h.length; i++) v += Math.log(h[i] / h[i - 1]) ** 2; const hv = Math.sqrt(v) * 100; if (hv > a.pct) msg = `${m.n} is swinging: ${hv.toFixed(2)}% realised volatility in the last hour.`; }
    if (a.type === 'volume' && m.volx > a.pct) msg = `${m.n} volume is ${m.volx.toFixed(1)}× normal right now.`;
    if (a.type === 'funding' && m.frNow > a.pct) msg = `${m.n} funding hit ${m.frNow.toFixed(4)}%/h. Longs are paying.`;
    if (a.type === 'liq') { const p = S.positions.find(p => p.sym === a.sym && p.prod !== 'spot' && p.lev > 1); if (p) { const dist = Math.abs(m.px / liqPx(p) - 1) * 100; if (dist <= a.pct) msg = `⚠️ ${m.n} ${p.dir > 0 ? 'long' : 'short'} is ${dist.toFixed(1)}% from liquidation. Open Save My Stop.`; } }
    if (a.type === 'near') { const p = S.positions.find(p => p.sym === a.sym && p.slPx); if (p) { const dist = Math.abs(m.px / p.slPx - 1) * 100; if (dist <= a.pct) msg = `${m.n} is ${pct(chg(m))} today — your stop-loss is ${dist.toFixed(1)}% away.`; } }
    if (msg) { a.on = false; pushPhone(a.ch, msg); if (S.view === 'automate') renderAlerts(); }
  }
}

/* ================================================================== v2 · Feature Guide additions (trading side) */

/* ---------- funding: each tick accrues one simulated minute; hourly payments are recorded */
const netPnl = p => pnlOf(p) - (p.fund || 0);
function tickFunding() {
  MK.forEach(m => { m.frNow = clamp(m.frNow + gauss() * m.fr * 0.06, -m.fr * 1.5, m.fr * 3); });
  for (const p of S.positions) {
    if (p.prod === 'spot') continue; const m = MAP[p.sym];
    const size = p.amt * p.lev * m.px / p.entry; p.fund = (p.fund || 0) + size * m.frNow / 100 / 60 * p.dir;
  }
  if (ticks % 60 === 0) {
    for (const p of S.positions) {
      if (p.prod === 'spot') continue; const m = MAP[p.sym]; const size = p.amt * p.lev * m.px / p.entry;
      S.funding.push({ t: now(), sym: p.sym, dir: p.dir, size, rate: m.frNow, amt: size * m.frNow / 100 * p.dir, money: p.money });
    }
    S.funding = S.funding.slice(-400);
  }
}
function reducePos(p, amtIn, reason = 'Reduce-only') {
  const f = Math.min(1, amtIn / p.amt);
  if (f >= 0.999) return closePos(p, reason);
  const part = { ...p, id: uid(), amt: p.amt * f, feesPaid: p.feesPaid * f, fund: (p.fund || 0) * f };
  p.amt -= part.amt; p.feesPaid -= part.feesPaid; p.fund = (p.fund || 0) - part.fund;
  S.positions.push(part); return closePos(part, reason);
}

/* ---------- order ticket v2: market / limit / stop market / stop limit + TIF + reduce-only + TP/SL + dual preview + presets */
const TYPES = ['Market', 'Limit', 'Stop market', 'Stop limit', 'TWAP', 'Scale', 'Chase'];
const entryOf = () => { const m = MAP[PT.sym]; return PT.type === 'Limit' || PT.type === 'Stop limit' ? (PT.lim || m.px) : PT.type === 'Stop market' ? (PT.trig || m.px) : m.px; };
const tpslPx = (entry, dir) => ({ tp: entry * (1 + dir * PT.tpPct / 100), sl: entry * (1 - dir * PT.slPct / 100) });
function ticketHTML() {
  return `<form class="stack tk" id="ticket" autocomplete="off">
    <div class="tk-mark"><span class="label">Mark</span><b class="num" data-mark></b><span class="muted num" data-fr></span></div>
    <select class="select" id="tSym" name="sym" aria-label="Market">${MK.map(m => `<option value="${m.s}">${m.n} · ${m.s}</option>`).join('')}</select>
    <div class="seg seg--full" role="group" aria-label="Side"><button type="button" data-tdir="1" aria-pressed="true">Buy / Long</button><button type="button" data-tdir="-1" aria-pressed="false">Sell / Short</button></div>
    <select class="select" name="type" aria-label="Order type">${TYPES.map(t => `<option value="${t}">${t === 'Chase' ? 'Limit chase' : t}</option>`).join('')}</select>
    <div data-tparams class="stack" style="gap:8px"></div>
    <div class="field"><div class="row row--between"><label class="label" for="tAmt">Amount (₹ margin)</label><span class="label">${tip('leverage', 'Leverage')} <b class="num" data-levlbl></b></span></div>
      <input class="input num" id="tAmt" name="amt" inputmode="decimal">
      <div class="chips" data-qs>${[10, 25, 50, 100].map(p => `<button type="button" class="chip" data-qs="${p}">${p}%</button>`).join('')}</div>
      <input type="range" name="lev" min="1" max="25" step="1" aria-label="Leverage"></div>
    <div class="row row--between" style="font-size:13px"><label class="row"><input type="checkbox" name="ro"> Reduce-only</label><label class="row"><span class="switch"><input type="checkbox" name="tpsl"><span></span></span> TP/SL</label></div>
    <div data-tpsl class="tpsl"></div>
    <div data-dual></div>
    <div data-presets></div>
    <details class="tk-fees"><summary class="label">Fee breakdown</summary><dl class="kv-compact" style="margin:6px 0 0" data-tfees></dl></details>
    <div data-tai></div>
    <div class="ticket-submit"><button class="btn btn--block" type="submit" data-tsubmit>Place order</button></div></form>`;
}
function bindTicket() {
  const f = $('#ticket'); if (!f) return;
  f.sym.value = PT.sym; f.amt.value = F2.format(PT.amt); f.lev.value = PT.lev; f.type.value = PT.type; f.ro.checked = PT.ro; f.tpsl.checked = PT.tpsl;
  const params = () => {
    const m = MAP[PT.sym]; const box = $('[data-tparams]', f);
    if (!PT.lim) PT.lim = +(m.px * (PT.dir > 0 ? .995 : 1.005)).toPrecision(5);
    if (!PT.trig) PT.trig = +(m.px * (PT.dir > 0 ? 1.01 : .99)).toPrecision(5);
    if (!PT.from) { PT.from = +(m.px * .99).toPrecision(5); PT.to = +(m.px * .96).toPrecision(5); }
    const tif = `<div class="field"><label class="label">Time in force</label><select class="select" data-p="tif">${[['GTC', 'Good till cancelled'], ['IOC', 'Immediate or cancel'], ['ALO', 'Post-only (add liquidity)']].map(([v, l]) => `<option value="${v}" ${PT.tif === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`;
    const limit = `<div class="field"><div class="row row--between"><label class="label">Limit price</label><button type="button" class="tip" data-mid>Use mid</button></div><input class="input num" data-p="lim" value="${PT.lim}"></div>`;
    const trig = `<div class="field"><label class="label">Trigger price</label><input class="input num" data-p="trig" value="${PT.trig}"></div>`;
    box.innerHTML = PT.type === 'Market' ? `<div class="field"><label class="label">Max slippage</label><div class="chips">${[0.1, 0.5, 1].map(v => `<button type="button" class="chip" data-slip="${v}" aria-pressed="${PT.slip === v}">${v}%</button>`).join('')}</div></div>`
      : PT.type === 'Limit' ? limit + tif
      : PT.type === 'Stop market' ? trig
      : PT.type === 'Stop limit' ? trig + limit + tif
      : PT.type === 'TWAP' ? `<div class="field"><label class="label">${tip('twap', 'Spread over')} (minutes)</label><input class="input num" data-p="mins" value="${PT.mins}"><span class="muted" style="font-size:12px">10 equal slices. Demo runs 30× faster.</span></div>`
      : PT.type === 'Chase' ? `<div class="note">${tip('chase', 'Limit chase')}: rests at the best ${PT.dir > 0 ? 'bid' : 'ask'} and re-prices every second until it fills.</div>`
      : `<div class="grid g-3" style="gap:8px"><div class="field"><label class="label">From</label><input class="input num" data-p="from" value="${PT.from}"></div><div class="field"><label class="label">To</label><input class="input num" data-p="to" value="${PT.to}"></div><div class="field"><label class="label">${tip('scale', 'Orders')}</label><input class="input num" data-p="n" value="${PT.n}"></div></div>`;
  };
  const tpslBox = () => {
    const b = $('[data-tpsl]', f); b.hidden = !PT.tpsl; if (!PT.tpsl) return;
    const e = entryOf(); const { tp, sl } = tpslPx(e, PT.dir);
    b.innerHTML = `<div class="tpsl__row"><span class="badge badge--green">TP</span><input class="input num" data-tpx value="${+tp.toPrecision(6)}" aria-label="Take-profit price"><div class="input-group"><input class="input num" data-tpct value="${PT.tpPct}" aria-label="Take-profit percent" style="padding-left:10px"><span class="suffix">%</span></div><b class="num up" data-tpnl></b></div>
      <div class="tpsl__row"><span class="badge badge--red">SL</span><input class="input num" data-spx value="${+sl.toPrecision(6)}" aria-label="Stop-loss price"><div class="input-group"><input class="input num" data-spct value="${PT.slPct}" aria-label="Stop-loss percent" style="padding-left:10px"><span class="suffix">%</span></div><b class="num down" data-snl></b></div>`;
  };
  const upd = () => {
    const m = MAP[PT.sym]; const e = entryOf(); const size = PT.amt * PT.lev; const fees = feesFor(PT.amt, PT.lev, PT.sym, 'perp');
    $('[data-levlbl]', f).textContent = PT.lev + 'x';
    $('[data-mark]', f).textContent = fpx(m.px); $('[data-fr]', f).textContent = `funding ${m.frNow >= 0 ? '+' : ''}${m.frNow.toFixed(4)}%/h`;
    $$('[data-tdir]', f).forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.tdir === PT.dir)));
    const liq = e * (1 - PT.dir * 0.95 / PT.lev); const { tp, sl } = tpslPx(e, PT.dir);
    const tpPnl = size * PT.tpPct / 100 - fees.total, slPnl = -Math.min(PT.amt, size * PT.slPct / 100) - fees.total;
    if (PT.tpsl) { const a = $('[data-tpnl]', f), b = $('[data-snl]', f); if (a) a.textContent = srs(tpPnl); if (b) b.textContent = srs(slPnl); }
    // dual preview: the order, and the position it leaves you with
    const ex = mine(S.positions).find(p => p.sym === PT.sym && p.prod !== 'spot');
    let res;
    if (PT.ro && !ex) res = `<span class="down">No position to reduce</span>`;
    else if (ex && ex.dir !== PT.dir) {
      if (PT.amt >= ex.amt && !PT.ro) res = `Flips to ${PT.dir > 0 ? 'long' : 'short'} ${rs((PT.amt - ex.amt) * PT.lev)}`;
      else res = PT.amt >= ex.amt ? 'Closes your position' : `Reduces your ${ex.dir > 0 ? 'long' : 'short'} to ${rs((ex.amt - PT.amt) * ex.lev)}`;
    } else if (ex) { const nAmt = ex.amt + PT.amt; const avg = (ex.entry * ex.amt * ex.lev + e * size) / (ex.amt * ex.lev + size); res = `${PT.dir > 0 ? 'Long' : 'Short'} ${rs(ex.amt * ex.lev + size)} · avg ${fpx(avg)}`; }
    else res = `${PT.dir > 0 ? 'Long' : 'Short'} ${rs(size)} · ${PT.lev}x`;
    $('[data-dual]', f).innerHTML = `<div class="dual">
      <div><div class="label">Order</div>
        <div class="kv"><dt>${PT.type === 'Stop market' || PT.type === 'Stop limit' ? 'Trigger' : PT.type === 'Market' ? 'Est. fill' : 'Price'}</dt><dd>${fpx(PT.type === 'Stop limit' ? PT.trig : e)}</dd></div>
        <div class="kv"><dt>Size</dt><dd>${rs(size)}</dd></div>
        <div class="kv"><dt>Fees + GST</dt><dd>${rs(fees.total)}</dd></div></div>
      <div><div class="label">Resulting position</div>
        <div class="kv" style="display:block;font-size:12px">${res}</div>
        <div class="kv"><dt>${tip('liq', 'Liq. price')}</dt><dd class="${PT.lev > 1 ? '' : 'muted'}">${PT.lev > 1 || !PT.ro ? fpx(liq) : '—'}</dd></div>
        <div class="kv"><dt>Potential P&amp;L</dt><dd>${PT.tpsl ? `<span class="up">${srs(tpPnl)}</span> / <span class="down">${srs(slPnl)}</span>` : '—'}</dd></div></div></div>`;
    $('[data-tfees]', f).innerHTML = PT.amt > 0 ? feeRowsHTML(PT.amt, PT.lev, PT.sym, 'perp') : '';
    $('[data-tai]', f).innerHTML = PT.amt > 0 ? aiCheck({ sym: PT.sym, dir: PT.dir, amt: PT.amt, lev: PT.lev, slLoss: PT.tpsl ? Math.min(PT.amt, size * PT.slPct / 100) : 0 }).html : '';
    $('[data-presets]', f).innerHTML = `<div class="row row--between"><span class="label">Presets</span>${S.presets.length < 10 ? '<button type="button" class="tip" data-save-preset>+ Save current</button>' : '<span class="muted" style="font-size:12px">10 max</span>'}</div>
      <div class="chips">${S.presets.map(p => `<span class="preset"><button type="button" class="chip" data-preset="${p.id}" title="${esc(p.name)}">${esc(p.name)}</button><button type="button" class="preset__x" data-del-preset="${p.id}" aria-label="Delete preset ${esc(p.name)}">×</button></span>`).join('') || '<span class="muted" style="font-size:12px">Save size, leverage, slippage and TP/SL for one-click entries.</span>'}</div>`;
    const sb = $('[data-tsubmit]', f);
    sb.textContent = `${PT.ro ? 'Reduce · ' : ''}${PT.type === 'Market' ? 'Place' : PT.type === 'Chase' ? 'Start limit chase' : PT.type === 'TWAP' || PT.type === 'Scale' ? 'Start ' + PT.type : 'Place ' + PT.type.toLowerCase()} · ${PT.dir > 0 ? 'Buy' : 'Sell'} ${MAP[PT.sym].s}`;
    sb.className = 'btn btn--block ' + (PT.dir > 0 ? 'btn--green' : 'btn--danger');
    drawChart($('#proChart'));
  };
  f._upd = upd;
  f.addEventListener('input', e => {
    const t = e.target;
    if (t.name === 'amt') PT.amt = num(t.value);
    if (t.name === 'lev') PT.lev = +t.value;
    if (t.dataset.p && t.dataset.p !== 'tif') PT[t.dataset.p] = num(t.value);
    const en = entryOf();
    if (t.matches('[data-tpct]')) { PT.tpPct = num(t.value); $('[data-tpx]', f).value = +(en * (1 + PT.dir * PT.tpPct / 100)).toPrecision(6); }
    if (t.matches('[data-spct]')) { PT.slPct = num(t.value); $('[data-spx]', f).value = +(en * (1 - PT.dir * PT.slPct / 100)).toPrecision(6); }
    if (t.matches('[data-tpx]')) { PT.tpPct = +(Math.abs(num(t.value) / en - 1) * 100).toFixed(2); $('[data-tpct]', f).value = PT.tpPct; }
    if (t.matches('[data-spx]')) { PT.slPct = +(Math.abs(num(t.value) / en - 1) * 100).toFixed(2); $('[data-spct]', f).value = PT.slPct; }
    upd();
  });
  f.addEventListener('change', e => {
    const t = e.target;
    if (t.name === 'sym') { selectSym(t.value); return; }
    if (t.name === 'type') { PT.type = t.value; params(); tpslBox(); }
    if (t.dataset.p === 'tif') PT.tif = t.value;
    if (t.name === 'ro') PT.ro = t.checked;
    if (t.name === 'tpsl') { PT.tpsl = t.checked; tpslBox(); }
    upd();
  });
  f.addEventListener('click', e => {
    const d = e.target.closest('[data-tdir]'); if (d) { PT.dir = +d.dataset.tdir; PT.lim = 0; PT.trig = 0; params(); tpslBox(); upd(); }
    const fx = e.target.closest('[data-fix-lev]'); if (fx) { PT.lev = +fx.dataset.fixLev; f.lev.value = PT.lev; upd(); }
    const q = e.target.closest('[data-qs]'); if (q && q.dataset.qs && q.tagName === 'BUTTON') { PT.amt = Math.floor(S.bal[S.money] * +q.dataset.qs / 100 / (1 + PT.lev * feeBp(PT.sym) / 1e4 * (1 + GST)) * 100) / 100; f.amt.value = F2.format(PT.amt); upd(); }
    const sl = e.target.closest('[data-slip]'); if (sl) { PT.slip = +sl.dataset.slip; params(); upd(); }
    if (e.target.closest('[data-mid]')) { PT.lim = +MAP[PT.sym].px.toPrecision(5); params(); upd(); }
    const pr = e.target.closest('[data-preset]'); if (pr) applyPreset(pr.dataset.preset);
    const dp = e.target.closest('[data-del-preset]'); if (dp) { S.presets = S.presets.filter(p => p.id !== dp.dataset.delPreset); save(); upd(); }
    if (e.target.closest('[data-save-preset]')) savePreset();
  });
  f.addEventListener('submit', e => { e.preventDefault(); submitTicket(); });
  params(); tpslBox(); upd();
}
const presetName = p => `₹${p.amt >= 1000 ? +(p.amt / 1000).toFixed(1) + 'k' : p.amt} · ${p.lev}x${p.tpsl ? ` · TP ${p.tpPct}% SL ${p.slPct}%` : ''}`;
function savePreset() {
  if (S.presets.length >= 10) return toast('You can keep up to 10 presets.');
  const p = { id: uid(), amt: PT.amt, lev: PT.lev, slip: PT.slip, tpsl: PT.tpsl, tpPct: PT.tpPct, slPct: PT.slPct, pub: false };
  p.name = presetName(p); S.presets.push(p); save(); toast(`Preset saved: ${esc(p.name)}`, { tone: 'green' }); $('#ticket') && $('#ticket')._upd();
}
function applyPreset(id) {
  const p = S.presets.find(x => x.id === id); if (!p) return;
  Object.assign(PT, { amt: p.amt, lev: p.lev, slip: p.slip, tpsl: p.tpsl, tpPct: p.tpPct, slPct: p.slPct, type: 'Market' });
  if (S.view === 'overview') showFx('overview'); else if (S.view !== 'trade' || S.level !== 'pro') { go('trade', 'pro'); } else buildPro();
  toast(`Preset applied: ${esc(p.name)}. Pick a side and place.`, { tone: 'blue' });
}
function submitTicket() {
  const m = MAP[PT.sym]; const size = PT.amt * PT.lev;
  if (!(PT.amt > 0)) return toast('Enter an amount.', { tone: 'red' });
  const e = entryOf(); const tps = PT.tpsl ? tpslPx(e, PT.dir) : {};
  const o = { sym: PT.sym, dir: PT.dir, amt: PT.amt, lev: PT.lev, slPx: tps.sl, tpPx: tps.tp, src: 'manual', preset: S.presets.some(p => p.amt === PT.amt && p.lev === PT.lev) ? 'preset' : null };
  if (o.preset) o.src = 'preset';
  if (PT.ro) {
    const ex = mine(S.positions).find(p => p.sym === PT.sym && p.dir !== PT.dir && p.prod !== 'spot');
    if (!ex) return toast('Reduce-only: you have no opposite position in ' + m.s + ' to reduce.', { tone: 'red' });
    if (PT.type === 'Market') { const c = reducePos(ex, PT.amt); toast(`Reduced ${m.s} by ${rs(Math.min(PT.amt, c.amt) * ex.lev)}: ${srs(c.pnl)} realised.`, { tone: c.pnl >= 0 ? 'green' : 'red' }); return renderView(true); }
    if (PT.type === 'Limit' || PT.type === 'Stop market' || PT.type === 'Stop limit') return addPending({ ...o, trig: PT.type === 'Limit' ? PT.lim : PT.trig, fillPx: PT.type === 'Stop market' ? null : PT.lim, type: PT.type, tif: PT.tif, ro: ex.id });
    return toast('Reduce-only works with market, limit and stop orders.', { tone: 'red' });
  }
  if (PT.type === 'Market') return reviewTrade({ ...o, fromTicket: true });
  if (PT.type === 'Limit') {
    const marketable = PT.dir > 0 ? PT.lim >= m.px : PT.lim <= m.px;
    if (PT.tif === 'ALO' && marketable) return toast('Post-only rejected: this price would fill immediately and take liquidity.', { tone: 'red' });
    if (PT.tif === 'IOC') { if (!marketable) return toast('IOC not filled: no one is trading at your price right now, so it was cancelled.', { tone: 'amber' }); return reviewTrade({ ...o, fromTicket: true }); }
    if (marketable) return reviewTrade({ ...o, fromTicket: true });
    return addPending({ ...o, trig: PT.lim, fillPx: PT.lim, type: 'Limit', tif: PT.tif });
  }
  if (PT.type === 'Stop market') return addPending({ ...o, trig: PT.trig, type: 'Stop market' });
  if (PT.type === 'Stop limit') return addPending({ ...o, trig: PT.trig, fillPx: PT.lim, type: 'Stop limit', tif: PT.tif });
  if (PT.type === 'TWAP') return startAlgo({ ...o, type: 'TWAP', mins: PT.mins || 30 });
  if (PT.type === 'Chase') return startAlgo({ ...o, type: 'Chase' });
  if (PT.type === 'Scale') {
    const n = clamp(Math.round(PT.n) || 5, 2, 20); const each = Math.floor(o.amt / n * 100) / 100;
    for (let i = 0; i < n; i++) { const t = PT.from + (PT.to - PT.from) * i / (n - 1); const tp = PT.tpsl ? tpslPx(t, PT.dir) : {}; addPending({ ...o, amt: each, slPx: tp.sl, tpPx: tp.tp, trig: t, fillPx: t, type: 'Scale' }, true); }
    toast(`Scale order: ${n} limit orders of ${rs(each)} between ${fpx(PT.from)} and ${fpx(PT.to)}.`, { tone: 'blue' }); renderView(true);
  }
}
function ghostLines() {
  if (!((S.view === 'trade' && S.level === 'pro') || S.view === 'overview') || !$('#ticket') || PT.sym !== S.sym || !(PT.amt > 0) || PT.ro) return [];
  const e = entryOf(); const out = [{ kind: 'ghost', px: e, label: `Preview · ${PT.type === 'Market' ? 'entry' : PT.type.toLowerCase()} ${fpx(e)}` }];
  if (PT.lev > 1) out.push({ kind: 'gliq', px: e * (1 - PT.dir * 0.95 / PT.lev), label: 'Preview · liquidation', fit: false });
  if (PT.tpsl) { const t = tpslPx(e, PT.dir); out.push({ kind: 'gtp', px: t.tp, label: 'Preview · TP' }, { kind: 'gsl', px: t.sl, label: 'Preview · SL' }); }
  return out;
}

/* ---------- positions: inline TP/SL edit, funding column, glass leverage badge; orders: editable triggers */
function inlineEdit(cell, value, onSave) {
  const tr = cell.closest('tr'); tr.dataset.editing = '1';
  cell.innerHTML = `<input class="input num inline-input" value="${value ? +(+value).toPrecision(6) : ''}" placeholder="price" aria-label="New price">`;
  const i = cell.querySelector('input'); i.focus(); i.select();
  const wrap = cell.closest('.table-wrap'); let fin = false;
  const done = ok => { if (fin) return; fin = true; delete tr.dataset.editing; if (ok) onSave(num(i.value)); if (wrap) wrap._key = null; renderView(true); };
  i.addEventListener('keydown', e => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); });
  i.addEventListener('blur', () => done(true));
}
document.addEventListener('click', e => {
  const ed = e.target.closest('[data-edit]'); if (!ed) return;
  const [kind, id] = ed.dataset.edit.split(':');
  if (kind === 'tp' || kind === 'sl') {
    const p = S.positions.find(x => x.id === id); if (!p) return; const m = MAP[p.sym];
    inlineEdit(ed.closest('td'), kind === 'tp' ? p.tpPx : p.slPx, v => {
      if (!v) { delete p[kind + 'Px']; toast(`${kind.toUpperCase()} removed on ${m.s}.`); save(); return; }
      const bad = kind === 'tp' ? (p.dir > 0 ? v <= m.px : v >= m.px) : (p.dir > 0 ? v >= m.px : v <= m.px);
      if (bad) return toast(`That ${kind.toUpperCase()} would trigger immediately. Pick a price on the ${kind === 'tp' ? 'profit' : 'loss'} side of ${fpx(m.px)}.`, { tone: 'red' });
      p[kind + 'Px'] = v; save(); toast(`${kind.toUpperCase()} on ${m.s} moved to ${fpx(v)}.`, { tone: 'green' });
    });
  }
  if (kind === 'ord') {
    const o = S.pending.find(x => x.id === id); if (!o) return;
    inlineEdit(ed.closest('td'), o.trig, v => { if (!(v > 0)) return; const px = MAP[o.sym].px; if (o.fillPx && o.fillPx === o.trig) o.fillPx = v; o.trig = v; o.cond = v <= px ? 'le' : 'ge'; save(); toast(`Order trigger moved to ${fpx(v)}.`, { tone: 'green' }); });
  }
});
const levBadge = p => `<span class="lev-glass">${p.lev}x</span>`;
function proPositionsHTML(ps) {
  return `<table class="table table--compact"><thead><tr><th>Market</th><th class="num">Size</th><th class="num">Entry / mark</th><th class="num">TP / SL</th><th class="num">${tip('funding', 'Funding')}</th><th class="num">${tip('pnl', 'P&amp;L')}</th><th></th></tr></thead><tbody>${ps.map(p => `<tr data-id="${p.id}">
    <td><span class="row" style="gap:6px"><span class="side-bar ${p.prod === 'spot' ? '' : p.dir > 0 ? 'up' : 'down'}"></span><b>${MAP[p.sym].s}</b>${p.prod === 'spot' ? '<span class="badge badge--blue">Spot</span>' : levBadge(p)}${savedRisk(p) ? '<span class="badge badge--amber" title="Close to liquidation">!</span>' : ''}</span></td>
    <td class="num">${rs(p.amt * p.lev)}</td>
    <td class="num"><span>${fpx(p.entry)}</span><br><span class="muted" data-f="now"></span></td>
    <td class="num tpsl-cell"><button type="button" class="pencil" data-edit="tp:${p.id}" title="Edit take-profit"><span data-f="tp"></span> ✎</button><br><button type="button" class="pencil" data-edit="sl:${p.id}" title="Edit stop-loss"><span data-f="sl"></span> ✎</button></td>
    <td class="num" data-f="fund"></td><td class="num" data-f="pnl"></td>
    <td><div class="row" style="justify-content:flex-end;gap:2px"><button class="btn btn--ghost btn--sm icon-btn" data-details="${p.id}" title="Execution details" aria-label="Execution details">ⓘ</button><button class="btn btn--secondary btn--sm icon-btn" data-close-pos="${p.id}" title="${p.prod === 'spot' ? 'Sell' : 'Close'} ${MAP[p.sym].s}" aria-label="${p.prod === 'spot' ? 'Sell' : 'Close'} ${MAP[p.sym].s}">✕</button></div></td></tr>`).join('')}</tbody></table>`;
}
function ordersTableHTML(list) {
  return list.length ? `<table class="table table--compact"><thead><tr><th>Market</th><th>Type</th><th class="num">Amount</th><th class="num">Trigger</th><th class="num">Distance</th><th></th></tr></thead><tbody>${list.map(o => { const m = MAP[o.sym]; return `<tr data-oid="${o.id}"><td><span class="badge ${o.dir > 0 ? 'badge--green' : 'badge--red'}">${o.dir > 0 ? 'Buy' : 'Sell'}</span> ${m.s}</td><td>${esc(o.type || 'Limit')}${o.tif && o.tif !== 'GTC' ? ' · ' + o.tif : ''}${o.ro ? ' · RO' : ''}${o.exp && o.type !== 'GTT' ? ' · GTT' : ''}</td><td class="num">${rs(o.amt)}</td><td class="num"><button type="button" class="pencil" data-edit="ord:${o.id}" title="Edit trigger">${o.cond === 'le' ? '≤' : '≥'} ${fpx(o.trig)} ✎</button></td><td class="num">${pct((o.trig / m.px - 1) * 100, 2)}</td><td><button class="btn btn--ghost btn--sm" data-cancel-ord="${o.id}">Cancel</button></td></tr>`; }).join('')}</tbody></table>` : `<div class="empty" style="padding:16px">No waiting orders.</div>`;
}

/* ---------- multi-chart panel (1 / 2 / 4) */
function multiHTML() {
  const n = S.multi.n;
  return `<div class="multi" data-n="${n}">${Array.from({ length: n }, (_, i) => `<div class="multi__pane"><select class="select select--xs" data-mpane="${i}" aria-label="Market for pane ${i + 1}">${MK.map(m => `<option value="${m.s}" ${S.multi.syms[i] === m.s ? 'selected' : ''}>${m.s}</option>`).join('')}</select><span class="num multi__px" data-mpx="${i}"></span><canvas data-mcv="${i}" aria-label="Chart pane ${i + 1}"></canvas></div>`).join('')}</div>`;
}
function bindMulti() {
  $$('[data-mcv]').forEach(cv => { const i = +cv.dataset.mcv; attachChart(cv, () => ({ sym: S.multi.syms[i], range: S.range, axis: S.multi.n < 4, lines: positionLines(S.multi.syms[i], false), markers: newsMarkers(S.multi.syms[i]) })); });
}
function tickMulti() {
  $$('[data-mcv]').forEach(cv => { const i = +cv.dataset.mcv; const m = MAP[S.multi.syms[i]]; const e = $(`[data-mpx="${i}"]`); if (e) e.innerHTML = `${fpx(m.px)} <span class="${cls(chg(m))}">${pct(chg(m), 2)}</span>`; drawChart(cv); });
}
document.addEventListener('change', e => { const s = e.target.closest('[data-mpane]'); if (s) { S.multi.syms[+s.dataset.mpane] = s.value; save(); S.view === 'trade' ? buildPro() : showFx(S.view); } });
document.addEventListener('change', e => { const t = e.target.closest('[data-nvt]'); if (!t) return; NEWSV = t.checked ? 'press' : 'news'; $$('[data-nvt]').forEach(x => { x.checked = t.checked; }); $$('[data-nvl]').forEach(x => x.classList.toggle('on', x.dataset.nvl === NEWSV)); const nl = $('#newsList'), pp = $('#pressPanel'); if (nl) nl.hidden = NEWSV !== 'news'; if (pp) { pp.hidden = NEWSV !== 'press'; pp.innerHTML = pressureHTML(S.sym, false); } });
document.addEventListener('click', e => { const b = e.target.closest('[data-msplit]'); if (b) { S.multi.n = +b.dataset.msplit; save(); S.view === 'trade' ? buildPro() : showFx(S.view); } });

/* ---------- market pressure: dial, liquidation walls, regime and price-action gauges */
const PRESS = {};
function pressOf(sym) {
  const m = MAP[sym]; const st = PRESS[sym] || (PRESS[sym] = { imb: 0 });
  st.imb = clamp(st.imb * 0.92 + gauss() * 0.12 + (chg(m) > 0 ? 0.01 : -0.01), -1, 1);
  const h = m.hist; const r = (a, b) => { const s = h.slice(-a); let v = 0; for (let i = 1; i < s.length; i++) v += Math.log(s[i] / s[i - 1]) ** 2; return Math.sqrt(v / Math.max(1, s.length - 1)) * Math.sqrt(b); };
  const vShort = r(60, 60), vLong = r(600, 60); const mom = (m.px / h[Math.max(0, h.length - 120)] - 1) / (vLong || 1e-6);
  const regime = vShort > vLong * 1.4 ? 'Volatile' : Math.abs(mom) > 1.2 ? 'Trending' : 'Ranging';
  const walls = [];
  [5, 10, 20, 25, 50].forEach((lev, i) => { const d = 0.95 / lev; walls.push({ side: 'Long liqs', px: m.px * (1 - d * 0.9), size: (6 - i) * 1.3e7 * (0.8 + ((lev * 7) % 5) / 10) }); walls.push({ side: 'Short liqs', px: m.px * (1 + d * 0.9), size: (6 - i) * 1.1e7 * (0.8 + ((lev * 3) % 5) / 10) }); });
  return { imb: st.imb, regime, mom: clamp(mom, -3, 3), vShort, vLong, walls: walls.sort((a, b) => Math.abs(a.px - m.px) - Math.abs(b.px - m.px)).slice(0, 6) };
}
function dialSVG(v, label) {
  const a = Math.PI * (1 - (v + 1) / 2); const x = 60 + 46 * Math.cos(a), y = 58 - 46 * Math.sin(a);
  return `<svg viewBox="0 0 120 70" class="dial" role="img" aria-label="${esc(label)}"><path d="M14 58 A46 46 0 0 1 60 12" stroke="var(--red)" stroke-width="8" fill="none" opacity=".35"/><path d="M60 12 A46 46 0 0 1 106 58" stroke="var(--green)" stroke-width="8" fill="none" opacity=".35"/><line x1="60" y1="58" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--fg)" stroke-width="2.5" stroke-linecap="round"/><circle cx="60" cy="58" r="4" fill="var(--fg)"/></svg>`;
}
function pressureHTML(sym, big) {
  const m = MAP[sym]; const P = pressOf(sym); const buyPct = Math.round((P.imb + 1) * 50);
  const maxW = Math.max(...P.walls.map(w => w.size));
  return `<div class="press ${big ? 'press--big' : ''}">
    <div class="press__dial">${dialSVG(P.imb, 'Order-book pressure')}<div class="num" style="text-align:center;font-weight:600">${buyPct}% buy pressure</div><div class="muted" style="text-align:center;font-size:12px">Bids vs asks within 0.5% of ${fpx(m.px)}</div></div>
    <div class="press__gauges">
      <div class="gauge"><span class="label">Regime</span><span class="badge ${P.regime === 'Volatile' ? 'badge--amber' : P.regime === 'Trending' ? 'badge--blue' : ''}">${P.regime}</span></div>
      <div class="gauge"><span class="label">Price action</span><div class="gbar"><i style="left:50%;width:${Math.abs(P.mom) / 3 * 50}%;${P.mom < 0 ? 'transform:translateX(-100%);background:var(--red)' : 'background:var(--green)'}"></i><span class="gbar__mid"></span></div></div>
      <div class="gauge"><span class="label">Liquidity</span><div class="gbar"><i style="left:0;width:${clamp(100 - P.vShort / (P.vLong || 1) * 40, 10, 100)}%;background:var(--blue)"></i></div></div>
    </div>
    <div class="press__walls"><div class="label">Liquidation walls</div>${P.walls.map(w => `<div class="wall"><span class="num ${w.side === 'Long liqs' ? 'down' : 'up'}">${fpx(w.px)}</span><span class="wall__bar"><i style="width:${w.size / maxW * 100}%;background:${w.side === 'Long liqs' ? 'var(--red)' : 'var(--green)'}"></i></span><span class="num muted">${(w.size / 1e7).toFixed(1)} Cr</span></div>`).join('')}</div>
  </div>`;
}

/* ---------- news feed + AI: sources, sentiment, tickers, position-aware sorting, one-click trades, ideas, markers on chart */
const SENT = { bull: ['Bullish', 'badge--green'], bear: ['Bearish', 'badge--red'], neutral: ['Neutral', ''] };
const NSRC = ['X', 'Telegram', 'RSS'];
function enrichNews(n, i) {
  const h = n.h.toLowerCase();
  n.sent = n.sent || (/miss|slide|fall|soften|drop|weak|above forecasts/.test(h) ? 'bear' : /inflow|rise|beat|confirm|steady|steadies|upgrade/.test(h) ? 'bull' : 'neutral');
  n.src = n.src || NSRC[(i ?? Math.floor(Math.random() * 3)) % 3];
  n.tickers = n.sym === '*' ? ['US500', 'GOLD', 'BTC'] : [n.sym];
  n.id = n.id || uid();
  return n;
}
news.forEach(enrichNews);
const impactsOf = n => mine(S.positions).filter(p => n.tickers.includes(p.sym));
function symNewsHTML() {
  const m = MAP[S.sym]; const all = feedNews();
  const mineN = all.filter(n => n.sym === S.sym || (n.tickers || []).includes(S.sym));
  const wide = all.filter(n => n.sym === '*' && !mineN.includes(n));
  return (mineN.length ? mineN.slice(0, 12).map(n => newsItemHTML(n, true)).join('') : `<div class="muted" style="font-size:12px;padding:6px 0">No headlines on ${m.n} yet. Market-wide news:</div>`) + (mineN.length < 6 ? wide.slice(0, 6 - mineN.length + (mineN.length ? 0 : 4)).map(n => newsItemHTML(n, true)).join('') : '');
}
function feedNews() {
  const ranked = rankedNews();
  return [...ranked.filter(n => impactsOf(n).length), ...ranked.filter(n => !impactsOf(n).length)];
}
function newsItemHTML(n, compact) {
  const imp = impactsOf(n); const [sl, sc] = SENT[n.sent]; const tsym = n.sym === '*' ? 'BTC' : n.sym;
  return `<div class="news__item${imp.length ? ' news__item--impact' : ''}"><span class="news__dot imp-${n.imp}" title="${{ red: 'Market-moving', amber: 'Notable', green: 'Context' }[n.imp]}"></span><div>
    <div>${esc(n.h)}</div>
    <div class="news__meta"><span class="src">${n.src}</span> · ${n.tickers.map(t => `<b>${t}</b>`).join(' ')} · ${ago(n.t)} <span class="badge ${sc}" style="height:18px">${sl}</span>${imp.length ? ` <span class="badge badge--amber" style="height:18px">Impacts your ${imp[0].dir > 0 ? 'long' : 'short'}</span>` : ''}</div>
    <div class="news__acts"><button type="button" class="btn btn--sm btn--green" data-nlong="${n.id}">Long ${tsym}</button><button type="button" class="btn btn--sm btn--danger" data-nshort="${n.id}">Short ${tsym}</button><button type="button" class="btn btn--sm btn--secondary" data-nidea="${n.id}">✦ Idea</button>${compact ? '' : `<button type="button" class="btn btn--sm btn--ghost" data-nanalog="${n.id}">Last time</button>`}</div>
  </div></div>`;
}
const newsById = id => news.find(n => n.id === id) || PAST_NEWS.find(n => n.id === id);
function tradeFromNews(n, dir) {
  const sym = n.sym === '*' ? 'BTC' : n.sym; const amt = PT.amt || 2000; const lev = PT.lev || 3;
  const m = MAP[sym]; const slPx = m.px * (1 - dir * m.vol); const tpPx = m.px * (1 + dir * m.vol * 2);
  const p = openPos({ sym, dir, amt, lev, slPx, tpPx, src: 'news', newsRef: { h: n.h, t: n.t, src: n.src } });
  if (p) { toast(`${dir > 0 ? 'Long' : 'Short'} ${m.s} from headline: ${rs(amt * lev)} at ${fpx(p.entry)} · SL ${fpx(slPx)} · TP ${fpx(tpPx)}. Reaction ${Math.round((p.opened - n.t) / 1000)}s.`, { tone: 'green' }); renderView(true); }
}
function ideaFor(n) {
  const sym = n.sym === '*' ? (n.sent === 'bear' ? 'GOLD' : 'US500') : n.sym; const m = MAP[sym];
  const dir = n.sent === 'bear' && n.sym !== '*' ? -1 : 1; const lev = m.k === 'Crypto' ? 3 : 2; const amt = 5000;
  return { id: uid(), t: now(), h: n.h, src: n.src, newsT: n.t, sym, dir, amt, lev, entry: m.px, tpPx: m.px * (1 + dir * m.vol * 2.2), slPx: m.px * (1 - dir * m.vol), why: `${SENT[n.sent][0]} read on ${m.n}${n.imp === 'red' ? ', market-moving' : ''}. Targets about 2× its typical daily move; stop at 1× so a normal swing doesn’t close it.`, status: 'new' };
}
function showIdea(idea) {
  const m = MAP[idea.sym]; const size = idea.amt * idea.lev;
  modal(`<div class="modal__bd stack"><div class="row">${logoHTML(m, true)}<div><h2 style="margin:0">✦ ${idea.dir > 0 ? 'Long' : 'Short'} ${esc(m.n)}</h2><span class="muted" style="font-size:13px">From: “${esc(idea.h)}” · ${idea.src}</span></div></div>
    <div class="note" style="font-size:13px">${esc(idea.why)}</div>
    <dl style="margin:0"><div class="kv"><dt>Size</dt><dd>${rs(idea.amt)} × ${idea.lev}x = ${rs(size)}</dd></div><div class="kv"><dt>Entry (mark)</dt><dd>${fpx(m.px)}</dd></div>
      <div class="kv"><dt>Take-profit</dt><dd class="up">${fpx(idea.tpPx)} · ${srs(size * Math.abs(idea.tpPx / m.px - 1))}</dd></div><div class="kv"><dt>Stop-loss</dt><dd class="down">${fpx(idea.slPx)} · ${srs(-size * Math.abs(idea.slPx / m.px - 1))}</dd></div>
      <div class="kv"><dt>${tip('liq', 'Liq. price')}</dt><dd>${fpx(m.px * (1 - idea.dir * 0.95 / idea.lev))}</dd></div></dl>
    <p class="muted" style="margin:0;font-size:12px">An idea, not advice. Rule-based demo on simulated data.</p></div>
    <div class="modal__ft"><button class="btn btn--secondary" id="iDismiss">Dismiss</button><button class="btn ${idea.dir > 0 ? 'btn--green' : 'btn--danger'}" id="iAccept">Accept · ${idea.dir > 0 ? 'Long' : 'Short'} ${m.s}</button></div>`, b => {
    $('#iDismiss', b).onclick = () => { idea.status = 'dismissed'; save(); closeModal(); renderView(true); };
    $('#iAccept', b).onclick = () => { const p = openPos({ sym: idea.sym, dir: idea.dir, amt: idea.amt, lev: idea.lev, slPx: idea.slPx, tpPx: idea.tpPx, src: 'idea', newsRef: { h: idea.h, t: idea.newsT, src: idea.src } }); closeModal(); if (p) { idea.status = 'accepted'; idea.posId = p.id; save(); toast(`Idea accepted: ${idea.dir > 0 ? 'long' : 'short'} ${m.s} ${rs(size)}.`, { tone: 'green' }); renderView(true); } };
  });
}
document.addEventListener('click', e => {
  const l = e.target.closest('[data-nlong]'), s = e.target.closest('[data-nshort]'), i = e.target.closest('[data-nidea]'), an = e.target.closest('[data-nanalog]');
  if (l) tradeFromNews(newsById(l.dataset.nlong), 1);
  if (s) tradeFromNews(newsById(s.dataset.nshort), -1);
  if (i) { const idea = ideaFor(newsById(i.dataset.nidea)); S.ideas.unshift(idea); S.ideas = S.ideas.slice(0, 40); save(); showIdea(idea); }
  if (an) { AN.id = an.dataset.nanalog; go('ai'); setTimeout(() => $('#analogue') && $('#analogue').scrollIntoView({ block: 'center', behavior: 'smooth' }), 50); }
  const ri = e.target.closest('[data-idea]'); if (ri) { const idea = S.ideas.find(x => x.id === ri.dataset.idea); if (idea) showIdea(idea); }
});
function newsMarkers(sym) { return news.filter(n => n.tickers.includes(sym)).map(n => ({ t: n.t, color: n.imp, label: n.h })); }

/* ---------- smart money: ranked wallets, activity, copy / counter */
const WALLETS = [
  ['w1', 'Hype City desk', '0x7a3…9f1c', 92, 18.4, 64, 'Swing · crypto majors'],
  ['w2', 'Delta neutral Dev', '0x1be…44a0', 88, 9.2, 71, 'Funding carry'],
  ['w3', 'Mumbai Macro', '0xc09…e7d2', 81, 14.1, 58, 'Macro · gold & indices'],
  ['w4', 'SOL Sniper', '0x4f2…0b3e', 74, 31.6, 49, 'Momentum · high leverage'],
  ['w5', 'Quiet Whale', '0x9aa…12c8', 79, 6.3, 66, 'Slow size · BTC'],
  ['w6', 'Earnings Hunter', '0x2d7…c51f', 69, 11.8, 55, 'US stock events'],
  ['w7', 'Fade the Crowd', '0x63e…a90d', 62, -4.2, 47, 'Contrarian'],
  ['w8', 'Basis Bros', '0xe41…7f60', 85, 7.7, 73, 'Basis & carry'],
].map(([id, name, addr, trust, pnl30, win, style], i) => ({ id, name, addr, trust, pnl30, win, style, aum: (3 + i * 2.7) * 1e7, pos: [{ sym: MK[i % 3].s, dir: i % 2 ? -1 : 1, lev: [3, 5, 2, 10, 2, 3, 4, 2][i] }] }));
const WMAP = Object.fromEntries(WALLETS.map(w => [w.id, w]));
let wfeed = [];
(function seedFeed() { for (let i = 0; i < 9; i++) wfeed.push(walletEvent(WALLETS[i % WALLETS.length], now() - (i * 7 + 2) * 60e3)); })();
function walletEvent(w, t = now()) {
  const kinds = ['opened', 'closed', 'flipped', 'added to']; const kind = kinds[Math.floor(Math.random() * kinds.length)];
  const sym = Math.random() < .6 ? w.pos[0].sym : MK[Math.floor(Math.random() * MK.length)].s;
  let dir = w.pos[0].sym === sym ? w.pos[0].dir : (Math.random() < .5 ? 1 : -1);
  if (kind === 'flipped') { dir = -dir; w.pos[0] = { sym, dir, lev: w.pos[0].lev }; } else if (kind === 'opened') w.pos[0] = { sym, dir, lev: w.pos[0].lev };
  const size = Math.round((0.3 + Math.random() * 2.5) * 1e6);
  return { id: uid(), t, w: w.id, kind, sym, dir, size, lev: w.pos[0].lev, px: MAP[sym].px };
}
function tickWhales() {
  if (Math.random() > 1 / 9) return;
  const w = WALLETS[Math.floor(Math.random() * WALLETS.length)]; const ev = walletEvent(w); wfeed.unshift(ev); wfeed = wfeed.slice(0, 60);
  if (S.follows[w.id]) {
    if (S.copyCfg.auto && S.money === 'practice' && ev.kind !== 'closed') copyTrade(ev, 1, true);
  }
}
function copyTrade(ev, sign, auto) {
  const w = WMAP[ev.w]; const dir = ev.dir * sign; const lev = Math.min(ev.lev, S.copyCfg.maxLev);
  if (ev.kind === 'closed') { const p = mine(S.positions).find(x => x.sym === ev.sym && x.src === 'copy'); if (p) { const c = closePos(p, 'Copied close'); toast(`Closed your copied ${ev.sym}: ${srs(c.pnl)}.`); } else toast('Nothing to close: you have no copied position in ' + ev.sym + '.'); return renderView(true); }
  const m = MAP[ev.sym]; const p = openPos({ sym: ev.sym, dir, amt: S.copyCfg.amt, lev, slPx: m.px * (1 - dir * m.vol * 1.2), src: sign > 0 ? 'copy' : 'counter', wallet: w.id });
  if (p) { toast(`${auto ? 'Auto-' : ''}${sign > 0 ? 'Copied' : 'Countered'} ${w.name}: ${dir > 0 ? 'long' : 'short'} ${ev.sym} ${rs(S.copyCfg.amt * lev)} (${lev}x).`, { tone: 'green' }); renderView(true); }
}
function wfeedHTML(list, compact) {
  return list.map(ev => { const w = WMAP[ev.w]; return `<div class="wf"><div class="wf__top"><b>${esc(w.name)}</b> <span class="muted num">${w.addr}</span> <span class="muted" style="margin-left:auto;font-size:12px">${ago(ev.t)}</span></div>
    <div>${ev.kind} <span class="badge ${ev.dir > 0 ? 'badge--green' : 'badge--red'}" style="height:18px">${ev.dir > 0 ? 'long' : 'short'}</span> <b>${ev.sym}</b> · <span class="num">${rs(ev.size)}</span> · ${ev.lev}x at <span class="num">${fpx(ev.px)}</span></div>
    ${ev.kind === 'closed' ? `<div class="wf__acts"><button type="button" class="btn btn--sm btn--secondary" data-copy="${ev.id}:1">Close mine too</button></div>` : `<div class="wf__acts"><button type="button" class="btn btn--sm" data-copy="${ev.id}:1">Copy</button><button type="button" class="btn btn--sm btn--secondary" data-copy="${ev.id}:-1">Counter</button>${compact ? '' : `<button type="button" class="btn btn--sm btn--ghost" data-follow="${w.id}">${S.follows[w.id] ? 'Following ✓' : 'Follow'}</button>`}</div>`}</div>`; }).join('');
}
document.addEventListener('click', e => {
  const c = e.target.closest('[data-copy]'); if (c) { const [id, s] = c.dataset.copy.split(':'); const ev = wfeed.find(x => x.id === id); if (ev) copyTrade(ev, +s); }
  const f = e.target.closest('[data-follow]'); if (f) { const id = f.dataset.follow; S.follows[id] = !S.follows[id]; save(); toast(S.follows[id] ? `Following ${esc(WMAP[id].name)}. You’ll get an alert when they open, close or flip.` : `Unfollowed ${esc(WMAP[id].name)}.`, { tone: 'blue' }); renderView(true); }
});

/* ================================================================== v2 · Feature Guide additions (pages) */

/* ---------- PORTFOLIO: KPI strip, value ⇄ P&L chart, trade + funding history, auto journal, tax/TDS */
const PF = { mode: 'value', range: 30, tab: 'trades' };
const scopeClosed = () => S.closed.filter(c => c.money === S.money);
function pfSeries() {
  const base = S.money === 'practice' ? 100000 : (S.deposits || []).reduce((s, d) => s + d.amt, 0);
  const since = PF.range ? now() - PF.range * 86400e3 : 0;
  const cl = scopeClosed().filter(c => c.closedAt >= since).sort((a, b) => a.closedAt - b.closedAt);
  const before = scopeClosed().filter(c => c.closedAt < since).reduce((s, c) => s + c.pnl, 0);
  const pts = []; let cum = 0; pts.push(PF.mode === 'value' ? base + before : 0);
  cl.forEach(c => { cum += c.pnl; pts.push(PF.mode === 'value' ? base + before + cum : cum); });
  const open = mine(S.positions).reduce((s, p) => s + netPnl(p), 0);
  pts.push(PF.mode === 'value' ? base + before + cum + open : cum + open);
  return pts.length > 1 ? pts : [pts[0], pts[0]];
}
function renderPortfolio(full) {
  if ($('#pfScope')) $('#pfScope').textContent = S.money === 'practice' ? 'Practice money' : 'Real money';
  if (false) {
    $('#kpis').innerHTML = `<div class="card empty" style="grid-column:1/-1"><b>You’re not signed in to a real account</b>Your real-money portfolio appears here once you finish KYC and add rupees.<div style="margin-top:12px"><button class="btn btn--sm" data-goto="onboard">Get started</button> <button class="btn btn--secondary btn--sm" data-money-go="practice">View practice portfolio</button></div></div>`;
    $('#pfTable').innerHTML = ''; $('#ajournal').innerHTML = ''; drawChart($('#pfChart')); renderTdsCenter(); return;
  }
  const ps = mine(S.positions); const cl = scopeClosed(); const d30 = now() - 30 * 86400e3;
  const unreal = ps.reduce((s, p) => s + netPnl(p), 0); const margin = ps.reduce((s, p) => s + p.amt, 0);
  const value = S.bal[S.money] + margin + unreal;
  const real30 = cl.filter(c => c.closedAt >= d30).reduce((s, c) => s + c.pnl, 0);
  const fund30 = S.funding.filter(f => f.money === S.money && f.t >= d30).reduce((s, f) => s + f.amt, 0) + ps.reduce((s, p) => s + (p.fund || 0), 0);
  const fees30 = cl.filter(c => c.closedAt >= d30).reduce((s, c) => s + c.fees, 0) + ps.reduce((s, p) => s + p.feesPaid, 0);
  const wins = cl.filter(c => c.pnl > 0).length;
  $('#kpis').innerHTML = [['Account value', rs(value), ''], ['Unrealised P&L', srs(unreal), cls(unreal)], ['Realised · 30d', srs(real30), cls(real30)], ['Funding · 30d', srs(-fund30), cls(-fund30)], ['Fees + GST · 30d', rs(fees30), ''], ['Win rate', cl.length ? Math.round(wins / cl.length * 100) + '%' : '—', '']]
    .map(([k, v, c]) => `<div class="card stat"><div class="stat__label">${k}</div><div class="stat__value num ${c}" style="font-size:20px">${v}</div></div>`).join('');
  drawChart($('#pfChart'));
  if (full) renderPfTable();
  if (full) { renderAutoJournal(); renderTdsCenter(); }
}
function renderPfTable() {
  const el = $('#pfTable');
  if (PF.tab === 'trades') {
    const cl = [...scopeClosed()].sort((a, b) => b.closedAt - a.closedAt).slice(0, 200);
    el.innerHTML = cl.length ? `<table class="table table--compact"><thead><tr><th>Closed</th><th>Market</th><th>Side</th><th class="num">Size</th><th class="num">Entry</th><th class="num">Exit</th><th class="num">Fees</th><th class="num">Funding</th><th class="num">P&amp;L</th><th>Tag</th></tr></thead><tbody>${cl.map(c => `<tr><td>${fmtTime(c.closedAt)}</td><td><b>${c.sym}</b></td><td>${c.prod === 'spot' ? 'Spot' : c.dir > 0 ? 'Long' : 'Short'} ${c.lev}x</td><td class="num">${rs(c.amt * c.lev)}</td><td class="num">${fpx(c.entry)}</td><td class="num">${fpx(c.exit)}</td><td class="num">${rs(c.fees)}</td><td class="num">${c.fund ? srs(-c.fund) : '—'}</td><td class="num ${cls(c.pnl)}">${srs(c.pnl)}</td><td><span class="badge">${tagOf(c)}</span>${c.sample ? ' <span class="badge badge--outline">sample</span>' : ''}</td></tr>`).join('')}</tbody></table>` : `<div class="empty"><b>No trades yet</b>Closed trades show up here with fees, funding and P&amp;L.</div>`;
  } else {
    const fl = S.funding.filter(f => f.money === S.money).slice().reverse();
    el.innerHTML = fl.length ? `<table class="table table--compact"><thead><tr><th>Time</th><th>Market</th><th>Side</th><th class="num">Position size</th><th class="num">Rate / hour</th><th class="num">Paid (−) / received (+)</th></tr></thead><tbody>${fl.map(f => `<tr><td>${fmtTime(f.t)}</td><td><b>${f.sym}</b></td><td>${f.dir > 0 ? 'Long' : 'Short'}</td><td class="num">${rs(f.size)}</td><td class="num">${f.rate.toFixed(4)}%</td><td class="num ${cls(-f.amt)}">${srs(-f.amt)}</td></tr>`).join('')}</tbody></table>` : `<div class="empty"><b>No funding payments yet</b>Hold a perpetual for a simulated hour (one real minute) to see funding here.</div>`;
  }
}
const TAGS = { manual: 'Manual', news: 'News', idea: 'AI idea', preset: 'Preset', copy: 'Copy', counter: 'Counter', rule: 'Rule', basket: 'Basket', TWAP: 'TWAP', Chase: 'Chase', order: 'Limit', limit: 'Limit', typed: 'Typed', onboarding: 'Onboarding', 'Telegram': 'Telegram' };
const tagOf = c => TAGS[c.src] || 'Manual';
function renderAutoJournal() {
  const cl = scopeClosed(); const el = $('#ajournal');
  if (!cl.length) { el.innerHTML = `<div class="empty"><b>No trades to analyse yet</b>Every trade is logged and tagged with what started it.</div>`; return; }
  const by = {}; cl.forEach(c => { const k = tagOf(c); (by[k] = by[k] || { n: 0, w: 0, pnl: 0 }); by[k].n++; if (c.pnl > 0) by[k].w++; by[k].pnl += c.pnl; });
  const newsT = cl.filter(c => c.newsRef && c.newsRef.t); const speeds = newsT.map(c => (c.opened - c.newsRef.t) / 1000).filter(x => x >= 0);
  const avgS = speeds.length ? speeds.reduce((a, b) => a + b, 0) / speeds.length : 0;
  const fast = newsT.filter(c => (c.opened - c.newsRef.t) / 1000 <= 60), slow = newsT.filter(c => (c.opened - c.newsRef.t) / 1000 > 60);
  const avg = a => a.length ? a.reduce((s, c) => s + c.pnl, 0) / a.length : 0;
  const bySrc = {}; newsT.forEach(c => { const k = c.newsRef.src || 'RSS'; (bySrc[k] = bySrc[k] || { n: 0, pnl: 0 }); bySrc[k].n++; bySrc[k].pnl += c.pnl; });
  const mx = Math.max(1, ...Object.values(bySrc).map(b => Math.abs(b.pnl)));
  el.innerHTML = `${cl.some(c => c.sample) ? '<div class="note" style="margin-bottom:12px">Includes sample trades so the analytics have something to show.</div>' : ''}
    <table class="table table--compact"><thead><tr><th>Started by</th><th class="num">Trades</th><th class="num">Win rate</th><th class="num">Net P&amp;L</th></tr></thead><tbody>${Object.entries(by).sort((a, b) => b[1].pnl - a[1].pnl).map(([k, b]) => `<tr><td>${k}</td><td class="num">${b.n}</td><td class="num">${Math.round(b.w / b.n * 100)}%</td><td class="num ${cls(b.pnl)}">${srs(b.pnl)}</td></tr>`).join('')}</tbody></table>
    <div class="grid g-2" style="margin-top:14px;gap:12px">
      <div><div class="label">Reaction speed on news trades</div><div class="stat__value num" style="font-size:20px">${speeds.length ? Math.round(avgS) + 's' : '—'}</div><div class="muted" style="font-size:12px">${newsT.length ? `Within a minute: ${srs(avg(fast))}/trade · slower: ${srs(avg(slow))}/trade` : 'Trade from a headline to measure it.'}</div></div>
      <div><div class="label">Which news sources made you money</div>${Object.keys(bySrc).length ? Object.entries(bySrc).map(([k, b]) => `<div class="bar-row" style="grid-template-columns:70px 1fr 70px"><span>${k}</span><span class="track"><i style="width:${Math.abs(b.pnl) / mx * 100}%;background:${b.pnl >= 0 ? 'var(--green)' : 'var(--red)'}"></i></span><span class="num ${cls(b.pnl)}">${srs(b.pnl)}</span></div>`).join('') : '<div class="muted" style="font-size:12px">No news-tagged trades yet.</div>'}</div>
    </div>`;
}
function renderTdsCenter() {
  const fy = fyOf(now()); const sel = $('#fySel'); const cur = +sel.value || fy;
  if (!sel.children.length) sel.innerHTML = [fy, fy - 1].map(y => `<option value="${y}" ${y === cur ? 'selected' : ''}>FY ${y}–${String(y + 1).slice(2)}</option>`).join('');
  const ts = taxTrades(); const spot = ts.filter(c => c.prod === 'spot'); const y = +sel.value || fy;
  const qs = [['Q1', 'Apr–Jun', 3, 5], ['Q2', 'Jul–Sep', 6, 8], ['Q3', 'Oct–Dec', 9, 11], ['Q4', 'Jan–Mar', 0, 2]].map(([q, lbl, a, b]) => { const yr = a < 3 ? y + 1 : y; const list = spot.filter(c => { const d = new Date(c.closedAt + 5.5 * 3600e3); return d.getUTCFullYear() === yr && d.getUTCMonth() >= a && d.getUTCMonth() <= b; }); return { q, lbl, sale: list.reduce((s, c) => s + c.amt * c.exit / c.entry, 0), tds: list.reduce((s, c) => s + (c.tds || 0), 0), past: now() > Date.UTC(yr, b + 1, 1) }; });
  const tot = qs.reduce((s, q) => s + q.tds, 0);
  $('#tdsBox').innerHTML = `<div class="grid g-3" style="gap:12px"><div><div class="label">TDS deducted (FY)</div><div class="stat__value num" style="font-size:20px">${rs(tot)}</div></div><div><div class="label">Crypto sold (VDA)</div><div class="stat__value num" style="font-size:20px">${rs(qs.reduce((s, q) => s + q.sale, 0))}</div></div><div><div class="label">Shows in your AIS</div><div class="stat__value" style="font-size:20px">${tot ? 'Yes' : '—'}</div></div></div>
    <table class="table table--compact" style="margin-top:12px"><thead><tr><th>Quarter</th><th class="num">Crypto sold</th><th class="num">TDS (1%)</th><th>Status</th></tr></thead><tbody>${qs.map(q => `<tr><td>${q.q} · ${q.lbl}</td><td class="num">${rs(q.sale)}</td><td class="num">${rs(q.tds)}</td><td>${q.tds ? `<span class="badge ${q.past ? 'badge--green' : 'badge--blue'}">${q.past ? 'Filed by BL · in AIS' : 'Being deducted'}</span>` : '<span class="muted">—</span>'}</td></tr>`).join('')}</tbody></table>
    <p class="muted" style="font-size:12px;margin:8px 0 0">TDS applies to crypto you own (spot). INR-settled perpetuals have no per-trade TDS in this prototype; their treatment is being finalised.</p>`;
  renderTax();
}
$('#pfMode').addEventListener('click', e => { const b = e.target.closest('[data-pf]'); if (!b) return; PF.mode = b.dataset.pf; $$('#pfMode button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); drawChart($('#pfChart')); });
$('#pfRange').addEventListener('click', e => { const b = e.target.closest('[data-pfr]'); if (!b) return; PF.range = +b.dataset.pfr; $$('#pfRange button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); drawChart($('#pfChart')); });
$('#pfTabs').addEventListener('click', e => { const b = e.target.closest('[data-pft]'); if (!b) return; PF.tab = b.dataset.pft; $$('#pfTabs button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); renderPfTable(); });
$('#pfCsv').onclick = () => {
  const rows = PF.tab === 'trades' ? scopeClosed().map(c => ({ closed: new Date(c.closedAt).toISOString(), market: c.sym, side: c.prod === 'spot' ? 'spot' : c.dir > 0 ? 'long' : 'short', lev: c.lev, size: (c.amt * c.lev).toFixed(2), entry: c.entry.toFixed(2), exit: c.exit.toFixed(2), fees: c.fees.toFixed(2), funding: (c.fund || 0).toFixed(2), pnl: c.pnl.toFixed(2), tag: tagOf(c) }))
    : S.funding.filter(f => f.money === S.money).map(f => ({ time: new Date(f.t).toISOString(), market: f.sym, side: f.dir > 0 ? 'long' : 'short', size: f.size.toFixed(2), rate_per_hour_pct: f.rate.toFixed(4), amount: (-f.amt).toFixed(2) }));
  if (!rows.length) return toast('Nothing to export yet.');
  const csv = [Object.keys(rows[0]).join(','), ...rows.map(r => Object.values(r).join(','))].join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `bharatliquid-${PF.tab}.csv`; a.click();
};
attachChart($('#pfChart'), () => ({ sym: 'BTC', series: pfSeries(), fmt: v => rs(v), zero: PF.mode === 'pnl', color: (() => { const s = pfSeries(); return s[s.length - 1] >= s[0] ? 'up' : 'down'; })() }));
document.addEventListener('click', e => { const b = e.target.closest('[data-money-go]'); if (b) setMoney(b.dataset.moneyGo); });

/* ---------- AUTOMATE: conditional orders engine with AND/OR, shadow mode, news triggers */
const COND_T = { price: 'Price of', change: 'Today’s change of', rsi: 'RSI(14) of', news: 'Headline mentions', odds: 'Prediction odds of', pos: 'My P&L on' };
const RF = { name: '', join: 'AND', conds: [], action: { kind: 'close', sym: 'BTC', dir: 1, amt: 2000, lev: 2 }, mode: 'shadow' };
function rsiOf(sym) { const h = MAP[sym].hist; const pts = []; for (let i = h.length - 15 * 15; i < h.length; i += 15) if (i > 0) pts.push(h[i]); let g = 0, l = 0; for (let i = 1; i < pts.length; i++) { const d = pts[i] - pts[i - 1]; if (d > 0) g += d; else l -= d; } return l === 0 ? 100 : 100 - 100 / (1 + g / l); }
function condHolds(c) {
  const m = MAP[c.sym];
  switch (c.type) {
    case 'price': return c.op === '>' ? m.px > c.val : m.px < c.val;
    case 'change': return c.op === '>' ? chg(m) > c.val : chg(m) < c.val;
    case 'rsi': { const r = rsiOf(c.sym); return c.op === '>' ? r > c.val : r < c.val; }
    case 'news': return news.some(n => now() - n.t < 90e3 && n.h.toLowerCase().includes((c.kw || '').toLowerCase()) && (c.sent === 'any' || n.sent === c.sent));
    case 'odds': { const ev = EVENTS.find(e => e.id === c.ev); return ev && (c.op === '>' ? ev.odds > c.val : ev.odds < c.val); }
    case 'pos': { const p = mine(S.positions).find(x => x.sym === c.sym); return !!p && (c.op === '>' ? netPnl(p) > c.val : netPnl(p) < c.val); }
  }
  return false;
}
const condText = c => c.type === 'news' ? `headline mentions “${esc(c.kw)}”${c.sent !== 'any' ? ` (${SENT[c.sent][0].toLowerCase()})` : ''}` : c.type === 'odds' ? `odds of ${esc((EVENTS.find(e => e.id === c.ev) || {}).q || c.ev)} ${c.op} ${c.val}%` : `${COND_T[c.type].toLowerCase()} ${c.sym} ${c.op} ${c.type === 'price' ? fpx(c.val) : c.type === 'change' ? c.val + '%' : c.type === 'pos' ? rs(c.val) : c.val}`;
const actText = a => a.kind === 'close' ? `close my ${a.sym} position` : `${a.dir > 0 ? 'long' : 'short'} ${a.sym} ${rs(a.amt)} at ${a.lev}x`;
function evalRules() {
  for (const r of S.rules) {
    if (!r.on) continue;
    const res = r.conds.map(condHolds); const ok = r.join === 'AND' ? res.every(Boolean) : res.some(Boolean);
    if (ok && !r.was && now() - (r.last || 0) > 30e3) {
      r.last = now(); r.fired = (r.fired || 0) + 1;
      const line = `${r.name}: ${r.conds.map(condText).join(` ${r.join} `)} → ${actText(r.action)}`;
      if (r.mode === 'shadow') { S.shadow.unshift({ t: now(), text: line, rule: r.id }); S.shadow = S.shadow.slice(0, 60); toast(`Shadow: “${esc(r.name)}” would have fired.`, { ch: 'Automate', tone: 'amber' }); }
      else {
        const a = r.action;
        if (a.kind === 'close') { const p = mine(S.positions).find(x => x.sym === a.sym); if (p) { const c = closePos(p, 'Rule: ' + r.name); notify(`Rule “${esc(r.name)}” closed ${a.sym}: ${srs(c.pnl)}.`, { tone: 'blue', ch: 'Automate' }); } }
        else { const m = MAP[a.sym]; const p = openPos({ sym: a.sym, dir: a.dir, amt: a.amt, lev: a.lev, slPx: m.px * (1 - a.dir * m.vol), src: 'rule' }); if (p) notify(`Rule “${esc(r.name)}” opened ${a.dir > 0 ? 'long' : 'short'} ${a.sym}.`, { tone: 'blue', ch: 'Automate' }); }
        S.shadow.unshift({ t: now(), text: '✓ LIVE · ' + line, rule: r.id, live: true });
      }
      save(); if (S.view === 'automate') renderAutomate(true);
    }
    r.was = ok;
  }
}
function condRowHTML(c, i) {
  const sel = (name, opts, v) => `<select class="select select--xs" data-c="${i}:${name}">${opts.map(([k, l]) => `<option value="${k}" ${String(v) === String(k) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const mk = MK.map(m => [m.s, m.s]);
  const body = c.type === 'news' ? `<input class="input select--xs" data-c="${i}:kw" value="${esc(c.kw || '')}" placeholder="keyword, e.g. Fed">${sel('sent', [['any', 'any tone'], ['bull', 'bullish'], ['bear', 'bearish']], c.sent)}`
    : c.type === 'odds' ? `${sel('ev', EVENTS.map(e => [e.id, e.q]), c.ev)}${sel('op', [['>', 'above'], ['<', 'below']], c.op)}<input class="input num select--xs" data-c="${i}:val" value="${c.val}" style="width:64px"><span class="muted">%</span>`
    : `${sel('sym', mk, c.sym)}${sel('op', [['>', 'above'], ['<', 'below']], c.op)}<input class="input num select--xs" data-c="${i}:val" value="${c.type === 'price' ? +(+c.val).toPrecision(6) : c.val}" style="width:96px">`;
  return `<div class="cond">${i ? `<span class="badge badge--outline">${RF.join}</span>` : '<span class="badge">IF</span>'}${sel('type', Object.entries(COND_T), c.type)}${body}<button type="button" class="btn btn--ghost btn--sm icon-btn" data-crm="${i}" aria-label="Remove condition">×</button></div>`;
}
function newCond(type = 'price') { const m = MAP.BTC; return { type, sym: 'BTC', op: '<', val: type === 'price' ? +(m.px * .99).toPrecision(5) : type === 'rsi' ? 30 : type === 'change' ? -2 : type === 'pos' ? -500 : 60, kw: 'Fed', sent: 'any', ev: EVENTS[0].id }; }
function renderRuleForm() {
  if (!RF.conds.length) RF.conds = [newCond()];
  const a = RF.action;
  $('#ruleForm').innerHTML = `<div class="chips">${RULE_TPL.map((t, i) => `<button type="button" class="chip" style="font-family:var(--sans)" data-rtpl="${i}">${esc(t.name)}</button>`).join('')}</div>
    <div class="field"><label class="label" for="rName">Rule name</label><input class="input" id="rName" value="${esc(RF.name)}" placeholder="e.g. Protect my BTC long"></div>
    <div class="row row--between"><span class="label">Conditions</span><div class="seg seg--sm" role="group" aria-label="Join">${['AND', 'OR'].map(j => `<button type="button" data-rjoin="${j}" aria-pressed="${RF.join === j}">${j}</button>`).join('')}</div></div>
    <div class="stack" style="gap:8px">${RF.conds.map(condRowHTML).join('')}</div>
    <button type="button" class="btn btn--secondary btn--sm" data-cadd style="justify-self:start">+ Add condition</button>
    <div class="field"><span class="label">Then</span><div class="cond"><span class="badge">THEN</span>
      <select class="select select--xs" data-a="kind"><option value="close" ${a.kind === 'close' ? 'selected' : ''}>Close my position in</option><option value="open" ${a.kind === 'open' ? 'selected' : ''}>Open a position in</option></select>
      <select class="select select--xs" data-a="sym">${MK.map(m => `<option ${a.sym === m.s ? 'selected' : ''}>${m.s}</option>`).join('')}</select>
      ${a.kind === 'open' ? `<select class="select select--xs" data-a="dir"><option value="1" ${a.dir > 0 ? 'selected' : ''}>long</option><option value="-1" ${a.dir < 0 ? 'selected' : ''}>short</option></select><input class="input num select--xs" data-a="amt" value="${a.amt}" style="width:80px" aria-label="Amount"><input class="input num select--xs" data-a="lev" value="${a.lev}" style="width:48px" aria-label="Leverage"><span class="muted">x</span>` : ''}</div></div>
    <div class="row row--between"><div class="seg" role="group" aria-label="Mode">${[['shadow', 'Shadow (dry run)'], ['live', 'Live']].map(([k, l]) => `<button type="button" data-rmode="${k}" aria-pressed="${RF.mode === k}">${l}</button>`).join('')}</div><button class="btn" type="submit">Create rule</button></div>
    <p class="muted" style="margin:0;font-size:12px">Shadow mode logs every time the rule would have fired, without placing anything. Switch to Live when the log looks right.</p>`;
}
const RULE_TPL = [
  { name: 'Close BTC long if ETH breaks down', join: 'OR', conds: [{ type: 'price', sym: 'ETH', op: '<', val: 0.985 }, { type: 'change', sym: 'ETH', op: '<', val: -3 }], action: { kind: 'close', sym: 'BTC' } },
  { name: 'Long gold on Fed headlines', join: 'AND', conds: [{ type: 'news', kw: 'Fed', sent: 'any' }, { type: 'rsi', sym: 'GOLD', op: '<', val: 60 }], action: { kind: 'open', sym: 'GOLD', dir: 1, amt: 3000, lev: 2 } },
  { name: 'Short TSLA when overbought', join: 'AND', conds: [{ type: 'rsi', sym: 'TSLA', op: '>', val: 70 }], action: { kind: 'open', sym: 'TSLA', dir: -1, amt: 2000, lev: 2 } },
  { name: 'Risk-on if cut odds jump', join: 'AND', conds: [{ type: 'odds', ev: 'fomc', op: '>', val: 70 }], action: { kind: 'open', sym: 'US500', dir: 1, amt: 5000, lev: 2 } },
];
$('#ruleForm').addEventListener('click', e => {
  const t = e.target.closest('[data-rtpl]'); if (t) { const tp = RULE_TPL[+t.dataset.rtpl]; RF.name = tp.name; RF.join = tp.join; RF.conds = tp.conds.map(c => ({ ...newCond(c.type), ...c, val: c.type === 'price' ? +(MAP[c.sym].px * c.val).toPrecision(5) : c.val })); RF.action = { ...RF.action, dir: 1, amt: 2000, lev: 2, ...tp.action }; renderRuleForm(); }
  const j = e.target.closest('[data-rjoin]'); if (j) { RF.join = j.dataset.rjoin; renderRuleForm(); }
  if (e.target.closest('[data-cadd]')) { RF.conds.push(newCond('change')); renderRuleForm(); }
  const rm = e.target.closest('[data-crm]'); if (rm) { RF.conds.splice(+rm.dataset.crm, 1); renderRuleForm(); }
  const md = e.target.closest('[data-rmode]'); if (md) { RF.mode = md.dataset.rmode; renderRuleForm(); }
});
$('#ruleForm').addEventListener('change', e => {
  const c = e.target.dataset.c, a = e.target.dataset.a;
  if (c) { const [i, k] = c.split(':'); const cd = RF.conds[+i]; cd[k] = ['val'].includes(k) ? num(e.target.value) * (String(e.target.value).trim().startsWith('-') ? -1 : 1) : e.target.value; if (k === 'type') Object.assign(cd, newCond(e.target.value)); if (k === 'sym' && cd.type === 'price') cd.val = +(MAP[cd.sym].px * .99).toPrecision(5); renderRuleForm(); }
  if (a) { RF.action[a] = ['amt', 'lev', 'dir'].includes(a) ? +num(e.target.value) * (a === 'dir' && e.target.value === '-1' ? -1 : 1) : e.target.value; renderRuleForm(); }
});
$('#ruleForm').addEventListener('input', e => { if (e.target.id === 'rName') RF.name = e.target.value; const c = e.target.dataset.c; if (c && c.endsWith(':kw')) RF.conds[+c.split(':')[0]].kw = e.target.value; });
$('#ruleForm').addEventListener('submit', e => {
  e.preventDefault(); if (!RF.conds.length) return toast('Add at least one condition.', { tone: 'red' });
  const r = { id: uid(), name: RF.name.trim() || 'Rule ' + (S.rules.length + 1), join: RF.join, conds: JSON.parse(JSON.stringify(RF.conds)), action: { ...RF.action }, mode: RF.mode, on: true, fired: 0, created: now() };
  S.rules.unshift(r); save(); toast(`Rule “${esc(r.name)}” created in ${r.mode === 'shadow' ? 'shadow mode' : 'live mode'}.`, { tone: 'green' }); RF.name = ''; RF.conds = []; renderAutomate(true);
});
function renderAutomate(full) {
  $('#ruleCount').textContent = S.rules.length;
  if (full) renderRuleForm();
  const live = S.rules.map(r => { const res = r.conds.map(condHolds); return `<div class="rule"><div class="row row--between"><b>${esc(r.name)}</b><span class="row" style="gap:6px"><span class="badge ${r.mode === 'live' ? 'badge--green' : 'badge--amber'}">${r.mode === 'live' ? 'Live' : 'Shadow'}</span><span class="switch"><input type="checkbox" data-ron="${r.id}" ${r.on ? 'checked' : ''} aria-label="Rule on"><span></span></span></span></div>
    <div class="muted" style="font-size:12px">${r.conds.map((c, i) => `<span class="${res[i] ? 'up' : ''}">${res[i] ? '●' : '○'} ${condText(c)}</span>`).join(` <b>${r.join}</b> `)} → ${actText(r.action)}</div>
    <div class="row" style="gap:6px;font-size:12px"><span class="muted">Fired ${r.fired || 0}× ${r.last ? '· last ' + ago(r.last) : ''}</span><span style="margin-left:auto"></span>${r.mode === 'shadow' ? `<button type="button" class="btn btn--sm btn--secondary" data-rlive="${r.id}">Go live</button>` : `<button type="button" class="btn btn--sm btn--ghost" data-rshadow="${r.id}">Back to shadow</button>`}<button type="button" class="btn btn--sm btn--ghost" data-rdel="${r.id}">Delete</button></div></div>`; }).join('');
  $('#rulesList').innerHTML = live || `<div class="empty"><b>No rules yet</b>Start from a template on the left. New rules begin in shadow mode.</div>`;
  $('#shadowLog').innerHTML = S.shadow.length ? S.shadow.map(s => `<div class="algo" style="font-size:12px"><span class="muted num">${fmtTime(s.t)}</span> ${esc(s.text)}</div>`).join('') : `<div class="empty" style="padding:16px">Nothing has fired yet.</div>`;
  if (!full) return;
  $$('#alSym').forEach(s => { if (!s.children.length) s.innerHTML = MK.map(m => `<option value="${m.s}">${m.n}</option>`).join(''); });
  renderAlerts(); renderPhone(); renderTg(); renderPlaybooks(); renderBasket();
}
document.addEventListener('click', e => {
  const l = e.target.closest('[data-rlive]'), sh = e.target.closest('[data-rshadow]'), d = e.target.closest('[data-rdel]');
  if (l) { const r = S.rules.find(x => x.id === l.dataset.rlive); r.mode = 'live'; save(); toast(`“${esc(r.name)}” is live. It will place real orders in ${S.money === 'practice' ? 'practice' : 'your real'} account.`, { tone: 'amber' }); renderAutomate(true); }
  if (sh) { const r = S.rules.find(x => x.id === sh.dataset.rshadow); r.mode = 'shadow'; save(); renderAutomate(true); }
  if (d) { S.rules = S.rules.filter(x => x.id !== d.dataset.rdel); save(); renderAutomate(true); }
});
document.addEventListener('change', e => { const r = e.target.closest('[data-ron]'); if (r) { const x = S.rules.find(q => q.id === r.dataset.ron); x.on = r.checked; save(); } });

/* ---------- Telegram bot: link, push, /trade /wallet /status */
function renderTg() {
  $('#tgState').textContent = S.tg.linked ? 'Linked' : 'Not linked'; $('#tgState').className = 'badge ' + (S.tg.linked ? 'badge--green' : '');
  if (!S.tg.linked) { $('#tgBot').innerHTML = `<p class="muted" style="margin:0;font-size:13px">Open <b>@BharatLiquidBot</b> in Telegram and send this code to link your account:</p><div class="ref-code">/link ${S.ref.code}</div><button class="btn" type="button" data-tglink>Simulate linking</button>`; return; }
  $('#tgBot').innerHTML = `<div class="phone phone--tg" style="min-height:180px;max-height:240px;overflow:auto" id="tgChat">${S.tg.chat.slice(-10).map(m => `<div class="bubble" style="${m.me ? 'justify-self:end;background:#dcf8c6;color:#111' : ''}">${esc(m.text).replace(/\n/g, '<br>')}</div>`).join('')}</div>
    <div class="chips">${['/status', '/wallet', '/trade BTC long 2000', '/trade GOLD short 3000 2x'].map(c => `<button type="button" class="chip" style="font-family:var(--mono)" data-tgcmd="${c}">${c}</button>`).join('')}</div>
    <form class="row" id="tgForm"><input class="input" id="tgIn" placeholder="/trade ETH long 1500"><button class="btn" type="submit">Send</button></form>`;
  const ch = $('#tgChat'); ch.scrollTop = ch.scrollHeight;
  $('#tgForm').onsubmit = e => { e.preventDefault(); tgSend($('#tgIn').value); };
}
function tgSend(text) {
  text = text.trim(); if (!text) return; S.tg.chat.push({ me: true, text }); let reply;
  if (text === '/status') { const ps = mine(S.positions); reply = ps.length ? ps.map(p => `${p.sym} ${p.prod === 'spot' ? 'spot' : p.dir > 0 ? 'long' : 'short'} ${p.lev}x · ${srs(netPnl(p))}`).join('\n') : 'No open positions.'; }
  else if (text === '/wallet') reply = `Practice: ${rs(S.bal.practice)}\nReal: ${rs(S.bal.real)}${S.usdc ? `\nUSDC wallet: ${S.usdc.toFixed(2)} USDC` : ''}`;
  else if (text.startsWith('/trade')) { const p = parseOrder(text.replace('/trade', '').replace(/\blong\b/, 'buy').replace(/\bshort\b/, 'sell')); if (!p.ok) reply = `I need ${p.missing.join(', ')}. Try /trade BTC long 2000`; else { const m = MAP[p.sym]; const pos = openPos({ sym: p.sym, dir: p.dir, amt: p.amt, lev: p.lev, slPx: m.px * (1 - p.dir * m.vol), src: 'Telegram' }); reply = pos ? `✅ ${p.dir > 0 ? 'Long' : 'Short'} ${p.sym} ${rs(p.amt)} at ${p.lev}x · fill ${fpx(pos.entry)} · SL ${fpx(pos.slPx)}` : '❌ Not enough balance.'; } }
  else reply = 'Commands: /status, /wallet, /trade <market> <long|short> <₹ amount> [2x]';
  S.tg.chat.push({ text: reply }); S.tg.chat = S.tg.chat.slice(-30); save(); renderTg(); renderHeader();
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-tglink]')) { S.tg.linked = true; S.tg.chat = [{ text: `Linked to BharatLiquid ✅\nYou’ll get alerts here. Try /status` }]; save(); renderTg(); toast('Telegram linked.', { tone: 'green' }); }
  const c = e.target.closest('[data-tgcmd]'); if (c) tgSend(c.dataset.tgcmd);
});

/* ---------- Playbooks (one-tap templates, publishable) */
const COMMUNITY = [{ name: 'Breakout scalper', amt: 3000, lev: 5, tpsl: true, tpPct: 0.8, slPct: 0.4, by: 'Hype City desk' }, { name: 'Funding fade', amt: 5000, lev: 2, tpsl: true, tpPct: 1.5, slPct: 1, by: 'Basis Bros' }, { name: 'News momentum', amt: 2000, lev: 3, tpsl: true, tpPct: 2, slPct: 1, by: 'Mumbai Macro' }];
function renderPlaybooks() {
  $('#playbooks').innerHTML = `<div class="label">Your playbooks</div>${S.presets.length ? S.presets.map(p => `<div class="row row--between"><button type="button" class="btn btn--secondary btn--sm" data-preset-go="${p.id}">▶ ${esc(p.name)}</button><label class="row" style="font-size:12px"><span class="switch"><input type="checkbox" data-pub="${p.id}" ${p.pub ? 'checked' : ''}><span></span></span> Publish</label></div>`).join('') : '<div class="muted" style="font-size:13px">Save presets from the Pro order ticket. Each becomes a one-tap button here.</div>'}
    <div class="label" style="margin-top:6px">Shared by others</div>${COMMUNITY.map((p, i) => `<div class="row row--between" style="font-size:13px"><span><b>${p.name}</b> <span class="muted">· ${p.by} · ₹${p.amt / 1000}k ${p.lev}x</span></span><button type="button" class="btn btn--ghost btn--sm" data-import="${i}">Import</button></div>`).join('')}`;
}
document.addEventListener('click', e => {
  const g = e.target.closest('[data-preset-go]'); if (g) applyPreset(g.dataset.presetGo);
  const im = e.target.closest('[data-import]'); if (im) { if (S.presets.length >= 10) return toast('You can keep up to 10 presets.'); const c = COMMUNITY[+im.dataset.import]; const p = { id: uid(), amt: c.amt, lev: c.lev, slip: 0.5, tpsl: c.tpsl, tpPct: c.tpPct, slPct: c.slPct, pub: false }; p.name = c.name; S.presets.push(p); save(); renderPlaybooks(); toast(`Imported “${c.name}”.`, { tone: 'green' }); }
});
document.addEventListener('change', e => { const p = e.target.closest('[data-pub]'); if (p) { const x = S.presets.find(q => q.id === p.dataset.pub); x.pub = p.checked; save(); toast(x.pub ? `“${esc(x.name)}” is published to your followers.` : 'Unpublished.'); } });

/* ---------- Basket orders + GTT with pre-trade margin preview */
const BK = { tab: 'basket', legs: [{ sym: 'BTC', dir: 1, amt: 3000, lev: 3 }, { sym: 'ETH', dir: 1, amt: 2000, lev: 3 }, { sym: 'US500', dir: -1, amt: 2000, lev: 2 }], gtt: { sym: 'NVDA', dir: 1, trig: 0, amt: 5000, lev: 2 } };
function renderBasket() {
  const box = $('#basket');
  const tabs = `<div class="seg seg--sm" role="group" aria-label="Order kind">${[['basket', 'Basket'], ['gtt', 'GTT']].map(([k, l]) => `<button type="button" data-bk="${k}" aria-pressed="${BK.tab === k}">${l}</button>`).join('')}</div>`;
  if (BK.tab === 'gtt') {
    const g = BK.gtt; if (!g.trig) g.trig = +(MAP[g.sym].px * .95).toPrecision(5);
    box.innerHTML = tabs + `<div class="cond"><select class="select select--xs" data-g="dir"><option value="1" ${g.dir > 0 ? 'selected' : ''}>Buy</option><option value="-1" ${g.dir < 0 ? 'selected' : ''}>Sell</option></select><select class="select select--xs" data-g="sym">${MK.map(m => `<option ${g.sym === m.s ? 'selected' : ''}>${m.s}</option>`).join('')}</select><span class="muted">at</span><input class="input num select--xs" data-g="trig" value="${g.trig}" style="width:100px"></div>
      <div class="cond"><input class="input num select--xs" data-g="amt" value="${g.amt}" style="width:90px" aria-label="Amount"><span class="muted">₹ ·</span><input class="input num select--xs" data-g="lev" value="${g.lev}" style="width:48px" aria-label="Leverage"><span class="muted">x · valid 1 year</span></div>
      <div class="kv"><dt>Margin needed when it triggers</dt><dd>${rs(g.amt + feesFor(g.amt, g.lev, g.sym).open)}</dd></div>
      <button type="button" class="btn" data-gtt-place>Place GTT</button><p class="muted" style="margin:0;font-size:12px">Good-till-triggered: waits up to a year for the price, then places your order.</p>`;
    return;
  }
  const tot = BK.legs.reduce((a, l) => { const f = feesFor(l.amt, l.lev, l.sym); a.m += l.amt; a.f += f.total; a.n += l.amt * l.lev; a.d[MAP[l.sym].k] = (a.d[MAP[l.sym].k] || 0) + l.dir * l.amt * l.lev; return a; }, { m: 0, f: 0, n: 0, d: {} });
  box.innerHTML = tabs + BK.legs.map((l, i) => `<div class="cond"><select class="select select--xs" data-l="${i}:dir"><option value="1" ${l.dir > 0 ? 'selected' : ''}>Long</option><option value="-1" ${l.dir < 0 ? 'selected' : ''}>Short</option></select><select class="select select--xs" data-l="${i}:sym">${MK.map(m => `<option ${l.sym === m.s ? 'selected' : ''}>${m.s}</option>`).join('')}</select><input class="input num select--xs" data-l="${i}:amt" value="${l.amt}" style="width:80px" aria-label="Amount"><input class="input num select--xs" data-l="${i}:lev" value="${l.lev}" style="width:44px" aria-label="Leverage"><button type="button" class="btn btn--ghost btn--sm icon-btn" data-lrm="${i}" aria-label="Remove leg">×</button></div>`).join('') +
    `<button type="button" class="btn btn--secondary btn--sm" data-ladd style="justify-self:start">+ Add leg</button>
    <div class="note" style="font-size:12px"><b style="color:var(--fg)">Margin preview:</b> ${rs(tot.m)} margin · ${rs(tot.n)} exposure · fees ${rs(tot.f)} · ${S.bal[S.money] >= tot.m + tot.f / 2 ? '<span class="up">fits your balance</span>' : '<span class="down">more than your balance</span>'}<br>Net by asset class: ${Object.entries(tot.d).map(([k, v]) => `${k} ${srs(v)}`).join(' · ')}</div>
    <button type="button" class="btn" data-bk-place>Place basket · ${BK.legs.length} legs</button>`;
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-bk]'); if (t) { BK.tab = t.dataset.bk; renderBasket(); }
  if (e.target.closest('[data-ladd]')) { BK.legs.push({ sym: 'SOL', dir: 1, amt: 1000, lev: 2 }); renderBasket(); }
  const rm = e.target.closest('[data-lrm]'); if (rm) { BK.legs.splice(+rm.dataset.lrm, 1); renderBasket(); }
  if (e.target.closest('[data-bk-place]')) { let n = 0; BK.legs.forEach(l => { const m = MAP[l.sym]; if (openPos({ ...l, slPx: m.px * (1 - l.dir * m.vol * 1.5), src: 'basket' })) n++; }); toast(`Basket placed: ${n} of ${BK.legs.length} legs filled.`, { tone: n === BK.legs.length ? 'green' : 'amber' }); renderView(true); }
  if (e.target.closest('[data-gtt-place]')) { const g = BK.gtt; addPending({ sym: g.sym, dir: g.dir, amt: g.amt, lev: g.lev, trig: g.trig, fillPx: g.trig, type: 'GTT', exp: now() + 365 * 86400e3, slLoss: defSL(g.sym, g.amt, g.lev) }); }
});
document.addEventListener('change', e => {
  const l = e.target.dataset && e.target.dataset.l; if (l) { const [i, k] = l.split(':'); BK.legs[+i][k] = k === 'sym' ? e.target.value : k === 'dir' ? +e.target.value : num(e.target.value); renderBasket(); }
  const g = e.target.dataset && e.target.dataset.g; if (g) { BK.gtt[g] = g === 'sym' ? e.target.value : g === 'dir' ? +e.target.value : num(e.target.value); if (g === 'sym') BK.gtt.trig = 0; renderBasket(); }
});

/* ---------- RADAR: funding / carry, pre-event positioning with odds, prediction markets, pressure */
const EVENTS = [
  { id: 'fomc', name: 'FOMC rate decision', when: Date.UTC(2026, 11, 16, 19, 0), q: 'Fed cuts by 25 bp', odds: 64, syms: ['GOLD', 'US500', 'BTC'], typ: '±1.5% gold, ±1% US 500' },
  { id: 'cpi', name: 'US CPI (Nov)', when: Date.UTC(2026, 11, 11, 13, 30), q: 'CPI above 2.8% y/y', odds: 41, syms: ['US100', 'US500', 'GOLD'], typ: '±1.2% US Tech 100' },
  { id: 'nvda', name: 'NVIDIA Q4 earnings', when: Date.UTC(2027, 1, 24, 21, 0), q: 'NVIDIA beats revenue guidance', odds: 78, syms: ['NVDA', 'US100'], typ: '±8% NVDA' },
  { id: 'jobs', name: 'US jobs report', when: Date.UTC(2027, 0, 8, 13, 30), q: 'Payrolls above 150k', odds: 52, syms: ['US500', 'GOLD', 'BTC'], typ: '±0.8% US 500' },
];
const istStr = t => new Date(t).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) + ' IST';
function cdown(t) { const s = Math.max(0, Math.round((t - now()) / 1000)); const d = Math.floor(s / 86400); return d ? `${d}d ${Math.floor(s / 3600) % 24}h` : `${Math.floor(s / 3600)}h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}m`; }
const PM = [
  { id: 'p1', q: 'Bitcoin above ₹80,00,000 on 31 Dec?', yes: 0.46 }, { id: 'p2', q: 'Fed cuts rates on 16 Dec?', yes: 0.64 },
  { id: 'p3', q: 'NVIDIA closes 2026 above ₹16,000?', yes: 0.55 }, { id: 'p4', q: 'Gold above ₹8,000/g by 31 Jan?', yes: 0.38 },
];
function tickRadar() {
  EVENTS.forEach(e => { e.odds = clamp(e.odds + gauss() * 0.6, 3, 97); });
  PM.forEach(p => { p.yes = clamp(p.yes + gauss() * 0.006, 0.02, 0.98); }); PM[1].yes = EVENTS[0].odds / 100;
}
function renderRadar(full) {
  $('#fundRadar').innerHTML = `<table class="table table--compact"><thead><tr><th>Market</th><th class="num">Funding / h</th><th class="num">Annualised</th><th class="num">Open interest</th><th>Carry</th><th></th></tr></thead><tbody>${[...MK].sort((a, b) => Math.abs(b.frNow) - Math.abs(a.frNow)).map(m => { const ann = m.frNow * 24 * 365; const hot = Math.abs(m.frNow) > m.fr * 1.2; return `<tr><td><b>${m.s}</b></td><td class="num ${m.frNow >= 0 ? 'up' : 'down'}">${m.frNow >= 0 ? '+' : ''}${m.frNow.toFixed(4)}%</td><td class="num">${ann.toFixed(1)}%</td><td class="num">${(m.oi / 1e7).toFixed(0)} Cr</td><td style="white-space:normal;font-size:12px">${hot ? (m.frNow > 0 ? `Longs pay ${ann.toFixed(0)}%/yr.${m.k === 'Crypto' ? ' Short perp + own spot earns it.' : ' Shorts collect.'}` : `Shorts pay. Longs collect ${Math.abs(ann).toFixed(0)}%/yr.`) : '<span class="muted">Normal</span>'}</td><td>${hot ? `<button type="button" class="btn btn--sm btn--secondary" data-carry="${m.s}:${m.frNow > 0 ? -1 : 1}">${m.frNow > 0 ? 'Short' : 'Long'} perp</button>` : ''}</td></tr>`; }).join('')}</tbody></table>`;
  $('#events2').innerHTML = EVENTS.sort((a, b) => a.when - b.when).map(e => `<div class="evt"><div class="row row--between"><b>${e.name}</b><span class="badge badge--outline num">${istStr(e.when)} · in ${cdown(e.when)}</span></div>
    <div class="row" style="gap:10px;font-size:13px"><span class="muted">Polymarket: ${e.q}</span><b class="num" style="margin-left:auto">${e.odds.toFixed(0)}%</b></div><div class="progress"><i style="width:${e.odds}%"></i></div>
    <div class="row" style="gap:6px;flex-wrap:wrap;font-size:12px"><span class="muted">Moves: ${e.typ}</span><span style="margin-left:auto"></span>${e.syms.map(s => `<button type="button" class="chip" data-pos-ahead="${s}">${s}</button>`).join('')}<button type="button" class="btn btn--sm btn--ghost" data-ev-alert="${e.id}">Alert me</button></div></div>`).join('');
  $('#predict').innerHTML = PM.map(p => { const mine_ = S.pm.filter(x => x.id === p.id); const val = mine_.reduce((s, x) => s + x.shares * (x.side === 'yes' ? p.yes : 1 - p.yes), 0); const cost = mine_.reduce((s, x) => s + x.cost, 0); return `<div class="evt"><div class="row row--between"><span>${esc(p.q)}</span>${mine_.length ? `<span class="num ${cls(val - cost)}" style="font-size:12px">${srs(val - cost)}</span>` : ''}</div>
    <div class="row" style="gap:8px"><button type="button" class="btn btn--sm btn--green" data-pm="${p.id}:yes">Yes ${Math.round(p.yes * 100)}¢</button><button type="button" class="btn btn--sm btn--danger" data-pm="${p.id}:no">No ${Math.round((1 - p.yes) * 100)}¢</button><span class="muted" style="font-size:12px;margin-left:auto">${mine_.length ? `You hold ${mine_.reduce((s, x) => s + x.shares, 0).toFixed(0)} shares` : 'Pays ₹1 per share if right'}</span></div></div>`; }).join('') + `<p class="muted" style="margin:8px 0 0;font-size:12px">Preview of HIP-4 prediction markets with practice money. Not available for real money.</p>`;
  const ps = $('#pressSym'); if (!ps.children.length) { ps.innerHTML = MK.map(m => `<option value="${m.s}">${m.n} · ${m.s}</option>`).join(''); ps.value = S.sym; ps.onchange = () => renderRadar(); }
  $('#pressureBig').innerHTML = pressureHTML(ps.value, true);
}
document.addEventListener('click', e => {
  const c = e.target.closest('[data-carry]'); if (c) { const [s, d] = c.dataset.carry.split(':'); Object.assign(PT, { sym: s, dir: +d, type: 'Market' }); S.sym = s; go('trade', 'pro'); toast(`Ticket ready: ${+d > 0 ? 'long' : 'short'} ${s} to ${+d > 0 ? 'collect' : 'earn'} funding.`, { tone: 'blue' }); }
  const pa = e.target.closest('[data-pos-ahead]'); if (pa) { S.sym = pa.dataset.posAhead; PT.sym = S.sym; go('trade', 'pro'); }
  const ea = e.target.closest('[data-ev-alert]'); if (ea) { const ev = EVENTS.find(x => x.id === ea.dataset.evAlert); toast(`We’ll alert you 30 minutes before ${esc(ev.name)} and when the odds move 10 points.`, { tone: 'green' }); }
  const pm = e.target.closest('[data-pm]'); if (pm) {
    const [id, side] = pm.dataset.pm.split(':'); const p = PM.find(x => x.id === id); const price = side === 'yes' ? p.yes : 1 - p.yes; const cost = 500;
    if (S.money !== 'practice') return toast('Prediction markets are practice-only in this preview.', { tone: 'amber' });
    if (S.bal.practice < cost) return toast('Not enough play money.', { tone: 'red' });
    S.bal.practice -= cost; S.pm.push({ id, side, shares: cost / price, cost, t: now() }); save(); toast(`Bought ${(cost / price).toFixed(0)} ${side.toUpperCase()} shares at ${Math.round(price * 100)}¢ for ${rs(cost)}.`, { tone: 'green' }); renderRadar(); renderHeader();
  }
});

/* ---------- AI: copilot thesis → trades, digest, historical analogues, Save My Stop, ideas */
const THESES = [
  { k: /ai|infra|chip|gpu|nvidia|semis/, name: 'Long AI infrastructure', legs: [['NVDA', 1, .45], ['US100', 1, .35], ['AAPL', 1, .2]] },
  { k: /crypto|bitcoin|btc|eth|alt/, name: 'Long crypto majors', legs: [['BTC', 1, .5], ['ETH', 1, .3], ['SOL', 1, .2]] },
  { k: /gold|hedge|safe|metal|inflation/, name: 'Hard-asset hedge', legs: [['GOLD', 1, .6], ['SILVER', 1, .4]] },
  { k: /ev|tesla|short tsla/, name: 'Short EV momentum', legs: [['TSLA', -1, .7], ['US100', 1, .3]] },
  { k: /rate|cut|fed|dovish|soft landing/, name: 'Rate-cut beneficiaries', legs: [['US500', 1, .4], ['GOLD', 1, .3], ['BTC', 1, .3]] },
];
const FUND = { HYPE: 'Native token of Hyperliquid, the on-chain venue BL hedges on. High beta, tied to exchange volume and buybacks.', BTC: 'Fixed supply; ETF inflows have become the main marginal buyer. Moves with global liquidity and the dollar.', ETH: 'Settlement layer for most DeFi; fee burn ties supply to usage. Higher beta to BTC.', SOL: 'Fast, cheap chain with heavy consumer and memecoin activity; most volatile of the three.', NVDA: 'Dominant AI accelerator supplier; data-centre revenue drives the stock. Earnings are the big event risk.', TSLA: 'EV maker valued on autonomy and energy as much as cars; delivery numbers move it sharply.', AAPL: 'Cash-rich consumer hardware and services; slower, steadier, iPhone cycle matters.', US100: 'Top 100 non-financial US stocks; tech-heavy, sensitive to rates and AI spending.', US500: 'Broad US large-cap index; reacts to rates, earnings and jobs data.', GOLD: 'Classic hedge; tends to rise when real rates and the dollar fall.', SILVER: 'Half precious, half industrial metal; follows gold with more swing.' };
function techOf(sym) { const m = MAP[sym]; const h = m.hist.slice(-900); const hi = Math.max(...h), lo = Math.min(...h); const tr = (m.px / h[0] - 1) * 100; return { tr, rsi: rsiOf(sym), pos: (m.px - lo) / ((hi - lo) || 1) * 100, vol: m.vol * 100 }; }
const CP = { budget: 10000, out: null };
function buildThesis(text) {
  const t = text.toLowerCase(); let th = THESES.find(x => x.k.test(t));
  if (!th) { const syms = MK.filter(m => m.al.some(a => t.includes(a))).map(m => m.s); if (syms.length) th = { name: text, legs: syms.map(s => [s, /short|bear/.test(t) ? -1 : 1, 1 / syms.length]) }; }
  if (!th) { $('#copilotOut').innerHTML = `<div class="note">I couldn’t map that to markets yet. Try “long AI infra”, “hedge with gold”, “short EV” or name markets like “long BTC and ETH”.</div>`; return; }
  CP.out = th; renderCopilot();
}
function renderCopilot() {
  const th = CP.out; if (!th) return;
  const legs = th.legs.map(([s, d, w]) => { const m = MAP[s]; const amt = Math.round(CP.budget * w); const lev = m.k === 'Crypto' ? 2 : 2; return { s, d, w, amt, lev, tp: m.px * (1 + d * m.vol * 2), sl: m.px * (1 - d * m.vol) }; });
  $('#copilotOut').innerHTML = `<div class="row row--between" style="margin-bottom:8px"><b>${esc(th.name)}</b><label class="row" style="font-size:13px">Budget ₹<input class="input num select--xs" id="cpBudget" value="${CP.budget}" style="width:100px"></label></div>
    <table class="table table--compact"><thead><tr><th>Market</th><th>Side</th><th class="num">Weight</th><th class="num">Margin</th><th class="num">TP / SL</th></tr></thead><tbody>${legs.map(l => `<tr><td><b>${l.s}</b> <span class="muted">${MAP[l.s].n}</span></td><td><span class="badge ${l.d > 0 ? 'badge--green' : 'badge--red'}">${l.d > 0 ? 'Long' : 'Short'} ${l.lev}x</span></td><td class="num">${Math.round(l.w * 100)}%</td><td class="num">${rs(l.amt)}</td><td class="num"><span class="up">${fpx(l.tp)}</span> / <span class="down">${fpx(l.sl)}</span></td></tr>`).join('')}</tbody></table>
    <div class="grid g-${Math.min(3, legs.length)}" style="margin-top:12px;gap:12px">${legs.map(l => { const t = techOf(l.s); return `<div class="scn"><b>${MAP[l.s].n} research</b><div><span class="label">Fundamentals</span><br>${FUND[l.s]}</div><div><span class="label">Technicals</span><br>15-min trend ${pct(t.tr, 2)} · RSI ${t.rsi.toFixed(0)} · ${t.pos.toFixed(0)}% of range · daily vol ±${t.vol.toFixed(1)}%</div><div class="muted" style="font-size:12px">${t.rsi > 70 ? 'Stretched: consider waiting for a pullback.' : t.rsi < 30 ? 'Oversold: bounces are common, trends can persist.' : 'No extreme reading.'}</div></div>`; }).join('')}</div>
    <div class="row" style="margin-top:12px"><button type="button" class="btn" data-cp-place>Place all · ${legs.length} legs</button><button type="button" class="btn btn--secondary" data-cp-basket>Edit as basket</button><span class="muted" style="font-size:12px">Research is generated from simulated data. Not advice.</span></div>`;
  $('#cpBudget').onchange = e => { CP.budget = num(e.target.value) || 10000; renderCopilot(); };
  CP.legs = legs;
}
$('#copilotForm').addEventListener('submit', e => { e.preventDefault(); buildThesis($('#copilotInput').value || 'long AI infra'); });
document.addEventListener('click', e => {
  const c = e.target.closest('[data-cp]'); if (c) { $('#copilotInput').value = c.dataset.cp; buildThesis(c.dataset.cp); }
  if (e.target.closest('[data-cp-place]')) { let n = 0; CP.legs.forEach(l => { if (openPos({ sym: l.s, dir: l.d, amt: l.amt, lev: l.lev, tpPx: l.tp, slPx: l.sl, src: 'idea' })) n++; }); toast(`Placed ${n} of ${CP.legs.length} legs.`, { tone: n ? 'green' : 'red' }); renderView(true); }
  if (e.target.closest('[data-cp-basket]')) { BK.legs = CP.legs.map(l => ({ sym: l.s, dir: l.d, amt: l.amt, lev: l.lev })); BK.tab = 'basket'; go('automate'); setTimeout(() => $('#basket').scrollIntoView({ block: 'center', behavior: 'smooth' }), 60); }
});
const DG = { h: 1 };
function renderDigest() {
  const list = news.filter(n => now() - n.t < DG.h * 3600e3 * (DG.h === 1 ? 1 : 1));
  const by = s => list.filter(n => n.sent === s);
  const mk = {}; list.forEach(n => n.tickers.forEach(t => { (mk[t] = mk[t] || { b: 0, r: 0 }); if (n.sent === 'bull') mk[t].b++; if (n.sent === 'bear') mk[t].r++; }));
  const tilt = Object.entries(mk).map(([t, v]) => [t, v.b - v.r]).filter(x => x[1]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 4);
  const yours = list.filter(n => impactsOf(n).length);
  $('#digest').innerHTML = list.length ? `<p style="margin:0 0 10px">${list.filter(n => n.imp === 'red').length} market-moving and ${list.filter(n => n.imp === 'amber').length} notable stories ${DG.h === 1 ? 'in the last hour' : 'overnight'}. Tone: ${by('bull').length} bullish, ${by('bear').length} bearish.</p>
    ${tilt.length ? `<div class="chips" style="margin-bottom:10px">${tilt.map(([t, v]) => `<span class="badge ${v > 0 ? 'badge--green' : 'badge--red'}">${t} ${v > 0 ? 'bullish' : 'bearish'} tilt</span>`).join('')}</div>` : ''}
    <ul class="digest">${list.filter(n => n.imp !== 'green').slice(0, 5).map(n => `<li><b>${n.tickers[0]}</b> · ${esc(n.h)} <span class="muted">(${n.src})</span></li>`).join('')}</ul>
    ${yours.length ? `<div class="note note--amber" style="margin-top:10px">${yours.length} of these touch your open positions: ${[...new Set(yours.flatMap(n => impactsOf(n).map(p => p.sym)))].join(', ')}.</div>` : ''}` : `<div class="empty">Quiet ${DG.h === 1 ? 'hour' : 'night'}: no stories yet.</div>`;
}
$('#digestSeg').addEventListener('click', e => { const b = e.target.closest('[data-dg]'); if (!b) return; DG.h = +b.dataset.dg; $$('#digestSeg button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); renderDigest(); });
const AN = { id: null };
const PAST_NEWS = [];
const hash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
function renderAnalogue() {
  const sel = news.slice(0, 12); if (!AN.id || !newsById(AN.id)) AN.id = (sel.find(n => n.imp === 'red') || sel[0] || {}).id;
  const n = newsById(AN.id); if (!n) { $('#analogue').innerHTML = '<div class="empty">No headlines yet.</div>'; return; }
  const sym = n.sym === '*' ? 'US500' : n.sym; const m = MAP[sym]; const H = hash(n.h);
  const past = [0, 1, 2].map(i => { const k = (H >>> (i * 5)) % 97; const mv1 = ((k % 21) - 10) / 10 * m.vol * 100 * (n.sent === 'bear' ? -1 : 1) * 0.6; const mv24 = mv1 * (1 + ((k % 7) - 3) / 5); const d = new Date(now() - (60 + k * 9 + i * 120) * 86400e3); return { h: n.h.replace(/tonight|today|Wednesday|this week/gi, '').replace(/\s+/g, ' ').trim(), date: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }), mv1, mv24 }; });
  const up = past.filter(p => p.mv24 > 0).length;
  $('#analogue').innerHTML = `<select class="select" id="anSel" aria-label="Headline">${sel.map(x => `<option value="${x.id}" ${x.id === AN.id ? 'selected' : ''}>${esc(x.h)}</option>`).join('')}</select>
    <div class="label">Similar past headlines · ${m.n}</div>${past.map(p => `<div class="row row--between" style="font-size:13px;padding:6px 0;box-shadow:inset 0 -1px var(--gray-400)"><span>${p.date} · “${esc(p.h)}”</span><span class="num"><span class="${cls(p.mv1)}">1h ${pct(p.mv1)}</span> · <span class="${cls(p.mv24)}">1d ${pct(p.mv24)}</span></span></div>`).join('')}
    <div class="label">Similar setups</div><div style="font-size:13px">${m.s} ${pct(chg(m))} on the day with funding ${m.frNow.toFixed(4)}%/h: next 24h went ${up >= 2 ? 'up' : 'down'} ${up >= 2 ? up : 3 - up} of 3 times, median ${pct(past.map(p => p.mv24).sort((a, b) => a - b)[1])}.</div>
    <p class="muted" style="margin:0;font-size:12px">Simulated history. Past reactions don’t predict the next one.</p>`;
  $('#anSel').onchange = e => { AN.id = e.target.value; renderAnalogue(); };
}
const savedRisk = p => p.prod !== 'spot' && p.lev > 1 && Math.abs(MAP[p.sym].px / liqPx(p) - 1) < MAP[p.sym].vol * 1.5;
function renderSaveStop() {
  const ps = mine(S.positions).filter(p => p.prod !== 'spot' && p.lev > 1);
  if (!ps.length) { $('#savestop').innerHTML = `<div class="empty"><b>No leveraged positions</b>When a trade gets close to its liquidation price, you’ll see a warning and fixes here.</div>`; return; }
  $('#savestop').innerHTML = ps.map(p => { const m = MAP[p.sym]; const liq = liqPx(p); const dist = Math.abs(m.px / liq - 1) * 100; const risky = savedRisk(p); const add = Math.ceil(p.amt * 0.5); const newLev = p.amt * p.lev / (p.amt + add); const newLiq = p.entry * (1 - p.dir * 0.95 / newLev); const stop = m.px * (1 - p.dir * Math.min(dist / 100 * 0.6, m.vol)); return `<div class="rule"><div class="row row--between"><b>${p.sym} ${p.dir > 0 ? 'long' : 'short'} ${p.lev}x</b><span class="badge ${risky ? 'badge--red' : 'badge--green'}">${risky ? 'At risk' : 'Safe'} · liq ${dist.toFixed(1)}% away</span></div>
    <div class="muted" style="font-size:12px">Liquidation at ${fpx(liq)}; ${m.n} moves about ±${(m.vol * 100).toFixed(1)}% a day.${p.slPx ? ` Your stop is at ${fpx(p.slPx)}.` : ' <b class="down">No stop-loss.</b>'}</div>
    <div class="row" style="gap:6px;flex-wrap:wrap"><button type="button" class="btn btn--sm btn--secondary" data-ss="margin:${p.id}:${add}">Add ${rs(add)} margin → liq ${fpx(newLiq)}</button><button type="button" class="btn btn--sm btn--secondary" data-ss="stop:${p.id}:${stop}">Set stop at ${fpx(stop)}</button><button type="button" class="btn btn--sm btn--ghost" data-ss="half:${p.id}">Reduce 50%</button></div></div>`; }).join('');
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ss]'); if (!b) return; const [k, id, v] = b.dataset.ss.split(':'); const p = S.positions.find(x => x.id === id); if (!p) return;
  if (k === 'margin') { const add = +v; if (S.bal[p.money] < add) return toast('Not enough balance to add margin.', { tone: 'red' }); const size = p.amt * p.lev; S.bal[p.money] -= add; p.amt += add; p.lev = +(size / p.amt).toFixed(2); toast(`Added ${rs(add)} margin. Leverage now ${p.lev}x, liquidation ${fpx(liqPx(p))}.`, { tone: 'green' }); }
  if (k === 'stop') { p.slPx = +v; toast(`Stop set at ${fpx(+v)}.`, { tone: 'green' }); }
  if (k === 'half') { const c = reducePos(p, p.amt / 2, 'Save My Stop'); toast(`Reduced ${p.sym} by half: ${srs(c.pnl)} realised.`, { tone: 'green' }); }
  save(); renderView(true);
});
function renderIdeas() {
  $('#ideaCount').textContent = S.ideas.length;
  $('#ideas').innerHTML = S.ideas.length ? S.ideas.map(i => `<div class="algo" style="font-size:13px"><div class="row row--between"><span><b>${i.dir > 0 ? 'Long' : 'Short'} ${i.sym}</b> · ${rs(i.amt)} × ${i.lev}x</span><span class="badge ${i.status === 'accepted' ? 'badge--green' : i.status === 'dismissed' ? '' : 'badge--blue'}">${i.status}</span></div><div class="muted" style="font-size:12px">“${esc(i.h)}” · ${ago(i.t)}</div>${i.status === 'new' ? `<button type="button" class="btn btn--sm btn--secondary" data-idea="${i.id}" style="justify-self:start">Review</button>` : ''}</div>`).join('') : `<div class="empty"><b>No ideas yet</b>Press ✦ Idea on any headline in the Pro news panel.</div>`;
}

/* ---------- SMART MONEY page */
const WS = { sort: 'trust' };
function renderWhales(full) {
  const list = [...WALLETS].filter(w => WS.sort !== 'follow' || S.follows[w.id]).sort((a, b) => WS.sort === 'pnl' ? b.pnl30 - a.pnl30 : b.trust - a.trust);
  $('#wallets').innerHTML = list.length ? `<table class="table table--compact"><thead><tr><th>Wallet</th><th class="num">Trust</th><th class="num">30d</th><th class="num">Win</th><th>Now holding</th><th></th></tr></thead><tbody>${list.map(w => `<tr><td><b>${esc(w.name)}</b><div class="muted" style="font-size:11px"><span class="mono">${w.addr}</span> · ${esc(w.style)}</div></td><td class="num"><span class="trust" style="--t:${w.trust}">${w.trust}</span></td><td class="num ${cls(w.pnl30)}">${pct(w.pnl30)}</td><td class="num">${w.win}%</td><td>${w.pos.map(p => `<span class="badge ${p.dir > 0 ? 'badge--green' : 'badge--red'}">${p.dir > 0 ? 'Long' : 'Short'} ${p.sym} ${p.lev}x</span>`).join('')}</td><td><button type="button" class="btn btn--sm ${S.follows[w.id] ? 'btn--secondary' : ''}" data-follow="${w.id}">${S.follows[w.id] ? 'Following' : 'Follow'}</button></td></tr>`).join('')}</tbody></table>` : `<div class="empty"><b>You’re not following anyone yet</b>Follow a wallet to get alerts and copy its trades.</div>`;
  $('#wfeed').innerHTML = wfeedHTML(wfeed.slice(0, 30));
  if (!full) return;
  const c = S.copyCfg;
  $('#copyCfg').innerHTML = `<div class="grid g-2" style="gap:8px"><div class="field"><label class="label">Margin per copied trade</label><div class="input-group"><span class="prefix">₹</span><input class="input num" data-cc="amt" value="${c.amt}"></div></div><div class="field"><label class="label">Max leverage</label><input class="input num" data-cc="maxLev" value="${c.maxLev}" style="padding-left:12px"></div></div>
    <div class="field"><span class="label">Alerts for followed wallets</span><div class="seg seg--sm">${['In-app', 'WhatsApp', 'Telegram'].map(ch => `<button type="button" data-ccch="${ch}" aria-pressed="${c.ch === ch}">${ch}</button>`).join('')}</div></div>
    <label class="row" style="font-size:13px"><span class="switch"><input type="checkbox" data-cc-auto ${c.auto ? 'checked' : ''}><span></span></span> Auto-copy followed wallets (practice money only)</label>
    <p class="muted" style="margin:0;font-size:12px">Copied trades get a stop-loss at 1.2× the market’s daily move. Counter does the opposite side.</p>`;
}
$('#wSort').addEventListener('click', e => { const b = e.target.closest('[data-ws]'); if (!b) return; WS.sort = b.dataset.ws; $$('#wSort button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); renderWhales(); });
document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.cc; if (k) { S.copyCfg[k] = num(e.target.value); save(); } if (e.target.matches('[data-cc-auto]')) { S.copyCfg.auto = e.target.checked; save(); toast(S.copyCfg.auto ? 'Auto-copy on for followed wallets (practice money).' : 'Auto-copy off.'); } });
document.addEventListener('click', e => { const b = e.target.closest('[data-ccch]'); if (b) { S.copyCfg.ch = b.dataset.ccch; save(); renderWhales(true); } });

/* ---------- ACCOUNT: sub-navigation, deposit (UPI or LI.FI bridge) */
function renderSubnav() {
  $$('.subnav').forEach(n => { n.innerHTML = [['trust', 'Wallet & withdrawals'], ['onboard', 'Get started'], ['rewards', 'Rewards']].map(([v, l]) => `<button type="button" data-goto="${v}" aria-current="${S.view === v ? 'page' : 'false'}">${l}</button>`).join(''); });
}
function renderDeposit() {
  $('#depositBox').innerHTML = `<div class="dep-row"><button type="button" class="btn btn--lg" data-dep="inr">Add rupees</button><button type="button" class="btn btn--secondary btn--lg" data-dep="bridge">Add crypto</button></div>
    ${(S.deposits || []).length ? `<div class="label" style="margin-top:6px">Recent deposits</div>${S.deposits.slice(-4).reverse().map(d => `<div class="kv"><dt>${fmtTime(d.t)} · ${esc(d.method || 'UPI')}${d.ref ? ' · ' + esc(d.ref) : ''}</dt><dd>${rs(d.amt)}</dd></div>`).join('')}` : ''}
    ${S.usdc ? `<div class="kv"><dt>USDC wallet</dt><dd>${S.usdc.toFixed(2)} USDC</dd></div>` : ''}`;
}
const BL_BANK = { name: 'Bharat Liquid Private Limited', bank: 'Sample Bank', acct: 'BLCLIENT 4821 0093', ifsc: 'SMPL0000482', upi: 'bharatliquid@samplebank' };
const myBank = () => (S.user && S.user.bank) || 'HDFC ••4821';
function needAccount(what) {
  modal(`<div class="modal__bd"><h2>Log in to ${what}</h2><p class="muted">Money moves only between BL and your own KYC-verified bank account, so you need an account first.</p></div><div class="modal__ft"><button class="btn btn--secondary" data-close>Not now</button><button class="btn" id="naGo">Log in or create account</button></div>`, b => { $('#naGo', b).onclick = () => { closeModal(); S.fx.account = 'onb'; go('onboard'); }; });
}
function depositModal() {
  const D = { m: 'upi', amt: 5000, ref: '' };
  const body = () => `<div class="modal__bd stack"><h2>Add rupees</h2>
    <div class="seg seg--full" role="group" aria-label="Method"><button type="button" data-dm="upi" aria-pressed="${D.m === 'upi'}">UPI</button><button type="button" data-dm="bank" aria-pressed="${D.m === 'bank'}">Bank transfer</button></div>
    <div class="field"><label class="label" for="dAmt">Amount</label><div class="input-group"><span class="prefix">₹</span><input class="input input--lg num" id="dAmt" inputmode="numeric" value="${F0.format(D.amt)}"></div>
      <div class="chips">${[1000, 5000, 25000, 100000].map(v => `<button type="button" class="chip" data-damt="${v}" aria-pressed="${D.amt === v}">₹${F0.format(v)}</button>`).join('')}</div></div>
    <div class="paybox">${D.m === 'upi'
      ? `<div class="row" style="gap:14px;align-items:center"><div><div class="label">Pay to UPI ID</div><b class="num">${BL_BANK.upi}</b><div class="muted" style="font-size:12px;margin-top:4px">Pay from any UPI app. Use your own bank account (${esc(myBank())}).</div></div></div>`
      : `<div class="label">Transfer to BL’s client account by IMPS, NEFT or RTGS</div><dl style="margin:6px 0 0">${[['Account name', BL_BANK.name], ['Bank', BL_BANK.bank], ['Account number', BL_BANK.acct], ['IFSC', BL_BANK.ifsc]].map(([k, v]) => `<div class="kv"><dt>${k}</dt><dd>${v} <button type="button" class="tip" data-copytxt="${v}">Copy</button></dd></div>`).join('')}</dl><div class="muted" style="font-size:12px">Send only from ${esc(myBank())}. Transfers from other accounts are returned.</div>`}</div>
    <div class="field"><label class="label" for="dRef">${D.m === 'upi' ? 'UPI reference number (12 digits)' : 'Bank reference (UTR)'}</label><input class="input num" id="dRef" value="${esc(D.ref)}" placeholder="${D.m === 'upi' ? 'e.g. 412345678901' : 'e.g. SMPLN52026121100123'}" autocomplete="off">
      <span class="muted" style="font-size:12px">Find it in your ${D.m === 'upi' ? 'UPI app' : 'bank app'} after you pay. We use it to match your transfer.</span></div>
    <div id="dProg"></div>
    <p class="muted" style="margin:0;font-size:11px">Bank and UPI details are samples for this prototype.</p></div>
    <div class="modal__ft"><button class="btn btn--secondary" data-close>Cancel</button><button class="btn" id="dGo">Confirm transfer</button></div>`;
  const mount = b => {
    b.onclick = e => {
      const m = e.target.closest('[data-dm]'); if (m) { D.m = m.dataset.dm; D.ref = ''; modal(body(), mount); }
      const a = e.target.closest('[data-damt]'); if (a) { D.amt = +a.dataset.damt; modal(body(), mount); }
      const cp = e.target.closest('[data-copytxt]'); if (cp) { navigator.clipboard && navigator.clipboard.writeText(cp.dataset.copytxt).catch(() => {}); toast('Copied.', { nolog: true }); }
    };
    $('#dAmt', b).oninput = e => { D.amt = num(e.target.value); };
    $('#dRef', b).oninput = e => { D.ref = e.target.value.trim(); };
    $('#dGo', b).onclick = () => {
      if (!(D.amt >= 100)) return toast('Minimum deposit is ₹100.', { tone: 'red' });
      const ok = D.m === 'upi' ? /^\d{12}$/.test(D.ref) : /^[A-Za-z0-9]{12,22}$/.test(D.ref);
      if (!ok) return toast(D.m === 'upi' ? 'Enter the 12-digit UPI reference from your app.' : 'Enter the 12–22 character UTR from your bank.', { tone: 'red' });
      $('#dGo', b).disabled = true; $('#dProg', b).innerHTML = `<div class="note row"><span class="spinner"></span> Matching reference ${esc(D.ref)} with incoming transfers…</div>`;
      setTimeout(() => { S.bal.real += D.amt; S.deposits = [...(S.deposits || []), { amt: D.amt, t: now(), method: D.m === 'upi' ? 'UPI' : 'Bank transfer', ref: D.ref }]; save(); closeModal(); toast(`${rs(D.amt)} added to your real balance (${D.m === 'upi' ? 'UPI' : 'bank transfer'} · ${esc(D.ref)}).`, { tone: 'green' }); renderView(true); renderHeader(); }, 1400);
    };
  };
  modal(body(), mount);
}
function withdrawModal() {
  const W = { amt: Math.floor(Math.min(S.bal.real, 1000)) };
  const body = () => `<div class="modal__bd stack"><h2>Withdraw funds</h2>
    <div class="kv"><dt>Available to withdraw</dt><dd><b>${rs(S.bal.real)}</b></dd></div>
    <div class="field"><label class="label" for="wAmt">Amount</label><div class="input-group"><span class="prefix">₹</span><input class="input input--lg num" id="wAmt" inputmode="numeric" value="${F0.format(W.amt)}"></div>
      <div class="chips">${[[25, '25%'], [50, '50%'], [100, 'All']].map(([p, l]) => `<button type="button" class="chip" data-wp="${p}">${l}</button>`).join('')}</div></div>
    <div class="paybox"><div class="label">Paid to</div><b>${esc(myBank())}</b><div class="muted" style="font-size:12px">Your KYC-verified bank, over IMPS. Money in open trades has to be closed first.</div></div>
    ${S.withdrawals.length ? `<div class="label">Recent</div>${S.withdrawals.slice(-3).reverse().map(w => `<div class="kv"><dt>${fmtTime(w.t)} · ${w.status}</dt><dd>${rs(w.amt)}</dd></div>`).join('')}` : ''}</div>
    <div class="modal__ft"><button class="btn btn--secondary" data-close>Cancel</button><button class="btn" id="wGo">Withdraw</button></div>`;
  const mount = b => {
    b.onclick = e => { const p = e.target.closest('[data-wp]'); if (p) { W.amt = Math.floor(S.bal.real * +p.dataset.wp / 100); modal(body(), mount); } };
    $('#wAmt', b).oninput = e => { W.amt = num(e.target.value); };
    $('#wGo', b).onclick = () => { if (!(W.amt >= 100) || W.amt > S.bal.real) return requestWithdraw(W.amt); closeModal(); requestWithdraw(W.amt); };
  };
  modal(body(), mount);
}
document.addEventListener('click', e => { if (e.target.closest('[data-wdopen]')) withdrawModal(); });
function bridgeModal() {
  const B = { chain: 'Arbitrum', token: 'USDC', amt: 100 };
  const routes = { Ethereum: ['Across', 4, 2.1], Arbitrum: ['Stargate', 1, 0.35], Base: ['Across', 1, 0.28], Solana: ['Mayan', 3, 0.6], Polygon: ['Stargate', 2, 0.4] };
  const body = () => { const [via, min, fee] = routes[B.chain]; const out = Math.max(0, (B.token === 'ETH' ? B.amt * 3400 : B.amt) - fee); return `<div class="modal__bd stack"><h2>Bridge in with LI.FI</h2>
    <div class="grid g-2" style="gap:8px"><div class="field"><label class="label">From chain</label><select class="select" id="brChain">${Object.keys(routes).map(c => `<option ${B.chain === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div><div class="field"><label class="label">Token</label><select class="select" id="brTok">${['USDC', 'ETH'].map(t => `<option ${B.token === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
    <div class="field"><label class="label">Amount</label><input class="input num" id="brAmt" value="${B.amt}"></div>
    <div class="note" style="font-size:13px">Best route: <b style="color:var(--fg)">${via}</b> → Hyperliquid · about ${min} min · fees ≈ $${fee.toFixed(2)}<br>You receive ≈ <b style="color:var(--fg)">${out.toFixed(2)} USDC</b> in your USDC wallet.</div>
    <div class="note note--amber" style="font-size:12px">USDC mode means you own the USDC; ownership and settlement differ from INR mode. It is under legal review, so this is a demo and nothing moves.</div>
    <div id="brProg"></div></div><div class="modal__ft"><button class="btn btn--secondary" data-close>Cancel</button><button class="btn" id="brGo">Bridge ${B.amt} ${B.token}</button></div>`; };
  const mount = b => {
    $('#brChain', b).onchange = e => { B.chain = e.target.value; modal(body(), mount); }; $('#brTok', b).onchange = e => { B.token = e.target.value; modal(body(), mount); }; $('#brAmt', b).onchange = e => { B.amt = num(e.target.value); modal(body(), mount); };
    $('#brGo', b).onclick = () => { const st = ['Approving token', 'Sending on ' + B.chain, 'Bridging via ' + routes[B.chain][0], 'Arrived on Hyperliquid']; let i = 0; $('#brGo', b).disabled = true; const step = () => { $('#brProg', b).innerHTML = st.map((s, j) => `<div class="check"><span class="check__i ${j < i ? '' : 'check__i--pending'}">${j < i ? '✓' : j === i ? '<span class="spinner" style="width:12px;height:12px"></span>' : '·'}</span>${s}</div>`).join(''); if (i++ < st.length) setTimeout(step, 600); else { const out = Math.max(0, (B.token === 'ETH' ? B.amt * 3400 : B.amt) - routes[B.chain][2]); S.usdc = (S.usdc || 0) + out; save(); toast(`${out.toFixed(2)} USDC arrived in your USDC wallet (demo).`, { tone: 'green' }); setTimeout(closeModal, 700); renderView(true); } }; step(); };
  };
  modal(body(), mount);
}
document.addEventListener('click', e => { const d = e.target.closest('[data-dep]'); if (!d) return; if (d.dataset.dep === 'bridge') bridgeModal(); else depositModal(); });

/* ---------- onboarding: 4-tap qualifier with Perp Desk routing */
const QUAL = [
  ['What do you trade today?', ['Crypto perps', 'Indian F&O', 'US stocks', 'Just starting']],
  ['Your monthly trading volume?', ['Under ₹1L', '₹1L – ₹10L', '₹10L – ₹50L', '₹50L+']],
  ['Where do you trade now?', ['Binance / Bybit', 'Hyperliquid', 'Delta / CoinDCX', 'Indian broker']],
  ['What would make you switch?', ['Reliable withdrawals', 'Lower fees', 'Tax reports', 'More markets']],
];
function renderQual() {
  const i = (S.qual.ans || []).length; const c = $('#onbCard');
  if (i < QUAL.length) {
    const [q, opts] = QUAL[i];
    c.innerHTML = `<div class="card__bd stack"><div class="row row--between"><span class="label">Question ${i + 1} of 4</span><button type="button" class="tip" data-qskip>Skip</button></div><h2 style="margin:0;font-size:20px">${q}</h2><div class="qual">${opts.map(o => `<button type="button" class="qual__opt" data-qa="${esc(o)}">${esc(o)}</button>`).join('')}</div><div class="progress"><i style="width:${i / 4 * 100}%"></i></div></div>`;
    return;
  }
  if (S.qual.ans[1] === '₹50L+' && !S.qual.deskSeen) {
    c.innerHTML = `<div class="card__bd stack" style="text-align:center"><div style="font-size:36px">🏛️</div><h2 style="margin:0;font-size:22px;letter-spacing:-.5px">You qualify for the Perp Desk</h2><p class="muted" style="margin:0">Traders doing ₹50L+ a month get a named desk lead, priority withdrawals and a fee review. We’ll invite you personally.</p>
      <div class="row" style="justify-content:center;flex-wrap:wrap"><button type="button" class="btn" data-desk="book">Book a 15-min call</button><button type="button" class="btn btn--secondary" data-desk="go">Continue to sign-up</button></div><p class="muted" style="margin:0;font-size:12px">Calendly booking is a placeholder in this prototype.</p></div>`;
    return;
  }
  O.qualDone = true; renderOnb();
}
document.addEventListener('click', e => {
  const a = e.target.closest('[data-qa]'); if (a) { startTimer(); S.qual.ans = [...(S.qual.ans || []), a.dataset.qa]; save(); renderQual(); }
  if (e.target.closest('[data-qskip]')) { O.qualDone = true; renderOnb(); }
  const d = e.target.closest('[data-desk]'); if (d) { S.qual.deskSeen = true; save(); if (d.dataset.desk === 'book') toast('Request sent. A desk lead will message you on WhatsApp to pick a time.', { tone: 'green' }); O.qualDone = true; renderOnb(); }
});

/* ---------- avatar menu: theme, font (open question), install, shortcuts */
const FONTS = [['geist', 'Geist', 'Vercel design system'], ['brand', 'Space Grotesk + JetBrains Mono', 'Brand kit'], ['shipped', 'Inter + IBM Plex Mono', 'Shipped in the app']];
function setFont(f) { document.documentElement.dataset.font = f; try { localStorage.setItem('blw01-font', f); } catch (e) {} if (S.view === 'overview') renderOverview(); renderView(true); }
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
const PROFILE = () => ({ name: S.user ? S.user.name : 'Ravi Kumar', email: 'ravi.kumar@example.com', id: 'BL-48213', status: S.user ? `KYC verified · ${S.user.bank}` : 'Practice account · KYC pending' });
function renderMenu() {
  const P = PROFILE();
  $('#acctMenu').innerHTML = `<div class="menu__prof"><img src="assets/avatar.svg" alt="" width="40" height="40"><div><b>${esc(P.name)}</b><span class="muted">${esc(P.email)}</span><span class="muted">${esc(P.status)} · ${P.id}</span></div></div>
    <div class="menu__sep"></div>
    <button type="button" class="menu__it" role="menuitem" data-menu="account"><svg class="menu__ic" width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-6 7c.8-3 3.2-4.5 6-4.5s5.2 1.5 6 4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg>Account &amp; KYC</button>
    <button type="button" class="menu__it" role="menuitem" data-menu="funds"><svg class="menu__ic" width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="5.5" width="14" height="10" rx="2" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M3 8.5h14M6.5 12.5h3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>Funds</button>
    <button type="button" class="menu__it" role="menuitem" data-menu="rewards"><svg class="menu__ic" width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 9h12v8H4zM3 6h14v3H3zM10 6v11M10 6c-1.5-3-5-3-4.5-.8C6 6.5 10 6 10 6Zm0 0c1.5-3 5-3 4.5-.8C14 6.5 10 6 10 6Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" fill="none"/></svg>Rewards</button>
    <button type="button" class="menu__it" role="menuitem" data-menu="settings"><svg class="menu__ic" width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="2.5" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M10 2.8v2M10 15.2v2M2.8 10h2M15.2 10h2M4.9 4.9l1.4 1.4M13.7 13.7l1.4 1.4M4.9 15.1l1.4-1.4M13.7 6.3l1.4-1.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>Settings</button>
    <button type="button" class="menu__it" role="menuitem" data-menu="help"><svg class="menu__ic" width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M8 8a2 2 0 1 1 2.8 1.8c-.5.3-.8.7-.8 1.2v.5M10 14v.1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg>Help &amp; support</button>
    <div class="menu__sep"></div>
    <button type="button" class="menu__it" role="menuitem" data-menu="signout"><svg class="menu__ic" width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M8 4H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3M12 6.5 15.5 10 12 13.5M15.5 10H8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>Sign out</button>`;
}
function settingsModal() {
  const font = document.documentElement.dataset.font || 'geist'; const dark = document.documentElement.dataset.theme === 'dark';
  modal(`<div class="modal__bd stack"><h2>Settings</h2>
    <div class="field"><span class="label">Theme</span><div class="seg"><button type="button" data-theme-set="light" aria-pressed="${!dark}">Light</button><button type="button" data-theme-set="dark" aria-pressed="${dark}">Dark</button></div></div>
    <div class="field"><span class="label">Font</span><div class="seg" style="flex-wrap:wrap">${FONTS.map(([k, n]) => `<button type="button" data-font-set="${k}" aria-pressed="${font === k}">${n}</button>`).join('')}</div></div>
    <div class="field"><span class="label">Trading view</span><div class="seg"><button type="button" data-level="simple" aria-pressed="${S.level === 'simple'}">Simple</button><button type="button" data-level="pro" aria-pressed="${S.level === 'pro'}">Pro</button></div></div>
    <div class="row" style="flex-wrap:wrap"><button type="button" class="btn btn--secondary btn--sm" data-show-keys>Keyboard shortcuts</button><button type="button" class="btn btn--secondary btn--sm" data-install>Install app</button><button type="button" class="btn btn--ghost btn--sm" data-reset>Reset demo data</button></div></div>
    <div class="modal__ft"><button class="btn" data-close>Done</button></div>`);
}
document.addEventListener('click', e => { const b = e.target.closest('#modalBox [data-level]'); if (!b) return; if (S.view === 'trade') setLevel(b.dataset.level); else { S.level = b.dataset.level; save(); } $$('#modalBox [data-level]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
function helpModal() {
  const QA = [['How do I add money?', 'Account → Add funds. Pay by UPI or bank transfer from your own verified bank, then enter the reference number.'], ['How long do withdrawals take?', 'Usually minutes over IMPS on banking days. You can track each one from requested to paid.'], ['What do I actually own?', 'Perpetuals are INR contracts with Bharat Liquid Private Limited. Spot crypto is yours, in pooled custody.'], ['Why was my trade closed?', 'Either your stop-loss or take-profit hit, or the trade ran out of margin. Trade details show which.']];
  modal(`<div class="modal__bd stack"><h2>Help &amp; support</h2>${QA.map(([q, a]) => `<details class="faq"><summary>${q}</summary><p>${a}</p></details>`).join('')}
    <div class="row" style="flex-wrap:wrap"><button type="button" class="btn btn--sm" data-support="chat">Chat with support</button><button type="button" class="btn btn--secondary btn--sm" data-support="wa">WhatsApp us</button></div>
    <p class="muted" style="margin:0;font-size:12px">Support replies in about 5 minutes, 24/7 (demo).</p></div>
    <div class="modal__ft"><button class="btn btn--secondary" data-close>Close</button></div>`);
}
function toggleMenu(open) { const m = $('#acctMenu'); const b = $('#avatarBtn'); open = open ?? m.hidden; if (open) renderMenu(); m.hidden = !open; b.setAttribute('aria-expanded', String(open)); }
$('#avatarBtn').onclick = e => { e.stopPropagation(); toggleNotif(false); toggleMenu(); };
$('#bellBtn').onclick = e => { e.stopPropagation(); toggleMenu(false); toggleNotif(); };
function toggleNotif(open) { const p = $('#notifPanel'); open = open ?? p.hidden; if (open) { renderNotif(); S.notifSeen = now(); save(); renderBell(); } p.hidden = !open; $('#bellBtn').setAttribute('aria-expanded', String(open)); }
function renderNotif() { const list = (S.notifs || []).slice().reverse(); $('#notifPanel').innerHTML = `<div class="row row--between menu__hdr"><b>Notifications</b>${list.length ? '<button type="button" class="tip" data-notif-clear>Clear all</button>' : ''}</div>${list.length ? list.map(n => `<div class="notif"><span class="dot" style="background:${{ red: 'var(--red)', green: 'var(--green)', amber: 'var(--amber)', blue: 'var(--blue)' }[n.tone] || 'var(--gray-700)'}"></span><div><div>${esc(n.text)}</div><div class="muted" style="font-size:11px">${ago(n.t)}</div></div></div>`).join('') : '<div class="empty" style="padding:24px 12px"><b>You’re all caught up</b>Order fills, alerts and account updates show up here.</div>'}`; }
function renderBell() { const n = (S.notifs || []).filter(x => x.t > (S.notifSeen || 0)).length; const b = $('#bellN'); if (!b) return; b.hidden = !n; b.textContent = n > 9 ? '9+' : n; }
document.addEventListener('click', e => {
  if (!e.target.closest('#notifPanel') && !e.target.closest('#bellBtn') && !$('#notifPanel').hidden) toggleNotif(false);
  if (e.target.closest('[data-notif-clear]')) { S.notifs = []; save(); renderNotif(); renderBell(); }
  const m = e.target.closest('[data-menu]'); if (m) {
    toggleMenu(false); const k = m.dataset.menu;
    if (k === 'account') { S.fx.account = 'onb'; go('onboard'); }
    if (k === 'funds') { S.fx.account = 'deposit'; go('trust'); }
    if (k === 'rewards') { S.fx.account = 'share'; go('rewards'); }
    if (k === 'settings') settingsModal();
    if (k === 'help') helpModal();
    if (k === 'signout') { S.user = null; O.mode = null; O.qualDone = false; O.step = 0; save(); setMoney('practice'); S.fx.account = 'onb'; go('onboard'); toast('Signed out. Practice money stays available.'); }
  }
  const sp = e.target.closest('[data-support]'); if (sp) { closeModal(); toast(sp.dataset.support === 'chat' ? 'Chat opened. A support agent will reply here shortly (demo).' : 'Opening WhatsApp support (demo).', { tone: 'blue' }); }
});
document.addEventListener('click', e => {
  if (!e.target.closest('#acctMenu') && !e.target.closest('#avatarBtn')) { if (!$('#acctMenu').hidden) toggleMenu(false); }
  const t = e.target.closest('[data-theme-set]'); if (t) { setTheme(t.dataset.themeSet); if (!$('#modal').hidden) settingsModal(); }
  const f = e.target.closest('[data-font-set]'); if (f) { setFont(f.dataset.fontSet); if (!$('#modal').hidden && $('#modalBox h2') && $('#modalBox h2').textContent === 'Settings') settingsModal(); }
  if (e.target.closest('[data-install]')) { if (installEvt) { installEvt.prompt(); installEvt = null; } else toast('Use your browser’s “Install app” or “Add to Home screen” to install BharatLiquid.', { tone: 'blue' }); toggleMenu(false); }
  if (e.target.closest('[data-show-keys]') && !$('#modal').hidden) closeModal();
  if (e.target.closest('[data-reset]')) { toggleMenu(false); closeModal(); setTimeout(() => $('#resetAll').click(), 0); }
});
function renderAvatar() { renderBell(); }

/* ---------- PWA + mobile: service worker, bottom nav, order-ticket bottom sheet */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
$$('.bnav [data-view]').forEach(b => b.addEventListener('click', () => go(b.dataset.view)));
$('#ticketFab').onclick = () => { document.body.classList.toggle('sheet-open'); $('#ticketFab').textContent = document.body.classList.contains('sheet-open') ? 'Close' : 'Trade'; if (document.body.classList.contains('sheet-open') && !$('#ticket')) { curLayout().push(['ticket', 3, 12]); save(); buildPro(); } };
document.addEventListener('click', e => { if (document.body.classList.contains('sheet-open') && e.target.closest('.sheet-close')) document.body.classList.remove('sheet-open'); });

/* ---------- FEATURE MAP (the guide itself) */
const ST = { live: ['Live in BL', 'badge--green'], port: ['Port from Reflex', 'badge--blue'], prog: ['In progress', 'badge--amber'], idea: ['Idea backlog', 'badge--purple'] };
const GUIDE = [
  ['live', 'Terminal core', 'Chart, order book, order ticket, positions and orders tables on live Hyperliquid data; paper-trading engine with server-side fills (real-money trading is not live yet).', 'trade:pro', 'Pro terminal on simulated prices with practice money.'],
  ['live', 'Order ticket', 'Market, limit, stop-limit; time-in-force; TP/SL with signed PnL preview; dual preview of the order and the resulting position; editable triggers on open orders.', 'trade:pro', 'Market, limit, stop market, stop limit; GTC/IOC/post-only; reduce-only; TP/SL by price or %; dual preview.'],
  ['live', 'Positions table', 'Reflex-style: inline TP/SL pencil edit, per-position funding column, glass leverage badge.', 'trade:pro', 'Click ✎ on TP or SL to edit in place.'],
  ['live', 'Pro charting', 'TradingView Advanced Charts with entry/liquidation “ghost” lines previewed on the chart as you type an order.', 'trade:pro', 'Ghost entry, liquidation and TP/SL lines follow the ticket. A canvas chart stands in for TradingView here.'],
  ['live', 'Multi-chart panel', '1 / 2 / 4 split layout, a different market per pane.', 'pro:multi', 'Add the Multi-chart panel, or pick the Multi-chart layout.'],
  ['live', 'Portfolio page', 'Account Value ⇄ PnL chart toggle, KPI strip, trade/funding history tables.', 'portfolio', ''],
  ['live', 'Mobile + PWA', 'Installable app with bottom nav, order-ticket bottom sheet, dedicated mobile Markets and Portfolio screens.', 'install', 'Installable; bottom nav and a ticket sheet under 640px.'],
  ['live', 'Design system', 'Tokens and elevation, WCAG-tested palette, Indian number grouping (lakh/crore), floating panels, keyboard shortcuts, redesigned order book.', 'keys', ''],
  ['live', 'Auth & wallets', 'Privy sign-in + Neon DB today; Turnkey MPC wallet proven in a test harness (policy controls, compliance holds), not yet in production.', 'trust', 'Simulated sign-in and KYC.'],
  ['live', 'Landing + waitlist', 'Live price ticker, welcome emails, 4-tap qualifier that routes ₹50L+ traders to a manual “Perp Desk” invite.', 'onboard', 'The 4-tap qualifier opens onboarding.'],
  ['port', 'Advanced order types', 'TWAP (sliced over time), Scale (ladder of limits across a range), trigger orders, reduce-only.', 'trade:pro', ''],
  ['port', 'Conditional orders engine', '“If X then place Y” with AND/OR across price, indicators, news, Polymarket odds and cross-asset conditions.', 'automate', 'Templates include “close BTC long if ETH breaks down”.'],
  ['port', 'News feed + AI', 'X, Telegram and RSS in one stream with AI sentiment and ticker tagging; position-aware sorting with “impacts your open position” badges; one-click long/short from a headline.', 'trade:pro', ''],
  ['port', 'Suggest Trade Idea', 'AI turns a headline into a ready-to-accept trade card (asset, side, size, TP/SL) with persisted history.', 'ai', 'Press ✦ Idea on a headline.'],
  ['port', 'Trading presets', 'Up to 10 saved size/leverage/slippage/TP-SL combos for one-click entries; quick-size buttons.', 'trade:pro', ''],
  ['port', 'Whale tracker', 'Curated wallet watchlist with alerts when a wallet flips, opens or closes, plus one-tap Copy / Counter.', 'whales', ''],
  ['port', 'Pulse mode', 'Feed-first layout for news trading, alongside the chart-first layout; all panels drag/resize/hide.', 'pro:pulse', 'Pick the “Pulse (news-first)” layout.'],
  ['port', 'Telegram bot', 'Account linking, push notifications, conversational /trade, /wallet, /status.', 'automate', ''],
  ['port', 'LI.FI bridge', 'In-app modal to bridge deposits from other chains.', 'bridge', 'USDC mode demo; under legal review.'],
  ['prog', 'Live trading (Phase 4)', 'Real-money orders, withdrawals, TWAP: spec written, on hold pending a rebase; the live adapter is a stub.', 'trust', 'Real-money flows are simulated.'],
  ['prog', 'Visual backlog', 'Rounded card-gap trade page, Extended-style TP/SL form, header/avatar-menu consolidation, logged-out empty states, checkbox colour fix.', 'trade:pro', 'All five are applied in this version.'],
  ['prog', 'Production auth swap', 'Move from Privy to the proven Turnkey MPC wallet setup.', null, ''],
  ['prog', 'Hydromancer integration', 'Hyperliquid data vendor; trial key verified live. First feature to build on it not yet chosen.', 'whales', 'Smart money and the tax engine are the candidates.'],
  ['prog', 'Waitlist ops', 'Admin dashboard + 72h follow-up email for sign-ups who don’t book; parked on a Calendly plan decision.', null, ''],
  ['prog', 'Brand identity', 'Wordmark/logo pass pending; brand kit specifies Space Grotesk / JetBrains Mono but the app ships Inter / IBM Plex Mono.', 'fonts', 'Switch fonts live in Open questions.'],
  ['idea', 'Tax engine + TDS command center', 'Auto-computed Indian crypto tax: TDS tracking, realised P&L reports, filing-ready exports.', 'portfolio', ''],
  ['idea', 'Auto trade journal', 'Every trade logged and auto-tagged with its context, plus reaction speed and which news sources made you money.', 'portfolio', ''],
  ['idea', 'Copy / counter-trading + smart-money feed', 'Follow ranked wallets with trust scores, mirror or fade their trades, smart-money feed with WhatsApp/Telegram alerts.', 'whales', ''],
  ['idea', 'AI copilot + thesis-to-trade', 'Type an idea (“long AI infra”) and get constructed trades plus a research report on fundamentals and technicals.', 'ai', ''],
  ['idea', 'Historical analogue AI', '“What happened last time”: similar past headlines and setups with how they played out.', 'ai', ''],
  ['idea', 'AI news digest', 'Periodic AI summary of market-moving news, on top of the raw feed.', 'ai', ''],
  ['idea', 'Market pressure visualisations', 'Pressure dial, liquidation walls, liquidity-regime and price-action gauges.', 'radar', 'Also a Pro panel.'],
  ['idea', 'Programmable alerts', 'Price, volume, volatility, funding and liquidation alerts, in-app, WhatsApp or Telegram.', 'automate', ''],
  ['idea', '“Save My Stop”', 'Warns before you get liquidated and suggests margin or stop adjustments.', 'ai', ''],
  ['idea', 'GTT, baskets, margin preview', 'Good-till-triggered orders, multi-leg baskets, pre-trade margin preview.', 'automate', ''],
  ['idea', 'Funding / carry radar', 'Funding-rate and carry opportunities across markets.', 'radar', ''],
  ['idea', 'Prediction-market terminal', 'Trade HIP-4 prediction markets inside BL.', 'radar', 'Practice-money preview.'],
  ['idea', 'Social thesis feed', 'Post your trade thesis, read and follow others’.', 'whales', 'Preview under Smart money; v1 fit is an open question.'],
  ['idea', 'News-on-chart', 'News markers and hot-zone clusters on the chart, with a news archive over price history.', 'trade:pro', 'Coloured markers along the bottom of the Pro chart.'],
  ['idea', 'Pre-event positioning', 'Economic calendar + Polymarket odds (FOMC, CPI) for positioning ahead of events.', 'radar', ''],
  ['idea', 'Playbook buttons', 'One-tap saved order templates, later publishable so users can share playbooks.', 'automate', ''],
  ['idea', 'News triggers + shadow mode', 'Auto-execution on news with a “would-have-fired” dry-run log before going live.', 'automate', 'Use a “Headline mentions” condition.'],
  ['idea', 'US-equity perps (HIP-3)', 'US stocks as perps inside BL. Blocked on FEMA/LRS legal review.', 'trade', 'Shown with a legal-review label.'],
  ['idea', 'Multi-asset scope', 'US stocks, commodities, FX promised in marketing; trading support still to be built.', 'trade', 'Stocks, indices and metals simulated; FX not yet.'],
].map(([st, t, d, go, note]) => ({ st, t, d, go, note }));
const FMF = { st: 'all', q: '' };
function fmGo(where) {
  if (!where) return;
  if (where === 'install') return $('[data-install]') ? null : (toggleMenu(true));
  if (where === 'keys') return showKeys();
  if (where === 'bridge') { go('trust'); return bridgeModal(); }
  if (where === 'fonts') return go('overview') || showFx('overview', 'g25');
  if (where === 'pro:multi' || where === 'pro:pulse') { S.layout = where === 'pro:multi' ? 'Multi-chart' : 'Pulse (news-first)'; S.cur = null; save(); return go('trade', 'pro'); }
  const [v, s] = where.split(':'); go(v, s);
}
function renderOverviewOld() {
  $('#fmLegend').innerHTML = Object.entries(ST).map(([k, [l, c]]) => `<div class="vs__row"><span><span class="badge ${c}">${l}</span></span><span>${{ live: 'Shipped and on main: the baseline.', port: 'Already built in Reflex; fork, don’t design from scratch.', prog: 'Started in BL, not finished.', idea: 'Not built yet; de-duplicated.' }[k]}</span></div>`).join('');
  $('#fmStats').innerHTML = Object.entries(ST).map(([k, [l]]) => `<button type="button" class="card stat stat--btn" data-fmst="${k}"><div class="stat__label">${l}</div><div class="stat__value">${GUIDE.filter(g => g.st === k).length}</div></button>`).join('');
  $('#fmFilter').innerHTML = [['all', 'All'], ...Object.entries(ST).map(([k, [l]]) => [k, l])].map(([k, l]) => `<button type="button" data-fmst="${k}" aria-pressed="${FMF.st === k}">${l}</button>`).join('');
  const q = FMF.q.toLowerCase();
  $('#fmList').innerHTML = Object.keys(ST).filter(k => FMF.st === 'all' || FMF.st === k).map(k => { const rows = GUIDE.filter(g => g.st === k && (!q || (g.t + g.d).toLowerCase().includes(q))); if (!rows.length) return ''; return `<h3 class="fm-h"><span class="badge ${ST[k][1]}">${ST[k][0]}</span> <span class="muted" style="font-weight:400;font-size:13px">${rows.length}</span></h3><div class="feat-grid">${rows.map(g => `<article class="card feat"><h4>${esc(g.t)}</h4><p>${esc(g.d)}</p>${g.note ? `<blockquote>${esc(g.note)}</blockquote>` : ''}<div class="feat__ft"><span class="feat__ref">${g.go ? 'Working here' : 'Not in this prototype'}</span>${g.go ? `<button class="btn btn--secondary btn--sm" data-fmgo="${g.go}">Try it →</button>` : ''}</div></article>`).join('')}</div>`; }).join('') || '<div class="empty"><b>No features match</b>Try another filter.</div>';
  $('#conventions').innerHTML = [
    ['The order entry flow always shows the limit-price input, mark price, liquidation price and potential P&L, without digging.', 'Applied: the Pro ticket shows all four at all times.'],
    ['Numbers round to 2 decimals, except market prices, which follow Hyperliquid’s decimal convention per asset.', 'Applied: amounts to 2 decimals; prices to 5 significant figures.'],
    ['Indian number grouping (lakh/crore) everywhere amounts appear.', 'Applied: ₹1,00,000 and ₹79,50,000.'],
    ['All charting goes through the vendored TradingView library; no second charting system.', 'Production rule. This prototype uses a canvas stand-in because TradingView is licensed.'],
  ].map(([r, a]) => `<div class="check"><span class="check__i">✓</span><div><div>${r}</div><div class="muted" style="font-size:12px">${a}</div></div></div>`).join('');
  const font = document.documentElement.dataset.font || 'geist';
  $('#questions').innerHTML = `<div class="q"><b>Whale/copy trading:</b> fork Reflex’s backend as-is, or rebuild on Hydromancer data from day one? <button type="button" class="tip" data-fmgo="whales">See the smart-money prototype</button></div>
    <div class="q"><b>Which Hydromancer-powered feature ships first?</b> The tax engine is ranked #1. <button type="button" class="tip" data-fmgo="portfolio">See the tax engine</button></div>
    <div class="q"><b>Fonts:</b> adopt the brand kit or keep what shipped? Try them live:<div class="seg seg--sm" style="margin-top:8px;flex-wrap:wrap">${FONTS.map(([k, n]) => `<button type="button" data-font-set="${k}" aria-pressed="${font === k}">${n}</button>`).join('')}</div><div class="font-sample">Trade the world. From India. <span class="num">₹79,50,000 · +1.24%</span></div></div>
    <div class="q"><b>Does the social thesis feed fit v1, or is it post-launch?</b> <button type="button" class="tip" data-fmgo="whales">See the preview</button></div>`;
  $('#merged').innerHTML = `<ul class="digest">${['Karan’s “conditional orders / trigger on TA, headline, cross-asset” and “advanced orders” → the two Reflex port rows (conditional orders engine; advanced order types).', '“Copy trading via Hydromancer” + Hydromancer #3 and #8 + Reflex whale-tracker extensions → one copy/counter-trading row.', '“AI analysis of similar headlines” + “AI analysis of similar setups” + Reflex News Time Machine → historical analogue AI.', '“Orderbook/tape visualisations” + Reflex Market Structure “Core 6” → market pressure visualisations.', '“Price/volume/volatility alerts” + Hydromancer #9 + Reflex richer alerts → programmable alerts.', '“News summary/analysis” + Reflex AI Briefing Digest → AI news digest.', 'Reflex Speed Loop + Source Alpha Tracking → the auto trade journal’s analytics.', 'Reflex News Hot Zones + news archive with price overlay → news-on-chart.'].map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
}
document.addEventListener('click', e => {
  const s = e.target.closest('[data-fmst]'); if (s) { FMF.st = s.dataset.fmst; renderOverview(); $('#fmList').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  const g = e.target.closest('[data-fmgo]'); if (g) fmGo(g.dataset.fmgo);
});
$('#fmSearch').addEventListener('input', e => { FMF.q = e.target.value; renderOverview(); });

/* ---------- social thesis feed (preview) on the smart-money page */
const THESIS = [
  ['Mumbai Macro', 'Gold into the Fed: real yields rolling over, dollar tired. Long GOLD 2x, stop under ₹7,700.', 'GOLD', 1, 128],
  ['SOL Sniper', 'SOL funding has been negative 3 days while price holds. Shorts are paying me to wait. Long SOL 3x.', 'SOL', 1, 96],
  ['Fade the Crowd', 'Everyone is long NVDA into earnings. I’m fading the first spike with a tight stop.', 'NVDA', -1, 41],
];
function thesisHTML() { return `<div class="card" style="margin-top:16px"><div class="card__hd"><h3>Thesis feed</h3><span class="badge badge--outline">Preview · v1 fit is an open question</span></div><div class="card__bd">${THESIS.map(([who, txt, sym, d, likes]) => `<div class="wf"><div class="wf__top"><b>${who}</b><span class="badge ${d > 0 ? 'badge--green' : 'badge--red'}" style="height:18px">${d > 0 ? 'Long' : 'Short'} ${sym}</span><span class="muted" style="margin-left:auto;font-size:12px">♥ ${likes}</span></div><div style="font-size:13px">${esc(txt)}</div><div class="wf__acts"><button type="button" class="btn btn--sm btn--secondary" data-thesis="${sym}:${d}">Trade this thesis</button></div></div>`).join('')}</div></div>`; }
document.addEventListener('click', e => { const t = e.target.closest('[data-thesis]'); if (t) { const [s, d] = t.dataset.thesis.split(':'); Object.assign(PT, { sym: s, dir: +d, type: 'Market' }); S.sym = s; go('trade', 'pro'); } });

/* ================================================================== v3 · one feature at a time: left nav + live card + write-up */
const FXPAGES = { portfolio: 'portfolio', automate: 'automate', ai: 'ai', radar: 'radar', whales: 'whales', trust: 'account', onboard: 'account', rewards: 'account', overview: 'overview' };
const GROUP_T = { portfolio: ['Portfolio', 'Your account, history, journal and tax.'], automate: ['Automate', 'Rules, alerts, bots, playbooks and baskets.'], ai: ['AI & Feed', 'Ideas, digests and checks. Demo answers on simulated data.'], radar: ['Radar', 'Funding, events, prediction markets and pressure.'], whales: ['Smart money', 'Ranked wallets you can follow, copy or counter.'], account: ['Account', 'Money in and out, what you hold, risks and rewards.'], overview: ['Features', 'Every feature in the guide. Pick one to see it live.'] };
const CARDS = {
  'pf-overview': { v: 'portfolio', t: 'Account value & P&L', w: 'Your account at a glance: value, open and realised P&L, funding and fees over 30 days, and a chart you can flip between account value and P&L.', how: 'Switch Account value ⇄ P&L and the 7D / 30D / All range. Toggle Practice / Real in the header to see each book.' },
  'pf-history': { v: 'portfolio', t: 'Trade & funding history', w: 'Every closed trade with size, entry, exit, fees, funding and the tag that started it, plus every hourly funding payment. Both export to CSV.', how: 'Switch between Trade history and Funding history, then Export CSV.' },
  'pf-journal': { v: 'portfolio', t: 'Auto trade journal', w: 'Each trade is tagged with what started it (news, AI idea, preset, copy, rule), so you can see which habits make money, how fast you react to headlines and which news sources pay.', how: 'Trade from a headline in the news feed, then come back to see reaction speed and P&L by source.' },
  'pf-tax': { v: 'portfolio', t: 'Tax engine + TDS', w: 'Realised P&L by product for the Indian financial year, GST paid on fees, and 1% TDS on crypto sales tracked quarter by quarter, with CSV and PDF exports for your CA.', how: 'Pick the financial year, press “Show with sample trades”, then download the CSV or PDF.' },
  rules: { v: 'automate', t: 'Conditional orders', cols: 2, w: '“If X then place Y” rules joined with AND / OR across price, today’s change, RSI, headline keywords, prediction-market odds and your own P&L. A condition can watch one market and act on another. New rules start in shadow mode and log what would have fired.', how: 'Pick a template, adjust the conditions, Create rule, watch the shadow log, then Go live.' },
  alerts: { v: 'automate', t: 'Programmable alerts', cols: 2, w: 'Price, volatility, volume, funding, stop-loss and liquidation alerts delivered in-app, on WhatsApp or on Telegram, with market-moving news for the same market if you want it.', how: 'Choose a channel, set Solana to drop 0.5% and watch it arrive in the preview.' },
  tg: { v: 'automate', t: 'Telegram bot', w: 'Link your account with a one-time code, get alerts as pushes, and trade or check your account in chat with /trade, /wallet and /status.', how: 'Simulate linking, then tap /status or /trade BTC long 2000.' },
  playbooks: { v: 'automate', t: 'Playbooks', w: 'Saved presets become one-tap buttons. Publish the good ones for followers, or import playbooks shared by other traders.', how: 'Import “Breakout scalper”, then tap it to load the order ticket.' },
  basket: { v: 'automate', t: 'Basket & GTT', w: 'Place several legs at once with a margin and exposure preview before you commit, or park a good-till-triggered order that waits up to a year for your price.', how: 'Edit the legs, check the margin preview, Place basket. Switch to GTT for a one-year trigger.' },
  copilot: { v: 'ai', t: 'Thesis-to-trade builder', w: 'Type a view in plain words and get a weighted set of trades with TP/SL, plus a short research note on each asset’s fundamentals and technicals.', how: 'Try “hedge with gold” or “long crypto majors”, change the budget, then place all legs or edit them as a basket.' },
  digest: { v: 'ai', t: 'AI news digest', w: 'A short summary of the last hour or the night: how many stories mattered, the bullish or bearish tilt by market, and which stories touch your positions.', how: 'Switch between Last hour and Overnight.' },
  analogue: { v: 'ai', t: 'What happened last time', w: 'Pick a headline and see similar past headlines and setups, with how the price moved an hour and a day later, before you commit.', how: 'Choose a headline from the list. “Last time” in the news feed opens the same view.' },
  ideas: { v: 'ai', t: 'Suggested trade ideas', w: 'Every headline you turn into a trade idea is kept here with its status, so you can review, accept or let it go later.', how: 'Press ✦ Idea on a headline in the news feed, then review it here.' },
  savestop: { v: 'ai', t: 'Save My Stop', w: 'Watches how close each leveraged position is to liquidation compared with the market’s normal daily move, and offers one-tap fixes: add margin, set a stop or cut the size.', how: 'Open a leveraged position, then use the suggested fixes.' },
  ask: { v: 'ai', t: 'Ask about this chart', w: 'A chat box that knows the market and mode you are in, and explains moves, risk and terms in two lines with a source.', how: 'Tap a suggested question or ask “Why did Tesla fall today?”.' },
  nl: { v: 'ai', t: 'Plain-language orders', w: 'Type an order the way you would say it. It becomes a preview you confirm: a market order, a conditional order or a TWAP.', how: 'Try “Buy ₹2,000 of Gold if it drops 2%”.' },
  brief: { v: 'ai', t: 'Overnight brief', w: 'US markets trade while India sleeps. The 8 AM brief lists the three biggest moves on your watchlist and how close your stops are.', how: 'Press Ask on any line to get the reason.' },
  habits: { v: 'ai', t: 'Weekly habits', w: 'How often you lose by the time of day you trade, with a night limit if late trades keep losing.', how: 'Turn on the night limit, then try a trade after midnight.' },
  scenarios: { v: 'ai', t: 'Scenarios', w: 'What could happen around big events, shown as ranges rather than tips, and what each range means on ₹1,000.', how: 'Press “Ask about the risk” on any scenario.' },
  funding: { v: 'radar', t: 'Funding / carry radar', w: 'Funding rates across every market, annualised, with open interest and a plain carry idea when funding runs hot.', how: 'Press Short perp or Long perp on a hot market to load the ticket.' },
  pressure: { v: 'radar', t: 'Market pressure', w: 'The order book read at a glance: a buy/sell pressure dial, the regime (ranging, trending or volatile), price-action and liquidity gauges, and the nearest liquidation walls.', how: 'Switch markets with the selector. A compact version is a Pro panel.' },
  events: { v: 'radar', t: 'Pre-event positioning', w: 'The economic and earnings calendar in IST with countdowns, prediction-market odds that update live, and the markets each event moves.', how: 'Tap a market chip to position ahead, or press Alert me.' },
  predict: { v: 'radar', t: 'Prediction markets', w: 'Yes/No markets priced in cents that pay ₹1 a share if you are right. A practice-money preview of HIP-4 markets.', how: 'Buy Yes or No, then watch your P&L as the odds move.' },
  wallets: { v: 'whales', t: 'Ranked wallets', w: 'Wallets ranked by trust score, 30-day return and win rate, with what each one holds now. Follow a wallet to get alerts.', how: 'Sort by trust or P&L, then follow a wallet.' },
  wfeed: { v: 'whales', t: 'Copy & counter', cols: 2, w: 'A live feed of what tracked wallets open, close and flip. Copy mirrors the trade at your size and leverage cap; Counter takes the other side. Followed wallets can alert you or auto-copy with practice money.', how: 'Set your size and max leverage, then tap Copy or Counter on a fresh event.' },
  thesis: { v: 'whales', t: 'Thesis feed', w: 'Traders post a short thesis with a direction. Read it, like it, and trade the idea in one tap.', how: 'Tap “Trade this thesis” to load the ticket.' },
  money: { v: 'trust', t: 'How your money moves', w: 'How rupees flow from your bank into your INR balance, perpetuals and crypto you own, and back to the same bank. BL’s own hedge is kept separate from your money.', how: 'Add funds or place a real-money trade and the figures in the diagram fill in.' },
  deposit: { v: 'trust', t: 'Add funds', w: 'Add rupees by UPI or bank transfer, or bridge USDC or ETH from another chain through LI.FI (USDC mode, under legal review).', how: 'Click Add rupees, pick UPI or Bank transfer, and enter any 12-digit reference to confirm.' },
  hold: { v: 'trust', t: 'What you hold', w: 'Your whole account in one view: equity, free balance, margin in use and effective leverage; how your money splits across cash, each kind of perpetual, spot crypto and USDC; and every open position with its margin, exposure and distance to liquidation. Below it, what each product actually gives you.', how: 'Place a sample trade or two, then watch margin, allocation and P&L update live. Switch Practice / Real in the header to see each book.' },
  risks: { v: 'trust', t: 'Know the risks', w: 'Counterparty, exchange-protection, insolvency, custody, leverage and after-hours price risks, in plain words.', how: '' },
  compliance: { v: 'trust', t: 'Compliance checklist', w: 'What is done and what is still in progress: KYC, bank verification, FIU-IND registration, fee disclosure, records and customer terms.', how: '' },
  onb: { v: 'onboard', t: 'Log in or create account', w: 'Four taps to learn how you trade (₹50L+ traders are routed to the Perp Desk), then phone, PAN and e-KYC, rupees by UPI and a first trade, all against a timer.', how: 'Log in with any mobile number and OTP 123456, or create an account and follow the steps.' },
  share: { v: 'rewards', t: 'Share your P&L', w: 'A clean card for WhatsApp or Instagram with your result and your referral code.', how: 'Pick a trade, then Download PNG or Share.' },
  referral: { v: 'rewards', t: 'Invite friends', w: 'You both get ₹100 of trading credit after your friend’s first trade.', how: 'Simulate a friend joining.' },
  practice: { v: 'rewards', t: 'Practice progress', w: 'Practice milestones that unlock a “Ready for real” badge, plus extra play money for Liquid Run players.', how: 'Close 10 practice trades across 3 markets.' },
  'events-r': { v: 'rewards', t: 'Pick your side', w: 'Event cards with a countdown and the community split. Picking a side opens a practice trade card.', how: '' },
  league: { v: 'rewards', t: 'Leagues', w: 'A play-money leaderboard with prizes for the top 10.', how: '' },
  // shown on the Features page only: live Pro panels and small purpose-built cards
  'p-terminal': { v: 'trade', panels: ['chart', 'book', 'ticket'], on: () => { PT.type = 'Market'; }, grid: '1.5fr 1fr 1.15fr', t: 'Terminal core', how: 'Pick a market in the ticket, set size and leverage, then place. Open the Pro terminal for drag-and-resize layouts.' },
  'p-ticket': { v: 'trade', panels: ['ticket', 'chart'], on: () => { PT.type = 'Market'; }, grid: '1fr 1.5fr', t: 'Order ticket', how: 'Switch the order type to Stop limit and watch the trigger, limit, time in force and preview update. The chart draws ghost lines as you type.' },
  'p-chart': { v: 'trade', panels: ['chart', 'ticket'], on: () => { PT.type = 'Market'; }, grid: '1.6fr 1fr', t: 'Chart with previews and news', how: 'Change TP/SL % in the ticket and watch the preview lines move. Coloured dots along the bottom are headlines; hover one to read it.' },
  'p-positions': { v: 'trade', panels: ['positions'], grid: '1fr', h: 420, t: 'Positions table', how: 'Place a sample trade, then click ✎ next to TP or SL to edit it in place.', act: ['Place a sample trade', 'sample'] },
  'p-multi': { v: 'trade', panels: ['multi'], grid: '1fr', t: 'Multi-chart', how: 'Switch between 1, 2 and 4 panes and pick a market for each.' },
  'p-adv': { v: 'trade', panels: ['ticket', 'positions'], grid: '1fr 1.5fr', t: 'Advanced order types', how: 'Choose TWAP or Scale in the ticket and start it. The Algos tab shows progress.', on: () => { PT.type = 'TWAP'; } },
  'p-news': { v: 'trade', panels: ['news', 'chart'], grid: '1fr 1.4fr', t: 'News feed', how: 'Press Long or Short to trade a headline in one click, or ✦ Idea for a ready-to-accept trade card.' },
  'p-pulse': { v: 'trade', panels: ['news', 'chart', 'ticket'], grid: '1.3fr 1.3fr 1fr', t: 'Pulse mode', how: 'Open the Pulse layout in the Pro terminal for the full-height feed.', act: ['Open Pulse layout', 'pulse'] },
  ds: { v: 'overview', custom: () => dsCard(), t: 'Design system', how: 'Press ? anywhere for keyboard shortcuts.' },
  fonts: { v: 'overview', custom: () => fontsCard(), t: 'Brand fonts', how: 'Switch fonts to compare. The choice applies to the whole app.' },
  simple: { v: 'trade-simple', cols: 2, t: 'Simple view', w: '', how: 'Pick Up or Down, choose an amount and see the most you can lose in rupees before you review the trade. Crypto markets also offer Spot.' },
  'p-pro': { v: 'trade', panels: ['chart', 'ticket', 'positions'], on: () => { PT.type = 'Market'; }, areas: '"chart ticket" "positions ticket"', grid: '1.6fr 1fr', rows: '1.25fr 1fr', h: 720, t: 'Pro view', how: 'Trade from the ticket and manage positions below the chart. The full Pro terminal adds layouts you can drag, resize and save.', act: ['Open the full Pro terminal', 'pro'] },
  soon: { v: 'overview', custom: () => soonCard(), t: 'Coming soon', how: '' },
  mobile: { v: 'overview', custom: () => `<div class="phone-frame"><iframe src="./#trade" title="BharatLiquid on a phone" loading="lazy"></iframe></div>`, t: 'Mobile + PWA', how: 'Scroll and tap inside the phone. Install the app from the avatar menu.' },
  markets: { v: 'overview', custom: () => marketsCard(), live: true, t: 'Markets', how: '' },
  na: { v: 'overview', custom: () => `<div class="card empty" style="padding:48px 20px"><div style="font-size:28px">🧱</div><b>Not built in this prototype</b>This is back-end or operations work with no screen to show yet.</div>`, t: 'Not in the prototype', how: '' },
  conventions: { v: 'overview', custom: () => `<div class="card"><div class="card__bd">${conventionsHTML()}</div></div>`, t: 'Design conventions', how: '' },
  questions: { v: 'overview', custom: () => `<div class="card"><div class="card__bd">${questionsHTML()}</div></div>`, t: 'Open questions', how: '' },
  merged: { v: 'overview', custom: () => `<div class="card"><div class="card__bd">${mergedHTML()}</div></div>`, t: 'What was merged', how: '' },
};
GUIDE.splice(3, 1,
  { st: 'live', t: 'Simple view', d: 'The beginner-first trade screen: pick a market, Up or Down, an amount in rupees, and see the worst case before you trade. Stop-loss is on by default and leverage starts at 1x.', go: 'trade:simple', note: 'Live below: the same card used on the Trade page.' },
  { st: 'live', t: 'Pro view', d: 'The full terminal for active traders: chart with entry and liquidation ghost lines, order ticket, order book and positions, in layouts you can drag, resize and save.', go: 'trade:pro', note: 'Live below: chart, ticket and positions from the Pro terminal.' });
const GUIDE_SHOW = ['p-terminal', 'p-ticket', 'p-positions', 'simple', 'p-pro', 'p-multi', 'pf-overview', 'soon', 'ds', 'onb', 'soon',
  'p-adv', 'rules', 'p-news', 'p-news', 'p-ticket', 'wallets', 'p-pulse', 'tg', 'deposit',
  'hold', 'p-ticket', 'na', 'wallets', 'na', 'fonts',
  'pf-tax', 'pf-journal', 'wfeed', 'copilot', 'analogue', 'digest', 'pressure', 'alerts', 'savestop', 'basket', 'funding', 'predict', 'thesis', 'p-chart', 'events', 'playbooks', 'rules', 'markets', 'markets'];
GUIDE.forEach((g, i) => { g.show = GUIDE_SHOW[i]; });
const SHORT = {
  'pf-overview': 'Your account value, P&L, funding and fees at a glance.', 'pf-history': 'Every closed trade and funding payment, exportable to CSV.', 'pf-journal': 'Every trade is tagged by what started it, so you can see which habits pay.', 'pf-tax': 'Your Indian tax view: P&L by product, GST on fees and TDS by quarter.',
  rules: '“If this happens, place that” rules, tested in shadow mode before they go live.', alerts: 'Price, volatility, funding and liquidation alerts in the app, on WhatsApp or on Telegram.', tg: 'Get alerts and trade from Telegram with /trade, /wallet and /status.', playbooks: 'Saved order presets as one-tap buttons you can share.', basket: 'Place several trades at once, or an order that waits up to a year for your price.',
  copilot: 'Type a market view and get ready-made trades with a short research note.', digest: 'A short summary of the news that moved markets.', analogue: 'See how markets reacted the last time a similar headline hit.', ideas: 'Trade ideas made from headlines, kept so you can review them later.', savestop: 'Warns when a position gets close to liquidation and offers one-tap fixes.', ask: 'Ask why a market moved or what a term means.', nl: 'Type an order in plain words, then confirm it.', brief: 'The three biggest overnight moves on your watchlist, every morning.', habits: 'Shows when you tend to lose, with an optional night limit.', scenarios: 'Likely price ranges around big events. Not tips.',
  funding: 'Funding rates across markets, and when carry looks attractive.', pressure: 'Order-book pressure, market regime and liquidation levels at a glance.', events: 'Upcoming events with countdowns and live prediction odds.', predict: 'Yes/No markets that pay ₹1 a share if you’re right. Practice money only.',
  wallets: 'Top wallets ranked by trust score, returns and win rate.', wfeed: 'Follow what top wallets do, and copy or counter them in one tap.', thesis: 'Short trade ideas from other traders that you can act on.',
  money: 'How your rupees move from your bank to your trades and back.', deposit: 'Add rupees by UPI or bank transfer, or bridge crypto in from another chain.', withdraw: 'Send money back to your verified bank and track it until it’s paid.', hold: 'Everything you hold: cash, positions, margin and leverage.', risks: 'The main risks, in plain words.', compliance: 'What’s done and what’s still in progress on compliance.', onb: 'Log in, or create an account with KYC in about a minute.',
  share: 'A card to share your P&L, with your referral code.', referral: 'You and a friend both get ₹100 after their first trade.', practice: 'Milestones that unlock trading with real money.', 'events-r': 'Pick a side on upcoming events with practice money.', league: 'A practice-money leaderboard with prizes.',
  simple: 'The beginner trade screen: Up or Down, an amount, and your worst case in rupees.', 'p-pro': 'The full trading terminal: chart, order ticket and positions.', 'p-terminal': 'Chart, order book and order ticket working together.', 'p-ticket': 'Every order type, with TP/SL and a preview before you place.', 'p-chart': 'Preview lines for your order, and news markers on the chart.', 'p-positions': 'Your open positions, with TP and SL you can edit in place.', 'p-multi': 'Up to four charts side by side.', 'p-adv': 'TWAP, scale and other advanced order types.', 'p-news': 'News with sentiment, and one-click trades from a headline.', 'p-pulse': 'A news-first trading layout.',
  ds: 'The shared colours, type, numbers and components.', fonts: 'Compare the brand fonts live.', markets: 'Every market, what you can trade on it, and whether it’s available.', na: 'Back-end work with nothing to show yet.', conventions: 'Rules that every screen follows.', questions: 'Decisions that are still open.', merged: 'How overlapping ideas were combined into one row.',
};
const GUIDE_SHORT = {
  'Mobile + PWA': 'An installable app with phone-friendly screens.', 'Landing + waitlist': 'Waitlist sign-up that routes big traders to a personal desk.', 'Auth & wallets': 'Sign in and get a secure wallet, with KYC.', 'Production auth swap': 'Moving sign-in to a more secure wallet setup. Back-end work.', 'Waitlist ops': 'Follow-ups for waitlist sign-ups. Back-end work.',
  'Live trading (Phase 4)': 'Real-money orders and withdrawals. Shown here with simulated money.', 'Visual backlog': 'Design polish across the trade screen.', 'Hydromancer integration': 'A market-data source that will power the smart-money features.', 'Brand identity': 'Choosing the final logo and fonts.',
  'Suggest Trade Idea': 'Turn a headline into a ready-to-accept trade.', 'Trading presets': 'Save size, leverage and TP/SL for one-click entries.', 'News-on-chart': 'Headlines marked on the chart where they happened.', 'News triggers + shadow mode': 'Auto-trade on headlines, tested in shadow mode first.',
  'US-equity perps (HIP-3)': 'US stocks as INR contracts. Pending legal review.', 'Multi-asset scope': 'Stocks, indices, metals and crypto in one account.', 'LI.FI bridge': 'Bridge crypto in from other chains.', 'Whale tracker': 'Watch top wallets and get alerts when they trade.',
};
const EXTRAS = ['brief', 'ask', 'nl', 'habits', 'scenarios', 'ideas', 'money', 'hold', 'risks', 'compliance', 'share', 'referral', 'practice', 'events-r', 'league'];
// Features-page entries: guide rows, the guide's own notes, and the rest of the prototype
function fmEntries() {
  const out = GUIDE.map((g, i) => ({ id: 'g' + i, grp: ST[g.st][0], badge: ST[g.st], t: g.t, show: g.show, w: g.d, note: g.note }));
  ['conventions', 'questions', 'merged'].forEach(k => out.push({ id: 'a:' + k, grp: 'About the guide', t: CARDS[k].t, show: k }));
  EXTRAS.forEach(k => out.push({ id: 'x:' + k, grp: 'Also in this prototype', t: CARDS[k].t, show: k, w: CARDS[k].w }));
  return out;
}
const FXQ = { q: '' };
if (!S.fx) S.fx = {};
const ACC_ORDER = ['onb', 'deposit', 'money', 'hold', 'risks', 'compliance', 'share', 'referral', 'practice', 'events-r', 'league'];
const pageCards = g => { const ks = Object.keys(CARDS).filter(k => FXPAGES[CARDS[k].v] === g); return g === 'account' ? ks.sort((a, b) => ACC_ORDER.indexOf(a) - ACC_ORDER.indexOf(b)) : ks; };
function fxCurrent(g) {
  if (g === 'overview') { const list = fmEntries(); return list.find(e => e.id === S.fx.overview) || list[0]; }
  const keys = pageCards(g); const k = keys.includes(S.fx[g]) ? S.fx[g] : keys.find(k => CARDS[k].v === S.view) || keys[0];
  return { id: k, t: CARDS[k].t, show: k, w: CARDS[k].w };
}
function buildFx() {
  Object.keys(FXPAGES).forEach(v => {
    const sec = $('#view-' + v); const pool = document.createElement('div'); pool.className = 'fpool'; pool.hidden = true;
    $$('[data-f]', sec).forEach(c => { c._home = pool; pool.append(c); });
    sec.innerHTML = `<div class="fx"><aside class="fnav" aria-label="${GROUP_T[FXPAGES[v]][0]} features"></aside><div class="fmain"><div class="fhead"></div><div class="fwrite"></div><div class="fstage"></div><div class="fpager"></div></div></div>`;
    sec.append(pool);
  });
}
function clearStage(sec) {
  const st = $('.fstage', sec); if (!st) return;
  $$(':scope > [data-f]', st).forEach(c => { if (c._ph) { c._ph.replaceWith(c); c._ph = null; } else c._home.append(c); });
  st.innerHTML = ''; st.className = 'fstage'; st.style.gridTemplateAreas = ''; st.style.gridTemplateRows = '';
}
function fxNavHTML(g, cur) {
  const [title, sub] = GROUP_T[g];
  let items;
  if (g === 'overview') {
    const q = FXQ.q.toLowerCase(); const list = fmEntries().filter(e => !q || (e.t + ' ' + (e.w || '')).toLowerCase().includes(q));
    const grps = [...new Set(list.map(e => e.grp))];
    items = `<input class="input fnav__q" id="fxQ" placeholder="Filter ${GUIDE.length} features…" value="${esc(FXQ.q)}" aria-label="Filter features">` + grps.map(gr => `<div class="fnav__grp">${esc(gr)} <span>${list.filter(e => e.grp === gr).length}</span></div>` + list.filter(e => e.grp === gr).map(e => `<button type="button" class="fnav__it" data-fx="${e.id}" aria-current="${e.id === cur.id}">${esc(e.t)}</button>`).join('')).join('') || '<div class="muted" style="padding:8px;font-size:13px">No match.</div>';
  } else {
    const views = [...new Set(pageCards(g).map(k => CARDS[k].v))];
    items = views.map(vw => `${views.length > 1 ? `<div class="fnav__grp">${{ trust: 'Wallet', onboard: 'Start here', rewards: 'Rewards' }[vw]}</div>` : ''}` + pageCards(g).filter(k => CARDS[k].v === vw).map(k => `<button type="button" class="fnav__it" data-fx="${k}" aria-current="${k === cur.id}">${esc(CARDS[k].t)}</button>`).join('')).join('');
  }
  return `<div class="fnav__hd"><b>${title}</b><span>${sub}</span></div>${items}`;
}
function showFx(view, id) {
  const g = FXPAGES[view]; if (!g) return;
  if (id) S.fx[g] = id;
  const cur = fxCurrent(g); S.fx[g] = cur.id; save();
  if (g === 'account' && CARDS[cur.show] && CARDS[cur.show].v !== view) return go(CARDS[cur.show].v);
  const sec = $('#view-' + view); clearStage(sec);
  const nav = $('.fnav', sec); const keepScroll = nav.scrollTop; nav.innerHTML = fxNavHTML(g, cur); nav.scrollTop = keepScroll;
  const cs = CARDS[cur.show]; const st = $('.fstage', sec);
  if (cs.panels) {
    $('#proGrid').innerHTML = '';
    cs.on && cs.on(); PT.sym = S.sym;
    st.className = 'fstage fstage--panels'; st.style.setProperty('--grid', cs.grid); st.style.setProperty('--h', (cs.h || 520) + 'px');
    st.style.gridTemplateAreas = cs.areas || ''; st.style.gridTemplateRows = cs.rows || '';
    st.innerHTML = cs.panels.map(id => `<section class="card panel panel--stage" data-panel="${id}"${cs.areas ? ` style="grid-area:${id}"` : ''}><div class="card__hd"><div class="row"><h3>${PANEL_T[id]}</h3>${panelHd(id)}</div></div><div class="card__bd">${panelBody(id)}</div></section>`).join('');
    const cv = $('#proChart'); if (cv) attachChart(cv, () => ({ sym: S.sym, range: S.range, lines: [...positionLines(S.sym, true), ...ghostLines()], markers: newsMarkers(S.sym), fitAll: true, onClick: price => chartOrder(price) }));
    bindTicket(); bindMulti(); tickPro(true);
  } else if (cs.custom) { st.innerHTML = cs.custom(); }
  else {
    const els = $$(`[data-f="${cur.show}"]`); if (cs.cols && els.length > 1) st.className = 'fstage fstage--cols';
    els.forEach(e => { if (!e._home && !e._ph) { e._ph = document.createComment('fx'); e.replaceWith(e._ph); } st.append(e); });
    renderFor(cs.v, true);
  }
  // header, write-up, pager
  const where = cs.v === 'trade-simple' ? ['Trade', 'trade:simple'] : cs.panels ? ['Pro terminal', 'trade:pro'] : cs.v !== 'overview' && g === 'overview' ? [GROUP_T[FXPAGES[cs.v]][0], 'fx:' + cur.show] : null;
  $('.fhead', sec).innerHTML = `<h1>${esc(cur.t)}</h1>`;
  const sum = (cur.grp && GUIDE_SHORT[cur.t]) || SHORT[cur.show] || ''; const how = cur.show === 'soon' || cur.show === 'na' ? '' : cs.how;
  $('.fwrite', sec).innerHTML = `<p class="fsum">${esc(sum)}</p>${how ? `<p class="ftry"><b>Try:</b> ${esc(how)}</p>` : ''}
    <div class="row frow" style="flex-wrap:wrap">${cs.act ? `<button type="button" class="btn btn--sm" data-fxact="${cs.act[1]}">${cs.act[0]}</button>` : ''}${where ? `<button type="button" class="btn btn--secondary btn--sm" data-fxopen="${where[1]}">Open in ${where[0]} →</button>` : ''}</div>`;
  const list = g === 'overview' ? fmEntries() : pageCards(g).map(k => ({ id: k, t: CARDS[k].t })); const i = list.findIndex(e => e.id === cur.id);
  const prev = list[(i - 1 + list.length) % list.length], next = list[(i + 1) % list.length];
  $('.fpager', sec).innerHTML = `<button type="button" class="btn btn--ghost btn--sm" data-fx="${prev.id}">← ${esc(prev.t)}</button><span class="muted" style="font-size:12px">${i + 1} of ${list.length}</span><button type="button" class="btn btn--ghost btn--sm" data-fx="${next.id}">${esc(next.t)} →</button>`;
}
function renderFor(v, full) {
  switch (v) {
    case 'portfolio': return renderPortfolio(full);
    case 'automate': return renderAutomate(full);
    case 'ai': return renderAI(full);
    case 'radar': return renderRadar(full);
    case 'whales': renderWhales(full); if ($('#thesisFeed') && !$('#thesisFeed').children.length) $('#thesisFeed').innerHTML = thesisHTML(); return;
    case 'trust': return renderTrust(full);
    case 'onboard': return full ? renderOnb() : ($('#onbTimer') && ($('#onbTimer').innerHTML = `<span class="timer">${elapsed()}</span>`));
    case 'rewards': return renderRewards(full);
    case 'trade': return tickPro(full);
    case 'trade-simple': return renderSimple(full);
    case 'overview': { const c = fxCurrent('overview'); if (c.show === 'markets' && !full) { const st = $('#view-overview .fstage'); if (st) st.innerHTML = marketsCard(); } return; }
  }
}
function renderFxTick() {
  const g = FXPAGES[S.view]; if (!g) return; const cs = CARDS[fxCurrent(g).show];
  if (cs.panels) return tickPro(false);
  if (ticks % 2 === 0) renderFor(cs.v, false);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-fx]'); if (b) { showFx(S.view, b.dataset.fx); const sec = $('#view-' + S.view); const st = $('.fmain', sec); if (st && st.getBoundingClientRect().top < 0) st.scrollIntoView({ block: 'start' }); }
  const o = e.target.closest('[data-fxopen]'); if (o) { const [a, b2] = o.dataset.fxopen.split(':'); if (a === 'fx') { const v = CARDS[b2].v; S.fx[FXPAGES[v]] = b2; go(v); } else go(a, b2); }
  const a = e.target.closest('[data-fxact]'); if (a) {
    if (a.dataset.fxact === 'sample') { const m = MAP[S.sym]; const p = openPos({ sym: S.sym, dir: 1, amt: 2000, lev: 3, slPx: m.px * (1 - m.vol), tpPx: m.px * (1 + m.vol * 2), src: 'manual' }); if (p) toast(`Sample trade: long ${m.s} ₹6,000.00 at 3x. Click ✎ to edit TP or SL.`, { tone: 'green' }); showFx(S.view); }
    if (a.dataset.fxact === 'pulse') fmGo('pro:pulse');
    if (a.dataset.fxact === 'pro') go('trade', 'pro');
  }
  if (e.target.closest('.fstage [data-ptab]') || e.target.closest('.fstage [data-cancel-ord]') || e.target.closest('.fstage [data-cancel-algo]')) {
    const pt = e.target.closest('[data-ptab]'); if (pt) { PTAB = pt.dataset.ptab; $$('#posTabs [data-ptab]').forEach(x => x.setAttribute('aria-pressed', String(x === pt))); ['pos', 'ord', 'algo'].forEach(t => { $({ pos: '#posPro', ord: '#ordPro', algo: '#algoList' }[t]).hidden = t !== PTAB; }); }
    const c = e.target.closest('[data-cancel-ord]'); if (c) { S.pending = S.pending.filter(x => x.id !== c.dataset.cancelOrd); save(); showFx(S.view); }
    const ca = e.target.closest('[data-cancel-algo]'); if (ca) { const al = S.algos.find(x => x.id === ca.dataset.cancelAlgo); if (al) al.status = 'cancelled'; save(); }
  }
});
document.addEventListener('input', e => { if (e.target.id === 'fxQ') { FXQ.q = e.target.value; const nav = $('#view-overview .fnav'); nav.innerHTML = fxNavHTML('overview', fxCurrent('overview')); const q = $('#fxQ'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); } });
document.addEventListener('keydown', e => {
  if (!e.target.closest || !e.target.closest('.fnav') || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
  const its = $$('.fnav__it', e.target.closest('.fnav')); const i = its.findIndex(x => x.getAttribute('aria-current') === 'true');
  const n = its[clamp(i + (e.key === 'ArrowDown' ? 1 : -1), 0, its.length - 1)]; if (n) { e.preventDefault(); n.click(); const m = $(`.fnav__it[data-fx="${n.dataset.fx}"]`, $('#view-' + S.view)); m && m.focus(); }
});
// purpose-built cards for guide rows that are about the system rather than one screen
function dsCard() {
  const sw = [['--fg', 'Ink'], ['--gray-900', 'Muted'], ['--gray-400', 'Border'], ['--bg-2', 'Surface'], ['--blue', 'Blue'], ['--green', 'Up'], ['--red', 'Down'], ['--amber', 'Amber'], ['--purple', 'Purple']];
  const sec = (title, sub, body) => `<section class="ds__sec"><div class="ds__hd"><h3>${title}</h3><p>${sub}</p></div>${body}</section>`;
  return `<div class="card ds">
    ${sec('Colour', 'Tokens switch with light and dark themes. Green and red only mean up and down.', `<div class="swatches">${sw.map(([v, n]) => `<div class="swatch"><i style="background:var(${v})"></i><b>${n}</b><code>${v}</code></div>`).join('')}</div>`)}
    ${sec('Type', 'One sans for interface text, one mono for every number so columns line up.', `<div class="ds__type"><div style="font-size:36px;line-height:42px;font-weight:600;letter-spacing:-1.4px">Trade the world.</div><div style="font-size:20px;line-height:28px;letter-spacing:-.3px">From India, in rupees.</div><div style="font-size:14px" class="muted">Body text at 14px with a 20px line height.</div><div class="num" style="font-size:16px">₹79,50,000 · +1.24% · 0.0012%/h</div></div>`)}
    ${sec('Numbers', 'Indian grouping everywhere; amounts to 2 decimals, prices to 5 significant figures.', `<div class="ds__nums">${[1234.5, 123456.78, 12345678.9, 1234567890].map(n => `<div><span class="muted num">${n}</span><b class="num">${rs(n)}</b></div>`).join('')}</div>`)}
    ${sec('Elevation', 'Three levels: flat for content, raised for cards, floating for menus and toasts.', `<div class="ds__elev"><div style="box-shadow:var(--shadow-border)"><b>Flat</b><span>1px border</span></div><div style="box-shadow:var(--shadow-md)"><b>Raised</b><span>Cards</span></div><div style="box-shadow:var(--shadow-lg)"><b>Floating</b><span>Menus, toasts</span></div></div>`)}
    ${sec('Components', 'Buttons, badges, switches and keys used across every screen.', `<div class="ds__comp"><button class="btn">Primary</button><button class="btn btn--secondary">Secondary</button><button class="btn btn--green">Buy</button><button class="btn btn--danger">Sell</button><span class="badge badge--green">Bullish</span><span class="badge badge--red">Bearish</span><span class="badge badge--amber">Legal review</span><span class="lev-glass">5x</span><kbd>/</kbd><span class="switch"><input type="checkbox" checked aria-label="Example switch"><span></span></span></div>`)}
  </div>`;
}
function soonCard() {
  return `<div class="card soon"><div class="soon__ic" aria-hidden="true">◷</div><span class="badge badge--blue">Coming soon</span><h3>We’re building this next</h3><p>This feature isn’t available in the prototype yet. The write-up below describes what it will do.</p></div>`;
}
function fontsCard() {
  const font = document.documentElement.dataset.font || 'geist';
  return `<div class="card"><div class="card__bd stack stack--lg"><div class="seg" style="flex-wrap:wrap">${FONTS.map(([k, n]) => `<button type="button" data-font-set="${k}" aria-pressed="${font === k}">${n}</button>`).join('')}</div>
    <div class="font-sample" style="font-size:28px;letter-spacing:-.8px">Trade the world. From India.<span class="num">₹79,50,000 · +1.24% · funding +0.0012%/h</span></div>
    <div class="grid g-3">${FONTS.map(([k, n, d]) => `<div class="card" style="padding:14px"><div class="label">${d}</div><div style="font-family:${k === 'geist' ? 'Geist' : k === 'brand' ? '"Space Grotesk"' : 'Inter'};font-size:18px;font-weight:600">${n.split(' + ')[0]}</div><div style="font-family:${k === 'geist' ? '"Geist Mono"' : k === 'brand' ? '"JetBrains Mono"' : '"IBM Plex Mono"'};font-size:13px">₹1,00,000.00</div></div>`).join('')}</div></div></div>`;
}
function marketsCard() {
  const rows = MK.map(m => `<tr><td><span class="row">${logoHTML(m)}<b>${m.n}</b> <span class="muted">${m.s}</span></span></td><td>${m.k}</td><td>${m.k === 'Crypto' ? 'Perpetual + spot' : 'Perpetual'}</td><td class="num">${fpx(m.px)}</td><td class="num ${cls(chg(m))}">${pct(chg(m), 2)}</td><td>${m.k === 'US stock' ? '<span class="badge badge--amber">Legal review</span>' : m.k === 'Index' ? '<span class="badge badge--amber">Legal review</span>' : '<span class="badge badge--green">Available</span>'}</td></tr>`).join('');
  return `<div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>Market</th><th>Class</th><th>Products</th><th class="num">Price</th><th class="num">Today</th><th>Status</th></tr></thead><tbody>${rows}<tr><td><b>FX</b> <span class="muted">USD/INR and others</span></td><td>FX</td><td>—</td><td class="num">—</td><td class="num">—</td><td><span class="badge">Not built yet</span></td></tr></tbody></table></div></div>`;
}
function conventionsHTML() {
  return [['The order entry flow always shows the limit-price input, mark price, liquidation price and potential P&L, without digging.', 'Applied: the order ticket shows all four at all times.'], ['Numbers round to 2 decimals, except market prices, which follow Hyperliquid’s decimal convention per asset.', 'Applied: amounts to 2 decimals; prices to 5 significant figures.'], ['Indian number grouping (lakh/crore) everywhere amounts appear.', 'Applied: ₹1,00,000 and ₹79,50,000.'], ['All charting goes through the vendored TradingView library; no second charting system.', 'Production rule. This prototype uses a canvas stand-in because TradingView is licensed.']]
    .map(([r, a]) => `<div class="check"><span class="check__i">✓</span><div><div>${r}</div><div class="muted" style="font-size:12px">${a}</div></div></div>`).join('');
}
function questionsHTML() {
  return `<div class="q"><b>Whale/copy trading:</b> fork Reflex’s backend as-is, or rebuild on Hydromancer data from day one? <button type="button" class="tip" data-fx="g16">See the whale tracker</button></div>
    <div class="q"><b>Which Hydromancer-powered feature ships first?</b> The tax engine is ranked #1. <button type="button" class="tip" data-fx="g26">See the tax engine</button></div>
    <div class="q"><b>Fonts:</b> adopt the brand kit or keep what shipped? <button type="button" class="tip" data-fx="g25">Compare them live</button></div>
    <div class="q"><b>Does the social thesis feed fit v1, or is it post-launch?</b> <button type="button" class="tip" data-fx="g38">See the preview</button></div>`;
}
function mergedHTML() {
  return `<ul class="digest">${['Karan’s “conditional orders / trigger on TA, headline, cross-asset” and “advanced orders” → the two Reflex port rows.', '“Copy trading via Hydromancer” + Hydromancer #3 and #8 + Reflex whale-tracker extensions → one copy/counter-trading row.', '“AI analysis of similar headlines” + “AI analysis of similar setups” + Reflex News Time Machine → historical analogue AI.', '“Orderbook/tape visualisations” + Reflex Market Structure “Core 6” → market pressure visualisations.', '“Price/volume/volatility alerts” + Hydromancer #9 + Reflex richer alerts → programmable alerts.', '“News summary/analysis” + Reflex AI Briefing Digest → AI news digest.', 'Reflex Speed Loop + Source Alpha Tracking → the auto trade journal’s analytics.', 'Reflex News Hot Zones + news archive with price overlay → news-on-chart.'].map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
}

function renderOverview() { showFx("overview"); }
/* ------------------------------------------------------------------ render + loop */
function renderView(full) {
  renderHeader();
  switch (S.view) {
    case 'overview': if (full) showFx('overview'); break;
    case 'onboard': renderOnb(); break;
    case 'trade': if (S.level === 'pro') { if (full && !$('#proGrid').children.length) buildPro(); else tickPro(full); } else renderSimple(full); break;
    case 'portfolio': renderPortfolio(full); break;
    case 'automate': renderAutomate(full); break;
    case 'ai': renderAI(full); break;
    case 'radar': renderRadar(full); break;
    case 'whales': renderFor('whales', full); break;
    case 'rewards': renderRewards(full); break;
    case 'trust': renderTrust(full); break;
  }
}
let ticks = 0;
function tick() {
  ticks++;
  MK.forEach(m => { const p = m.hist[m.hist.length - 1] * (1 + gauss() * TICK_SIG(m)); m.hist.push(p); if (m.hist.length > 1800) m.hist.shift(); m.px = p; });
  tickFunding(); checkPositions(); checkPending(); tickAlgos(); checkAlerts(); maybeNews(); tickWhales(); tickRadar(); evalRules();
  MK.forEach(m => { m.volx = Math.max(0.3, m.volx * 0.92 + 0.08 + (Math.random() < 0.006 ? 2 + Math.random() * 3 : 0)); });
  const v = mine(S.closed).filter(c => !c.sample && now() - c.closedAt < 86400e3).reduce((a, c) => a + c.pnl, 0) + mine(S.positions).reduce((a, p) => a + netPnl(p), 0);
  pnlSeries.push(v); if (pnlSeries.length > 900) pnlSeries.shift();
  MK.forEach(m => { const a = pnlSym[m.s] || (pnlSym[m.s] = []); a.push(mine(S.closed).filter(c => !c.sample && c.sym === m.s && now() - c.closedAt < 86400e3).reduce((x, c) => x + c.pnl, 0) + mine(S.positions).filter(q => q.sym === m.s).reduce((x, q) => x + netPnl(q), 0)); if (a.length > 900) a.shift(); });
  if (S.view === 'rewards') tickCountdowns();
  if (document.hidden) return;
  if (S.view === 'onboard') { $('#onbTimer').innerHTML = `<span class="timer">${elapsed()}</span>`; if (O.step === 3 && ticks % 2 === 0) { /* live price */ const el = $('#onbCard .muted.num'); if (el) el.innerHTML = `${fpx(MAP.BTC.px)} · <span class="${cls(chg(MAP.BTC))}">${pct(chg(MAP.BTC), 2)} today</span>`; } renderHeader(); return; }
  if (S.view === 'rewards' && ticks % 5) { renderHeader(); return; }
  if ((S.view === 'trust' || S.view === 'portfolio' || S.view === 'automate' || S.view === 'radar') && ticks % 2) { renderHeader(); return; }
  if (S.view === 'whales' && ticks % 3) { renderHeader(); return; }
  if (S.view === 'overview') { renderHeader(); renderFxTick(); return; }
  renderView(false);
  if (ticks % 10 === 0) save();
}

/* init */
const params = new URLSearchParams(location.search);
if (params.get('ref')) toast(`Invited with code ${esc(params.get('ref'))}. You’ll both get ₹100 after your first real trade.`, { tone: 'green', ms: 9000 });
if (S.theme) document.documentElement.dataset.theme = S.theme;
$$('[data-money]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.money === S.money)));
$$('[data-level]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.level === S.level)));
$('#simple').hidden = S.level !== 'simple'; $('#pro').hidden = S.level !== 'pro'; document.body.classList.toggle('is-pro', S.level === 'pro');
FM.sl = defSL(S.sym, FM.amt, FM.lev);
buildFx();
const hv = location.hash.slice(1);
go(VIEWS.includes(hv) ? hv : (VIEWS.includes(S.view) ? S.view : 'onboard'));
if (S.level === 'pro') setLevel('pro');
addEventListener('resize', () => { fitPro(); drawChart($('#pfChart')); $$('[data-mcv]').forEach(drawChart); drawChart($('#sChart')); drawChart($('#proChart')); drawChart($('#pnlChart')); });
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (VIEWS.includes(h) && h !== S.view) go(h); });
$('#resetAll').onclick = () => modal(`<div class="modal__bd"><h2>Reset demo data?</h2><p class="muted">Clears trades, balances, alerts, layouts and onboarding in this browser.</p></div><div class="modal__ft"><button class="btn btn--secondary" data-close>Cancel</button><button class="btn btn--danger" id="mReset">Reset</button></div>`, b => { $('#mReset', b).onclick = () => { localStorage.removeItem(KEY); location.reload(); }; });
setInterval(tick, 1000);
})();
