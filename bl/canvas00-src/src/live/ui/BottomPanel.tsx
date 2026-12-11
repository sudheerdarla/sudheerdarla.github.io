import { useReactFlow } from '@xyflow/react';
import { useState } from 'react';
import { fmtInr, fmtSigned } from '../../engine/simulate';
import { score } from '../outlets';
import { unrealised } from '../runtime';
import { useBuilder } from '../store';
import { tone } from './TradeNode';

const time = (t: number) => new Date(t).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const pct = (x: number) => `${Math.round(x * 100)}%`;

type Tab = 'positions' | 'record' | 'news' | 'activity';

export function BottomPanel() {
  const [tab, setTab] = useState<Tab>('positions');
  const run = useBuilder((s) => s.run);
  const news = useBuilder((s) => s.news);
  const outlets = useBuilder((s) => s.outlets);
  const closePosition = useBuilder((s) => s.closePosition);
  const injectHeadline = useBuilder((s) => s.injectHeadline);
  const setHighlight = useBuilder((s) => s.setHighlight);
  const rf = useReactFlow();
  const [title, setTitle] = useState('Bitcoin surges to record high as ETF inflows jump');
  const [outlet, setOutlet] = useState(outlets[0]?.id ?? '');
  const find = (nodeId: string | null) => {
    if (!nodeId) return;
    setHighlight(nodeId);
    rf.fitView({ nodes: [{ id: nodeId }], duration: 400, maxZoom: 1, padding: 1.2 });
  };
  const wins = run.record.filter((t) => t.pnl > 0).length;
  const total = run.record.reduce((a, t) => a + t.pnl, 0);

  const tabs: [Tab, string][] = [
    ['positions', `Live positions (${run.positions.length})`],
    ['record', `Trade record (${run.record.length})`],
    ['news', 'News feed'],
    ['activity', 'Activity'],
  ];
  return (
    <section className="activity panel" aria-label="Positions and records">
      <div className="panel__tabs" role="tablist">
        {tabs.map(([t, label]) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={`panel__tab${tab === t ? ' panel__tab--on' : ''}`} onClick={() => setTab(t)}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'positions' &&
        (run.positions.length ? (
          <table className="grid-table">
            <thead><tr><th>Asset</th><th>Size</th><th>Entry</th><th>Mark</th><th>Take-profit</th><th>Stop</th><th>P&amp;L</th><th /></tr></thead>
            <tbody>
              {run.positions.map((p) => {
                const u = unrealised(p);
                return (
                  <tr key={p.id}>
                    <td><button type="button" className="link" onClick={() => find(p.stepId)}>{p.asset} long</button></td>
                    <td className="num">{fmtInr(p.margin)} × {p.lev}x</td>
                    <td className="num">{fmtInr(p.entry)}</td>
                    <td className="num">{fmtInr(p.mark)}</td>
                    <td className="num">{p.tpPrice ? fmtInr(p.tpPrice) : '—'}</td>
                    <td className="num">{p.slPrice ? fmtInr(p.slPrice) : 'none'}</td>
                    <td className={`num money money--${tone(u)}`}>{fmtSigned(Math.round(u))}</td>
                    <td><button type="button" className="mini" onClick={() => closePosition(p.id)}>Close</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="muted small activity__empty">No live positions. Press Run to arm the strategy; positions open when their trigger fires.</p>
        ))}

      {tab === 'record' &&
        (run.record.length ? (
          <>
            <div className="small muted">
              {run.record.length} trades · {wins} wins ({pct(wins / run.record.length)}) · total <span className={`num money money--${tone(total)}`}>{fmtSigned(total)}</span>
            </div>
            <table className="grid-table">
              <thead><tr><th>Closed</th><th>Asset</th><th>Size</th><th>Entry</th><th>Exit</th><th>Why closed</th><th>P&amp;L</th></tr></thead>
              <tbody>
                {run.record.map((t) => (
                  <tr key={t.id}>
                    <td className="num">{time(t.closedAt)}</td>
                    <td><button type="button" className="link" onClick={() => find(t.stepId)}>{t.asset}</button></td>
                    <td className="num">{fmtInr(t.margin)} × {t.lev}x</td>
                    <td className="num">{fmtInr(t.entry)}</td>
                    <td className="num">{fmtInr(t.exit)}</td>
                    <td>{t.reason}</td>
                    <td className={`num money money--${tone(t.pnl)}`}>{fmtSigned(t.pnl)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <p className="muted small activity__empty">No closed trades yet.</p>
        ))}

      {tab === 'news' && (
        <div className="news-tab">
          <form
            className="inject"
            onSubmit={(e) => {
              e.preventDefault();
              if (title.trim()) injectHeadline(title.trim(), outlet);
            }}
          >
            <span className="small muted">Test a trigger now:</span>
            <input className="inject__title" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Test headline" />
            <select className="select" value={outlet} onChange={(e) => setOutlet(e.target.value)} aria-label="Outlet">
              {outlets.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
            <button type="submit" className="btn">Send test headline</button>
          </form>
          <ul className="news-list">
            {news.map(({ item, read }) => {
              const o = outlets.find((x) => x.id === item.outlet);
              return (
                <li key={item.id}>
                  <span className="num muted">{time(item.publishedAt)}</span>
                  <span className={`dir dir--${read.dir > 0 ? 'up' : read.dir < 0 ? 'down' : 'flat'}`}>
                    {read.dir > 0 ? 'Bullish' : read.dir < 0 ? 'Bearish' : 'Neutral'} {pct(read.conf)}
                  </span>
                  <span className="news-list__title">{item.title}</span>
                  <span className="muted small">{item.outletName}{o ? ` · ${pct(score(o))}` : ''}{item.assets.length ? ` · ${item.assets.join(', ')}` : ''}</span>
                </li>
              );
            })}
            {!news.length && <li className="muted small">Waiting for the first headlines…</li>}
          </ul>
        </div>
      )}

      {tab === 'activity' && (
        <ol className="activity__list">
          {run.log.map((l, i) => (
            <li key={i}>
              <button type="button" className={`activity__line activity__line--${l.tone}`} onClick={() => find(l.nodeId)}>
                <span className="activity__dot" aria-hidden="true" />
                <span className="num muted">{time(l.t)}</span> {l.text}
              </button>
            </li>
          ))}
          {!run.log.length && <li className="muted small">Nothing has happened yet.</li>}
        </ol>
      )}
    </section>
  );
}
