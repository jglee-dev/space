export const debrisDiskDensity = /* glsl */ `
  vec4 density(vec3 p) {
    float r = length(p.xz);
    float grain = noise(p * 28.0);
    float outer = 1.0 - smoothstep(0.62, 1.0, r);
    float inner = smoothstep(0.035, 0.25, r);
    float mainDisk = exp(-abs(p.y) / (0.013 + 0.024 * r)) * outer * inner;
    float secondary = exp(-abs(p.y - 0.092 * p.x) / (0.022 + 0.037 * r)) * outer * inner;
    float y = p.y;
    vec2 tailAxis = vec2(0.29 + 0.40 * sqrt(max(0.0, y)) + 0.052 * sin(y * 10.0), -0.10 - 0.36 * y);
    float tailRadius = length((p.xz - tailAxis) / vec2(0.095, 0.17));
    float tail = exp(-tailRadius * tailRadius) * smoothstep(-0.01, 0.13, y) * (1.0 - smoothstep(0.48, 0.68, y));
    vec2 uv = vec2(0.507, 0.448) + p.xy * vec2(0.50, 0.72);
    vec3 image = observe(uv, 0.4, vec3(0.0));
    // The dark coronagraph and the star icon are not features of the dust disk.
    float masked = smoothstep(0.09, 0.14, length((uv - vec2(0.507, 0.448)) * vec2(1.0, 0.63)));
    float signal = max(image.r, max(image.g, image.b));
    float warm = mainDisk * (2.7 + 4.2 * grain);
    float cool = secondary * (0.62 + 1.9 * grain) + tail * (0.95 + 4.1 * grain + 4.0 * signal * masked);
    float total = warm + cool;
    vec3 color = (warm * vec3(1.0, 0.32, 0.11) + cool * vec3(0.38, 0.67, 0.89)) / max(total, 0.0001);
    return vec4(mix(color, image * 1.32, 0.58 * masked * smoothstep(0.015, 0.42, signal)), total);
  }
`;

export const butterflyDensity = /* glsl */ `
  vec4 density(vec3 p) {
    vec3 q = vec3(p.x - 0.43 * p.y, p.y + 0.05 * p.z, p.z - 0.14 * p.y);
    float h = abs(q.y);
    float fine = noise(q * 32.0);
    float coarse = noise(q * 11.0);
    float width = 0.075 + 0.57 * pow(h, 0.73);
    vec2 section = vec2(q.x - 0.09 * h * h, q.z * (1.14 + 0.15 * h));
    float angle = atan(section.y, section.x + 0.0001);
    float sectionRadius = length(section) / width;
    float folds = 0.09 * sin(5.0 * angle + h * 11.0) + 0.07 * sin(9.0 * angle - q.y * 14.0);
    float rimOffset = (sectionRadius - 0.83 + folds + 0.23 * (coarse - 0.5)) / 0.18;
    float rim = exp(-rimOffset * rimOffset);
    float grooves = 0.5 + 0.5 * sin(12.0 * angle + h * 17.0 + coarse * 7.0);
    float web = 0.28 + 0.72 * grooves * grooves;
    float knots = smoothstep(0.40, 0.82, fine + 0.20 * noise(q * 53.0));
    float envelope = smoothstep(0.018, 0.17, h) * (1.0 - smoothstep(0.76, 1.01, h));
    float dustLane = exp(-abs(q.y + q.x * 0.17) / 0.033) * (1.0 - smoothstep(0.065, 0.25, length(q.xz)));
    vec2 projected = observedPlane(p, p.z);
    vec3 base = mix(vec3(0.54, 0.13, 0.052), vec3(0.63, 0.63, 0.88), 1.0 - smoothstep(0.09, 0.56, h));
    vec3 image = observeVolume(p, vec2(0.525, 0.54) + projected * vec2(0.49, 0.48), 0.25, base);
    float signal = smoothstep(0.014, 0.56, max(image.r, max(image.g, image.b)));
    float imageWeight = mapped ? 0.76 * (1.0 - 0.70 * smoothstep(0.12, 0.64, abs(p.z))) : 0.0;
    vec3 filaments = mix(base * 0.63, mix(vec3(1.0, 0.35, 0.13), vec3(0.66, 0.76, 1.0), 1.0 - smoothstep(0.25, 0.69, h)), knots);
    float original = envelope * (rim * (1.5 + 15.0 * web * knots) + 0.67 * exp(-sectionRadius * sectionRadius) * coarse);
    float photoGas = original * (0.34 + 1.8 * signal);

    // Wrap filament detail around the lobes, so side and polar views still
    // resolve thin folds, wisps and the dark waist as separate structures.
    vec2 sideUV = vec2(0.525, 0.54) + vec2(q.z * 1.32 + 0.44 * q.y, q.y) * vec2(0.49, 0.48);
    vec3 sideImage = observeVolume(p, sideUV, 1.0, filaments);
    float sideSignal = smoothstep(0.045, 0.64, max(sideImage.r, max(sideImage.g, sideImage.b)));
    float twist = angle + q.y * 1.7 + 0.14 * sin(h * 24.0 + 6.0 * angle);
    float threads = pow(0.5 + 0.5 * sin(18.0 * twist + coarse * 8.0), 4.0);
    float ribbons = pow(0.5 + 0.5 * sin(44.0 * h - 5.0 * angle + fine * 4.2), 5.0);
    float shell = exp(-0.76 * rimOffset * rimOffset);
    float innerOffset = (sectionRadius - 0.61 - 0.69 * folds + 0.11 * (coarse - 0.5)) / 0.085;
    float innerShell = exp(-innerOffset * innerOffset);
    float shellGas = envelope * ((0.55 + 13.0 * threads * knots + 3.4 * ribbons * fine) * shell +
      (0.15 + 6.6 * ribbons * knots) * innerShell);
    shellGas *= mapped ? 0.60 + 1.28 * sideSignal : 1.0;
    vec3 lateral = mix(filaments * 0.78, sideImage * 1.59, mapped ? 0.62 * smoothstep(0.04, 0.53, sideSignal) : 0.0);
    lateral = mix(lateral, vec3(0.90, 0.86, 1.0), ribbons * knots * 0.42);
    float waistRadius = length(vec2(q.x, q.z * 1.1));
    float waist = exp(-abs(q.y + q.x * 0.17) / 0.043) * exp(-30.0 * abs(waistRadius - 0.16));
    vec3 face = mix(filaments, image * 1.57, 0.76);
    vec3 color = mix(lateral, face, imageWeight);
    float gas = mix(shellGas + 0.62 * waist * coarse, photoGas, imageWeight);
    return vec4(mix(color, vec3(0.030, 0.015, 0.013), dustLane), gas + dustLane * 10.0);
  }
`;

export const velaWindDensity = /* glsl */ `
  vec4 density(vec3 p) {
    vec3 direction = normalize(vec3(0.76, 0.58, 0.29));
    float axial = dot(p, direction);
    vec3 side = vec3(-direction.y, direction.x, 0.0);
    vec3 height = normalize(cross(direction, side));
    vec2 plane = vec2(dot(p, side), dot(p, height));
    float rad = length(plane);
    float ripple = noise(p * 28.0);
    float arcRadius = 0.22 + 0.05 * sin(atan(plane.y, plane.x + 0.0001));
    float bows = exp(-pow(abs(rad - arcRadius) / 0.044, 2.0)) * exp(-pow(abs(axial - 0.13) / 0.075, 2.0))
      + 0.79 * exp(-pow(abs(rad - 0.34) / 0.053, 2.0)) * exp(-pow(abs(axial - 0.27) / 0.088, 2.0));
    float jetPhase = axial * 13.0 - motion * 5.0;
    vec2 axis = (0.018 + 0.126 * max(axial, 0.0)) * vec2(sin(jetPhase), cos(jetPhase));
    float jet = exp(-pow(length(plane - axis) / (0.033 + 0.037 * max(axial, 0.0)), 2.0))
      * smoothstep(0.04, 0.12, axial) * (1.0 - smoothstep(0.65, 0.95, axial));
    float knots = pow(0.5 + 0.5 * cos(jetPhase * 2.0), 3.0);
    float wind = exp(-dot(p * vec3(2.9, 2.2, 3.3), p * vec3(2.9, 2.2, 3.3))) * (0.25 + 0.75 * ripple);
    vec3 base = mix(vec3(0.035, 0.24, 0.62), vec3(0.53, 0.84, 1.0), clamp(bows + jet, 0.0, 0.93));
    vec3 image = observe(vec2(0.373, 0.486) + p.xy * vec2(0.38, 0.42), 0.7, base);
    float signal = max(image.b, image.g);
    float gas = bows * (5.0 + signal * 11.0) + jet * (4.2 + knots * 8.2) + wind * 2.2;
    return vec4(mix(base, image * 1.32, 0.45), gas);
  }
`;

export const crabPulsarWindDensity = /* glsl */ `
  float windBell(float value) {
    return exp(-value * value);
  }

  vec4 density(vec3 p) {
    // The approaching jet points down and left in the reference X-ray view.
    vec3 axis = normalize(vec3(-0.43, -0.66, 0.62));
    vec3 sideways = normalize(vec3(-axis.y, axis.x, 0.0));
    vec3 alongRing = cross(axis, sideways);
    float height = dot(p, axis);
    vec2 plane = vec2(dot(p, sideways), dot(p, alongRing));
    float radius = length(plane);
    float angle = atan(plane.y, plane.x + 0.00001);
    float knots = noise(p * 23.0);
    float ripple = 0.012 * sin(4.0 * angle + radius * 24.0);
    float warp = height - 0.030 * sin(2.0 * angle + radius * 7.0);
    float inner = windBell((radius - 0.26 - ripple) / 0.030) * windBell(warp / 0.065);
    float outer = windBell((radius - 0.51 + ripple) / 0.062) * windBell(warp / 0.109);
    float pulse = 0.5 + 0.5 * cos(radius * 33.0 - motion * 5.0 + 1.8 * sin(angle * 2.0));
    float wisps = windBell((radius - 0.40) / 0.23) * windBell(warp / 0.15)
      * pow(pulse, 6.0) * (0.24 + 0.76 * knots);
    float nearSide = 0.55 + 0.45 * smoothstep(-0.6, 0.35, p.z);
    float ring = nearSide * (inner * (2.2 + 3.3 * knots) + outer * (2.1 + 2.1 * knots) + wisps * 1.7);

    float axial = abs(height);
    float bend = sin(10.0 * axial) * axial * axial;
    vec2 jetCenter = vec2(0.11 * bend, -0.06 * bend) * sign(height);
    float jet = windBell(length(plane - jetCenter) / (0.023 + 0.095 * axial))
      * smoothstep(0.055, 0.15, axial) * (1.0 - smoothstep(0.52, 0.88, axial));
    jet *= height > 0.0 ? 1.0 : 0.25;
    jet *= 0.66 + 0.34 * cos(28.0 * axial - motion * 5.0);

    vec2 uv = vec2(0.498, 0.487) + observedPlane(p, p.z) * 0.24;
    vec3 image = observe(uv, 0.25, vec3(0.36, 0.08, 0.60));
    float photoGlow = max(image.r, image.b);
    vec3 atmosphere = p * vec3(1.25, 1.15, 2.1);
    float haze = exp(-dot(atmosphere, atmosphere) * 3.7) * (0.14 + 0.73 * photoGlow);
    float edge = 1.0 - smoothstep(0.72, 0.99, length(p));
    vec3 tint = mix(vec3(0.24, 0.049, 0.43), vec3(0.77, 0.52, 1.0), clamp(0.34 * ring + 0.8 * jet, 0.0, 1.0));
    vec3 color = mix(tint, image * vec3(1.02, 0.88, 1.12), 0.24);
    float highlighted = (selectedWindRings ? ring * 1.55 : 0.0) + (selectedPolarJets ? jet * 13.0 : 0.0);
    color = mix(color, selectedPolarJets ? vec3(0.48, 0.77, 1.0) : vec3(0.91, 0.61, 1.0), 0.72 * smoothstep(0.02, 1.8, highlighted));
    return vec4(color, edge * (ring + jet * 9.0 + haze * (0.8 + knots) + highlighted));
  }
`;
