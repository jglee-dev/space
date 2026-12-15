export const starFormingCavityDensity = /* glsl */ `
  vec4 density(vec3 p) {
    float grain = noise(p * vec3(20.0, 24.0, 20.0));
    // The bright left/bottom wall and the fainter right ridge straddle an open cavity.
    vec3 cavity = (p - vec3(-0.10, 0.06, 0.06)) * vec3(1.15, 0.92, 1.45);
    cavity.x += 0.22 * cavity.y + 0.25 * cavity.z;
    cavity.y += 0.19 * cavity.z;
    cavity.z += 0.15 * sin(cavity.x * 5.0 - cavity.y * 2.1);
    float radius = length(cavity);
    float ridgeRadius = 0.64 + 0.16 * (noise(p * 5.8) - 0.5) + 0.09 * grain;
    float openWall = smoothstep(0.24, 0.61, noise(cavity * vec3(5.3, 4.1, 4.8)));
    float ridge = exp(-18.0 * abs(radius - ridgeRadius)) * (0.22 + 0.78 * openWall);
    float outerRidge = exp(-31.0 * abs(radius - ridgeRadius - 0.13)) * smoothstep(0.44, 0.72, grain);
    float innerGas = exp(-5.3 * radius * radius);
    float leftWall = 1.0 - 0.50 * smoothstep(-0.06, 0.52, p.x + 0.28 * p.y);
    float wings = (1.0 - smoothstep(0.58, 1.0, length(p * vec3(0.97, 0.94, 1.28))));
    float mass = wings * (leftWall * ridge * (2.1 + grain * 4.6) + innerGas * 0.92 + 2.2 * outerRidge + 0.22 * grain);
    vec3 gas = mix(vec3(0.19, 0.21, 0.56), vec3(0.50, 0.12, 0.32), smoothstep(-0.37, 0.38, p.x + p.y * 0.50));
    vec3 dust = mix(gas, vec3(0.93, 0.43, 0.16), clamp(ridge * (0.48 + 0.67 * grain), 0.0, 1.0));
    vec2 uv = vec2(0.48, 0.53) + observedPlane(p, p.z) * vec2(0.41, 0.62);
    uv += smoothstep(0.04, 0.64, abs(p.z)) * (vec2(grain, openWall) - 0.5) * 0.14;
    vec3 photo = observe(uv, 1.15 + 1.9 * abs(p.z), dust);
    vec2 edge = min(uv, 1.0 - uv);
    float imageWeight = mapped ? smoothstep(0.0, 0.09, min(edge.x, edge.y)) * (0.8 - 0.52 * smoothstep(0.13, 0.61, abs(p.z))) : 0.0;
    float signal = smoothstep(0.018, 0.45, max(photo.r, max(photo.g, photo.b)));
    return vec4(mix(dust, photo * 1.45, imageWeight), mass * mix(1.0, 0.32 + 1.43 * signal, imageWeight));
  }
`;

export const embeddedStellarNurseryDensity = /* glsl */ `
  vec3 cloudPhoto(vec2 uv, float bias, vec3 fallback) {
    vec2 center = vec2(0.452, 0.662);
    vec2 offset = (uv - center) * vec2(0.85, 1.0);
    float radius = length(offset);
    vec3 photo = observe(uv, bias, fallback);
    if (!mapped || radius < 0.028) return photo;

    // Blend across the six long diffraction spikes without erasing the compact source.
    vec2 direction = offset / radius;
    float distanceToRay = min(abs(direction.y), min(abs(dot(direction, vec2(0.89, 0.46))), abs(dot(direction, vec2(-0.88, 0.47)))));
    float spike = 1.0 - smoothstep(0.075, 0.25, distanceToRay);
    if (spike < 0.015) return photo;
    vec2 tangent = vec2(-offset.y / 0.85, offset.x) * 0.31;
    vec3 neighbors = 0.5 * (observe(uv + tangent, bias + 0.4, fallback) + observe(uv - tangent, bias + 0.4, fallback));
    return mix(photo, neighbors, spike * smoothstep(0.028, 0.085, radius));
  }

  vec4 density(vec3 p) {
    vec3 corePosition = vec3(-0.08, 0.29, 0.04);
    vec3 q = vec3(p.x + 0.17 * p.y, p.y, p.z);
    float layers = noise(q * vec3(9.0, 5.5, 9.0));
    float filaments = noise(q * vec3(29.0, 17.0, 26.0));
    float folds = smoothstep(0.24, 0.73, 0.73 * layers + 0.27 * filaments);
    // Dust folds fan around the embedded source on both sides of the observed field.
    float upperFold = p.z + 0.22 * p.x - 0.29 - 0.20 * sin(p.y * 5.6 + p.x * 2.2);
    float lowerFold = p.z - 0.20 * p.x + 0.28 + 0.15 * sin(p.x * 6.0 - p.y * 3.3);
    float depth = 0.8 * exp(-13.0 * upperFold * upperFold) * smoothstep(-0.58, 0.33, p.y)
      + 0.8 * exp(-11.0 * lowerFold * lowerFold) * (1.0 - 0.74 * smoothstep(0.15, 0.76, p.y))
      + 0.25 * exp(-3.1 * p.z * p.z);
    float coreRange = length(p - corePosition);
    float core = exp(-30.0 * coreRange);
    float heat = exp(-4.1 * coreRange);
    float envelope = 1.0 - smoothstep(0.56, 1.0, length(p * vec3(0.94, 0.94, 1.08)));
    float warm = smoothstep(0.16, 0.69, heat + 0.26 * layers + 0.14 * p.y);
    vec3 dust = mix(vec3(0.12, 0.24, 0.57), vec3(0.95, 0.46, 0.22), warm);
    dust = mix(dust, vec3(1.0, 0.94, 0.76), smoothstep(0.04, 0.46, core));
    vec2 uv = vec2(0.49, 0.51) + observedPlane(p, p.z) * vec2(0.53, 0.47);
    uv += smoothstep(0.10, 0.75, abs(p.z)) * (vec2(layers, filaments) - 0.5) * 0.19;
    vec3 photo = cloudPhoto(uv, 1.6 + 2.4 * abs(p.z), dust);
    vec2 edge = min(uv, 1.0 - uv);
    float imageWeight = mapped ? smoothstep(0.0, 0.10, min(edge.x, edge.y)) * (0.82 - 0.49 * smoothstep(0.16, 0.68, abs(p.z))) : 0.0;
    float signal = smoothstep(0.014, 0.46, max(photo.r, max(photo.g, photo.b)));
    float mass = depth * (0.18 + 3.6 * folds) * mix(1.0, 0.31 + 1.58 * signal, imageWeight);
    vec3 color = mix(dust, photo * 1.42, imageWeight);
    return vec4(color, envelope * (mass + 21.0 * core));
  }
`;

export const stellarNurseryOutflowsDensity = /* glsl */ `
  float bowFlow(vec3 p, vec3 origin, vec3 axis) {
    vec3 q = p - origin;
    float along = dot(q, axis);
    float offAxis = length(q - along * axis);
    float bowDepth = along - 0.51 + 2.8 * offAxis * offAxis;
    float bow = exp(-90.0 * bowDepth * bowDepth - 19.0 * offAxis * offAxis);
    float jet = exp(-155.0 * offAxis * offAxis) * smoothstep(0.02, 0.12, along) * (1.0 - smoothstep(0.35, 0.57, along));
    return 2.2 * bow + 1.5 * jet;
  }

  vec4 density(vec3 p) {
    float turbulence = noise(p * vec3(7.0, 5.0, 7.0));
    float wisps = noise(p * vec3(24.0, 18.0, 23.0));
    vec3 shifted = vec3(p.x + 0.16 * sin(5.0 * p.y + 2.0 * p.z), p.y, p.z + 0.11 * sin(p.x * 6.0));
    float hollow = smoothstep(0.16, 0.53, length((shifted - vec3(0.16, -0.27, 0.09)) * vec3(1.4, 1.15, 1.25)));
    float dust = hollow * smoothstep(0.21, 0.72, turbulence) * (0.72 + wisps * 2.3);
    float jets = bowFlow(p, vec3(-0.16, -0.04, 0.11), normalize(vec3(-0.34, 0.88, 0.27)));
    jets += 0.63 * bowFlow(p, vec3(0.32, 0.40, -0.14), normalize(vec3(0.31, -0.9, 0.32)));
    float gas = dust + jets;
    vec3 cloud = mix(vec3(0.21, 0.29, 0.55), vec3(0.61, 0.30, 0.21), smoothstep(-0.55, 0.45, p.x + p.z));
    vec3 base = (cloud * dust + vec3(1.0, 0.54, 0.24) * jets) / max(gas, 0.0001);
    vec2 uv = 0.5 + observedPlane(p, p.z) * vec2(0.47, 0.55);
    vec3 image = observeVolume(p, uv, 1.9, base);
    float mask = 1.0 - smoothstep(0.57, 1.0, length(p * vec3(0.99, 0.94, 1.18)));
    vec3 color = mix(base, min(image * 1.35, vec3(0.80)), mapped ? 0.65 - 0.29 * smoothstep(0.15, 0.7, abs(p.z)) : 0.0);
    return vec4(color, gas * mask);
  }
`;

export const tiltedNebulaRingsDensity = /* glsl */ `
  vec4 density(vec3 p) {
    vec3 axis = normalize(vec3(0.52, 0.64, 0.56));
    float height = dot(p, axis);
    float radial = length(p - height * axis);
    float fine = noise(p * 39.0);
    float coarse = noise(p * 9.0);
    float offset = (radial - 0.53 - 0.055 * (coarse - 0.5)) / 0.095;
    float layers = (abs(height) - 0.31) / 0.097;
    float rings = exp(-offset * offset - layers * layers) * (1.4 + 5.1 * fine);
    float highlight = rings * (selectedStructure == 1 ? step(0.0, height) : selectedStructure == 2 ? step(height, 0.0) : 0.0);
    vec3 q = p * vec3(1.11, 1.00, 1.32);
    float shellR = (length(q) - 0.48 + 0.11 * coarse) / 0.13;
    float shell = exp(-shellR * shellR) * (0.25 + 2.3 * coarse);
    vec3 base = (rings * mix(vec3(0.43, 0.52, 0.9), vec3(1.0, 0.62, 0.31), fine) + shell * vec3(0.82, 0.19, 0.27)) / max(rings + shell, 0.001);
    vec3 image = observeVolume(p, 0.5 + 0.54 * observedPlane(p, p.z), 1.4, base);
    vec3 color = mix(mix(base, image * 1.42, mapped ? 0.60 : 0.0), vec3(0.51, 0.83, 1.0), 0.65 * smoothstep(0.02, 1.3, highlight));
    return vec4(color, (rings + shell + highlight * 1.6) * (1.0 - smoothstep(0.78, 0.99, length(p))));
  }
`;
