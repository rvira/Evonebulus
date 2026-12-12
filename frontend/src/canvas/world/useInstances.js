import { useLayoutEffect } from 'react';
import { Object3D, Color } from 'three';

const dummy = new Object3D();
const tmp = new Color();

// Writes instance matrices (and optional colors) once per `items` change.
// Static instances never touch the matrix buffer again, so they cost nothing per frame.
export function useInstances(ref, items, { color } = {}) {
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((it, i) => {
      dummy.position.set(...it.position);
      dummy.rotation.set(0, it.rotationY || 0, 0);
      dummy.scale.set(...(it.scale || [1, 1, 1]));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (color) mesh.setColorAt(i, tmp.set(typeof color === 'function' ? color(it, i) : color));
    });
    mesh.count = items.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [ref, items, color]);
}
