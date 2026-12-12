import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { AdaptiveDpr, Environment, Lightformer, OrbitControls, PerformanceMonitor, Preload } from '@react-three/drei';
import { Leva, useControls, folder } from 'leva';
import { useTurfStore } from '../state/useTurfStore.js';
import { useReducedMotion } from '../hooks/useReducedMotion.js';
import { PALETTE, STATUS_COLORS } from '../lib/palette.js';
import Effects from './Effects.jsx';
import CameraRig from './CameraRig.jsx';
import ViewOffset from './ViewOffset.jsx';
import City from './world/City.jsx';
import Ground from './world/Ground.jsx';
import HomeShop from './world/HomeShop.jsx';
const PhysicsPins = lazy(() => import('./pins/PhysicsPins.jsx'));

const MAX_ACTIVE_MS = 12000; // fallback if bodies never report asleep
// Debug GUI: open in dev, or add #debug to the URL in production. useControls always runs,
// so the scene uses the same defaults either way.
const DEBUG = import.meta.env.DEV || (typeof location !== 'undefined' && location.hash === '#debug');

export default function Stage() {
  const changes = useTurfStore((s) => s.changes);
  const health = useTurfStore((s) => s.health);
  const reduced = useReducedMotion();
  const [dpr, setDpr] = useState(1.5);

  // Debug GUI (leva). Values flow down as props, so scene components stay pure.
  const c = useControls({
    Lighting: folder({
      envIntensity: { value: 0.8, min: 0, max: 2, step: 0.05 },
      moon: { value: 1.1, min: 0, max: 3, step: 0.05 },
      ambient: { value: 0.18, min: 0, max: 1, step: 0.01 },
      fogNear: { value: 30, min: 5, max: 60 },
      fogFar: { value: 70, min: 20, max: 120 },
    }),
    Colors: folder({
      threat: PALETTE.threat,
      opportunity: PALETTE.opportunity,
      streetlight: PALETTE.streetlight,
      building: PALETTE.building,
      ground: PALETTE.ground,
      glow: { value: 2.4, min: 1, max: 6, step: 0.1, label: 'pin emissive' },
    }),
    Bloom: folder({
      bloom: true,
      bloomIntensity: { value: 0.9, min: 0, max: 3, step: 0.05 },
      bloomThreshold: { value: 1.0, min: 0, max: 2, step: 0.01 },
      bloomSmoothing: { value: 0.2, min: 0, max: 1, step: 0.01 },
      vignette: { value: 0.55, min: 0, max: 1, step: 0.01 },
    }),
    Physics: folder({
      gravity: { value: -24, min: -60, max: -2 },
      restitution: { value: 0.35, min: 0, max: 0.9, step: 0.01 },
      colliders: { value: false, label: 'debug colliders' },
    }),
  });

  // Run the render loop only while pins are dropping. Once every body sleeps, physics pauses
  // and the canvas renders on demand (pointer, orbit, store change). The dashboard stays open
  // for hours with a 5-minute auto-refresh, so idle frames are the main cost to avoid.
  // `wake` restarts this when the data changes or the lazy physics chunk mounts.
  const changeKey = useMemo(() => changes.map((x) => x.id).join('|'), [changes]);
  const [active, setActive] = useState(true);
  const [wakeAt, setWakeAt] = useState(0);
  const wake = useCallback(() => setWakeAt(performance.now()), []);
  const settle = useCallback(() => setActive(false), []);
  useEffect(() => {
    setActive(true);
    const t = setTimeout(() => setActive(false), MAX_ACTIVE_MS);
    return () => clearTimeout(t);
  }, [changeKey, wakeAt]);

  const ringColor = STATUS_COLORS[health?.status] || STATUS_COLORS.stable;

  return (
    <>
    <Leva hidden={!DEBUG} collapsed titleBar={{ title: 'Scene' }} />
    <Canvas
      frameloop={active ? 'always' : 'demand'}
      dpr={dpr}
      camera={{ position: [20, 22, 26], fov: 36, near: 0.5, far: 140 }}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      onPointerMissed={() => useTurfStore.getState().hover(null)}
      className="animate-[fadein_600ms_var(--ease-out)_both]"
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(Math.min(2, window.devicePixelRatio))} />
      <AdaptiveDpr pixelated={false} />
      <color attach="background" args={[PALETTE.bg]} />
      <fog attach="fog" args={[PALETTE.bg, c.fogNear, c.fogFar]} />

      <hemisphereLight args={['#3b4a6b', PALETTE.bg, c.ambient]} />
      <directionalLight position={[-12, 20, 8]} intensity={c.moon} color="#b8c6ff" />

      {/* Image-based light built from Lightformers: no HDR download, rendered once (frames={1}). */}
      <Environment frames={1} resolution={256} environmentIntensity={c.envIntensity}>
        <Lightformer form="ring" intensity={1.2} color="#5b6b9a" scale={30} position={[0, 18, 0]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={2} color={c.streetlight} scale={[20, 1, 1]} position={[0, 2, -16]} />
        <Lightformer form="rect" intensity={0.8} color="#7f8fc4" scale={[10, 10, 1]} position={[16, 6, 6]} rotation-y={-Math.PI / 2} />
      </Environment>

      <Suspense fallback={null}>
        <Ground color={c.ground} />
        <City buildingColor={c.building} lightColor={c.streetlight} />
        <HomeShop ringColor={ringColor} />
        <Suspense fallback={null}>
          <PhysicsPins
            gravity={c.gravity}
            paused={!active}
            debug={c.colliders}
            changes={changes}
            colors={{ threat: c.threat, opportunity: c.opportunity }}
            glow={c.glow}
            restitution={c.restitution}
            dropFromSky={!reduced}
            onReady={wake}
            onSettled={settle}
          />
        </Suspense>
        <Preload all />
      </Suspense>

      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={10}
        maxDistance={48}
        minPolarAngle={0.35}
        maxPolarAngle={1.15}
        target={[0, 0, 0]}
      />
      <CameraRig reduced={reduced} />
      <ViewOffset />

      {c.bloom && (
        <Effects intensity={c.bloomIntensity} threshold={c.bloomThreshold} smoothing={c.bloomSmoothing} vignette={c.vignette} />
      )}
    </Canvas>
    </>
  );
}
