import type { OrbitControls } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { MathUtils, PerspectiveCamera, type Vector3 } from 'three';
import { useLayoutEffect, useRef, type ComponentRef } from 'react';

/** Fit the observation field on portrait screens while retaining the reference camera pose. */
export function ObservationFieldFraming() {
  const { width, height } = useThree((state) => state.size);
  const getState = useThree((state) => state.get);
  useLayoutEffect(() => {
    const { camera, invalidate } = getState();
    if (!(camera instanceof PerspectiveCamera) || width <= 0 || height <= 0) return;
    const previousFov = camera.fov;
    const aspect = MathUtils.clamp(width / height, 0.35, 1);
    camera.fov = MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(22.5)) / aspect));
    camera.updateProjectionMatrix();
    invalidate();
    return () => {
      camera.fov = previousFov;
      camera.updateProjectionMatrix();
      invalidate();
    };
  }, [getState, height, width]);
  return null;
}

/** Return to the scene's initial framing without remounting its model or restarting playback. */
export function ObservationViewReset({ revision, referencePosition }: { revision: number; referencePosition?: Vector3 }) {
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
    if (referencePosition) {
      controls.target.set(0, 0, 0);
      controls.object.position.copy(referencePosition);
      controls.update();
    }
    controls.enableDamping = damping;
  }, [controlsReady, getState, referencePosition, revision]);
  return null;
}
