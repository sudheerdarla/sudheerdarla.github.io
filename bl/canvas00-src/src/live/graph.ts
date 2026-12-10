import type { LiveGraph, LiveNode, Outlet, TradeSettings, TriggerSettings } from './types';
import { bestOutlet, score } from './outlets';

const typeOf = (h?: string | null) => (h ?? '').split(':')[1] ?? '';

export function nodeById(g: LiveGraph, id: string) {
  return g.nodes.find((n) => n.id === id);
}

export function triggerOf(g: LiveGraph, tradeId: string): LiveNode<'trigger'> | undefined {
  const e = g.edges.find((x) => x.target === tradeId && typeOf(x.targetHandle) === 'signal');
  const n = e && nodeById(g, e.source);
  return n?.kind === 'trigger' ? (n as LiveNode<'trigger'>) : undefined;
}

export function chainParent(g: LiveGraph, id: string): LiveNode<'trade'> | undefined {
  const e = g.edges.find((x) => x.target === id && typeOf(x.targetHandle) === 'chain');
  const n = e && nodeById(g, e.source);
  return n?.kind === 'trade' ? (n as LiveNode<'trade'>) : undefined;
}

export function chainChildren(g: LiveGraph, id: string): LiveNode[] {
  return g.edges
    .filter((x) => x.source === id && typeOf(x.sourceHandle) === 'chain')
    .map((x) => nodeById(g, x.target))
    .filter((n): n is LiveNode => !!n);
}

/** Trades from the root of the chain down to `id` (inclusive when it is a trade). */
export function chainPath(g: LiveGraph, id: string): LiveNode<'trade'>[] {
  const out: LiveNode<'trade'>[] = [];
  const seen = new Set<string>();
  let cur = nodeById(g, id);
  if (cur && cur.kind !== 'trade') cur = chainParent(g, cur.id);
  while (cur && cur.kind === 'trade' && !seen.has(cur.id)) {
    seen.add(cur.id);
    out.unshift(cur as LiveNode<'trade'>);
    cur = chainParent(g, cur.id);
  }
  return out;
}

export const trades = (g: LiveGraph) => g.nodes.filter((n): n is LiveNode<'trade'> => n.kind === 'trade');

const STEPS = [3, 5, 10] as const;
/** Leverage after confidence scaling: ≥80% one step up, <65% one step down. */
export function effectiveLev(s: TradeSettings, conf?: number): number {
  if (!s.scaleLev || conf === undefined) return s.lev;
  const i = STEPS.indexOf(s.lev);
  if (conf >= 0.8) return STEPS[Math.min(STEPS.length - 1, i + 1)];
  if (conf < 0.65) return STEPS[Math.max(0, i - 1)];
  return s.lev;
}

export function outletFor(t: TriggerSettings, outlets: Outlet[]): Outlet | undefined {
  return t.outlet === 'best' ? bestOutlet(outlets) : outlets.find((o) => o.id === t.outlet);
}

export function triggerScore(t: TriggerSettings | undefined, outlets: Outlet[]): number {
  if (!t) return 0.5;
  const o = outletFor(t, outlets);
  return o ? score(o) : 0.5;
}
