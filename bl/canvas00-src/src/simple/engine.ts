// Simple flow: pick an asset, pick outlets, set an AI sentiment rule, watch one position.
// Pure functions only.
import type { Asset, NewsItem, Read } from '../live/types';

export interface Rule {
  openPct: number; // open when positive share ≥ this, e.g. 65
  closeOnNegative: boolean;
  closePct: number; // close when negative share ≥ this, e.g. 65
  minCount: number; // headlines needed before the rule acts
  windowH: number; // look-back window, hours
  lev: 3 | 5 | 10;
  margin: number;
  stopOn: boolean;
  stopPct: number;
  tpOn: boolean;
  tpPct: number;
}

export const DEFAULT_RULE: Rule = {
  openPct: 65, closeOnNegative: true, closePct: 65, minCount: 3, windowH: 24,
  lev: 5, margin: 20000, stopOn: true, stopPct: 3, tpOn: true, tpPct: 5,
};

export interface Stats {
  pos: number;
  neg: number;
  neutral: number;
  total: number; // positive + negative
  posPct: number; // 0..100 of total
  negPct: number;
}

export interface Headline {
  item: NewsItem;
  read: Read;
}

/** Share of positive and negative AI reads about `asset` from the chosen outlets since `since`. */
export function windowStats(news: Headline[], asset: Asset, outlets: string[], since: number): Stats {
  const chosen = new Set(outlets);
  let pos = 0;
  let neg = 0;
  let neutral = 0;
  for (const { item, read } of news) {
    if (item.publishedAt < since || !chosen.has(item.outlet) || !item.assets.includes(asset)) continue;
    if (read.dir > 0) pos++;
    else if (read.dir < 0) neg++;
    else neutral++;
  }
  const total = pos + neg;
  return {
    pos, neg, neutral, total,
    posPct: total ? Math.round((pos / total) * 100) : 0,
    negPct: total ? Math.round((neg / total) * 100) : 0,
  };
}

export type Decision = { act: 'open' | 'close'; why: string } | { act: 'none'; why: string };

export function decide(s: Stats, rule: Rule, hasPosition: boolean): Decision {
  if (s.total < rule.minCount) {
    return { act: 'none', why: `Need ${rule.minCount} positive or negative headlines, have ${s.total}` };
  }
  if (!hasPosition && s.posPct >= rule.openPct) return { act: 'open', why: `${s.posPct}% positive of ${s.total} headlines` };
  if (hasPosition && rule.closeOnNegative && s.negPct >= rule.closePct) return { act: 'close', why: `${s.negPct}% negative of ${s.total} headlines` };
  return {
    act: 'none',
    why: hasPosition ? `${s.negPct}% negative (closes at ${rule.closePct}%)` : `${s.posPct}% positive (opens at ${rule.openPct}%)`,
  };
}

export interface Pos {
  asset: Asset;
  entry: number;
  mark: number;
  qty: number;
  margin: number;
  lev: number;
  tpPrice: number | null;
  slPrice: number | null;
  liqPrice: number;
  openedAt: number;
  why: string;
  path: number[]; // marks since open, for the sparkline
}

export type Reason = 'take-profit' | 'stop-loss' | 'liquidated' | 'negative news' | 'manual';

export interface Trade extends Pos {
  exit: number;
  closedAt: number;
  reason: Reason;
  pnl: number;
}

export function openPos(asset: Asset, price: number, rule: Rule, now: number, why: string): Pos {
  return {
    asset, entry: price, mark: price, qty: (rule.margin * rule.lev) / price, margin: rule.margin, lev: rule.lev,
    ...levelsFor(price, rule.lev, rule),
    openedAt: now, why, path: [price],
  };
}

export function levelsFor(entry: number, lev: number, rule: Pick<Rule, 'stopOn' | 'stopPct' | 'tpOn' | 'tpPct'>) {
  return {
    tpPrice: rule.tpOn ? entry * (1 + rule.tpPct / 100) : null,
    slPrice: rule.stopOn ? entry * (1 - rule.stopPct / 100) : null,
    liqPrice: entry * (1 - 0.9 / lev),
  };
}

export const pnlOf = (p: Pos, mark = p.mark) => Math.max(-p.margin, p.qty * (mark - p.entry));

/** Which exit, if any, the new price hits. Liquidation first, then stop, then take-profit. */
export function exitFor(p: Pos, price: number): Reason | null {
  if (price <= p.liqPrice) return 'liquidated';
  if (p.slPrice !== null && price <= p.slPrice) return 'stop-loss';
  if (p.tpPrice !== null && price >= p.tpPrice) return 'take-profit';
  return null;
}

export function closePos(p: Pos, price: number, now: number, reason: Reason): Trade {
  const pnl = Math.round(reason === 'liquidated' ? -p.margin : pnlOf(p, price));
  return { ...p, mark: price, exit: price, closedAt: now, reason, pnl };
}

// Test events: fixed headlines the built-in model reads clearly.
const NAMES: Record<Asset, string> = { BTC: 'Bitcoin', ETH: 'Ethereum', SOL: 'Solana' };
const POSITIVE = [
  '{A} surges as ETF inflows jump',
  '{A} rally gains after major partnership launch',
  '{A} rebounds to record high on adoption news',
  'Analysts see {A} breakout as buyers accumulate',
];
const NEGATIVE = [
  '{A} drops as exchange outflows rise',
  '{A} slump deepens after exchange hacked',
  'Regulator sues {A} project, price falls',
  '{A} plunges in sell-off after outage',
];
export function testHeadline(asset: Asset, positive: boolean, n: number): string {
  const list = positive ? POSITIVE : NEGATIVE;
  return list[n % list.length].replace('{A}', NAMES[asset]);
}
