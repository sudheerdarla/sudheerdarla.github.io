import { ReactFlowProvider } from '@xyflow/react';
import { Canvas } from './canvas/Canvas';
import { Builder } from './live/ui/Builder';
import { useMode } from './mode';
import { SimpleFlow } from './simple/SimpleFlow';

export default function App() {
  const mode = useMode((s) => s.mode);
  return (
    <ReactFlowProvider key={mode}>
      {mode === 'simple' ? <SimpleFlow /> : mode === 'builder' ? <Builder /> : <Canvas />}
    </ReactFlowProvider>
  );
}
