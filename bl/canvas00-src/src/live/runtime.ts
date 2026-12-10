// Play-money runtime for the strategy builder. Pure reducers: (state, inputs) → new state.
// Long positions, isolated margin, no fees or funding. Liquidation at a 0.9/L move, as in the demos.
import { fmtInr } from '../engine/simulate';
import { chainChildren, chainParent, effectiveLev, nodeById, outletFor, trades, triggerOf } from './graph';
import type {
  ClosedTrade,
  CloseReason,
  LiveGraph,
  LiveNode,
  LogLine,
  NewsItem,
  Outlet,
  Position,
  Prices,
  Read,
  RunState,
  StepState,
} from './types';
import { START_WALLET } from './types';

export const emptyRun = (): RunState => ({
  running: false,
  armedAt: 0,
  steps: {},
  positions: [],
  record: [],
  wallet: START_WALLET,
  log: [],
});

const r = (x: number) => Math.round(x);
let idSeq = 0;

function log(s: RunState, now: number, nodeId: string | null, text: string, tone: LogLine['tone'] = 'info') {
  s.log = [{ t: now, nodeId, text, tone }, ...s.log].slice(0, 200);
}

function step(s: RunState, id: string): StepState {
  return (s.steps[id] ??= { status: 'idle', chainReady: false });
}

export function levels(entry: number, lev: number, stopOn: boolean, stopPct: number, tpPct: number) {
  return {
    tpPrice: tpPct > 0 ? entry * (1 + tpPct / 100) : null,
    slPrice: stopOn ? entry * (1 - stopPct / 100) : null,
    liqPrice: entry * (1 - 0.9 / lev),
  };
}

export const unrealised = (p: Position, mark = p.mark) => Math.max(-p.margin, p.qty * (mark - p.entry));

function open(s: RunState, g: LiveGraph, n: LiveNode<'trade'>, price: number | undefined, now: number, why: string, conf?: number) {
  const st = step(s, n.id);
  if (!price) {
    st.status = 'waiting';
    st.note = `Waiting for a ${n.settings.asset} price`;
    return;
  }
  const isChained = !!chainParent(g, n.id);
  const margin = r(isChained && n.settings.reinvest && st.chainMargin ? st.chainMargin : n.settings.margin);
  if (s.wallet < margin) {
    st.status = 'waiting';
    st.note = `Not enough play money: needs ${fmtInr(margin)}, wallet has ${fmtInr(s.wallet)}`;
    log(s, now, n.id, st.note, 'warn');
    return;
  }
  const lev = effectiveLev(n.settings, conf);
  const pos: Position = {
    id: `pos-${now.toString(36)}-${idSeq++}`,
    stepId: n.id,
    asset: n.settings.asset,
    entry: price,
    qty: (margin * lev) / price,
    margin,
    lev,
    ...levels(price, lev, n.settings.stopOn, n.settings.stopPct, n.settings.tpPct),
    openedAt: now,
    mark: price,
    why,
  };
  s.wallet = r(s.wallet - margin);
  s.positions = [...s.positions, pos];
  st.status = 'live';
  st.note = undefined;
  log(s, now, n.id, `Opened ${pos.asset} long ${lev}x with ${fmtInr(margin)} at ${fmtInr(price)} (${why})`, 'info');
}

function close(s: RunState, g: LiveGraph, posId: string, exit: number, now: number, reason: CloseReason, prices: Prices) {
  const p = s.positions.find((x) => x.id === posId);
  if (!p) return;
  const pnl = r(reason === 'liquidated' ? -p.margin : unrealised(p, exit));
  const done: ClosedTrade = { ...p, mark: exit, exit, closedAt: now, reason, pnl };
  s.positions = s.positions.filter((x) => x.id !== posId);
  s.record = [done, ...s.record];
  s.wallet = r(s.wallet + p.margin + pnl);
  const st = step(s, p.stepId);
  st.status = 'closed';
  st.note = `${reason === 'take-profit' ? 'Take-profit' : reason === 'stop-loss' ? 'Stopped out' : reason === 'liquidated' ? 'Liquidated' : reason === 'manual' ? 'Closed by you' : 'Closed on bearish news'}: ${pnl >= 0 ? '+' : ''}${fmtInr(pnl)}`;
  log(s, now, p.stepId, `${p.asset} closed (${reason}) at ${fmtInr(exit)}: ${pnl >= 0 ? '+' : ''}${fmtInr(pnl)}`, pnl >= 0 ? 'profit' : 'loss');

  // Linked positions: only a take-profit moves the money on to the next step.
  if (reason !== 'take-profit') return;
  for (const child of chainChildren(g, p.stepId)) {
    if (child.kind !== 'trade') continue;
    const c = child as LiveNode<'trade'>;
    const cs = step(s, c.id);
    if (cs.status === 'live') continue;
    cs.chainReady = true;
    cs.chainMargin = p.margin + pnl;
    if (triggerOf(g, c.id)) {
      cs.status = s.running ? 'waiting' : 'idle';
      cs.note = `Waiting for ${c.settings.asset} news`;
      log(s, now, c.id, `Step armed with ${fmtInr(cs.chainMargin)}: waiting for a ${c.settings.asset} news trigger`);
    } else {
      cs.status = 'triggered';
      open(s, g, c, prices[c.settings.asset], now, `previous step took profit`);
    }
  }
}

/** Run: arm every step. Root steps without a trigger open straight away. */
export function arm(prev: RunState, g: LiveGraph, prices: Prices, now: number): RunState {
  const s = structuredClone(prev);
  s.running = true;
  s.armedAt = now;
  log(s, now, null, 'Strategy running: waiting for triggers');
  for (const n of trades(g)) {
    const st = step(s, n.id);
    if (st.status === 'live') continue;
    const root = !chainParent(g, n.id);
    st.chainReady = root;
    st.chainMargin = undefined;
    if (!root) {
      st.status = 'idle';
      st.note = 'Starts when the previous step takes profit';
    } else if (triggerOf(g, n.id)) {
      st.status = 'waiting';
      st.note = `Waiting for ${n.settings.asset} news`;
    } else {
      st.status = 'triggered';
      open(s, g, n, prices[n.settings.asset], now, 'opened on Run');
    }
  }
  return s;
}

/** Stop: no new triggers. Live positions keep tracking, and stops still apply. */
export function disarm(prev: RunState, now: number): RunState {
  const s = structuredClone(prev);
  s.running = false;
  for (const st of Object.values(s.steps)) {
    if (st.status === 'waiting' || st.status === 'triggered') {
      st.status = 'idle';
      st.note = undefined;
    }
  }
  log(s, now, null, 'Strategy stopped. Live positions stay open until you close them or a stop is hit.', 'warn');
  return s;
}

export function onNews(prev: RunState, g: LiveGraph, item: NewsItem, read: Read, prices: Prices, outlets: Outlet[], now: number): RunState {
  const s = structuredClone(prev);
  for (const n of trades(g)) {
    const t = triggerOf(g, n.id);
    if (!t || !item.assets.includes(n.settings.asset)) continue;
    const o = outletFor(t.settings, outlets);
    if (!o || o.id !== item.outlet || read.conf < t.settings.minConf / 100) continue;
    const st = step(s, n.id);

    if (read.dir > 0 && s.running && st.status === 'waiting' && st.chainReady && item.publishedAt >= s.armedAt) {
      st.status = 'triggered';
      const why = `${o.name}: "${item.title}", bullish ${Math.round(read.conf * 100)}%`;
      log(s, now, t.id, `Triggered ${n.settings.asset}: ${why}`, 'profit');
      open(s, g, n, prices[n.settings.asset], now, why, read.conf);
    }
    if (read.dir < 0 && n.settings.closeOnBearish) {
      for (const p of s.positions.filter((x) => x.stepId === n.id)) {
        const px = prices[p.asset] ?? p.mark;
        log(s, now, t.id, `Bearish read on ${p.asset} from ${o.name} (${Math.round(read.conf * 100)}%): closing`, 'warn');
        close(s, g, p.id, px, now, 'bearish news', prices);
      }
    }
  }
  return s;
}

export function onPrices(prev: RunState, g: LiveGraph, prices: Prices, now: number): RunState {
  const s = structuredClone(prev);
  for (const p of [...s.positions]) {
    const px = prices[p.asset];
    if (!px) continue;
    const live = s.positions.find((x) => x.id === p.id);
    if (!live) continue;
    live.mark = px;
    const n = nodeById(g, p.stepId) as LiveNode<'trade'> | undefined;
    if (px <= p.liqPrice) close(s, g, p.id, px, now, 'liquidated', prices);
    else if (p.slPrice !== null && px <= p.slPrice) close(s, g, p.id, px, now, 'stop-loss', prices);
    else if (p.tpPrice !== null && px >= p.tpPrice) {
      if (!n || n.settings.autoClose) close(s, g, p.id, px, now, 'take-profit', prices);
      else {
        const st = step(s, p.stepId);
        if (!st.note?.startsWith('Take-profit reached')) {
          st.note = 'Take-profit reached: close it yourself (auto-close is off)';
          log(s, now, p.stepId, `${p.asset} reached take-profit; auto-close is off`, 'warn');
        }
      }
    }
  }
  // Steps waiting only for a price (no trigger) open as soon as one arrives.
  for (const n of trades(g)) {
    const st = s.steps[n.id];
    if (s.running && st?.status === 'waiting' && st.chainReady && !triggerOf(g, n.id) && prices[n.settings.asset]) {
      open(s, g, n, prices[n.settings.asset], now, 'price arrived');
    }
  }
  return s;
}

export function closeManual(prev: RunState, g: LiveGraph, posId: string, prices: Prices, now: number): RunState {
  const s = structuredClone(prev);
  const p = s.positions.find((x) => x.id === posId);
  if (!p) return s;
  // DECISION: a manual close never starts the next linked step; only a take-profit does.
  close(s, g, posId, prices[p.asset] ?? p.mark, now, 'manual', prices);
  return s;
}

/** Edit a live position's stop and take-profit (the card's fields apply straight away). */
export function editLevels(prev: RunState, g: LiveGraph, stepId: string): RunState {
  const s = structuredClone(prev);
  const n = nodeById(g, stepId) as LiveNode<'trade'> | undefined;
  if (!n) return s;
  s.positions = s.positions.map((p) =>
    p.stepId === stepId ? { ...p, ...levels(p.entry, p.lev, n.settings.stopOn, n.settings.stopPct, n.settings.tpPct), liqPrice: p.liqPrice } : p,
  );
  return s;
}

export function resetWallet(): RunState {
  return emptyRun();
}
