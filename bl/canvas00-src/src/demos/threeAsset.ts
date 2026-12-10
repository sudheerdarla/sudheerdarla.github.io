import { DEFAULTS } from '../engine/presets';
import type { Asset } from '../engine/types';
import { link, type Demo, type DemoEdge, type DemoNode } from './types';

// Demo 2: BTC, ETH, SOL positions, ₹20,000 each at 5x → Portfolio guard → Output; Scenario presets.
const assets: Asset[] = ['BTC', 'ETH', 'SOL'];
const nodes: DemoNode[] = [];
const edges: DemoEdge[] = [];
assets.forEach((a, i) => {
  const p = `pos${a}`;
  const l = `lev${a}`;
  nodes.push({ id: p, kind: 'position', x: 0, y: i * 232, settings: { asset: a, margin: 20000 } });
  nodes.push({ id: l, kind: 'leverage', x: 264, y: i * 232 + 16, settings: { lev: 5 } });
  edges.push(link(p, l, 'position'), link(l, 'guard', 'position'));
});
nodes.push(
  { id: 'guard', kind: 'guard', x: 560, y: 160, settings: { ...DEFAULTS.guard } },
  { id: 'scen', kind: 'scenario', x: 560, y: 560, settings: { preset: 'split', bounce: false } },
  { id: 'out', kind: 'output', x: 864, y: 120, settings: { ...DEFAULTS.output } },
);
edges.push(link('guard', 'out', 'portfolio'), link('scen', 'out', 'scenario'));

export const threeAsset: Demo = { id: 'three', label: 'Three assets + Portfolio guard', nodes, edges };
