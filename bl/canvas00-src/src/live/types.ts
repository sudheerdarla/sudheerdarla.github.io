// Strategy builder (play money). Pure data types, no React.
import type { Asset } from '../engine/types';
export type { Asset };

export type LiveKind = 'trigger' | 'trade' | 'outcome';

export interface TriggerSettings {
  outlet: string; // outlet id, or 'best' for the best-scoring outlet at the time
  minConf: number; // percent, 50..95
}

export interface TradeSettings {
  asset: Asset;
  margin: number; // ₹ play money
  lev: 3 | 5 | 10;
  scaleLev: boolean; // raise/lower leverage one step with the news confidence
  stopOn: boolean;
  stopPct: number; // price move against, e.g. 3
  tpPct: number; // price move in favour that closes the trade, e.g. 5
  autoClose: boolean; // close automatically at take-profit / stop
  closeOnBearish: boolean; // close early on a bearish read from the trigger's outlet
  reinvest: boolean; // a chained step reinvests the previous step's payout
}

export type OutcomeSettings = Record<string, never>;

export interface LiveSettingsByKind {
  trigger: TriggerSettings;
  trade: TradeSettings;
  outcome: OutcomeSettings;
}

export interface LiveNode<K extends LiveKind = LiveKind> {
  id: string;
  kind: K;
  settings: LiveSettingsByKind[K];
}
export interface LiveEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
}
export interface LiveGraph {
  nodes: LiveNode[];
  edges: LiveEdge[];
}

export type Prices = Partial<Record<Asset, number>>; // ₹ per coin

export interface NewsItem {
  id: string;
  title: string;
  outlet: string; // outlet id
  outletName: string;
  assets: Asset[];
  publishedAt: number; // ms
  sample: boolean;
}

export interface Read {
  dir: 1 | -1 | 0;
  conf: number; // 0.5..0.95
}

export interface Outlet {
  id: string;
  name: string;
  sample: boolean;
  hits: number;
  total: number;
}

export type StepStatus = 'idle' | 'waiting' | 'triggered' | 'live' | 'closed';

export interface Position {
  id: string;
  stepId: string;
  asset: Asset;
  entry: number;
  qty: number;
  margin: number;
  lev: number;
  tpPrice: number | null;
  slPrice: number | null;
  liqPrice: number;
  openedAt: number;
  mark: number;
  why: string;
}

export type CloseReason = 'take-profit' | 'stop-loss' | 'liquidated' | 'manual' | 'bearish news';

export interface ClosedTrade extends Position {
  exit: number;
  closedAt: number;
  reason: CloseReason;
  pnl: number;
}

export interface StepState {
  status: StepStatus;
  chainReady: boolean;
  chainMargin?: number;
  note?: string;
}

export interface LogLine {
  t: number;
  nodeId: string | null;
  text: string;
  tone: 'info' | 'profit' | 'loss' | 'warn';
}

export interface RunState {
  running: boolean;
  armedAt: number;
  steps: Record<string, StepState>;
  positions: Position[];
  record: ClosedTrade[];
  wallet: number; // free play money, ₹
  log: LogLine[];
}

export const START_WALLET = 100000;
