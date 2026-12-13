export const sombreroDensity = /* glsl */ `
  vec4 density(vec3 p) {
    float r = length(p.xz);
    float clumps = noise(p * vec3(23.0, 36.0, 26.0));
    float bulge = exp(-length(p * vec3(1.0, 1.58, 1.03)) * 8.9) * 5.7;
    float disk = exp(-abs(p.y) * 27.0 - r * 4.6) * 1.8;
    float edge = exp(-pow((r - 0.68 - (clumps - 0.5) * 0.055) / 0.086, 2.0) - abs(p.y) * 25.0);
    float lane = edge * (0.83 + clumps * 1.55);
    vec3 stars = mix(vec3(0.66, 0.58, 0.48), vec3(1.0, 0.87, 0.67), smoothstep(0.03, 0.65, bulge));
    vec3 color = mix(stars, vec3(0.14, 0.080, 0.051), lane / max(0.17, lane + bulge + disk));
    vec3 photo = observe(0.5 + p.xy * vec2(0.43, 0.92), 0.1, color);
    float face = pow(abs(normalize(localEye).z), 4.0);
    float reference = 1.0 - smoothstep(0.32, 0.51, abs(p.y));
    return vec4(mix(color, photo * 1.52, mapped ? 0.57 * face * reference : 0.0),
      (bulge + disk + lane) * (1.0 - smoothstep(0.78, 0.99, length(p))));
  }
`;

export const tidalBridgeDensity = /* glsl */ `
  vec4 density(vec3 p) {
    vec3 a = p - vec3(0.30, -0.02, -0.03);
    vec3 b = p - vec3(-0.43, 0.20, 0.13);
    float radius = length(a.xy * vec2(1.0, 1.15));
    float angle = atan(a.y, a.x);
    float knots = noise(p * 29.0);
    float rim = (radius - 0.35 - 0.038 * sin(angle * 3.0)) / 0.054;
    float ring = exp(-rim * rim - 15.0 * abs(a.z + 0.14 * a.y)) * (1.2 + 3.9 * knots);
    float cores = 5.9 * exp(-dot(a, a) * 106.0) + 4.4 * exp(-dot(b, b) * 67.0);
    float bridge = exp(-abs(p.y - 0.13 - 0.13 * cos((p.x + 0.15) * 4.0)) * 20.0
      - abs(p.z - 0.07 - p.x * 0.23) * 10.0) * (1.0 - smoothstep(0.32, 0.72, abs(p.x))) * (0.65 + knots);
    vec3 tint = mix(vec3(0.73, 0.44, 0.39), vec3(1.0, 0.84, 0.65), smoothstep(0.08, 2.0, cores));
    vec3 photo = observe(0.5 + p.xy * vec2(0.47, 0.58), 0.25, tint);
    return vec4(mix(tint, photo * 1.55, mapped ? 0.55 * abs(normalize(localEye).z) : 0.0),
      (ring + cores + bridge) * (1.0 - smoothstep(0.70, 0.99, length(p))));
  }
`;

export const dustyPairDensity = /* glsl */ `
  float filament(vec3 p, vec3 axis, float phase) {
    float height = dot(p, axis);
    vec3 radial = p - axis * height;
    vec3 tangent = normalize(cross(axis, vec3(0.0, 0.0, 1.0)));
    vec3 bitangent = cross(axis, tangent);
    float angle = atan(dot(radial, bitangent), dot(radial, tangent));
    float radius = length(radial);
    float twist = angle * 4.0 + height * 14.0 + radius * 7.0 + phase;
    float lengthwise = 1.0 - smoothstep(0.42, 0.92, abs(height));
    float band = exp(-pow((radius - 0.21 - 0.10 * sin(height * 6.0 + phase)) / 0.24, 2.0));
    return pow(0.5 + 0.5 * cos(twist), 7.0) * band * lengthwise * smoothstep(0.035, 0.15, radius);
  }
  vec4 density(vec3 p) {
    vec3 a = p - vec3(-0.038, 0.017, 0.025);
    vec3 b = p - vec3(0.040, -0.018, -0.028);
    float cores = 14.0 * exp(-dot(a, a) * 520.0) + 11.0 * exp(-dot(b, b) * 580.0);
    float cloud = exp(-4.7 * length(p * vec3(0.92, 1.06, 1.19)));
    vec3 folded = p + 0.085 * vec3(noise(p * 10.0) - 0.5, noise(p * 11.0 + 9.0) - 0.5, noise(p * 9.0 + 17.0) - 0.5);
    float web = filament(folded, normalize(vec3(0.89, 0.25, 0.40)), 0.6)
      + filament(folded, normalize(vec3(-0.42, 0.81, 0.38)), 3.2)
      + 0.80 * filament(folded, normalize(vec3(0.27, 0.52, -0.76)), 5.1);
    float grain = noise(p * vec3(37.0, 42.0, 38.0));
    float dust = web * (0.65 + 2.6 * grain) * exp(-1.4 * length(p));
    float tidalY = p.y - 0.27 * sin(p.x * 4.2);
    float tail = exp(-15.0 * abs(tidalY) - 9.0 * abs(p.z + p.x * 0.33)) * smoothstep(0.18, 0.68, abs(p.x)) * (0.28 + 0.66 * grain);
    float halo = cloud * (0.45 + 0.85 * grain) + tail;
    float mass = cores + dust + halo;
    vec3 tint = (vec3(1.0, 0.84, 0.60) * cores + vec3(0.95, 0.39, 0.15) * dust
      + vec3(0.37, 0.46, 0.73) * halo) / max(mass, 0.001);
    vec3 photo = observe(vec2(0.505, 0.503) + p.xy * vec2(0.37, 0.31), 0.24, tint);
    float reference = pow(abs(normalize(localEye).z), 2.0) * (1.0 - smoothstep(0.52, 0.87, length(p.xy)));
    tint = mix(tint, photo * 2.15, mapped ? reference * 0.48 : 0.0);
    return vec4(tint, mass * (1.0 - smoothstep(0.67, 0.99, length(p))));
  }
`;
