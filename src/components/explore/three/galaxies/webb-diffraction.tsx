import { AdditiveBlending } from 'three';

const vertex = /* glsl */ `
  varying vec2 point;
  void main() {
    point = position.xy;
    vec4 center = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    center.xy += position.xy * 7.1;
    gl_Position = projectionMatrix * center;
  }
`;

const fragment = /* glsl */ `
  varying vec2 point;
  float beam(vec2 p, vec2 axis) {
    float along = abs(dot(p, axis));
    float width = 0.005 + 0.012 * (1.0 - along);
    float across = abs(dot(p, vec2(-axis.y, axis.x)));
    float needle = exp(-pow(across / width, 2.0));
    float fringe = exp(-pow(across / (width * 2.8), 2.0)) * 0.30;
    return (needle + fringe) * exp(-along * 2.9) * (1.0 - smoothstep(0.56, 0.99, along));
  }
  void main() {
    float r = length(point);
    float spikes = beam(point, vec2(1.0, 0.0))
      + beam(point, vec2(0.5, 0.8660254)) + beam(point, vec2(-0.5, 0.8660254));
    float glow = exp(-r * r * 58.0) * 0.21 + exp(-r * r * 360.0) * 0.20;
    vec3 tint = mix(vec3(0.86, 0.36, 0.14), vec3(1.0, 0.85, 0.61), exp(-r * r * 24.0));
    gl_FragColor = vec4(tint, min(0.85, spikes * 0.46 + glow));
    #include <colorspace_fragment>
  }
`;

/** Image-plane diffraction from the telescope optics, independent of the rotating galaxy. */
export function WebbDiffraction() {
  return (
    <mesh renderOrder={2} frustumCulled={false} raycast={() => {}}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial vertexShader={vertex} fragmentShader={fragment}
        transparent depthTest={false} depthWrite={false} blending={AdditiveBlending} />
    </mesh>
  );
}
