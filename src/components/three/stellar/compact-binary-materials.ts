import { spatialNoise } from '../shared/shaders';

export const diskVertex = /* glsl */ `
  varying vec2 diskPoint;
  void main() {
    diskPoint = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
export const diskFragment = /* glsl */ `
  uniform float phase;
  varying vec2 diskPoint;
  ${spatialNoise}
  void main() {
    float radius = length(diskPoint);
    float angle = atan(diskPoint.y, diskPoint.x);
    float spiral = 0.5 + 0.5 * sin(3.0 * angle - log(max(radius, 0.1)) * 14.0 - phase);
    float filaments = noise(vec3(radius * 52.0, cos(angle) * 4.0, sin(angle) * 4.0));
    float edge = smoothstep(0.14, 0.25, radius) * (1.0 - smoothstep(0.58, 0.89, radius));
    float hot = exp(-radius * 4.0);
    vec3 tint = mix(vec3(0.75, 0.23, 0.10), vec3(1.0, 0.91, 0.72), hot * 2.0 + spiral * 0.20);
    gl_FragColor = vec4(tint, edge * (0.32 + 0.48 * spiral * filaments));
    #include <colorspace_fragment>
  }
`;

export const beamVertex = /* glsl */ `
  varying vec2 plume;
  void main() {
    plume = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
export const beamFragment = /* glsl */ `
  uniform vec3 tint;
  uniform float phase;
  varying vec2 plume;
  void main() {
    float lengthwise = plume.y;
    float spiral = pow(0.5 + 0.5 * cos(plume.x * 18.8496 + lengthwise * 12.0 - phase), 6.0);
    float knots = 0.57 + 0.43 * cos(lengthwise * 18.0 + phase);
    float falloff = smoothstep(0.0, 0.11, lengthwise) * pow(1.0 - lengthwise, 2.1);
    gl_FragColor = vec4(mix(tint, vec3(0.7, 0.9, 1.0), spiral * 0.56), falloff * (0.15 + spiral * 0.42) * knots);
    #include <colorspace_fragment>
  }
`;
