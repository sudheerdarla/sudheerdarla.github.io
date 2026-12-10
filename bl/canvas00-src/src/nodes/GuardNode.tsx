import type { NodeProps } from '@xyflow/react';
import type { FlowNode } from '../store';
import { NumberField, Toggle } from '../ui/controls';
import { NodeCard } from './NodeCard';
import { useSettings } from './useSettings';

export function GuardNode({ data }: NodeProps<FlowNode>) {
  const [s, set] = useSettings('guard', data);
  return (
    <NodeCard kind="guard">
      <Toggle label="Profit sweep" checked={s.sweepOn} onChange={(sweepOn) => set({ sweepOn })} />
      <Toggle label="Margin top-up" checked={s.topUpOn} onChange={(topUpOn) => set({ topUpOn })} />
      <Toggle label="De-risk" checked={s.deRiskOn} onChange={(deRiskOn) => set({ deRiskOn })} />
      <div className="grid2">
        <NumberField label="Sweep" suffix="%" value={s.sweepPct} min={0} max={100} step={5} onChange={(sweepPct) => set({ sweepPct })} disabled={!s.sweepOn} />
        <NumberField label="De-risk at" prefix="−" suffix="%" value={s.triggerPct} min={1} max={50} onChange={(triggerPct) => set({ triggerPct })} disabled={!s.deRiskOn} />
      </div>
    </NodeCard>
  );
}
