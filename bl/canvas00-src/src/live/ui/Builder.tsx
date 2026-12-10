import { Background, BackgroundVariant, Controls, MiniMap, ReactFlow, useReactFlow, type EdgeTypes, type FinalConnectionState, type NodeTypes } from '@xyflow/react';
import { useEffect, useState, type DragEvent } from 'react';
import { isCompatible } from '../../engine/simulate';
import { useBuilder } from '../store';
import type { LiveKind } from '../types';
import { BottomPanel } from './BottomPanel';
import { BuilderBar } from './BuilderBar';
import { LIVE_BLURB, LIVE_LABEL, LiveIcon } from './BuilderCard';
import { LiveEdge } from './LiveEdge';
import { OutcomeNode } from './OutcomeNode';
import { TradeNode } from './TradeNode';
import { TriggerNode } from './TriggerNode';

const nodeTypes = { trigger: TriggerNode, trade: TradeNode, outcome: OutcomeNode } as NodeTypes;
const edgeTypes: EdgeTypes = { live: LiveEdge };
const DND = 'application/x-bl-live';
const PRICE_MS = 20000;
const NEWS_MS = 45000;

function useFeeds() {
  const tickPrices = useBuilder((s) => s.tickPrices);
  const tickNews = useBuilder((s) => s.tickNews);
  useEffect(() => {
    let alive = true;
    const p = async () => alive && (await tickPrices());
    const n = async () => alive && (await tickNews());
    void p().then(n);
    const a = window.setInterval(p, PRICE_MS);
    const b = window.setInterval(n, NEWS_MS);
    return () => {
      alive = false;
      window.clearInterval(a);
      window.clearInterval(b);
    };
  }, [tickPrices, tickNews]);
}

export function Builder() {
  const st = useBuilder();
  const rf = useReactFlow();
  const [hint, setHint] = useState<string | null>(null);
  useFeeds();

  useEffect(() => {
    if (!st.hint) return;
    setHint(st.hint.text);
    const t = window.setTimeout(() => setHint(null), 2600);
    return () => window.clearTimeout(t);
  }, [st.hint]);

  const add = (k: LiveKind, x?: number, y?: number) => {
    if (x === undefined || y === undefined) {
      const el = document.querySelector('.canvas')!.getBoundingClientRect();
      const p = rf.screenToFlowPosition({ x: el.left + el.width / 2, y: el.top + el.height / 2 });
      st.addNode(k, p.x - 120, p.y - 80);
    } else st.addNode(k, x, y);
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    const k = e.dataTransfer.getData(DND) as LiveKind;
    if (!k) return;
    const p = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    add(k, p.x - 120, p.y - 24);
  };
  const onConnectEnd = (_: MouseEvent | TouchEvent, s: FinalConnectionState) => {
    if (!s.toHandle || s.isValid || !s.fromHandle) return;
    const [fd, ft] = (s.fromHandle.id ?? '').split(':');
    const [td, tt] = (s.toHandle.id ?? '').split(':');
    st.flag(fd === td ? 'Connect an output port (right side) to an input port (left side).' : `A ${ft} port only connects to a ${ft} port, not ${tt}.`);
  };

  return (
    <div className="app">
      <div className="banner" role="note">Concept prototype. Play money only. No real trading.</div>
      <BuilderBar />
      <div className="main">
        <aside className="palette" aria-label="Node palette">
          <div className="palette__title">Strategy nodes</div>
          <p className="palette__hint">Drag onto the canvas, or click to add. Chain Position cards through "on take-profit" to build linked positions.</p>
          {(['trigger', 'trade', 'outcome'] as LiveKind[]).map((k) => (
            <button
              key={k}
              type="button"
              className="palette__item"
              draggable
              onDragStart={(e) => { e.dataTransfer.setData(DND, k); e.dataTransfer.effectAllowed = 'move'; }}
              onClick={() => add(k)}
            >
              <span className="node__icon"><LiveIcon kind={k} /></span>
              <span>
                <span className="palette__name">{LIVE_LABEL[k]}</span>
                <span className="palette__blurb">{LIVE_BLURB[k]}</span>
              </span>
            </button>
          ))}
          <div className="palette__note small muted">
            Triggers only fire while this tab is open. Prices and news come from free public feeds when your browser can reach them; otherwise the page uses simulated prices and sample headlines, and says so in the top bar.
          </div>
        </aside>
        <div className="work work--tall">
          <div className="canvas" onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }} onDrop={onDrop}>
            <ReactFlow
              nodes={st.nodes}
              edges={st.edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodesChange={st.onNodesChange}
              onEdgesChange={st.onEdgesChange}
              onConnect={st.onConnect}
              onConnectEnd={onConnectEnd}
              isValidConnection={(c) => isCompatible(c)}
              onPaneClick={() => st.setHighlight(null)}
              snapToGrid
              snapGrid={[8, 8]}
              colorMode="dark"
              minZoom={0.3}
              maxZoom={1.75}
              fitView
              fitViewOptions={{ padding: 0.1 }}
              deleteKeyCode={['Backspace', 'Delete']}
            >
              <Background variant={BackgroundVariant.Dots} gap={16} size={1.4} color="var(--bl-canvas-dot)" bgColor="var(--bl-canvas)" />
              <Controls position="bottom-left" showInteractive={false} />
              <MiniMap position="bottom-right" pannable zoomable bgColor="var(--bl-panel)" nodeColor="var(--bl-node-border)" maskColor="rgba(10,15,26,0.7)" />
            </ReactFlow>
            {hint && <div className="toast" role="status">{hint}</div>}
          </div>
          <BottomPanel />
        </div>
      </div>
    </div>
  );
}
