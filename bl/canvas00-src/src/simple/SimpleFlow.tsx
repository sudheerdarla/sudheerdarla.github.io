import { Background, BackgroundVariant, Controls, ReactFlow, type Edge, type Node, type NodeTypes } from '@xyflow/react';
import { useEffect, useState } from 'react';
import { fmtInr, fmtSigned } from '../engine/simulate';
import { ModeSwitch } from '../ModeSwitch';
import { pnlOf } from './engine';
import { AssetCard, EventsCard, OutletsCard, PositionCard, RuleCard } from './Cards';
import { useSimple } from './store';

const nodeTypes = { asset: AssetCard, outlets: OutletsCard, rule: RuleCard, events: EventsCard, position: PositionCard } as NodeTypes;
const NODES: Node[] = [
  { id: 'asset', type: 'asset', position: { x: 0, y: 0 }, data: {} },
  { id: 'outlets', type: 'outlets', position: { x: 288, y: 0 }, data: {} },
  { id: 'rule', type: 'rule', position: { x: 624, y: 0 }, data: {} },
  { id: 'events', type: 'events', position: { x: 960, y: 0 }, data: {} },
  { id: 'position', type: 'position', position: { x: 1280, y: 0 }, data: {} },
];
const IDS = NODES.map((n) => n.id);

const time = (t: number) => new Date(t).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const tone = (n: number) => (n > 0 ? 'profit' : n < 0 ? 'loss' : 'neutral');

function useFeeds() {
  const tickPrices = useSimple((s) => s.tickPrices);
  const tickNews = useSimple((s) => s.tickNews);
  useEffect(() => {
    void tickPrices().then(() => tickNews());
    const a = window.setInterval(() => void tickPrices(), 20000);
    const b = window.setInterval(() => void tickNews(), 60000);
    return () => { window.clearInterval(a); window.clearInterval(b); };
  }, [tickPrices, tickNews]);
}

export function SimpleFlow() {
  const s = useSimple();
  const [nodes, setNodes] = useState(NODES);
  const [tab, setTab] = useState<'record' | 'activity'>('activity');
  useFeeds();
  const edges: Edge[] = IDS.slice(1).map((id, i) => ({
    id: `e${i}`, source: IDS[i], target: id, type: 'default', deletable: false,
    className: `simple-edge${s.armed ? ' simple-edge--on' : ''}${s.position && i === 3 ? ' simple-edge--live' : ''}`,
  }));
  const equity = s.wallet + (s.position ? s.position.margin + pnlOf(s.position) : 0);
  const wins = s.record.filter((t) => t.pnl > 0).length;
  const total = s.record.reduce((a, t) => a + t.pnl, 0);

  return (
    <div className="app">
      <div className="banner" role="note">Concept prototype. Play money only. No real trading.</div>
      <header className="topbar">
        <div className="brand">BharatLiquid</div>
        <ModeSwitch />
        <div className="topbar__right">
          <div className="feeds small">
            <span className={`feed-dot feed-dot--${s.priceSource === 'Simulated' ? 'sim' : s.priceSource ? 'live' : 'off'}`} />
            Prices: {s.priceSource ?? 'connecting…'}
            <span className={`feed-dot feed-dot--${s.newsSource === 'CryptoCompare' ? 'live' : s.newsSource ? 'sim' : 'off'}`} />
            News: {s.newsSource ?? 'connecting…'}
          </div>
          <div className="wallet" title="Play money. Not real funds.">
            <span className="small muted">Play ₹</span>
            <span className="num">{fmtInr(Math.round(equity))}</span>
            <button type="button" className="mini" onClick={s.resetMoney} disabled={!!s.position}>Reset</button>
          </div>
          <span className="tip" data-tip="Coming later. Paper mode only: live trading is not part of this prototype.">
            <button type="button" className="btn" disabled>Go live</button>
          </span>
        </div>
      </header>
      <div className="work work--simple">
        <div className="canvas">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={(c) => setNodes((ns) => {
              let out = ns;
              for (const ch of c) if (ch.type === 'position' && ch.position) out = out.map((n) => (n.id === ch.id ? { ...n, position: ch.position! } : n));
              return out;
            })}
            nodesConnectable={false}
            deleteKeyCode={null}
            colorMode="dark"
            snapToGrid
            snapGrid={[8, 8]}
            fitView
            fitViewOptions={{ padding: 0.06 }}
            minZoom={0.4}
            maxZoom={1.5}
          >
            <Background variant={BackgroundVariant.Dots} gap={16} size={1.4} color="var(--bl-canvas-dot)" bgColor="var(--bl-canvas)" />
            <Controls position="bottom-left" showInteractive={false} />
          </ReactFlow>
        </div>
        <section className="activity panel" aria-label="Activity and trade record">
          <div className="panel__tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'activity'} className={`panel__tab${tab === 'activity' ? ' panel__tab--on' : ''}`} onClick={() => setTab('activity')}>Activity</button>
            <button type="button" role="tab" aria-selected={tab === 'record'} className={`panel__tab${tab === 'record' ? ' panel__tab--on' : ''}`} onClick={() => setTab('record')}>Trade record ({s.record.length})</button>
          </div>
          {tab === 'activity' ? (
            <ol className="activity__list">
              {s.log.map((l, i) => (
                <li key={i} className={`activity__line activity__line--${l.tone}`}>
                  <span className="activity__dot" aria-hidden="true" />
                  <span className="num muted">{time(l.t)}</span> {l.text}
                </li>
              ))}
              {!s.log.length && <li className="muted small">Pick an asset and outlets, set the rule, then press Start watching news.</li>}
            </ol>
          ) : s.record.length ? (
            <>
              <div className="small muted">
                {s.record.length} trades · {wins} wins · total <span className={`num money money--${tone(total)}`}>{fmtSigned(total)}</span>
              </div>
              <table className="grid-table">
                <thead><tr><th>Closed</th><th>Asset</th><th>Size</th><th>Entry</th><th>Exit</th><th>Why closed</th><th>P&amp;L</th></tr></thead>
                <tbody>
                  {s.record.map((t, i) => (
                    <tr key={i}>
                      <td className="num">{time(t.closedAt)}</td><td>{t.asset}</td>
                      <td className="num">{fmtInr(t.margin)} × {t.lev}x</td><td className="num">{fmtInr(t.entry)}</td>
                      <td className="num">{fmtInr(t.exit)}</td><td>{t.reason}</td>
                      <td className={`num money money--${tone(t.pnl)}`}>{fmtSigned(t.pnl)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : (
            <p className="muted small">No closed trades yet.</p>
          )}
        </section>
      </div>
    </div>
  );
}
