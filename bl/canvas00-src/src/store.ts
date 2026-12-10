import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
} from '@xyflow/react';
import { create } from 'zustand';
import { DEMOS } from './demos';
import type { Demo } from './demos/types';
import { DEFAULTS } from './engine/presets';
import { isCompatible } from './engine/simulate';
import type { Graph, NodeKind, SettingsByKind } from './engine/types';

export type NodeData<K extends NodeKind = NodeKind> = { kind: K; settings: SettingsByKind[K] };
export type FlowNode = Node<NodeData, NodeKind>;
export type FlowEdge = Edge;
export type DemoId = Demo['id'];

const STORAGE_KEY = 'bl-canvas00:v1';

interface Invalid {
  nodeId: string;
  handleId: string;
  message: string;
  at: number;
}

interface State {
  nodes: FlowNode[];
  edges: FlowEdge[];
  demoId: DemoId;
  paused: boolean;
  highlight: string | null;
  replayTick: number;
  invalid: Invalid | null;
  onNodesChange: (c: NodeChange<FlowNode>[]) => void;
  onEdgesChange: (c: EdgeChange<FlowEdge>[]) => void;
  onConnect: (c: Connection) => void;
  setSettings: <K extends NodeKind>(id: string, patch: Partial<SettingsByKind[K]>) => void;
  loadDemo: (id: DemoId) => void;
  reset: () => void;
  addNode: (kind: NodeKind, x: number, y: number) => void;
  duplicate: (id: string) => void;
  remove: (id: string) => void;
  togglePause: () => void;
  setHighlight: (id: string | null) => void;
  replay: () => void;
  flagInvalid: (v: Omit<Invalid, 'at'>) => void;
}

const edgeType = 'flow';

function fromDemo(d: Demo): Pick<State, 'nodes' | 'edges'> {
  return {
    nodes: d.nodes.map((n) => ({
      id: n.id,
      type: n.kind,
      position: { x: n.x, y: n.y },
      data: { kind: n.kind, settings: structuredClone(n.settings) },
    })),
    edges: d.edges.map((e) => ({ ...e, type: edgeType })),
  };
}

function restore(): Partial<State> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (!Array.isArray(v.nodes) || !Array.isArray(v.edges)) return null;
    return { nodes: v.nodes, edges: v.edges, demoId: v.demoId ?? 'single', paused: !!v.paused };
  } catch {
    return null;
  }
}

let seq = 0;
const newId = (kind: string) => `${kind}-${Date.now().toString(36)}-${seq++}`;

export const useStore = create<State>((set, get) => ({
  ...fromDemo(DEMOS[0]),
  demoId: 'single',
  paused: false,
  highlight: null,
  replayTick: 0,
  invalid: null,
  ...restore(),

  onNodesChange: (c) => set({ nodes: applyNodeChanges(c, get().nodes) }),
  onEdgesChange: (c) => set({ edges: applyEdgeChanges(c, get().edges) }),
  onConnect: (c) => {
    if (!isCompatible(c)) return;
    set({ edges: addEdge({ ...c, type: edgeType, id: `e-${c.source}-${c.target}-${c.targetHandle}-${seq++}` }, get().edges) });
  },
  setSettings: (id, patch) =>
    set({
      nodes: get().nodes.map((n) =>
        n.id === id ? { ...n, data: { ...n.data, settings: { ...n.data.settings, ...patch } as NodeData['settings'] } } : n,
      ),
    }),
  loadDemo: (id) => {
    const d = DEMOS.find((x) => x.id === id)!;
    set({ ...fromDemo(d), demoId: id, highlight: null, replayTick: get().replayTick + 1 });
  },
  reset: () => get().loadDemo(get().demoId),
  addNode: (kind, x, y) =>
    set({
      nodes: [
        ...get().nodes,
        {
          id: newId(kind),
          type: kind,
          position: { x: Math.round(x / 8) * 8, y: Math.round(y / 8) * 8 },
          data: { kind, settings: structuredClone(DEFAULTS[kind]) as NodeData['settings'] },
        },
      ],
    }),
  duplicate: (id) => {
    const n = get().nodes.find((x) => x.id === id);
    if (!n) return;
    set({
      nodes: [
        ...get().nodes.map((x) => ({ ...x, selected: false })),
        {
          ...n,
          id: newId(n.data.kind),
          selected: true,
          position: { x: n.position.x + 32, y: n.position.y + 32 },
          data: structuredClone(n.data),
        },
      ],
    });
  },
  remove: (id) =>
    set({
      nodes: get().nodes.filter((n) => n.id !== id),
      edges: get().edges.filter((e) => e.source !== id && e.target !== id),
    }),
  togglePause: () => set({ paused: !get().paused }),
  setHighlight: (id) => set({ highlight: id }),
  replay: () => set({ replayTick: get().replayTick + 1 }),
  flagInvalid: (v) => set({ invalid: { ...v, at: Date.now() } }),
}));

/** Engine view of the canvas: the graph plus node settings. */
export const toGraph = (nodes: FlowNode[], edges: FlowEdge[], paused: boolean): Graph => ({
  nodes: nodes.map((n) => ({ id: n.id, kind: n.data.kind, settings: n.data.settings })),
  edges: edges.map((e) => ({ id: e.id, source: e.source, target: e.target, sourceHandle: e.sourceHandle, targetHandle: e.targetHandle })),
  paused,
});

// Persist the last canvas. Wrapped in try/catch: storage can be full or blocked.
let saveTimer: number | undefined;
useStore.subscribe((s) => {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      const nodes = s.nodes.map(({ id, type, position, data }) => ({ id, type, position, data }));
      const edges = s.edges.map(({ id, source, target, sourceHandle, targetHandle, type }) => ({
        id, source, target, sourceHandle, targetHandle, type,
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ nodes, edges, demoId: s.demoId, paused: s.paused }));
    } catch {
      /* ignore */
    }
  }, 250);
});
