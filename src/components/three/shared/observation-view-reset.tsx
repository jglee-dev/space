import type { OrbitControls } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef, type ComponentRef } from 'react';

/** Return to the scene's initial framing without remounting its model or restarting playback. */
export function ObservationViewReset({ revision }: { revision: number }) {
  const controlsReady = useThree((state) => state.controls !== null);
  const getState = useThree((state) => state.get);
  const handledRevision = useRef(revision);
  useLayoutEffect(() => {
    const controls = getState().controls as ComponentRef<typeof OrbitControls> | null;
    if (!controls || revision === handledRevision.current) return;
    handledRevision.current = revision;
    // Flush residual pointer damping before restoring the reference pose.
    const damping = controls.enableDamping;
    controls.enableDamping = false;
    controls.update();
    controls.reset();
    controls.enableDamping = damping;
  }, [controlsReady, getState, revision]);
  return null;
}
