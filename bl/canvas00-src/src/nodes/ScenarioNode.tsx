import type { NodeProps } from '@xyflow/react';
import { PRESETS } from '../engine/presets';
import type { PresetId } from '../engine/types';
import type { FlowNode } from '../store';
import { Chips, Toggle } from '../ui/controls';
import { NodeCard } from './NodeCard';
import { useSettings } from './useSettings';

export function ScenarioNode({ data }: NodeProps<FlowNode>) {
  const [s, set] = useSettings('scenario', data);
  const single = PRESETS[s.preset].kind === 'single';
  return (
    <NodeCard kind="scenario">
      <Chips<PresetId>
        label="Scenario preset"
        wrap
        value={s.preset}
        onChange={(preset) => set({ preset })}
        options={(Object.keys(PRESETS) as PresetId[]).map((p) => ({ value: p, label: PRESETS[p].label }))}
      />
      <Toggle label="Bounce back halfway" checked={s.bounce} onChange={(bounce) => set({ bounce })} disabled={single} />
    </NodeCard>
  );
}
