import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { ReactNode } from 'react';
import { fmtInr, fmtSigned } from '../engine/simulate';
import { score } from '../live/outlets';
import type { Asset } from '../live/types';
import { Chips, NumberField, Slider, Sparkline, Toggle } from '../ui/controls';
import { decide, pnlOf } from './engine';
import { statsNow, useSimple } from './store';

const tone = (n: number) => (n > 0 ? 'profit' : n < 0 ? 'loss' : 'neutral');
const pct = (x: number) => `${Math.round(x * 100)}%`;

function Card(props: { n: number; title: string; sub?: string; children: ReactNode; footer?: ReactNode; first?: boolean; last?: boolean; width: number; accent?: boolean }) {
  return (
    <div className={`node simple-card${props.accent ? ' simple-card--accent' : ''}`} style={{ width: props.width }}>
      {!props.first && <Handle type="target" position={Position.Left} className="port" isConnectable={false} style={{ top: 30 }} />}
      {!props.last && <Handle type="source" position={Position.Right} className="port" isConnectable={false} style={{ top: 30 }} />}
      <header className="node__head">
        <span className="step-num num">{props.n}</span>
        <span>
          <span className="simple-card__title">{props.title}</span>
          {props.sub && <span className="simple-card__sub">{props.sub}</span>}
        </span>
      </header>
      <div className="node__body">{props.children}</div>
      {props.footer && <footer className="node__foot">{props.footer}</footer>}
    </div>
  );
}

const NAMES: Record<Asset, string> = { BTC: 'Bitcoin', ETH: 'Ethereum', SOL: 'Solana' };

export function AssetCard(_: NodeProps) {
  const asset = useSimple((s) => s.asset);
  const setAsset = useSimple((s) => s.setAsset);
  const prices = useSimple((s) => s.prices);
  const locked = useSimple((s) => !!s.position);
  return (
    <Card n={1} title="Asset" sub="What to trade" first width={240}
      footer={prices[asset] ? <span>{NAMES[asset]} {fmtInr(prices[asset]!)}</span> : <span className="muted">Waiting for price…</span>}>
      <div className="asset-list" role="radiogroup" aria-label="Asset">
        {(['BTC', 'ETH', 'SOL'] as Asset[]).map((a) => (
          <button key={a} type="button" role="radio" aria-checked={a === asset} disabled={locked && a !== asset}
            className={`asset-btn nodrag${a === asset ? ' asset-btn--on' : ''}`} onClick={() => setAsset(a)}>
            <span className="asset-btn__sym">{a}</span>
            <span className="muted small">{NAMES[a]}</span>
            <span className="num small">{prices[a] ? fmtInr(prices[a]!) : '—'}</span>
          </button>
        ))}
      </div>
      {locked && <div className="small muted">Close the open position to switch asset.</div>}
    </Card>
  );
}

export function OutletsCard(_: NodeProps) {
  const outlets = useSimple((s) => s.outlets);
  const selected = useSimple((s) => s.selected);
  const toggle = useSimple((s) => s.toggleOutlet);
  const list = [...outlets].sort((a, b) => score(b) - score(a));
  return (
    <Card n={2} title="News outlets" sub="Pick who to listen to" width={290}
      footer={<span className="footnote">Score: how often the outlet's past news matched the price 15 min later. Sample outlets start with made-up records.</span>}>
      <ul className="outlet-list">
        {list.map((o) => {
          const sc = score(o);
          const on = selected.includes(o.id);
          return (
            <li key={o.id}>
              <label className={`outlet nodrag${on ? ' outlet--on' : ''}`}>
                <input type="checkbox" checked={on} onChange={() => toggle(o.id)} />
                <span className="outlet__name">{o.name}</span>
                <span className="outlet__score num">{pct(sc)}</span>
                <span className="outlet__bar" aria-hidden="true"><span style={{ width: pct(sc) }} /></span>
                <span className="outlet__n small muted">{o.hits}/{o.total} right</span>
              </label>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export function RuleCard(_: NodeProps) {
  const s = useSimple();
  const r = s.rule;
  const st = statsNow(s);
  const d = decide(st, r, !!s.position);
  return (
    <Card n={3} title="AI sentiment rule" sub="When to open and close" width={290} accent={s.armed}
      footer={s.armed ? <span>Watching: {d.why}</span> : <span className="muted">Not watching. Press Start to arm the rule.</span>}>
      <Slider label="Open when positive news ≥" min={50} max={95} value={r.openPct} onChange={(openPct) => s.setRule({ openPct })} format={(v) => `${v}%`} />
      <div className="grid2">
        <NumberField label="Within (hours)" value={r.windowH} min={1} max={72} onChange={(windowH) => s.setRule({ windowH })} />
        <NumberField label="Min. headlines" value={r.minCount} min={1} max={20} onChange={(minCount) => s.setRule({ minCount })} />
      </div>
      <div>
        <div className="field-label">Then open a long at</div>
        <Chips<3 | 5 | 10> label="Leverage" value={r.lev} onChange={(lev) => !s.position && s.setRule({ lev })} options={[3, 5, 10].map((v) => ({ value: v as 3 | 5 | 10, label: <span className="num">{v}x</span> }))} />
      </div>
      <NumberField label="Margin (play money)" prefix="₹" value={r.margin} min={0} max={10000000} step={1000} group onChange={(margin) => s.setRule({ margin })} disabled={!!s.position} />
      <Toggle label="Close when negative news ≥" checked={r.closeOnNegative} onChange={(closeOnNegative) => s.setRule({ closeOnNegative })} />
      {r.closeOnNegative && <Slider label="Negative threshold" min={50} max={95} value={r.closePct} onChange={(closePct) => s.setRule({ closePct })} format={(v) => `${v}%`} />}
      {s.armed ? (
        <button type="button" className="btn btn--warn nodrag" onClick={s.stop}>■ Stop watching</button>
      ) : (
        <button type="button" className="btn btn--primary nodrag" onClick={s.start}>▶ Start watching news</button>
      )}
    </Card>
  );
}

export function EventsCard(_: NodeProps) {
  const s = useSimple();
  const st = statsNow(s);
  const chosen = s.outlets.filter((o) => s.selected.includes(o.id));
  const recent = s.news.filter((h) => h.item.assets.includes(s.asset) && s.selected.includes(h.item.outlet)).slice(0, 4);
  return (
    <Card n={4} title="News events" sub="Live feed, or test with a button" width={270}>
      <div className="meter" aria-label={`${st.posPct}% positive, ${st.negPct}% negative`}>
        <div className="meter__bar">
          <span className="meter__pos" style={{ width: `${st.posPct}%` }} />
          <span className="meter__neg" style={{ width: `${st.negPct}%` }} />
          <span className="meter__mark" style={{ left: `${s.rule.openPct}%` }} title={`Opens at ${s.rule.openPct}%`} />
        </div>
        <div className="meter__labels small">
          <span className="dir dir--up">{st.posPct}% positive</span>
          <span className="muted">{st.total} headline{st.total === 1 ? '' : 's'}</span>
          <span className="dir dir--down">{st.negPct}% negative</span>
        </div>
      </div>
      <label className="field nodrag">
        <span>Test event from</span>
        <select className="select" value={s.testOutlet} onChange={(e) => s.setTestOutlet(e.target.value)}>
          {chosen.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      </label>
      <div className="grid2">
        <button type="button" className="btn btn--pos nodrag" onClick={() => s.fireTest(true)} disabled={!chosen.length}>+ Positive news</button>
        <button type="button" className="btn btn--neg nodrag" onClick={() => s.fireTest(false)} disabled={!chosen.length}>− Negative news</button>
      </div>
      <ul className="mini-news">
        {recent.map(({ item, read }) => (
          <li key={item.id}>
            <span className={`dir dir--${read.dir > 0 ? 'up' : read.dir < 0 ? 'down' : 'flat'}`}>{read.dir > 0 ? 'Positive' : read.dir < 0 ? 'Negative' : 'Neutral'} {pct(read.conf)}</span>
            <span className="mini-news__title">{item.title}</span>
          </li>
        ))}
        {!recent.length && <li className="muted small">No {s.asset} news from these outlets yet.</li>}
      </ul>
    </Card>
  );
}

function Exits({ live }: { live?: boolean }) {
  const rule = useSimple((x) => x.rule);
  const setRule = useSimple((x) => x.setRule);
  return (
    <div className="exits">
      <div className="field-label">{live ? 'Edit exits (applies now)' : 'Exits once open'}</div>
      <div className="edit-row">
        <Toggle label="Take-profit" checked={rule.tpOn} onChange={(tpOn) => setRule({ tpOn })} />
        <NumberField label="" prefix="+" suffix="%" value={rule.tpPct} min={0.5} max={100} step={0.5} onChange={(tpPct) => setRule({ tpPct })} disabled={!rule.tpOn} />
      </div>
      <div className="edit-row">
        <Toggle label="Stop-loss" checked={rule.stopOn} onChange={(stopOn) => setRule({ stopOn })} />
        <NumberField label="" prefix="−" suffix="%" value={rule.stopPct} min={0.5} max={50} step={0.5} onChange={(stopPct) => setRule({ stopPct })} disabled={!rule.stopOn} />
      </div>
    </div>
  );
}

export function PositionCard(_: NodeProps) {
  const s = useSimple();
  const p = s.position;
  const flash = s.flash && Date.now() - s.flash.at < 8000 ? s.flash.text : null;
  if (!p) {
    const st = statsNow(s);
    const last = s.record[0];
    return (
      <Card n={5} title={`Live ${s.asset} position`} last width={320}>
        <div className={`pos-status pos-status--${s.armed ? 'waiting' : 'off'}`}>
          {s.armed ? 'Waiting for trigger' : 'Not watching'}
        </div>
        <p className="small muted">
          {s.armed
            ? `Opens a ${s.rule.lev}x long when ${s.rule.openPct}% of at least ${s.rule.minCount} headlines are positive. Now ${st.posPct}% of ${st.total}.`
            : 'Press Start watching news in step 3.'}
        </p>
        <Exits />
        {last && (
          <div className="small">
            Last trade: {last.asset} {last.reason}, <span className={`num money money--${tone(last.pnl)}`}>{fmtSigned(last.pnl)}</span>
          </div>
        )}
      </Card>
    );
  }
  const pnl = pnlOf(p);
  return (
    <Card n={5} title={`Live ${p.asset} position`} last width={320} accent>
      <div className="pos-status pos-status--live">{flash ? 'Triggered · Live' : 'Live'}</div>
      <div className="live-box__pnl">
        <span className={`num money money--${tone(pnl)} money--big`}>{fmtSigned(Math.round(pnl))}</span>
        <span className="num muted">{pnl >= 0 ? '+' : '−'}{Math.abs((pnl / p.margin) * 100).toFixed(1)}% on margin</span>
      </div>
      <Sparkline values={p.path} width={280} height={40} tone={tone(pnl)} label={`${p.asset} price since the position opened`} />
      <dl className="kv">
        <dt>Long</dt><dd className="num">{fmtInr(p.margin)} × {p.lev}x</dd>
        <dt>Entry</dt><dd className="num">{fmtInr(p.entry)}</dd>
        <dt>Live price</dt><dd className="num">{fmtInr(p.mark)}</dd>
        <dt>Take-profit</dt><dd className="num">{p.tpPrice ? fmtInr(p.tpPrice) : 'off'}</dd>
        <dt>Stop-loss</dt><dd className="num">{p.slPrice ? fmtInr(p.slPrice) : 'off'}</dd>
        <dt>Liquidation</dt><dd className="num">{fmtInr(p.liqPrice)}</dd>
      </dl>
      <div className="small muted">Triggered by {p.why}</div>
      <Exits live />
      <button type="button" className="btn btn--danger nodrag" onClick={s.closeNow}>Close position now</button>
    </Card>
  );
}
