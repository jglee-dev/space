export const galaxyMergerDensity = /* glsl */ `
  vec2 component(vec3 p, float tilt, float phase) {
    vec3 q = vec3(p.x, p.y * cos(tilt) - p.z * sin(tilt), p.y * sin(tilt) + p.z * cos(tilt));
    float r = length(q.xy * vec2(1.0, 1.35));
    float angle = atan(q.y, q.x);
    float core = exp(-dot(q * vec3(1.0, 1.15, 1.5), q) * 94.0);
    float spiral = pow(0.5 + 0.5 * cos(2.0 * angle - 5.0 * log(r + 0.09) + phase), 3.0);
    float disk = exp(-abs(q.z) * 12.0 - r * 4.8) * (0.31 + spiral);
    return vec2(core, disk * (0.4 + 1.5 * noise(q * 32.0)));
  }
  vec4 density(vec3 p) {
    vec2 a = component(p - vec3(-0.21, -0.06, 0.04), 0.39, 0.1);
    vec2 b = component(p - vec3(0.28, 0.12, -0.09), -0.54, 2.1);
    float displacedY = p.y - 0.28 * sin(p.x * 4.3);
    float tail = exp(-17.0 * abs(displacedY) - 8.0 * abs(p.z + 0.12 * sin(p.x * 5.0)))
      * (0.26 + 1.25 * noise(p * 24.0)) * 0.42;
    float haze = (1.0 - smoothstep(0.52, 0.98, length(p)));
    float knots = pow(noise(p * vec3(34.0, 37.0, 27.0)), 2.0);
    float mass = (a.x * 7.3 + b.x * 6.2 + (a.y * 3.0 + b.y * 2.7 + tail) * (0.70 + knots * 1.6)) * haze;
    vec3 color = mix(vec3(0.75, 0.51, 0.38), vec3(0.44, 0.56, 0.91), smoothstep(-0.35, 0.42, p.x));
    color = mix(color, vec3(1.0, 0.88, 0.71), smoothstep(0.06, 0.68, a.x + b.x));
    vec3 photo = observeVolume(p, 0.5 + observedPlane(p, p.z) * vec2(0.47, 0.57), 0.60, color);
    return vec4(mix(color, photo * 1.55, mapped ? 0.52 : 0.0), mass);
  }
`;

export const tidalPairDensity = /* glsl */ `
  vec4 density(vec3 p) {
    // The two galaxies occupy separate depths. The Penguin's disk bends into a broad arc.
    vec3 egg = (p - vec3(-0.47, -0.20, 0.21)) * vec3(1.6, 0.9, 1.15);
    float eggRadius = length(egg);
    float companion = 5.2 * exp(-125.0 * eggRadius * eggRadius) + 1.5 * exp(-21.0 * eggRadius * eggRadius);
    vec3 core = (p - vec3(0.06, 0.36, -0.04)) * vec3(1.1, 1.6, 1.3);
    float nucleus = exp(-52.0 * dot(core, core));

    float curvedAxis = 0.28 - 0.72 * ((p.y - 0.02) * (p.y - 0.02)) + 0.14 * p.y;
    float diskEnd = smoothstep(-0.61, -0.49, p.y) * (1.0 - smoothstep(0.36, 0.50, p.y));
    float radialOffset = p.x - curvedAxis;
    float diskDepth = -0.19 + 0.55 * p.y + 0.46 * radialOffset + 0.13 * sin(p.y * 6.5);
    float grain = noise(p * vec3(35.0, 31.0, 36.0));
    float verticalOffset = p.z - diskDepth;
    float disk = exp(-28.0 * radialOffset * radialOffset - 43.0 * verticalOffset * verticalOffset) * diskEnd;
    float streamOffset = verticalOffset - 0.13 * sin(p.y * 7.5 - 0.4);
    float stream = exp(-87.0 * radialOffset * radialOffset - 95.0 * streamOffset * streamOffset) * diskEnd;
    float knots = smoothstep(0.38, 0.78, grain);
    vec3 hook = p - vec3(-0.10, 0.35, 0.12);
    hook.y += hook.x * 0.19;
    float tip = exp(-dot(hook * vec3(3.9, 13.0, 8.1), hook * vec3(3.9, 13.0, 8.1)));
    float halo = exp(-4.8 * dot(p.xy * vec2(1.15, 0.84), p.xy * vec2(1.15, 0.84)) - 24.0 * p.z * p.z);
    float mass = companion + 4.2 * nucleus + 2.8 * disk * (0.34 + grain) + 1.9 * stream * (0.31 + knots) + 1.9 * tip + 0.4 * halo;

    vec2 uv = vec2(0.427, 0.460) + observedPlane(p, p.z) * vec2(0.49, 0.35);
    vec3 color = mix(vec3(0.28, 0.38, 0.70), vec3(0.97, 0.56, 0.30), smoothstep(0.04, 0.75, disk * (0.48 + grain) + tip + nucleus));
    color = mix(color, vec3(0.79, 0.86, 1.0), smoothstep(0.25, 3.3, companion));
    vec3 photo = observe(uv, 1.05, color);
    // Anchor the photo to the disk and companion in object space, including from behind.
    float imageWeight = mapped ? clamp(max(disk * 0.94, max(nucleus, max(tip, companion * 0.35))), 0.0, 0.9) : 0.0;
    float signal = smoothstep(0.009, 0.27, max(photo.r, max(photo.g, photo.b)));
    return vec4(mix(color, photo * 1.44, imageWeight), mass * mix(1.0, 0.30 + 1.45 * signal, imageWeight));
  }
`;

export const bridgedRingPairDensity = /* glsl */ `
  vec4 density(vec3 p) {
    vec3 companion = (p - vec3(-0.48, -0.03, 0.09)) * vec3(3.5, 4.2, 3.4);
    float bulge = exp(-dot(companion, companion));
    vec3 q = p - vec3(0.32, 0.08, -0.06);
    vec2 plane = vec2(q.x + 0.22 * q.y, q.y);
    float angle = atan(plane.y, plane.x + 0.0001);
    float ringRadius = 0.32 + 0.055 * cos(angle - 0.4) + 0.035 * sin(2.0 * angle);
    float ringWidth = (length(plane) - ringRadius) / 0.065;
    float warp = (q.z - 0.26 * q.y - 0.14 * q.x) / 0.12;
    float knots = smoothstep(0.32, 0.78, noise(p * 49.0));
    float ring = exp(-ringWidth * ringWidth - warp * warp) * (0.65 + 4.8 * knots);
    float nucleus = 4.0 * exp(-74.0 * dot(q, q));
    vec2 stream = p.yz - vec2(0.08 + 0.16 * sin(3.0 * p.x), 0.04 - 0.23 * p.x);
    float bridge = exp(-dot(stream, stream) * 76.0 - 6.0 * p.x * p.x) * (0.26 + 1.05 * noise(p * 28.0));
    float gas = ring + nucleus + 4.0 * bulge + bridge;
    vec3 warm = mix(vec3(0.49, 0.16, 0.29), vec3(0.97, 0.43, 0.24), knots);
    vec3 cool = vec3(0.47, 0.59, 0.93);
    vec3 base = (warm * ring + cool * (4.0 * bulge + bridge) + vec3(1.0, 0.78, 0.61) * nucleus) / max(gas, 0.0001);
    vec2 uv = vec2(0.49, 0.49) + observedPlane(p, p.z) * vec2(0.29, 0.70);
    vec3 image = observeVolume(p, uv, 0.9, base);
    float signal = smoothstep(0.02, 0.45, max(image.r, max(image.g, image.b)));
    float tapered = 1.0 - smoothstep(0.72, 0.99, length(p));
    return vec4(mix(base, image * 1.5, mapped ? 0.54 : 0.0), gas * tapered * (mapped ? 0.65 + 0.72 * signal : 1.0));
  }
`;

export const tidalTailPairDensity = /* glsl */ `
  float stream(vec3 p, float side) {
    float progress = clamp(side * p.y / 0.83, 0.0, 1.0);
    vec2 offset = p.xz - vec2(side * (-0.1 - 0.37 * sin(progress * 2.3)), side * (0.09 + 0.38 * progress * progress));
    float ribbon = exp(-dot(offset / vec2(0.062 + 0.025 * progress, 0.073), offset / vec2(0.062 + 0.025 * progress, 0.073)));
    return ribbon * smoothstep(-0.10, 0.17, p.y * side) * (1.0 - smoothstep(0.62, 0.90, p.y * side));
  }

  vec4 density(vec3 p) {
    vec3 a = (p - vec3(-0.08, 0.13, -0.10)) * vec3(4.8, 3.2, 4.3);
    vec3 b = (p - vec3(0.11, -0.11, 0.12)) * vec3(3.8, 5.2, 4.4);
    float grains = noise(p * 40.0);
    float bulges = exp(-dot(a, a)) + exp(-dot(b, b));
    float nuclei = exp(-dot(a, a) * 7.1) + exp(-dot(b, b) * 7.8);
    float knots = bulges * smoothstep(0.43, 0.8, grains) * 5.0;
    float debris = 0.24 + 2.1 * noise(p * 26.0);
    float upper = stream(p, 1.0) * debris;
    float lower = stream(p, -1.0) * debris;
    float tails = upper + lower;
    float highlight = selectedStructure == 1 ? upper : selectedStructure == 2 ? lower : 0.0;
    float gas = 3.1 * bulges + 6.5 * nuclei + knots + tails;
    vec3 base = (bulges * vec3(1.9, 1.49, 2.6) + nuclei * vec3(6.5, 4.2, 3.2) + knots * vec3(1.0, 0.28, 0.51) + tails * vec3(0.31, 0.49, 0.85)) / max(gas, 0.001);
    vec2 uv = vec2(0.50, 0.53) + observedPlane(p, p.z) * vec2(0.34, 0.45);
    vec3 image = observeVolume(p, uv, 1.6, base);
    float trim = 1.0 - smoothstep(0.80, 0.995, length(p));
    vec3 color = mix(mix(base, image * 1.5, mapped ? 0.38 : 0.0), vec3(0.47, 0.80, 1.0), 0.76 * smoothstep(0.01, 0.8, highlight));
    return vec4(color, (gas + highlight * 2.8) * trim);
  }
`;
