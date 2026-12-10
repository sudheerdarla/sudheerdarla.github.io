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
import { isCompatible } from '../engine/simulate';
import { fetchNews, fetchPrices, sampleHeadline, type NewsSource, type PriceSource } from './feeds';
import { SAMPLE_OUTLETS, slug } from './outlets';
import { arm, closeManual, disarm, editLevels, emptyRun, onNews, onPrices } from './runtime';
import { assetsIn as assetsFor, readHeadline } from './sentiment';
import type { Asset, LiveGraph, LiveKind, LiveSettingsByKind, NewsItem, Outlet, Prices, Read, RunState } from './types';

export type LiveData<K extends LiveKind = LiveKind> = { kind: K; settings: LiveSettingsByKind[K] };
export type LiveFlowNode = Node<LiveData, LiveKind>;

export interface Strategy {
  name: string;
  savedAt: number;
  nodes: LiveFlowNode[];
  edges: Edge[];
}

interface PendingEval {
  outlet: string;
  asset: Asset;
  dir: 1 | -1;
  p0: number;
  due: number;
}

export const DEFAULT_SETTINGS: { [K in LiveKind]: LiveSettingsByKind[K] } = {
  trigger: { outlet: 'best', minConf: 65 },
  trade: {
    asset: 'BTC', margin: 20000, lev: 5, scaleLev: true, stopOn: true, stopPct: 3, tpPct: 5,
    autoClose: true, closeOnBearish: true, reinvest: true,
  },
  outcome: {},
};

const EVAL_MS = 15 * 60 * 1000; // an outlet's read is scored against the price 15 minutes later

function starter(): { nodes: LiveFlowNode[]; edges: Edge[] } {
  const n = <K extends LiveKind>(id: string, kind: K, x: number, y: number, settings: LiveSettingsByKind[K]): LiveFlowNode => ({
    id, type: kind, position: { x, y }, data: { kind, settings: structuredClone(settings) },
  });
  const e = (source: string, target: string, t: 'signal' | 'chain'): Edge => ({
    id: `e-${source}-${target}`, source, target, sourceHandle: `out:${t}`, targetHandle: `in:${t}`, type: 'live',
  });
  return {
    nodes: [
      n('trig1', 'trigger', 0, 0, { outlet: 'best', minConf: 65 }),
      n('step1', 'trade', 296, 0, { ...DEFAULT_SETTINGS.trade, asset: 'BTC' }),
      n('trig2', 'trigger', 624, 360, { outlet: 'best', minConf: 70 }),
      n('step2', 'trade', 936, 0, { ...DEFAULT_SETTINGS.trade, asset: 'SOL', lev: 3, tpPct: 6 }),
      n('outcome', 'outcome', 1264, 0, {}),
    ],
    edges: [e('trig1', 'step1', 'signal'), e('step1', 'step2', 'chain'), e('trig2', 'step2', 'signal'), e('step2', 'outcome', 'chain')],
  };
}

const KEY = 'bl-canvas00:builder:v1';

interface State {
  nodes: LiveFlowNode[];
  edges: Edge[];
  name: string;
  run: RunState;
  outlets: Outlet[];
  news: { item: NewsItem; read: Read }[];
  prices: Prices;
  priceSource: PriceSource | null;
  newsSource: NewsSource | null;
  pricedAt: number;
  pending: PendingEval[];
  strategies: Strategy[];
  highlight: string | null;
  hint: { text: string; at: number } | null;

  onNodesChange: (c: NodeChange<LiveFlowNode>[]) => void;
  onEdgesChange: (c: EdgeChange<Edge>[]) => void;
  onConnect: (c: Connection) => void;
  setSettings: <K extends LiveKind>(id: string, patch: Partial<LiveSettingsByKind[K]>) => void;
  addNode: (kind: LiveKind, x: number, y: number) => void;
  duplicate: (id: string) => void;
  remove: (id: string) => void;
  setName: (n: string) => void;
  start: () => void;
  stop: () => void;
  closePosition: (id: string) => void;
  resetWallet: () => void;
  tickPrices: () => Promise<void>;
  tickNews: () => Promise<void>;
  injectHeadline: (title: string, outlet: string) => void;
  saveStrategy: () => void;
  loadStrategy: (name: string) => void;
  deleteStrategy: (name: string) => void;
  newStrategy: () => void;
  setHighlight: (id: string | null) => void;
  flag: (text: string) => void;
}

export const graphOf = (nodes: LiveFlowNode[], edges: Edge[]): LiveGraph => ({
  nodes: nodes.map((n) => ({ id: n.id, kind: n.data.kind, settings: n.data.settings })),
  edges: edges.map((e) => ({ id: e.id, source: e.source, target: e.target, sourceHandle: e.sourceHandle, targetHandle: e.targetHandle })),
});

function load(): Partial<State> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!v || !Array.isArray(v.nodes)) return {};
    return {
      nodes: v.nodes, edges: v.edges, name: v.name ?? 'My strategy', run: v.run ?? emptyRun(),
      outlets: v.outlets ?? structuredClone(SAMPLE_OUTLETS), news: v.news ?? [], pending: v.pending ?? [],
      strategies: v.strategies ?? [], prices: v.prices ?? {},
    };
  } catch {
    return {};
  }
}

let seq = 0;

export const useBuilder = create<State>((set, get) => {
  const g = () => graphOf(get().nodes, get().edges);

  /** Feed one headline through the outlet track record and the strategy. */
  const ingest = (items: NewsItem[], now: number) => {
    const st = get();
    const known = new Set(st.news.map((x) => x.item.id));
    const fresh = items.filter((x) => !known.has(x.id)).sort((a, b) => a.publishedAt - b.publishedAt);
    if (!fresh.length) return;
    let outlets = st.outlets;
    let run = st.run;
    const pending = [...st.pending];
    const added: State['news'] = [];
    for (const item of fresh) {
      if (!outlets.some((o) => o.id === item.outlet)) {
        outlets = [...outlets, { id: item.outlet, name: item.outletName, sample: item.sample, hits: 0, total: 0 }];
      }
      const read = readHeadline(item.title);
      added.push({ item, read });
      if (read.dir !== 0) {
        for (const a of item.assets) {
          const p0 = st.prices[a];
          if (p0) pending.push({ outlet: item.outlet, asset: a, dir: read.dir, p0, due: now + EVAL_MS });
        }
      }
      run = onNews(run, g(), item, read, st.prices, outlets, now);
    }
    set({ outlets, run, pending, news: [...added.reverse(), ...st.news].slice(0, 80) });
  };

  return {
    ...starter(),
    name: 'Momentum ladder',
    run: emptyRun(),
    outlets: structuredClone(SAMPLE_OUTLETS),
    news: [],
    prices: {},
    priceSource: null,
    newsSource: null,
    pricedAt: 0,
    pending: [],
    strategies: [],
    highlight: null,
    hint: null,
    ...load(),

    onNodesChange: (c) => {
      const liveIds = new Set(get().run.positions.map((p) => p.stepId));
      const blocked = c.filter((x) => x.type === 'remove' && liveIds.has(x.id));
      if (blocked.length) get().flag('Close the live position on this card before deleting it.');
      set({ nodes: applyNodeChanges(c.filter((x) => !blocked.includes(x)), get().nodes) });
    },
    onEdgesChange: (c) => set({ edges: applyEdgeChanges(c, get().edges) }),
    onConnect: (c) => {
      if (!isCompatible(c)) return;
      // One trigger and one previous step per trade.
      const edges = get().edges.filter((e) => !(e.target === c.target && e.targetHandle === c.targetHandle));
      set({ edges: addEdge({ ...c, type: 'live', id: `e-${c.source}-${c.target}-${seq++}` }, edges) });
    },
    setSettings: (id, patch) => {
      set({
        nodes: get().nodes.map((n) =>
          n.id === id ? { ...n, data: { ...n.data, settings: { ...n.data.settings, ...patch } as LiveData['settings'] } } : n,
        ),
      });
      if (get().run.positions.some((p) => p.stepId === id)) set({ run: editLevels(get().run, g(), id) });
    },
    addNode: (kind, x, y) =>
      set({
        nodes: [
          ...get().nodes,
          {
            id: `${kind}-${Date.now().toString(36)}-${seq++}`,
            type: kind,
            position: { x: Math.round(x / 8) * 8, y: Math.round(y / 8) * 8 },
            data: { kind, settings: structuredClone(DEFAULT_SETTINGS[kind]) as LiveData['settings'] },
          },
        ],
      }),
    duplicate: (id) => {
      const n = get().nodes.find((x) => x.id === id);
      if (!n) return;
      set({
        nodes: [
          ...get().nodes,
          { ...n, id: `${n.data.kind}-${Date.now().toString(36)}-${seq++}`, selected: false, position: { x: n.position.x + 32, y: n.position.y + 32 }, data: structuredClone(n.data) },
        ],
      });
    },
    remove: (id) => {
      if (get().run.positions.some((p) => p.stepId === id)) {
        get().flag('Close the live position on this card before deleting it.');
        return;
      }
      set({ nodes: get().nodes.filter((n) => n.id !== id), edges: get().edges.filter((e) => e.source !== id && e.target !== id) });
    },
    setName: (name) => set({ name }),
    start: () => set({ run: arm(get().run, g(), get().prices, Date.now()) }),
    stop: () => set({ run: disarm(get().run, Date.now()) }),
    closePosition: (id) => set({ run: closeManual(get().run, g(), id, get().prices, Date.now()) }),
    resetWallet: () => {
      if (get().run.positions.length) {
        get().flag('Close live positions before resetting play money.');
        return;
      }
      set({ run: emptyRun() });
    },
    tickPrices: async () => {
      const { prices, source } = await fetchPrices(get().prices);
      const now = Date.now();
      const st = get();
      // Score outlets whose reads have come due.
      let outlets = st.outlets;
      const pending: PendingEval[] = [];
      for (const p of st.pending) {
        const px = prices[p.asset];
        if (p.due > now || !px) {
          pending.push(p);
          continue;
        }
        const hit = (px - p.p0) * p.dir > 0;
        outlets = outlets.map((o) => (o.id === p.outlet ? { ...o, hits: o.hits + (hit ? 1 : 0), total: o.total + 1 } : o));
      }
      set({ prices, priceSource: source, pricedAt: now, outlets, pending, run: onPrices(st.run, g(), prices, now) });
    },
    tickNews: async () => {
      const live = await fetchNews();
      const now = Date.now();
      if (live) {
        set({ newsSource: live.source });
        ingest(live.items, now);
      } else {
        set({ newsSource: 'Sample feed' });
        ingest([sampleHeadline(now)], now);
      }
    },
    injectHeadline: (title, outlet) => {
      const now = Date.now();
      const o = get().outlets.find((x) => x.id === outlet);
      ingest(
        [{ id: `test-${now}-${seq++}`, title, outlet: o?.id ?? slug(outlet), outletName: o?.name ?? outlet, assets: assetsFor(title), publishedAt: now, sample: true }],
        now,
      );
    },
    saveStrategy: () => {
      const { name, nodes, edges, strategies } = get();
      const clean = nodes.map(({ id, type, position, data }) => ({ id, type, position, data: structuredClone(data) }));
      const s: Strategy = { name: name.trim() || 'Untitled strategy', savedAt: Date.now(), nodes: clean, edges: structuredClone(edges) };
      set({ strategies: [s, ...strategies.filter((x) => x.name !== s.name)] });
      get().flag(`Saved "${s.name}"`);
    },
    loadStrategy: (name) => {
      const s = get().strategies.find((x) => x.name === name);
      if (!s) return;
      if (get().run.positions.length || get().run.running) {
        get().flag('Stop the strategy and close live positions before loading another.');
        return;
      }
      set({ nodes: structuredClone(s.nodes), edges: structuredClone(s.edges), name: s.name, run: { ...get().run, steps: {}, running: false } });
    },
    deleteStrategy: (name) => set({ strategies: get().strategies.filter((x) => x.name !== name) }),
    newStrategy: () => {
      if (get().run.positions.length || get().run.running) {
        get().flag('Stop the strategy and close live positions first.');
        return;
      }
      set({ ...starter(), name: 'New strategy', run: { ...get().run, steps: {}, running: false } });
    },
    setHighlight: (highlight) => set({ highlight }),
    flag: (text) => set({ hint: { text, at: Date.now() } }),
  };
});


let timer: number | undefined;
useBuilder.subscribe((s) => {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    try {
      const nodes = s.nodes.map(({ id, type, position, data }) => ({ id, type, position, data }));
      localStorage.setItem(
        KEY,
        JSON.stringify({
          nodes, edges: s.edges, name: s.name, run: s.run, outlets: s.outlets, news: s.news.slice(0, 40),
          pending: s.pending, strategies: s.strategies, prices: s.prices,
        }),
      );
    } catch {
      /* storage full or blocked */
    }
  }, 300);
});
