import { useMemo, useRef } from 'react';
import { GRID } from '../../lib/layout.js';
import { PALETTE } from '../../lib/palette.js';
import { useInstances } from './useInstances.js';

// Ground plane + every road segment in one InstancedMesh (2 draw calls total).
export default function Ground({ color }) {
  const { cell, half, road } = GRID;
  const span = cell * half * 2;
  const roads = useMemo(() => {
    const list = [];
    for (let i = -half; i <= half; i++) {
      list.push({ position: [i * cell, 0.006, 0], scale: [road, 1, span] });
      list.push({ position: [0, 0.007, i * cell], scale: [span, 1, road] });
    }
    return list;
  }, [cell, half, road, span]);
  const ref = useRef();
  useInstances(ref, roads);

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[span * 2.4, span * 2.4]} />
        <meshStandardMaterial color={color} roughness={1} metalness={0} />
      </mesh>
      <instancedMesh ref={ref} args={[undefined, undefined, roads.length]}>
        <boxGeometry args={[1, 0.01, 1]} />
        <meshStandardMaterial color={PALETTE.road} roughness={0.85} />
      </instancedMesh>
    </group>
  );
}
