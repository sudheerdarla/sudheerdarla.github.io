import type { NodeProps } from '@xyflow/react';
import type { FlowNode } from '../store';
import { NumberField, Toggle } from '../ui/controls';
import { NodeCard } from './NodeCard';
import { useSettings } from './useSettings';

export function ProtectNode({ data }: NodeProps<FlowNode>) {
  const [s, set] = useSettings('protect', data);
  return (
    <NodeCard kind="protect">
      <Toggle label="Stop-loss" checked={s.stopOn} onChange={(stopOn) => set({ stopOn })} />
      <div className="grid2">
        <NumberField label="Stop" suffix="%" value={s.stopPct} min={1} max={30} onChange={(stopPct) => set({ stopPct })} disabled={!s.stopOn} />
        <NumberField label="Crash fill" suffix="%" value={s.crashFillPct} min={1} max={30} onChange={(crashFillPct) => set({ crashFillPct })} disabled={!s.stopOn} />
      </div>
    </NodeCard>
  );
}
