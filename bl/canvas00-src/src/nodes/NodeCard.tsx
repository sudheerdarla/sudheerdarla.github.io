import { Handle, Position, useNodeId } from '@xyflow/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PORTS, RULE_KINDS } from '../engine/presets';
import type { NodeKind } from '../engine/types';
import { useSim } from '../sim';
import { useStore } from '../store';
import { KIND_LABEL, NodeIcon } from './icons';

function Port({ nodeId, dir, type, index, count }: { nodeId: string; dir: 'in' | 'out'; type: string; index: number; count: number }) {
  const id = `${dir}:${type}`;
  const invalid = useStore((s) => s.invalid);
  const shaking = invalid && invalid.nodeId === nodeId && invalid.handleId === id && Date.now() - invalid.at < 700;
  const top = count === 1 ? 48 : 40 + index * 28;
  return (
    <>
      <Handle
        key={shaking ? invalid!.at : 'still'}
        id={id}
        type={dir === 'in' ? 'target' : 'source'}
        position={dir === 'in' ? Position.Left : Position.Right}
        className={`port port--${type}${shaking ? ' port--shake' : ''}`}
        style={{ top }}
        title={`${type} ${dir === 'in' ? 'input' : 'output'}`}
      />
      <span className={`port-label port-label--${dir}`} style={{ top: top - 7 }}>
        {type}
      </span>
    </>
  );
}

export function NodeCard(props: { kind: NodeKind; children?: ReactNode; wide?: boolean; footer?: ReactNode }) {
  const id = useNodeId()!;
  const sim = useSim();
  const paused = useStore((s) => s.paused) && RULE_KINDS.includes(props.kind);
  const highlight = useStore((s) => s.highlight === id);
  const duplicate = useStore((s) => s.duplicate);
  const remove = useStore((s) => s.remove);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const ports = PORTS[props.kind];

  useEffect(() => {
    if (!menu) return;
    const close = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(false);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [menu]);

  const readout = props.footer ?? sim.readouts[id];

  return (
    <div
      className={`node node--${props.kind}${props.wide ? ' node--wide' : ''}${paused ? ' node--paused' : ''}${highlight ? ' node--highlight' : ''}`}
      data-node-id={id}
    >
      {ports.inputs.map((t, i) => (
        <Port key={t} nodeId={id} dir="in" type={t} index={i} count={ports.inputs.length} />
      ))}
      {ports.outputs.map((t, i) => (
        <Port key={t} nodeId={id} dir="out" type={t} index={i} count={ports.outputs.length} />
      ))}
      <header className="node__head">
        <span className="node__icon">
          <NodeIcon kind={props.kind} />
        </span>
        <span className="node__type">{KIND_LABEL[props.kind]}</span>
        {paused && <span className="badge">Paused</span>}
        <div className="node__menu" ref={menuRef}>
          <button
            type="button"
            className="icon-btn nodrag"
            aria-label={`${KIND_LABEL[props.kind]} menu`}
            aria-expanded={menu}
            onClick={() => setMenu((m) => !m)}
          >
            ⋯
          </button>
          {menu && (
            <div className="menu nodrag" role="menu">
              <button role="menuitem" type="button" onClick={() => { duplicate(id); setMenu(false); }}>
                Duplicate
              </button>
              <button role="menuitem" type="button" className="menu__danger" onClick={() => remove(id)}>
                Delete
              </button>
            </div>
          )}
        </div>
      </header>
      {props.children && <div className="node__body">{props.children}</div>}
      {readout && <footer className="node__foot">{readout}</footer>}
    </div>
  );
}
