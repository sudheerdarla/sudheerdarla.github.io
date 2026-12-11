import type { NodeProps } from '@xyflow/react';
import { useNodeId } from '@xyflow/react';
import { fmtInr, fmtSigned } from '../../engine/simulate';
import { Chips, NumberField, Toggle } from '../../ui/controls';
import { chainParent, effectiveLev, triggerOf } from '../graph';
import { unrealised } from '../runtime';
import { graphOf, useBuilder, type LiveFlowNode } from '../store';
import type { Asset, StepStatus, TradeSettings } from '../types';
import { BuilderCard } from './BuilderCard';

const STATUS: Record<StepStatus, string> = {
  idle: 'Not running',
  waiting: 'Waiting for trigger',
  triggered: 'Triggered',
  live: 'Live',
  closed: 'Closed',
};

export const tone = (n: number) => (n > 0 ? 'profit' : n < 0 ? 'loss' : 'neutral');

export function TradeNode({ data }: NodeProps<LiveFlowNode>) {
  const id = useNodeId()!;
  const s = data.settings as TradeSettings;
  const setSettings = useBuilder((x) => x.setSettings);
  const set = (p: Partial<TradeSettings>) => setSettings<'trade'>(id, p);
  const step = useBuilder((x) => x.run.steps[id]);
  const pos = useBuilder((x) => x.run.positions.find((p) => p.stepId === id));
  const closePosition = useBuilder((x) => x.closePosition);
  const price = useBuilder((x) => x.prices[s.asset]);
  const nodes = useBuilder((x) => x.nodes);
  const edges = useBuilder((x) => x.edges);
  const g = graphOf(nodes, edges);
  const chained = !!chainParent(g, id);
  const hasTrigger = !!triggerOf(g, id);
  const running = useBuilder((x) => x.run.running);
  const status: StepStatus = pos ? 'live' : (step?.status ?? 'idle');
  const label = status === 'idle' && running ? 'Queued' : STATUS[status];
  const isLive = !!pos;
  const pnl = pos ? unrealised(pos) : 0;

  return (
    <BuilderCard
      kind="trade"
      width={260}
      badge={<span className={`status status--${status}`}>{label}</span>}
      footer={
        <span>
          {price ? <>{s.asset} {fmtInr(price)} · </> : null}
          {pos
            ? <>Exposure {fmtInr(pos.margin * pos.lev)} · Liq. at −{Math.round((0.9 / pos.lev) * 1000) / 10}%</>
            : <>Exposure {fmtInr((chained && s.reinvest ? (step?.chainMargin ?? s.margin) : s.margin) * s.lev)} · Liq. at −{Math.round((0.9 / s.lev) * 1000) / 10}%</>}
        </span>
      }
    >
      {isLive && pos && (
        <div className="live-box">
          <div className="live-box__pnl">
            <span className={`num money money--${tone(pnl)} money--big`}>{fmtSigned(Math.round(pnl))}</span>
            <span className="num muted">{`${pnl >= 0 ? '+' : '−'}${Math.abs((pnl / pos.margin) * 100).toFixed(1)}% on margin`}</span>
          </div>
          <dl className="kv">
            <dt>Entry</dt><dd className="num">{fmtInr(pos.entry)}</dd>
            <dt>Mark</dt><dd className="num">{fmtInr(pos.mark)}</dd>
            <dt>Size</dt><dd className="num">{fmtInr(pos.margin)} × {pos.lev}x</dd>
            <dt>Take-profit</dt><dd className="num">{pos.tpPrice ? fmtInr(pos.tpPrice) : '—'}</dd>
            <dt>Stop</dt><dd className="num">{pos.slPrice ? fmtInr(pos.slPrice) : 'none'}</dd>
            <dt>Liquidation</dt><dd className="num">{fmtInr(pos.liqPrice)}</dd>
          </dl>
          <div className="small muted live-box__why">{pos.why}</div>
          <button type="button" className="btn btn--danger nodrag" onClick={() => closePosition(pos.id)}>Close position</button>
          <div className="small muted">Edit the stop or take-profit below: changes apply to this live position.</div>
        </div>
      )}
      {step?.note && !isLive && <div className={`step-note step-note--${status}`}>{step.note}</div>}

      <Chips<Asset> label="Asset" value={s.asset} onChange={(asset) => !isLive && set({ asset })} options={(['BTC', 'ETH', 'SOL'] as Asset[]).map((a) => ({ value: a, label: a }))} />
      {chained ? (
        <Toggle label="Reinvest previous payout" checked={s.reinvest} onChange={(reinvest) => set({ reinvest })} disabled={isLive} />
      ) : null}
      {(!chained || !s.reinvest) && (
        <NumberField label="Margin (play money)" prefix="₹" value={s.margin} min={0} max={10000000} step={1000} group onChange={(margin) => set({ margin })} disabled={isLive} />
      )}
      <Chips<3 | 5 | 10> label="Leverage" value={s.lev} onChange={(lev) => !isLive && set({ lev })} options={[3, 5, 10].map((v) => ({ value: v as 3 | 5 | 10, label: <span className="num">{v}x</span> }))} />
      <Toggle label="Scale leverage with confidence" checked={s.scaleLev} onChange={(scaleLev) => set({ scaleLev })} disabled={isLive || !hasTrigger} />
      {s.scaleLev && hasTrigger && (
        <div className="small muted">
          ≥80%: {effectiveLev(s, 0.85)}x · 65–79%: {s.lev}x · &lt;65%: {effectiveLev(s, 0.6)}x
        </div>
      )}
      <div className="grid2">
        <NumberField label="Take-profit" prefix="+" suffix="%" value={s.tpPct} min={0.5} max={100} step={0.5} onChange={(tpPct) => set({ tpPct })} />
        <NumberField label="Stop-loss" prefix="−" suffix="%" value={s.stopPct} min={0.5} max={50} step={0.5} onChange={(stopPct) => set({ stopPct })} disabled={!s.stopOn} />
      </div>
      <Toggle label="Stop-loss on" checked={s.stopOn} onChange={(stopOn) => set({ stopOn })} />
      <Toggle label="Close automatically at take-profit" checked={s.autoClose} onChange={(autoClose) => set({ autoClose })} />
      <Toggle label="Close early on bearish news" checked={s.closeOnBearish} onChange={(closeOnBearish) => set({ closeOnBearish })} disabled={!hasTrigger} />
    </BuilderCard>
  );
}
