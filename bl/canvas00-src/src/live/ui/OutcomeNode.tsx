import type { NodeProps } from '@xyflow/react';
import { useNodeId } from '@xyflow/react';
import { fmtInr, fmtSigned } from '../../engine/simulate';
import { chainPath } from '../graph';
import { project } from '../projection';
import { unrealised } from '../runtime';
import { graphOf, useBuilder, type LiveFlowNode } from '../store';
import { BuilderCard } from './BuilderCard';
import { tone } from './TradeNode';

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function OutcomeNode(_: NodeProps<LiveFlowNode>) {
  const id = useNodeId()!;
  const nodes = useBuilder((x) => x.nodes);
  const edges = useBuilder((x) => x.edges);
  const outlets = useBuilder((x) => x.outlets);
  const run = useBuilder((x) => x.run);
  const g = graphOf(nodes, edges);
  const p = project(g, id, outlets);
  const stepIds = new Set(chainPath(g, id).map((n) => n.id));
  const since = run.armedAt;
  const realised = run.record.filter((t) => stepIds.has(t.stepId) && t.closedAt >= since).reduce((a, t) => a + t.pnl, 0);
  const open = run.positions.filter((t) => stepIds.has(t.stepId)).reduce((a, t) => a + unrealised(t), 0);

  return (
    <BuilderCard kind="outcome" width={360} footer={<span className="footnote">Simplified model. Odds come from each trigger outlet's track record. Fees and funding not included. Not a prediction.</span>}>
      {!p ? (
        <p className="hint">Connect the last Position card's "on take-profit" port here.</p>
      ) : (
        <>
          <table className="out-table">
            <thead>
              <tr><th scope="col">Path</th><th scope="col">Chance</th><th scope="col">P&amp;L</th></tr>
            </thead>
            <tbody>
              {p.outcomes.map((o) => (
                <tr key={o.label}>
                  <th scope="row">{o.label}</th>
                  <td className="num">{pct(o.prob)}</td>
                  <td>{o.liquidated ? <span className="liq">Liquidated</span> : null} <span className={`num money money--${tone(o.pnl)}`}>{fmtSigned(o.pnl)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="grid2">
            <div className="worst">
              <div className="worst__label">Expected</div>
              <div className="worst__value"><span className={`num money money--${tone(p.expected)}`}>{fmtSigned(p.expected)}</span></div>
            </div>
            <div className="worst">
              <div className="worst__label">Worst case</div>
              <div className="worst__value">
                <span className={`num money money--${tone(p.worst)}`}>{fmtSigned(p.worst)}</span>
                <span className="num muted">{p.capital ? pct(-p.worst / p.capital) : '—'}</span>
              </div>
            </div>
          </div>
          <div className="small muted">Play money needed up front: {fmtInr(p.capital)} · best case {fmtSigned(p.best)}</div>
          <div className="live-total">
            <span>This run so far</span>
            <span>
              Realised <span className={`num money money--${tone(realised)}`}>{fmtSigned(realised)}</span> · Open{' '}
              <span className={`num money money--${tone(open)}`}>{fmtSigned(Math.round(open))}</span>
            </span>
          </div>
        </>
      )}
    </BuilderCard>
  );
}
