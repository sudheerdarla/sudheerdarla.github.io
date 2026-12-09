/* BharatLiquid app prototype (wapp00). Everything is simulated in the browser and saved to localStorage. */
(() => {
'use strict';

/* ------------------------------------------------------------------ utils */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const F0 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const F2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rs = n => (n < 0 ? '−' : '') + '₹' + F0.format(Math.abs(Math.round(n)));
const srs = n => (n >= 0 ? '+' : '−') + '₹' + F0.format(Math.abs(Math.round(n)));
const pct = (n, d = 1) => (n >= 0 ? '+' : '−') + Math.abs(n).toFixed(d) + '%';
const fpx = n => (n >= 1000 ? '₹' + F0.format(n) : '₹' + F2.format(n));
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
  { s: 'ETH', n: 'Ethereum', px: 295000, vol: .04, logo: 'ethereum.png', y: 3.1, today: 2.2, k: 'Crypto', al: ['eth', 'ethereum', 'ether'] },
  { s: 'SOL', n: 'Solana', px: 15200, vol: .05, logo: 'solana.svg', y: -2.2, today: -1.6, k: 'Crypto', al: ['sol', 'solana'] },
  { s: 'NVDA', n: 'NVIDIA', px: 15840, vol: .03, logo: 'nvidia.svg', y: 6.1, today: 1.4, k: 'US stock', al: ['nvda', 'nvidia'] },
  { s: 'TSLA', n: 'Tesla', px: 29900, vol: .04, y: -2.6, today: -3.8, k: 'US stock', al: ['tsla', 'tesla'] },
  { s: 'AAPL', n: 'Apple', px: 19650, vol: .015, logo: 'apple.svg', y: -0.8, today: 0.5, k: 'US stock', al: ['aapl', 'apple'] },
  { s: 'US100', n: 'US Tech 100', px: 2015000, vol: .012, y: 1.1, today: 0.7, k: 'Index', al: ['us100', 'us tech', 'nasdaq', 'tech 100'] },
  { s: 'US500', n: 'US 500', px: 578000, vol: .009, y: 0.6, today: 0.4, k: 'Index', al: ['us500', 'us 500', 's&p', 'spx'] },
  { s: 'GOLD', n: 'Gold', px: 7850, vol: .01, y: 0.6, today: 0.9, k: 'Commodity', unit: 'per gram', al: ['gold', 'xau'] },
  { s: 'SILVER', n: 'Silver', px: 96.4, vol: .018, y: 1.2, today: -0.4, k: 'Commodity', unit: 'per gram', al: ['silver', 'xag'] },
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
const logoHTML = (m, lg) => `<span class="logo${lg ? ' logo--lg' : ''}" aria-hidden="true">${m.logo ? `<img src="../assets/logos/${m.logo}" alt="">` : esc(m.s.slice(0, 2))}</span>`;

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

/* ------------------------------------------------------------------ features (overview) */
const GROUPS = ['Basics', 'Newbie app', 'Pro terminal', 'AI', 'Growth'];
const FEATURES = [
  [1, 'UPI onboarding in about a minute', 'Basics', 'Users', 'Sign up, KYC, add ₹ via UPI and make a first trade in one flow.', 'Ravi scans his PAN, pays ₹500 through PhonePe, and is trading within a few minutes.', '', 'onboard'],
  [2, 'Fees shown before every trade', 'Basics', 'Churn', 'Show the full cost before the user confirms.', 'Trade ₹1,00,000 of BTC → fee ₹110 + GST ₹19.80 → a 0.13% move to break even.', '', 'trade'],
  [3, 'Compliance you can see', 'Basics', 'Users', 'A trust badge, a ready-made tax report and a clear answer to “where is my money?”', 'In March, Ravi taps “Download tax report” and sends the PDF to his CA.', '', 'trust'],
  [4, 'Simple mode / Pro mode switch', 'Newbie app', 'Users + Churn', 'One app with two levels of detail.', 'A new user sees “Up or Down?”. Six months later they turn on Pro and get the order book.', '', 'trade:pro'],
  [5, '“Up or Down” trade card', 'Newbie app', 'Users', 'Choose a market, a direction and an amount in ₹, and see your worst-case loss in ₹.', 'NVIDIA goes up ▲ · ₹1,000 · If it drops 10%, you lose ₹100.', '', 'trade'],
  [6, 'Safety on by default', 'Newbie app', 'Churn', 'Stop-loss on automatically, low starting multiplier, auto-close price explained in rupees.', '“We’ll close this trade if you’re down ₹300. Change it?”', '', 'trade'],
  [7, 'Practice mode (play money)', 'Newbie app', 'Users + Churn', 'Paper trading with virtual ₹, linked to Liquid Run.', '₹1,00,000 play money, a week of trades, and a “Ready for real” badge.', '', 'rewards'],
  [8, '“What this means” tips', 'Newbie app', 'Churn', 'Short explainers beside numbers and charts.', '“Funding rate: a small fee paid every hour to keep this trade open.”', '', 'trade'],
  [9, 'Alerts on WhatsApp / Telegram', 'Newbie app', 'Churn', 'Price and news alerts that arrive with the app closed.', '“Tesla is down 4% — your stop-loss is 1% away.”', '', 'trust'],
  [10, 'Keyboard shortcuts & command bar', 'Pro terminal', 'Users', 'Every screen on one key; type commands.', 'Press /, type “NVDA buy 2000”, hit Enter.', '', 'cmd'],
  [11, 'Saved layouts', 'Pro terminal', 'Churn', 'Drag and resize panels, save setups.', 'A “US open 7 PM” layout with chart, order book and news.', '', 'trade:pro'],
  [12, 'Trade from the chart, live P&L', 'Pro terminal', 'Churn', 'Drag SL/TP lines on the chart; a P&L line for the day.', 'Drag the red SL line down and the order updates instantly.', '', 'trade:pro'],
  [13, 'Advanced orders', 'Pro terminal', 'Users', 'TWAP, Limit Chase and Scale orders.', '“Buy ₹5 lakh of Gold over 30 minutes.”', '', 'trade:pro'],
  [14, 'Close all / Cancel all', 'Pro terminal', 'Churn', 'One panic button for volatile moments.', 'Bad news hits; one click exits every position.', '', 'trade:pro'],
  [15, 'Ranked news feed', 'Pro terminal', 'Churn', 'Red for market-moving, amber for notable, green for context.', 'A red “Fed rate decision” headline shows first.', '', 'trade:pro'],
  [16, 'AI pre-trade check', 'AI', 'Churn', 'Before confirming, the risk in plain words.', '“You’re using 20x. A 5% drop wipes this trade out. NVIDIA moved 6% yesterday. Lower to 5x?”', '', 'trade'],
  [17, 'Overnight brief', 'AI', 'Churn', 'Indian users wake up to US moves they slept through.', '8 AM: “3 things that moved your watchlist while you slept.”', '', 'ai'],
  [18, 'Ask AI about any chart', 'AI', 'Users + Churn', 'A chat box that knows what’s on your screen.', '“Why did Tesla fall today?” → two lines with a source.', '', 'ai'],
  [19, 'AI trade journal', 'AI', 'Churn', 'A weekly review of your own habits.', '“You lose money on 70% of trades opened after midnight. Set a night limit?”', '', 'ai'],
  [20, 'Typed orders in plain language', 'AI', 'Users', 'Type it, confirm it.', '“Buy ₹2,000 of Gold if it drops 2%.”', '', 'ai'],
  [21, 'AI market scenarios', 'AI', 'Users', '“What could happen”, not tips.', '“If NVIDIA earnings beat: typical move ±8%.”', '', 'ai'],
  [22, 'Shareable P&L cards', 'Growth', 'Users', 'A good-looking card for WhatsApp or Instagram with a referral code.', '“+₹1,240 on Gold today 🟢”', '', 'rewards'],
  [23, 'Referrals paid in ₹', 'Growth', 'Users', 'Both sides get trading credit.', '“You both get ₹100 after their first trade.”', '', 'rewards'],
  [24, 'Event cards', 'Growth', 'Churn', 'Build around moments.', '“NVIDIA earnings tonight 2:30 AM IST: pick your side.”', '', 'rewards'],
  [25, 'Leagues with play money', 'Growth', 'Users + Churn', 'Weekly leaderboards built on Liquid Run.', '“New Year Trading League: top 10 share ₹5,000.”', '', 'rewards'],
  [26, 'INR withdrawals you can track', 'Basics', 'Churn', 'Withdraw to your KYC-verified bank and watch it go from requested to paid, with the bank reference.', 'Ravi withdraws ₹5,000 and sees “Paid · UTR 4281…” in minutes.', '', 'trust'],
  [27, 'Execution details on every fill', 'Pro terminal', 'Users + Churn', 'Fill price, reference price, fee, GST, funding and TDS for every trade.', 'Tap “Details” on a BTC trade to see the fill price, the 5.5 bp fee, GST and funding in ₹.', '', 'trade:pro'],
].map(([n, title, group, tag, desc, ex, ref, go]) => ({ n, title, group, tag, desc, ex, ref, go, first: [1, 3, 4, 5, 6, 7, 16, 22, 26].includes(n) }));

/* ------------------------------------------------------------------ state */
const KEY = 'blw00';
const PRESETS_NAMES = ['US open 7 PM', 'Scalper', 'Volatility'];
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
    out.push({ id: uid(), sym: m.s, dir, amt, lev, entry, exit, opened, closedAt: opened + (20 + i * 13 % 300) * 60e3, gross, fees, pnl: gross - fees, money: 'practice', sample: true, reason: lose && i % 4 === 0 ? 'Stop-loss hit' : 'Closed' });
  }
  return out;
}
const DEF = () => ({
  v: 1, money: 'practice', level: 'simple', view: 'overview', sym: 'BTC', range: 300,
  bal: { practice: 100000, real: 0 }, positions: [], closed: sampleHistory(), pending: [], algos: [],
  alerts: [], phone: [], user: null, ref: { code: 'BL' + Math.random().toString(36).slice(2, 7).toUpperCase(), inv: 0, tr: 0 },
  layout: 'US open 7 PM', layouts: {}, cur: null, nightLimit: false, lrBonus: false, ready: false, theme: null,
});
let S;
try { S = Object.assign(DEF(), JSON.parse(localStorage.getItem(KEY) || 'null') || {}); } catch (e) { S = DEF(); }
if (!MAP[S.sym]) S.sym = 'BTC';
if (!S.withdrawals) S.withdrawals = [];
if (S.layoutV !== 3) { S.layoutV = 3; S.cur = null; if (PRESETS_NAMES.indexOf(S.layout) < 0 && !S.layouts[S.layout]) S.layout = 'US open 7 PM'; }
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
    toast(money === 'real' ? `Not enough balance. Add money via UPI first.` : `Not enough play money for this trade.`, { tone: 'red', action: money === 'real' ? ['Add money', () => go('onboard')] : null });
    return null;
  }
  S.bal[money] -= amt + f.open;
  const entry = o.entry || m.px;
  const p = { id: uid(), sym: o.sym, dir: prod === 'spot' ? 1 : o.dir, prod, amt, lev, entry, opened: now(), money, feesPaid: f.open, gstPaid: f.open - f.open / (1 + GST), src: o.src || 'manual' };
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
  const tds = p.prod === 'spot' ? sale * TDS_SPOT : 0;
  S.bal[p.money] += Math.max(0, p.amt + gross - closeFee - tds);
  S.positions = S.positions.filter(q => q !== p);
  const c = { ...p, exit: x, closedAt: now(), gross, fees: p.feesPaid + closeFee, gst: (p.feesPaid + closeFee) * GST / (1 + GST), tds, pnl: gross - p.feesPaid - closeFee, reason };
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
    if (o.cond === 'le' ? x <= o.trig : x >= o.trig) {
      S.pending = S.pending.filter(q => q !== o);
      const p = openPos({ ...o, slLoss: o.slLoss ?? Math.round(o.amt * 0.3), src: o.src || 'order' });
      if (p) notify(`Order filled: ${o.dir > 0 ? 'Up' : 'Down'} ${MAP[o.sym].n} ${rs(o.amt)} at ${fpx(x)}.`, { tone: 'blue', ch: 'App' });
    }
  }
}

/* ------------------------------------------------------------------ AI pre-trade check (#16) */
function aiCheck({ sym, dir, amt, lev, slLoss, money = S.money }) {
  const m = MAP[sym]; const warns = []; let fix = null;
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
  if (S.view === 'trust') renderPhone();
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
const VIEWS = ['overview', 'onboard', 'trade', 'ai', 'rewards', 'trust'];
function go(v, sub) {
  if (!VIEWS.includes(v)) return;
  S.view = v; save(); document.body.dataset.view = v;
  $$('.tab').forEach(t => t.setAttribute('aria-selected', String(t.dataset.view === v)));
  VIEWS.forEach(x => { $('#view-' + x).hidden = x !== v; });
  if (sub === 'pro' || sub === 'simple') setLevel(sub);
  renderView(true);
  if (location.hash.slice(1) !== v) history.replaceState(null, '', '#' + v);
  scrollTo({ top: 0 });
}
$$('.tab').forEach(t => t.addEventListener('click', () => go(t.dataset.view)));
document.addEventListener('click', e => { const g = e.target.closest('[data-goto]'); if (g) { const [v, s] = g.dataset.goto.split(':'); if (v === 'cmd') openCmd(); else go(v, s); } });

function setMoney(m) {
  if (m === 'real' && !S.user) {
    modal(`<div class="modal__bd"><h2>Set up your real account first</h2><p class="muted">Takes about a minute: PAN, e-KYC and ₹ via UPI. Until then, keep going with play money.</p></div><div class="modal__ft"><button class="btn btn--secondary" data-close>Stay in practice</button><button class="btn" id="mGo">Get started</button></div>`, b => { $('#mGo', b).onclick = () => { closeModal(); go('onboard'); }; });
    return;
  }
  S.money = m; save();
  $$('[data-money]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.money === m)));
  $('#practiceBanner').hidden = m !== 'practice';
  renderView(true);
}
$$('[data-money]').forEach(b => b.addEventListener('click', () => setMoney(b.dataset.money)));
function renderHeader() {
  $('#hdrBalance').textContent = rs(S.bal[S.money]) + (S.money === 'practice' ? ' play' : '');
}
function setTheme(t) { S.theme = t; document.documentElement.dataset.theme = t; try { localStorage.setItem('blw-theme', t); } catch (e) {} save(); renderView(true); }
$('#themeBtn').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');

/* ------------------------------------------------------------------ OVERVIEW */
const OV = { group: 'All', tag: 'all', first: false };
function renderOverview() {
  const gf = $('#groupFilter');
  if (!gf.children.length) gf.innerHTML = ['All', ...GROUPS].map(g => `<button type="button" data-group="${g}" aria-pressed="${g === OV.group}">${g}</button>`).join('');
  $('#statAll').textContent = $('#featCount').textContent = FEATURES.length;
  $('#statUsers').textContent = FEATURES.filter(f => f.tag.includes('Users')).length;
  $('#statChurn').textContent = FEATURES.filter(f => f.tag.includes('Churn')).length;
  const list = FEATURES.filter(f => (OV.group === 'All' || f.group === OV.group) && (OV.tag === 'all' || f.tag.includes(OV.tag)) && (!OV.first || f.first));
  $('#featGrid').innerHTML = list.map(f => `
    <article class="card feat${f.first ? ' feat--first' : ''}">
      <div class="feat__top"><span class="feat__n">#${f.n}</span><span class="badge">${f.group}</span>${f.tag.split(' + ').map(t => `<span class="badge ${t === 'Users' ? 'badge--blue' : 'badge--purple'}">${t}</span>`).join('')}${f.first ? '<span class="badge badge--green">First release</span>' : ''}</div>
      <h4>${esc(f.title)}</h4><p>${esc(f.desc)}</p><blockquote>${esc(f.ex)}</blockquote>
      <div class="feat__ft"><span></span><button class="btn btn--secondary btn--sm" data-goto="${f.go}">Try it →</button></div>
    </article>`).join('') || '<div class="empty"><b>No features match</b>Try a different filter.</div>';
}
$('#groupFilter').addEventListener('click', e => { const b = e.target.closest('[data-group]'); if (!b) return; OV.group = b.dataset.group; $$('#groupFilter button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); renderOverview(); });
$('#tagFilter').addEventListener('click', e => { const b = e.target.closest('[data-tag]'); if (!b) return; OV.tag = b.dataset.tag; $$('#tagFilter button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); renderOverview(); });
$('#firstOnly').addEventListener('change', e => { OV.first = e.target.checked; renderOverview(); });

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
    const lc = { sl: C.dn, tp: C.up, entry: C.txt, liq: C.amber, order: C.blue }[l.kind] || C.txt;
    c.strokeStyle = lc; c.lineWidth = l.drag ? 1.5 : 1; c.setLineDash(l.kind === 'entry' ? [2, 3] : [6, 4]);
    c.beginPath(); c.moveTo(L, yy); c.lineTo(R, yy); c.stroke(); c.setLineDash([]);
    c.font = '500 11px Geist, system-ui, sans-serif'; const lbl = l.label + (l.drag ? '  ⇅' : ''); const w = c.measureText(lbl).width + 12;
    c.fillStyle = lc; c.beginPath(); c.roundRect ? c.roundRect(L + 6, yy - 9, w, 18, 4) : c.rect(L + 6, yy - 9, w, 18); c.fill();
    c.fillStyle = l.kind === 'entry' ? C.bg : '#fff'; c.fillText(lbl, L + 12, yy);
    c.font = '11px "Geist Mono", ui-monospace, monospace';
  });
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
  save();
  if (S.view === 'trade' && S.level === 'pro') { buildPro(); renderHeader(); } else renderView(true);
}
function mktListHTML() {
  const us = usSessionOpen();
  return MK.map(m => { const c = chg(m); return `<button type="button" class="mkt" data-sym="${m.s}" aria-pressed="${m.s === S.sym}">${logoHTML(m)}<span><span class="mkt__name">${m.n}</span>${isUS(m) ? ` <span class="badge ${us ? 'badge--green' : 'badge--outline'}" style="height:18px;font-size:11px">${us ? 'US open' : 'US closed'}</span>` : ''}<br><span class="mkt__sym">${m.s} · ${m.k === 'Crypto' ? 'Crypto · perp & spot' : m.k + ' perp'}${m.unit ? ' · ' + m.unit : ''}</span></span><svg class="mkt__spark" viewBox="0 0 64 24" aria-hidden="true">${spark(m)}</svg><span class="mkt__px"><span data-px="${m.s}">${fpx(m.px)}</span><br><span class="${cls(c)}" data-chg="${m.s}">${pct(c, 2)}</span></span></button>`; }).join('');
}
function spark(m) {
  const d = m.hist.slice(-120); const lo = Math.min(...d), hi = Math.max(...d);
  const pts = d.map((v, i) => `${(i / (d.length - 1) * 64).toFixed(1)},${(22 - (v - lo) / ((hi - lo) || 1) * 20).toFixed(1)}`).join(' ');
  return `<polyline fill="none" stroke="${d[d.length - 1] >= d[0] ? 'var(--green)' : 'var(--red)'}" stroke-width="1.5" points="${pts}"/>`;
}
document.addEventListener('click', e => { const b = e.target.closest('.mkt[data-sym]'); if (b) selectSym(b.dataset.sym); });

function renderSimple(full) {
  const m = MAP[S.sym]; const c = chg(m);
  $('#sName').textContent = m.n; $('#sPx').textContent = fpx(m.px) + (m.unit ? ' ' + m.unit : '');
  $('#sChg').textContent = pct(c, 2) + ' today'; $('#sChg').className = 'num ' + cls(c);
  if (full) {
    $('#sLogo').outerHTML = logoHTML(m, true).replace('class="logo', 'id="sLogo" class="logo');
    $('#mktList').innerHTML = mktListHTML();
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
    if (Math.random() < .2) $$('.mkt__spark').forEach((s, i) => { s.innerHTML = spark(MK[i]); });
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
    ${o.tpGain ? `<div class="kv"><dt>Take-profit</dt><dd>close at +${rs(o.tpGain)}</dd></div>` : ''}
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
  const ps = mine(S.positions);
  const key = ps.map(p => p.id).join() + pro + S.money;
  $('#posCountLbl') && !pro && ($('#posCountLbl').textContent = `· ${ps.length} open`);
  const today = mine(S.closed).filter(c => !c.sample && now() - c.closedAt < 86400e3).reduce((a, c) => a + c.pnl, 0) + ps.reduce((a, p) => a + pnlOf(p), 0);
  if (!pro && $('#dayPnl')) { $('#dayPnl').textContent = 'Today ' + srs(today); $('#dayPnl').className = 'num ' + cls(today); }
  if (el._key !== key) {
    el._key = key;
    const side = p => p.prod === 'spot' ? '<span class="badge badge--blue">Spot</span>' : `<span class="badge ${p.dir > 0 ? 'badge--green' : 'badge--red'}">${p.dir > 0 ? '▲ Up' : '▼ Down'}${pro ? ' ' + p.lev + 'x' : ''}</span>`;
    el.innerHTML = ps.length ? (pro
      ? `<table class="table table--compact"><thead><tr><th>Market</th><th>Side</th><th class="num">In</th><th class="num">Now</th><th class="num">Stop-loss</th><th class="num">${tip('pnl', 'P&amp;L')}</th><th></th></tr></thead><tbody>${ps.map(p => `<tr data-id="${p.id}"><td><b>${MAP[p.sym].s}</b></td><td>${side(p)}</td><td class="num">${rs(p.amt)}</td><td class="num" data-f="now" title="Entry ${fpx(p.entry)}"></td><td class="num" data-f="sl"></td><td class="num" data-f="pnl"></td><td><div class="row" style="justify-content:flex-end;gap:2px"><button class="btn btn--ghost btn--sm icon-btn" data-details="${p.id}" title="Execution details" aria-label="Execution details">ⓘ</button><button class="btn btn--secondary btn--sm icon-btn" data-close-pos="${p.id}" title="${p.prod === 'spot' ? 'Sell' : 'Close'} ${MAP[p.sym].s}" aria-label="${p.prod === 'spot' ? 'Sell' : 'Close'} ${MAP[p.sym].s}">✕</button></div></td></tr>`).join('')}</tbody></table>`
      : `<table class="table"><thead><tr><th>Market</th><th>Side</th><th class="num">In</th><th class="num">Entry</th><th class="num">Now</th><th class="num">Stop-loss</th><th class="num">${tip('pnl', 'P&amp;L')}</th><th></th></tr></thead><tbody>${ps.map(p => { const m = MAP[p.sym]; return `<tr data-id="${p.id}"><td><span class="row">${logoHTML(m)}${m.n}</span></td><td>${p.prod === 'spot' ? '<span class="badge badge--blue">Spot · owned</span>' : side(p)}</td><td class="num">${rs(p.amt)}</td><td class="num">${fpx(p.entry)}</td><td class="num" data-f="now"></td><td class="num" data-f="sl"></td><td class="num" data-f="pnl"></td><td><div class="row" style="justify-content:flex-end"><button class="btn btn--ghost btn--sm" data-details="${p.id}">Details</button><button class="btn btn--ghost btn--sm" data-share="${p.id}">Share</button><button class="btn btn--secondary btn--sm" data-close-pos="${p.id}">${p.prod === 'spot' ? 'Sell' : 'Close'}</button></div></td></tr>`; }).join('')}</tbody></table>`)
      : `<div class="empty"><b>No open trades</b>${S.money === 'practice' ? 'Practice with play money. Nothing here touches your real balance.' : 'Your first real trade will show up here.'}</div>`;
  }
  ps.forEach(p => {
    const tr = el.querySelector(`tr[data-id="${p.id}"]`); if (!tr) return; const pl = pnlOf(p);
    tr.querySelector('[data-f="now"]').textContent = fpx(MAP[p.sym].px);
    tr.querySelector('[data-f="sl"]').textContent = p.slPx ? (pro ? fpx(p.slPx) : `${fpx(p.slPx)} (−${rs(lossAt(p, p.slPx)).replace('−', '')})`) : 'Off';
    const pe = tr.querySelector('[data-f="pnl"]'); pe.textContent = pro ? srs(pl) : `${srs(pl)} (${pct(pl / p.amt * 100)})`; pe.title = pct(pl / p.amt * 100); pe.className = 'num ' + cls(pl);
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
  'US open 7 PM': [['chart', 6, 7], ['book', 3, 7], ['ticket', 3, 12], ['positions', 5, 5], ['news', 2, 5], ['pnl', 2, 5]],
  'Scalper': [['chart', 6, 8], ['book', 3, 12], ['ticket', 3, 12], ['positions', 6, 4]],
  'Volatility': [['chart', 6, 7], ['news', 3, 7], ['ticket', 3, 12], ['positions', 4, 5], ['pnl', 2, 5], ['book', 3, 5]],
};
let PTAB = 'pos';
const PANEL_T = { chart: 'Chart', ticket: 'Order ticket', book: 'Order book', news: 'News · ranked', positions: 'Positions', pnl: 'Today’s P&L', watch: 'Watchlist' };
const COLS = [2, 3, 4, 5, 6, 8, 9, 12], ROWS = [3, 4, 5, 6, 7, 8, 12];
const OLD = { s: 3, m: 4, h: 6, l: 8, xl: 12 };
const normLayout = L => L.filter(([id]) => PANEL_T[id]).map(([id, c, r]) => [id, typeof c === 'number' ? c : (OLD[c] || 4), r || (id === 'ticket' ? 12 : 6)]);
const PT = { sym: null, dir: 1, amt: 5000, lev: 3, type: 'Market', lim: 0, mins: 30, from: 0, to: 0, n: 5, sl: 0, tp: '' };
const pnlSeries = [];
let news = [];

function layouts() { return { ...PRESETS, ...S.layouts }; }
function curLayout() { if (!S.cur) S.cur = JSON.parse(JSON.stringify(layouts()[S.layout] || PRESETS['US open 7 PM'])); S.cur = normLayout(S.cur); return S.cur; }
function buildPro() {
  $('#layoutSel').innerHTML = Object.keys(layouts()).map(k => `<option ${k === S.layout ? 'selected' : ''}>${esc(k)}</option>`).join('');
  const missing = Object.keys(PANEL_T).filter(id => !curLayout().some(([x]) => x === id));
  let add = $('#addPanel');
  if (!add) { add = document.createElement('select'); add.id = 'addPanel'; add.className = 'select'; add.style.width = 'auto'; add.setAttribute('aria-label', 'Add panel'); $('#resetLayout').after(add); add.onchange = () => { if (add.value) { curLayout().push([add.value, 3, 5]); save(); buildPro(); } }; }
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
  const cv = $('#proChart'); if (cv) attachChart(cv, () => ({ sym: S.sym, range: S.range, lines: positionLines(S.sym, true), fitAll: true, onClick: price => chartOrder(price) }));
  const pc = $('#pnlChart'); if (pc) attachChart(pc, () => ({ sym: S.sym, series: pnlSeries.length > 1 ? pnlSeries : [0, 0], zero: true, fmt: v => srs(v), color: (pnlSeries[pnlSeries.length - 1] || 0) >= 0 ? 'up' : 'down' }));
  bindTicket(); fitPro(); tickPro(true);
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
  if (id === 'book') return `<span class="badge">${MAP[S.sym].s}</span>`;
  if (id === 'news') return `<span class="badge badge--outline">Simulated</span>`;
  return '';
}
function panelBody(id) {
  switch (id) {
    case 'chart': return `<div class="chart-wrap chart-wrap--fill" title="Drag the red/green lines to move stop-loss and take-profit. Click the chart to place a limit order."><canvas id="proChart" tabindex="0" aria-label="Chart. Drag stop-loss and take-profit lines; click to place a limit order."></canvas></div>`;
    case 'pnl': return `<div class="row row--between"><span class="label">Realised + open</span><span class="num" id="pnlNow"></span></div><div class="chart-wrap" style="height:150px"><canvas id="pnlChart" aria-label="Live P&L"></canvas></div>`;
    case 'book': return `<div class="book" id="book"></div><div class="muted" style="font-size:12px;margin-top:6px">${tip('book', 'What the order book shows')}</div>`;
    case 'news': return `<div class="news" id="newsList"></div>`;
    case 'positions': return `<div class="seg seg--sm" role="group" aria-label="Positions, orders and algos" id="posTabs" style="margin-bottom:8px">${['pos', 'ord', 'algo'].map(t => `<button type="button" data-ptab="${t}" aria-pressed="${PTAB === t}">${{ pos: 'Open', ord: 'Waiting orders', algo: 'Algos' }[t]} <span class="num muted" data-pcount="${t}"></span></button>`).join('')}</div>
      <div class="table-wrap" id="posPro" ${PTAB === 'pos' ? '' : 'hidden'}></div><div class="table-wrap" id="ordPro" ${PTAB === 'ord' ? '' : 'hidden'}></div><div id="algoList" ${PTAB === 'algo' ? '' : 'hidden'}></div>`;
    case 'watch': return `<div class="mkt-list" id="watchList"></div>`;
    case 'ticket': return `<form class="stack" id="ticket" autocomplete="off">
      <div class="field"><label class="label" for="tSym">Market</label><select class="select" id="tSym" name="sym">${MK.map(m => `<option value="${m.s}">${m.n} · ${m.s}</option>`).join('')}</select></div>
      <div class="seg seg--full" role="group" aria-label="Side"><button type="button" data-tdir="1" aria-pressed="true">Buy / Long</button><button type="button" data-tdir="-1" aria-pressed="false">Sell / Short</button></div>
      <div class="grid g-2" style="gap:8px"><div class="field"><label class="label">Amount (₹ in)</label><input class="input num" name="amt"></div>
        <div class="field"><label class="label">${tip('leverage', 'Multiplier')} <span class="num" data-levlbl></span></label><input type="range" name="lev" min="1" max="20" step="1"></div></div>
      <div class="field"><label class="label">Order type</label><select class="select" name="type"><option>Market</option><option>Limit</option><option value="TWAP">TWAP</option><option value="Chase">Limit chase</option><option>Scale</option></select></div>
      <div data-tparams></div>
      <div class="grid g-2" style="gap:8px"><div class="field"><label class="label">${tip('stoploss', 'Stop-loss')} (₹ loss)</label><input class="input num" name="sl"></div>
        <div class="field"><label class="label">${tip('takeprofit', 'Take-profit')} (₹ gain)</label><input class="input num" name="tp" placeholder="Optional"></div></div>
      <dl class="kv-compact" style="margin:0" data-tfees></dl><div data-tai></div>
      <div class="ticket-submit"><button class="btn btn--block" type="submit" data-tsubmit>Place order</button></div></form>`;
  }
  return '';
}
function bindTicket() {
  const f = $('#ticket'); if (!f) return;
  f.sym.value = PT.sym; f.amt.value = F0.format(PT.amt); f.lev.value = PT.lev; f.type.value = PT.type; f.sl.value = PT.sl ? F0.format(PT.sl) : ''; f.tp.value = PT.tp ? F0.format(PT.tp) : '';
  const params = () => {
    const m = MAP[PT.sym]; const box = $('[data-tparams]', f);
    if (!PT.lim) PT.lim = +(m.px * (PT.dir > 0 ? .99 : 1.01)).toPrecision(5);
    if (!PT.from) { PT.from = +(m.px * .99).toPrecision(5); PT.to = +(m.px * .96).toPrecision(5); }
    box.innerHTML = PT.type === 'Limit' ? `<div class="field"><label class="label">Limit price</label><input class="input num" data-p="lim" value="${PT.lim}"></div>`
      : PT.type === 'TWAP' ? `<div class="field"><label class="label">${tip('twap', 'Spread over')} (minutes)</label><input class="input num" data-p="mins" value="${PT.mins}"><span class="muted" style="font-size:12px">10 equal slices. Demo runs 30× faster.</span></div>`
      : PT.type === 'Chase' ? `<div class="note">${tip('chase', 'Limit chase')}: rests at the best ${PT.dir > 0 ? 'bid' : 'ask'} and re-prices every second until it fills.</div>`
      : PT.type === 'Scale' ? `<div class="grid g-3" style="gap:8px"><div class="field"><label class="label">From</label><input class="input num" data-p="from" value="${PT.from}"></div><div class="field"><label class="label">To</label><input class="input num" data-p="to" value="${PT.to}"></div><div class="field"><label class="label">${tip('scale', 'Orders')}</label><input class="input num" data-p="n" value="${PT.n}"></div></div>` : '';
  };
  const upd = () => {
    $('[data-levlbl]', f).textContent = PT.lev + 'x';
    $$('[data-tdir]', f).forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.tdir === PT.dir)));
    $('[data-tfees]', f).innerHTML = PT.amt > 0 ? feeRowsHTML(PT.amt, PT.lev, PT.sym, 'perp') : '';
    $('[data-tai]', f).innerHTML = PT.amt > 0 ? aiCheck({ sym: PT.sym, dir: PT.dir, amt: PT.amt, lev: PT.lev, slLoss: PT.sl }).html : '';
    $('[data-tsubmit]', f).textContent = `${PT.type === 'Market' ? 'Place' : 'Start'} ${PT.type === 'Chase' ? 'limit chase' : PT.type.toLowerCase()} · ${PT.dir > 0 ? 'Buy' : 'Sell'} ${MAP[PT.sym].s}`;
    $('[data-tsubmit]', f).className = 'btn btn--block ' + (PT.dir > 0 ? 'btn--green' : 'btn--danger');
  };
  f.addEventListener('input', e => {
    const t = e.target;
    if (t.name === 'amt' || t.name === 'lev') { if (t.name === 'amt') PT.amt = num(t.value); else PT.lev = +t.value; PT.sl = defSL(PT.sym, PT.amt, PT.lev); f.sl.value = F0.format(PT.sl); }
    if (t.name === 'sl') PT.sl = num(t.value);
    if (t.name === 'tp') PT.tp = num(t.value) || '';
    if (t.dataset.p) PT[t.dataset.p] = num(t.value);
    upd();
  });
  f.addEventListener('change', e => {
    if (e.target.name === 'sym') { selectSym(e.target.value); return; }
    if (e.target.name === 'type') { PT.type = e.target.value; params(); }
    upd();
  });
  f.addEventListener('click', e => {
    const d = e.target.closest('[data-tdir]'); if (d) { PT.dir = +d.dataset.tdir; PT.lim = 0; params(); upd(); }
    const fx = e.target.closest('[data-fix-lev]'); if (fx) { PT.lev = +fx.dataset.fixLev; f.lev.value = PT.lev; upd(); }
  });
  f.addEventListener('submit', e => { e.preventDefault(); submitTicket(); });
  params(); upd();
}
function submitTicket() {
  const o = { sym: PT.sym, dir: PT.dir, amt: PT.amt, lev: PT.lev, slLoss: PT.sl || null, tpGain: PT.tp || null };
  if (!(o.amt > 0)) return toast('Enter an amount.', { tone: 'red' });
  if (PT.type === 'Market') return reviewTrade({ ...o, fromTicket: true });
  if (PT.type === 'Limit') return addPending({ ...o, trig: PT.lim });
  if (PT.type === 'TWAP') return startAlgo({ ...o, type: 'TWAP', mins: PT.mins || 30 });
  if (PT.type === 'Chase') return startAlgo({ ...o, type: 'Chase' });
  if (PT.type === 'Scale') {
    const n = clamp(Math.round(PT.n) || 5, 2, 20); const each = Math.floor(o.amt / n);
    for (let i = 0; i < n; i++) addPending({ ...o, amt: each, slLoss: defSL(o.sym, each, o.lev), trig: PT.from + (PT.to - PT.from) * i / (n - 1) }, true);
    toast(`Scale order: ${n} limit orders of ${rs(each)} between ${fpx(PT.from)} and ${fpx(PT.to)}.`, { tone: 'blue' }); renderView(true);
  }
}
function addPending(o, quiet) {
  const px = MAP[o.sym].px; if (!(o.trig > 0)) return toast('Enter a valid price.', { tone: 'red' });
  const p = { id: uid(), sym: o.sym, dir: o.dir, amt: Math.round(o.amt), lev: o.lev || 1, trig: o.trig, cond: o.trig <= px ? 'le' : 'ge', slLoss: o.slLoss, tpGain: o.tpGain, money: S.money, created: now(), src: o.src || 'limit', label: o.label };
  S.pending.push(p); save();
  if (!quiet) { toast(`Order waiting: ${p.dir > 0 ? 'Buy' : 'Sell'} ${MAP[p.sym].n} ${rs(p.amt)} when the price is ${p.cond === 'le' ? 'at or below' : 'at or above'} ${fpx(p.trig)}.`, { tone: 'blue' }); renderView(true); }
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
$('#closeAll').onclick = confirmCloseAll; $('#cancelAll').onclick = cancelAll;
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

function ordersTableHTML(list) {
  return list.length ? `<table class="table"><thead><tr><th>Market</th><th>Side</th><th class="num">Amount</th><th class="num">Trigger</th><th class="num">Distance</th><th></th></tr></thead><tbody>${list.map(o => { const m = MAP[o.sym]; return `<tr><td>${m.n}</td><td><span class="badge ${o.dir > 0 ? 'badge--green' : 'badge--red'}">${o.dir > 0 ? 'Buy' : 'Sell'}</span></td><td class="num">${rs(o.amt)}</td><td class="num">${o.cond === 'le' ? '≤' : '≥'} ${fpx(o.trig)}</td><td class="num">${pct((o.trig / m.px - 1) * 100, 2)}</td><td><button class="btn btn--ghost btn--sm" data-cancel-ord="${o.id}">Cancel</button></td></tr>`; }).join('')}</tbody></table>` : `<div class="empty" style="padding:16px">No waiting orders.</div>`;
}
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
  if ($('#newsList') && (full || $('#newsList')._n !== news.length)) { $('#newsList')._n = news.length; $('#newsList').innerHTML = rankedNews().slice(0, 12).map(n => `<div class="news__item"><span class="news__dot imp-${n.imp}" title="${{ red: 'Market-moving', amber: 'Notable', green: 'Context' }[n.imp]}"></span><div><div>${esc(n.h)}</div><div class="news__meta">${n.sym === '*' ? 'Macro' : MAP[n.sym].n} · ${ago(n.t)}</div></div></div>`).join(''); }
  if ($('#posPro')) { renderPositions($('#posPro'), true); const ol = $('#ordPro'); const k = mine(S.pending).map(o => o.id).join(); if (full || ol._k !== k) { ol._k = k; ol.innerHTML = ordersTableHTML(mine(S.pending)); } }
  if ($('#posTabs')) { const n = { pos: mine(S.positions).length, ord: mine(S.pending).length, algo: S.algos.filter(a => a.money === S.money && a.status === 'running').length }; $$('[data-pcount]').forEach(e => { e.textContent = n[e.dataset.pcount] ? n[e.dataset.pcount] : ''; }); }
  if ($('#pnlNow')) { const v = pnlSeries[pnlSeries.length - 1] || 0; $('#pnlNow').textContent = srs(v); $('#pnlNow').className = 'num ' + cls(v); drawChart($('#pnlChart')); }
  if ($('#algoList')) {
    const al = S.algos.filter(a => a.money === S.money).slice(-6).reverse();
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
  const n = { imp, h, sym, t: now() }; news.unshift(n); news = news.slice(0, 30);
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
  ...VIEWS.map((v, i) => ({ g: 'Go to', k: { overview: 'Overview', onboard: 'Get started (UPI onboarding)', trade: 'Trade', ai: 'AI', rewards: 'Rewards', trust: 'Trust & alerts' }[v], key: String(i + 1), run: () => go(v) })),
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
  const K = [['/', 'Command bar (also ⌘K / Ctrl K)'], ['1 – 6', 'Switch section'], ['P', 'Toggle Simple / Pro'], ['M', 'Toggle practice / real money'], ['J / K', 'Next / previous market'], ['B', 'Set direction Up / Buy'], ['S', 'Set direction Down / Sell'], ['X', 'Close all positions'], ['C', 'Cancel all orders'], ['T', 'Toggle dark mode'], ['?', 'This list'], ['Esc', 'Close dialogs']];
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
  else if (/^[1-6]$/.test(k)) go(VIEWS[+k - 1]);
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
const elapsed = () => { if (!O.t0) return '0:00'; const s = Math.floor(((O.tEnd || now()) - O.t0) / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function startTimer() { if (!O.t0) O.t0 = now(); }
function renderOnb() {
  $('#onbSteps').innerHTML = STEPS.map((s, i) => `<div class="step ${i < O.step ? 'done' : i === O.step ? 'active' : ''}"><i></i>${i + 1}. ${s}</div>`).join('');
  $('#onbTimer').innerHTML = `<span class="timer">${elapsed()}</span>`;
  const c = $('#onbCard');
  if (S.user && O.step === 0) {
    c.innerHTML = `<div class="card__bd stack"><div class="row"><span class="trust-badge__ic">✓</span><div><b>${esc(S.user.name)}, you’re set up</b><div class="muted" style="font-size:13px">PAN ${esc(S.user.pan)} · bank ${esc(S.user.bank)} · real balance ${rs(S.bal.real)}</div></div></div>
      <div class="row"><button class="btn" data-onb="addmore">Add more via UPI</button><button class="btn btn--secondary" data-goto="trade">Go to Trade</button><button class="btn btn--ghost" data-onb="restart">Run the flow again</button></div></div>`;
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
  if (act === 'restart') { Object.assign(O, { step: 0, t0: null, tEnd: null, otpSent: false, phone: '', pan: '', name: '', consent: false, tradeDone: false }); S.user = null; save(); setMoney('practice'); renderOnb(); }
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
    renderBrief(); renderJournal(); renderScenarios();
    $('#askChips').innerHTML = ['Why did Tesla fall today?', `Explain this ${MAP[S.sym].s} chart`, 'What does funding mean?', 'How risky is Bitcoin?'].map(q => `<button type="button" class="chip" style="font-family:var(--sans)" data-ask="${esc(q)}">${esc(q)}</button>`).join('');
    $('#nlChips').innerHTML = ['Buy ₹2,000 of Gold if it drops 2%', 'NVDA buy 2000', 'Sell ₹1,500 Tesla at 2x', 'Buy 5 lakh of gold over 30 minutes'].map(q => `<button type="button" class="chip" style="font-family:var(--sans)" data-nl="${esc(q)}">${esc(q)}</button>`).join('');
    if (!$('#chat').children.length) $('#chat').innerHTML = `<div class="msg msg--ai">Hi! Ask me about whatever’s on your screen: a move, a term, or the risk on a trade. I explain; I don’t give tips.</div>`;
  }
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
  $('#tbTitle').textContent = S.user ? 'Verified account' : 'Not verified yet';
  $('#tbSub').textContent = S.user ? 'KYC done · bank linked' : 'Finish setup to trade real money';
  $('#flow').innerHTML = [
    ['1 · Your bank', S.user ? `${esc(S.user.bank)} · KYC-verified` : 'Linked during sign-up', S.user ? rs(dep) + ' added' : '—', 'Money comes in by UPI, in rupees'],
    ['2 · Your INR balance', 'Held with BL’s banking partner in India and recorded in your own ledger', rs(S.bal.real) + ' free', 'Available to trade or withdraw'],
    ['3 · Perpetuals', 'An INR claim against Bharat Liquid Private Limited', rs(inPerp), `${realPos.filter(p => p.prod !== 'spot').length} open · settled in ₹`],
    ['4 · Crypto you own', 'Spot coins in pooled custody, recorded in your name', rs(inSpot), 'Sell any time to get ₹ back'],
    ['5 · Back to your bank', 'Paid only to the KYC-verified account from step 1', paid ? rs(paid) + ' paid out' : '', 'No foreign remittance on your side'],
  ].map(([h, d, v, s]) => `<div class="flow__node"><b>${h}</b><span class="muted">${d}</span>${v ? `<span class="num">${v}</span>` : ''}<div class="muted" style="font-size:12px;margin-top:6px">${s}</div></div>`).join('');
  renderWithdraw();
  if (!full) return;
  $('#holdTable').innerHTML = `<table class="table"><thead><tr><th>Product</th><th>What you hold</th><th>Settled in</th></tr></thead><tbody>
    <tr><td><b>Crypto perpetuals</b><div class="muted">BTC, ETH, SOL</div></td><td style="white-space:normal">An INR contract with Bharat Liquid Private Limited that follows the price. No coins.</td><td>₹</td></tr>
    <tr><td><b>US stock &amp; index perpetuals</b><div class="muted">NVDA, TSLA, US 500…</div></td><td style="white-space:normal">An INR cash-settled contract linked to a US share or index. Price exposure only: no shares, votes or dividends.</td><td>₹</td></tr>
    <tr><td><b>Commodity perpetuals</b><div class="muted">Gold, Silver</div></td><td style="white-space:normal">An INR contract linked to the metal price. No metal.</td><td>₹</td></tr>
    <tr><td><b>Crypto spot</b><div class="muted">BTC, ETH, SOL</div></td><td style="white-space:normal">The coins themselves, in pooled custody with your share recorded in your name.</td><td>₹ when you sell</td></tr>
  </tbody></table>`;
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
    [!!S.user, 'Bank account verified', S.user ? `${esc(S.user.bank)} via UPI · withdrawals only go here` : '—'],
    [false, 'FIU-IND registration', 'In progress (pre-launch)'],
    [true, 'Every fee shown before you trade, with 18% GST', 'Crypto perps 5.5 bp, US stock perps 2.9 bp, index and commodity perps 1.9 bp per trade'],
    [true, 'Separate records for your INR balance and the crypto you own', 'BL’s own hedge is kept apart from both'],
    [true, 'Tax report splits perpetuals and crypto spot', 'GST paid and 1% TDS on crypto sales shown'],
    [false, 'Customer terms', 'Reference price, INR conversion, funding and auto-close rules: being finalised'],
  ].map(([ok, t, s]) => `<div class="check"><span class="check__i ${ok ? '' : 'check__i--pending'}">${ok ? '✓' : '·'}</span><div><div>${t}</div><div class="muted" style="font-size:12px">${s}</div></div></div>`).join('');
  const fy = fyOf(now()); const sel = $('#fySel'); const cur = +sel.value || fy;
  sel.innerHTML = [fy, fy - 1].map(y => `<option value="${y}" ${y === cur ? 'selected' : ''}>FY ${y}–${String(y + 1).slice(2)}</option>`).join('');
  renderTax();
  $$('#alSym').forEach(s => { if (!s.children.length) s.innerHTML = MK.map(m => `<option value="${m.s}">${m.n}</option>`).join(''); });
  renderAlerts(); renderPhone();
}

/* ------------------------------------------------------------------ Withdrawals (dependable INR payouts) */
const WD = { amt: '' };
function renderWithdraw() {
  const box = $('#wdBox'); if (!box) return;
  $('#wdBank').textContent = S.user ? S.user.bank : 'No bank linked';
  const key = S.withdrawals.map(w => w.id + w.status).join() + (S.user ? 1 : 0) + Math.round(S.bal.real);
  if (box._k === key) return; box._k = key;
  if (!S.user) { box.innerHTML = `<div class="empty"><b>Link your bank first</b>Withdrawals go only to the bank account that passes KYC.<div style="margin-top:12px"><button class="btn btn--sm" data-goto="onboard">Get started</button></div></div>`; return; }
  const hist = [...S.withdrawals].reverse().slice(0, 5);
  box.innerHTML = `<div class="row row--between"><span class="label">Available to withdraw</span><b class="num">${rs(S.bal.real)}</b></div>
    <form class="row" id="wdForm"><div class="input-group" style="flex:1"><span class="prefix">₹</span><input class="input num" id="wdAmt" inputmode="numeric" placeholder="Amount" value="${esc(WD.amt)}"></div><button class="btn" type="submit">Withdraw</button></form>
    <div class="chips"><button type="button" class="chip" data-wd="500">₹500</button><button type="button" class="chip" data-wd="1000">₹1,000</button><button type="button" class="chip" data-wd="all">All</button></div>
    <div class="muted" style="font-size:12px">Paid to ${esc(S.user.bank)} over IMPS. Money in open trades has to be closed first. Timings here are simulated.</div>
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
  toast(`Withdrawal of ${rs(amt)} requested to ${esc(S.user.bank)}.`, { tone: 'blue' }); renderView(true);
  setTimeout(() => { w.status = 'Processing'; save(); if (S.view === 'trust') renderWithdraw(); }, 1500);
  setTimeout(() => { w.status = 'Paid'; w.ref = String(Math.floor(1e11 + Math.random() * 9e11)); save(); notify(`${rs(amt)} paid to ${esc(S.user.bank)}.`, { tone: 'green', ch: 'App' }); if (S.view === 'trust') renderView(true); renderHeader(); }, 5000);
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
$('#fySel').onchange = renderTax;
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
  if (!(p > 0)) return toast('Enter a percentage above 0.', { tone: 'red' });
  S.alerts.push({ id: uid(), sym, type, pct: p, ch: alertCh, base: MAP[sym].px, news: $('#alNews').checked, on: true, created: now() }); save();
  toast(`Alert created. It’ll arrive on ${alertCh} even when the app is closed.`, { tone: 'green' }); renderAlerts();
});
function alertText(a) { const m = MAP[a.sym]; return a.type === 'near' ? `${m.n} is within ${a.pct}% of my stop-loss` : `${m.n} ${a.type === 'down' ? 'drops' : 'rises'} ${a.pct}% from ${fpx(a.base)}`; }
function renderAlerts() {
  const el = $('#alertTable'); const k = S.alerts.map(a => a.id + a.on).join(); if (el._k === k) return; el._k = k;
  el.innerHTML = S.alerts.length ? `<table class="table"><thead><tr><th>Alert</th><th>Channel</th><th>Status</th><th></th></tr></thead><tbody>${S.alerts.map(a => `<tr><td>${esc(alertText(a))}${a.news ? ' <span class="badge badge--red">+ news</span>' : ''}</td><td>${a.ch}</td><td><span class="badge ${a.on ? 'badge--blue' : ''}">${a.on ? 'Watching' : 'Sent'}</span></td><td><button type="button" class="btn btn--ghost btn--sm" data-del-alert="${a.id}">Delete</button></td></tr>`).join('')}</tbody></table>` : '<div class="empty" style="padding:16px">No alerts yet. Try 0.5% on Solana to see one arrive.</div>';
}
document.addEventListener('click', e => { const d = e.target.closest('[data-del-alert]'); if (d) { S.alerts = S.alerts.filter(a => a.id !== d.dataset.delAlert); save(); renderAlerts(); } });
function renderPhone() {
  $('#phoneTitle').textContent = alertCh + ' preview'; const ph = $('#phone'); ph.className = 'phone' + (alertCh === 'Telegram' ? ' phone--tg' : '');
  const msgs = S.phone.filter(m => m.ch === alertCh);
  ph.innerHTML = `<div class="bubble"><b>BharatLiquid</b> alerts are on for this chat. Reply STOP to pause.<small>${alertCh}</small></div>` + (msgs.length ? msgs.map(m => `<div class="bubble">${esc(m.text)}<small>${new Date(m.t).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</small></div>`).join('') : `<div class="bubble" style="opacity:.6">Example: “Tesla is down 4% — your stop-loss is 1% away.”<small>preview</small></div>`);
}
function checkAlerts() {
  for (const a of S.alerts) {
    if (!a.on) continue; const m = MAP[a.sym]; const mv = (m.px / a.base - 1) * 100;
    let msg = null;
    if (a.type === 'down' && mv <= -a.pct) msg = `${m.n} is down ${Math.abs(mv).toFixed(1)}% since your alert (${fpx(m.px)}).`;
    if (a.type === 'up' && mv >= a.pct) msg = `${m.n} is up ${mv.toFixed(1)}% since your alert (${fpx(m.px)}).`;
    if (a.type === 'near') { const p = S.positions.find(p => p.sym === a.sym && p.slPx); if (p) { const dist = Math.abs(m.px / p.slPx - 1) * 100; if (dist <= a.pct) msg = `${m.n} is ${pct(chg(m))} today — your stop-loss is ${dist.toFixed(1)}% away.`; } }
    if (msg) { a.on = false; pushPhone(a.ch, msg); if (S.view === 'trust') renderAlerts(); }
  }
}

/* ------------------------------------------------------------------ render + loop */
function renderView(full) {
  renderHeader();
  switch (S.view) {
    case 'overview': if (full) renderOverview(); break;
    case 'onboard': renderOnb(); break;
    case 'trade': if (S.level === 'pro') { if (full && !$('#proGrid').children.length) buildPro(); else tickPro(full); } else renderSimple(full); break;
    case 'ai': renderAI(full); break;
    case 'rewards': renderRewards(full); break;
    case 'trust': renderTrust(full); break;
  }
}
let ticks = 0;
function tick() {
  ticks++;
  MK.forEach(m => { const p = m.hist[m.hist.length - 1] * (1 + gauss() * TICK_SIG(m)); m.hist.push(p); if (m.hist.length > 1800) m.hist.shift(); m.px = p; });
  checkPositions(); checkPending(); tickAlgos(); checkAlerts(); maybeNews();
  const v = mine(S.closed).filter(c => !c.sample && now() - c.closedAt < 86400e3).reduce((a, c) => a + c.pnl, 0) + mine(S.positions).reduce((a, p) => a + pnlOf(p), 0);
  pnlSeries.push(v); if (pnlSeries.length > 900) pnlSeries.shift();
  if (S.view === 'rewards') tickCountdowns();
  if (document.hidden) return;
  if (S.view === 'onboard') { $('#onbTimer').innerHTML = `<span class="timer">${elapsed()}</span>`; if (O.step === 3 && ticks % 2 === 0) { /* live price */ const el = $('#onbCard .muted.num'); if (el) el.innerHTML = `${fpx(MAP.BTC.px)} · <span class="${cls(chg(MAP.BTC))}">${pct(chg(MAP.BTC), 2)} today</span>`; } renderHeader(); return; }
  if (S.view === 'rewards' && ticks % 5) { renderHeader(); return; }
  if (S.view === 'trust' && ticks % 2) { renderHeader(); return; }
  renderView(false);
  if (ticks % 10 === 0) save();
}

/* init */
const params = new URLSearchParams(location.search);
if (params.get('ref')) toast(`Invited with code ${esc(params.get('ref'))}. You’ll both get ₹100 after your first real trade.`, { tone: 'green', ms: 9000 });
if (S.theme) document.documentElement.dataset.theme = S.theme;
$$('[data-money]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.money === S.money)));
$('#practiceBanner').hidden = S.money !== 'practice';
$$('[data-level]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.level === S.level)));
$('#simple').hidden = S.level !== 'simple'; $('#pro').hidden = S.level !== 'pro'; document.body.classList.toggle('is-pro', S.level === 'pro');
FM.sl = defSL(S.sym, FM.amt, FM.lev);
const hv = location.hash.slice(1);
go(VIEWS.includes(hv) ? hv : S.view || 'overview');
if (S.level === 'pro') setLevel('pro');
addEventListener('resize', () => { fitPro(); drawChart($('#sChart')); drawChart($('#proChart')); drawChart($('#pnlChart')); });
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (VIEWS.includes(h) && h !== S.view) go(h); });
$('#resetAll').onclick = () => modal(`<div class="modal__bd"><h2>Reset demo data?</h2><p class="muted">Clears trades, balances, alerts, layouts and onboarding in this browser.</p></div><div class="modal__ft"><button class="btn btn--secondary" data-close>Cancel</button><button class="btn btn--danger" id="mReset">Reset</button></div>`, b => { $('#mReset', b).onclick = () => { localStorage.removeItem(KEY); location.reload(); }; });
setInterval(tick, 1000);
})();
