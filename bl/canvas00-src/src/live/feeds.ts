// Browser feeds for the strategy builder: live crypto prices and news from free public APIs,
// falling back to clearly labelled simulated prices and sample headlines when a feed is unreachable.
import { SAMPLE_OUTLETS, slug } from './outlets';
import { assetsIn } from './sentiment';
import type { Asset, NewsItem, Prices } from './types';

export type PriceSource = 'CoinGecko' | 'Binance' | 'Simulated';
export type NewsSource = 'CryptoCompare' | 'Sample feed';

const ids: Record<Asset, string> = { BTC: 'bitcoin', ETH: 'ethereum', SOL: 'solana' };
// DECISION: used only when the INR rate cannot be fetched (Binance quotes in USDT).
const FALLBACK_USDT_INR = 88;
const SEED: Record<Asset, number> = { BTC: 8000000, ETH: 300000, SOL: 15000 };

async function getJson(url: string, ms = 8000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error(String(res.status));
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

let usdtInr = FALLBACK_USDT_INR;

export async function fetchPrices(last: Prices): Promise<{ prices: Prices; source: PriceSource }> {
  try {
    const j = await getJson(
      `https://api.coingecko.com/api/v3/simple/price?ids=${Object.values(ids).join(',')},tether&vs_currencies=inr`,
    );
    const prices: Prices = {};
    (Object.keys(ids) as Asset[]).forEach((a) => {
      const v = j?.[ids[a]]?.inr;
      if (typeof v === 'number' && v > 0) prices[a] = v;
    });
    if (typeof j?.tether?.inr === 'number') usdtInr = j.tether.inr;
    if (Object.keys(prices).length === 3) return { prices, source: 'CoinGecko' };
  } catch {
    /* try the next source */
  }
  try {
    const syms = encodeURIComponent(JSON.stringify(['BTCUSDT', 'ETHUSDT', 'SOLUSDT']));
    const j = (await getJson(`https://api.binance.com/api/v3/ticker/price?symbols=${syms}`)) as { symbol: string; price: string }[];
    const prices: Prices = {};
    for (const x of j) {
      const a = x.symbol.replace('USDT', '') as Asset;
      if (a in ids) prices[a] = Number(x.price) * usdtInr;
    }
    if (Object.keys(prices).length === 3) return { prices, source: 'Binance' };
  } catch {
    /* fall back to simulation */
  }
  return { prices: simulateStep(last), source: 'Simulated' };
}

/** Random walk, about 0.4% per tick. Only used when no live price source answers. */
export function simulateStep(last: Prices): Prices {
  const out: Prices = {};
  (Object.keys(SEED) as Asset[]).forEach((a) => {
    const p = last[a] ?? SEED[a];
    const shock = (Math.random() - 0.5) * 0.008 + (Math.random() < 0.05 ? (Math.random() - 0.5) * 0.04 : 0);
    out[a] = Math.max(1, p * (1 + shock));
  });
  return out;
}

export async function fetchNews(): Promise<{ items: NewsItem[]; source: NewsSource } | null> {
  try {
    const j = await getJson('https://min-api.cryptocompare.com/data/v2/news/?lang=EN');
    const data = Array.isArray(j?.Data) ? j.Data : [];
    const items: NewsItem[] = data.slice(0, 40).map((d: Record<string, unknown>) => {
      const name = String((d.source_info as { name?: string } | undefined)?.name ?? d.source ?? 'Unknown');
      const cats = String(d.categories ?? '').split('|');
      const fromCats = (['BTC', 'ETH', 'SOL'] as Asset[]).filter((a) => cats.includes(a));
      const title = String(d.title ?? '');
      return {
        id: `cc-${d.id}`,
        title,
        outlet: slug(name),
        outletName: name,
        assets: [...new Set([...fromCats, ...assetsIn(title)])],
        publishedAt: Number(d.published_on) * 1000,
        sample: false,
      };
    });
    if (items.length) return { items, source: 'CryptoCompare' };
  } catch {
    /* sample feed instead */
  }
  return null;
}

const TEMPLATES: { text: string; dir: 1 | -1 }[] = [
  { text: '{A} surges as ETF inflows jump', dir: 1 },
  { text: '{A} rally gains after major partnership launch', dir: 1 },
  { text: 'Analysts see {A} breakout as buyers accumulate', dir: 1 },
  { text: '{A} rebounds to record high on adoption news', dir: 1 },
  { text: '{A} drops as exchange outflows rise', dir: -1 },
  { text: '{A} slump deepens after exchange hacked', dir: -1 },
  { text: 'Regulator sues {A} project, price falls', dir: -1 },
  { text: '{A} network outage halts transfers', dir: -1 },
  { text: '{A} developers schedule community call', dir: 1 },
];
const NAMES: Record<Asset, string> = { BTC: 'Bitcoin', ETH: 'Ethereum', SOL: 'Solana' };

/** One sample headline from a sample outlet. Labelled as a sample everywhere it shows. */
export function sampleHeadline(now: number): NewsItem {
  const assets: Asset[] = ['BTC', 'ETH', 'SOL'];
  const a = assets[Math.floor(Math.random() * assets.length)];
  const tpl = TEMPLATES[Math.floor(Math.random() * TEMPLATES.length)];
  const o = SAMPLE_OUTLETS[Math.floor(Math.random() * SAMPLE_OUTLETS.length)];
  const title = tpl.text.replace('{A}', NAMES[a]);
  return { id: `s-${now}-${Math.random().toString(36).slice(2, 7)}`, title, outlet: o.id, outletName: o.name, assets: [a], publishedAt: now, sample: true };
}
