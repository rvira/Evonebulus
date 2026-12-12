import { useEffect } from 'react';
import { Physics } from '@react-three/rapier';
import EventPins from './EventPins.jsx';

// Fixed 1/60 s steps (the default): a variable step lets a slow frame launch pins through the floor.
// Separate lazy chunk: rapier inlines its WASM (~850 kB gz), so the city, lights and
// effects render first and the pins drop in once physics is ready.
export default function PhysicsPins({ gravity, paused, debug, onReady, onSettled, ...pinProps }) {
  // Tell the Stage to run the loop now: this chunk arrives after the first settle window.
  useEffect(() => { onReady?.(); }, [onReady]);
  return (
    <Physics gravity={[0, gravity, 0]} paused={paused} debug={debug}>
      <EventPins {...pinProps} onSettled={onSettled} />
    </Physics>
  );
}
