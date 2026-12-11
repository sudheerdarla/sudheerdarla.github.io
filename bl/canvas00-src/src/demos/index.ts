import { newsLayer } from './newsLayer';
import { singleTrade } from './singleTrade';
import { threeAsset } from './threeAsset';
import type { Demo } from './types';
import type { Graph } from '../engine/types';

export const DEMOS: Demo[] = [singleTrade, threeAsset, newsLayer];

export const demoGraph = (d: Demo): Graph => ({
  nodes: d.nodes.map(({ id, kind, settings }) => ({ id, kind, settings: structuredClone(settings) })),
  edges: d.edges.map((e) => ({ ...e })),
});
