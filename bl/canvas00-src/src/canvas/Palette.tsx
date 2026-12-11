import type { NodeKind } from '../engine/types';
import { KIND_BLURB, KIND_LABEL, NodeIcon } from '../nodes/icons';

export const PALETTE: { group: string; kinds: NodeKind[] }[] = [
  { group: 'Trade', kinds: ['position', 'leverage', 'protect', 'takeProfit'] },
  { group: 'Portfolio', kinds: ['guard'] },
  { group: 'News', kinds: ['news', 'newsRules'] },
  { group: 'Test', kinds: ['scenario', 'output'] },
];

export const DND_TYPE = 'application/x-bl-node';

export function Palette({ onAdd }: { onAdd: (k: NodeKind) => void }) {
  return (
    <aside className="palette" aria-label="Node palette">
      <div className="palette__title">Nodes</div>
      <p className="palette__hint">Drag onto the canvas, or click to add.</p>
      {PALETTE.map((g) => (
        <div key={g.group} className="palette__group">
          <div className="palette__group-label">{g.group}</div>
          {g.kinds.map((k) => (
            <button
              key={k}
              type="button"
              className="palette__item"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData(DND_TYPE, k);
                e.dataTransfer.effectAllowed = 'move';
              }}
              onClick={() => onAdd(k)}
            >
              <span className="node__icon"><NodeIcon kind={k} /></span>
              <span>
                <span className="palette__name">{KIND_LABEL[k]}</span>
                <span className="palette__blurb">{KIND_BLURB[k]}</span>
              </span>
            </button>
          ))}
        </div>
      ))}
    </aside>
  );
}
