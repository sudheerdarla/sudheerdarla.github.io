import { BaseEdge, getBezierPath, type EdgeProps } from '@xyflow/react';
import { unrealised } from '../runtime';
import { useBuilder } from '../store';

export function LiveEdge(props: EdgeProps) {
  const { id, source, target, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, selected } = props;
  const [path] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });
  const srcStep = useBuilder((s) => s.run.steps[source]);
  const tgtStep = useBuilder((s) => s.run.steps[target]);
  const pos = useBuilder((s) => s.run.positions.find((p) => p.stepId === source));
  const running = useBuilder((s) => s.run.running);
  let state = 'neutral';
  if (pos) state = unrealised(pos) >= 0 ? 'profit' : 'loss';
  else if (srcStep?.status === 'closed' && tgtStep?.chainReady) state = 'profit';
  else if (running && tgtStep?.status === 'waiting') state = 'waiting';
  return <BaseEdge id={id} path={path} className={`flow-edge flow-edge--${state}${selected ? ' flow-edge--selected' : ''}`} interactionWidth={16} />;
}
