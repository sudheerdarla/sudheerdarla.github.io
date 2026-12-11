import { Handle, Position, useNodeId } from '@xyflow/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useBuilder } from '../store';
import type { LiveKind } from '../types';

export const LIVE_LABEL: Record<LiveKind, string> = { trigger: 'News trigger', trade: 'Position', outcome: 'Probable outcomes' };
export const LIVE_BLURB: Record<LiveKind, string> = {
  trigger: 'Outlet, sentiment, confidence',
  trade: 'Leverage, stop, take-profit',
  outcome: 'Odds of each path',
};
const PORTS: Record<LiveKind, { inputs: { t: string; label: string }[]; outputs: { t: string; label: string }[] }> = {
  trigger: { inputs: [], outputs: [{ t: 'signal', label: 'signal' }] },
  trade: { inputs: [{ t: 'signal', label: 'news signal' }, { t: 'chain', label: 'previous step' }], outputs: [{ t: 'chain', label: 'on take-profit' }] },
  outcome: { inputs: [{ t: 'chain', label: 'last step' }], outputs: [] },
};

const ICON: Record<LiveKind, string> = {
  trigger: 'M3 3h8v10H3zM11 6h2v6a1 1 0 0 1-2 0M5 6h4M5 9h4',
  trade: 'M3 12h3l2-5 3 8 2-4h3',
  outcome: 'M2 13h12M4 13V8M8 13V4M12 13V10',
};

export function LiveIcon({ kind }: { kind: LiveKind }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICON[kind]} />
    </svg>
  );
}

export function BuilderCard(props: { kind: LiveKind; children?: ReactNode; footer?: ReactNode; width?: number; badge?: ReactNode }) {
  const id = useNodeId()!;
  const highlight = useBuilder((s) => s.highlight === id);
  const duplicate = useBuilder((s) => s.duplicate);
  const remove = useBuilder((s) => s.remove);
  const [menu, setMenu] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const close = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setMenu(false);
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [menu]);
  const ports = PORTS[props.kind];
  const top = (i: number, n: number) => (n === 1 ? 48 : 40 + i * 28);
  return (
    <div className={`node node--live${highlight ? ' node--highlight' : ''}`} style={{ width: props.width ?? 240 }} data-node-id={id}>
      {ports.inputs.map((p, i) => (
        <span key={p.t}>
          <Handle id={`in:${p.t}`} type="target" position={Position.Left} className={`port port--${p.t}`} style={{ top: top(i, ports.inputs.length) }} title={p.label} />
          <span className="port-label port-label--in" style={{ top: top(i, ports.inputs.length) - 7 }}>{p.label}</span>
        </span>
      ))}
      {ports.outputs.map((p, i) => (
        <span key={p.t}>
          <Handle id={`out:${p.t}`} type="source" position={Position.Right} className={`port port--${p.t}`} style={{ top: top(i, ports.outputs.length) }} title={p.label} />
          <span className="port-label port-label--out" style={{ top: top(i, ports.outputs.length) - 7 }}>{p.label}</span>
        </span>
      ))}
      <header className="node__head">
        <span className="node__icon"><LiveIcon kind={props.kind} /></span>
        <span className="node__type">{LIVE_LABEL[props.kind]}</span>
        {props.badge}
        <div className="node__menu" ref={ref}>
          <button type="button" className="icon-btn nodrag" aria-label={`${LIVE_LABEL[props.kind]} menu`} aria-expanded={menu} onClick={() => setMenu((m) => !m)}>⋯</button>
          {menu && (
            <div className="menu nodrag" role="menu">
              <button role="menuitem" type="button" onClick={() => { duplicate(id); setMenu(false); }}>Duplicate</button>
              <button role="menuitem" type="button" className="menu__danger" onClick={() => { remove(id); setMenu(false); }}>Delete</button>
            </div>
          )}
        </div>
      </header>
      {props.children && <div className="node__body">{props.children}</div>}
      {props.footer && <footer className="node__foot">{props.footer}</footer>}
    </div>
  );
}
