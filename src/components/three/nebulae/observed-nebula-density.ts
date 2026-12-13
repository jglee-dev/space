const projectedColor = /* glsl */ `
  vec3 observedColor(vec3 p, vec3 tint, float weight) {
    vec2 uv = 0.5 + p.xy * vec2(0.47, 0.46);
    vec3 photo = observe(uv, 0.28, tint);
    float face = abs(normalize(localEye).z);
    return mix(tint, photo * 1.55, mapped ? weight * face * smoothstep(0.03, 0.35, length(photo)) : 0.0);
  }
`;

export const stellarNurseryWallDensity =
  projectedColor +
  /* glsl */ `
  vec4 density(vec3 p) {
    float large = noise(p * vec3(6.0, 7.0, 6.0));
    float fine = noise(p * 30.0);
    float height = -0.22 + 0.26 * sin(p.x * 4.2 + p.z * 4.0)
      + 0.15 * sin(p.x * 13.0 - p.z * 4.0) + 0.29 * (large - 0.47);
    float below = p.y - height;
    float wall = exp(-abs(below) * 22.0) * (0.58 + 4.2 * fine);
    float dust = (1.0 - smoothstep(-0.40, 0.02, below)) * (0.39 + 2.7 * large);
    float strands = exp(-abs(p.z + 0.16 * cos(p.x * 5.0)) * 4.6);
    float fade = 1.0 - smoothstep(0.61, 0.99, length(p * vec3(1.0, 1.0, 1.18)));
    vec3 tint = mix(vec3(0.62, 0.24, 0.11), vec3(1.0, 0.74, 0.41), exp(-abs(below) * 16.0));
    return vec4(observedColor(p, tint, 0.66), (dust + wall) * strands * fade);
  }
`;

export const novaBubbleDensity =
  projectedColor +
  /* glsl */ `
  vec4 density(vec3 p) {
    float r = length(p * vec3(1.0, 1.06, 1.02));
    float knots = noise(p * 29.0);
    float wave = noise(p * 11.0) - 0.5;
    float outer = (r - 0.75 - wave * 0.046) / 0.021;
    float inner = (r - 0.64 - wave * 0.088) / 0.086;
    float shock = exp(-outer * outer) * (1.7 + 3.2 * knots);
    float plasma = exp(-inner * inner) * (0.18 + 1.25 * knots) * (0.27 + 0.73 * smoothstep(-0.49, 0.43, p.y + p.z * 0.37));
    vec3 tint = (shock * vec3(1.0, 0.25, 0.30) + plasma * vec3(0.39, 0.47, 0.92)) / max(shock + plasma, 0.001);
    return vec4(observedColor(p, tint, 0.50), shock + plasma);
  }
`;

export const collimatedProtostarDensity =
  projectedColor +
  /* glsl */ `
  vec4 density(vec3 p) {
    float axial = abs(p.y);
    vec2 offset = p.xz - vec2(0.014 * sin(p.y * 11.0), 0.035 * p.y);
    float r = length(offset);
    float knots = pow(0.5 + 0.5 * cos(axial * 49.0 - motion * 5.0), 5.0);
    float beam = exp(-r * r / (0.0005 + axial * 0.0015)) * (0.65 + knots * 5.4);
    float bow = exp(-pow((r - axial * 0.105) / 0.031, 2.0)) * pow(0.5 + 0.5 * cos(axial * 26.0 + r * r * 40.0 - motion * 5.0), 5.0);
    float disk = exp(-abs(p.y) * 46.0 - r * 12.0) * (1.4 + 2.2 * noise(p * 35.0));
    float fade = 1.0 - smoothstep(0.75, 0.99, length(p));
    vec3 tint = mix(vec3(0.55, 0.58, 0.95), vec3(1.0, 0.61, 0.34), smoothstep(0.10, 0.65, axial));
    return vec4(observedColor(p, tint, 0.55), (beam + bow * 2.2 + disk) * fade);
  }
`;
