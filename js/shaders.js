/**
 * SPECANCIENS Solar System v2 — Procedural GLSL ShaderMaterial Factories
 *
 * Aesthetic Contract — Option A (Restrained Optical Physics)
 *   - 80% obsidian/ivory minimalism (#000000 ink-black void, #f4f1ea ivory, deep shadows)
 *   - 20% optical light-temperature split: searing white-gold Sun
 *     (#ffffff -> #fff3cc -> #f59e38) vs. cool Rayleigh cyan/cobalt atmospheric
 *     rim scatter (#7dd3fc / #3b82f6) + razor-sharp cool-cyan/white anamorphic streak.
 *
 * Performance & Portability
 *   - Zero external texture downloads.
 *   - Zero sin()-hash artifacts (trig-free 3D hash noise + highp precision)
 *     so Mali/Adreno mobile GPUs never shimmer or band.
 *   - Seamless 3D object-space sampling (vLocalPos / vSphereDir) so sphere poles
 *     never pinch or seam.
 *   - All 7 planets share one unified compiled GLSL shader program.
 *
 * Exported API:
 *   1. createSunPhotosphereMaterial()
 *   2. createSunCoronaMaterial()
 *   3. createAnamorphicFlareMaterial()
 *   4. createProminenceMaterial()
 *   5. createPlanetMaterial(config)
 *   6. createRingMaterial(planetRadius, innerRadius, outerRadius)
 *   7. createVacantOrbitMaterial()
 *   8. createDustPlaneMaterial()
 *   9. createOrbitTrailMaterial(isVacant = false)
 *  10. createGalaxySkyMaterial()
 *  11. createCrispStarfieldMaterial()
 */

import * as THREE from '../vendor/three.module.min.js';

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Convert any color input (hex string, number, THREE.Color, [r,g,b]) into a
 * THREE.Vector3 holding LINEAR RGB values (safe across Three.js r170 ColorManagement).
 */
function toLinearVec3(input, fallbackHex) {
  const c = new THREE.Color();
  if (input instanceof THREE.Color) {
    c.copy(input);
  } else if (Array.isArray(input) && input.length >= 3) {
    c.setRGB(input[0], input[1], input[2], THREE.SRGBColorSpace);
  } else if (input !== undefined && input !== null) {
    c.set(input);
  } else {
    c.set(fallbackHex);
  }
  return new THREE.Vector3(c.r, c.g, c.b);
}

/**
 * Curated Option A planet archetype defaults (1..7).
 * All hex values are restrained, photographic, and calibrated to avoid cartoon saturation.
 */
const ARCHETYPE_DEFAULTS = {
  // 1 — President: Forged Lunar Rocky (clean silver-graphite cratered sphere)
  1: {
    baseColor: '#343840',
    midColor: '#7a808c',
    highColor: '#dcdfe6',
    rimColor: '#f5ead6',
    rimStrength: 0.85,
    bandScale: 1.0,
    noiseScale: 4.2,
    cloudSpeed: 0.0,
    spinSpeed: 0.055,
  },
  // 2 — Vice President: Shrouded Venus (matte burnt-amber, bronze, ochre & veiled champagne swirls)
  2: {
    baseColor: '#4c2612',
    midColor: '#9e5c2c',
    highColor: '#ebd0a8',
    rimColor: '#f5b96b',
    rimStrength: 0.92,
    bandScale: 3.2,
    noiseScale: 3.1,
    cloudSpeed: 0.045,
    spinSpeed: 0.032,
  },
  // 3 — General Secretary: Atmospheric Earth-like (deep royal ocean, fine clouds, cyan rim)
  3: {
    baseColor: '#0b2548',
    midColor: '#2c5468',
    highColor: '#c9d6dc',
    rimColor: '#66d6ff',
    rimStrength: 1.45,
    bandScale: 1.8,
    noiseScale: 3.0,
    cloudSpeed: 0.052,
    spinSpeed: 0.068,
  },
  // 4 — Joint Secretary: Mars-like Rust-Terracotta (warm dusty ochre & rust-umber)
  4: {
    baseColor: '#4c2116',
    midColor: '#9b4a2e',
    highColor: '#cf7d59',
    rimColor: '#e6a885',
    rimStrength: 0.72,
    bandScale: 1.5,
    noiseScale: 3.6,
    cloudSpeed: 0.0,
    spinSpeed: 0.06,
  },
  // 5 — Treasurer: Jupiter-like Banded Giant (silky multi-frequency cream, ochre, muted cinnamon)
  5: {
    baseColor: '#5c4232',
    midColor: '#a68568',
    highColor: '#ebd9c0',
    rimColor: '#e4d8c8',
    rimStrength: 0.68,
    bandScale: 6.2,
    noiseScale: 2.6,
    cloudSpeed: 0.028,
    spinSpeed: 0.095,
  },
  // 6 — Joint Treasurer: Saturn-like Ringed Sovereign (silky pale butter-cream & champagne)
  6: {
    baseColor: '#9c8d74',
    midColor: '#cabaa0',
    highColor: '#f2e8d5',
    rimColor: '#fbe8c8',
    rimStrength: 0.88,
    bandScale: 4.4,
    noiseScale: 2.0,
    cloudSpeed: 0.020,
    spinSpeed: 0.075,
  },
  // 7 — Executive Member: Melodysheep Neptune (matte midnight-indigo, sapphire bands, Great Dark Spot & glacial cirrus)
  7: {
    baseColor: '#071742',
    midColor: '#174299',
    highColor: '#88d4ff',
    rimColor: '#4cc8ff',
    rimStrength: 1.55,
    bandScale: 3.8,
    noiseScale: 2.6,
    cloudSpeed: 0.036,
    spinSpeed: 0.062,
  },
  // 8 — Advisor: Moonlit Platinum-Silver Guardian (serene icy-slate highlands & pale ivory rim)
  8: {
    baseColor: '#222832',
    midColor: '#6f7c8e',
    highColor: '#e2e8f0',
    rimColor: '#c8dcf2',
    rimStrength: 1.15,
    bandScale: 2.0,
    noiseScale: 3.4,
    cloudSpeed: 0.018,
    spinSpeed: 0.036,
  },
};

// ---------------------------------------------------------------------------
// Shared GLSL precision, tone-mapping, and trig-free 3D noise blocks
// ---------------------------------------------------------------------------

const GLSL_NOISE = /* glsl */ `
const float PI = 3.14159265359;
const float TWO_PI = 6.28318530718;

// Trig-free 3D hash (stable across highp mobile GPUs, zero sin() shimmer)
float hash31(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}

// Smooth quintic C2 3D value noise — zero poles, zero UV seams
float noise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);

  float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);

  float nxy0 = mix(nx00, nx10, f.y);
  float nxy1 = mix(nx01, nx11, f.y);

  return mix(nxy0, nxy1, f.z);
}

// Pre-multiplied orthonormal rotation matrix between FBM octaves (GLSL ES 1.00 & 3.00 safe)
const mat3 OCTAVE_ROT = mat3(
   0.80,  0.60,  0.00,
  -0.48,  0.64,  0.60,
   0.36, -0.48,  0.80
);

float fbm2(vec3 p) {
  float v = 0.0;
  float a = 0.58;
  for (int i = 0; i < 2; i++) {
    v += a * noise3(p);
    p = OCTAVE_ROT * p * 2.08 + vec3(2.3, 6.1, 3.7);
    a *= 0.42;
  }
  return v;
}

float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.52;
  for (int i = 0; i < 3; i++) {
    v += a * noise3(p);
    p = OCTAVE_ROT * p * 2.04 + vec3(1.7, 9.2, 4.3);
    a *= 0.48;
  }
  return v;
}

float fbm4(vec3 p) {
  float v = 0.0;
  float a = 0.52;
  for (int i = 0; i < 4; i++) {
    v += a * noise3(p);
    p = OCTAVE_ROT * p * 2.05 + vec3(1.7, 9.2, 4.3);
    a *= 0.48;
  }
  return v;
}

// Ridged multifractal for canyon escarpments and crisp basalt edges
float ridged3(vec3 p) {
  float v = 0.0;
  float a = 0.55;
  for (int i = 0; i < 3; i++) {
    float n = 1.0 - abs(noise3(p) * 2.0 - 1.0);
    v += a * n * n;
    p = OCTAVE_ROT * p * 2.12 + vec3(3.1, 5.7, 2.9);
    a *= 0.46;
  }
  return v;
}
`;

const GLSL_TONEMAP = /* glsl */ `
// Restrained ACES-like filmic shoulder + linear->sRGB encoding for opaque bodies
vec3 filmicSRGB(vec3 col) {
  col = max(col, vec3(0.0));
  vec3 x = col;
  col = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  col = clamp(col, 0.0, 1.0);
  return pow(col, vec3(1.0 / 2.2));
}
`;

// ---------------------------------------------------------------------------
// 1. Sun Photosphere
// ---------------------------------------------------------------------------

/**
 * Animated procedural solar photosphere with 3D convection granulation,
 * dark sunspot micro-flicker, physical chromatic limb darkening, and fiery rim.
 */
export function createSunPhotosphereMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uDiveBoost: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      precision highp int;

      varying vec3 vSphereDir;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;

      void main() {
        vSphereDir = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vNormalW = normalize(mat3(modelMatrix[0].xyz, modelMatrix[1].xyz, modelMatrix[2].xyz) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      precision highp int;

      uniform float uTime;
      uniform float uDiveBoost;

      varying vec3 vSphereDir;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;

      ${GLSL_NOISE}
      ${GLSL_TONEMAP}

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float mu = clamp(dot(N, V), 0.0, 1.0);

        // Differential solar rotation (faster near equator, slower at poles)
        float latFactor = 1.0 - abs(vSphereDir.y);
        float rot = uTime * (0.045 + 0.025 * latFactor);
        float cs = cos(rot);
        float sn = sin(rot);
        vec3 sp = vec3(
          vSphereDir.x * cs + vSphereDir.z * sn,
          vSphereDir.y,
          -vSphereDir.x * sn + vSphereDir.z * cs
        );

        // Bold, sweeping obsidian-and-vermilion liquid flame islands (matches user's exact reference screenshot!)
        float tWave = uTime * 0.12;
        vec3 flowCoord = sp * 2.5 + vec3(tWave * 0.50, -tWave * 0.22, tWave * 0.36);
        vec3 warpA = vec3(
          fbm3(flowCoord + vec3(0.0, 1.7, 3.1)),
          fbm3(flowCoord + vec3(4.2, -2.1, 0.8)),
          fbm3(flowCoord + vec3(-1.9, 3.4, -2.5))
        ) - 0.5;
        vec3 warpB = vec3(
          fbm2(sp * 3.8 + warpA * 1.9 + vec3(-tWave * 0.35, tWave * 0.28, 0.0)),
          fbm2(sp * 3.8 + warpA * 1.9 + vec3(2.4, -tWave * 0.32, tWave * 0.24)),
          fbm2(sp * 3.8 + warpA * 1.9 + vec3(0.0, 1.5, -tWave * 0.40))
        ) - 0.5;

        // Broad, fluid swirling flame islands over deep obsidian (~48% obsidian, ~52% vivid vermilion fire — zero Mars spiderweb veins!)
        float fluid = fbm4(sp * 3.0 + warpA * 1.65 + warpB * 0.95 + vec3(tWave * 0.35, 0.0, -tWave * 0.25));
        float detailSwirl = fbm3(sp * 6.4 + warpB * 1.4 - vec3(tWave * 0.48, tWave * 0.2, 0.0));
        float flameMask = smoothstep(0.41, 0.69, fluid * 0.76 + detailSwirl * 0.24);
        float hotCore = smoothstep(0.56, 0.86, fluid * 0.65 + detailSwirl * 0.35);

        // Exact palette from reference: pure obsidian-crimson void -> rich vermilion -> glowing orange-red flame tongues
        vec3 cObsidian  = vec3(0.012, 0.0008, 0.0002);
        vec3 cDeepRed   = vec3(0.32,  0.018,  0.0020);
        vec3 cVermilion = vec3(0.84,  0.088,  0.0080);
        vec3 cHotFlame  = vec3(1.00,  0.195,  0.0180);

        vec3 col = mix(cObsidian, cDeepRed, smoothstep(0.0, 0.38, flameMask));
        col = mix(col, cVermilion, smoothstep(0.32, 0.82, flameMask));
        col = mix(col, cHotFlame, hotCore * 0.72);

        // Subtle spherical shading + crisp glowing vermilion ring hugging the silhouette edge
        float limb = pow(max(mu, 0.001), 0.38);
        col *= mix(vec3(0.52, 0.14, 0.025), vec3(1.0), limb);

        float rimNoise = noise3(sp * 8.5 + vec3(uTime * 0.30, -uTime * 0.22, uTime * 0.18));
        float rim = pow(max(1.0 - mu, 0.0001), 3.1) * (0.68 + 0.42 * rimNoise);
        col += mix(cDeepRed, cHotFlame, 0.65 + 0.35 * rimNoise) * rim * (0.95 + 0.45 * uDiveBoost);

        float boost = mix(0.98, 1.58, clamp(uDiveBoost, 0.0, 1.0));
        col *= boost;

        col = filmicSRGB(col);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.FrontSide,
    depthWrite: true,
    toneMapped: false,
  });
}

// ---------------------------------------------------------------------------
// 2. Sun Corona Billboard
// ---------------------------------------------------------------------------

/**
 * Transparent additive billboard corona with analytical exponential radial
 * falloff and slow rotating radial coronal rays, fading cleanly to 0 before r = 0.5.
 */
export function createSunCoronaMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uIntensity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      precision highp int;

      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      precision highp int;

      uniform float uTime;
      uniform float uIntensity;

      varying vec2 vUv;

      void main() {
        vec2 p = vUv - 0.5;
        float r = length(p);

        // Tighter, hotter blazing inner rim + crisp taper to exact 0.0 before r = 0.48
        float baseFalloff = exp(-r * 5.2) * 1.42 + exp(-r * 11.5) * 0.85 + (1.0 / (1.0 + r * r * 36.0)) * 0.26;
        float edgeWindow = 1.0 - smoothstep(0.20, 0.478, r);
        edgeWindow *= edgeWindow * edgeWindow;

        // Slow counter-rotating seamless polar corona streamers (integer frequencies = zero seam)
        float ang = r > 0.0001 ? atan(p.y, p.x) : 0.0;
        float t1 = uTime * 0.045;
        float t2 = -uTime * 0.032;

        float raysA = 0.5 + 0.5 * cos(ang * 5.0 + t1 * 2.0 + sin(ang * 2.0 - t1));
        float raysB = 0.5 + 0.5 * cos(ang * 9.0 + t2 * 3.0 + sin(ang * 3.0 + t1 * 1.3));
        float raysC = 0.5 + 0.5 * sin(ang * 14.0 - t1 * 2.4);

        float streamer = mix(0.74, 1.28, raysA * 0.48 + raysB * 0.34 + raysC * 0.18);
        // Rays flare crisply right outside photosphere edge
        float rayMask = smoothstep(0.055, 0.19, r);
        float density = baseFalloff * edgeWindow * mix(1.0, streamer, rayMask * 0.78);

        // Hot white-gold inner edge -> warm gold taper -> exact zero over #000000
        vec3 cInner = vec3(1.00, 0.98, 0.90);   // blazing white-gold
        vec3 cMid   = vec3(1.00, 0.84, 0.44);   // radiant gold
        vec3 cOuter = vec3(0.88, 0.42, 0.06);   // warm amber-gold taper

        vec3 col = mix(cInner, cMid, smoothstep(0.04, 0.18, r));
        col = mix(col, cOuter, smoothstep(0.16, 0.40, r));

        float alpha = clamp(density * 0.82 * uIntensity, 0.0, 1.0);
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

// ---------------------------------------------------------------------------
// 3. Anamorphic Horizontal Lens Flare Billboard
// ---------------------------------------------------------------------------

/**
 * Razor-thin cool-cyan / ivory horizontal optical streak with warm pinpoint core
 * and subtle micro-shimmer. Fades cleanly to zero at quad edges.
 */
export function createAnamorphicFlareMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uIntensity: { value: 0.85 },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      precision highp int;

      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      precision highp int;

      uniform float uTime;
      uniform float uIntensity;

      varying vec2 vUv;

      void main() {
        vec2 d = vUv - 0.5;
        float dx = d.x;
        float dy = d.y;

        // Soft, ethereal horizontal optical anamorphic streak (NOT a hard laser stick!)
        float streak = exp(-abs(dy) * 28.0) * exp(-abs(dx) * 3.8);
        float filament = exp(-abs(dy) * 85.0) * exp(-abs(dx) * 2.8) * 0.42;
        float softWash = exp(-abs(dy) * 14.0) * exp(-abs(dx) * 5.2) * 0.22;

        // Soft warm optical core
        float core = exp(-dot(d * vec2(3.2, 9.0), d * vec2(3.2, 9.0)) * 18.0);

        float shimmer = 0.96 + 0.04 * sin(dx * 36.0 - uTime * 0.8);

        float edgeFade =
          smoothstep(0.495, 0.24, abs(dx)) *
          smoothstep(0.495, 0.14, abs(dy));

        vec3 cCore = vec3(1.00, 0.98, 0.94);
        vec3 cBlade = vec3(0.68, 0.86, 1.00);
        vec3 cCyan = vec3(0.36, 0.68, 0.96);
        vec3 cCobalt = vec3(0.16, 0.40, 0.84);

        vec3 wingCol = mix(cBlade, cCyan, smoothstep(0.05, 0.24, abs(dx)));
        wingCol = mix(wingCol, cCobalt, smoothstep(0.20, 0.44, abs(dx)));
        vec3 col =
          wingCol * (streak * 0.68 + softWash) * shimmer +
          mix(cCore, cBlade, smoothstep(0.04, 0.30, abs(dx))) * filament * shimmer +
          cCore * (core * 0.52);

        col *= edgeFade * uIntensity * 0.78;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

// ---------------------------------------------------------------------------
// 4. Solar Prominence Plasma Loop
// ---------------------------------------------------------------------------

/**
 * Transparent additive ribbon/tube shader for magnetic solar prominences.
 * Scrolls plasma filaments along uv.x with smooth end and tubular edge falloffs.
 */
export function createProminenceMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uPhase: { value: 0.0 },
      uOpacity: { value: 0.72 },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      precision highp int;

      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      precision highp int;

      uniform float uTime;
      uniform float uPhase;
      uniform float uOpacity;

      varying vec2 vUv;

      ${GLSL_NOISE}

      void main() {
        float u = clamp(vUv.x, 0.0, 1.0);
        float v = clamp(vUv.y, 0.0, 1.0);

        // Smooth fade at both footpoints and soft tubular edge falloff
        float endFade = pow(max(sin(u * PI), 0.0001), 0.9);
        float edgeFade = pow(max(sin(v * PI), 0.0001), 1.65);

        // Scrolling sheared magnetic plasma filaments flowing along the loop
        float flowA = u * 4.8 - uTime * 0.34 + uPhase * 2.1;
        float flowB = u * 8.2 - uTime * 0.56 - uPhase * 1.4;
        float n1 = fbm3(vec3(flowA, (v - 0.5) * 3.8, uTime * 0.14 + uPhase));
        float n2 = noise3(vec3(flowB, (v - 0.5) * 6.5 + n1 * 0.8, uTime * 0.22 - uPhase));

        float strands = smoothstep(0.24, 0.84, n1 * 0.65 + n2 * 0.45);
        float pulse = 0.86 + 0.14 * sin(uTime * 1.15 + uPhase * 6.2831);

        // Brighter hot knots near the loop crown
        float crown = 0.72 + 0.38 * sin(u * PI);
        float intensity = endFade * edgeFade * strands * pulse * crown;

        // Matching single-hue Deep Vermilion Ember plasma loops (zero yellow)
        vec3 cEdge = vec3(0.28, 0.032, 0.006);
        vec3 cMid  = vec3(0.66, 0.125, 0.020);
        vec3 cHot  = vec3(0.90, 0.24,  0.045);

        vec3 col = mix(cEdge, cMid, smoothstep(0.18, 0.62, strands * edgeFade));
        col = mix(col, cHot, smoothstep(0.58, 0.95, strands * edgeFade * crown));

        float alpha = clamp(intensity * uOpacity * 1.15, 0.0, 1.0);
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

// ---------------------------------------------------------------------------
// 5. Unified Procedural Planet Shader (All 7 Archetypes)
// ---------------------------------------------------------------------------

/**
 * Unified zero-seam 3D procedural planet ShaderMaterial supporting archetypes 1..7.
 * All 7 active planets share a single compiled GLSL program for instant mobile load.
 *
 * @param {Object} [config]
 * @param {number} [config.archetype=1]  1..7
 * @param {string|number|THREE.Color} [config.baseColor]
 * @param {string|number|THREE.Color} [config.midColor]
 * @param {string|number|THREE.Color} [config.highColor]
 * @param {string|number|THREE.Color} [config.rimColor]
 * @param {number} [config.rimStrength]
 * @param {number} [config.bandScale]
 * @param {number} [config.noiseScale]
 * @param {number} [config.cloudSpeed]
 * @param {number} [config.spinSpeed]
 */
export function createPlanetMaterial(config = {}) {
  const archetype = Math.max(1, Math.min(8, Math.round(config.archetype ?? 1)));
  const d = ARCHETYPE_DEFAULTS[archetype];

  const baseColor = toLinearVec3(config.baseColor, d.baseColor);
  const midColor = toLinearVec3(config.midColor, d.midColor);
  const highColor = toLinearVec3(config.highColor, d.highColor);
  const rimColor = toLinearVec3(config.rimColor, d.rimColor);

  const rimStrength = config.rimStrength ?? d.rimStrength;
  const bandScale = config.bandScale ?? d.bandScale;
  const noiseScale = config.noiseScale ?? d.noiseScale;
  const cloudSpeed = config.cloudSpeed ?? d.cloudSpeed;
  const spinSpeed = config.spinSpeed ?? d.spinSpeed;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uSunPos: { value: new THREE.Vector3(0, 0, 0) },
      uDim: { value: 1.0 },
      uFocus: { value: 0.0 },
      uSpinAngle: { value: 0.0 },
      // Per-archetype appearance uniforms
      uArchetype: { value: archetype },
      uBaseColor: { value: baseColor },
      uMidColor: { value: midColor },
      uHighColor: { value: highColor },
      uRimColor: { value: rimColor },
      uRimStrength: { value: rimStrength },
      uBandScale: { value: bandScale },
      uNoiseScale: { value: noiseScale },
      uCloudSpeed: { value: cloudSpeed },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      precision highp int;

      varying vec3 vSphereDir;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;

      void main() {
        vSphereDir = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vNormalW = normalize(mat3(modelMatrix[0].xyz, modelMatrix[1].xyz, modelMatrix[2].xyz) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      precision highp int;

      uniform float uTime;
      uniform vec3 uSunPos;
      uniform float uDim;
      uniform float uFocus;
      uniform float uSpinAngle;

      uniform int uArchetype;
      uniform vec3 uBaseColor;
      uniform vec3 uMidColor;
      uniform vec3 uHighColor;
      uniform vec3 uRimColor;
      uniform float uRimStrength;
      uniform float uBandScale;
      uniform float uNoiseScale;
      uniform float uCloudSpeed;

      varying vec3 vSphereDir;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;

      ${GLSL_NOISE}
      ${GLSL_TONEMAP}

      // Fast 3D cellular crater mask (2x2x2 neighborhood = 8 taps, crisp circular basins)
      // Returns vec2(craterFloorHeight, rimHighlight)
      vec2 craterLayer(vec3 p, float scale) {
        vec3 q = p * scale - 0.5;
        vec3 cell = floor(q);
        vec3 f = fract(q);
        float minD = 10.0;
        float rim = 0.0;
        float seedVal = 0.0;

        for (int z = 0; z <= 1; z++) {
          for (int y = 0; y <= 1; y++) {
            for (int x = 0; x <= 1; x++) {
              vec3 off = vec3(float(x), float(y), float(z));
              vec3 h = hash33(cell + off);
              vec3 pt = off + 0.24 + h * 0.52 - f;
              float d = length(pt);
              if (d < minD) {
                minD = d;
                seedVal = h.x;
              }
            }
          }
        }
        // Only carve craters on ~58% of cells so basins sit in realistic maria/highlands
        float present = step(0.42, seedVal);
        float rad = mix(0.20, 0.36, fract(seedVal * 13.7));
        float normD = minD / rad;
        float bowl = (1.0 - smoothstep(0.0, 0.85, normD)) * present;
        float rw = (normD - 0.88) / 0.17;
        float wall = exp(-rw * rw) * present;
        rim = wall;
        return vec2(-bowl * 0.85 + wall * 0.48, rim);
      }

      // Lightweight tangent-frame normal bump from scalar relief derivatives
      vec3 applyBump(vec3 N, vec3 sphereDir, float hCenter, float hDx, float hDy, float strength) {
        vec3 up = abs(N.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 T = normalize(cross(up, N));
        vec3 B = cross(N, T);
        float gx = (hDx - hCenter) * strength;
        float gy = (hDy - hCenter) * strength;
        return normalize(N - T * gx - B * gy);
      }

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunPos - vWorldPos);
        float mu = clamp(dot(N, V), 0.0, 1.0);

        // Seamless Y-axis axial spin in 3D local sphere space
        float cs = cos(uSpinAngle);
        float sn = sin(uSpinAngle);
        vec3 sp = vec3(
          vSphereDir.x * cs + vSphereDir.z * sn,
          vSphereDir.y,
          -vSphereDir.x * sn + vSphereDir.z * cs
        );

        vec3 albedo = uMidColor;
        vec3 Nshade = N;
        float specularMask = 0.0;
        float twilightBleed = 0.0;
        float rimWrap = 0.0;
        float rimBias = 0.0;

        // ------------------------------------------------------------------
        // ARCHETYPE 1 — President (Forged Rocky: cratered graphite-silver)
        // ------------------------------------------------------------------
        if (uArchetype == 1) {
          float reg = fbm4(sp * uNoiseScale * 0.55);
          float detail = fbm3(sp * uNoiseScale * 2.2 + vec3(3.1, 1.4, 2.7));
          vec2 crBig = craterLayer(sp, 2.8);
          vec2 crSmall = craterLayer(sp + vec3(5.2, 1.7, 3.3), 6.2);

          float height = reg * 0.58 + detail * 0.24 + crBig.x * 0.28 + crSmall.x * 0.14;
          // Raking micro-relief bump using inexpensive offset taps
          float hX = fbm3((sp + vec3(0.025, 0.0, 0.0)) * uNoiseScale * 1.1) + crBig.x * 0.22;
          float hY = fbm3((sp + vec3(0.0, 0.025, 0.0)) * uNoiseScale * 1.1) + crBig.x * 0.22;
          Nshade = applyBump(N, sp, reg + crBig.x * 0.22, hX, hY, 1.65);

          albedo = mix(uBaseColor, uMidColor, smoothstep(0.22, 0.58, height));
          albedo = mix(albedo, uHighColor, smoothstep(0.54, 0.84, height + crBig.y * 0.30 + crSmall.y * 0.22));
          // Crisp silver-ivory ejecta & crater rim glint
          albedo += uHighColor * (crBig.y * 0.16 + crSmall.y * 0.10);
          specularMask = 0.0; // 100% matte lunar rock (zero plastic shine)
          rimWrap = 0.26;
          rimBias = 0.22;
        }
        // ------------------------------------------------------------------
        // ARCHETYPE 2 — Vice President (Melodysheep Shrouded Venus: swirling amber & bronze clouds)
        // ------------------------------------------------------------------
        else if (uArchetype == 2) {
          float tCloud = uTime * uCloudSpeed;
          // Domain-warped V-shaped Venusian cloud chevrons & turbulent sulfuric eddies
          vec3 pChev = vec3(sp.x, sp.y + abs(sp.x) * 0.22, sp.z);
          float w1 = fbm3(pChev * uNoiseScale * 0.72 + vec3(tCloud * 0.6, 0.0, -tCloud * 0.4));
          float w2 = fbm4(pChev * uNoiseScale * 1.45 + vec3(w1 * 1.5 + tCloud * 0.8, w1 * 0.7, -tCloud * 0.5));
          float lat = pChev.y + (w1 - 0.5) * 0.26 + (w2 - 0.5) * 0.12;
          float chev = 0.5 + 0.28 * sin(lat * uBandScale * 3.4 + w1 * 2.2) + 0.22 * (w2 - 0.5);
          float cloud = clamp(chev * 0.58 + w2 * 0.48 - 0.04, 0.0, 1.0);

          albedo = mix(uBaseColor, uMidColor, smoothstep(0.16, 0.52, cloud));
          albedo = mix(albedo, uHighColor, smoothstep(0.50, 0.88, cloud));

          specularMask = 0.0; // 100% matte velvety cloud tops
          twilightBleed = 0.34;
          rimWrap = 0.46;
          rimBias = 0.14;
        }
        // ------------------------------------------------------------------
        // ARCHETYPE 3 — General Secretary (Atmospheric: oceans, clouds, cyan rim)
        // ------------------------------------------------------------------
        else if (uArchetype == 3) {
          float tCloud = uTime * uCloudSpeed;
          float contRaw = fbm4(sp * uNoiseScale * 0.72 + vec3(1.2, -0.7, 2.4));
          float coast = smoothstep(0.485, 0.535, contRaw);
          float landElev = fbm3(sp * uNoiseScale * 2.1 + vec3(4.0, 1.5, 0.8));

          // Deep midnight-slate ocean with delicate coastal shelf glow
          vec3 oceanCol = mix(uBaseColor, uBaseColor * 2.5 + vec3(0.012, 0.048, 0.088), smoothstep(0.32, 0.495, contRaw));
          // Muted titanium-sage continents with pale ridge highlights
          vec3 landCol = mix(uMidColor * 0.80, uHighColor * 0.94, smoothstep(0.36, 0.78, landElev));
          // Crisp polar ice caps
          float ice = smoothstep(0.75, 0.89, abs(sp.y) + (landElev - 0.5) * 0.14);
          vec3 surfaceCol = mix(oceanCol, landCol, coast);
          surfaceCol = mix(surfaceCol, vec3(0.84, 0.88, 0.92), ice * 0.90);

          // Relief cloud deck drifting at differential speed
          vec3 cp = vec3(
            sp.x * cos(tCloud) + sp.z * sin(tCloud),
            sp.y,
            -sp.x * sin(tCloud) + sp.z * cos(tCloud)
          );
          float cw = fbm3(cp * 2.2 + vec3(tCloud * 0.4, 1.2, -tCloud * 0.25));
          float clouds = smoothstep(0.46, 0.71, fbm4(cp * 3.1 + vec3(cw * 1.15, -0.4, tCloud * 0.3)));

          // Faint cloud shadow offset slightly away from Sun
          float cloudShad = smoothstep(0.46, 0.71, fbm3((cp + vec3(0.035, 0.015, 0.02)) * 3.1 + vec3(cw * 1.15, -0.4, tCloud * 0.3)));
          surfaceCol *= mix(1.0, 0.54, cloudShad * (1.0 - clouds * 0.6));

          vec3 cloudCol = vec3(0.92, 0.95, 0.98);
          albedo = mix(surfaceCol, cloudCol, clouds * 0.94);

          // Subtle liquid-ocean sun-glint ONLY on open water (matte continents & clouds)
          float oceanSpec = (1.0 - coast) * (1.0 - clouds * 0.95) * (1.0 - ice) * 0.55;
          specularMask = oceanSpec;
          twilightBleed = 0.24;
          rimWrap = 0.52;
          rimBias = 0.20;
        }
        // ------------------------------------------------------------------
        // ARCHETYPE 4 — Joint Secretary (Rust-Slate Basalt + polar frost)
        // ------------------------------------------------------------------
        else if (uArchetype == 4) {
          float baseN = fbm4(sp * uNoiseScale * 0.65 + vec3(2.3, 0.4, 1.7));
          float ridges = ridged3(sp * uNoiseScale * 1.55 + vec3(-1.4, 3.1, 0.9));
          float dust = fbm3(sp * uNoiseScale * 2.4);

          float hX = ridged3((sp + vec3(0.022, 0.0, 0.0)) * uNoiseScale * 1.55 + vec3(-1.4, 3.1, 0.9));
          float hY = ridged3((sp + vec3(0.0, 0.022, 0.0)) * uNoiseScale * 1.55 + vec3(-1.4, 3.1, 0.9));
          Nshade = applyBump(N, sp, ridges, hX, hY, 1.75);

          float terrain = clamp(baseN * 0.52 + ridges * 0.54 - 0.14, 0.0, 1.0);
          albedo = mix(uBaseColor, uMidColor, smoothstep(0.18, 0.52, terrain));
          albedo = mix(albedo, uHighColor, smoothstep(0.54, 0.86, terrain * 0.86 + dust * 0.26));

          // Crisp bright polar frost cap
          float frost = smoothstep(0.73, 0.87, abs(sp.y) + (dust - 0.5) * 0.18);
          albedo = mix(albedo, vec3(0.88, 0.90, 0.94), frost * 0.92);

          specularMask = 0.0; // 100% matte Martian dust & basalt
          twilightBleed = 0.16;
          rimWrap = 0.28;
          rimBias = 0.10;
        }
        // ------------------------------------------------------------------
        // ARCHETYPE 5 — Treasurer (Colossal Banded Giant + oval storm eye)
        // ------------------------------------------------------------------
        else if (uArchetype == 5) {
          float tFlow = uTime * uCloudSpeed;
          float turb = fbm3(sp * vec3(1.6, 5.2, 1.6) + vec3(tFlow * 0.8, 0.0, -tFlow * 0.5));
          // Zonal jet shear
          float lat = sp.y + (turb - 0.5) * 0.17;
          float strataA = sin(lat * uBandScale * 3.1);
          float strataB = cos(lat * uBandScale * 6.4 + turb * 2.5);
          float strataC = sin(lat * uBandScale * 11.2 - turb * 1.8);
          float band = clamp(0.5 + 0.34 * strataA + 0.15 * strataB + 0.09 * strataC, 0.0, 1.0);

          albedo = mix(uBaseColor, uMidColor, smoothstep(0.20, 0.50, band));
          albedo = mix(albedo, uHighColor, smoothstep(0.50, 0.82, band));
          // Distinct cool ash-slate storm belts interleaved in mid-latitudes
          float ashBelt = smoothstep(0.62, 0.92, cos(lat * uBandScale * 2.1 + 0.65)) * smoothstep(0.18, 0.72, abs(lat));
          albedo = mix(albedo, vec3(0.22, 0.25, 0.30), ashBelt * 0.52);

          // Unmistakable swirling oval storm eye in southern temperate belt
          vec3 eyeCenter = normalize(vec3(0.84, -0.24, 0.48));
          vec3 dEye = sp - eyeCenter;
          float eyeAng = (abs(dEye.y) + abs(dEye.z) > 0.0001) ? atan(dEye.y * 1.85, dEye.z) : 0.0;
          vec2 eVec = vec2(dEye.z * 0.92, dEye.y * 1.85);
          float eDist = length(eVec);
          float eyeMask = smoothstep(0.31, 0.06, eDist) * smoothstep(-0.2, 0.3, dot(sp, eyeCenter));
          float eyeD = (eDist - 0.23) / 0.06;
          float eyeCollar = exp(-eyeD * eyeD) * smoothstep(-0.1, 0.3, dot(sp, eyeCenter));
          float spiral = 0.5 + 0.5 * sin(eDist * 40.0 - eyeAng * 2.0 + tFlow * 2.2);
          vec3 eyeCol = mix(uBaseColor * 1.25 + vec3(0.24, 0.075, 0.025), uHighColor * 0.88, spiral * 0.58);
          albedo = mix(albedo, uHighColor * 0.96, eyeCollar * 0.42);
          albedo = mix(albedo, eyeCol, eyeMask * 0.88);

          specularMask = 0.0; // 100% matte gas-giant cloud marbling
          twilightBleed = 0.24;
          rimWrap = 0.34;
          rimBias = 0.10;
        }
        // ------------------------------------------------------------------
        // ARCHETYPE 6 — Joint Treasurer (Ringed Sovereign: champagne silk)
        // ------------------------------------------------------------------
        else if (uArchetype == 6) {
          float tFlow = uTime * uCloudSpeed;
          float wisp = fbm3(sp * vec3(1.2, 4.2, 1.2) + vec3(tFlow * 0.4, 0.0, tFlow * 0.2));
          float lat = sp.y + (wisp - 0.5) * 0.04;
          // Fine, silky Saturnian bands — subtle value variation, zero chunky zebra stripes!
          float silk = 0.5 + 0.20 * sin(lat * uBandScale * 3.6) + 0.12 * cos(lat * uBandScale * 8.2 + wisp * 0.8) + 0.08 * (wisp - 0.5);

          albedo = mix(uBaseColor, uMidColor, smoothstep(0.18, 0.54, silk));
          albedo = mix(albedo, uHighColor, smoothstep(0.50, 0.86, silk));

          // Soft polar darkening
          float pole = smoothstep(0.74, 0.98, abs(sp.y));
          albedo = mix(albedo, vec3(0.32, 0.30, 0.28), pole * 0.42);

          specularMask = 0.0; // 100% matte velvety Saturnian silk
          twilightBleed = 0.26;
          rimWrap = 0.45;
          rimBias = 0.18;
        }
        // ------------------------------------------------------------------
        // ARCHETYPE 8 — Advisor (Moonlit Platinum-Silver Guardian World)
        // ------------------------------------------------------------------
        else if (uArchetype == 8) {
          float plains = fbm4(sp * uNoiseScale * 0.65 + vec3(0.8, 2.1, -1.4));
          float fissures = ridged3(sp * uNoiseScale * 1.85 + vec3(-2.1, 0.9, 3.2));
          float iceFrost = fbm3(sp * uNoiseScale * 1.2 + vec3(uTime * uCloudSpeed, -0.5, 0.4));

          float hX = ridged3((sp + vec3(0.022, 0.0, 0.0)) * uNoiseScale * 1.85 + vec3(-2.1, 0.9, 3.2));
          float hY = ridged3((sp + vec3(0.0, 0.022, 0.0)) * uNoiseScale * 1.85 + vec3(-2.1, 0.9, 3.2));
          Nshade = applyBump(N, sp, fissures, hX, hY, 1.25);

          float relief = clamp(plains * 0.56 + fissures * 0.34 + iceFrost * 0.18 - 0.05, 0.0, 1.0);
          albedo = mix(uBaseColor, uMidColor, smoothstep(0.18, 0.58, relief));
          albedo = mix(albedo, uHighColor, smoothstep(0.56, 0.90, relief));

          specularMask = 0.0; // 100% matte sculpted platinum-lunar world
          twilightBleed = 0.26;
          rimWrap = 0.50;
          rimBias = 0.22;
        }
        // ------------------------------------------------------------------
        // ARCHETYPE 7 — Executive Member (Melodysheep Neptune: matte indigo-sapphire, Great Dark Spot & glacial cirrus)
        // ------------------------------------------------------------------
        else {
          float tFlow = uTime * uCloudSpeed;
          // Supersonic zonal storm currents + fine turbulence
          float turb = fbm4(sp * vec3(1.8, 4.6, 1.8) + vec3(tFlow * 0.65, 0.0, -tFlow * 0.4));
          float lat = sp.y + (turb - 0.5) * 0.14;
          float zonalA = sin(lat * uBandScale * 3.0 + turb * 1.6);
          float zonalB = cos(lat * uBandScale * 6.8 - turb * 1.2);
          float band = clamp(0.5 + 0.26 * zonalA + 0.14 * zonalB + 0.16 * (turb - 0.5), 0.0, 1.0);

          albedo = mix(uBaseColor, uMidColor, smoothstep(0.16, 0.62, band));
          albedo = mix(albedo, uHighColor * 0.72, smoothstep(0.66, 0.94, band) * 0.42);

          // Haunting Great Dark Spot oval vortex in southern hemisphere + bright companion methane clouds
          vec3 spotCenter = normalize(vec3(0.76, -0.22, 0.61));
          vec3 dSpot = sp - spotCenter;
          vec2 sVec = vec2(dSpot.z * 0.85 - dSpot.x * 0.45, dSpot.y * 1.85);
          float sDist = length(sVec);
          float frontGate = smoothstep(-0.15, 0.35, dot(sp, spotCenter));
          float darkSpot = smoothstep(0.32, 0.08, sDist) * frontGate;
          float scD = (sDist - 0.28) / 0.065;
          float spotCollar = exp(-scD * scD) * frontGate * smoothstep(-0.08, 0.24, dSpot.y + 0.08);
          albedo = mix(albedo, vec3(0.015, 0.042, 0.14), darkSpot * 0.82);

          // Razor-fine sweeping glacial-white/cyan high-altitude methane cirrus streaks
          float cirrusRaw = fbm3(sp * vec3(1.9, 9.5, 1.9) + vec3(-tFlow * 1.1 + turb * 1.4, 0.0, tFlow * 0.5));
          float cirrus = smoothstep(0.62, 0.86, cirrusRaw) * smoothstep(0.88, 0.18, abs(sp.y));
          float brightWisps = clamp(cirrus * 0.78 + spotCollar * 0.68, 0.0, 1.0);
          albedo = mix(albedo, vec3(0.82, 0.95, 1.00), brightWisps * 0.88);

          // Subtle polar hood darkening
          float pole = smoothstep(0.76, 0.98, abs(sp.y));
          albedo = mix(albedo, vec3(0.03, 0.09, 0.26), pole * 0.45);

          specularMask = 0.0; // 100% matte velvety ice-giant atmosphere (ZERO ping-pong ball!)
          twilightBleed = 0.36;
          rimWrap = 0.58;
          rimBias = 0.22;
        }

        // ------------------------------------------------------------------
        // High-contrast chiaroscuro Sun lighting, pitch-black night side & Fresnel rim spark
        // ------------------------------------------------------------------
        float ndl = dot(Nshade, L);
        float ndlGeo = dot(N, L);
        float diffuse = smoothstep(-0.08 - twilightBleed * 0.34, 0.24, ndl);
        // Physical cosine falloff blended with sculpted crescent terminator rolloff
        float lambert = mix(diffuse, max(ndl, 0.0), 0.56);

        // Crisp subtle twilight band right along the terminator on atmospheric worlds
        float tw = (ndlGeo + 0.03) / 0.16;
        float twilightZone = exp(-tw * tw) * twilightBleed;
        vec3 sunTint = vec3(1.00, 0.96, 0.90);
        vec3 twilightTint = (uArchetype == 7 || uArchetype == 3)
          ? vec3(0.26, 0.60, 0.96)
          : vec3(0.94, 0.52, 0.22);

        // ~2.8% velvety pitch-black night side fill so sunlit crescents pop 3x harder against #000000
        vec3 ambientFill = vec3(0.024, 0.028, 0.036) * mix(0.88, 1.22, uFocus);
        // ~1.45x hotter sunlit hemisphere exposure before crisp filmic shoulder rolloff
        vec3 lit = albedo * (sunTint * lambert * 1.72 + ambientFill + twilightTint * twilightZone * 0.44);

        // Crisp specular sun-glint on oceans, clouds, polar ice, and crater rims
        if (specularMask > 0.001) {
          vec3 H = normalize(L + V);
          float ndh = max(dot(N, H), 0.0001);
          float litGate = smoothstep(-0.02, 0.18, ndlGeo);
          float specBroad = pow(ndh, 24.0) * 0.35;
          float specTight = pow(ndh, 76.0) * 1.15;
          lit += vec3(1.00, 0.98, 0.93) * (specBroad + specTight) * specularMask * litGate * 0.78;
        }

        // Elevated Fresnel atmospheric rim spark tightly gated to sunlit terminator limb
        float fresnel = pow(max(1.0 - mu, 0.0001), 2.9);
        float rimLightMask = smoothstep(-0.22 - rimWrap * 0.32, 0.34, ndlGeo) + rimBias * 0.28;
        // Dramatic backlit crescent boost when orbiting behind a planet
        float backScatter = pow(max(dot(-L, V), 0.0001), 2.8) * 0.52 * rimWrap;
        float rimIntensity = fresnel * (clamp(rimLightMask, 0.0, 1.0) + backScatter) * uRimStrength * mix(1.0, 1.28, uFocus);
        // Warm solar-gold sheen blending into silver limb on Archetype 1 (President)
        vec3 rimTint = uRimColor;
        if (uArchetype == 1) {
          rimTint = mix(uRimColor, vec3(1.00, 0.78, 0.46), smoothstep(0.28, 0.92, ndlGeo) * 0.42);
        }
        lit += rimTint * rimIntensity * 0.92;

        // Subtle focus clarity lift + smooth dimming multiplier (uDim = 0.16..1.0)
        lit *= mix(0.96, 1.14, uFocus);
        lit *= mix(0.08, 1.0, clamp(uDim, 0.0, 1.0));

        gl_FragColor = vec4(filmicSRGB(lit), 1.0);
      }
    `,
    side: THREE.FrontSide,
    depthWrite: true,
    toneMapped: false,
  });

  // Expose spinSpeed on userData so scene animation loop can reuse defaults easily
  material.userData.spinSpeed = spinSpeed;
  material.userData.archetype = archetype;
  return material;
}

// ---------------------------------------------------------------------------
// 6. Planetary Ring System (with Analytic Ray-Sphere Planet Shadow)
// ---------------------------------------------------------------------------

/**
 * Translucent champagne-silver concentric ring system with a crisp Cassini gap,
 * engraved ringlets, forward scatter, and analytic ray-sphere planetary shadow.
 * Supports optional `options.variant === 'solar'` for Orbit 01 (President):
 * a refined, delicate warm-ivory/pale-gold equatorial ring with hairline ringlets
 * and subtle solar-warmth sheen catching the nearby Sun.
 *
 * @param {number} planetRadius
 * @param {number} innerRadius
 * @param {number} outerRadius
 * @param {Object} [options={}]
 * @param {'saturn'|'solar'} [options.variant='saturn']
 */
export function createRingMaterial(planetRadius, innerRadius, outerRadius, options = {}) {
  const isSolar = options && options.variant === 'solar';
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunPos: { value: new THREE.Vector3(0, 0, 0) },
      uPlanetPos: { value: new THREE.Vector3(0, 0, 0) },
      uPlanetRadius: { value: planetRadius },
      uInnerRadius: { value: innerRadius },
      uOuterRadius: { value: outerRadius },
      uDim: { value: 1.0 },
      uVariant: { value: isSolar ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      precision highp int;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;

      void main() {
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      precision highp int;

      uniform vec3 uSunPos;
      uniform vec3 uPlanetPos;
      uniform float uPlanetRadius;
      uniform float uInnerRadius;
      uniform float uOuterRadius;
      uniform float uDim;
      uniform float uVariant;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;

      ${GLSL_TONEMAP}

      void main() {
        // length(vLocalPos) works cleanly whether RingGeometry is in XY or XZ plane
        float rad = length(vLocalPos);
        float span = max(uOuterRadius - uInnerRadius, 0.0001);
        float t = clamp((rad - uInnerRadius) / span, 0.0, 1.0);

        // Analytic ray-sphere planet shadow across the rings (shared by both variants)
        vec3 toSun = normalize(uSunPos - vWorldPos);
        vec3 oc = vWorldPos - uPlanetPos;
        float b = dot(oc, toSun);
        float shadow = 1.0;
        if (b < 0.0) {
          vec3 closest = oc - toSun * b;
          float d = length(closest);
          float penumbra = uPlanetRadius * 0.056;
          shadow = smoothstep(uPlanetRadius - penumbra, uPlanetRadius + penumbra, d);
        }

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 lit = vec3(0.0);
        float alpha = 0.0;

        if (uVariant > 0.5) {
          // Solar variant (Orbit 01 · President): delicate warm-ivory / pale-gold equatorial ring
          float bounds = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.91, 1.0, t));

          // Translucent inner veil + crisper hairline concentric ringlets
          float veil = (0.20 + 0.16 * sin(t * 28.0 - 0.5)) * bounds;
          float laRaw = 0.5 + 0.5 * sin(t * 175.0);
          float lbRaw = 0.5 + 0.5 * sin(t * 340.0 + 1.1);
          float lineA = laRaw * laRaw * laRaw * 0.44;
          float lineB = lbRaw * lbRaw * lbRaw * lbRaw * 0.28;
          // Refined negative-space divisions accentuating the hairline structure
          float gapA = 1.0 - smoothstep(0.42, 0.445, t) * (1.0 - smoothstep(0.485, 0.51, t)) * 0.88;
          float gapB = 1.0 - smoothstep(0.76, 0.778, t) * (1.0 - smoothstep(0.80, 0.818, t)) * 0.82;
          // Crisp outer guiding filament
          float ofD = (t - 0.87) / 0.022;
          float outerFilament = exp(-ofD * ofD) * 0.52;

          float density = (veil + (lineA + lineB) * bounds + outerFilament) * gapA * gapB * bounds;

          // Subtle solar-warmth sheen catching the nearby Sun
          float forwardScatter = pow(max(dot(toSun, -V), 0.0001), 2.8) * 0.42;
          float sunEdge = smoothstep(0.35, 0.98, dot(normalize(vWorldPos - uPlanetPos), toSun) * 0.5 + 0.5);

          vec3 cPaleGold = vec3(0.86, 0.70, 0.42);
          vec3 cWarmIvory = vec3(0.96, 0.90, 0.77);
          vec3 cDuskAmber = vec3(0.62, 0.45, 0.26);

          vec3 col = mix(cDuskAmber, cPaleGold, smoothstep(0.08, 0.45, t));
          col = mix(col, cWarmIvory, clamp(lineA * 1.15 + outerFilament * 0.95 + sunEdge * 0.24, 0.0, 1.0));
          col *= (0.90 + forwardScatter + sunEdge * 0.16);

          // Crisp ~1.35x sunlit ivory-gold bands vs razor-dark ~0.05 planet umbra
          lit = col * mix(vec3(0.044, 0.048, 0.058), vec3(1.48, 1.38, 1.22), shadow);
          lit *= mix(0.08, 1.0, clamp(uDim, 0.0, 1.0));
          alpha = clamp(density * 0.80 * mix(0.14, 1.0, clamp(uDim, 0.0, 1.0)), 0.0, 1.0);
        } else {
          // Default Saturn variant (Orbit 06 · Joint Treasurer): 100% preserved
          // Smooth feather at inner and outer edges
          float bounds = smoothstep(0.0, 0.045, t) * (1.0 - smoothstep(0.955, 1.0, t));

          // Concentric band structure (C crepe -> B dense -> Cassini gap -> A outer -> Encke gap)
          float cRing = smoothstep(0.02, 0.16, t) * (1.0 - smoothstep(0.18, 0.24, t)) * 0.28;
          float bRing = smoothstep(0.16, 0.22, t) * (1.0 - smoothstep(0.56, 0.60, t)) * 0.92;
          float aRing = smoothstep(0.65, 0.685, t) * (1.0 - smoothstep(0.93, 0.985, t)) * 0.62;

          // Crisp Cassini Division + razor-thin Encke gap
          float cassini = 1.0 - smoothstep(0.565, 0.585, t) * (1.0 - smoothstep(0.642, 0.662, t)) * 0.94;
          float encke = 1.0 - smoothstep(0.865, 0.874, t) * (1.0 - smoothstep(0.884, 0.892, t)) * 0.82;

          // Fine engraved concentric ringlets
          float r1 = 0.5 + 0.5 * sin(t * 145.0);
          float r2 = 0.5 + 0.5 * sin(t * 320.0 + 1.3);
          float r3 = 0.5 + 0.5 * cos(t * 62.0 - 0.8);
          float ringlets = 0.72 + 0.16 * r1 + 0.09 * r2 + 0.13 * r3;

          float density = (cRing + bRing + aRing) * cassini * encke * ringlets * bounds;

          // Subtle forward-scatter glow when backlit
          float forwardScatter = pow(max(dot(toSun, -V), 0.0001), 3.2) * 0.34;

          // Champagne-silver concentric ring palette (linear RGB)
          vec3 cCrepe  = vec3(0.28, 0.27, 0.26);
          vec3 cIvory  = vec3(0.82, 0.76, 0.65);
          vec3 cSilver = vec3(0.62, 0.65, 0.70);

          vec3 col = mix(cCrepe, cIvory, smoothstep(0.14, 0.44, t));
          col = mix(col, cSilver, smoothstep(0.62, 0.90, t) * 0.62);
          col *= (0.85 + 0.22 * r3 + forwardScatter);

          // Crisp ~1.35x sunlit champagne-silver bands vs razor-dark ~0.05 planet umbra
          lit = col * mix(vec3(0.042, 0.048, 0.062), vec3(1.44, 1.38, 1.30), shadow);
          lit *= mix(0.08, 1.0, clamp(uDim, 0.0, 1.0));

          alpha = clamp(density * 0.90 * mix(0.14, 1.0, clamp(uDim, 0.0, 1.0)), 0.0, 1.0);
        }

        gl_FragColor = vec4(filmicSRGB(lit), alpha);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
}

// ---------------------------------------------------------------------------
// 7. Vacant Orbit 08 — Unformed Gravitational Socket
// ---------------------------------------------------------------------------

/**
 * Surreal unformed gravitational socket for Orbit 08 (Vacant):
 * pitch-black void center disc + delicate dashed archival rim + faint hollow
 * cyan-silver crescent catching distant sunlight + subtle breathing pulse.
 */
export function createVacantOrbitMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uSunPos: { value: new THREE.Vector3(0, 0, 0) },
      uDim: { value: 1.0 },
      uFocus: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      precision highp int;

      varying vec3 vNormalW;
      varying vec3 vNormalV;
      varying vec3 vWorldPos;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vNormalW = normalize(mat3(modelMatrix[0].xyz, modelMatrix[1].xyz, modelMatrix[2].xyz) * normal);
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      precision highp int;

      uniform float uTime;
      uniform vec3 uSunPos;
      uniform float uDim;
      uniform float uFocus;

      varying vec3 vNormalW;
      varying vec3 vNormalV;
      varying vec3 vWorldPos;

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunPos - vWorldPos);
        float mu = clamp(dot(N, V), 0.0, 1.0);

        float breath = 0.5 + 0.5 * sin(uTime * 0.95);
        float dimScale = mix(0.18, 1.0, clamp(uDim, 0.0, 1.0));
        float focusLift = mix(1.0, 1.45, clamp(uFocus, 0.0, 1.0));

        // Pitch-black hollow interior + crisp unmistakable bright white dashed silhouette circle
        vec3 voidCol = vec3(0.0, 0.0, 0.0);
        float centerMask = smoothstep(0.14, 0.28, mu);

        float viewAng = (abs(vNormalV.x) + abs(vNormalV.y) > 0.0001) ? atan(vNormalV.y, vNormalV.x) : 0.0;
        float dashPhase = fract((viewAng / 6.28318530718) * 20.0 + uTime * 0.015);
        float dash = smoothstep(0.12, 0.20, dashPhase) * (1.0 - smoothstep(0.58, 0.66, dashPhase));
        float rb = (mu - 0.16) / 0.085;
        float rimBand = exp(-rb * rb);
        float archRim = rimBand * dash * (0.85 + 0.15 * breath);

        vec3 cWhite = vec3(0.92, 0.94, 0.98);
        vec3 col = voidCol * centerMask + cWhite * archRim * 1.05 * focusLift;
        col *= dimScale;

        float alpha = clamp(max(centerMask * 0.96, archRim * 0.98) * dimScale, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
}

// ---------------------------------------------------------------------------
// 8. Protoplanetary Dust Plane (with 7 Radial Umbral Shadow Cones)
// ---------------------------------------------------------------------------

/**
 * Ultra-subtle rippled protoplanetary dust sheen on the XZ plane, warming near
 * the Sun and cooling to slate outward, carving subtle radial umbral shadow cones
 * behind each of the 7 active planets pointing straight away from the Sun.
 */
export function createDustPlaneMaterial() {
  const defaultPositions = Array.from({ length: 8 }, () => new THREE.Vector3(9999, 0, 9999));
  const defaultRadii = new Float32Array(8);

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uOpacity: { value: 0.055 },
      uPlanetPositions: { value: defaultPositions },
      uPlanetRadii: { value: defaultRadii },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      precision highp int;

      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      precision highp int;

      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uPlanetPositions[8];
      uniform float uPlanetRadii[8];

      varying vec2 vUv;
      varying vec3 vWorldPos;

      ${GLSL_NOISE}

      void main() {
        // Normalized disc coordinate from UV so fade works cleanly for any plane size
        float uvDist = length(vUv - 0.5) * 2.0;
        float outerFade = 1.0 - smoothstep(0.55, 0.98, uvDist);
        float innerCut = smoothstep(0.035, 0.14, uvDist);

        // World-space XZ ripples with subtle organic protoplanetary shear
        vec2 wxz = vWorldPos.xz;
        float ang = (abs(wxz.x) + abs(wxz.y) > 0.0001) ? atan(wxz.y, wxz.x) : 0.0;
        float ripple = 0.5 + 0.5 * sin(uvDist * 46.0 - uTime * 0.08 + sin(ang * 2.0 + uvDist * 6.0) * 0.7);
        float grain = fbm3(vec3(wxz * 0.045, uTime * 0.015));
        float density = (0.58 + 0.42 * ripple) * (0.65 + 0.55 * grain) * outerFade * innerCut;

        // Subtle radial umbral shadow cones cast straight away from the Sun behind the 7 active planets
        float shadow = 1.0;
        for (int i = 0; i < 7; i++) {
          float pr = uPlanetRadii[i];
          if (pr > 0.001) {
            vec2 pPos = uPlanetPositions[i].xz;
            float pDist = length(pPos);
            if (pDist > 0.01) {
              vec2 antiSun = pPos / pDist;
              vec2 rel = wxz - pPos;
              float along = dot(rel, antiSun);
              if (along > 0.0) {
                float perp = abs(rel.x * (-antiSun.y) + rel.y * antiSun.x);
                float coneWidth = pr * (1.02 + along * 0.045);
                float edge = smoothstep(coneWidth * 0.65, coneWidth * 1.48, perp);
                float startFade = smoothstep(0.0, pr * 0.9, along);
                float tailFade = exp(-along * 0.025);
                float umbraStrength = startFade * tailFade * 0.88;
                shadow *= mix(1.0, edge, umbraStrength);
              }
            }
          }
        }

        // Option A temperature gradient: warm ivory-amber near Sun -> cool slate outward
        vec3 cWarm = vec3(0.94, 0.70, 0.42);   // #f0b36a
        vec3 cCool = vec3(0.32, 0.44, 0.58);   // cool slate-blue
        vec3 col = mix(cWarm, cCool, smoothstep(0.10, 0.62, uvDist));

        // Shadow cones carve subtle cool darkness cleanly out of the sheen
        float alpha = clamp(density * shadow * uOpacity, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
}

// ---------------------------------------------------------------------------
// 9. Broken Archival Orbit Trail Ribbon
// ---------------------------------------------------------------------------

/**
 * Thin ring/ribbon shader where uv.x encodes angle 0..1 (0..2π) and uv.y encodes
 * width 0..1. Renders broken archival orbital arcs with a clean negative-space gap
 * (±0.025) around uPlanetAngle, a luminous warm ivory-amber wake trailing ~60°,
 * and sparse archival dashes for Orbit 08 (Vacant).
 *
 * @param {boolean} [isVacant=false]
 */
export function createOrbitTrailMaterial(isVacant = false) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uPlanetAngle: { value: 0.0 },
      uDim: { value: 1.0 },
      uFocus: { value: 0.0 },
      uTime: { value: 0.0 },
      uVacant: { value: isVacant ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      precision highp int;

      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      precision highp int;

      uniform float uPlanetAngle;
      uniform float uDim;
      uniform float uFocus;
      uniform float uTime;
      uniform float uVacant;

      varying vec2 vUv;

      const float TWO_PI = 6.28318530718;

      void main() {
        // Normalize angle (accepts any radians value seamlessly)
        float pAng = fract(uPlanetAngle / TWO_PI);
        float u = fract(vUv.x);

        // Signed shortest distance around circle (-0.5..+0.5)
        float signedDelta = fract(u - pAng + 0.5) - 0.5;
        float dist = abs(signedDelta);

        // Angular distance behind the planet (0..1, 0.167 = ~60 degrees behind)
        float behind = fract(pAng - u);

        // Clean negative-space gap (±0.025 around uPlanetAngle)
        float gap = smoothstep(0.017, 0.032, dist);

        // Razor-clean radial ribbon profile across uv.y
        float widthDist = abs(vUv.y - 0.5) * 2.0;
        float line = exp(-widthDist * widthDist * 9.5);

        float dimScale = mix(0.14, 1.0, clamp(uDim, 0.0, 1.0));
        float focusLift = mix(1.0, 1.55, clamp(uFocus, 0.0, 1.0));

        vec3 cSilver = vec3(0.68, 0.74, 0.82);    // crisp silver-white archival orbit hairline
        vec3 cAmber = vec3(0.96, 0.82, 0.60);     // warm luminous wake
        vec3 cIvory = vec3(1.00, 0.98, 0.94);     // leading wake highlight
        vec3 cCyan  = vec3(0.72, 0.84, 0.96);     // vacant orbit hairline

        vec3 col = vec3(0.0);
        float intensity = 0.0;

        if (uVacant > 0.5) {
          float dashPhase = fract(u * 48.0 + uTime * 0.003);
          float dash = smoothstep(0.08, 0.16, dashPhase) * (1.0 - smoothstep(0.50, 0.58, dashPhase));
          col = cCyan;
          intensity = dash * gap * line * 0.42 * dimScale * focusLift;
        } else {
          // Crisp, continuous luminous silver orbital ellipse (clean gap right around planet)
          float baseHairline = 0.30;

          // Luminous tapered wake trailing ~58° behind the planet
          float wakeMask = smoothstep(0.015, 0.030, behind) * smoothstep(0.22, 0.09, behind);
          float wakeTaper = exp(-max(behind - 0.022, 0.0) * 12.0);
          float wake = wakeMask * wakeTaper;

          float wakeMix = clamp(wake * 1.4, 0.0, 1.0);
          vec3 wakeCol = mix(cAmber, cIvory, pow(max(wakeTaper, 0.0001), 1.5));
          col = mix(cSilver, wakeCol, wakeMix);

          float total = max(baseHairline, wake * 0.95);
          intensity = total * gap * line * dimScale * focusLift;
        }

        // AdditiveBlending multiplies src.rgb * src.a — keep alpha = 1.0 so hairlines never double-dim!
        gl_FragColor = vec4(col * intensity, 1.0);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

// ---------------------------------------------------------------------------
// 10. Pure-Black Sky Fallback (No-Op #000000 Void)
// ---------------------------------------------------------------------------

/**
 * Clean pure-black #000000 sky-dome fallback preserved for API compatibility.
 * Zero ash, zero fog, zero nebula haze.
 */
export function createGalaxySkyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uIntensity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      precision highp int;

      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;

      void main() {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
  });
}

// ---------------------------------------------------------------------------
// 11. Crisp Ink-Black Starfield (Pinpoint Dots + 4-Point Diamond Sparkles)
// ---------------------------------------------------------------------------

/**
 * Crisp additive THREE.Points ShaderMaterial calibrated for pure #000000 space.
 *
 * Expected BufferGeometry attributes:
 *   - aSize (float)       point diameter in CSS pixels
 *   - aBrightness (float) normalized luminance multiplier
 *   - aTint (vec3)        subtle RGB tint around pure white
 *   - aPhase (float)      per-star twinkle phase offset (radians)
 *   - aSparkle (float)    0.0 = razor-sharp pinpoint star, 1.0 = diamond 4-point cross-glint
 */
export function createCrispStarfieldMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uPixelRatio: { value: 1.0 },
      uOpacity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      precision highp float;
      precision highp int;

      attribute float aSize;
      attribute float aBrightness;
      attribute vec3 aTint;
      attribute float aPhase;
      attribute float aSparkle;

      uniform float uTime;
      uniform float uPixelRatio;

      varying float vBrightness;
      varying vec3 vTint;
      varying float vPhase;
      varying float vSparkle;
      varying float vTwinkle;

      void main() {
        vBrightness = aBrightness;
        vTint = aTint;
        vPhase = aPhase;
        vSparkle = aSparkle;

        float isSparkle = step(0.5, aSparkle);
        float speed = mix(1.05, 1.75, isSparkle);
        float tw = 0.5 + 0.5 * sin(uTime * speed + aPhase);
        vTwinkle = mix(mix(0.82, 1.00, tw), mix(0.78, 1.12, tw), isSparkle);

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float minSparkSize = mix(1.0, 10.0 * uPixelRatio, isSparkle);
        gl_PointSize = clamp(max(aSize * uPixelRatio, minSparkSize), 1.0, 96.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      precision highp int;

      uniform float uTime;
      uniform float uOpacity;

      varying float vBrightness;
      varying vec3 vTint;
      varying float vPhase;
      varying float vSparkle;
      varying float vTwinkle;

      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float r = length(p);

        vec3 col = vec3(0.0);
        float alpha = 0.0;

        if (vSparkle > 0.5) {
          // Jewel-bright 4-point optical diamond cross-glint around a hot pure-white core
          float glintV = exp(-abs(p.x) * 18.0) * exp(-abs(p.y) * 2.8);
          float glintH = exp(-abs(p.y) * 18.0) * exp(-abs(p.x) * 2.8);
          float edgeFade = 1.0 - smoothstep(0.32, 0.495, max(abs(p.x), abs(p.y)));
          float crossGlint = (glintV + glintH) * edgeFade;

          float core = (1.0 - smoothstep(0.0, 0.14, r)) * 1.45 + exp(-r * 12.0) * 0.75;
          float breath = 0.94 + 0.06 * sin(uTime * 2.1 + vPhase * 1.3);
          float intensity = (core + crossGlint * 1.15 * breath) * vBrightness * vTwinkle;

          vec3 glintTint = mix(vec3(1.0), vTint, 0.25);
          col = glintTint * intensity;
          alpha = intensity * uOpacity;
        } else {
          // Crisp, unmistakably visible pure-white pinpoint star dot (full sprite utilization!)
          float dotMask = 1.0 - smoothstep(0.08, 0.48, r);
          float intensity = dotMask * dotMask * vBrightness * vTwinkle * 1.35;
          vec3 starCol = mix(vTint, vec3(1.0), 0.78);
          col = starCol * intensity;
          alpha = intensity * uOpacity;
        }

        if (alpha <= 0.003) discard;
        gl_FragColor = vec4(col, clamp(uOpacity, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}
