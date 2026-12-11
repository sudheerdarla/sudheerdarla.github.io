import type { NodeProps } from '@xyflow/react';
import { fmtInr } from '../engine/simulate';
import type { Asset, Decision } from '../engine/types';
import { useSim } from '../sim';
import { useStore, type FlowNode } from '../store';
import { NumberField, Slider, Toggle } from '../ui/controls';
import { NodeCard } from './NodeCard';
import { useSettings } from './useSettings';

export function NewsRulesNode({ data }: NodeProps<FlowNode>) {
  const [s, set, id] = useSettings('newsRules', data);
  const sim = useSim();
  const paused = useStore((x) => x.paused);
  const plan = sim.news[id]?.plan ?? [];
  const decide = (a: Asset, d: Decision) => set({ decisions: { ...s.decisions, [a]: d } });

  return (
    <NodeCard kind="newsRules">
      <Slider label="Confidence threshold" min={50} max={90} value={s.threshold} onChange={(threshold) => set({ threshold })} format={(v) => `${v}%`} />
      <Toggle label="Bearish → cut half" checked={s.bearishOn} onChange={(bearishOn) => set({ bearishOn })} />
      <Toggle label="Bullish → add reserve" checked={s.bullishOn} onChange={(bullishOn) => set({ bullishOn })} />
      <NumberField label="INR reserve" prefix="₹" value={s.reserve} min={0} max={10000000} step={1000} group onChange={(reserve) => set({ reserve })} disabled={!s.bullishOn} />
      <Toggle label="Ask before acting" checked={s.askFirst} onChange={(askFirst) => set({ askFirst })} />
      <div className="plan" aria-label="Action plan">
        <div className="plan__title">Action plan</div>
        {!plan.length && <div className="muted small">Connect a News node and positions.</div>}
        {plan.map((p) => {
          const d = s.decisions[p.asset] ?? 'pending';
          const conf = <span className="num">{Math.round(p.conf * 100)}%</span>;
          if (paused) return <div key={p.id} className="plan__row muted"><div>{p.asset}: rules paused</div></div>;
          if (p.action === 'none')
            return (
              <div key={p.id} className="plan__row muted">
                <div>
                  {p.asset}: {p.acts ? 'rule off' : <>below threshold ({conf})</>}
                </div>
              </div>
            );
          const what = p.action === 'cut' ? 'cut exposure by half' : <>add <span className="num">{fmtInr(p.extra || s.reserve)}</span> reserve</>;
          return (
            <div key={p.id} className={`plan__row${d === 'skipped' ? ' plan__row--skipped' : ''}`}>
              <div>
                <strong>{p.asset}</strong>: {what} <span className="muted">· {p.dir > 0 ? 'up' : 'down'} {conf}</span>
              </div>
              {s.askFirst ? (
                <div className="plan__btns">
                  <button type="button" className={`mini nodrag${d === 'approved' ? ' mini--on' : ''}`} aria-pressed={d === 'approved'} onClick={() => decide(p.asset, d === 'approved' ? 'pending' : 'approved')}>
                    {d === 'approved' ? 'Approved' : 'Approve'}
                  </button>
                  <button type="button" className={`mini nodrag${d === 'skipped' ? ' mini--on' : ''}`} aria-pressed={d === 'skipped'} onClick={() => decide(p.asset, d === 'skipped' ? 'pending' : 'skipped')}>
                    {d === 'skipped' ? 'Skipped' : 'Skip'}
                  </button>
                </div>
              ) : (
                <span className="muted small">Applies automatically</span>
              )}
            </div>
          );
        })}
      </div>
    </NodeCard>
  );
}
