import type { NodeProps } from '@xyflow/react';
import type { FlowNode } from '../store';
import { NumberField, Toggle } from '../ui/controls';
import { NodeCard } from './NodeCard';
import { useSettings } from './useSettings';

export function TakeProfitNode({ data }: NodeProps<FlowNode>) {
  const [s, set] = useSettings('takeProfit', data);
  return (
    <NodeCard kind="takeProfit">
      <Toggle label="Take-profit" checked={s.on} onChange={(on) => set({ on })} />
      <NumberField label="Close half at" prefix="+" suffix="%" value={s.closeAtPct} min={1} max={50} onChange={(closeAtPct) => set({ closeAtPct })} disabled={!s.on} />
      <div className="row">
        <span className="muted">Rest</span>
        <span className="pill">Trail to peak</span>
      </div>
    </NodeCard>
  );
}
