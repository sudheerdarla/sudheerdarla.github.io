import type { ReactNode } from 'react';

export function Chips<T extends string | number>(props: {
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  wrap?: boolean;
}) {
  return (
    <div className={`chips${props.wrap ? ' chips--wrap' : ''}`} role="radiogroup" aria-label={props.label}>
      {props.options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === props.value}
          className={`chip nodrag${o.value === props.value ? ' chip--on' : ''}`}
          onClick={() => props.onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle(props: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className={`toggle nodrag${props.disabled ? ' toggle--disabled' : ''}`}>
      <span>{props.label}</span>
      <input
        type="checkbox"
        role="switch"
        checked={props.checked}
        disabled={props.disabled}
        onChange={(e) => props.onChange(e.target.checked)}
      />
      <span className="toggle__track" aria-hidden="true" />
    </label>
  );
}

export function NumberField(props: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  prefix?: string;
  suffix?: string;
  disabled?: boolean;
  group?: boolean; // show Indian digit grouping (₹ amounts)
}) {
  return (
    <label className={`field nodrag${props.disabled ? ' field--disabled' : ''}`}>
      <span>{props.label}</span>
      <span className="field__box">
        {props.prefix && <span className="field__affix">{props.prefix}</span>}
        <input
          className="num"
          type={props.group ? 'text' : 'number'}
          inputMode="numeric"
          value={props.group ? props.value.toLocaleString('en-IN') : props.value}
          min={props.min}
          max={props.max}
          step={props.step ?? 1}
          disabled={props.disabled}
          onChange={(e) => {
            const v = Number(props.group ? e.target.value.replace(/[^0-9]/g, '') : e.target.value);
            if (!Number.isFinite(v)) return;
            const lo = props.min ?? -Infinity;
            const hi = props.max ?? Infinity;
            props.onChange(Math.min(hi, Math.max(lo, v)));
          }}
        />
        {props.suffix && <span className="field__affix">{props.suffix}</span>}
      </span>
    </label>
  );
}

export function Slider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format: (v: number) => string;
}) {
  return (
    <label className="slider nodrag">
      <span className="slider__head">
        <span>{props.label}</span>
        <span className="num">{props.format(props.value)}</span>
      </span>
      <input
        type="range"
        className="nodrag"
        min={props.min}
        max={props.max}
        step={props.step ?? 1}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
      />
    </label>
  );
}

/** Plain SVG sparkline; no chart library. */
export function Sparkline(props: { values: number[]; width?: number; height?: number; tone: 'profit' | 'loss' | 'neutral'; label: string }) {
  const w = props.width ?? 120;
  const h = props.height ?? 28;
  const vs = props.values;
  if (vs.length < 2) return null;
  const lo = Math.min(...vs, 0);
  const hi = Math.max(...vs);
  const span = hi - lo || 1;
  const pts = vs.map((v, i) => `${((i / (vs.length - 1)) * (w - 4) + 2).toFixed(1)},${(h - 2 - ((v - lo) / span) * (h - 4)).toFixed(1)}`);
  const base = h - 2 - ((vs[0] - lo) / span) * (h - 4);
  return (
    <svg className={`spark spark--${props.tone}`} width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={props.label}>
      <line x1="2" x2={w - 2} y1={base} y2={base} className="spark__base" />
      <polyline points={pts.join(' ')} fill="none" />
      {pts.map((p, i) => {
        const [x, y] = p.split(',');
        return <circle key={i} cx={x} cy={y} r={i === pts.length - 1 ? 2.5 : 1.5} />;
      })}
    </svg>
  );
}
