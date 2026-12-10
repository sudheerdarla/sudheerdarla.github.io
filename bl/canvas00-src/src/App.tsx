import { ReactFlowProvider } from '@xyflow/react';
import { Canvas } from './canvas/Canvas';
import { Builder } from './live/ui/Builder';
import { useMode } from './mode';

export default function App() {
  const mode = useMode((s) => s.mode);
  return (
    <ReactFlowProvider key={mode}>
      {mode === 'demos' ? <Canvas /> : <Builder />}
    </ReactFlowProvider>
  );
}
