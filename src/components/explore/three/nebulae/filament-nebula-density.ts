export const veilFilaments = /* glsl */ `
  vec4 density(vec3 p) {
    float radius = length(p * vec3(1.04, 1.09, 1.28));
    float azimuth = atan(p.y, p.x);
    float fold = sin(azimuth * 8.0 + p.z * 11.0) * 0.042 + sin(p.z * 19.0 + p.x * 12.0) * 0.027;
    float turbulence = noise(p * 21.0);
    float rim = (radius - 0.74 - fold - 0.036 * turbulence) / 0.027;
    float second = (radius - 0.66 + 0.60 * fold) / 0.018;
    float breakUp = smoothstep(0.12, 0.88, noise(p * 6.0)) * (0.35 + 2.5 * turbulence);
    float window = 0.20 + 0.80 * pow(abs(cos(azimuth - 0.25 + p.z * 2.4)), 3.0);
    float mass = (exp(-rim * rim) * 4.2 + exp(-second * second) * 1.9) * breakUp * window;
    vec3 tint = mix(vec3(0.20, 0.79, 0.96), vec3(0.98, 0.20, 0.12), smoothstep(0.33, 0.68, turbulence));
    // Hubble resolves a segment of the shell; borrow filament color without imprinting its crop.
    vec3 photo = observe(0.5 + p.xy * 0.34, 0.2, tint);
    return vec4(mix(tint, photo * 1.7, mapped ? 0.36 * smoothstep(0.02, 0.30, length(photo)) : 0.0), mass);
  }
`;

export const cosmicCliffs = /* glsl */ `
  vec4 density(vec3 p) {
    float coarse = noise(p * vec3(7.0, 8.0, 6.0));
    float fine = noise(p * vec3(35.0, 29.0, 31.0));
    float height = -0.16 + 0.13 * sin(p.x * 8.0) + 0.14 * sin(p.x * 16.0 + p.z * 2.9)
      + 0.20 * (coarse - 0.5) - 0.22 * p.z * p.z;
    float delta = p.y - height;
    float front = exp(-abs(delta) * (15.0 + 11.0 * fine));
    float wall = exp(-abs(p.z + 0.06 + 0.32 * p.x * p.x) * 4.9);
    float envelope = 1.0 - smoothstep(0.62, 0.99, length(p * vec3(1.0, 1.15, 1.18)));
    float dust = (1.0 - smoothstep(-0.52, 0.06, delta)) * (0.24 + 3.1 * smoothstep(0.20, 0.78, coarse));
    float gas = front * (1.0 + fine * 3.5);
    vec3 color = mix(vec3(0.67, 0.24, 0.09), vec3(1.0, 0.72, 0.41), front);
    color = mix(color, vec3(0.25, 0.53, 0.76), smoothstep(-0.015, 0.23, delta));
    vec3 photo = observe(0.5 + p.xy * vec2(0.49, 0.57), 0.25, color);
    float facing = abs(normalize(localEye).z);
    return vec4(mix(color, photo * 1.45, mapped ? 0.50 * facing : 0.0), (dust + gas) * wall * envelope);
  }
`;

export const crescentShell = /* glsl */ `
  vec4 density(vec3 p) {
    vec3 q = vec3(p.x * 1.47, (p.y - 0.06 * p.x) * 1.00, p.z * 1.51);
    float coarse = noise(p * 12.0);
    float knots = noise(p * vec3(31.0, 29.0, 32.0));
    float r = length(q);
    float ripple = sin(q.y * 22.0 + q.x * 8.0) * 0.022 + (coarse - 0.5) * 0.09;
    float outer = (r - 0.81 - ripple) / 0.039;
    float inner = (r - 0.71 - ripple * 1.8) / 0.066;
    float oxygen = exp(-outer * outer) * (0.8 + 2.0 * knots);
    float hydrogen = exp(-inner * inner) * (0.25 + 4.0 * smoothstep(0.28, 0.72, coarse * 0.55 + knots * 0.45));
    float side = 0.32 + 0.68 * smoothstep(-0.60, 0.61, -q.x + 0.32 * q.y);
    float mass = (oxygen + hydrogen) * side;
    vec3 tint = (oxygen * vec3(0.22, 0.72, 0.90) + hydrogen * vec3(0.93, 0.23, 0.18)) / max(oxygen + hydrogen, 0.001);
    vec3 photo = observe(0.5 + p.xy * vec2(0.47, 0.42), 0.27, tint);
    return vec4(mix(tint, photo * 1.36, mapped ? 0.35 * smoothstep(0.04, 0.40, length(photo)) : 0.0), mass);
  }
`;
