import { useMode } from './mode';

export function ModeSwitch() {
  const { mode, setMode } = useMode();
  return (
    <div className="seg seg--mode" role="tablist" aria-label="Workspace">
      <button type="button" role="tab" aria-selected={mode === 'demos'} className={`seg__btn${mode === 'demos' ? ' seg__btn--on' : ''}`} onClick={() => setMode('demos')}>
        Concept demos
      </button>
      <button type="button" role="tab" aria-selected={mode === 'builder'} className={`seg__btn${mode === 'builder' ? ' seg__btn--on' : ''}`} onClick={() => setMode('builder')}>
        Strategy builder
      </button>
    </div>
  );
}
