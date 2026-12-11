import { DEFAULTS } from '../engine/presets';
import type { Asset } from '../engine/types';
import { link, type Demo, type DemoEdge, type DemoNode } from './types';

// Demo 3: News → News rules ← three positions ₹20,000 each at 5x; INR reserve ₹20,000 → Output.
// Threshold 65%, both rules on. All headlines are clearly labelled samples.
const assets: Asset[] = ['BTC', 'ETH', 'SOL'];
const nodes: DemoNode[] = [{ id: 'news', kind: 'news', x: 264, y: -224, settings: { headline: 'fedCut' } }];
const edges: DemoEdge[] = [link('news', 'rules', 'news')];
assets.forEach((a, i) => {
  const p = `pos${a}`;
  const l = `lev${a}`;
  nodes.push({ id: p, kind: 'position', x: 0, y: i * 232, settings: { asset: a, margin: 20000 } });
  nodes.push({ id: l, kind: 'leverage', x: 264, y: i * 232 + 16, settings: { lev: 5 } });
  edges.push(link(p, l, 'position'), link(l, 'rules', 'position'));
});
nodes.push(
  { id: 'rules', kind: 'newsRules', x: 560, y: 40, settings: { ...DEFAULTS.newsRules, decisions: {} } },
  { id: 'out', kind: 'output', x: 864, y: 40, settings: { ...DEFAULTS.output } },
);
edges.push(link('rules', 'out', 'position'));

export const newsLayer: Demo = { id: 'news', label: 'News layer', nodes, edges };
