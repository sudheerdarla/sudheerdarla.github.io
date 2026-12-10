import type { NodeProps } from '@xyflow/react';
import type { FlowNode } from '../store';
import { Chips } from '../ui/controls';
import { NodeCard } from './NodeCard';
import { useSettings } from './useSettings';

export function LeverageNode({ data }: NodeProps<FlowNode>) {
  const [s, set] = useSettings('leverage', data);
  return (
    <NodeCard kind="leverage">
      <Chips<3 | 5 | 10>
        label="Leverage"
        value={s.lev}
        onChange={(lev) => set({ lev })}
        options={[3, 5, 10].map((v) => ({ value: v as 3 | 5 | 10, label: <span className="num">{v}x</span> }))}
      />
    </NodeCard>
  );
}
