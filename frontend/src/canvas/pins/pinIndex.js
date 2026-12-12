import { layoutPins } from '../../lib/layout.js';

// One layout per `changes` array, shared by EventPins, the Html cards and the CameraRig,
// so all three agree on where a pin is without reading physics state.
const cache = new WeakMap();

export function pinsFor(changes) {
  let pins = cache.get(changes);
  if (!pins) { pins = layoutPins(changes); cache.set(changes, pins); }
  return pins;
}

