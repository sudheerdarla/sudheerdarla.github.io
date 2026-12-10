// Built-in keyword sentiment model. Transparent and deterministic; not a large language model.
import type { Asset, Read } from './types';

const BULL = [
  'surge', 'surges', 'soar', 'soars', 'rally', 'rallies', 'jump', 'jumps', 'gain', 'gains', 'record high', 'all-time high',
  'approve', 'approves', 'approval', 'approved', 'etf inflow', 'inflows', 'adoption', 'partnership', 'upgrade', 'bullish',
  'rate cut', 'cuts rates', 'buy', 'buys', 'accumulate', 'breakout', 'rebound', 'rebounds', 'launch', 'launches', 'beats',
];
const BEAR = [
  'crash', 'crashes', 'plunge', 'plunges', 'drop', 'drops', 'fall', 'falls', 'slump', 'hack', 'hacked', 'exploit',
  'outage', 'ban', 'bans', 'lawsuit', 'sues', 'sec charges', 'outflow', 'outflows', 'liquidation', 'liquidations',
  'bearish', 'sell-off', 'selloff', 'dump', 'dumps', 'rate hike', 'hikes rates', 'delay', 'delays', 'reject', 'rejects', 'fraud', 'halt',
];
const STRONG = ['record', 'massive', 'biggest', 'billion', 'emergency', 'collapse', 'historic'];

export function readHeadline(title: string): Read {
  const t = ` ${title.toLowerCase()} `;
  const count = (words: string[]) => words.reduce((n, w) => n + (t.includes(` ${w}`) ? 1 : 0), 0);
  const bull = count(BULL);
  const bear = count(BEAR);
  const net = bull - bear;
  if (net === 0) return { dir: 0, conf: 0.5 };
  const strong = count(STRONG);
  const conf = Math.min(0.95, 0.55 + 0.1 * Math.abs(net) + 0.05 * strong + (bull && bear ? -0.05 : 0.05));
  return { dir: net > 0 ? 1 : -1, conf: Math.round(conf * 100) / 100 };
}

const NAMES: Record<Asset, string[]> = {
  BTC: ['bitcoin', 'btc'],
  ETH: ['ethereum', 'ether', 'eth'],
  SOL: ['solana', 'sol'],
};

export function assetsIn(text: string): Asset[] {
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ')} `;
  return (Object.keys(NAMES) as Asset[]).filter((a) => NAMES[a].some((n) => t.includes(` ${n} `)));
}
