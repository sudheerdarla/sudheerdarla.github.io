import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  useReactFlow,
  type EdgeTypes,
  type FinalConnectionState,
} from '@xyflow/react';
import { useCallback, useEffect, useMemo, useState, type DragEvent } from 'react';
import { isCompatible, simulate } from '../engine/simulate';
import type { NodeKind } from '../engine/types';
import { nodeTypes } from '../nodes';
import { SimContext } from '../sim';
import { toGraph, useStore } from '../store';
import { ActivityLog } from './ActivityLog';
import { FlowEdge } from './FlowEdge';
import { DND_TYPE, Palette } from './Palette';
import { TopBar } from './TopBar';

const edgeTypes: EdgeTypes = { flow: FlowEdge };

export function Canvas() {
  const nodes = useStore((s) => s.nodes);
  const edges = useStore((s) => s.edges);
  const paused = useStore((s) => s.paused);
  const onNodesChange = useStore((s) => s.onNodesChange);
  const onEdgesChange = useStore((s) => s.onEdgesChange);
  const onConnect = useStore((s) => s.onConnect);
  const addNode = useStore((s) => s.addNode);
  const setHighlight = useStore((s) => s.setHighlight);
  const flagInvalid = useStore((s) => s.flagInvalid);
  const invalid = useStore((s) => s.invalid);
  const demoId = useStore((s) => s.demoId);
  const rf = useReactFlow();
  const [hint, setHint] = useState<string | null>(null);

  // Rerun simulate() on any setting or edge change (positions do not matter to the engine).
  const graphKey = JSON.stringify([nodes.map((n) => [n.id, n.data]), edges.map((e) => [e.id, e.source, e.target, e.sourceHandle, e.targetHandle]), paused]);
  const sim = useMemo(() => simulate(toGraph(nodes, edges, paused)), [graphKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = window.setTimeout(() => rf.fitView({ padding: 0.12, duration: 300 }), 50);
    return () => window.clearTimeout(t);
  }, [demoId, rf]);

  useEffect(() => {
    if (!invalid) return;
    setHint(invalid.message);
    const t = window.setTimeout(() => setHint(null), 2600);
    return () => window.clearTimeout(t);
  }, [invalid]);

  const onConnectEnd = useCallback(
    (_: MouseEvent | TouchEvent, state: FinalConnectionState) => {
      if (!state.toHandle || state.isValid || !state.fromHandle) return;
      const [, fromType] = (state.fromHandle.id ?? '').split(':');
      const [toDir, toType] = (state.toHandle.id ?? '').split(':');
      const fromDir = (state.fromHandle.id ?? '').split(':')[0];
      const message =
        fromDir === toDir
          ? 'Connect an output port (right side) to an input port (left side).'
          : `A ${fromType} port only connects to a ${fromType} port, not ${toType}.`;
      flagInvalid({ nodeId: state.toHandle.nodeId, handleId: state.toHandle.id ?? '', message });
    },
    [flagInvalid],
  );

  const add = useCallback(
    (k: NodeKind, x?: number, y?: number) => {
      if (x === undefined || y === undefined) {
        const el = document.querySelector('.canvas')!.getBoundingClientRect();
        const p = rf.screenToFlowPosition({ x: el.left + el.width / 2, y: el.top + el.height / 2 });
        addNode(k, p.x - 110, p.y - 60);
      } else addNode(k, x, y);
    },
    [rf, addNode],
  );

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    const k = e.dataTransfer.getData(DND_TYPE) as NodeKind;
    if (!k) return;
    const p = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    add(k, p.x - 110, p.y - 24);
  };

  return (
    <SimContext.Provider value={sim}>
      <div className="app">
        <div className="banner" role="note">Concept prototype. Simulated numbers. No real trading.</div>
        <TopBar />
        <div className="main">
          <Palette onAdd={(k) => add(k)} />
          <div className="work">
            <div className="canvas" onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }} onDrop={onDrop}>
              <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onConnectEnd={onConnectEnd}
                isValidConnection={(c) => isCompatible(c)}
                onPaneClick={() => setHighlight(null)}
                snapToGrid
                snapGrid={[8, 8]}
                colorMode="dark"
                minZoom={0.3}
                maxZoom={1.75}
                fitView
                fitViewOptions={{ padding: 0.12 }}
                deleteKeyCode={['Backspace', 'Delete']}
              >
                <Background variant={BackgroundVariant.Dots} gap={16} size={1.4} color="var(--bl-canvas-dot)" bgColor="var(--bl-canvas)" />
                <Controls position="bottom-left" showInteractive={false} />
                <MiniMap position="bottom-right" pannable zoomable bgColor="var(--bl-panel)" nodeColor="var(--bl-node-border)" maskColor="rgba(10,15,26,0.7)" />
              </ReactFlow>
              {hint && (
                <div className="toast" role="status" key={invalid?.at}>
                  {hint}
                </div>
              )}
            </div>
            <ActivityLog />
          </div>
        </div>
      </div>
    </SimContext.Provider>
  );
}
