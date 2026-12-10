import { useMode, type Mode } from './mode';

const MODES: [Mode, string][] = [
  ['simple', 'Simple flow'],
  ['builder', 'Advanced builder'],
  ['demos', 'Concept demos'],
];

export function ModeSwitch() {
  const { mode, setMode } = useMode();
  return (
    <div className="seg seg--mode" role="tablist" aria-label="Workspace">
      {MODES.map(([m, label]) => (
        <button key={m} type="button" role="tab" aria-selected={mode === m} className={`seg__btn${mode === m ? ' seg__btn--on' : ''}`} onClick={() => setMode(m)}>
          {label}
        </button>
      ))}
    </div>
  );
}
