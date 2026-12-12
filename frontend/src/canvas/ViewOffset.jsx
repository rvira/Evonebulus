import { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { useTurfStore } from '../state/useTurfStore.js';

// Shifts the projection center so the map is centered in the space the panels leave free
// (left column always, detail panel when an event is open). Pure camera math, no extra pass.
const LEFT = 396;  // left column (380) + gap (16)
const RIGHT = 416; // detail panel (400) + gap (16)

export default function ViewOffset() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const open = useTurfStore((s) => !!s.selectedId);
  useLayoutEffect(() => {
    const shift = size.width >= 1024 ? (LEFT - (open ? RIGHT : 0)) / 2 : size.width >= 768 ? LEFT / 2 : 0;
    if (shift) camera.setViewOffset(size.width, size.height, -shift, 0, size.width, size.height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    invalidate();
    return () => camera.clearViewOffset();
  }, [camera, size.width, size.height, open, invalidate]);
  return null;
}
