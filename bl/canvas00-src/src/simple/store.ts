import { create } from 'zustand';
import { fmtInr } from '../engine/simulate';
import { fetchNews, fetchPrices, type NewsSource, type PriceSource } from '../live/feeds';
import { SAMPLE_OUTLETS } from '../live/outlets';
import { readHeadline } from '../live/sentiment';
import type { Asset, NewsItem, Outlet, Prices } from '../live/types';
import {
  DEFAULT_RULE, closePos, decide, exitFor, levelsFor, openPos, testHeadline, windowStats,
  type Headline, type Pos, type Reason, type Rule, type Stats, type Trade,
} from './engine';

const KEY = 'bl-canvas00:simple:v1';
const START = 100000;
const EVAL_MS = 15 * 60 * 1000;

export interface LogLine { t: number; text: string; tone: 'info' | 'profit' | 'loss' | 'warn'; card: string }
interface PendingEval { outlet: string; asset: Asset; dir: 1 | -1; p0: number; due: number }

interface State {
  asset: Asset;
  outlets: Outlet[];
  selected: string[];
  rule: Rule;
  armed: boolean;
  position: Pos | null;
  record: Trade[];
  wallet: number;
  news: Headline[];
  prices: Prices;
  priceSource: PriceSource | null;
  newsSource: NewsSource | 'Test events only' | null;
  lastActionAt: number;
  log: LogLine[];
  testN: number;
  testOutlet: string;
  pending: PendingEval[];
  flash: { text: string; at: number } | null;

  setAsset: (a: Asset) => void;
  toggleOutlet: (id: string) => void;
  setRule: (p: Partial<Rule>) => void;
  start: () => void;
  stop: () => void;
  fireTest: (positive: boolean) => void;
  setTestOutlet: (id: string) => void;
  closeNow: () => void;
  resetMoney: () => void;
  tickPrices: () => Promise<void>;
  tickNews: () => Promise<void>;
}

export function statsNow(s: Pick<State, 'news' | 'asset' | 'selected' | 'rule' | 'lastActionAt'>, now = Date.now()): Stats {
  return windowStats(s.news, s.asset, s.selected, Math.max(now - s.rule.windowH * 3600 * 1000, s.lastActionAt));
}

function load(): Partial<State> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!v || typeof v !== 'object') return {};
    return {
      asset: v.asset, outlets: v.outlets, selected: v.selected, rule: { ...DEFAULT_RULE, ...v.rule }, armed: !!v.armed,
      position: v.position ?? null, record: v.record ?? [], wallet: v.wallet ?? START, news: v.news ?? [],
      prices: v.prices ?? {}, lastActionAt: v.lastActionAt ?? 0, log: v.log ?? [], testN: v.testN ?? 0,
      testOutlet: v.testOutlet, pending: v.pending ?? [],
    };
  } catch {
    return {};
  }
}

export const useSimple = create<State>((set, get) => {
  const log = (text: string, tone: LogLine['tone'], card: string) =>
    set({ log: [{ t: Date.now(), text, tone, card }, ...get().log].slice(0, 100) });

  const close = (reason: Reason, now: number) => {
    const s = get();
    const p = s.position;
    if (!p) return;
    const price = s.prices[p.asset] ?? p.mark;
    const t = closePos(p, price, now, reason);
    set({ position: null, record: [t, ...s.record], wallet: Math.round(s.wallet + p.margin + t.pnl), lastActionAt: now + 1 });
    log(`Closed ${p.asset} (${reason}) at ${fmtInr(price)}: ${t.pnl >= 0 ? '+' : ''}${fmtInr(t.pnl)}`, t.pnl >= 0 ? 'profit' : 'loss', 'position');
  };

  /** Apply the rule to the news in the window. */
  const evaluate = (now: number) => {
    const s = get();
    if (!s.armed) return;
    const d = decide(statsNow(s, now), s.rule, !!s.position);
    if (d.act === 'open') {
      const price = s.prices[s.asset];
      if (!price) return log(`Rule met (${d.why}) but no ${s.asset} price yet`, 'warn', 'rule');
      if (s.wallet < s.rule.margin) return log(`Rule met but play money is short: needs ${fmtInr(s.rule.margin)}`, 'warn', 'rule');
      const pos = openPos(s.asset, price, s.rule, now, d.why);
      set({ position: pos, wallet: Math.round(s.wallet - s.rule.margin), lastActionAt: now + 1, flash: { text: `Triggered: ${d.why}`, at: now } });
      log(`Triggered by ${d.why}: opened ${s.asset} long ${s.rule.lev}x with ${fmtInr(s.rule.margin)} at ${fmtInr(price)}`, 'profit', 'rule');
    } else if (d.act === 'close') {
      log(`Negative news rule met: ${d.why}`, 'warn', 'rule');
      close('negative news', now);
    }
  };

  const ingest = (items: NewsItem[], now: number) => {
    const s = get();
    const known = new Set(s.news.map((x) => x.item.id));
    const fresh = items.filter((x) => !known.has(x.id));
    if (!fresh.length) return;
    let outlets = s.outlets;
    const pending = [...s.pending];
    const added: Headline[] = [];
    for (const item of fresh) {
      if (!outlets.some((o) => o.id === item.outlet)) outlets = [...outlets, { id: item.outlet, name: item.outletName, sample: item.sample, hits: 0, total: 0 }];
      const read = readHeadline(item.title);
      added.push({ item, read });
      if (read.dir !== 0) for (const a of item.assets) {
        const p0 = s.prices[a];
        if (p0) pending.push({ outlet: item.outlet, asset: a, dir: read.dir, p0, due: now + EVAL_MS });
      }
    }
    added.sort((a, b) => b.item.publishedAt - a.item.publishedAt);
    set({ outlets, pending, news: [...added, ...s.news].slice(0, 150) });
    evaluate(now);
  };

  const sorted = [...SAMPLE_OUTLETS].sort((a, b) => (b.hits + 2) / (b.total + 4) - (a.hits + 2) / (a.total + 4));

  return {
    asset: 'BTC',
    outlets: structuredClone(SAMPLE_OUTLETS),
    selected: [sorted[0].id],
    rule: DEFAULT_RULE,
    armed: false,
    position: null,
    record: [],
    wallet: START,
    news: [],
    prices: {},
    priceSource: null,
    newsSource: null,
    lastActionAt: 0,
    log: [],
    testN: 0,
    testOutlet: sorted[0].id,
    pending: [],
    flash: null,
    ...load(),

    setAsset: (asset) => {
      if (get().position) return;
      set({ asset });
    },
    toggleOutlet: (id) => {
      const sel = get().selected;
      const selected = sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id];
      set({ selected, testOutlet: selected.includes(get().testOutlet) ? get().testOutlet : (selected[0] ?? '') });
      evaluate(Date.now());
    },
    setRule: (p) => {
      const rule = { ...get().rule, ...p };
      set({ rule });
      const pos = get().position;
      // Editing the stop or take-profit applies to the live position.
      if (pos) set({ position: { ...pos, ...levelsFor(pos.entry, pos.lev, rule), liqPrice: pos.liqPrice } });
    },
    start: () => {
      set({ armed: true });
      log(`Watching ${get().asset} news. Opens at ${get().rule.openPct}% positive of at least ${get().rule.minCount} headlines.`, 'info', 'rule');
      evaluate(Date.now());
    },
    stop: () => {
      set({ armed: false });
      log('Stopped watching. An open position stays open until you close it or it hits a stop or take-profit.', 'warn', 'rule');
    },
    fireTest: (positive) => {
      const s = get();
      const outlet = s.outlets.find((o) => o.id === s.testOutlet) ?? s.outlets.find((o) => s.selected.includes(o.id));
      if (!outlet) return log('Pick at least one news outlet first.', 'warn', 'events');
      const now = Date.now();
      const title = testHeadline(s.asset, positive, s.testN);
      set({ testN: s.testN + 1 });
      ingest([{ id: `test-${now}-${s.testN}`, title, outlet: outlet.id, outletName: outlet.name, assets: [s.asset], publishedAt: now, sample: true }], now);
    },
    setTestOutlet: (testOutlet) => set({ testOutlet }),
    closeNow: () => close('manual', Date.now()),
    resetMoney: () => {
      if (get().position) return;
      set({ wallet: START, record: [], log: [] });
    },
    tickPrices: async () => {
      const { prices, source } = await fetchPrices(get().prices);
      const now = Date.now();
      const s = get();
      let outlets = s.outlets;
      const pending: PendingEval[] = [];
      for (const p of s.pending) {
        const px = prices[p.asset];
        if (p.due > now || !px) { pending.push(p); continue; }
        const hit = (px - p.p0) * p.dir > 0;
        outlets = outlets.map((o) => (o.id === p.outlet ? { ...o, hits: o.hits + (hit ? 1 : 0), total: o.total + 1 } : o));
      }
      let position = s.position;
      if (position && prices[position.asset]) {
        const px = prices[position.asset]!;
        position = { ...position, mark: px, path: [...position.path, px].slice(-120) };
      }
      set({ prices, priceSource: source, outlets, pending, position });
      if (position) {
        const r = exitFor(position, position.mark);
        if (r) close(r, now);
      }
      evaluate(now);
    },
    tickNews: async () => {
      const live = await fetchNews();
      if (live) {
        set({ newsSource: live.source });
        ingest(live.items, Date.now());
      } else set({ newsSource: 'Test events only' });
    },
  };
});

let timer: number | undefined;
useSimple.subscribe((s) => {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    try {
      const { asset, outlets, selected, rule, armed, position, record, wallet, prices, lastActionAt, log, testN, testOutlet, pending } = s;
      localStorage.setItem(KEY, JSON.stringify({
        asset, outlets, selected, rule, armed, position, record, wallet, news: s.news.slice(0, 80), prices, lastActionAt, log, testN, testOutlet, pending,
      }));
    } catch {
      /* storage full or blocked */
    }
  }, 300);
});
