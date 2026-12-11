// Pure data types for the BL orchestration canvas engine. No React here.

export type Asset = 'BTC' | 'ETH' | 'SOL';
export const ASSETS: Asset[] = ['BTC', 'ETH', 'SOL'];

export type PortType = 'position' | 'scenario' | 'news' | 'portfolio' | 'result';

export type NodeKind =
  | 'position'
  | 'leverage'
  | 'protect'
  | 'takeProfit'
  | 'scenario'
  | 'guard'
  | 'news'
  | 'newsRules'
  | 'output';

export interface PositionSettings { asset: Asset; margin: number }
export interface LeverageSettings { lev: 3 | 5 | 10 }
export interface ProtectSettings { stopOn: boolean; stopPct: number; crashFillPct: number }
export interface TakeProfitSettings { on: boolean; closeAtPct: number }
export interface ScenarioSettings { preset: PresetId; bounce: boolean }
export interface GuardSettings {
  sweepOn: boolean;
  topUpOn: boolean;
  deRiskOn: boolean;
  sweepPct: number;
  triggerPct: number;
}
export interface NewsSettings { headline: HeadlineId }
export type Decision = 'pending' | 'approved' | 'skipped';
export interface NewsRulesSettings {
  threshold: number; // percent, 50..90
  bearishOn: boolean;
  bullishOn: boolean;
  reserve: number;
  askFirst: boolean;
  decisions: Partial<Record<Asset, Decision>>;
}
export interface OutputSettings { compare: boolean }

export interface SettingsByKind {
  position: PositionSettings;
  leverage: LeverageSettings;
  protect: ProtectSettings;
  takeProfit: TakeProfitSettings;
  scenario: ScenarioSettings;
  guard: GuardSettings;
  news: NewsSettings;
  newsRules: NewsRulesSettings;
  output: OutputSettings;
}

export interface GraphNode<K extends NodeKind = NodeKind> {
  id: string;
  kind: K;
  settings: SettingsByKind[K];
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
}

export interface Graph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  paused?: boolean; // kill switch: every rule node acts as if switched off
}

export type PresetId = 'fedNight' | 'split' | 'allFall' | 'solWick';
export type HeadlineId = 'fedCut' | 'hack' | 'solOutage';

export interface SinglePreset {
  id: PresetId;
  kind: 'single';
  label: string;
  p1: number; // close level on the way up
  p2: number; // peak
  down: number; // ordinary down move (positive number)
  crash: number; // overnight crash (positive number)
}
export interface MarketPreset {
  id: PresetId;
  kind: 'market';
  label: string;
  moves: Record<Asset, number>;
}
export type ScenarioPreset = SinglePreset | MarketPreset;

export interface Headline {
  id: HeadlineId;
  label: string;
  read: Record<Asset, { dir: 1 | -1; conf: number }>;
  right: Record<Asset, number>;
  wrong: Record<Asset, number>;
}
