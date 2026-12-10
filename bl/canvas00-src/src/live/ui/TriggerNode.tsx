import type { NodeProps } from '@xyflow/react';
import { useNodeId } from '@xyflow/react';
import { outletFor } from '../graph';
import { bestOutlet, score } from '../outlets';
import { useBuilder, type LiveFlowNode } from '../store';
import type { TriggerSettings } from '../types';
import { Slider } from '../../ui/controls';
import { BuilderCard } from './BuilderCard';

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function TriggerNode({ data }: NodeProps<LiveFlowNode>) {
  const id = useNodeId()!;
  const s = data.settings as TriggerSettings;
  const set = useBuilder((x) => x.setSettings);
  const outlets = useBuilder((x) => x.outlets);
  const news = useBuilder((x) => x.news);
  const edges = useBuilder((x) => x.edges);
  const nodes = useBuilder((x) => x.nodes);
  const sorted = [...outlets].sort((a, b) => score(b) - score(a));
  const best = bestOutlet(outlets);
  const chosen = outletFor(s, outlets);
  const target = nodes.find((n) => edges.some((e) => e.source === id && e.target === n.id));
  const asset = target?.data.kind === 'trade' ? (target.data.settings as { asset: string }).asset : null;
  const last = news.find((n) => n.item.outlet === chosen?.id && (!asset || n.item.assets.includes(asset as never)));

  return (
    <BuilderCard
      kind="trigger"
      footer={
        asset ? (
          <span>Opens on bullish {asset} news from {chosen?.name ?? '—'} at ≥{s.minConf}% confidence</span>
        ) : (
          <span className="muted">Connect to a Position card</span>
        )
      }
    >
      <label className="field nodrag">
        <span>News outlet (sorted by track record)</span>
        <select className="select" value={s.outlet} onChange={(e) => set<'trigger'>(id, { outlet: e.target.value })}>
          <option value="best">Best score (auto): {best ? `${best.name} · ${pct(score(best))}` : '—'}</option>
          {sorted.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name} · {pct(score(o))} ({o.total} reads)
            </option>
          ))}
        </select>
      </label>
      <Slider label="Min. confidence" min={50} max={95} value={s.minConf} onChange={(minConf) => set<'trigger'>(id, { minConf })} format={(v) => `${v}%`} />
      <div className="small muted">
        Track record {chosen ? pct(score(chosen)) : '—'}: how often this outlet's read matched the price 15 min later.
      </div>
      {last && (
        <div className="last-news">
          <span className={`dir dir--${last.read.dir > 0 ? 'up' : last.read.dir < 0 ? 'down' : 'flat'}`}>
            {last.read.dir > 0 ? 'Bullish' : last.read.dir < 0 ? 'Bearish' : 'Neutral'} {pct(last.read.conf)}
          </span>
          <span className="last-news__title">{last.item.title}</span>
        </div>
      )}
    </BuilderCard>
  );
}
