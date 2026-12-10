import type { NodeKind } from '../engine/types';

// Simple 16px line icons, one per node type.
const paths: Record<NodeKind, string> = {
  position: 'M3 12h3l2-5 3 8 2-4h3',
  leverage: 'M2 12h12M5 12l3-7 3 7M8 5v-2',
  protect: 'M8 2l5 2v4c0 3-2.2 5.2-5 6-2.8-.8-5-3-5-6V4z',
  takeProfit: 'M3 13l4-4 3 2 4-6M10 5h4v4',
  scenario: 'M2 10c2-6 4-6 6 0s4 6 6 0',
  guard: 'M3 4h10v8H3zM3 7h10M6 10h1',
  news: 'M3 3h8v10H3zM11 6h2v6a1 1 0 0 1-2 0M5 6h4M5 9h4',
  newsRules: 'M3 4h10M3 8h6M3 12h4M12 9l2 2-2 2',
  output: 'M2 13h12M4 13V8M8 13V4M12 13V10',
};

export function NodeIcon({ kind }: { kind: NodeKind }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[kind]} />
    </svg>
  );
}

export const KIND_LABEL: Record<NodeKind, string> = {
  position: 'Position',
  leverage: 'Leverage',
  protect: 'Protect',
  takeProfit: 'Take-profit',
  scenario: 'Scenario',
  guard: 'Portfolio guard',
  news: 'News',
  newsRules: 'News rules',
  output: 'Output',
};

export const KIND_BLURB: Record<NodeKind, string> = {
  position: 'Asset and margin',
  leverage: '3x, 5x or 10x',
  protect: 'Stop-loss',
  takeProfit: 'Close half, trail rest',
  scenario: 'Market moves to test',
  guard: 'Sweep, top-up, de-risk',
  news: 'Sample headlines',
  newsRules: 'Act on AI read',
  output: 'P&L preview',
};
