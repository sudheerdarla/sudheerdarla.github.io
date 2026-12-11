import type { Headline, HeadlineId, PresetId, ScenarioPreset, SettingsByKind, NodeKind } from './types';

export const PRESETS: Record<PresetId, ScenarioPreset> = {
  fedNight: { id: 'fedNight', kind: 'single', label: 'Fed night', p1: 0.05, p2: 0.08, down: 0.05, crash: 0.1 },
  split: { id: 'split', kind: 'market', label: 'Split market', moves: { BTC: 0.1, ETH: -0.08, SOL: -0.22 } },
  allFall: { id: 'allFall', kind: 'market', label: 'Everything falls', moves: { BTC: -0.12, ETH: -0.15, SOL: -0.22 } },
  solWick: { id: 'solWick', kind: 'market', label: 'SOL wick', moves: { BTC: 0.03, ETH: 0.02, SOL: -0.19 } },
};
export const MARKET_PRESETS: PresetId[] = ['split', 'allFall', 'solWick'];

// All headlines are hard-coded samples. There is no real news feed or AI model.
export const HEADLINES: Record<HeadlineId, Headline> = {
  fedCut: {
    id: 'fedCut',
    label: 'Fed signals rate cut',
    read: { BTC: { dir: 1, conf: 0.7 }, ETH: { dir: 1, conf: 0.65 }, SOL: { dir: 1, conf: 0.6 } },
    right: { BTC: 0.06, ETH: 0.08, SOL: 0.1 },
    wrong: { BTC: -0.04, ETH: -0.05, SOL: -0.07 },
  },
  hack: {
    id: 'hack',
    label: 'Major exchange hacked',
    read: { BTC: { dir: -1, conf: 0.75 }, ETH: { dir: -1, conf: 0.7 }, SOL: { dir: -1, conf: 0.8 } },
    right: { BTC: -0.08, ETH: -0.1, SOL: -0.18 },
    wrong: { BTC: 0.02, ETH: 0.02, SOL: 0.03 },
  },
  solOutage: {
    id: 'solOutage',
    label: 'SOL network outage',
    read: { BTC: { dir: -1, conf: 0.55 }, ETH: { dir: 1, conf: 0.55 }, SOL: { dir: -1, conf: 0.85 } },
    right: { BTC: -0.01, ETH: 0.03, SOL: -0.15 },
    wrong: { BTC: 0, ETH: 0, SOL: 0.04 },
  },
};

export const DEFAULTS: { [K in NodeKind]: SettingsByKind[K] } = {
  position: { asset: 'BTC', margin: 50000 },
  leverage: { lev: 10 },
  protect: { stopOn: false, stopPct: 4, crashFillPct: 6 },
  takeProfit: { on: false, closeAtPct: 5 },
  scenario: { preset: 'fedNight', bounce: false },
  guard: { sweepOn: true, topUpOn: true, deRiskOn: true, sweepPct: 50, triggerPct: 10 },
  news: { headline: 'fedCut' },
  newsRules: { threshold: 65, bearishOn: true, bullishOn: true, reserve: 20000, askFirst: true, decisions: {} },
  output: { compare: true },
};

/** Port layout per node kind. Handle ids are `in:<type>` / `out:<type>`. */
export const PORTS: Record<NodeKind, { inputs: string[]; outputs: string[] }> = {
  position: { inputs: [], outputs: ['position'] },
  leverage: { inputs: ['position'], outputs: ['position'] },
  protect: { inputs: ['position'], outputs: ['position'] },
  takeProfit: { inputs: ['position'], outputs: ['position'] },
  scenario: { inputs: [], outputs: ['scenario'] },
  guard: { inputs: ['position'], outputs: ['portfolio'] },
  news: { inputs: [], outputs: ['news'] },
  newsRules: { inputs: ['news', 'position'], outputs: ['position'] },
  output: { inputs: ['position', 'portfolio', 'scenario'], outputs: ['result'] },
};

export const RULE_KINDS: NodeKind[] = ['protect', 'takeProfit', 'guard', 'newsRules'];
