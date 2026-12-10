import { DEMOS } from '../demos';
import { useStore } from '../store';

export function TopBar() {
  const demoId = useStore((s) => s.demoId);
  const loadDemo = useStore((s) => s.loadDemo);
  const reset = useStore((s) => s.reset);
  const replay = useStore((s) => s.replay);
  const paused = useStore((s) => s.paused);
  const togglePause = useStore((s) => s.togglePause);
  return (
    <header className="topbar">
      <div className="brand">BharatLiquid</div>
      <span className="topbar__sep" aria-hidden="true" />
      <span className="topbar__title">Orchestration canvas</span>
      <div className="seg" role="tablist" aria-label="Demo canvases">
        {DEMOS.map((d, i) => (
          <button
            key={d.id}
            type="button"
            role="tab"
            aria-selected={d.id === demoId}
            className={`seg__btn${d.id === demoId ? ' seg__btn--on' : ''}`}
            onClick={() => loadDemo(d.id)}
          >
            <span className="num muted">{i + 1}</span> {d.label}
          </button>
        ))}
      </div>
      <div className="topbar__right">
        <button type="button" className={`btn${paused ? ' btn--warn' : ''}`} aria-pressed={paused} onClick={togglePause}>
          {paused ? 'Resume rules' : 'Pause all rules'}
        </button>
        <button type="button" className="btn" onClick={reset}>
          Reset
        </button>
        <span className="tip" data-tip="Paper mode only. Live trading is not part of this prototype.">
          <button type="button" className="btn" disabled aria-disabled="true">
            Go live (coming later)
          </button>
        </span>
        <button type="button" className="btn btn--primary" onClick={replay} title="Replay money moving through the graph">
          ▶ Run
        </button>
      </div>
    </header>
  );
}
