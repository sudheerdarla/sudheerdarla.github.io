import { describe, expect, it } from 'vitest';
import { effectiveLev } from './graph';
import { SAMPLE_OUTLETS, score } from './outlets';
import { project } from './projection';
import { arm, closeManual, disarm, emptyRun, onNews, onPrices } from './runtime';
import { assetsIn, readHeadline } from './sentiment';
import type { LiveGraph, NewsItem, TradeSettings } from './types';

const trade = (over: Partial<TradeSettings> = {}): TradeSettings => ({
  asset: 'BTC', margin: 20000, lev: 5, scaleLev: false, stopOn: true, stopPct: 3, tpPct: 5,
  autoClose: true, closeOnBearish: true, reinvest: true, ...over,
});

// BTC (news-triggered) → on take-profit → SOL (needs its own SOL news) → Outcome
const g: LiveGraph = {
  nodes: [
    { id: 't1', kind: 'trigger', settings: { outlet: 'sample-ledger', minConf: 65 } },
    { id: 'a', kind: 'trade', settings: trade() },
    { id: 't2', kind: 'trigger', settings: { outlet: 'sample-ledger', minConf: 65 } },
    { id: 'b', kind: 'trade', settings: trade({ asset: 'SOL', lev: 3 }) },
    { id: 'out', kind: 'outcome', settings: {} },
  ],
  edges: [
    { id: 'e1', source: 't1', target: 'a', sourceHandle: 'out:signal', targetHandle: 'in:signal' },
    { id: 'e2', source: 'a', target: 'b', sourceHandle: 'out:chain', targetHandle: 'in:chain' },
    { id: 'e3', source: 't2', target: 'b', sourceHandle: 'out:signal', targetHandle: 'in:signal' },
    { id: 'e4', source: 'b', target: 'out', sourceHandle: 'out:chain', targetHandle: 'in:chain' },
  ],
};
const news = (title: string, t: number, outlet = 'sample-ledger'): NewsItem => ({
  id: title, title, outlet, outletName: outlet, assets: assetsIn(title), publishedAt: t, sample: true,
});

describe('sentiment model', () => {
  it('reads direction and confidence', () => {
    expect(readHeadline('Bitcoin surges to record high as ETF inflows jump').dir).toBe(1);
    expect(readHeadline('Solana network outage halts trading').dir).toBe(-1);
    expect(readHeadline('Ethereum developers meet on Thursday').dir).toBe(0);
    expect(readHeadline('Bitcoin surges to record high as ETF inflows jump').conf).toBeGreaterThanOrEqual(0.8);
  });
  it('finds assets', () => {
    expect(assetsIn('Bitcoin and Solana rally')).toEqual(['BTC', 'SOL']);
  });
});

describe('leverage scaling', () => {
  it('moves one step with confidence', () => {
    const s = trade({ scaleLev: true });
    expect([effectiveLev(s, 0.85), effectiveLev(s, 0.7), effectiveLev(s, 0.6)]).toEqual([10, 5, 3]);
  });
});

describe('projection', () => {
  it('enumerates chain outcomes with outlet scores', () => {
    const p = project(g, 'out', SAMPLE_OUTLETS)!;
    const pr = score(SAMPLE_OUTLETS[0]); // 16/24
    expect(p.steps.map((s) => [s.margin, s.win, s.loss])).toEqual([
      [20000, 5000, -3000],
      [25000, 3750, -2250],
    ]);
    expect(p.outcomes.map((o) => o.pnl)).toEqual([-3000, 2750, 8750]);
    expect(p.outcomes.reduce((a, o) => a + o.prob, 0)).toBeCloseTo(1);
    expect(p.outcomes[2].prob).toBeCloseTo(pr * pr);
    expect(p.capital).toBe(20000);
    expect(p.worst).toBe(-3000);
  });
  it('a stop past liquidation counts as liquidation', () => {
    const g2: LiveGraph = { nodes: [{ id: 'a', kind: 'trade', settings: trade({ lev: 10, stopPct: 12 }) }], edges: [] };
    const p = project(g2, 'a', SAMPLE_OUTLETS)!;
    expect(p.steps[0]).toMatchObject({ loss: -20000, liquidates: true });
  });
});

describe('runtime: linked positions', () => {
  const outlets = SAMPLE_OUTLETS;
  it('waits, triggers, takes profit, then arms and opens the next step', () => {
    let s = arm(emptyRun(), g, { BTC: 1000, SOL: 100 }, 1000);
    expect(s.steps.a.status).toBe('waiting');
    expect(s.steps.b.status).toBe('idle');

    const h = news('Bitcoin surges to record high as ETF inflows jump', 2000);
    s = onNews(s, g, h, readHeadline(h.title), { BTC: 1000, SOL: 100 }, outlets, 2000);
    expect(s.steps.a.status).toBe('live');
    expect(s.wallet).toBe(80000);
    expect(s.positions[0]).toMatchObject({ entry: 1000, lev: 5, margin: 20000 });

    s = onPrices(s, g, { BTC: 1050, SOL: 100 }, 3000); // +5% → take-profit at 5x = +₹5,000
    expect(s.record[0]).toMatchObject({ reason: 'take-profit', pnl: 5000 });
    expect(s.wallet).toBe(105000);
    expect(s.steps.b).toMatchObject({ status: 'waiting', chainReady: true, chainMargin: 25000 });

    const sol = news('Solana rally gains as new partnership launches', 4000);
    s = onNews(s, g, sol, readHeadline(sol.title), { BTC: 1050, SOL: 100 }, outlets, 4000);
    expect(s.steps.b.status).toBe('live');
    expect(s.positions[0]).toMatchObject({ asset: 'SOL', margin: 25000, lev: 3 });
    expect(s.wallet).toBe(80000);

    s = onPrices(s, g, { BTC: 1050, SOL: 97 }, 5000); // −3% stop at 3x = −₹2,250
    expect(s.record[0]).toMatchObject({ reason: 'stop-loss', pnl: -2250 });
    expect(s.wallet).toBe(102750);
  });

  it('ignores other outlets, low confidence and news from before Run', () => {
    let s = arm(emptyRun(), g, { BTC: 1000 }, 5000);
    const old = news('Bitcoin surges to record high', 4000);
    s = onNews(s, g, old, readHeadline(old.title), { BTC: 1000 }, outlets, 6000);
    const other = news('Bitcoin surges to record high', 7000, 'sample-wire');
    s = onNews(s, g, other, readHeadline(other.title), { BTC: 1000 }, outlets, 7000);
    s = onNews(s, g, news('Bitcoin gains', 8000), { dir: 1, conf: 0.6 }, { BTC: 1000 }, outlets, 8000);
    expect(s.steps.a.status).toBe('waiting');
    expect(s.positions).toHaveLength(0);
  });

  it('closes on a bearish read, by hand, and on liquidation without a stop', () => {
    let s = arm(emptyRun(), g, { BTC: 1000 }, 0);
    s = onNews(s, g, news('Bitcoin surges to record high', 1), { dir: 1, conf: 0.8 }, { BTC: 1000 }, outlets, 1);
    s = onNews(s, g, news('Bitcoin exchange hacked', 2), { dir: -1, conf: 0.8 }, { BTC: 990 }, outlets, 2);
    expect(s.record[0]).toMatchObject({ reason: 'bearish news', pnl: -1000 });
    expect(s.steps.b.status).toBe('idle'); // only take-profit chains

    const solo: LiveGraph = { nodes: [{ id: 'x', kind: 'trade', settings: trade({ stopOn: false, lev: 10 }) }], edges: [] };
    let t = arm(emptyRun(), solo, { BTC: 1000 }, 0);
    expect(t.steps.x.status).toBe('live');
    t = onPrices(t, solo, { BTC: 905 }, 1);
    expect(t.record[0]).toMatchObject({ reason: 'liquidated', pnl: -20000 });

    let m = arm(emptyRun(), solo, { BTC: 1000 }, 0);
    m = closeManual(m, solo, m.positions[0].id, { BTC: 1010 }, 1);
    expect(m.record[0]).toMatchObject({ reason: 'manual', pnl: 2000 });
    expect(m.wallet).toBe(102000);
  });

  it('Stop disarms waiting steps but keeps live positions', () => {
    const solo: LiveGraph = { nodes: [{ id: 'x', kind: 'trade', settings: trade() }], edges: [] };
    let s = arm(emptyRun(), solo, { BTC: 1000 }, 0);
    s = disarm(s, 1);
    expect(s.positions).toHaveLength(1);
    expect(s.running).toBe(false);
  });

  it('refuses a trade the wallet cannot cover', () => {
    const big: LiveGraph = { nodes: [{ id: 'x', kind: 'trade', settings: trade({ margin: 500000 }) }], edges: [] };
    const s = arm(emptyRun(), big, { BTC: 1000 }, 0);
    expect(s.positions).toHaveLength(0);
    expect(s.steps.x.note).toMatch(/Not enough play money/);
  });
});
