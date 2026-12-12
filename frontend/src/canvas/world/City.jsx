import { useMemo, useRef } from 'react';
import { Color } from 'three';
import { layoutCity, layoutStreetlights } from '../../lib/layout.js';
import { useInstances } from './useInstances.js';

// ~140 buildings in 1 draw call, ~80 streetlights in 1 draw call.
// gltfjsx swap point: to use a modeled building, run
//   npx gltfjsx public/models/building.glb --transform --instanceall -o src/canvas/models/Building.jsx
// and pass its geometry to the instancedMesh args instead of <boxGeometry>.
export default function City({ buildingColor, lightColor }) {
  const blocks = useMemo(() => layoutCity(), []);
  const lights = useMemo(() => layoutStreetlights().map((p) => ({ position: p })), []);
  const bRef = useRef();
  const lRef = useRef();
  useInstances(bRef, blocks);
  useInstances(lRef, lights);

  // Emissive > 1 with toneMapped off: the only city pixels bright enough to bloom.
  const lamp = useMemo(() => new Color(lightColor).multiplyScalar(1.6), [lightColor]);

  return (
    <group>
      <instancedMesh ref={bRef} args={[undefined, undefined, blocks.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={buildingColor} roughness={0.55} metalness={0.25} envMapIntensity={0.8} />
      </instancedMesh>
      <instancedMesh ref={lRef} args={[undefined, undefined, lights.length]}>
        <sphereGeometry args={[0.07, 8, 6]} />
        <meshBasicMaterial color={lamp} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
