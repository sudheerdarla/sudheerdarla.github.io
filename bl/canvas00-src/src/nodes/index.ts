import type { NodeTypes } from '@xyflow/react';
import { GuardNode } from './GuardNode';
import { LeverageNode } from './LeverageNode';
import { NewsNode } from './NewsNode';
import { NewsRulesNode } from './NewsRulesNode';
import { OutputNode } from './OutputNode';
import { PositionNode } from './PositionNode';
import { ProtectNode } from './ProtectNode';
import { ScenarioNode } from './ScenarioNode';
import { TakeProfitNode } from './TakeProfitNode';

export const nodeTypes: NodeTypes = {
  position: PositionNode,
  leverage: LeverageNode,
  protect: ProtectNode,
  takeProfit: TakeProfitNode,
  scenario: ScenarioNode,
  guard: GuardNode,
  news: NewsNode,
  newsRules: NewsRulesNode,
  output: OutputNode,
} as NodeTypes;
