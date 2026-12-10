import type { NodeKind, SettingsByKind } from '../engine/types';

export interface DemoNode<K extends NodeKind = NodeKind> {
  id: string;
  kind: K;
  x: number;
  y: number;
  settings: SettingsByKind[K];
}
export interface DemoEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle: string;
  targetHandle: string;
}
export interface Demo {
  id: 'single' | 'three' | 'news';
  label: string;
  nodes: DemoNode[];
  edges: DemoEdge[];
}

export const link = (source: string, target: string, type: string): DemoEdge => ({
  id: `e-${source}-${target}-${type}`,
  source,
  target,
  sourceHandle: `out:${type}`,
  targetHandle: `in:${type}`,
});
