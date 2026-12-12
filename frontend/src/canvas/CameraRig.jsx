import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { useTurfStore } from '../state/useTurfStore.js';
import { pinsFor } from './pins/pinIndex.js';

// Eases the OrbitControls target toward the selected pin, then lets go so the user keeps
// full control. Keeps rendering only while easing (invalidate), so it works with frameloop="demand".
const HOME = new Vector3(0, 0, 0);

export default function CameraRig({ reduced }) {
  const controls = useThree((s) => s.controls);
  const invalidate = useThree((s) => s.invalidate);
  const selectedId = useTurfStore((s) => s.selectedId);
  const changes = useTurfStore((s) => s.changes);
  const goal = useRef(new Vector3());
  const easing = useRef(false);

  useEffect(() => {
    const p = selectedId && pinsFor(changes).find((x) => x.id === selectedId)?.position;
    goal.current.copy(p ? new Vector3(p[0] * 0.6, 0, p[2] * 0.6) : HOME);
    easing.current = true;
    invalidate();
  }, [selectedId, changes, invalidate]);

  useFrame((_, dt) => {
    if (!easing.current || !controls) return;
    const t = controls.target;
    if (reduced) t.copy(goal.current);
    else t.lerp(goal.current, 1 - Math.exp(-dt * 4));
    controls.update();
    if (t.distanceTo(goal.current) < 0.01) easing.current = false;
    else invalidate();
  });
  return null;
}
