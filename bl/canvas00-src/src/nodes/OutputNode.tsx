import type { NodeProps } from '@xyflow/react';
import { fmtSigned, type Outcome, type OutputResult } from '../engine/simulate';
import { useSim } from '../sim';
import type { FlowNode } from '../store';
import { Sparkline, Toggle } from '../ui/controls';
import { NodeCard } from './NodeCard';
import { useSettings } from './useSettings';

const tone = (n: number) => (n > 0 ? 'profit' : n < 0 ? 'loss' : 'neutral');

function Money({ o, big }: { o: Outcome; big?: boolean }) {
  if (o.liquidated) {
    return <span className={`liq${big ? ' liq--big' : ''}`}>Liquidated</span>;
  }
  return <span className={`num money money--${tone(o.pnl)}${big ? ' money--big' : ''}`}>{fmtSigned(o.pnl)}</span>;
}
const val = (pnl: number, big?: boolean) => <Money o={{ pnl, liquidated: false }} big={big} />;
const pct = (x: number) => `${Math.round(x * 100)}%`;

function Worst({ pnl, p, liquidated, note }: { pnl: number; p: number; liquidated?: boolean; note?: string }) {
  return (
    <div className="worst">
      <div className="worst__label">
        Worst case{note && <span className="muted"> · {note}</span>}
      </div>
      <div className="worst__value">
        {liquidated && <span className="liq">Liquidated</span>}
        <span className={`num money money--${tone(pnl)}`}>{fmtSigned(pnl)}</span>
        <span className="num muted">({pct(p)} of account)</span>
      </div>
    </div>
  );
}

function Body({ r, compare }: { r: OutputResult; compare: boolean }) {
  if (r.mode === 'empty') return <p className="hint">{r.hint}</p>;

  if (r.mode === 'single') {
    return (
      <>
        <div className="out__scenario">Scenario: {r.scenario}</div>
        <table className="out-table">
          <thead>
            <tr>
              <th scope="col">P&amp;L per scenario</th>
              <th scope="col">With rules</th>
              {compare && <th scope="col">No rules</th>}
            </tr>
          </thead>
          <tbody>
            {r.rows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                <td><Money o={row.rules} /></td>
                {compare && <td className="dim"><Money o={row.none} /></td>}
              </tr>
            ))}
          </tbody>
        </table>
        <Worst pnl={r.worst.pnl} p={r.worst.pct} liquidated={r.worst.liquidated} />
        <div className="run">
          <div>
            <div className="worst__label">5-trade run <span className="muted">crash, up, up, up, crash</span></div>
            {r.run.wipedOn ? <span className="liq">Wiped out on trade {r.run.wipedOn}</span> : val(r.run.result)}
            {compare && (
              <div className="muted small">
                No rules: {r.runNone.wipedOn ? `wiped out on trade ${r.runNone.wipedOn}` : <span className="num">{fmtSigned(r.runNone.result)}</span>}
              </div>
            )}
          </div>
          <Sparkline values={r.run.path} tone={r.run.wipedOn ? 'loss' : tone(r.run.result)} label="Balance after each of the 5 trades" />
        </div>
      </>
    );
  }

  if (r.mode === 'market') {
    return (
      <>
        <div className="out__scenario">Scenario: {r.scenario}</div>
        <table className="out-table">
          <thead>
            <tr>
              <th scope="col">Position</th>
              <th scope="col">{r.guarded ? 'With guard' : 'Result'}</th>
              {compare && r.guarded && <th scope="col">No rules</th>}
            </tr>
          </thead>
          <tbody>
            {r.rows.map((row, i) => (
              <tr key={i}>
                <th scope="row">{row.label}</th>
                <td><Money o={row.rules} /></td>
                {compare && r.guarded && <td className="dim"><Money o={row.none} /></td>}
              </tr>
            ))}
            <tr className="out-table__total">
              <th scope="row">Total</th>
              <td>{val(r.total.rules)}</td>
              {compare && r.guarded && <td className="dim">{val(r.total.none)}</td>}
            </tr>
          </tbody>
        </table>
        <Worst pnl={r.worst.pnl} p={r.worst.pct} note={`of 3 market presets: ${r.worst.scenario}`} />
      </>
    );
  }

  // News: always two outcomes, side by side, same size.
  const col = (title: string, side: 'right' | 'wrong') => (
    <div className="ai-col">
      <div className="ai-col__title">{title}</div>
      {val(r[side].rules, true)}
      {compare && (
        <div className="muted small">
          No rules: <span className="num">{fmtSigned(r[side].none)}</span>
        </div>
      )}
      <ul className="ai-col__rows">
        {r.rows.map((row) => (
          <li key={row.label}>
            <span>{row.label}</span>
            <Money o={row[side].rules} />
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <>
      <div className="out__scenario">
        Sample headline: {r.headline}
      </div>
      <div className="ai-cols">
        {col('If AI right', 'right')}
        {col('If AI wrong', 'wrong')}
      </div>
      {r.pending > 0 && (
        <p className="hint">
          Preview includes {r.pending} action{r.pending > 1 ? 's' : ''} waiting for approval in News rules.
        </p>
      )}
      <Worst pnl={r.worst.pnl} p={r.worst.pct} note="account includes INR reserve" />
    </>
  );
}

export function OutputNode({ data, id }: NodeProps<FlowNode>) {
  const [s, set] = useSettings('output', data);
  const sim = useSim();
  const r = sim.outputs[id] ?? { mode: 'empty', hint: 'Connect a position or a Portfolio guard.' };
  return (
    <NodeCard
      kind="output"
      wide
      footer={<span className="footnote">Simplified model. Fees and funding not included. Not a prediction.</span>}
    >
      <Toggle label='Compare with "no rules"' checked={s.compare} onChange={(compare) => set({ compare })} />
      <Body r={r} compare={s.compare} />
    </NodeCard>
  );
}
