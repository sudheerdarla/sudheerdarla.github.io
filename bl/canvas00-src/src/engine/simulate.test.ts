import { describe, expect, it } from 'vitest';
import { DEMOS, demoGraph } from '../demos';
import { HEADLINES, PRESETS } from './presets';
import {
  NO_RULES,
  fmtInr,
  isCompatible,
  newsOutcome,
  portfolioGuard,
  simulate,
  singleTrade,
  type GuardPos,
  type GuardRules,
} from './simulate';
import type { Graph, HeadlineId, PresetId, SinglePreset } from './types';

const fed = PRESETS.fedNight as SinglePreset;
const single = (L: number, stopOn: boolean, tpOn: boolean) =>
  singleTrade({ M: 50000, L, stopOn, stop: 0.04, crashFill: 0.06, tpOn }, fed);

describe('Demo 1: Single trade (formulas)', () => {
  it('10x, stop off, TP off', () => {
    const r = single(10, false, false);
    expect(r.up.pnl).toBe(25000);
    expect(r.down.pnl).toBe(-25000);
    expect(r.crash).toEqual({ pnl: -50000, liquidated: true });
    expect(r.worst.pnl).toBe(-50000);
    expect(r.worstPct).toBe(1);
    expect(r.run.wipedOn).toBe(1);
  });
  it('3x, stop on, TP on', () => {
    const r = single(3, true, true);
    expect([r.up.pnl, r.down.pnl, r.crash.pnl]).toEqual([9750, -6000, -9000]);
    expect(r.worst.pnl).toBe(-9000);
    expect(r.worstPct).toBeCloseTo(0.18);
    expect(r.run).toMatchObject({ result: 11250, wipedOn: null });
  });
  it('10x, stop on, TP on', () => {
    const r = single(10, true, true);
    expect([r.up.pnl, r.down.pnl, r.crash.pnl]).toEqual([32500, -20000, -30000]);
    expect(r.worst.pnl).toBe(-30000);
    expect(r.worstPct).toBeCloseTo(0.6);
    expect(r.run).toMatchObject({ result: 37500, wipedOn: null });
  });
});

const three: GuardPos[] = (['BTC', 'ETH', 'SOL'] as const).map((a) => ({ id: a, asset: a, M: 20000, L: 5 }));
const ALL: GuardRules = { sweepOn: true, topUpOn: true, deRiskOn: true, sweep: 0.5, trigger: 0.1 };
const TRAP: GuardRules = { ...ALL, deRiskOn: false };
const moves = (p: PresetId) => (PRESETS[p] as { moves: Record<'BTC' | 'ETH' | 'SOL', number> }).moves;

describe('Demo 2: Portfolio guard (formulas)', () => {
  const rows: [string, PresetId, GuardRules, boolean, number, number][] = [
    ['Split market, all on, no bounce', 'split', ALL, false, -14000, -18000],
    ['Split market, all on, bounce', 'split', ALL, true, -7000, -19000],
    ['Split market trap, de-risk off', 'split', TRAP, false, -20000, -18000],
    ['Everything falls, all on', 'allFall', ALL, false, -39500, -47000],
    ['SOL wick, all on', 'solWick', ALL, false, -9500, -15000],
  ];
  for (const [name, preset, rules, bounce, withGuard, noRules] of rows) {
    it(name, () => {
      expect(portfolioGuard(three, moves(preset), bounce, rules).total).toBe(withGuard);
      expect(portfolioGuard(three, moves(preset), bounce, NO_RULES).total).toBe(noRules);
    });
  }
  it('trap row: SOL saved by a ₹4,944 top-up from a ₹5,000 buffer and loses ₹22,000', () => {
    const r = portfolioGuard(three, moves('split'), false, TRAP);
    const sol = r.positions.find((p) => p.asset === 'SOL')!;
    expect(r.collected).toBe(5000);
    expect(sol.topup).toBe(4944);
    expect(sol.liquidated).toBe(false);
    expect(sol.pnl).toBe(-22000);
    expect(r.events).toContainEqual(expect.objectContaining({ type: 'topup', asset: 'SOL', amount: 4944, fromAssets: ['BTC'] }));
  });
  it('never tops up a position it cannot fully save', () => {
    const r = portfolioGuard(three, moves('allFall'), false, TRAP);
    expect(r.used).toBe(0);
    expect(r.positions.find((p) => p.asset === 'SOL')!.liquidated).toBe(true);
  });
});

describe('Demo 3: News rules (formulas)', () => {
  const params = { threshold: 0.65, bearishOn: true, bullishOn: true, reserve: 20000 };
  const rows: [HeadlineId, [number, number], [number, number]][] = [
    ['fedCut', [31000, 24000], [-20500, -16000]],
    ['hack', [-18000, -38000], [3500, 7000]],
    ['solOutage', [-5500, -13000], [2000, 4000]],
  ];
  for (const [id, right, wrong] of rows) {
    it(HEADLINES[id].label, () => {
      const r = newsOutcome(three, HEADLINES[id], params);
      expect([r.right.rules.total, r.right.none.total]).toEqual(right);
      expect([r.wrong.rules.total, r.wrong.none.total]).toEqual(wrong);
    });
  }
  it('Fed headline at 65% adds ₹10,000 to BTC and ETH only', () => {
    const plan = newsOutcome(three, HEADLINES.fedCut, params).plan;
    expect(plan.map((p) => [p.asset, p.action, p.extra])).toEqual([
      ['BTC', 'add', 10000],
      ['ETH', 'add', 10000],
      ['SOL', 'none', 0],
    ]);
  });
  it('threshold slider changes which assets act', () => {
    const at60 = newsOutcome(three, HEADLINES.fedCut, { ...params, threshold: 0.6 }).plan;
    expect(at60.filter((p) => p.action === 'add').length).toBe(3);
    const at70 = newsOutcome(three, HEADLINES.fedCut, { ...params, threshold: 0.7 }).plan;
    expect(at70.filter((p) => p.action === 'add').map((p) => p.asset)).toEqual(['BTC']);
  });
});

// ---- Full-graph tests: the demo canvases must show the same numbers ----
const graphOf = (id: string): Graph => demoGraph(DEMOS.find((d) => d.id === id)!);
const setNode = (g: Graph, id: string, patch: object) => {
  const n = g.nodes.find((x) => x.id === id)!;
  n.settings = { ...n.settings, ...patch } as typeof n.settings;
};

describe('Demo canvases through simulate()', () => {
  it('Demo 1 default and fully protected', () => {
    const g = graphOf('single');
    let o = simulate(g).outputs.out;
    expect(o.mode).toBe('single');
    if (o.mode !== 'single') return;
    expect(o.rows.map((r) => r.rules.pnl)).toEqual([25000, -25000, -50000]);
    expect(o.rows[2].rules.liquidated).toBe(true);
    expect(o.run.wipedOn).toBe(1);
    expect(simulate(g).edges['e-tp-out-position'].state).toBe('liquidated');

    setNode(g, 'lev', { lev: 3 });
    setNode(g, 'protect', { stopOn: true });
    setNode(g, 'tp', { on: true });
    o = simulate(g).outputs.out;
    if (o.mode !== 'single') throw new Error();
    expect(o.rows.map((r) => r.rules.pnl)).toEqual([9750, -6000, -9000]);
    expect(o.worst.pnl).toBe(-9000);
    expect(o.run.result).toBe(11250);

    setNode(g, 'lev', { lev: 10 });
    o = simulate(g).outputs.out;
    if (o.mode !== 'single') throw new Error();
    expect(o.rows.map((r) => r.rules.pnl)).toEqual([32500, -20000, -30000]);
    expect(o.run.result).toBe(37500);
  });

  it('Demo 2 rows', () => {
    const cases: [PresetId, boolean, object, number, number][] = [
      ['split', false, {}, -14000, -18000],
      ['split', true, {}, -7000, -19000],
      ['split', false, { deRiskOn: false }, -20000, -18000],
      ['allFall', false, {}, -39500, -47000],
      ['solWick', false, {}, -9500, -15000],
    ];
    for (const [preset, bounce, guard, withG, none] of cases) {
      const g = graphOf('three');
      setNode(g, 'scen', { preset, bounce });
      setNode(g, 'guard', guard);
      const s = simulate(g);
      const o = s.outputs.out;
      if (o.mode !== 'market') throw new Error(o.mode);
      expect([o.total.rules, o.total.none]).toEqual([withG, none]);
      if (preset === 'split' && 'deRiskOn' in guard) {
        expect(s.activity.map((a) => a.text)).toContain('₹4,944 moved from BTC profit to SOL margin');
      }
    }
  });

  it('Demo 2 liquidated edge when rules are off', () => {
    const g = graphOf('three');
    setNode(g, 'guard', { sweepOn: false, topUpOn: false, deRiskOn: false });
    expect(simulate(g).edges['e-levSOL-guard-position'].state).toBe('liquidated');
  });

  it('Demo 3 headlines', () => {
    const cases: [HeadlineId, number[]][] = [
      ['fedCut', [31000, 24000, -20500, -16000]],
      ['hack', [-18000, -38000, 3500, 7000]],
      ['solOutage', [-5500, -13000, 2000, 4000]],
    ];
    for (const [headline, nums] of cases) {
      const g = graphOf('news');
      setNode(g, 'news', { headline });
      const o = simulate(g).outputs.out;
      if (o.mode !== 'news') throw new Error(o.mode);
      expect([o.right.rules, o.right.none, o.wrong.rules, o.wrong.none]).toEqual(nums);
    }
  });

  it('kill switch turns every rule off', () => {
    const g = graphOf('three');
    g.paused = true;
    const o = simulate(g).outputs.out;
    if (o.mode !== 'market') throw new Error();
    expect(o.total.rules).toBe(-18000);
  });
});

describe('formatting and ports', () => {
  it('Indian grouping and a true minus sign', () => {
    expect(fmtInr(150000)).toBe('₹1,50,000');
    expect(fmtInr(-50000)).toBe('−₹50,000');
  });
  it('only matching port types connect', () => {
    expect(isCompatible({ source: 'a', target: 'b', sourceHandle: 'out:position', targetHandle: 'in:position' })).toBe(true);
    expect(isCompatible({ source: 'a', target: 'b', sourceHandle: 'out:news', targetHandle: 'in:position' })).toBe(false);
  });
});
