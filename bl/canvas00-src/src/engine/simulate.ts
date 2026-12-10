// BL orchestration canvas: simulation engine.
// Pure functions only. Takes the graph plus node settings and returns results; React only renders.
// Positions are long, isolated margin. Moves are fractions (−10% = −0.10). Fees and funding are ignored.

import { HEADLINES, MARKET_PRESETS, PRESETS, RULE_KINDS } from './presets';
import type {
  Asset,
  Graph,
  GraphEdge,
  GraphNode,
  GuardSettings,
  Headline,
  HeadlineId,
  MarketPreset,
  NewsRulesSettings,
  NodeKind,
  SettingsByKind,
  SinglePreset,
} from './types';

const r = (x: number) => Math.round(x);
const share = (loss: number, account: number) => (account > 0 ? Math.max(0, loss / account) : 0);

// ---------------------------------------------------------------------------
// Core definitions
// ---------------------------------------------------------------------------

/** exposure N = margin M × leverage L */
export const exposure = (M: number, L: number) => M * L;
/** liquidation move = 0.9 / L   (10x → −9%, 5x → −18%, 3x → −30%) */
export const liquidationMove = (L: number) => 0.9 / L;

export interface Outcome {
  pnl: number;
  liquidated: boolean;
}

// ---------------------------------------------------------------------------
// Single position (Leverage, Protect, Take-profit)
// ---------------------------------------------------------------------------

export interface SingleParams {
  M: number;
  L: number;
  stopOn: boolean;
  stop: number; // 0.04
  crashFill: number; // 0.06
  tpOn: boolean;
  tpAt?: number; // close-half level; defaults to the scenario's p1
}

export function upPnl(p: SingleParams, sc: SinglePreset): number {
  const N = exposure(p.M, p.L);
  if (p.tpOn) {
    // DECISION: with Take-profit on, half closes at the Take-profit node's level (default +5% = p1).
    const p1 = p.tpAt ?? sc.p1;
    return r((N / 2) * p1 + (N / 2) * sc.p2);
  }
  return r(N * sc.p1);
}

/** d is a positive number, e.g. 0.05 for a −5% move. */
export function downOutcome(p: SingleParams, d: number, overnight: boolean): Outcome {
  const N = exposure(p.M, p.L);
  if (p.stopOn) {
    // DECISION: a stop never fills worse than the move itself, so the fill is capped at d.
    const fill = Math.min(d, overnight ? p.crashFill : p.stop);
    if (fill < liquidationMove(p.L)) return { pnl: r(-N * fill), liquidated: false };
  }
  if (d >= liquidationMove(p.L)) return { pnl: -p.M, liquidated: true };
  return { pnl: r(-N * d), liquidated: false };
}

export interface RunResult {
  result: number; // balance − M
  wipedOn: number | null; // 1-based trade number, or null
  path: number[]; // balance after each trade, starting with M
}

/** 5-trade run: [crash, up, up, up, crash], margin M each trade. */
export function fiveTradeRun(p: SingleParams, sc: SinglePreset): RunResult {
  const seq: ('crash' | 'up')[] = ['crash', 'up', 'up', 'up', 'crash'];
  let balance = p.M;
  const path = [balance];
  for (let i = 0; i < seq.length; i++) {
    const o: Outcome =
      seq[i] === 'up' ? { pnl: upPnl(p, sc), liquidated: false } : downOutcome(p, sc.crash, true);
    if (o.liquidated) return { result: -p.M, wipedOn: i + 1, path: [...path, 0] };
    balance += o.pnl;
    path.push(balance);
  }
  return { result: r(balance - p.M), wipedOn: null, path };
}

export interface SingleTradeResult {
  up: Outcome;
  down: Outcome;
  crash: Outcome;
  worst: Outcome;
  worstPct: number; // of margin, 0..1
  run: RunResult;
}

export function singleTrade(p: SingleParams, sc: SinglePreset): SingleTradeResult {
  const up = { pnl: upPnl(p, sc), liquidated: false };
  const down = downOutcome(p, sc.down, false);
  const crash = downOutcome(p, sc.crash, true);
  const worst = [up, down, crash].reduce((a, b) => (b.pnl < a.pnl ? b : a));
  return { up, down, crash, worst, worstPct: share(-worst.pnl, p.M), run: fiveTradeRun(p, sc) };
}

// ---------------------------------------------------------------------------
// Portfolio guard (many positions)
// ---------------------------------------------------------------------------

export interface GuardPos {
  id: string;
  asset: Asset;
  M: number;
  L: number;
}

export interface GuardRules {
  sweepOn: boolean;
  topUpOn: boolean;
  deRiskOn: boolean;
  sweep: number; // 0.5
  trigger: number; // 0.10
}

export const NO_RULES: GuardRules = { sweepOn: false, topUpOn: false, deRiskOn: false, sweep: 0.5, trigger: 0.1 };

export interface GuardPosResult extends Outcome {
  id: string;
  asset: Asset;
  m: number;
  mf: number;
  lock: number;
  cut: boolean;
  trough: number;
  topup: number;
  topupFrom: Asset[];
}

export type GuardEvent =
  | { type: 'sweep'; id: string; asset: Asset; amount: number }
  | { type: 'topup'; id: string; asset: Asset; amount: number; fromIds: string[]; fromAssets: Asset[] }
  | { type: 'topupSkipped'; id: string; asset: Asset; need: number; buffer: number }
  | { type: 'derisk'; id: string; asset: Asset }
  | { type: 'liquidated'; id: string; asset: Asset };

export interface GuardResult {
  total: number;
  positions: GuardPosResult[];
  collected: number;
  used: number;
  events: GuardEvent[];
}

export function portfolioGuard(
  positions: GuardPos[],
  moves: Record<Asset, number>,
  bounce: boolean,
  rules: GuardRules,
): GuardResult {
  let buffer = 0;
  let collected = 0;
  let used = 0;
  const sources: { id: string; asset: Asset; left: number }[] = [];
  const events: GuardEvent[] = [];
  const out = new Map<string, GuardPosResult>();

  const withMoves = positions.map((p) => {
    const m = moves[p.asset];
    return { p, m, mf: bounce ? m / 2 : m, N: exposure(p.M, p.L) };
  });

  // 1. Winners (m > 0), processed first
  for (const { p, m, mf, N } of withMoves.filter((x) => x.m > 0)) {
    const lock = rules.sweepOn ? rules.sweep * N * m : 0;
    buffer += lock;
    collected += lock;
    if (lock > 0) {
      sources.push({ id: p.id, asset: p.asset, left: lock });
      events.push({ type: 'sweep', id: p.id, asset: p.asset, amount: r(lock) });
    }
    const pnl = rules.sweepOn ? rules.sweep * N * m + (1 - rules.sweep) * N * mf : N * mf;
    out.set(p.id, {
      id: p.id, asset: p.asset, m, mf, pnl: r(pnl), liquidated: false,
      lock: r(lock), cut: false, trough: 0, topup: 0, topupFrom: [],
    });
  }

  // 2. Losers (m ≤ 0), worst first
  const losers = withMoves.filter((x) => x.m <= 0).sort((a, b) => a.m - b.m);
  for (const { p, m, mf, N } of losers) {
    const M = p.M;
    const t = rules.trigger;
    const cut = rules.deRiskOn && m < -t;
    const trough = cut ? N * t + (N / 2) * (-m - t) : -N * m;
    let topup = 0;
    const topupFrom: Asset[] = [];
    if (cut) events.push({ type: 'derisk', id: p.id, asset: p.asset });
    if (trough >= 0.9 * M) {
      const need = trough / 0.9 - M + 500;
      if (rules.topUpOn && buffer >= need) {
        // only if it fully saves
        topup = need;
        buffer -= need;
        used += need;
        let left = need;
        const fromIds: string[] = [];
        for (const s of sources) {
          if (left <= 0) break;
          if (s.left <= 0) continue;
          const take = Math.min(s.left, left);
          s.left -= take;
          left -= take;
          fromIds.push(s.id);
          topupFrom.push(s.asset);
        }
        events.push({ type: 'topup', id: p.id, asset: p.asset, amount: r(need), fromIds, fromAssets: topupFrom });
      } else if (rules.topUpOn) {
        events.push({ type: 'topupSkipped', id: p.id, asset: p.asset, need: r(need), buffer: r(buffer) });
      }
    }
    const liquidated = trough >= 0.9 * (M + topup);
    const pnl = liquidated ? -(M + topup) : cut ? -N * t + (N / 2) * (mf + t) : N * mf;
    if (liquidated) events.push({ type: 'liquidated', id: p.id, asset: p.asset });
    out.set(p.id, {
      id: p.id, asset: p.asset, m, mf, pnl: r(pnl), liquidated,
      lock: 0, cut, trough: r(trough), topup: r(topup), topupFrom,
    });
  }

  const ordered = positions.map((p) => out.get(p.id)!);
  return {
    total: r(ordered.reduce((s, x) => s + x.pnl, 0)),
    positions: ordered,
    collected: r(collected),
    used: r(used),
    events,
  };
}

export const guardRulesFrom = (s: GuardSettings, paused = false): GuardRules =>
  paused
    ? { ...NO_RULES, sweep: s.sweepPct / 100, trigger: s.triggerPct / 100 }
    : { sweepOn: s.sweepOn, topUpOn: s.topUpOn, deRiskOn: s.deRiskOn, sweep: s.sweepPct / 100, trigger: s.triggerPct / 100 };

// ---------------------------------------------------------------------------
// News rules
// ---------------------------------------------------------------------------

export interface NewsParams {
  threshold: number; // fraction, 0.65
  bearishOn: boolean;
  bullishOn: boolean;
  reserve: number;
  skipped?: Asset[]; // actions the user skipped (Ask before acting)
}

export type NewsAction = 'cut' | 'add' | 'none';

export interface NewsPlanItem {
  id: string;
  asset: Asset;
  dir: 1 | -1;
  conf: number;
  acts: boolean; // confidence ≥ threshold
  action: NewsAction; // the rule that fires (before any skip)
  applied: boolean; // false when the user skipped it
  extra: number;
  M: number; // M' (margin after action)
  N: number; // exposure after action
}

export function newsPlan(positions: GuardPos[], headline: Headline, p: NewsParams): NewsPlanItem[] {
  const skipped = new Set(p.skipped ?? []);
  const base = positions.map((pos) => {
    const read = headline.read[pos.asset];
    const acts = read.conf >= p.threshold - 1e-9;
    const action: NewsAction =
      acts && read.dir < 0 && p.bearishOn ? 'cut' : acts && read.dir > 0 && p.bullishOn ? 'add' : 'none';
    return { pos, read, acts, action, applied: action !== 'none' && !skipped.has(pos.asset) };
  });
  const addCount = base.filter((b) => b.action === 'add' && b.applied).length;
  return base.map(({ pos, read, acts, action, applied }) => {
    let M = pos.M;
    let N = exposure(pos.M, pos.L);
    let extra = 0;
    if (applied && action === 'cut') {
      N = exposure(pos.M, pos.L) / 2; // half the exposure, margin stays
    } else if (applied && action === 'add') {
      extra = p.reserve / addCount;
      M = pos.M + extra;
      N = exposure(M, pos.L);
    }
    return { id: pos.id, asset: pos.asset, dir: read.dir, conf: read.conf, acts, action, applied, extra: r(extra), M: r(M), N: r(N) };
  });
}

export function planPnl(plan: { asset: Asset; M: number; N: number }[], moves: Record<Asset, number>) {
  const rows = plan.map((x) => {
    const pnl = x.N * moves[x.asset];
    return -pnl >= 0.9 * x.M ? { asset: x.asset, pnl: -x.M, liquidated: true } : { asset: x.asset, pnl: r(pnl), liquidated: false };
  });
  return { rows, total: r(rows.reduce((s, x) => s + x.pnl, 0)) };
}

export interface NewsResult {
  plan: NewsPlanItem[];
  right: { rules: ReturnType<typeof planPnl>; none: ReturnType<typeof planPnl> };
  wrong: { rules: ReturnType<typeof planPnl>; none: ReturnType<typeof planPnl> };
}

export function newsOutcome(positions: GuardPos[], headline: Headline, p: NewsParams): NewsResult {
  const plan = newsPlan(positions, headline, p);
  const none = positions.map((x) => ({ asset: x.asset, M: x.M, N: exposure(x.M, x.L) }));
  return {
    plan,
    right: { rules: planPnl(plan, headline.right), none: planPnl(none, headline.right) },
    wrong: { rules: planPnl(plan, headline.wrong), none: planPnl(none, headline.wrong) },
  };
}

// ---------------------------------------------------------------------------
// Graph evaluation
// ---------------------------------------------------------------------------

interface Stream {
  id: string; // the Position node it started from
  asset: Asset;
  M: number;
  L: number;
  stop: { on: boolean; stop: number; crashFill: number };
  tp: { on: boolean; at: number };
  news?: { rulesId: string; settings: NewsRulesSettings; headline: HeadlineId | null };
}

export type EdgeState = 'neutral' | 'profit' | 'loss' | 'liquidated';

export interface SingleRow {
  label: string;
  rules: Outcome & { count: number };
  none: Outcome & { count: number };
}

export type OutputResult =
  | { mode: 'empty'; hint: string }
  | {
      mode: 'single';
      scenario: string;
      rows: SingleRow[];
      worst: { pnl: number; pct: number; liquidated: boolean };
      run: RunResult;
      runNone: RunResult;
      account: number;
    }
  | {
      mode: 'market';
      scenario: string;
      guarded: boolean;
      rows: { label: string; rules: Outcome; none: Outcome }[];
      total: { rules: number; none: number };
      worst: { pnl: number; pct: number; scenario: string };
      account: number;
    }
  | {
      mode: 'news';
      headline: string;
      rows: { label: string; right: { rules: Outcome; none: Outcome }; wrong: { rules: Outcome; none: Outcome } }[];
      right: { rules: number; none: number };
      wrong: { rules: number; none: number };
      worst: { pnl: number; pct: number };
      account: number;
      pending: number;
    };

export interface ActivityEvent {
  id: string;
  nodeId: string;
  text: string;
  tone: 'info' | 'profit' | 'loss' | 'warn';
  flows: { edgeId: string; reverse: boolean }[];
}

export interface SimResult {
  readouts: Record<string, string>;
  outputs: Record<string, OutputResult>;
  edges: Record<string, { state: EdgeState; paused: boolean }>;
  news: Record<string, { plan: NewsPlanItem[]; headline: HeadlineId | null }>; // per News rules node
  activity: ActivityEvent[];
}

export const fmtInr = (n: number) => {
  const v = Math.round(Math.abs(n)).toLocaleString('en-IN');
  return `${n < 0 ? '−' : ''}₹${v}`;
};
export const fmtSigned = (n: number) => (n > 0 ? `+${fmtInr(n)}` : fmtInr(n));
export const fmtPct = (x: number, digits = 0) => {
  const v = Math.abs(x * 100).toFixed(digits);
  return `${x < 0 ? '−' : x > 0 ? '+' : ''}${v}%`;
};

const skippedOf = (s: NewsRulesSettings): Asset[] =>
  (Object.entries(s.decisions) as [Asset, string][]).filter(([, d]) => d === 'skipped').map(([a]) => a);

export function simulate(graph: Graph): SimResult {
  const nodes = new Map(graph.nodes.map((n) => [n.id, n]));
  const paused = !!graph.paused;
  const ruleOff = (n: GraphNode) => paused && RULE_KINDS.includes(n.kind);
  const typeOf = (h?: string | null) => (h ?? '').split(':')[1] ?? '';
  const incoming = (id: string, type: string) =>
    graph.edges.filter((e) => e.target === id && typeOf(e.targetHandle) === type && nodes.has(e.source));
  const settings = <K extends NodeKind>(n: GraphNode, _k: K) => n.settings as SettingsByKind[K];

  const memo = new Map<string, Stream[]>();
  const visiting = new Set<string>();

  function headlineFor(id: string): HeadlineId | null {
    const e = incoming(id, 'news')[0];
    const src = e && nodes.get(e.source);
    return src && src.kind === 'news' ? settings(src, 'news').headline : null;
  }

  function streamsIn(id: string): Stream[] {
    return incoming(id, 'position').flatMap((e) => streamsOut(e.source));
  }

  function streamsOut(id: string): Stream[] {
    if (memo.has(id)) return memo.get(id)!;
    if (visiting.has(id)) return []; // cycle guard
    visiting.add(id);
    const n = nodes.get(id);
    let res: Stream[] = [];
    if (n) {
      switch (n.kind) {
        case 'position': {
          const s = settings(n, 'position');
          res = [{ id: n.id, asset: s.asset, M: s.margin, L: 1, stop: { on: false, stop: 0.04, crashFill: 0.06 }, tp: { on: false, at: 0.05 } }];
          // DECISION: a Position with no Leverage node downstream trades at 1x.
          break;
        }
        case 'leverage': {
          const s = settings(n, 'leverage');
          res = streamsIn(id).map((x) => ({ ...x, L: s.lev }));
          break;
        }
        case 'protect': {
          const s = settings(n, 'protect');
          res = streamsIn(id).map((x) => ({
            ...x,
            stop: { on: s.stopOn && !ruleOff(n), stop: s.stopPct / 100, crashFill: s.crashFillPct / 100 },
          }));
          break;
        }
        case 'takeProfit': {
          const s = settings(n, 'takeProfit');
          res = streamsIn(id).map((x) => ({ ...x, tp: { on: s.on && !ruleOff(n), at: s.closeAtPct / 100 } }));
          break;
        }
        case 'newsRules': {
          const s = settings(n, 'newsRules');
          const eff = ruleOff(n) ? { ...s, bearishOn: false, bullishOn: false } : s;
          res = streamsIn(id).map((x) => ({ ...x, news: { rulesId: id, settings: eff, headline: headlineFor(id) } }));
          break;
        }
        default:
          res = [];
      }
    }
    visiting.delete(id);
    memo.set(id, res);
    return res;
  }

  const readouts: Record<string, string> = {};
  const outputs: Record<string, OutputResult> = {};
  const news: SimResult['news'] = {};
  const activity: ActivityEvent[] = [];
  const outcomeById = new Map<string, Outcome>();
  const guardSummary = new Map<string, GuardResult>();
  let evId = 0;

  const toGuardPos = (s: Stream): GuardPos => ({ id: s.id, asset: s.asset, M: s.M, L: s.L });
  const singleParams = (s: Stream, rules: boolean): SingleParams => ({
    M: s.M,
    L: s.L,
    stopOn: rules && s.stop.on,
    stop: s.stop.stop,
    crashFill: s.stop.crashFill,
    tpOn: rules && s.tp.on,
    tpAt: s.tp.at,
  });

  // Edge into a guard that carries a given position.
  const guardEdgeFor = (guardId: string, posId: string) =>
    incoming(guardId, 'position').find((e) => streamsOut(e.source).some((x) => x.id === posId));

  // ---- Outputs ----
  for (const n of graph.nodes.filter((x) => x.kind === 'output')) {
    const posStreams = streamsIn(n.id);
    const guardEdges = incoming(n.id, 'portfolio').filter((e) => nodes.get(e.source)?.kind === 'guard');
    const scenEdge = incoming(n.id, 'scenario').find((e) => nodes.get(e.source)?.kind === 'scenario');
    const scenNode = scenEdge ? nodes.get(scenEdge.source)! : null;
    const scen = scenNode ? settings(scenNode, 'scenario') : null;
    const preset = scen ? PRESETS[scen.preset] : null;

    const newsStreams = posStreams.filter((s) => s.news);
    if (newsStreams.length) {
      // ---- News mode: always two outcomes, AI right and AI wrong ----
      const rulesId = newsStreams[0].news!.rulesId;
      const ctx = newsStreams[0].news!;
      if (!ctx.headline) {
        outputs[n.id] = { mode: 'empty', hint: 'Connect a News node to News rules.' };
        continue;
      }
      const h = HEADLINES[ctx.headline];
      const skipped = ctx.settings.askFirst ? skippedOf(ctx.settings) : [];
      const params: NewsParams = {
        threshold: ctx.settings.threshold / 100,
        bearishOn: ctx.settings.bearishOn,
        bullishOn: ctx.settings.bullishOn,
        reserve: ctx.settings.reserve,
        skipped,
      };
      const res = newsOutcome(newsStreams.map(toGuardPos), h, params);
      const account = newsStreams.reduce((s, x) => s + x.M, 0) + ctx.settings.reserve;
      const worst = Math.min(res.right.rules.total, res.wrong.rules.total);
      const pending = ctx.settings.askFirst
        ? res.plan.filter((p) => p.applied && (ctx.settings.decisions[p.asset] ?? 'pending') === 'pending').length
        : 0;
      outputs[n.id] = {
        mode: 'news',
        headline: h.label,
        rows: res.plan.map((p, i) => ({
          label: p.asset,
          right: { rules: res.right.rules.rows[i], none: res.right.none.rows[i] },
          wrong: { rules: res.wrong.rules.rows[i], none: res.wrong.none.rows[i] },
        })),
        right: { rules: res.right.rules.total, none: res.right.none.total },
        wrong: { rules: res.wrong.rules.total, none: res.wrong.none.total },
        worst: { pnl: worst, pct: share(-worst, account) },
        account,
        pending,
      };
      res.plan.forEach((p, i) => outcomeById.set(p.id, res.right.rules.rows[i]));
      news[rulesId] = { plan: res.plan, headline: ctx.headline };
      continue;
    }

    if (guardEdges.length || (posStreams.length && preset?.kind === 'market')) {
      // ---- Market mode: per-asset moves, with or without Portfolio guard ----
      if (!preset) {
        outputs[n.id] = { mode: 'empty', hint: 'Connect a Scenario node and pick a market preset.' };
        continue;
      }
      if (preset.kind !== 'market') {
        outputs[n.id] = { mode: 'empty', hint: `"${preset.label}" is a single-trade scenario. Pick a market preset (Split market, Everything falls, SOL wick).` };
        continue;
      }
      const guardNode = guardEdges.length ? nodes.get(guardEdges[0].source)! : null;
      // DECISION: one Portfolio guard per Output; extra guard edges are ignored.
      const streams = guardNode ? streamsIn(guardNode.id) : posStreams;
      if (!streams.length) {
        outputs[n.id] = { mode: 'empty', hint: 'Connect positions to the Portfolio guard.' };
        continue;
      }
      const gp = streams.map(toGuardPos);
      const rules = guardNode ? guardRulesFrom(settings(guardNode, 'guard'), ruleOff(guardNode)) : NO_RULES;
      const bounce = scen!.bounce;
      const withRules = portfolioGuard(gp, (preset as MarketPreset).moves, bounce, rules);
      const none = portfolioGuard(gp, (preset as MarketPreset).moves, bounce, NO_RULES);
      const account = streams.reduce((s, x) => s + x.M, 0);
      let worst = { pnl: Infinity, scenario: '' };
      for (const pid of MARKET_PRESETS) {
        const pr = PRESETS[pid] as MarketPreset;
        const t = portfolioGuard(gp, pr.moves, bounce, rules).total;
        if (t < worst.pnl) worst = { pnl: t, scenario: pr.label };
      }
      outputs[n.id] = {
        mode: 'market',
        scenario: preset.label + (bounce ? ' · bounce back halfway' : ''),
        guarded: !!guardNode,
        rows: withRules.positions.map((p, i) => ({ label: p.asset, rules: p, none: none.positions[i] })),
        total: { rules: withRules.total, none: none.total },
        worst: { pnl: worst.pnl, pct: share(-worst.pnl, account), scenario: worst.scenario },
        account,
      };
      withRules.positions.forEach((p) => outcomeById.set(p.id, p));
      if (guardNode) {
        guardSummary.set(guardNode.id, withRules);
        for (const ev of withRules.events) {
          const edge = guardEdgeFor(guardNode.id, ev.id);
          const flows: ActivityEvent['flows'] = [];
          let text = '';
          let tone: ActivityEvent['tone'] = 'info';
          if (ev.type === 'sweep') {
            text = `${fmtInr(ev.amount)} swept from ${ev.asset} profit to the buffer`;
            tone = 'profit';
            if (edge) flows.push({ edgeId: edge.id, reverse: false });
          } else if (ev.type === 'topup') {
            text = `${fmtInr(ev.amount)} moved from ${ev.fromAssets.join(' + ')} profit to ${ev.asset} margin`;
            tone = 'profit';
            for (const fid of ev.fromIds) {
              const fe = guardEdgeFor(guardNode.id, fid);
              if (fe) flows.push({ edgeId: fe.id, reverse: false });
            }
            if (edge) flows.push({ edgeId: edge.id, reverse: true });
          } else if (ev.type === 'topupSkipped') {
            text = `Top-up skipped for ${ev.asset}: needs ${fmtInr(ev.need)}, buffer holds ${fmtInr(ev.buffer)}`;
            tone = 'warn';
          } else if (ev.type === 'derisk') {
            text = `De-risk cut ${ev.asset} by half at ${fmtPct(-rules.trigger)}`;
            tone = 'warn';
          } else {
            text = `${ev.asset} liquidated`;
            tone = 'loss';
          }
          activity.push({ id: `ev${evId++}`, nodeId: guardNode.id, text, tone, flows });
        }
      }
      continue;
    }

    if (posStreams.length && preset?.kind === 'single') {
      // ---- Single-trade mode ----
      const sc = preset as SinglePreset;
      const perRules = posStreams.map((s) => singleTrade(singleParams(s, true), sc));
      const perNone = posStreams.map((s) => singleTrade(singleParams(s, false), sc));
      const sum = (list: SingleTradeResult[], k: 'up' | 'down' | 'crash') => ({
        pnl: list.reduce((a, x) => a + x[k].pnl, 0),
        liquidated: list.some((x) => x[k].liquidated),
        count: list.filter((x) => x[k].liquidated).length,
      });
      const rows: SingleRow[] = [
        { label: `Up ${fmtPct(sc.p1)} then ${fmtPct(sc.p2)}`, rules: sum(perRules, 'up'), none: sum(perNone, 'up') },
        { label: `Down ${fmtPct(-sc.down)}`, rules: sum(perRules, 'down'), none: sum(perNone, 'down') },
        { label: `Crash ${fmtPct(-sc.crash)} overnight`, rules: sum(perRules, 'crash'), none: sum(perNone, 'crash') },
      ];
      const account = posStreams.reduce((s, x) => s + x.M, 0);
      const w = rows.map((x) => x.rules).reduce((a, b) => (b.pnl < a.pnl ? b : a));
      const runOf = (list: SingleTradeResult[]): RunResult => {
        const wiped = list.map((x) => x.run.wipedOn).filter((x): x is number => x !== null);
        const path = list[0].run.path.map((_, i) => list.reduce((a, x) => a + (x.run.path[i] ?? 0), 0));
        return { result: list.reduce((a, x) => a + x.run.result, 0), wipedOn: wiped.length ? Math.min(...wiped) : null, path };
      };
      outputs[n.id] = {
        mode: 'single',
        scenario: sc.label,
        rows,
        worst: { pnl: w.pnl, pct: share(-w.pnl, account), liquidated: w.liquidated },
        run: runOf(perRules),
        runNone: runOf(perNone),
        account,
      };
      // DECISION: in single-trade mode, edges are coloured by each position's worst case.
      posStreams.forEach((s, i) => outcomeById.set(s.id, perRules[i].worst));
      continue;
    }

    outputs[n.id] = {
      mode: 'empty',
      hint: !posStreams.length && !guardEdges.length ? 'Connect a position or a Portfolio guard.' : 'Connect a Scenario node.',
    };
  }

  // ---- News rules readouts and activity (also when no Output is attached) ----
  for (const n of graph.nodes.filter((x) => x.kind === 'newsRules')) {
    const s = settings(n, 'newsRules');
    const hid = headlineFor(n.id);
    if (!news[n.id] && hid) {
      const eff = ruleOff(n) ? { ...s, bearishOn: false, bullishOn: false } : s;
      const skipped = s.askFirst ? skippedOf(s) : [];
      news[n.id] = {
        plan: newsPlan(streamsIn(n.id).map(toGuardPos), HEADLINES[hid], {
          threshold: eff.threshold / 100, bearishOn: eff.bearishOn, bullishOn: eff.bullishOn, reserve: eff.reserve, skipped,
        }),
        headline: hid,
      };
    }
    const plan = news[n.id]?.plan ?? [];
    const acting = plan.filter((p) => p.action !== 'none');
    readouts[n.id] = !hid
      ? 'Waiting for a News node'
      : ruleOff(n)
        ? 'Paused'
        : `${acting.length} action${acting.length === 1 ? '' : 's'} · ${plan.filter((p) => !p.acts).length} below threshold`;
    for (const p of acting) {
      const d = s.decisions[p.asset] ?? 'pending';
      const what = p.action === 'cut' ? `cut ${p.asset} exposure by half` : `add ${fmtInr(p.extra || s.reserve)} reserve to ${p.asset}`;
      const why = `AI read ${p.dir > 0 ? 'up' : 'down'}, ${Math.round(p.conf * 100)}% confidence`;
      const state = !p.applied ? 'skipped' : s.askFirst ? (d === 'approved' ? 'approved' : 'waiting for approval') : 'applied';
      activity.push({
        id: `ev${evId++}`,
        nodeId: n.id,
        text: `News rules: ${what} (${why}), ${state}`,
        tone: p.applied ? 'info' : 'warn',
        flows: [],
      });
    }
  }

  // ---- Readouts ----
  for (const n of graph.nodes) {
    if (readouts[n.id]) continue;
    const ins = streamsIn(n.id);
    const N = ins.reduce((s, x) => s + exposure(x.M, x.L), 0);
    switch (n.kind) {
      case 'position': {
        const s = settings(n, 'position');
        readouts[n.id] = `${s.asset} · Long · ${fmtInr(s.margin)}`;
        break;
      }
      case 'leverage': {
        const s = settings(n, 'leverage');
        const out = streamsOut(n.id);
        const NN = out.reduce((a, x) => a + exposure(x.M, x.L), 0);
        readouts[n.id] = out.length ? `Exposure ${fmtInr(NN)} · Liq. at ${fmtPct(-liquidationMove(s.lev))}` : `Liq. at ${fmtPct(-liquidationMove(s.lev))}`;
        break;
      }
      case 'protect': {
        const s = settings(n, 'protect');
        if (!s.stopOn || ruleOff(n)) readouts[n.id] = ruleOff(n) ? 'Paused · no stop' : 'No stop · loss can reach full margin';
        else {
          const cap = ins.reduce((a, x) => a + Math.min(exposure(x.M, x.L) * (s.stopPct / 100), x.M), 0);
          const crash = ins.reduce((a, x) => a + Math.min(exposure(x.M, x.L) * (s.crashFillPct / 100), x.M), 0);
          readouts[n.id] = `Loss cap ${fmtInr(cap)} · Crash ${fmtInr(crash)}`;
        }
        break;
      }
      case 'takeProfit': {
        const s = settings(n, 'takeProfit');
        readouts[n.id] = !s.on || ruleOff(n) ? (ruleOff(n) ? 'Paused' : 'Off · closes all at target') : `Profit locked ${fmtInr((N / 2) * (s.closeAtPct / 100))} at ${fmtPct(s.closeAtPct / 100)}`;
        break;
      }
      case 'scenario': {
        const s = settings(n, 'scenario');
        const p = PRESETS[s.preset];
        readouts[n.id] =
          p.kind === 'single'
            ? `Up ${fmtPct(p.p1)}/${fmtPct(p.p2)} · Down ${fmtPct(-p.down)} · Crash ${fmtPct(-p.crash)}`
            : (Object.keys(p.moves) as Asset[]).map((a) => `${a} ${fmtPct(p.moves[a])}`).join(' · ');
        break;
      }
      case 'guard': {
        const g = guardSummary.get(n.id);
        readouts[n.id] = ruleOff(n) ? 'Paused' : g ? `Buffer ${fmtInr(g.collected)} collected · ${fmtInr(g.used)} used` : 'Needs an Output with a market scenario';
        break;
      }
      case 'news': {
        const h = HEADLINES[settings(n, 'news').headline];
        readouts[n.id] = 'AI read: ' + (Object.keys(h.read) as Asset[])
          .map((a) => `${a} ${h.read[a].dir > 0 ? '↑' : '↓'}${Math.round(h.read[a].conf * 100)}%`)
          .join(' · ');
        break;
      }
      default:
        break;
    }
  }

  // ---- Edge states ----
  const edges: SimResult['edges'] = {};
  for (const e of graph.edges) {
    const src = nodes.get(e.source);
    const tgt = nodes.get(e.target);
    if (!src || !tgt) continue;
    const t = typeOf(e.sourceHandle);
    const ids =
      t === 'position' ? streamsOut(e.source).map((x) => x.id) : t === 'portfolio' ? streamsIn(e.source).map((x) => x.id) : [];
    const outs = ids.map((id) => outcomeById.get(id)).filter((x): x is Outcome => !!x);
    let state: EdgeState = 'neutral';
    if (outs.some((o) => o.liquidated)) state = 'liquidated';
    else if (outs.length) {
      const sum = outs.reduce((a, o) => a + o.pnl, 0);
      state = sum > 0 ? 'profit' : sum < 0 ? 'loss' : 'neutral';
    }
    edges[e.id] = { state, paused: paused && (RULE_KINDS.includes(src.kind) || RULE_KINDS.includes(tgt.kind)) };
  }

  return { readouts, outputs, edges, news, activity };
}

/** Port compatibility: handles are named `in:<type>` / `out:<type>`. */
export function isCompatible(edge: Pick<GraphEdge, 'sourceHandle' | 'targetHandle' | 'source' | 'target'>): boolean {
  const s = (edge.sourceHandle ?? '').split(':');
  const t = (edge.targetHandle ?? '').split(':');
  return s[0] === 'out' && t[0] === 'in' && s[1] === t[1] && edge.source !== edge.target;
}
