import { useEffect, useRef, useState } from 'react';
import { fmtInr } from '../../engine/simulate';
import { ModeSwitch } from '../../ModeSwitch';
import { unrealised } from '../runtime';
import { useBuilder } from '../store';

export function BuilderBar() {
  const st = useBuilder();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [open]);
  const run = st.run;
  const waiting = Object.values(run.steps).filter((s) => s.status === 'waiting').length;
  const equity = run.wallet + run.positions.reduce((a, p) => a + p.margin + unrealised(p), 0);

  return (
    <header className="topbar">
      <div className="brand">BharatLiquid</div>
      <ModeSwitch />
      <input className="name-input" value={st.name} onChange={(e) => st.setName(e.target.value)} aria-label="Strategy name" />
      <button type="button" className="btn" onClick={st.saveStrategy}>Save</button>
      <div className="node__menu" ref={ref}>
        <button type="button" className="btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>Strategies ▾</button>
        {open && (
          <div className="menu menu--wide" role="menu">
            <button role="menuitem" type="button" onClick={() => { st.newStrategy(); setOpen(false); }}>New from starter template</button>
            {st.strategies.length === 0 && <div className="menu__empty">No saved strategies yet.</div>}
            {st.strategies.map((s) => (
              <div key={s.name} className="menu__row">
                <button role="menuitem" type="button" onClick={() => { st.loadStrategy(s.name); setOpen(false); }}>
                  {s.name} <span className="muted small">{new Date(s.savedAt).toLocaleDateString('en-IN')}</span>
                </button>
                <button type="button" className="menu__danger mini-x" aria-label={`Delete ${s.name}`} onClick={() => st.deleteStrategy(s.name)}>×</button>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="topbar__right">
        <div className="feeds small">
          <span className={`feed-dot feed-dot--${st.priceSource === 'Simulated' ? 'sim' : st.priceSource ? 'live' : 'off'}`} />
          Prices: {st.priceSource ?? 'connecting…'}
          <span className={`feed-dot feed-dot--${st.newsSource === 'Sample feed' ? 'sim' : st.newsSource ? 'live' : 'off'}`} />
          News: {st.newsSource ?? 'connecting…'}
        </div>
        <div className="wallet" title="Play money. Not real funds.">
          <span className="small muted">Play ₹</span>
          <span className="num">{fmtInr(Math.round(equity))}</span>
          <button type="button" className="mini" onClick={st.resetWallet}>Reset</button>
        </div>
        <span className="tip" data-tip="Coming later. Paper mode only: live trading is not part of this prototype.">
          <button type="button" className="btn" disabled>Go live</button>
        </span>
        {run.running ? (
          <button type="button" className="btn btn--warn" onClick={st.stop}>
            ■ Stop · {waiting} waiting · {run.positions.length} live
          </button>
        ) : (
          <button type="button" className="btn btn--primary" onClick={st.start}>▶ Run</button>
        )}
      </div>
    </header>
  );
}
