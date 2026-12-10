import type { NodeProps } from '@xyflow/react';
import type { Asset } from '../engine/types';
import type { FlowNode } from '../store';
import { Chips, NumberField } from '../ui/controls';
import { NodeCard } from './NodeCard';
import { useSettings } from './useSettings';

export function PositionNode({ data }: NodeProps<FlowNode>) {
  const [s, set] = useSettings('position', data);
  return (
    <NodeCard kind="position">
      <Chips<Asset>
        label="Asset"
        value={s.asset}
        onChange={(asset) => set({ asset })}
        options={(['BTC', 'ETH', 'SOL'] as Asset[]).map((a) => ({ value: a, label: a }))}
      />
      <div className="row">
        <span className="muted">Side</span>
        <span className="pill" title="Short positions are out of scope for this prototype">Long only</span>
      </div>
      <NumberField label="Margin" prefix="₹" value={s.margin} min={0} max={10000000} step={1000} group onChange={(margin) => set({ margin })} />
    </NodeCard>
  );
}
