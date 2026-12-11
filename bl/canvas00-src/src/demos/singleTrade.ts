import { DEFAULTS } from '../engine/presets';
import { link, type Demo } from './types';

// Demo 1: Position BTC ₹50,000 → Leverage → Protect → Take-profit → Output, plus Scenario "Fed night".
export const singleTrade: Demo = {
  id: 'single',
  label: 'Single trade',
  nodes: [
    { id: 'pos', kind: 'position', x: 0, y: 96, settings: { asset: 'BTC', margin: 50000 } },
    { id: 'lev', kind: 'leverage', x: 264, y: 96, settings: { ...DEFAULTS.leverage } },
    { id: 'protect', kind: 'protect', x: 528, y: 96, settings: { ...DEFAULTS.protect } },
    { id: 'tp', kind: 'takeProfit', x: 792, y: 96, settings: { ...DEFAULTS.takeProfit } },
    { id: 'scen', kind: 'scenario', x: 792, y: 400, settings: { preset: 'fedNight', bounce: false } },
    { id: 'out', kind: 'output', x: 1072, y: 56, settings: { ...DEFAULTS.output } },
  ],
  edges: [
    link('pos', 'lev', 'position'),
    link('lev', 'protect', 'position'),
    link('protect', 'tp', 'position'),
    link('tp', 'out', 'position'),
    link('scen', 'out', 'scenario'),
  ],
};
