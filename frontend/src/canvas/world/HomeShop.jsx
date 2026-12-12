import { useMemo } from 'react';
import { Color } from 'three';
import { Html } from '@react-three/drei';
import { useTurfStore } from '../../state/useTurfStore.js';
import { STATUS_LABELS } from '../../lib/palette.js';
import { PLAZA_RADIUS } from '../../lib/layout.js';

// Your shop at the center, and the signature detail: the turf ring, colored by business health.
// gltfjsx swap point: replace the two boxes with <Shop /> from
//   npx gltfjsx public/models/shop.glb --transform -o src/canvas/models/Shop.jsx
export default function HomeShop({ ringColor }) {
  const business = useTurfStore((s) => s.me?.business);
  const status = useTurfStore((s) => s.health?.status);
  const ring = useMemo(() => new Color(ringColor).multiplyScalar(1.5), [ringColor]);
  const sign = useMemo(() => new Color('#e8a33d').multiplyScalar(2.2), []);

  return (
    <group>
      {/* plaza */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.01}>
        <circleGeometry args={[PLAZA_RADIUS, 48]} />
        <meshStandardMaterial color="#10131b" roughness={0.9} />
      </mesh>
      {/* turf ring */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.02}>
        <ringGeometry args={[PLAZA_RADIUS - 0.08, PLAZA_RADIUS, 96]} />
        <meshBasicMaterial color={ring} toneMapped={false} />
      </mesh>
      {/* shop */}
      <mesh position={[0, 0.6, 0]}>
        <boxGeometry args={[1.8, 1.2, 1.4]} />
        <meshStandardMaterial color="#2a2f3c" roughness={0.6} metalness={0.15} />
      </mesh>
      <mesh position={[0, 1.24, 0]}>
        <boxGeometry args={[2, 0.08, 1.6]} />
        <meshStandardMaterial color="#323849" roughness={0.5} />
      </mesh>
      {/* lit storefront */}
      <mesh position={[0, 0.5, 0.705]}>
        <planeGeometry args={[1.2, 0.6]} />
        <meshBasicMaterial color={sign} toneMapped={false} />
      </mesh>

      {business && (
        <Html position={[0, 1.9, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
          <div className="whitespace-nowrap rounded-lg border border-white/10 bg-ink-900/85 px-3 py-1.5 text-center backdrop-blur">
            <div className="text-[13px] font-medium text-ink-50">{business.name}</div>
            <div className="font-mono text-[11px] text-ink-300">{STATUS_LABELS[status] || 'No assessment yet'}</div>
          </div>
        </Html>
      )}
    </group>
  );
}
