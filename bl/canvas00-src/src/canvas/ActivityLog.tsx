import { useReactFlow } from '@xyflow/react';
import { useSim } from '../sim';
import { useStore } from '../store';

export function ActivityLog() {
  const sim = useSim();
  const highlight = useStore((s) => s.highlight);
  const setHighlight = useStore((s) => s.setHighlight);
  const nodes = useStore((s) => s.nodes);
  const rf = useReactFlow();
  return (
    <section className="activity" aria-label="Activity log">
      <div className="activity__head">
        <span>Activity log</span>
        <span className="muted small">Every automated action traces to a node. Click a line to find it.</span>
      </div>
      {sim.activity.length === 0 ? (
        <p className="muted small activity__empty">No rule has moved money in this preview.</p>
      ) : (
        <ol className="activity__list">
          {sim.activity.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                className={`activity__line activity__line--${a.tone}${highlight === a.nodeId ? ' activity__line--on' : ''}`}
                onClick={() => {
                  setHighlight(a.nodeId);
                  const n = nodes.find((x) => x.id === a.nodeId);
                  if (n) rf.fitView({ nodes: [{ id: n.id }], duration: 400, maxZoom: 1, padding: 1.2 });
                }}
              >
                <span className="activity__dot" aria-hidden="true" />
                {a.text}
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
