import { describe, expect, it } from 'vitest';
import { assetsIn, readHeadline } from '../live/sentiment';
import type { NewsItem } from '../live/types';
import { DEFAULT_RULE, closePos, decide, exitFor, openPos, pnlOf, testHeadline, windowStats, type Headline } from './engine';

const h = (title: string, outlet: string, t: number): Headline => {
  const item: NewsItem = { id: title + t, title, outlet, outletName: outlet, assets: assetsIn(title), publishedAt: t, sample: true };
  return { item, read: readHeadline(title) };
};

describe('test headlines read the way their button says', () => {
  for (const a of ['BTC', 'ETH', 'SOL'] as const) {
    it(a, () => {
      for (let i = 0; i < 4; i++) {
        expect(readHeadline(testHeadline(a, true, i)).dir).toBe(1);
        expect(readHeadline(testHeadline(a, false, i)).dir).toBe(-1);
        expect(assetsIn(testHeadline(a, true, i))).toEqual([a]);
      }
    });
  }
});

describe('sentiment window and rule', () => {
  const news = [
    h(testHeadline('BTC', true, 0), 'x', 10),
    h(testHeadline('BTC', true, 1), 'x', 11),
    h(testHeadline('BTC', false, 0), 'x', 12),
    h(testHeadline('BTC', true, 2), 'y', 13), // other outlet
    h(testHeadline('SOL', true, 0), 'x', 14), // other asset
    h(testHeadline('BTC', true, 3), 'x', 1), // before the window
  ];
  it('counts only chosen outlets, the asset and the window', () => {
    expect(windowStats(news, 'BTC', ['x'], 5)).toMatchObject({ pos: 2, neg: 1, total: 3, posPct: 67, negPct: 33 });
    expect(windowStats(news, 'BTC', ['x', 'y'], 5)).toMatchObject({ pos: 3, total: 4, posPct: 75 });
  });
  it('opens at 65% positive with enough headlines, not before', () => {
    expect(decide(windowStats(news.slice(0, 2), 'BTC', ['x'], 5), DEFAULT_RULE, false).act).toBe('none'); // only 2
    expect(decide(windowStats(news, 'BTC', ['x'], 5), DEFAULT_RULE, false).act).toBe('open'); // 67%
    expect(decide(windowStats(news, 'BTC', ['x'], 5), { ...DEFAULT_RULE, openPct: 70 }, false).act).toBe('none');
  });
  it('closes on negative news when a position is open', () => {
    const neg = [0, 1, 2].map((i) => h(testHeadline('BTC', false, i), 'x', 20 + i));
    expect(decide(windowStats(neg, 'BTC', ['x'], 0), DEFAULT_RULE, true).act).toBe('close');
    expect(decide(windowStats(neg, 'BTC', ['x'], 0), { ...DEFAULT_RULE, closeOnNegative: false }, true).act).toBe('none');
  });
});

describe('position', () => {
  const p = openPos('BTC', 1000, DEFAULT_RULE, 0, 'test'); // ₹20,000 at 5x, stop −3%, TP +5%
  it('levels and P&L', () => {
    expect(p.tpPrice).toBeCloseTo(1050);
    expect(p.slPrice).toBeCloseTo(970);
    expect(p.liqPrice).toBeCloseTo(820);
    expect(pnlOf(p, 1010)).toBeCloseTo(1000);
  });
  it('exits', () => {
    expect(exitFor(p, 1000)).toBeNull();
    expect(exitFor(p, 1050)).toBe('take-profit');
    expect(exitFor(p, 969)).toBe('stop-loss');
    expect(exitFor({ ...p, slPrice: null }, 800)).toBe('liquidated');
    expect(closePos(p, 1050, 1, 'take-profit').pnl).toBe(5000);
    expect(closePos(p, 800, 1, 'liquidated').pnl).toBe(-20000);
  });
});
