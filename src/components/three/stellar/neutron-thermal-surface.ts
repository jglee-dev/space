import { spatialNoise } from '../shared/shaders';

export const neutronThermalFragment = /* glsl */ `
  uniform float phase;
  varying vec3 surface;
  varying vec3 viewNormal;
  varying vec3 viewDirection;

  void main() {
    vec3 p = normalize(surface);
    vec3 pole = normalize(vec3(0.62 * cos(phase), 0.82, 0.62 * sin(phase)));
    float a = dot(p, pole);
    float cap = 0.43 * pow(max(a, 0.0), 10.0) + 0.20 * pow(max(-a, 0.0), 8.0);
    float viewAngle = max(dot(normalize(viewNormal), normalize(viewDirection)), 0.0);
    vec3 color = mix(vec3(0.12, 0.25, 0.52), vec3(0.87, 0.95, 1.0), 0.20 + cap + 0.13 * a * a);
    color *= 0.33 + 0.67 * pow(viewAngle, 0.66);
    color += vec3(0.08, 0.15, 0.25) * pow(1.0 - viewAngle, 5.0);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

export const crescentHotspotFragment = /* glsl */ `
  uniform float phase;
  uniform float exposure;
  varying vec3 surface;
  varying vec3 viewNormal;
  varying vec3 viewDirection;
  ${spatialNoise}

  float thermalMap(vec3 p, float angle) {
    p.xz = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * p.xz;
    float spot = smoothstep(0.986, 0.995, dot(p, normalize(vec3(0.64, -0.58, 0.49))));
    float outer = smoothstep(0.850, 0.890, dot(p, normalize(vec3(-0.52, -0.65, 0.51))));
    float inner = smoothstep(0.885, 0.924, dot(p, normalize(vec3(-0.49, -0.47, 0.74))));
    return max(spot, outer * (1.0 - inner));
  }
  void main() {
    vec3 p = normalize(surface);
    float heat = 0.0;
    if (exposure < 0.20) {
      heat = thermalMap(p, phase);
    } else {
      // A full exposure averages many physical turns instead of sampling an aliased frame.
      float start = exposure >= 6.283 ? 0.0 : phase - 0.5 * exposure;
      for (int i = 0; i < 16; ++i) {
        heat += thermalMap(p, start + (float(i) + 0.5) * exposure / 16.0) / 16.0;
      }
    }
    float viewAngle = max(dot(normalize(viewNormal), normalize(viewDirection)), 0.0);
    float limb = pow(1.0 - viewAngle, 3.6);
    float granulation = 0.34 + 0.48 * noise(p * 8.0) + 0.15 * noise(p * 24.0);
    vec3 ocean = mix(vec3(0.035, 0.12, 0.35), vec3(0.13, 0.42, 0.80), granulation);
    vec3 hot = mix(vec3(0.90, 0.13, 0.11), vec3(1.0, 0.82, 0.32), smoothstep(0.22, 0.93, heat));
    vec3 tint = mix(ocean, hot, smoothstep(0.014, 0.82, heat)) * (0.62 + 0.38 * viewAngle);
    gl_FragColor = vec4(tint + vec3(0.04, 0.16, 0.36) * limb + hot * heat * 0.45, 1.0);
    #include <colorspace_fragment>
  }
`;
