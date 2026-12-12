import { lazy, Suspense, useEffect } from 'react';
import { useTurfStore } from './state/useTurfStore.js';
import { useAutoRefresh } from './hooks/useAutoRefresh.js';
import { useWebGL } from './hooks/useWebGL.js';
import Overlay from './ui/Overlay.jsx';
import { useDemoDirector } from './hooks/useDemoDirector.js';
import Gate from './ui/Gate.jsx';

// The 3D stack (three, R3F, drei, rapier WASM, postprocessing) is a separate lazy chunk.
// The 2D overlay renders and becomes usable first; the city fades in behind it.
const diorama = typeof location !== 'undefined' && new URLSearchParams(location.search).has('diorama');
const Stage = lazy(() => (diorama ? import('./canvas/Stage.jsx') : import('./map/MapStage.jsx')));

export default function App() {
  const status = useTurfStore((s) => s.status);
  const load = useTurfStore((s) => s.load);
  const webgl = useWebGL();

  useEffect(() => { load(); }, [load]);
  useAutoRefresh(status === 'ready');
  useDemoDirector();

  return (
    <div className="relative h-full w-full overflow-hidden bg-ink-950">
      {/* Layer 0: 3D. Owns nothing but the scene; reads the store. */}
      <div className="absolute inset-0" aria-hidden="true">
        {webgl && status === 'ready' && (
          <Suspense fallback={null}>
            <Stage />
          </Suspense>
        )}
      </div>

      {/* Layer 1: 2D. pointer-events-none on the wrapper so empty space falls through to the canvas. */}
      <div className="pointer-events-none absolute inset-0">
        {status === 'ready' ? <Overlay webgl={webgl} mapMode={!diorama} /> : <Gate />}
      </div>

    </div>
  );
}
