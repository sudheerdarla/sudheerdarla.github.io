// Probable outcomes of a chain of linked trades. Pure.
// Each step either reaches its take-profit (chance = the trigger outlet's track record)
// or its stop. A loss stops the chain; a win moves on to the next step.
import { chainPath, triggerOf, triggerScore } from './graph';
import type { LiveGraph, Outlet, TradeSettings } from './types';

export interface StepCase {
  win: number; // ₹ at take-profit
  loss: number; // ₹ at stop (negative); whole margin if no stop or the stop is past liquidation
  liquidates: boolean;
  margin: number;
  p: number;
}

export interface Projection {
  steps: StepCase[];
  outcomes: { label: string; prob: number; pnl: number; liquidated: boolean }[];
  expected: number;
  best: number;
  worst: number;
  capital: number; // play money needed up front
}

const r = (x: number) => Math.round(x);

export function stepCase(s: TradeSettings, margin: number, p: number): StepCase {
  const liqMove = 0.9 / s.lev;
  const N = margin * s.lev;
  const win = r(N * (s.tpPct / 100));
  const stopMove = s.stopOn ? s.stopPct / 100 : Infinity;
  const liquidates = stopMove >= liqMove;
  const loss = liquidates ? -margin : r(-N * stopMove);
  return { win, loss, liquidates, margin, p };
}

export function project(g: LiveGraph, endId: string, outlets: Outlet[]): Projection | null {
  const path = chainPath(g, endId);
  if (!path.length) return null;
  const steps: StepCase[] = [];
  let capital = 0;
  let carry = 0;
  path.forEach((n, i) => {
    const s = n.settings;
    // DECISION: a reinvesting step is projected with the payout of the previous step's take-profit.
    const margin = i > 0 && s.reinvest ? carry : s.margin;
    if (i === 0 || !s.reinvest) capital += s.margin;
    const st = stepCase(s, margin, triggerScore(triggerOf(g, n.id)?.settings, outlets));
    steps.push(st);
    carry = margin + st.win;
  });

  const outcomes: Projection['outcomes'] = [];
  let probWins = 1;
  let pnlWins = 0;
  steps.forEach((st, k) => {
    outcomes.push({
      label: k === 0 ? `Step 1 hits its ${st.liquidates ? 'liquidation' : 'stop'}` : `Steps 1–${k} win, step ${k + 1} hits its ${st.liquidates ? 'liquidation' : 'stop'}`,
      prob: probWins * (1 - st.p),
      pnl: pnlWins + st.loss,
      liquidated: st.liquidates,
    });
    probWins *= st.p;
    pnlWins += st.win;
  });
  outcomes.push({ label: steps.length === 1 ? 'Take-profit reached' : `All ${steps.length} steps reach take-profit`, prob: probWins, pnl: pnlWins, liquidated: false });

  return {
    steps,
    outcomes,
    expected: r(outcomes.reduce((a, o) => a + o.prob * o.pnl, 0)),
    best: Math.max(...outcomes.map((o) => o.pnl)),
    worst: Math.min(...outcomes.map((o) => o.pnl)),
    capital,
  };
}
