import { useNodeId } from '@xyflow/react';
import type { NodeKind, SettingsByKind } from '../engine/types';
import { useStore } from '../store';

export function useSettings<K extends NodeKind>(_kind: K, data: { settings: unknown }) {
  const id = useNodeId()!;
  const setSettings = useStore((s) => s.setSettings);
  const s = data.settings as SettingsByKind[K];
  const set = (patch: Partial<SettingsByKind[K]>) => setSettings<K>(id, patch);
  return [s, set, id] as const;
}
