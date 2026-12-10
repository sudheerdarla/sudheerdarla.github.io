import { BaseEdge, getBezierPath, type EdgeProps } from '@xyflow/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSim } from '../sim';
import { useStore } from '../store';

const STEP_MS = 900;

/** A dot that travels along the edge path once, after a delay. */
function MovingDot({ path, reverse, delay }: { path: string; reverse: boolean; delay: number }) {
  const ref = useRef<SVGPathElement>(null);
  const [pt, setPt] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const len = el.getTotalLength();
    let raf = 0;
    let start = 0;
    const tick = (t: number) => {
      if (!start) start = t;
      const k = Math.min(1, (t - start) / STEP_MS);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const p = el.getPointAtLength((reverse ? 1 - e : e) * len);
      setPt({ x: p.x, y: p.y });
      if (k < 1) raf = requestAnimationFrame(tick);
      else setTimeout(() => setPt(null), 150);
    };
    const timer = window.setTimeout(() => (raf = requestAnimationFrame(tick)), delay);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [path, reverse, delay]);
  return (
    <>
      <path ref={ref} d={path} fill="none" stroke="none" />
      {pt && <circle className="money-dot" cx={pt.x} cy={pt.y} r={5} />}
    </>
  );
}

export function FlowEdge(props: EdgeProps) {
  const { id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, selected } = props;
  const sim = useSim();
  const tick = useStore((s) => s.replayTick);
  const [path] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });
  const st = sim.edges[id] ?? { state: 'neutral', paused: false };

  // Money-flow steps on this edge, in the order the Activity log lists them.
  const flowKey = sim.activity.map((a) => a.text).join('|');
  const steps = useMemo(() => {
    const out: { reverse: boolean; delay: number }[] = [];
    let step = 0;
    for (const ev of sim.activity) {
      for (const f of ev.flows) {
        if (f.edgeId === id) out.push({ reverse: f.reverse, delay: step * STEP_MS });
        step++;
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flowKey, id]);

  const cls = `flow-edge flow-edge--${st.state}${st.paused ? ' flow-edge--paused' : ''}${selected ? ' flow-edge--selected' : ''}`;
  return (
    <>
      <BaseEdge id={id} path={path} className={cls} interactionWidth={16} />
      {!st.paused &&
        steps.map((s, i) => <MovingDot key={`${tick}-${flowKey}-${i}`} path={path} reverse={s.reverse} delay={s.delay} />)}
    </>
  );
}
