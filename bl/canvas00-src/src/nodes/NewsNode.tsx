import type { NodeProps } from '@xyflow/react';
import { HEADLINES } from '../engine/presets';
import type { HeadlineId } from '../engine/types';
import type { FlowNode } from '../store';
import { NodeCard } from './NodeCard';
import { useSettings } from './useSettings';

export function NewsNode({ data }: NodeProps<FlowNode>) {
  const [s, set] = useSettings('news', data);
  return (
    <NodeCard kind="news">
      <span className="sample-tag">Sample headlines only</span>
      <div className="chips chips--stack" role="radiogroup" aria-label="Sample headline">
        {(Object.keys(HEADLINES) as HeadlineId[]).map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={id === s.headline}
            className={`chip chip--block nodrag${id === s.headline ? ' chip--on' : ''}`}
            onClick={() => set({ headline: id })}
          >
            {HEADLINES[id].label}
          </button>
        ))}
      </div>
    </NodeCard>
  );
}
