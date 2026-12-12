import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CuboidCollider, InstancedRigidBodies, RigidBody } from '@react-three/rapier';
import { Color, CylinderGeometry, MeshBasicMaterial } from 'three';
import { useTurfStore } from '../../state/useTurfStore.js';
import { PIN_HEIGHT } from '../../lib/layout.js';
import { pinsFor } from './pinIndex.js';
import PinCard from './PinCard.jsx';

// The primary interactive component: every event in "What's happening" is a beacon on the map.
//   color    = direction (red threat, green opportunity)
//   height   = magnitude (high tallest), and high sits closest to your shop
//   new pins = drop in under gravity when a refresh finds them; known pins start at rest
//
// Draw calls: one InstancedMesh per magnitude (3), plus 1 halo, regardless of event count.
// Rapier only simulates while the Stage is "active" (the drop), then the world is paused.

const MAGS = ['high', 'medium', 'low'];
const STRENGTH = { high: 1, medium: 0.78, low: 0.55 }; // spec: Low is an outline-weight, muted mark
const landed = new Set(); // ids already shown this session: they don't drop again

export default function EventPins({ changes, colors, glow, restitution, dropFromSky, onSettled }) {
  const pins = pinsFor(changes);
  const hoveredId = useTurfStore((s) => s.hoveredId);
  const selectedId = useTurfStore((s) => s.selectedId);
  const byId = useMemo(() => new Map(changes.map((c) => [c.id, c])), [changes]);

  useEffect(() => { pins.forEach((p) => landed.add(p.id)); }, [pins]);

  // Report when every body is asleep, so the Stage can pause physics and stop the loop.
  const groups = useRef({});
  const settled = useRef(false);
  useEffect(() => { settled.current = false; }, [pins]);
  useFrame(() => {
    if (settled.current) return;
    const lists = Object.values(groups.current).filter(Boolean);
    if (!lists.length) return;
    if (lists.every((bodies) => bodies.every((b) => !b || b.isSleeping()))) {
      settled.current = true;
      onSettled?.();
    }
  });
  const register = (m) => (bodies) => { groups.current[m] = bodies; };

  const hovered = hoveredId && hoveredId !== selectedId ? pins.find((p) => p.id === hoveredId) : null;
  const selected = selectedId ? pins.find((p) => p.id === selectedId) : null;

  return (
    <group>
      <GroundCollider />
      {MAGS.map((m) => {
        const group = pins.filter((p) => p.magnitude === m);
        if (!group.length) return null;
        return (
          <PinGroup
            key={`${m}:${group.map((p) => p.id).join(',')}`}
            magnitude={m}
            pins={group}
            colors={colors}
            glow={glow}
            restitution={restitution}
            dropFromSky={dropFromSky}
            hoveredId={hoveredId}
            selectedId={selectedId}
            bodiesRef={register(m)}
          />
        );
      })}
      {selected && <Halo pin={selected} color={colors[selected.direction]} />}
      {hovered && <PinCard pin={hovered} change={byId.get(hovered.id)} />}
      {selected && <PinCard pin={selected} change={byId.get(selected.id)} selected />}
    </group>
  );
}

const PinGroup = memo(function PinGroup({ magnitude, pins, colors, glow, restitution, dropFromSky, hoveredId, selectedId, bodiesRef }) {
  const mesh = useRef();
  const invalidate = useThree((s) => s.invalidate);
  const { hover, select } = useTurfStore.getState();

  // Geometry and material are created once per group and disposed with it.
  const h = PIN_HEIGHT[magnitude];
  const geometry = useMemo(() => new CylinderGeometry(0.15, 0.15, h, 6, 1), [h]);
  const material = useMemo(() => new MeshBasicMaterial({ toneMapped: false }), []);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);

  // Spawn height is decided once, when the group mounts.
  const instances = useMemo(() => pins.map((p, i) => {
    const fresh = dropFromSky && !landed.has(p.id);
    const y = fresh ? 7 + i * 0.6 + Math.random() * 2 : p.position[1];
    return { key: p.id, position: [p.position[0], y, p.position[2]] };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  // Per-instance color. Values above 1.0 + toneMapped:false = only these pixels bloom.
  const tmp = useMemo(() => new Color(), []);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const hadColor = !!m.instanceColor;
    pins.forEach((p, i) => {
      const boost = p.id === selectedId ? 1.6 : p.id === hoveredId ? 1.3 : 1;
      tmp.set(colors[p.direction] || colors.threat).multiplyScalar(glow * STRENGTH[magnitude] * boost);
      m.setColorAt(i, tmp);
    });
    m.instanceColor.needsUpdate = true;
    if (!hadColor) material.needsUpdate = true; // recompile once with instance colors enabled
    invalidate();
  }, [pins, colors, glow, magnitude, hoveredId, selectedId, material, tmp, invalidate]);

  const idAt = (e) => (e.instanceId === undefined ? null : pins[e.instanceId]?.id ?? null);

  return (
    <InstancedRigidBodies
      ref={bodiesRef}
      instances={instances}
      colliders="cuboid"
      lockRotations
      ccd
      restitution={restitution}
      friction={0.8}
      linearDamping={0.4}
    >
      <instancedMesh
        ref={mesh}
        args={[geometry, material, pins.length]}
        frustumCulled={false}
        onPointerMove={(e) => {
          e.stopPropagation();
          const id = idAt(e);
          if (id !== useTurfStore.getState().hoveredId) hover(id);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => { hover(null); document.body.style.cursor = ''; }}
        onClick={(e) => { e.stopPropagation(); const id = idAt(e); if (id) select(id); }}
      />
    </InstancedRigidBodies>
  );
});

function Halo({ pin, color }) {
  const c = useMemo(() => new Color(color).multiplyScalar(1.3), [color]);
  return (
    <mesh position={[pin.position[0], 0.03, pin.position[2]]} rotation-x={-Math.PI / 2}>
      <ringGeometry args={[0.42, 0.5, 40]} />
      <meshBasicMaterial color={c} toneMapped={false} transparent opacity={0.9} />
    </mesh>
  );
}

// Pins are the only dynamic bodies. Buildings need no colliders because pins only land
// on road centerlines (lib/layout.js), so the whole world is one ground box.
function GroundCollider() {
  return (
    <RigidBody type="fixed" colliders={false}>
      {/* Thick slab so a long frame can't tunnel a falling pin through the floor. */}
      <CuboidCollider args={[60, 4, 60]} position={[0, -4, 0]} />
    </RigidBody>
  );
}
