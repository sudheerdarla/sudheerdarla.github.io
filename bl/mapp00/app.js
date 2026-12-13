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
  { s: 'BTC', n: 'Bitcoin', px: 7950000, vol: .03, today: .011, k: 'crypto', mono: 'BTC', mood: 62, about: [
    'Bitcoin is the first cryptocurrency, launched in 2009 by the pseudonymous Satoshi Nakamoto.',
    'Its supply is capped at 21 million coins, which is why many call it digital gold.',
    'It trades every hour of every day on exchanges around the world.',
    'ETF flows, interest rates and large holders moving coins tend to drive the price.',
    'Daily moves of 2–5% are common, so keep leverage low while you learn.'] },
  { s: 'ETH', n: 'Ethereum', px: 295000, vol: .04, today: .022, k: 'crypto', mono: 'ETH', mood: 58, about: [
    'Ethereum is the network most crypto apps, tokens and stablecoins run on.',
    'Ether (ETH) pays the fee for every transaction on the network.',
    'Since 2022 it has been secured by staking rather than mining.',
    'Network upgrades and app activity often move its price.',
    'It usually swings more than Bitcoin, in both directions.'] },
  { s: 'SOL', n: 'Solana', px: 15200, vol: .05, today: -.016, k: 'crypto', mono: 'SOL', mood: 47, about: [
    'Solana is a fast, low-fee blockchain launched in 2020.',
    'It is popular for trading apps, payments and newly launched tokens.',
    'Activity can spike quickly when a new project takes off on it.',
    'Outages in its early years still make some traders cautious.',
    'Expect bigger daily swings than Bitcoin or Ethereum.'] },
  { s: 'HYPE', n: 'Hyperliquid', px: 3420, vol: .06, today: .028, k: 'crypto', mono: 'HYPE', mood: 66, about: [
    'HYPE is the token of Hyperliquid, a high-speed blockchain built for trading.',
    'BharatLiquid prices its markets from Hyperliquid’s order books.',
    'Trading volume on the exchange tends to drive interest in the token.',
    'It is much younger and smaller than Bitcoin or Ethereum.',
    'Very volatile: double-digit daily moves happen.'] },
  { s: 'NVDA', n: 'NVIDIA', px: 15840, vol: .03, today: .014, k: 'stocks', mono: 'NVDA', mood: 64, about: [
    'NVIDIA designs the graphics chips that power most AI computing.',
    'Its data-centre business is now its largest source of revenue.',
    'It reports results every quarter, usually early morning India time.',
    'News on AI spending and chip export rules can move it sharply.',
    'One of the most traded US stocks in the world.'] },
  { s: 'TSLA', n: 'Tesla', px: 29900, vol: .04, today: -.038, k: 'stocks', mono: 'TSLA', mood: 41, about: [
    'Tesla makes electric cars, batteries and home energy storage.',
    'It is also building self-driving software and humanoid robots.',
    'Quarterly delivery numbers are closely watched by traders.',
    'Headlines about its CEO often move the price.',
    'Known for big swings compared with other large US stocks.'] },
  { s: 'AAPL', n: 'Apple', px: 19650, vol: .015, today: .005, k: 'stocks', mono: 'AAPL', mood: 55, about: [
    'Apple makes the iPhone, Mac, iPad and Apple Watch.',
    'Services such as the App Store and iCloud are a growing share of its income.',
    'It is one of the most valuable companies in the world.',
    'Product launches and sales in China are watched closely.',
    'A steadier US stock, often picked for a first trade.'] },
  { s: 'US100', n: 'US Tech 100', px: 2015000, vol: .012, today: .007, k: 'index', mono: '100', mood: 57, about: [
    'US Tech 100 tracks 100 of the largest non-financial companies on the Nasdaq.',
    'It is weighted towards tech giants such as Apple, Microsoft and NVIDIA.',
    'Trading it is like taking a view on US tech as a whole.',
    'US interest-rate news moves it a lot.',
    'US market hours are roughly 7 PM to 1:30 AM in India.'] },
  { s: 'US500', n: 'US 500', px: 578000, vol: .009, today: .004, k: 'index', mono: '500', mood: 56, about: [
    'US 500 tracks 500 of the largest companies listed in the US.',
    'It is the most followed measure of the US stock market.',
    'Spread across every sector, it usually moves less than single stocks.',
    'Inflation data and US Fed decisions are its biggest movers.',
    'US market hours are roughly 7 PM to 1:30 AM in India.'] },
  { s: 'GOLD', n: 'Gold', px: 7850, vol: .01, today: .009, k: 'metal', mono: 'Au', unit: 'per gram', mood: 61, about: [
    'Priced here in rupees per gram, following the global gold price.',
    'Gold is often bought when markets are nervous or inflation rises.',
    'A weaker US dollar and lower interest rates tend to lift it.',
    'Central-bank buying has been a big driver in recent years.',
    'It usually moves less than crypto or single stocks.'] },
  { s: 'SILVER', n: 'Silver', px: 96.4, vol: .018, today: -.004, k: 'metal', mono: 'Ag', unit: 'per gram', mood: 52, about: [
    'Priced here in rupees per gram, following the global silver price.',
    'Silver is both a precious metal and an industrial one, used in solar panels and electronics.',
    'It tends to follow gold, but with bigger swings.',
    'Factory demand and the US dollar both affect it.',
    'A smaller market than gold, so moves can be sharp.'] },
];
const MAX_LEV = 20;
const MAP = Object.fromEntries(MK.map(m => [m.s, m]));
MK.forEach(m => { m.open = m.px / (1 + m.today); });
const KIND = { crypto: 'Crypto', stocks: 'US stock', index: 'Index', metal: 'Metal' };
const HOURS = { crypto: 'Open 24/7', stocks: 'Open 24/7 · US hours 7 PM–1:30 AM', index: 'Open 24/7 · US hours 7 PM–1:30 AM', metal: 'Open 24/7' };
const dayChg = m => m.px / m.open - 1;
MK.forEach(m => { const r = rng('oi' + m.s); m.oi = ({ crypto: 9e3, stocks: 2.2e4, index: 1.1e3, metal: 6e6 }[m.k]) * (.4 + r() * 1.2) * (m.s === 'BTC' ? 6 : 1) / (m.k === 'crypto' && m.s !== 'BTC' ? 1 : 1); m.turn = 2.2 + r() * 3; });
const rsC = v => v >= 1e7 ? `₹${(v / 1e7).toLocaleString('en-IN', { maximumFractionDigits: v >= 1e10 ? 0 : 1 })} Cr` : v >= 1e5 ? `₹${(v / 1e5).toFixed(1)} L` : rs(v, 0);
const oracle = m => m.px * (1 + Math.sin(now() / 7e3 + m.px) * .00025);
/* Asset logos: brand marks from simple-icons (CC0) and web3icons (MIT); flag and metal coins drawn here. */
const LOGOS = {
  BTC: '<path fill="#F7931A" d="M23.638 14.904c-1.602 6.43-8.113 10.34-14.542 8.736C2.67 22.05-1.244 15.525.362 9.105 1.962 2.67 8.475-1.243 14.9.358c6.43 1.605 10.342 8.115 8.738 14.548v-.002zm-6.35-4.613c.24-1.59-.974-2.45-2.64-3.03l.54-2.153-1.315-.33-.525 2.107c-.345-.087-.705-.167-1.064-.25l.526-2.127-1.32-.33-.54 2.165c-.285-.067-.565-.132-.84-.2l-1.815-.45-.35 1.407s.975.225.955.236c.535.136.63.486.615.766l-1.477 5.92c-.075.166-.24.406-.614.314.015.02-.96-.24-.96-.24l-.66 1.51 1.71.426.93.242-.54 2.19 1.32.327.54-2.17c.36.1.705.19 1.05.273l-.51 2.154 1.32.33.545-2.19c2.24.427 3.93.257 4.64-1.774.57-1.637-.03-2.58-1.217-3.196.854-.193 1.5-.76 1.68-1.93h.01zm-3.01 4.22c-.404 1.64-3.157.75-4.05.53l.72-2.9c.896.23 3.757.67 3.33 2.37zm.41-4.24c-.37 1.49-2.662.735-3.405.55l.654-2.64c.744.18 3.137.524 2.75 2.084v.006z"/><circle cx="12" cy="12" r="12" fill="none"/>',
  ETH: '<circle cx="12" cy="12" r="12" fill="#627EEA"/><path transform="translate(5 5) scale(.5833)" fill="#fff" d="M11.944 17.97L4.58 13.62 11.943 24l7.37-10.38-7.372 4.35h.003zM12.056 0L4.69 12.223l7.365 4.354 7.365-4.35L12.056 0z"/>',
  SOL: '<defs><linearGradient id="lgsol" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#9945FF"/><stop offset="1" stop-color="#14F195"/></linearGradient></defs><circle cx="12" cy="12" r="12" fill="#000"/><path transform="translate(6 6) scale(.5)" fill="url(#lgsol)" d="m23.8764 18.0313-3.962 4.1393a.9201.9201 0 0 1-.306.2106.9407.9407 0 0 1-.367.0742H.4599a.4689.4689 0 0 1-.2522-.0733.4513.4513 0 0 1-.1696-.1962.4375.4375 0 0 1-.0314-.2545.4438.4438 0 0 1 .117-.2298l3.9649-4.1393a.92.92 0 0 1 .3052-.2102.9407.9407 0 0 1 .3658-.0746H23.54a.4692.4692 0 0 1 .2523.0734.4531.4531 0 0 1 .1697.196.438.438 0 0 1 .0313.2547.4442.4442 0 0 1-.1169.2297zm-3.962-8.3355a.9202.9202 0 0 0-.306-.2106.941.941 0 0 0-.367-.0742H.4599a.4687.4687 0 0 0-.2522.0734.4513.4513 0 0 0-.1696.1961.4376.4376 0 0 0-.0314.2546.444.444 0 0 0 .117.2297l3.9649 4.1394a.9204.9204 0 0 0 .3052.2102c.1154.049.24.0744.3658.0746H23.54a.469.469 0 0 0 .2523-.0734.453.453 0 0 0 .1697-.1961.4382.4382 0 0 0 .0313-.2546.4444.4444 0 0 0-.1169-.2297zM.46 6.7225h18.7815a.9411.9411 0 0 0 .367-.0742.9202.9202 0 0 0 .306-.2106l3.962-4.1394a.4442.4442 0 0 0 .117-.2297.4378.4378 0 0 0-.0314-.2546.453.453 0 0 0-.1697-.196.469.469 0 0 0-.2523-.0734H4.7596a.941.941 0 0 0-.3658.0745.9203.9203 0 0 0-.3052.2102L.1246 5.9687a.4438.4438 0 0 0-.1169.2295.4375.4375 0 0 0 .0312.2544.4512.4512 0 0 0 .1692.196.4689.4689 0 0 0 .2518.0739z"/>',
  HYPE: '<circle cx="12" cy="12" r="12" fill="#0E2A27"/><path transform="translate(2.4 2.4) scale(.8)" fill="#50D2C1" d="M21 11.937a9.4 9.4 0 0 1-.901 4.112c-.867 1.863-2.947 3.387-4.846 1.765-1.55-1.322-1.837-4.005-4.157-4.398-3.07-.361-3.145 3.092-5.15 3.482-2.236.44-2.978-3.206-2.945-4.862s.487-3.984 2.43-3.984c2.236 0 2.386 3.283 5.224 3.105 2.81-.186 2.86-3.602 4.696-5.064 1.585-1.264 3.448-.337 4.381 1.184.865 1.406 1.245 3.057 1.265 4.66z"/>',
  NVDA: '<circle cx="12" cy="12" r="12" fill="#76B900"/><path transform="translate(5 5) scale(.5833)" fill="#fff" d="M8.948 8.798v-1.43a6.7 6.7 0 0 1 .424-.018c3.922-.124 6.493 3.374 6.493 3.374s-2.774 3.851-5.75 3.851c-.398 0-.787-.062-1.158-.185v-4.346c1.528.185 1.837.857 2.747 2.385l2.04-1.714s-1.492-1.952-4-1.952a6.016 6.016 0 0 0-.796.035m0-4.735v2.138l.424-.027c5.45-.185 9.01 4.47 9.01 4.47s-4.08 4.964-8.33 4.964c-.37 0-.733-.035-1.095-.097v1.325c.3.035.61.062.91.062 3.957 0 6.82-2.023 9.593-4.408.459.371 2.34 1.263 2.73 1.652-2.633 2.208-8.772 3.984-12.253 3.984-.335 0-.653-.018-.971-.053v1.864H24V4.063zm0 10.326v1.131c-3.657-.654-4.673-4.46-4.673-4.46s1.758-1.944 4.673-2.262v1.237H8.94c-1.528-.186-2.73 1.245-2.73 1.245s.68 2.412 2.739 3.11M2.456 10.9s2.164-3.197 6.5-3.533V6.201C4.153 6.59 0 10.653 0 10.653s2.35 6.802 8.948 7.42v-1.237c-4.84-.6-6.492-5.936-6.492-5.936z"/>',
  TSLA: '<circle cx="12" cy="12" r="12" fill="#E31937"/><path transform="translate(5.5 5.5) scale(.5417)" fill="#fff" d="M12 5.362l2.475-3.026s4.245.09 8.471 2.054c-1.082 1.636-3.231 2.438-3.231 2.438-.146-1.439-1.154-1.79-4.354-1.79L12 24 8.619 5.034c-3.18 0-4.188.354-4.335 1.792 0 0-2.146-.795-3.229-2.43C5.28 2.431 9.525 2.34 9.525 2.34L12 5.362l-.004.002H12v-.002zm0-3.899c3.415-.03 7.326.528 11.328 2.28.535-.968.672-1.395.672-1.395C19.625.612 15.528.015 12 0 8.472.015 4.375.61 0 2.349c0 0 .195.525.672 1.396C4.674 1.989 8.585 1.435 12 1.46v.003z"/>',
  AAPL: '<circle cx="12" cy="12" r="12" fill="#000"/><path transform="translate(5.75 5.4) scale(.5208)" fill="#fff" d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/>',
  US100: '<clipPath id="lgf"><circle cx="12" cy="12" r="12"/></clipPath><g clip-path="url(#lgf)"><rect width="24" height="24" fill="#fff"/><rect y="0.000" width="24" height="3.429" fill="#B22234"/><rect y="6.857" width="24" height="3.429" fill="#B22234"/><rect y="13.714" width="24" height="3.429" fill="#B22234"/><rect y="20.571" width="24" height="3.429" fill="#B22234"/><rect width="12" height="12.857" fill="#3C3B6E"/><circle cx="2.4" cy="2.6" r=".75" fill="#fff"/><circle cx="6" cy="2.6" r=".75" fill="#fff"/><circle cx="9.6" cy="2.6" r=".75" fill="#fff"/><circle cx="2.4" cy="6.4" r=".75" fill="#fff"/><circle cx="6" cy="6.4" r=".75" fill="#fff"/><circle cx="9.6" cy="6.4" r=".75" fill="#fff"/><circle cx="2.4" cy="10.2" r=".75" fill="#fff"/><circle cx="6" cy="10.2" r=".75" fill="#fff"/><circle cx="9.6" cy="10.2" r=".75" fill="#fff"/><circle cx="4.2" cy="4.5" r=".75" fill="#fff"/><circle cx="7.8" cy="4.5" r=".75" fill="#fff"/><circle cx="4.2" cy="8.3" r=".75" fill="#fff"/><circle cx="7.8" cy="8.3" r=".75" fill="#fff"/></g>',
  US500: '<clipPath id="lgf"><circle cx="12" cy="12" r="12"/></clipPath><g clip-path="url(#lgf)"><rect width="24" height="24" fill="#fff"/><rect y="0.000" width="24" height="3.429" fill="#B22234"/><rect y="6.857" width="24" height="3.429" fill="#B22234"/><rect y="13.714" width="24" height="3.429" fill="#B22234"/><rect y="20.571" width="24" height="3.429" fill="#B22234"/><rect width="12" height="12.857" fill="#3C3B6E"/><circle cx="2.4" cy="2.6" r=".75" fill="#fff"/><circle cx="6" cy="2.6" r=".75" fill="#fff"/><circle cx="9.6" cy="2.6" r=".75" fill="#fff"/><circle cx="2.4" cy="6.4" r=".75" fill="#fff"/><circle cx="6" cy="6.4" r=".75" fill="#fff"/><circle cx="9.6" cy="6.4" r=".75" fill="#fff"/><circle cx="2.4" cy="10.2" r=".75" fill="#fff"/><circle cx="6" cy="10.2" r=".75" fill="#fff"/><circle cx="9.6" cy="10.2" r=".75" fill="#fff"/><circle cx="4.2" cy="4.5" r=".75" fill="#fff"/><circle cx="7.8" cy="4.5" r=".75" fill="#fff"/><circle cx="4.2" cy="8.3" r=".75" fill="#fff"/><circle cx="7.8" cy="8.3" r=".75" fill="#fff"/></g>',
  GOLD: '<defs><linearGradient id="lggold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F7DC8B"/><stop offset="1" stop-color="#C38F2C"/></linearGradient></defs><circle cx="12" cy="12" r="12" fill="url(#lggold)"/><path fill="#fff" d="M6.2 15.2h5.1l-.9-3.4H7.1zM12.7 15.2h5.1l-.9-3.4h-3.3zM9.45 11h5.1l-.9-3.4h-3.3z"/><rect x="5.6" y="15.9" width="12.8" height="1.1" rx=".5" fill="#fff" opacity=".7"/>',
  SILVER: '<defs><linearGradient id="lgsil" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F2F3F5"/><stop offset="1" stop-color="#A6ACB5"/></linearGradient></defs><circle cx="12" cy="12" r="12" fill="url(#lgsil)"/><path fill="#5D636C" d="M6.2 15.2h5.1l-.9-3.4H7.1zM12.7 15.2h5.1l-.9-3.4h-3.3zM9.45 11h5.1l-.9-3.4h-3.3z"/><rect x="5.6" y="15.9" width="12.8" height="1.1" rx=".5" fill="#5D636C" opacity=".7"/>',
};
const logoSvg = m => LOGOS[m.s] ? `<svg class="mk-logo__img" viewBox="0 0 24 24" aria-hidden="true">${LOGOS[m.s]}</svg>` : esc(m.mono);
const logo = (m, big) => `<span class="mk-logo ${big ? 'mk-logo--lg' : ''} ${LOGOS[m.s] ? 'has-img' : ''}" aria-hidden="true">${logoSvg(m)}</span>`;
const logoSm = m => `<span class="mk-logo mk-logo--sm ${LOGOS[m.s] ? 'has-img' : ''}" aria-hidden="true">${logoSvg(m)}</span>`;

/* ---------------- State ---------------- */
const KEY = 'blm-state-v2';
const fresh = () => ({
  auth: null, name: '', phone: '', email: '', level: 'simple', exp: 'new', interests: ['crypto', 'stocks'],
  bal: 0, kyc: false, pan: '', bank: null, pos: [], orders: [], hist: [], deposits: [],
  watch: ['BTC', 'NVDA', 'GOLD', 'US500'], hide: false, follows: [], alerts: [], rules: {},
  invited: 0, credit: 0, theme: 'light', themeV: 1, chart: 'candle', seq: 1,
});
let S;
try { S = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = fresh(); }
if (!S.themeV) { if (S.theme === 'system') S.theme = 'light'; S.themeV = 1; }
const loader = (size = 48) => `<svg class="bl-loader" width="${size}" height="${size}" viewBox="0 0 51 51" role="img" aria-label="Loading"><use href="#i-mark"/></svg>`;
const loadingHTML = (h, p) => `<div class="done loading">${loader(56)}<h3>${h}</h3><p>${p}</p></div>`;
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
const liqPx = (entry, dir, lev) => entry * (1 - dir * .9 / lev);
const value = () => S.bal + S.pos.reduce((a, p) => a + p.amt + pnl(p), 0);
const startOfDay = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return +d; };
const todayPnl = () => S.pos.reduce((a, p) => a + pnl(p), 0) + S.hist.filter(h => h.t >= startOfDay()).reduce((a, h) => a + h.pnl, 0);
const dirWord = d => (d > 0 ? 'Long' : 'Short');
const dirIc = d => (d > 0 ? 'up' : 'down');
const bankMask = () => S.bank ? `${S.bank.name} ••${S.bank.acct.slice(-4)}` : 'Not linked';

function openPos(o) {
  const m = MAP[o.sym]; const fee = +(o.amt * o.lev * .0005).toFixed(2);
  if (o.amt > S.bal) return null;
  S.bal -= o.amt;
  const p = { id: S.seq++, sym: o.sym, dir: o.dir, amt: o.amt, lev: o.lev, entry: o.at || m.px, sl: o.sl || 0, tp: o.tp || 0, fee, t: now(), src: o.src || 'you' };
  S.pos.unshift(p); save(); return p;
}
function closePos(id, reason = 'You closed it') {
  const i = S.pos.findIndex(p => p.id === id); if (i < 0) return;
  const p = S.pos[i]; const r = pnl(p);
  S.bal += Math.max(0, p.amt + r);
  S.hist.unshift({ id: p.id, sym: p.sym, dir: p.dir, amt: p.amt, lev: p.lev, pnl: r, reason, t: now() });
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
function pfSeries() {
  const v = value(), rand = rng('pf' + S.hist.length + S.deposits.length), n = 60;
  const base = Math.max(v - todayPnl(), 1);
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

/* ---------------- Market detail chart (line / candles, axes, OHLC) ---------------- */
const RLABEL = { '1H': 'past hour', '1D': 'today', '1W': 'past week', '1M': 'past month', '1Y': 'past year' };
function candles(sym, r) {
  const ser = series(sym, r), n = ser.length, g = Math.ceil(n / 40), out = [];
  for (let k = 0; k * g < n; k++) {
    const pts = ser.slice(k * g, Math.min(n, (k + 1) * g)), rand = rng(sym + r + 'c' + k);
    const o = k ? out[k - 1].c : pts[0], c = pts[pts.length - 1];
    const span = Math.max(Math.abs(c - o), Math.abs(o) * .0006);
    out.push({ o, c, h: Math.max(o, ...pts) + span * rand() * .8, l: Math.min(o, ...pts) - span * rand() * .8, i: Math.min(n, (k + 1) * g) - 1 });
  }
  return out;
}
const ohlcOf = cs => ({ o: cs[0].o, h: Math.max(...cs.map(c => c.h)), l: Math.min(...cs.map(c => c.l)), c: cs[cs.length - 1].c });
const ohlcHTML = o => [['O', o.o, 'Open'], ['H', o.h, 'High'], ['L', o.l, 'Low'], ['C', o.c, 'Close']].map(([k, v, t]) => `<div><dt>${t}</dt><dd class="${k === 'C' ? cls(o.c - o.o) : ''}">${rs(v)}</dd></div>`).join('');
function niceStep(raw) { const p = 10 ** Math.floor(Math.log10(raw)), f = raw / p; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p; }
const axisPx = v => { const a = Math.abs(v); return '₹' + (a >= 1e7 ? inr0.format(Math.round(v / 1000) * 1000) : a >= 1000 ? inr0.format(v) : inr2.format(v)); };
function tLabel(r, t) {
  const d = new Date(t);
  if (r === '1H' || r === '1D') return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).replace(/\s?(am|pm)/i, m => m.trim().toLowerCase());
  if (r === '1W') return d.toLocaleDateString('en-IN', { weekday: 'short' });
  if (r === '1M') return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return d.toLocaleDateString('en-IN', { month: 'short' });
}
function drawDetail(el, hover = null) {
  const sym = el.dataset.dchart, r = DV[sym] || '1D', type = S.chart, ser = series(sym, r), cs = candles(sym, r);
  const W = Math.max(240, el.clientWidth || 353), H = el.clientHeight || 236, padR = 74, padB = 24, padT = 8, pw = W - padR, ph = H - padT - padB;
  let mn = type === 'candle' ? Math.min(...cs.map(c => c.l)) : Math.min(...ser), mx = type === 'candle' ? Math.max(...cs.map(c => c.h)) : Math.max(...ser);
  const pad = (mx - mn || mx * .01) * .08; mn -= pad; mx += pad;
  const y = v => padT + (1 - (v - mn) / (mx - mn)) * ph;
  const step = niceStep((mx - mn) / 4), ticks = []; for (let v = Math.ceil(mn / step) * step; v <= mx; v += step) ticks.push(v);
  const n = ser.length, span = RANGES[r].span, tAt = i => now() - span * (1 - i / (n - 1));
  const last = ser[n - 1];
  let g = `<defs><linearGradient id="dfade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".12"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>`;
  g += ticks.map(v => `<line class="dc-grid" x1="0" x2="${pw}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text class="dc-ylab" x="${pw + 8}" y="${(y(v) + 4).toFixed(1)}">${axisPx(v)}</text>`).join('');
  g += `<line class="dc-axis" x1="0" x2="${pw}" y1="${padT + ph}" y2="${padT + ph}"/>`;
  [0.12, 0.37, 0.62, 0.87].forEach(f => { const i = Math.round(f * (n - 1)); g += `<text class="dc-xlab" x="${(f * pw).toFixed(1)}" y="${H - 6}">${tLabel(r, tAt(i))}</text>`; });
  let hx = null, hv = null, hc = null;
  if (type === 'candle') {
    const slot = pw / cs.length, bw = Math.max(2, slot * .62);
    g += cs.map((c, k) => { const cx = slot * (k + .5), up = c.c >= c.o, top = y(Math.max(c.o, c.c)), bh = Math.max(1, Math.abs(y(c.o) - y(c.c)));
      return `<g class="${up ? 'dc-up' : 'dc-dn'}${hover != null && hover !== k ? ' dc-dim' : ''}"><line x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="${y(c.h).toFixed(1)}" y2="${y(c.l).toFixed(1)}"/><rect x="${(cx - bw / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="1"/></g>`; }).join('');
    if (hover != null) { hc = cs[hover]; hx = slot * (hover + .5); hv = hc.c; }
  } else {
    const x = i => i / (n - 1) * pw;
    const d = ser.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('');
    g += `<path class="dc-area" d="${d}L${pw} ${padT + ph}L0 ${padT + ph}Z"/><path class="dc-line" d="${d}"/>`;
    if (hover != null) { hx = x(hover); hv = ser[hover]; } else g += `<circle class="dc-dot" cx="${pw}" cy="${y(last).toFixed(1)}" r="4"/>`;
  }
  const tag = (v, cl) => { const ty = clamp(y(v), padT + 8, padT + ph - 8); return `<rect class="${cl}" x="${pw + 2}" y="${(ty - 10).toFixed(1)}" width="${padR - 4}" height="20" rx="6"/><text class="${cl}-t" x="${pw + 8}" y="${(ty + 4).toFixed(1)}">${axisPx(v)}</text>`; };
  if (hover != null) {
    g += `<line class="dc-cross" x1="${hx.toFixed(1)}" x2="${hx.toFixed(1)}" y1="${padT}" y2="${padT + ph}"/><line class="dc-cross" x1="0" x2="${pw}" y1="${y(hv).toFixed(1)}" y2="${y(hv).toFixed(1)}"/>`;
    if (type === 'line') g += `<circle class="dc-dot" cx="${hx.toFixed(1)}" cy="${y(hv).toFixed(1)}" r="4.5"/>`;
    g += tag(hv, 'dc-tag');
  } else {
    g += `<line class="dc-last" x1="0" x2="${pw}" y1="${y(last).toFixed(1)}" y2="${y(last).toFixed(1)}"/>` + tag(last, 'dc-tag');
  }
  el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${g}</svg>`;
  el._geom = { pw, n, cs: cs.length, type };
  return { hc, hv, t: hover != null ? tAt(type === 'candle' ? cs[hover].i : hover) : null };
}
function syncDetailText(page, sym, res) {
  const r = DV[sym] || '1D', ser = series(sym, r), px = $('[data-scrub-px]', page), sub = $('[data-scrub-sub]', page), oh = $('[data-ohlc]', page);
  if (res && res.t != null) {
    if (px) { px.dataset.hold = '1'; px.textContent = rs(res.hv); }
    if (sub) sub.innerHTML = `${chg(res.hv / ser[0] - 1)}<span class="muted">${tLabel(r === '1Y' ? '1M' : r, res.t)}${r === '1H' || r === '1D' ? '' : ' · ' + new Date(res.t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span>`;
    if (oh && res.hc) oh.innerHTML = ohlcHTML(res.hc);
  } else {
    if (px) { delete px.dataset.hold; px.textContent = rs(MAP[sym].px); }
    if (sub) sub.innerHTML = `${chg(ser[ser.length - 1] / ser[0] - 1)}<span class="muted">${RLABEL[r]}</span>`;
    if (oh) oh.innerHTML = ohlcHTML(ohlcOf(candles(sym, r)));
  }
}
function bindDetailScrub(root) {
  $$('.dchart', root).forEach(el => {
    if (el._bound) return; el._bound = true;
    const at = e => { const g = el._geom; if (!g) return null; const x = e.clientX - el.getBoundingClientRect().left; if (x > g.pw + 4) return null;
      return g.type === 'candle' ? clamp(Math.floor(x / (g.pw / g.cs)), 0, g.cs - 1) : clamp(Math.round(x / g.pw * (g.n - 1)), 0, g.n - 1); };
    const move = e => { const i = at(e); if (i == null) return; el.dataset.hover = i; syncDetailText(el.closest('.page'), el.dataset.dchart, drawDetail(el, i)); };
    const leave = () => { if (el.dataset.hover == null) return; delete el.dataset.hover; drawDetail(el); syncDetailText(el.closest('.page'), el.dataset.dchart, null); };
    el.addEventListener('pointerdown', move); el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave); el.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') leave(); }); el.addEventListener('pointercancel', leave);
  });
}

const invLink = () => 'bharatliquid.in/i/' + ((S.name || 'friend').split(' ')[0].toUpperCase());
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
    <span class="row__main"><span class="row__t">${m.n}</span><span class="row__s"><span class="dir">${ic(dirIc(p.dir))}${dirWord(p.dir)}</span> · ${rs(p.amt, 0)} · ${p.lev}×</span></span>
    <span class="row__end"><span class="pos-pnl ${cls(pnl(p))}" data-pnl="${p.id}">${rsS(pnl(p))}</span><span class="row__s" data-pnlp="${p.id}">${pctS(pnl(p) / p.amt)}</span></span>
  </button>`; };
const segHTML = (name, opts, cur, lg) => `<div class="seg ${lg ? 'seg--lg' : ''}" role="group">${opts.map(([v, l]) => `<button type="button" data-act="${name}" data-arg="${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;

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
  { id: 'steady', n: 'Slow & Steady', r: .069, trust: 95, win: 74, style: 'Low leverage, tight stop losses', seed: 11 },
  { id: 'night', n: 'Night Shift', r: .241, trust: 71, win: 55, style: 'US stocks after 7 PM, fast trades', seed: 5 },
];
const traderAv = t => { const r = rng(t.id); const c = [0, 1, 2].map(() => [10 + r() * 22, 10 + r() * 22, 6 + r() * 10]); return `<span class="trader-av" aria-hidden="true"><svg viewBox="0 0 42 42">${c.map(([x, y, rr], i) => `<circle cx="${x}" cy="${y}" r="${rr}" fill="currentColor" opacity="${[.9, .45, .2][i]}"/>`).join('')}</svg></span>`; };
const LEARN = [
  { id: 'updown', ico: 'swap', t: 'Long or Short', s: 'How a trade works' },
  { id: 'mult', ico: 'bolt', t: 'Leverage', s: 'Bigger moves, both ways' },
  { id: 'stop', ico: 'shield', t: 'Stop loss', s: 'Cap what you can lose' },
  { id: 'funding', ico: 'clock', t: 'Hourly funding', s: 'The small holding fee' },
];

function viewHome() {
  const v = value(), tp = todayPnl(), base = v - tp, open = S.pos;
  const hidden = S.hide; const [whole, dec] = rs(v, 2).split('.');
  const watch = S.watch.map(s => MAP[s]).filter(Boolean);
  const empty = v < 1 && !open.length;
  return {
    title: 'Home',
    navL: `<button type="button" class="avatar-btn" data-act="tab" data-arg="account" aria-label="Account">${esc((S.name || 'You')[0].toUpperCase())}</button>`,
    navR: `<button type="button" class="nav-btn" data-act="search" aria-label="Search markets">${ic('search')}</button><button type="button" class="nav-btn" data-act="sheet" data-arg="notifs" aria-label="Notifications">${ic('bell')}</button>`,
    body: `
    <div class="home-hero">
      <div class="bal-label">Your balance<button type="button" data-act="hide" aria-label="${hidden ? 'Show' : 'Hide'} balance">${ic('eye', 'i--sm')}</button></div>
      <div class="bal" data-val>${hidden ? '₹ • • • • •' : `${whole}<small>.${dec}</small>`}</div>
      <div class="bal-sub ${empty ? '' : cls(tp)}" data-today>${hidden ? '&nbsp;' : empty ? '<span class="muted">Add money by UPI or bank transfer</span>' : `${rsS(tp)} (${pctS(base ? tp / base : 0)}) today`}</div>
    </div>
    <div class="actions">
      <button type="button" class="action" data-act="sheet" data-arg="add"><span class="action__c">${ic('plus')}</span>Add money</button>
      <button type="button" class="action" data-act="sheet" data-arg="withdraw"><span class="action__c">${ic('withdraw')}</span>Withdraw</button>
      <button type="button" class="action" data-act="tab" data-arg="markets"><span class="action__c">${ic('markets')}</span>Markets</button>
      <button type="button" class="action" data-act="sheet" data-arg="invite"><span class="action__c">${ic('gift')}</span>Invite</button>
    </div>
    ${open.length ? `
    <div class="section">
      <div class="section__head"><h2 class="section__title">Your positions</h2><button type="button" class="section__link" data-act="tab" data-arg="portfolio">See all${ic('chev')}</button></div>
      <div class="list">${open.slice(0, 3).map(posRow).join('')}</div>
    </div>` : `
    <div class="section">
      <div class="first-trade">
        <span class="first-trade__art">${ic('markets')}</span>
        <h3>Open your first position</h3>
        <p>${S.kyc ? 'Pick a market and go Long or Short. A stop loss is on for every position, so you always know your worst case.' : 'Look around freely. We’ll verify your ID and bank once, right before your first position.'}</p>
        <button type="button" class="btn" data-act="open-mk" data-arg="BTC">Try Bitcoin ${ic('chev')}</button>
      </div>
    </div>`}
    <div class="section">
      <div class="section__head"><h2 class="section__title">Watchlist</h2><button type="button" class="section__link" data-act="tab" data-arg="markets">All markets${ic('chev')}</button></div>
      <div class="list">${watch.length ? watch.map(mkRow).join('') : `<div class="empty">${ic('star')}<h4>Nothing here yet</h4><p>Tap the star on any market to keep it here.</p></div>`}</div>
    </div>
    <p class="fine">Prices are simulated in this prototype. Trading with leverage can lose your full amount.</p>`,
  };
}
const eventCard = e => { const m = MAP[e.sym]; return `
  <div class="event-card">
    <div class="event-card__top">${logo(m)}<div><h4>${e.h}</h4><div class="row__s">${e.when} · ${e.note}</div></div></div>
    <div class="odds"><span style="width:${e.up}%"></span></div>
    <div class="odds-l"><span>${e.up}% Long</span><span>${100 - e.up}% Short</span></div>
    <div class="duo"><button type="button" class="btn btn--long" data-act="trade" data-arg="${e.sym}" data-dir="1">${ic('up')}Long</button><button type="button" class="btn btn--short" data-act="trade" data-arg="${e.sym}" data-dir="-1">${ic('down')}Short</button></div>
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
  const v = value(), tp = todayPnl(), open = S.pos, invested = open.reduce((a, p) => a + p.amt, 0), openP = open.reduce((a, p) => a + pnl(p), 0);
  const orders = S.orders, hist = S.hist;
  return {
    title: 'Portfolio', large: true,
    body: `
    <div class="pf-hero">
      <div class="row__s" style="margin:0 0 2px">Total value</div>
      <div class="pf-val" data-val2>${S.hide ? '₹ • • • • •' : rs(v, 2)}</div>
      <div class="mk-sub ${cls(tp)}" data-today2>${rsS(tp)} today</div>
    </div>
    ${chartHTML(pfSeries(), 120)}
    <div class="stats">
      <div><span>In positions</span><strong>${rs(invested, 0)}</strong></div>
      <div><span>Open P&amp;L</span><strong class="${cls(openP)}" data-openp>${rsS(openP)}</strong></div>
      <div><span>Free cash</span><strong>${rs(S.bal, 0)}</strong></div>
    </div>
    <div class="section">
      <div class="section__head"><h2 class="section__title">Open positions</h2><span class="section__link">${open.length}</span></div>
      <div class="list">${open.length ? open.map(posRow).join('') : `<div class="empty">${ic('markets')}<h4>No open positions</h4><p>Your positions show up here with live profit and loss.</p><div style="margin-top:14px"><button type="button" class="btn btn--ink btn--sm" data-act="tab" data-arg="markets">Browse markets</button></div></div>`}</div>
    </div>
    ${orders.length ? `<div class="section"><div class="section__head"><h2 class="section__title">Waiting orders</h2></div><div class="list">${orders.map(o => row({ act: 'cancel-order', ico: 'clock', icoSoft: true, t: `${MAP[o.sym].n} ${dirWord(o.dir)} at ${rs(o.limit)}`, s: `${rs(o.amt, 0)} · ${o.lev}× · tap to cancel`, chev: false, extra: `data-arg="${o.id}"` })).join('')}</div></div>` : ''}
    <div class="section">
      <div class="section__head"><h2 class="section__title">History</h2></div>
      <div class="list">${hist.length ? hist.slice(0, 8).map(h => `
        <div class="row row--mk">${logo(MAP[h.sym])}<span class="row__main"><span class="row__t">${MAP[h.sym].n} ${dirWord(h.dir)}</span><span class="row__s">${h.reason} · ${ago(h.t)}</span></span><span class="row__end"><span class="pos-pnl ${cls(h.pnl)}">${rsS(h.pnl)}</span><span class="row__s">${rs(h.amt, 0)} · ${h.lev}×</span></span></div>`).join('') : `<div class="empty"><h4>Closed positions appear here</h4><p>With the profit or loss and why each one closed.</p></div>`}</div>
    </div>
    ${S.deposits.length ? `<div class="section"><div class="section__head"><h2 class="section__title">Money in &amp; out</h2></div><div class="list">${S.deposits.slice(0, 5).map(d => row({ tag: 'div', ico: d.amt > 0 ? 'plus' : 'withdraw', icoSoft: true, t: d.amt > 0 ? `Added by ${d.via}` : 'Withdrawn to bank', s: `${d.ref ? 'Ref ' + esc(d.ref) + ' · ' : ''}${ago(d.t)}`, end: `<span class="row__val num">${rsS(d.amt)}</span>`, chev: false })).join('')}</div></div>` : ''}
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
      <p class="group-note">Ranked by steady results, not just the biggest wins. Copying always uses your own stop loss.</p>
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
      <div class="profile__av">${esc((S.name || 'You')[0].toUpperCase())}</div>
      <h2>${esc(S.name || 'Your account')}</h2>
      <span class="verified">${S.kyc ? `${ic('shield')}Verified · ${esc(bankMask())}` : `${ic('info')}${esc(S.phone ? '+91 ' + S.phone : S.email)}`}</span>
    </div>
    ${S.kyc ? '' : `<div class="section"><div class="explain" style="margin:0 0 12px">${ic('shield')}<div><h4>Verify when you’re ready</h4><p>You can explore everything now. We’ll ask for PAN, Aadhaar and your bank account once, before your first position or deposit.</p></div></div><button type="button" class="btn btn--ink" data-act="sheet" data-arg="kyc">${ic('shield')}Verify now</button></div>`}
    <div class="group-label">Money</div>
    <div class="section"><div class="list">
      ${row({ act: 'sheet', ico: 'plus', t: 'Add money', s: 'UPI or bank transfer', extra: 'data-arg="add"' })}
      ${row({ act: 'sheet', ico: 'withdraw', t: 'Withdraw', s: 'To your bank, usually in 30 min', extra: 'data-arg="withdraw"' })}
      ${row({ act: S.kyc ? 'toast' : 'sheet', ico: 'bank', t: 'Bank', s: S.kyc ? esc(bankMask()) : 'Linked when you verify', end: S.kyc ? '' : '<span class="row__val">Verify</span>', extra: `data-arg="${S.kyc ? 'Money only moves to and from this account' : 'kyc'}"` })}
    </div></div>
    <div class="group-label">Trading</div>
    <div class="section"><div class="list">
      <div class="row row--ico"><span class="row__ico">${ic('target')}</span><span class="row__main"><span class="row__t">Trading view</span></span>${segHTML('level', [['simple', 'Simple'], ['pro', 'Pro']], S.level)}</div>
      ${row({ act: 'sheet', ico: 'bell', t: 'Price alerts', end: `<span class="row__val">${S.alerts.filter(a => !a.fired).length || ''}</span>`, extra: 'data-arg="alerts"' })}
      ${row({ act: 'sheet', ico: 'repeat', t: 'Automations', s: 'Rules that act for you', extra: 'data-arg="auto"' })}
      ${row({ act: 'tab', ico: 'users', t: 'Copy trading', end: `<span class="row__val">${fol ? fol + ' following' : ''}</span>`, extra: 'data-arg="discover"' })}
    </div></div>
    <p class="group-note" style="margin:-20px 20px 28px">${S.level === 'pro' ? 'Pro adds orders at a set price and the full position details on every ticket.' : 'Simple keeps every ticket to Long or Short, an amount and leverage. Switch to Pro for orders at a set price.'}</p>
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
      ${row({ act: 'logout', ico: 'logout', icoSoft: true, t: '<span class="down">Log out</span>', chev: false })}
    </div></div>
    <p class="fine">BharatLiquid prototype · simulated data · not investment advice.<br>Perpetuals are INR-settled contracts, not ownership of the asset.</p>`,
  };
}

function viewMarket(sym) {
  const m = MAP[sym]; const r = DV[sym] || '1D'; const ser = series(sym, r);
  const ch = ser[ser.length - 1] / ser[0] - 1;
  const mine = S.pos.filter(p => p.sym === sym);
  const lo = Math.min(...series(sym, '1D')), hi = Math.max(...series(sym, '1D'));
  const watched = S.watch.includes(sym);
  const fund = ((m.mood - 50) / 50 * .0012 + .0001);
  const o = ohlcOf(candles(sym, r));
  return {
    title: m.n, hero: true, footer: true,
    back: stack.length > 1 ? 'Back' : TABS.find(t => t[0] === curTab)[1],
    navR: `<button type="button" class="nav-btn" data-act="watch" data-arg="${sym}" aria-label="${watched ? 'Remove from' : 'Add to'} watchlist" aria-pressed="${watched}">${watched ? `<svg class="i" aria-hidden="true" style="fill:currentColor"><use href="#i-star"/></svg>` : ic('star')}</button><button type="button" class="nav-btn" data-act="sheet" data-arg="alerts" data-sym="${sym}" aria-label="Price alert">${ic('bell')}</button>`,
    body: `
    <div class="mk-head">
      <div class="mk-head__id">${logo(m, 1)}<div class="mk-head__name"><strong>${m.n}</strong>${KIND[m.k]}${m.unit ? ' · price ' + m.unit : ''}</div></div>
      <div class="mk-px" data-px="${sym}" data-scrub-px>${rs(m.px)}</div>
      <div class="mk-sub" data-scrub-sub>${chg(ch)}<span class="muted">${RLABEL[r]}</span></div>
    </div>
    <div class="dchart" data-dchart="${sym}" role="img" aria-label="${m.n} price chart, ${RLABEL[r]}"></div>
    <div class="chart-ctl">
      ${segHTML('range', Object.keys(RANGES).map(k => [k, k]), r)}
      <div class="seg seg--icon" role="group" aria-label="Chart type">
        <button type="button" data-act="ctype" data-arg="line" aria-pressed="${S.chart === 'line'}" aria-label="Line chart">${ic('line')}</button>
        <button type="button" data-act="ctype" data-arg="candle" aria-pressed="${S.chart === 'candle'}" aria-label="Candlestick chart">${ic('candle')}</button>
      </div>
    </div>
    <dl class="ohlc" data-ohlc>${ohlcHTML(o)}</dl>
    ${mine.length ? `<div class="section"><div class="section__head"><h2 class="section__title">Your positions</h2></div><div class="list">${mine.map(posRow).join('')}</div></div>` : ''}
    <div class="explain">${ic('info')}<div><h4>In simple words</h4><p>Go <b>Long</b> if you think ${m.n} will rise, <b>Short</b> if you think it will fall. You profit when you're right. It's a rupee contract that follows the price, so you don't need to buy ${m.k === 'metal' ? 'any metal' : m.k === 'crypto' ? 'any crypto' : 'US shares'}.</p></div></div>
    <div class="mood">
      <div class="mood__l"><span>${m.mood}% of traders are Long</span><span class="muted">${100 - m.mood}% Short</span></div>
      <div class="odds"><span style="width:${m.mood}%"></span></div>
      <p>Based on open positions on BharatLiquid in the past 24 hours. Not a prediction.</p>
    </div>
    <div class="group-label">About</div>
    <div class="section"><p class="about">${esc(m.about.join(' '))} <button type="button" class="link-more" data-act="noop">Learn more</button></p></div>
    <div class="group-label">Market details</div>
    <div class="section"><div class="list">
      ${row({ tag: 'div', t: 'Day range', end: `<span class="row__val num">${rs(lo)} – ${rs(hi)}</span>`, chev: false })}
      ${row({ tag: 'div', t: 'Trading hours', end: `<span class="row__val">${HOURS[m.k].split(' · ')[0]}</span>`, chev: false })}
      ${row({ act: 'sheet', t: 'Hourly funding', end: `<span class="row__val num">${(fund * 100).toFixed(4)}%</span>`, extra: 'data-arg="learn" data-id="funding"' })}
      ${row({ tag: 'div', t: 'Max leverage', end: `<span class="row__val">${MAX_LEV}×</span>`, chev: false })}
      ${row({ tag: 'div', t: 'Open interest', end: `<span class="row__val num">${rsC(m.px * m.oi)}</span>`, chev: false })}
      ${row({ tag: 'div', t: 'Volume 24H', end: `<span class="row__val num">${rsC(m.px * m.oi * m.turn)}</span>`, chev: false })}
      ${row({ tag: 'div', t: 'Oracle price', end: `<span class="row__val num" data-oracle="${sym}">${rs(oracle(m))}</span>`, chev: false })}
    </div></div>`,
    foot: `<div class="duo"><button type="button" class="btn btn--long" data-act="trade" data-arg="${sym}" data-dir="1">${ic('up')}Long</button><button type="button" class="btn btn--short" data-act="trade" data-arg="${sym}" data-dir="-1">${ic('down')}Short</button></div>`,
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
  $$('.dchart', el).forEach(d => drawDetail(d)); bindDetailScrub(el);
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
const LEVS = [1, 2, 3, 5, 10, 20];
function newTicket(sym, dir) {
  const m = MAP[sym];
  const amt = S.bal >= 1000 ? 1000 : Math.max(100, Math.floor(S.bal / 100) * 100);
  T = { sym, dir, amt, lev: 2, slOn: true, slPct: .2, tpOn: false, tpPct: .3, type: 'market', limit: +(m.px * (dir > 0 ? .995 : 1.005)).toPrecision(5), done: null };
}
function tkMath() {
  const m = MAP[T.sym], exp = T.amt * T.lev, sl = Math.round(T.amt * T.slPct), tp = Math.round(T.amt * T.tpPct);
  const at = T.type === 'limit' && S.level === 'pro' ? T.limit : m.px;
  return { m, exp, sl, tp, at, move1: exp * .01, fee: exp * .0005, stopPx: at * (1 - T.dir * sl / exp), tpPx: at * (1 + T.dir * tp / exp), liq: liqPx(at, T.dir, T.lev), avail: S.bal };
}
const levNote = k => T.lev === 1 ? `No leverage: if ${k.m.n} moves 1%, you gain or lose 1% of your amount.` : `Gains and losses are ${T.lev}× bigger. A 1% move = ${rs(k.move1)} for you.`;
const availNote = k => k.avail < 100 ? (S.kyc ? `${rs(k.avail, 0)} available` : 'Verify once, then add money') : T.amt > k.avail ? `<span class="down">More than your ${rs(k.avail, 0)} balance</span>` : T.amt < 100 ? '<span class="down">Minimum is ₹100</span>' : `${rs(k.avail, 0)} available`;
function sheetTrade() {
  if (T.done) return tradeDone();
  const k = tkMath(), m = k.m, pro = S.level === 'pro';
  const bad = T.amt > k.avail || T.amt < 100;
  let cta;
  if (!S.kyc) cta = `<p class="tk-legal">One-time check: PAN, Aadhaar, your bank account and two OTPs. About 2 minutes.</p><button type="button" class="btn btn--ink" data-act="sheet" data-arg="kyc" data-then="trade">${ic('shield')}Verify ID &amp; bank to trade</button>`;
  else if (k.avail < 100) cta = `<button type="button" class="btn btn--ink" data-act="sheet" data-arg="add">${ic('plus')}Add money to trade</button>`;
  else cta = `<div class="slider slider--${T.dir > 0 ? 'long' : 'short'}" id="slider" style="${bad ? 'opacity:.35;pointer-events:none' : ''}"><div class="slider__trail"></div><div class="slider__label"><span>Slide to open ${dirWord(T.dir)}</span><span class="slider__chev" aria-hidden="true">${ic('chev')}${ic('chev')}${ic('chev')}</span></div><div class="slider__knob" role="button" aria-label="Confirm: open ${dirWord(T.dir)} position" tabindex="0">${ic('right')}</div></div>`;
  return `${sheetHead(`<span class="dir">${logoSm(m)}${m.n} · <span data-px="${m.s}">${rs(m.px)}</span></span>`)}
  <div class="tk-q">${m.n}: Long or Short?</div>
  <div class="tk-dir">
    <button type="button" data-act="tk-dir" data-arg="1" aria-pressed="${T.dir > 0}">${ic('up')}<span>Long<small>Profit if it rises</small></span></button>
    <button type="button" data-act="tk-dir" data-arg="-1" aria-pressed="${T.dir < 0}">${ic('down')}<span>Short<small>Profit if it falls</small></span></button>
  </div>
  <div class="tk-amt">
    <label for="tkAmt">Amount to put in</label>
    <div class="tk-amt__in"><span>₹</span><input id="tkAmt" inputmode="numeric" value="${inr0.format(T.amt)}" aria-label="Amount in rupees" data-autofocus></div>
    <div class="tk-amt__avail" data-tk="avail">${availNote(k)}</div>
  </div>
  <div class="tk-chips">${[500, 1000, 2500, 5000].map(v => `<button type="button" class="chip" data-act="tk-amt" data-arg="${v}" aria-pressed="${T.amt === v}">₹${inr0.format(v)}</button>`).join('')}<button type="button" class="chip" data-act="tk-amt" data-arg="max">Max</button></div>
  ${pro ? `<div class="tk-card"><div class="row"><span class="row__main"><span class="row__t">Order type</span></span>${segHTML('tk-type', [['market', 'Market'], ['limit', 'Limit']], T.type)}</div>${T.type === 'limit' ? `<div class="row"><span class="row__main"><span class="row__t">Open when price hits</span><span class="row__s">Market price ${rs(m.px)}</span></span><label class="limit-in">₹<input id="tkLimit" inputmode="decimal" value="${T.limit}" aria-label="Limit price"></label></div>` : ''}</div>` : ''}
  <div class="tk-card">
    <div class="tk-lev">
      <div class="tk-lev__h"><strong>Leverage</strong><label class="lev-in" title="Type any leverage from 1× to ${MAX_LEV}×"><input id="tkLev" inputmode="numeric" value="${T.lev}" aria-label="Leverage, 1 to ${MAX_LEV}"><span>×</span></label></div>
      ${segHTML('tk-lev', LEVS.map(x => [String(x), x + '×']), String(T.lev))}
      <div class="tk-lev__size" data-tk="exp">Position size ${rs(k.exp, 0)}</div>
      <p data-tk="levnote">${levNote(k)}</p>
    </div>
  </div>
  <div class="tk-card">
    <div class="row"><span class="row__main"><span class="row__t">Take profit</span><span class="row__s" data-tk="tpnote">${T.tpOn ? `Closes when you're up ${rs(k.tp, 0)}` : 'Off · you decide when to close'}</span></span>
      ${T.tpOn ? `<span class="step-in"><button type="button" data-act="tk-tp" data-arg="-1" aria-label="Less">${ic('down')}</button><output data-tk="tp">${Math.round(T.tpPct * 100)}%</output><button type="button" data-act="tk-tp" data-arg="1" aria-label="More">${ic('up')}</button></span>` : ''}
      <input type="checkbox" class="switch" data-act="tk-tpon" ${T.tpOn ? 'checked' : ''} aria-label="Take profit"></div>
    <div class="row"><span class="row__main"><span class="row__t">Stop loss</span><span class="row__s" data-tk="slnote">${T.slOn ? `Closes if you lose ${rs(k.sl, 0)}` : `Off · you could lose the full ${rs(T.amt, 0)}`}</span></span>
      ${T.slOn ? `<span class="step-in"><button type="button" data-act="tk-sl" data-arg="-1" aria-label="Less">${ic('down')}</button><output data-tk="sl">${Math.round(T.slPct * 100)}%</output><button type="button" data-act="tk-sl" data-arg="1" aria-label="More">${ic('up')}</button></span>` : ''}
      <input type="checkbox" class="switch" data-act="tk-slon" ${T.slOn ? 'checked' : ''} aria-label="Stop loss"></div>
  </div>
  <div class="tk-summary" data-tk="sum">${tkSummary(k)}</div>
  <div class="sheet__cta">
    <p class="tk-legal">Perpetuals are INR-settled contracts with Bharat Liquid Pvt Ltd. Leverage can lose your full amount.</p>
    ${cta}
  </div>`;
}
function tkSummary(k) {
  return `<div><span>Worst case</span><strong class="down">−${rs(T.slOn ? Math.min(k.sl, T.amt) : T.amt, 0)}</strong></div>
    <div><span>Liquidation price</span><strong>${rs(k.liq)}</strong></div>
    ${T.tpOn ? `<div><span>Take profit at</span><strong>${rs(k.tpPx)}</strong></div>` : ''}
    ${T.slOn ? `<div><span>Stop loss at</span><strong>${rs(k.stopPx)}</strong></div>` : ''}
    <div><span>If ${k.m.n} moves 1% your way</span><strong class="up">+${rs(k.move1)}</strong></div>
    <div><span>Fee</span><strong>${rs(k.fee)}</strong></div>`;
}
function tkUpdate() {
  const k = tkMath(); const bad = T.amt > k.avail || T.amt < 100;
  const set = (n, h) => { const e = $(`[data-tk="${n}"]`); if (e) e.innerHTML = h; };
  set('avail', availNote(k));
  set('exp', `Position size ${rs(k.exp, 0)}`); const li = $('#tkLev'); if (li && document.activeElement !== li) li.value = T.lev;
  set('levnote', levNote(k));
  set('slnote', T.slOn ? `Closes if you lose ${rs(k.sl, 0)}` : `Off · you could lose the full ${rs(T.amt, 0)}`);
  set('tpnote', T.tpOn ? `Closes when you're up ${rs(k.tp, 0)}` : 'Off · you decide when to close');
  set('sum', tkSummary(k));
  $$('[data-act="tk-amt"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.arg === String(T.amt))));
  const sl = $('#slider'); if (sl) { sl.style.opacity = bad ? .35 : ''; sl.style.pointerEvents = bad ? 'none' : ''; }
}
function confirmTrade() {
  const k = tkMath();
  if (!S.kyc) { openSheet('kyc', { then: 'trade' }); return; }
  if (S.level === 'pro' && T.type === 'limit' && Math.abs(T.limit / k.m.px - 1) > .0005) {
    S.orders.unshift({ id: S.seq++, sym: T.sym, dir: T.dir, amt: T.amt, lev: T.lev, limit: T.limit, sl: T.slOn ? k.sl : 0, tp: T.tpOn ? k.tp : 0, t: now() });
    S.bal -= T.amt; save();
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
    <h3>${T.done.order ? 'Order placed' : `${dirWord(T.dir)} position open`}</h3>
    <p>${T.done.order ? `It opens if ${m.n} reaches ${rs(T.limit)}. Your ${rs(T.amt, 0)} is held until then.` : `${m.n} ${dirWord(T.dir)} with ${rs(T.amt, 0)} at ${T.lev}× leverage. We’ll tell you when it moves.`}</p>
    <div class="list">
      ${row({ tag: 'div', t: 'Entry price', end: `<span class="row__val num">${rs(T.done.order ? T.limit : k.at)}</span>`, chev: false })}
      ${row({ tag: 'div', t: 'Liquidation price', end: `<span class="row__val num">${rs(k.liq)}</span>`, chev: false })}
      ${row({ tag: 'div', t: 'Take profit', end: `<span class="row__val num">${T.tpOn ? rs(k.tpPx) : 'Off'}</span>`, chev: false })}
      ${row({ tag: 'div', t: 'Stop loss', end: `<span class="row__val num">${T.slOn ? rs(k.stopPx) : 'Off'}</span>`, chev: false })}
      ${row({ tag: 'div', t: 'Most you can lose', end: `<span class="row__val num">${rs(T.slOn ? k.sl : T.amt, 0)}</span>`, chev: false })}
    </div>
    <div class="duo"><button type="button" class="btn btn--soft" data-act="share-trade">${ic('share')}Share</button><button type="button" class="btn btn--ink" data-act="view-trades">${T.done.order ? 'Done' : 'View position'}</button></div>
  </div>`;
}

/* ---- Slider ---- */
function bindSlider() {
  const sl = $('#slider'); if (!sl) return; const knob = $('.slider__knob', sl), trail = $('.slider__trail', sl), label = $('.slider__label', sl);
  let x0 = null, dx = 0, lastX = 0, lastT = 0; const max = () => sl.clientWidth - knob.clientWidth - 10;
  const setX = v => { knob.style.translate = v + 'px 0'; trail.style.width = (v + knob.clientWidth + 10) + 'px'; label.style.opacity = Math.max(0, 1 - v / max() * 1.6); sl.style.setProperty('--p', (v / max()).toFixed(3)); };
  const spark = () => { const now2 = performance.now(); if (now2 - lastT < 28) return; lastT = now2; const d = document.createElement('i'); d.className = 'slider__spark'; d.style.left = (dx + 8 + Math.random() * 10) + 'px'; d.style.top = (14 + Math.random() * 34) + 'px'; d.style.setProperty('--dx', (-18 - Math.random() * 26) + 'px'); d.style.setProperty('--dy', ((Math.random() - .5) * 22) + 'px'); sl.appendChild(d); setTimeout(() => d.remove(), 650); };
  knob.addEventListener('pointerdown', e => { x0 = e.clientX; dx = 0; sl.classList.add('is-dragging'); knob.setPointerCapture(e.pointerId); });
  knob.addEventListener('pointermove', e => { if (x0 == null) return; dx = clamp(e.clientX - x0, 0, max()); setX(dx); if (Math.abs(dx - lastX) > 2) spark(); lastX = dx; });
  const commit = () => { sl.classList.add('is-done'); setX(max()); knob.innerHTML = loader(28); haptic(); setTimeout(confirmTrade, 900); };
  const end = () => { if (x0 == null) return; x0 = null; sl.classList.remove('is-dragging');
    if (dx >= max() - 6) commit();
    else { knob.style.translate = ''; trail.style.width = ''; label.style.opacity = ''; sl.style.removeProperty('--p'); } };
  knob.addEventListener('pointerup', end); knob.addEventListener('pointercancel', end);
  knob.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); commit(); } });
}
const haptic = () => { try { navigator.vibrate && navigator.vibrate(12); } catch (e) {} };

/* ---- Other sheets ---- */
function sheetPos({ id }) {
  const p = S.pos.find(x => x.id === id); if (!p) return `${sheetHead('Position')}<div class="empty"><h4>This position is closed</h4><p>Find it under History in Portfolio.</p></div>`;
  const m = MAP[p.sym], r = pnl(p), exp = p.amt * p.lev;
  return `${sheetHead(`${m.n} ${dirWord(p.dir)}`)}
  <div class="done" style="padding-top:6px">
    <div style="display:flex;justify-content:center;margin-bottom:14px">${logo(m, 1)}</div>
    <div class="bal ${cls(r)}" data-pnl="${p.id}">${rsS(r)}</div>
    <p data-pnlp="${p.id}" style="margin-bottom:22px">${pctS(r / p.amt)} on your ${rs(p.amt, 0)}</p>
  </div>
  <div class="list" style="margin-bottom:14px">
    ${row({ tag: 'div', t: 'Direction', end: `<span class="row__val"><span class="dir">${ic(dirIc(p.dir))}${dirWord(p.dir)} · ${p.lev}×</span></span>`, chev: false })}
    ${row({ tag: 'div', t: 'Entry price', end: `<span class="row__val num">${rs(p.entry)}</span>`, chev: false })}
    ${row({ tag: 'div', t: 'Price now', end: `<span class="row__val num" data-px="${p.sym}">${rs(m.px)}</span>`, chev: false })}
    ${row({ tag: 'div', t: 'Liquidation price', end: `<span class="row__val num">${rs(liqPx(p.entry, p.dir, p.lev))}</span>`, chev: false })}
    ${row({ tag: 'div', t: 'Take profit', end: `<span class="row__val num">${p.tp ? `${rs(p.entry * (1 + p.dir * p.tp / exp))} (+${rs(p.tp, 0)})` : 'Off'}</span>`, chev: false })}
    ${row({ tag: 'div', t: 'Stop loss', end: `<span class="row__val num">${p.sl ? `${rs(p.entry * (1 - p.dir * p.sl / exp))} (−${rs(p.sl, 0)})` : 'Off'}</span>`, chev: false })}
    ${row({ tag: 'div', t: 'Opened', end: `<span class="row__val">${ago(p.t)}${p.src !== 'you' ? ' · copied' : ''}</span>`, chev: false })}
  </div>
  <div class="sheet__cta"><div class="duo"><button type="button" class="btn btn--soft" data-act="open-mk-from-sheet" data-arg="${p.sym}">${ic('markets')}Chart</button><button type="button" class="btn btn--ink" data-act="close-pos" data-arg="${p.id}">Close position</button></div></div>`;
}
/* Demo payee details (prototype only) */
const PAYEE = { upi: 'bharatliquid@icici', name: 'Bharat Liquid Private Limited', acct: '000405112233', ifsc: 'ICIC0000004', bank: 'ICICI Bank · Mumbai' };
const userRef = () => 'BL' + (S.phone || '0000').slice(-4) + (S.name || 'X').slice(0, 3).toUpperCase();
function qrSVG(text, size = 176) {
  const N = 29, r = rng(text), on = Array.from({ length: N }, () => Array(N).fill(0));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) on[y][x] = r() > .52 ? 1 : 0;
  const finder = (ox, oy) => { for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) { const X = ox + x, Y = oy + y; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; const d = Math.max(Math.abs(x - 3), Math.abs(y - 3)); on[Y][X] = d === 4 || d === 2 ? 0 : 1; } };
  finder(0, 0); finder(N - 7, 0); finder(0, N - 7);
  for (let i = 8; i < N - 8; i++) { on[6][i] = i % 2 ? 0 : 1; on[i][6] = i % 2 ? 0 : 1; }
  for (let y = 11; y < 18; y++) for (let x = 11; x < 18; x++) on[y][x] = 0;
  let d = ''; on.forEach((rw, y) => rw.forEach((v, x) => { if (v) d += `M${x} ${y}h1v1h-1z`; }));
  return `<svg class="qr" width="${size}" height="${size}" viewBox="-2 -2 ${N + 4} ${N + 4}" role="img" aria-label="UPI QR code for ${esc(PAYEE.upi)}"><rect x="-2" y="-2" width="${N + 4}" height="${N + 4}" fill="#fff"/><path d="${d}" fill="#0a0a0a"/><rect x="11.5" y="11.5" width="6" height="6" rx="1.4" fill="#0a0a0a"/><text x="14.5" y="15.9" text-anchor="middle" font-size="4.2" font-weight="700" fill="#fff" font-family="-apple-system,Inter,sans-serif">BL</text></svg>`;
}
const copyRow = (label, val) => `<div class="row"><span class="row__main"><span class="row__s">${label}</span><span class="row__t num">${esc(val)}</span></span><button type="button" class="nav-btn" data-act="copy" data-arg="${esc(val)}" aria-label="Copy ${label}">${ic('copy')}</button></div>`;
function sheetAdd(ctx) {
  if (!S.kyc) return sheetKyc(Object.assign(ctx, { then: 'add' }));
  const amt = ctx.amt ?? 5000, meth = ctx.meth || 'upi';
  if (ctx.state === 'wait') return `${sheetHead('Add money')}${loadingHTML('Confirming your payment', `Matching reference ${esc(ctx.ref)} with ${rs(amt, 0)} from ${esc(bankMask())}.`)}`;
  if (ctx.state === 'done') return `${sheetHead('')}<div class="done"><div class="done__mark">${ic('check')}</div><h3>${rs(amt, 0)} added</h3><p>Reference ${esc(ctx.ref)} confirmed. Your balance is ${rs(S.bal, 0)}.</p>${T && !T.done ? `<button type="button" class="btn btn--ink" data-act="sheet" data-arg="trade">Continue to ${MAP[T.sym].n} ${dirWord(T.dir)}</button>` : `<button type="button" class="btn btn--ink" data-act="close-go" data-arg="markets">Explore markets</button>`}<div style="height:10px"></div><button type="button" class="btn btn--soft" data-close-sheet>Done</button></div>`;
  if (ctx.state === 'pay') {
    const err = ctx.err ? `<span class="field__err">${ctx.err}</span>` : '';
    return `${sheetHead(meth === 'upi' ? 'Pay by UPI' : 'Bank transfer', { left: `<button type="button" class="sheet__close" data-act="add-back" aria-label="Back">${ic('back')}</button>` })}
    <div class="pay-amt"><span class="row__s">Amount to pay</span><strong class="num">${rs(amt, 0)}</strong></div>
    ${meth === 'upi' ? `
      <div class="qr-card">${qrSVG(PAYEE.upi + amt)}<p>Scan with any UPI app</p></div>
      <div class="list" style="margin-bottom:12px">${copyRow('UPI ID', PAYEE.upi)}${row({ tag: 'div', t: PAYEE.name, s: 'Payee name shown in your UPI app', chev: false })}</div>`
    : `<div class="list" style="margin-bottom:12px">${copyRow('Account name', PAYEE.name)}${copyRow('Account number', PAYEE.acct)}${copyRow('IFSC', PAYEE.ifsc)}${row({ tag: 'div', t: PAYEE.bank, s: 'Current account · IMPS, NEFT or RTGS', chev: false })}${copyRow('Add this in remarks', userRef())}</div>`}
    <p class="group-note" style="margin:0 4px 16px">${ic('lock', 'i--xs')} Pay only from ${esc(bankMask())}. Payments from other accounts are returned. Demo details for this prototype.</p>
    <label class="field ${ctx.err ? 'is-err' : ''}"><span>${meth === 'upi' ? 'UPI reference number (UTR)' : 'Transaction reference (UTR)'}</span><input id="payRef" inputmode="${meth === 'upi' ? 'numeric' : 'text'}" autocomplete="off" placeholder="${meth === 'upi' ? '12-digit number from your UPI app' : 'From your bank’s confirmation'}" value="${esc(ctx.ref || '')}">${err}</label>
    <p class="group-note" style="margin:6px 4px 0">${meth === 'upi' ? 'Find it in your UPI app under the payment’s details.' : 'IMPS shows a 12-digit number; NEFT and RTGS show 16 characters.'}</p>
    <div class="sheet__cta"><button type="button" class="btn btn--ink" data-act="add-confirm">I’ve paid · Add ${rs(amt, 0)}</button></div>`;
  }
  return `${sheetHead('Add money')}
  <div class="amt-big"><div class="amt-big__in"><span>₹</span><input id="addAmt" inputmode="numeric" value="${inr0.format(amt)}" aria-label="Amount" data-autofocus></div><div class="row__s" data-add-note>No fees</div></div>
  <div class="tk-chips" style="margin:14px 0 22px">${[1000, 5000, 10000, 25000].map(v => `<button type="button" class="chip" data-act="add-amt" data-arg="${v}" aria-pressed="${amt === v}">₹${inr0.format(v)}</button>`).join('')}</div>
  <div class="group-label" style="margin-left:4px">Pay with</div>
  <div class="list" style="margin-bottom:10px">
    <button type="button" class="row row--ico" data-act="add-meth" data-arg="upi"><span class="row__ico">${ic('phone')}</span><span class="row__main"><span class="row__t">UPI</span><span class="row__s">Scan a QR code or pay to our UPI ID</span></span><span class="radio ${meth === 'upi' ? 'is-on' : ''}"></span></button>
    <button type="button" class="row row--ico" data-act="add-meth" data-arg="bank"><span class="row__ico">${ic('bank')}</span><span class="row__main"><span class="row__t">Bank transfer</span><span class="row__s">IMPS, NEFT or RTGS to our account</span></span><span class="radio ${meth === 'bank' ? 'is-on' : ''}"></span></button>
  </div>
  <p class="group-note" style="margin:0 4px 6px">${ic('lock', 'i--xs')} Only from your verified ${esc(bankMask())}. Withdrawals go back to the same account.</p>
  <div class="sheet__cta"><button type="button" class="btn btn--ink" data-act="add-next">Continue</button></div>`;
}
function sheetWithdraw(ctx) {
  if (!S.kyc) return sheetKyc(Object.assign(ctx, { then: 'withdraw' }));
  if (ctx.state === 'done') return `${sheetHead('')}<div class="done"><div class="done__mark">${ic('check')}</div><h3>On its way</h3><p>${rs(ctx.amt, 0)} to ${esc(bankMask())}. Usually arrives in about 30 minutes.</p><button type="button" class="btn btn--ink" data-close-sheet>Done</button></div>`;
  const avail = S.bal;
  if (avail < 100) return `${sheetHead('Withdraw')}<div class="empty" style="padding:30px 10px 40px">${ic('bank')}<h4>Nothing to withdraw yet</h4><p>Your free balance is ${rs(avail, 0)}. Money in open positions comes back when you close them.</p></div><button type="button" class="btn btn--ink" data-act="sheet" data-arg="add">Add money</button>`;
  const amt = ctx.amt ?? Math.floor(avail);
  return `${sheetHead('Withdraw')}
  <div class="amt-big"><div class="amt-big__in"><span>₹</span><input id="wdAmt" inputmode="numeric" value="${inr0.format(amt)}" aria-label="Amount" data-autofocus></div><div class="row__s" data-wd-note>${rs(avail, 0)} available</div></div>
  <div class="list" style="margin:22px 0 10px">${row({ tag: 'div', ico: 'bank', t: esc(bankMask()), s: `${esc(S.bank.holder)} · verified`, chev: false })}</div>
  <div class="sheet__cta"><button type="button" class="btn btn--ink" data-act="wd-go">Withdraw to bank</button></div>`;
}
const BANKS = { HDFC: 'HDFC Bank', ICIC: 'ICICI Bank', SBIN: 'SBI', UTIB: 'Axis Bank', KKBK: 'Kotak Bank', PUNB: 'PNB', BARB: 'Bank of Baroda', YESB: 'Yes Bank', IDFB: 'IDFC First' };
const KYC_FIELDS = [
  ['pan', 'PAN', 'ABCDE1234F', 'text', v => /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(v) || '10 characters, like ABCDE1234F'],
  ['aadhaar', 'Aadhaar number', '12 digits · OTP via DigiLocker', 'numeric', v => /^\d{12}$/.test(v.replace(/\s/g, '')) || 'Enter all 12 digits'],
  ['holder', 'Account holder name', 'As printed on your passbook', 'text', v => v.trim().length > 2 || 'Enter the name on your bank account'],
  ['acct', 'Bank account number', '9 to 18 digits', 'numeric', v => /^\d{9,18}$/.test(v) || '9 to 18 digits, no spaces'],
  ['ifsc', 'IFSC', 'HDFC0001234', 'text', v => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(v) || '11 characters, like HDFC0001234'],
];
const maskPhone = () => '+91 ••••• ' + ((S.phone || '9876543210').replace(/\D/g, '').slice(-5) || '43210');
const maskEmail = () => { const [u, d] = (S.email || 'you@example.com').split('@'); return (u || 'y')[0] + '•••@' + (d || 'example.com'); };
function sheetKyc(ctx) {
  if (ctx.state === 'wait') return `${sheetHead('Verify')}${loadingHTML(ctx.otpDone ? 'Verifying' : 'Sending codes', ctx.otpDone ? 'Checking your PAN, Aadhaar via DigiLocker, and sending ₹1 to your bank account to confirm it.' : `To ${esc(maskPhone())} and ${esc(maskEmail())}.`)}`;
  if (ctx.state === 'otp') return `${sheetHead('Verify', { left: `<button type="button" class="sheet__close" data-act="kyc-back" aria-label="Back">${ic('back')}</button>` })}
  <h2 class="sheet__h">Enter the codes we sent</h2>
  <p class="sheet__p">One code to your mobile, one to your email. This confirms both belong to you.</p>
  <div class="fields">
    <label class="field"><span>Mobile OTP · sent to ${esc(maskPhone())}</span><input class="otp" data-otp="m" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="••••••" value="${esc(ctx.om || '')}" data-autofocus></label>
    <label class="field"><span>Email OTP · sent to ${esc(maskEmail())}</span><input class="otp" data-otp="e" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="••••••" value="${esc(ctx.oe || '')}"></label>
  </div>
  <p class="group-note" style="margin:0 4px">Didn’t get them? <button type="button" class="link-more" data-act="otp-resend">Resend codes</button></p>
  <div class="sheet__cta"><button type="button" class="btn btn--ink" data-act="otp-go">${ic('check')}Verify &amp; continue</button></div>`;
  const f = ctx.f || (ctx.f = { holder: S.name || '' }), e = ctx.e || {};
  return `${sheetHead('Verify')}
  <h2 class="sheet__h">${ctx.then === 'trade' ? 'One step before your first position' : 'Verify your ID and bank'}</h2>
  <p class="sheet__p">Indian rules ask us to confirm who you are and where your money comes from. You only do this once.</p>
  <div class="group-label" style="margin-left:4px">Identity</div>
  <div class="fields">${KYC_FIELDS.slice(0, 2).map(fieldHTML(f, e)).join('')}</div>
  <div class="group-label" style="margin-left:4px">Bank account</div>
  <div class="fields">${KYC_FIELDS.slice(2).map(fieldHTML(f, e)).join('')}</div>
  <p class="group-note" style="margin:0 4px">${ic('lock', 'i--xs')} Money can only come from, and go back to, this account. Encrypted, and shared with regulators only when the law requires it.</p>
  <div class="sheet__cta"><button type="button" class="btn btn--ink" data-act="kyc-go">${ic('shield')}Verify</button></div>`;
}
const fieldHTML = (f, e) => ([k, label, ph, mode]) => `<label class="field ${e[k] ? 'is-err' : ''}"><span>${label}</span><input data-kyc="${k}" inputmode="${mode}" autocomplete="off" autocapitalize="${mode === 'text' && k !== 'holder' ? 'characters' : 'words'}" placeholder="${ph}" value="${esc(f[k] || '')}">${e[k] ? `<span class="field__err">${e[k]}</span>` : ''}</label>`;
function sheetInvite() {
  return `${sheetHead('Invite friends')}
  <div class="done" style="padding-top:4px"><div class="done__mark" style="animation:none">${ic('gift')}</div><h3>Give ₹100, get ₹100</h3><p>When a friend signs up with your link and makes their first real trade, you both get ₹100 trading credit.</p></div>
  <div class="list" style="margin-bottom:14px">
    <button type="button" class="row" data-act="copy-code"><span class="row__main"><span class="row__s">Your link</span><span class="row__t">${invLink()}</span></span>${ic('copy')}</button>
  </div>
  <div class="stats" style="margin:0 0 18px"><div><span>Invited</span><strong>${S.invited}</strong></div><div><span>Traded</span><strong>${S.invited}</strong></div><div><span>Earned</span><strong>${rs(S.credit, 0)}</strong></div></div>
  <div class="sheet__cta"><button type="button" class="btn btn--ink" data-act="share-invite">${ic('share')}Share invite</button><div style="height:8px"></div><button type="button" class="btn btn--soft" data-act="sim-friend">Simulate a friend joining</button></div>`;
}
function sheetNotifs() {
  const items = [
    ['shield', 'Stop loss is on by default', 'Every new trade gets a stop at 20% of what you put in. Change it on the ticket.', '2 min ago'],
    ['cal', 'NVIDIA reports tonight', '64% of traders are Long. Earnings often move the price 8%.', '1 h ago'],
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
    <div class="row"><span class="row__main"><span class="row__t">Market</span></span><div class="chips" style="margin:0;padding:0;max-width:220px">${S.watch.concat(MK.map(x => x.s).filter(s => !S.watch.includes(s))).slice(0, 6).map(s => `<button type="button" class="chip" data-act="al-sym" data-arg="${s}" aria-pressed="${s === sym}" style="height:30px;font-size:14px;gap:6px;padding-left:5px">${logoSm(MAP[s])}${MAP[s].n}</button>`).join('')}</div></div>
    <div class="row"><span class="row__main"><span class="row__t">Tell me when it goes</span></span>${segHTML('al-op', [['above', 'Above'], ['below', 'Below']], op)}</div>
    <div class="row"><span class="row__main"><span class="row__t">Price</span><span class="row__s">Now ${rs(m.px)}</span></span><label class="limit-in">₹<input id="alVal" inputmode="decimal" value="${val}" aria-label="Alert price"></label></div>
  </div>
  <button type="button" class="btn btn--ink" data-act="al-add" style="margin:6px 0 24px">${ic('bell')}Create alert</button>
  <div class="group-label" style="margin-left:4px">Your alerts</div>
  <div class="list">${list.length ? list.map(a => row({ tag: 'div', ico: a.fired ? 'check' : 'bell', icoSoft: true, t: `${MAP[a.sym].n} ${a.op} ${rs(a.val)}`, s: a.fired ? 'Triggered ' + ago(a.fired) : 'Push and WhatsApp', chev: false })).join('') : `<div class="empty" style="padding:24px"><p>No alerts yet. They arrive even when the app is closed.</p></div>`}</div>`;
}
const RULES = [
  ['lock', 'Lock in profits', 'Close any trade that is up 25%', 'repeat'],
  ['night', 'Night guard', 'Tighten stop losses 11 PM – 7 AM', 'moon'],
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
  const real = S.hist; const gain = real.reduce((a, h) => a + h.pnl, 0);
  return `${sheetHead('Tax report')}
  <h2 class="sheet__h">FY 2026–27</h2>
  <p class="sheet__p">Every closed position this financial year, ready for your return.</p>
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
  <div class="list" style="margin-bottom:18px">${trades.map(x => `<div class="row row--mk">${logo(x.m)}<span class="row__main"><span class="row__t">${x.m.n}</span><span class="row__s"><span class="dir">${ic(dirIc(x.d))}${dirWord(x.d)}</span></span></span><span class="row__end"><span class="row__t ${cls(x.p)}">${pctS(x.p)}</span></span></div>`).join('')}</div>
  <div class="tk-card">
    <div class="row"><span class="row__main"><span class="row__t">Amount per trade</span></span>${segHTML('cp-amt', [['500', '₹500'], ['1000', '₹1,000'], ['2500', '₹2,500']], String(sheetCtx.amt || '1000'))}</div>
    <div class="row"><span class="row__main"><span class="row__t">Stop copying if I lose</span></span><span class="row__val">₹2,000</span></div>
  </div>
  <div class="sheet__cta"><button type="button" class="btn ${on ? 'btn--soft' : 'btn--ink'}" data-act="follow" data-arg="${id}">${on ? 'Stop copying' : `${ic('users')}Start copying`}</button></div>`;
}
const LEARN_BODY = {
  updown: ['Long or Short', 'Every position here answers one question: will the price rise or fall?', [['Pick a market', 'Bitcoin, gold, NVIDIA, the US 500…'], ['Go Long or Short', 'Long if you think it rises. Short if you think it falls.'], ['Put in rupees', 'From ₹100. Close any time, day or night.']], 'These are perpetual contracts (“perps”): they follow the real price, never expire, and settle in rupees.'],
  mult: ['Leverage', 'Leverage makes your position bigger than the money you put in, up to 20×.', [['₹1,000 at 1×', 'A 5% move = ₹50 gain or loss.'], ['₹1,000 at 5×', 'The same 5% move = ₹250.'], ['Watch the liquidation price', 'At 20×, a 4.5% move against you closes the position.']], 'Losses grow just as fast as gains. Most beginners stay at 1× to 3× for their first month.'],
  stop: ['Stop loss', 'A stop loss closes your position automatically before losses get bigger than you’re comfortable with.', [['It’s on by default', 'Set at 20% of what you put in.'], ['You choose the limit', 'Make it tighter or wider when you open a position.'], ['Works while you sleep', 'It acts even when the app is closed.']], 'In very fast markets the closing price can be a little worse than the stop.'],
  funding: ['Hourly funding', 'Perps never expire, so every hour a tiny fee moves between Long and Short traders to keep the price honest.', [['Usually very small', 'Around 0.01% of your position size per hour.'], ['Can be paid or earned', 'If most people are Long, Longs pay Shorts.'], ['Shown in Portfolio', 'Every payment is listed for your records.']], 'For positions you hold a few hours, funding barely matters.'],
  risk: ['Risks, in plain words', 'We’d rather you understand these before your first position.', [['You can lose what you put in', 'With leverage, faster than you expect.'], ['Prices move 24/7', 'Including while you sleep. Use a stop loss.'], ['It’s a contract, not ownership', 'You hold a rupee contract with BharatLiquid, not the asset itself.']], 'Start small, keep leverage low and the stop loss on.'],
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
  <div class="sheet__cta"><button type="button" class="btn btn--ink" data-act="trade" data-arg="BTC" data-dir="1">Try Bitcoin Long from ₹100</button></div>`;
}
/* AI copilot (rule-based demo) */
const AI = [];
function aiAnswer(q) {
  const s = q.toLowerCase();
  const m = MK.find(x => s.includes(x.n.toLowerCase()) || s.includes(x.s.toLowerCase()) || (x.s === 'GOLD' && s.includes('fed')));
  if (s.includes('fund')) return { a: 'Funding is a tiny hourly fee between Long and Short traders, usually around <strong>0.01% per hour</strong>. If most people are Long, Longs pay. It barely matters for trades you hold a few hours.' };
  if (s.includes('safe') || s.includes('first')) return { a: 'A calm first trade: <strong>US 500 Long, ₹1,000, 1× leverage</strong>, stop loss on. The US 500 is the steadiest market here, so moves are small and easy to follow.', t: { sym: 'US500', dir: 1 } };
  if (m) { const c = dayChg(m), dir = c >= 0 ? 1 : -1; return { a: `${m.n} is <strong>${c >= 0 ? 'up' : 'down'} ${Math.abs(c * 100).toFixed(2)}%</strong> today at ${rs(m.px)}. ${m.mood}% of traders here are Long.${m.s === 'GOLD' ? ' Last 6 times the Fed cut rates, gold rose 1–2% over the next two days in 4 of them.' : ''} If you agree, keep leverage low and the stop loss on.`, t: { sym: m.s, dir: m.s === 'GOLD' ? 1 : dir } }; }
  return { a: 'I can explain any market, how a trade works, or suggest a careful first trade. Try naming a market like <strong>Bitcoin</strong>, <strong>gold</strong> or <strong>Tesla</strong>.' };
}
function sheetAi() {
  const sug = ['Gold if the Fed cuts rates', 'Is Bitcoin up today?', 'Explain funding simply', 'A safe first trade'];
  return `${sheetHead(`<span class="dir">${ic('sparkle', 'i--sm')} Ask</span>`)}
  <div id="aiLog">
    <div class="bubble bubble--ai">Hi ${esc(S.name || 'there')}. Ask me about any market in plain words. I explain, you decide.</div>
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

/* ---------------- Account: welcome, create, log in ---------------- */
const AU = { step: 'welcome', exp: 'new', interests: ['crypto', 'stocks'], name: '', phone: '', email: '', e: {} };
const AU_STEPS = ['exp', 'int', 'details'];
function renderOnboard() {
  const el = $('#onboard'); el.classList.toggle('is-on', !S.auth);
  if (S.auth) { el.innerHTML = ''; return; }
  const dark = document.documentElement.dataset.theme === 'dark';
  const i = AU_STEPS.indexOf(AU.step);
  const top = `<div class="ob__top"><button type="button" class="nav-back" data-act="au-back" aria-label="Back">${ic('back')}</button><div class="ob__dots">${AU_STEPS.map((_, k) => `<span class="${k === i ? 'is-on' : ''}"></span>`).join('')}</div><span style="width:44px"></span></div>`;
  const f = (k, label, ph, mode, extra = '') => `<label class="field ${AU.e[k] ? 'is-err' : ''}"><span>${label}</span><div class="field__in">${extra}<input data-au="${k}" inputmode="${mode}" placeholder="${ph}" value="${esc(AU[k])}" autocomplete="${{ name: 'name', phone: 'tel-national', email: 'email' }[k]}"></div>${AU.e[k] ? `<span class="field__err">${AU.e[k]}</span>` : ''}</label>`;
  const S2 = {
    loading: () => `<div class="ob ob--loading">${loader(72)}<h3>${esc(AU.msg || 'Loading')}</h3><p class="ob__lead">${esc(AU.sub || '')}</p></div>`,
    welcome: () => `<div class="ob"><img class="ob__logo logo-img" src="assets/logo-${dark ? 'light' : 'dark'}.svg" alt="BharatLiquid" width="150" height="26">
      <div class="ob__hero"><h2>The world’s markets, in rupees.</h2><p class="ob__lead">Bitcoin, gold, NVIDIA and the US 500. Go Long or Short, pay by UPI, start with ₹100.</p>
      <ul class="ob__points">
        <li>${ic('eye')}<div><strong>Look around first</strong><span>Browse every market before you verify anything.</span></div></li>
        <li>${ic('shield')}<div><strong>A stop loss on every position</strong><span>You always see your worst case in rupees.</span></div></li>
        <li>${ic('phone')}<div><strong>UPI in, bank out</strong><span>No dollars, no crypto wallet needed.</span></div></li>
      </ul></div>
      <div class="ob__foot"><button type="button" class="btn btn--ink" data-act="au-create">Create account</button><button type="button" class="btn btn--soft" data-act="au-login">Log in</button></div></div>`,
    exp: () => `<div class="ob">${top}
      <h3>Have you traded before?</h3><p class="ob__lead" style="margin-bottom:0">We’ll set the app up to match. You can change this later.</p>
      <div class="ob__opts">${[['new', 'sparkle', 'Never', 'Show me the basics as I go'], ['some', 'markets', 'A little', 'Stocks or mutual funds, maybe some crypto'], ['pro', 'bolt', 'Yes, regularly', 'Futures, options or perps']].map(([k, ii, t, ss]) => `<button type="button" class="ob__opt" data-act="au-exp" data-arg="${k}" aria-pressed="${AU.exp === k}">${ic(ii)}<span><strong>${t}</strong><span>${ss}</span></span></button>`).join('')}</div>
      <div style="flex:1"></div><div class="ob__foot"><button type="button" class="btn btn--ink" data-act="au-next">Continue</button></div></div>`,
    int: () => `<div class="ob">${top}
      <h3>What catches your eye?</h3><p class="ob__lead" style="margin-bottom:0">Pick any. We’ll put them on your watchlist.</p>
      <div class="ob__grid">${[['crypto', 'bolt', 'Crypto', 'Bitcoin, Ethereum'], ['stocks', 'markets', 'US stocks', 'NVIDIA, Tesla, Apple'], ['metal', 'star', 'Gold & silver', 'Priced per gram'], ['index', 'pie', 'Indices', 'US 500, Tech 100']].map(([k, ii, t, ss]) => `<button type="button" class="ob__opt" data-act="au-int" data-arg="${k}" aria-pressed="${AU.interests.includes(k)}">${ic(ii)}<span><strong>${t}</strong><span>${ss}</span></span></button>`).join('')}</div>
      <div style="flex:1"></div><div class="ob__foot"><button type="button" class="btn btn--ink" data-act="au-next" ${AU.interests.length ? '' : 'disabled'}>Continue</button></div></div>`,
    details: () => `<div class="ob">${top}
      <h3>Your details</h3><p class="ob__lead" style="margin-bottom:4px">We’ll send updates on your positions and payments here.</p>
      <div class="fields">${f('name', 'Full name', 'Full name as on your PAN', 'text')}${f('phone', 'Mobile number', '98765 43210', 'numeric', '<span class="field__pre">+91</span>')}${f('email', 'Email', 'you@example.com', 'email')}</div>
      <p class="group-note" style="margin:0 4px">${ic('lock', 'i--xs')} ID and bank details are only asked when you open your first position.</p>
      <div style="flex:1"></div><div class="ob__foot"><button type="button" class="btn btn--ink" data-act="au-finish">Create account</button><p class="tk-legal">By continuing you agree to the Terms and Risk disclosure.</p></div></div>`,
  };
  el.innerHTML = S2[AU.step]();
}
const PICK = { crypto: ['BTC', 'ETH'], stocks: ['NVDA', 'TSLA'], metal: ['GOLD', 'SILVER'], index: ['US500', 'US100'] };
function startSession(extra) {
  const theme = S.theme; S = Object.assign(fresh(), { theme }, extra);
  for (const k of Object.keys(DV)) delete DV[k];
  stack.splice(0).forEach(p => p.el.remove()); AI.length = 0;
  save(); renderOnboard(); goTab('home');
}
function withLoading(msg, sub, fn) {
  Object.assign(AU, { step: 'loading', msg, sub }); renderOnboard();
  setTimeout(() => { fn(); AU.step = 'welcome'; }, 1800);
}
function finishCreate() {
  const ph = AU.phone.replace(/\D/g, '') || '9876543210';
  const name = AU.name.trim() || 'Demo User', email = AU.email.trim() || 'you@example.com';
  const interests = AU.interests.length ? AU.interests : ['crypto'];
  withLoading('Setting up your account', 'Building your watchlist and home screen.', () => {
    startSession({ auth: 'new', name, phone: ph, email, exp: AU.exp, level: AU.exp === 'pro' ? 'pro' : 'simple', interests, watch: [...new Set(interests.flatMap(k => PICK[k]))].slice(0, 5) });
    setTimeout(() => toast(`Welcome, ${esc(name.split(' ')[0])}`, 'wave'), 400);
  });
}
function demoLogin() {
  withLoading('Logging you in', 'Fetching your balance and positions.', () => {
    startSession({ auth: 'login', name: 'Aarav Sharma', phone: '9876543210', email: 'aarav@example.com', level: 'simple', exp: 'some', kyc: true, pan: 'ABCPS1234K',
      bank: { name: 'HDFC Bank', holder: 'Aarav Sharma', acct: '50100234214821', ifsc: 'HDFC0001234' }, bal: 25000,
      deposits: [{ amt: 25000, via: 'UPI', ref: '432187650912', t: now() - 864e5 * 2 }] });
    openPos({ sym: 'BTC', dir: 1, amt: 2000, lev: 3, sl: 400, at: MAP.BTC.px * .988 });
    openPos({ sym: 'GOLD', dir: -1, amt: 1500, lev: 2, sl: 300, at: MAP.GOLD.px * 1.004 });
    render(); setTimeout(() => toast('Welcome back, Aarav', 'wave'), 400);
  });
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
    case 'logout': if (await confirmBox({ title: 'Log out?', msg: 'You’ll need your mobile number to log back in.', ok: 'Log out', destructive: true })) { closeSheet(); S.auth = null; save(); Object.assign(AU, { step: 'welcome', e: {} }); renderOnboard(); } break;
    case 'ctype': { S.chart = arg; save(); const p = stack[stack.length - 1]; if (p) { $$('[data-act="ctype"]', p.el).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.arg === arg))); const el = $('.dchart', p.el); if (el) drawDetail(el); } break; }
    case 'copy': copy(arg, 'Copied'); break;
    case 'hide':    case 'hide': S.hide = !S.hide; save(); render(); break;
    case 'level': S.level = arg; save(); render(); break;
    case 'theme': S.theme = arg; save(); applyTheme(); render(); break;
    case 'watch': { const i = S.watch.indexOf(arg); i < 0 ? S.watch.push(arg) : S.watch.splice(i, 1); save(); render(); toast(i < 0 ? 'Added to watchlist' : 'Removed from watchlist', 'star'); break; }
    case 'range': { const p = stack[stack.length - 1]; if (p) { DV[p.sym] = arg; paint(p.el, viewMarket(p.sym), true); } break; }
    case 'pos': openSheet('pos', { id: +arg }); break;
    case 'trade': newTicket(arg, +b.dataset.dir || 1); openSheet('trade'); break;
    case 'sheet': openSheet(arg, { id: b.dataset.id, sym: b.dataset.sym, then: b.dataset.then }); break;
    case 'toast': toast(arg, 'check'); break;
    case 'reset': if (await confirmBox({ title: 'Restart the demo?', msg: 'This logs you out and clears this browser’s demo data.', ok: 'Restart', destructive: true })) { try { localStorage.removeItem(KEY); } catch (er) {} location.reload(); } break;
    case 'cancel-order': { const i = S.orders.findIndex(o => o.id === +arg); if (i > -1 && await confirmBox({ title: 'Cancel this order?', msg: 'The money held for it goes back to your balance.', ok: 'Cancel order', destructive: true })) { S.bal[S.orders[i].mode] += S.orders[i].amt; S.orders.splice(i, 1); save(); render(); toast('Order cancelled'); } break; }
    // ticket
    case 'tk-dir': T.dir = +arg; renderSheet(); break;
    case 'tk-amt': T.amt = arg === 'max' ? Math.floor(S.bal) : +arg; const inp = $('#tkAmt'); if (inp) inp.value = inr0.format(T.amt); tkUpdate(); break;
    case 'tk-lev': T.lev = +arg; { const li = $('#tkLev'); if (li) li.value = arg; } $$('[data-act="tk-lev"]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.arg === arg))); tkUpdate(); break;
    case 'tk-type': T.type = arg; renderSheet(); break;
    case 'tk-sl': T.slPct = clamp(Math.round((T.slPct + +arg * .05) * 100) / 100, .05, .9); $('[data-tk="sl"]').textContent = Math.round(T.slPct * 100) + '%'; tkUpdate(); break;
    case 'tk-tp': T.tpPct = clamp(Math.round((T.tpPct + +arg * .05) * 100) / 100, .05, 3); $('[data-tk="tp"]').textContent = Math.round(T.tpPct * 100) + '%'; tkUpdate(); break;
    case 'tk-slon': T.slOn = b.checked; renderSheet(); break;
    case 'tk-tpon': T.tpOn = b.checked; renderSheet(); break;
    case 'view-trades': closeSheet(); if (!T.done.order && !stack.length) goTab('portfolio'); break;
    case 'share-trade': shareText(`I just went ${dirWord(T.dir)} on ${MAP[T.sym].n} on BharatLiquid.`); break;
    case 'close-pos': {
      const p = S.pos.find(x => x.id === +arg); if (!p) break; const back = p.amt + pnl(p);
      if (await confirmBox({ title: `Close ${MAP[p.sym].n} ${dirWord(p.dir)}?`, msg: `You’ll get back about ${rs(back, 0)} (${rsS(pnl(p))}).`, ok: 'Close' })) { const r = closePos(p.id); closeSheet(); render(); toast(`Closed · ${rsS(r)}`); haptic(); }
      break;
    }
    // money
    case 'add-amt': sheetCtx.amt = +arg; renderSheet(); break;
    case 'add-meth': sheetCtx.meth = arg; renderSheet(); break;
    case 'add-next': { const amt = sheetCtx.amt || 5000; sheetCtx.amt = amt; sheetCtx.meth = sheetCtx.meth || 'upi'; sheetCtx.state = 'pay'; sheetCtx.err = ''; renderSheet(); $('#sheetBody').scrollTop = 0; break; }
    case 'add-back': sheetCtx.state = ''; sheetCtx.err = ''; renderSheet(); break;
    case 'add-confirm': {
      const ref = ($('#payRef')?.value || '').trim().toUpperCase() || String(Math.floor(1e11 + Math.random() * 9e11)); sheetCtx.ref = ref;
      const amt = sheetCtx.amt; sheetCtx.state = 'wait'; renderSheet();
      setTimeout(() => { if (sheetKind !== 'add') return; S.bal += amt; S.deposits.unshift({ amt, via: sheetCtx.meth === 'upi' ? 'UPI' : 'bank transfer', ref, t: now() }); save(); if (T && !T.done && T.amt < 1000 && S.bal >= 1000) T.amt = 1000; sheetCtx.state = 'done'; renderSheet(); render(); haptic(); }, 2000); break; }
    case 'wd-go': { const amt = clamp(sheetCtx.amt ?? Math.floor(S.bal), 0, S.bal); if (amt < 1) { toast('Nothing to withdraw', 'info'); break; } S.bal -= amt; S.deposits.unshift({ amt: -amt, via: 'bank', t: now() }); save(); sheetCtx = { state: 'done', amt }; renderSheet(); render(); break; }
    case 'kyc-go': {
      const f = sheetCtx.f || {}; $$('[data-kyc]').forEach(x => { f[x.dataset.kyc] = x.value.trim(); }); sheetCtx.f = f; sheetCtx.e = {};
      sheetCtx.state = 'wait'; sheetCtx.otpDone = false; renderSheet();
      setTimeout(() => { if (!['kyc', 'add', 'withdraw'].includes(sheetKind)) return; sheetCtx.state = 'otp'; renderSheet(); toast('Codes sent', 'phone'); }, 1300); break; }
    case 'kyc-back': sheetCtx.state = ''; renderSheet(); break;
    case 'otp-resend': toast('New codes sent', 'phone'); break;
    case 'otp-go': {
      const f = sheetCtx.f || {}, then = sheetCtx.then; sheetCtx.state = 'wait'; sheetCtx.otpDone = true; renderSheet();
      setTimeout(() => { if (!['kyc', 'add', 'withdraw'].includes(sheetKind)) return;
        const ifsc = (f.ifsc || 'HDFC0001234').toUpperCase(), acct = (f.acct || '').replace(/\D/g, '') || '50100234214821';
        S.kyc = true; S.pan = (f.pan || 'ABCDE1234F').toUpperCase(); S.bank = { name: BANKS[ifsc.slice(0, 4)] || ifsc.slice(0, 4) + ' Bank', holder: f.holder || S.name || 'Account holder', acct: acct.length >= 4 ? acct : acct.padStart(4, '0'), ifsc };
        save(); render(); toast(`Verified · ${esc(bankMask())} linked`, 'shield');
        if (then === 'withdraw') openSheet('withdraw', {}); else openSheet('add', {}); }, 1800); break; }
    case 'copy-code': copy(invLink()); break;
    case 'share-invite': shareText('Join me on BharatLiquid, we both get ₹100: ' + invLink()); break;
    case 'sim-friend': S.invited++; S.credit += 100; S.bal += 100; save(); renderSheet(); render(); toast('Friend traded · ₹100 credit added', 'gift'); break;
    case 'follow': { const i = S.follows.indexOf(arg); i < 0 ? S.follows.push(arg) : S.follows.splice(i, 1); save(); renderSheet(); render(); toast(i < 0 ? `Copying ${TRADERS.find(t => t.id === arg).n}` : 'Stopped copying', 'users');
      if (i < 0) setTimeout(() => { const m = MAP[['BTC', 'GOLD', 'US500', 'NVDA'][S.follows.length % 4]]; const p = openPos({ sym: m.s, dir: 1, amt: +(sheetCtx.amt || 1000), lev: 2, sl: 200, src: arg }); if (p) { render(); toast(`Copied: ${m.n} Long`, 'users'); } }, 3500);
      break; }
    case 'cp-amt': sheetCtx.amt = arg; renderSheet(); break;
    case 'rule': S.rules[arg] = b.checked; save(); setTimeout(renderSheet, 250); if (b.checked) toast('Running in Shadow mode', 'repeat'); break;
    case 'al-sym': sheetCtx.sym = arg; sheetCtx.val = undefined; renderSheet(); break;
    case 'al-op': sheetCtx.op = arg; sheetCtx.val = undefined; renderSheet(); break;
    case 'al-add': { const sym = sheetCtx.sym || 'BTC', op = sheetCtx.op || 'above', val = parseFloat(($('#alVal').value || '').replace(/,/g, '')); if (!val) { toast('Enter a price', 'info'); break; } S.alerts.unshift({ sym, op, val, t: now() }); save(); renderSheet(); toast(`Alert set · ${MAP[sym].n} ${op} ${rs(val)}`, 'bell'); break; }
    case 'ai-q': askAI(arg); break;
    // account
    case 'au-create': Object.assign(AU, { step: 'exp', e: {} }); renderOnboard(); break;
    case 'au-login': demoLogin(); break;
    case 'au-back': { const i = AU_STEPS.indexOf(AU.step); AU.step = i > 0 ? AU_STEPS[i - 1] : 'welcome'; renderOnboard(); break; }
    case 'au-next': { const i = AU_STEPS.indexOf(AU.step); AU.step = AU_STEPS[Math.min(i + 1, AU_STEPS.length - 1)]; renderOnboard(); break; }
    case 'au-exp': AU.exp = arg; $$('[data-act="au-exp"]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.arg === arg))); break;
    case 'au-int': { const i = AU.interests.indexOf(arg); i < 0 ? AU.interests.push(arg) : AU.interests.splice(i, 1); b.setAttribute('aria-pressed', String(i < 0)); const nx = $('#onboard [data-act="au-next"]'); if (nx) nx.disabled = !AU.interests.length; break; }
    case 'au-finish': $$('[data-au]').forEach(x => { AU[x.dataset.au] = x.value; }); finishCreate(); break;
  }
});
$('#screen').addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'mkSearch') { mkQuery = t.value; const q = mkQuery.trim().toLowerCase(); $('#mkList').innerHTML = mkListHTML(MK.filter(m => (mkFilter === 'all' || (mkFilter === 'watch' ? S.watch.includes(m.s) : m.k === mkFilter)) && (!q || m.n.toLowerCase().includes(q) || m.s.toLowerCase().includes(q))), q); }
  const num = () => { const v = parseInt(t.value.replace(/[^\d]/g, ''), 10) || 0; const pos = t.value.length - t.selectionStart; t.value = v ? inr0.format(v) : ''; try { t.setSelectionRange(t.value.length - pos, t.value.length - pos); } catch (er) {} return v; };
  if (t.id === 'tkAmt') { T.amt = num(); tkUpdate(); }
  if (t.id === 'tkLev') { const v = parseInt(t.value.replace(/\D/g, ''), 10); if (t.value.replace(/\D/g, '') !== t.value) t.value = t.value.replace(/\D/g, ''); if (v) { T.lev = clamp(v, 1, MAX_LEV); if (v > MAX_LEV) t.value = MAX_LEV; $$('[data-act="tk-lev"]').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.arg === T.lev))); tkUpdate(); } }
  if (t.dataset.otp) { t.value = t.value.replace(/\D/g, '').slice(0, 6); sheetCtx[t.dataset.otp === 'm' ? 'om' : 'oe'] = t.value; }
  if (t.id === 'tkLimit') { T.limit = parseFloat(t.value.replace(/,/g, '')) || T.limit; tkUpdate(); }
  if (t.id === 'addAmt') { sheetCtx.amt = num(); $$('[data-act="add-amt"]').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.arg === sheetCtx.amt))); }
  if (t.id === 'wdAmt') { sheetCtx.amt = num(); const over = sheetCtx.amt > S.bal; $('[data-wd-note]').innerHTML = over ? `<span class="down">More than your ${rs(S.bal, 0)} available</span>` : `${rs(S.bal, 0)} available`; $('[data-act="wd-go"]').disabled = over || sheetCtx.amt < 100; }
  if (t.dataset.kyc) { (sheetCtx.f = sheetCtx.f || {})[t.dataset.kyc] = t.value; }
  if (t.dataset.au) { AU[t.dataset.au] = t.value; }
  if (t.id === 'payRef') sheetCtx.ref = t.value;
  if (t.id === 'alVal') sheetCtx.val = t.value;
});
$('#screen').addEventListener('submit', e => { if (e.target.id === 'aiForm') { e.preventDefault(); const v = $('#aiIn').value.trim(); if (v) askAI(v); } });
function askAI(q) { AI.push({ q, ...aiAnswer(q) }); renderSheet(); setTimeout(() => { const b = $('#sheetBody'); b.scrollTo({ top: b.scrollHeight, behavior: 'smooth' }); }, 30); }
function copy(txt, msg = 'Link copied') { try { navigator.clipboard.writeText(txt).catch(() => {}); } catch (e) {} toast(msg, 'copy'); }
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
  S.orders.slice().forEach(o => { const px = MAP[o.sym].px; if ((o.dir > 0 && px <= o.limit) || (o.dir < 0 && px >= o.limit)) { S.orders.splice(S.orders.indexOf(o), 1); S.bal += o.amt; openPos({ ...o, at: o.limit }); toast(`Order filled · ${MAP[o.sym].n} ${dirWord(o.dir)}`); render(); } });
  S.pos.slice().forEach(p => { const r = pnl(p);
    if (p.sl && r <= -p.sl) { closePos(p.id, 'Stop loss'); toast(`Stop loss closed ${MAP[p.sym].n} · ${rsS(r)}`, 'shield'); render(); }
    else if (p.tp && r >= p.tp) { closePos(p.id, 'Take profit'); toast(`Profit taken on ${MAP[p.sym].n} · ${rsS(r)}`); render(); }
    else if (r <= -p.amt * .9) { closePos(p.id, 'Liquidated'); toast(`${MAP[p.sym].n} trade closed at its limit`, 'info'); render(); } });
  S.alerts.forEach(a => { if (a.fired) return; const px = MAP[a.sym].px; if ((a.op === 'above' && px >= a.val) || (a.op === 'below' && px <= a.val)) { a.fired = now(); toast(`${MAP[a.sym].n} is ${a.op} ${rs(a.val)}`, 'bell'); } });
  // live text
  $$('[data-px]').forEach(el => { if (el.dataset.hold) return; const v = rs(MAP[el.dataset.px].px); if (el.textContent !== v) el.textContent = v; });
  $$('[data-oracle]').forEach(el => { el.textContent = rs(oracle(MAP[el.dataset.oracle])); });
  $$('[data-chg]').forEach(el => { el.innerHTML = chg(dayChg(MAP[el.dataset.chg])); });
  $$('[data-pnl]').forEach(el => { const p = S.pos.find(x => x.id === +el.dataset.pnl); if (!p) return; const r = pnl(p); el.textContent = rsS(r); el.classList.remove('up', 'down'); const c = cls(r); if (c) el.classList.add(c); });
  $$('[data-pnlp]').forEach(el => { const p = S.pos.find(x => x.id === +el.dataset.pnlp); if (!p) return; const t = pctS(pnl(p) / p.amt); el.textContent = el.closest('.done') ? `${t} on your ${rs(p.amt, 0)}` : t; });
  if (!S.hide) {
    const v = value(), tp = todayPnl(), base = v - tp; const [w, d] = rs(v, 2).split('.');
    $$('[data-val]').forEach(el => { el.innerHTML = `${w}<small>.${d}</small>`; });
    $$('[data-val2]').forEach(el => { el.textContent = rs(v, 2); });
    $$('[data-today]').forEach(el => { if (v === 0 && !S.pos.length) return; el.className = 'bal-sub ' + cls(tp); el.textContent = `${rsS(tp)} (${pctS(base ? tp / base : 0)}) today`; });
    $$('[data-today2]').forEach(el => { el.className = 'mk-sub ' + cls(tp); el.textContent = `${rsS(tp)} today`; });
    const op = S.pos.reduce((a, p) => a + pnl(p), 0); $$('[data-openp]').forEach(el => { el.className = cls(op); el.textContent = rsS(op); });
  }
  if (sheetKind === 'trade' && T && !T.done) tkUpdate();
  // detail chart
  const top = stack[stack.length - 1];
  if (top && S.auth) { const el = $('.dchart', top.el); if (el && !el.dataset.hover) { drawDetail(el); syncDetailText(top.el, top.sym, DV[top.sym] || '1D'); } }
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
