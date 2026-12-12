import { useState } from 'react';

// If WebGL2 is missing, the app still works as the 2D dashboard.
export function useWebGL() {
  const [ok] = useState(() => {
    try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
  });
  return ok;
}
