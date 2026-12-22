import * as THREE from '../vendor/three.module.min.js';
import {
  createSunPhotosphereMaterial,
  createSunCoronaMaterial,
  createAnamorphicFlareMaterial,
  createProminenceMaterial,
  createPlanetMaterial,
  createRingMaterial,
  createVacantOrbitMaterial,
  createDustPlaneMaterial,
  createOrbitTrailMaterial,
  createCrispStarfieldMaterial,
} from './shaders.js?v=26';
import { createOperationsCore } from './sun-core.js?v=26';

const TWO_PI = Math.PI * 2;
const DEG2RAD = Math.PI / 180;
const WORLD_UP = new THREE.Vector3(0, 1, 0);

const SUN_RADIUS = 2.6;
const INTRO_DURATION = 3.0;
const FOCUS_DURATION = 1.15;
const CLEAR_DURATION = 0.9;
const SUN_ENTER_DURATION = 1.3;
const SUN_EXIT_DURATION = 0.95;
const SUN_SUBFOCUS_DURATION = 0.85;

// Unified council scale (0.72 radius across all 8 orbits) with guaranteed collision-free clearances:
// Min 2.25u between spheres, 2.50u around Orbit 01's ring, 2.75u around Orbit 06's Saturn rings
// Asteroid belt corridor (12.60..13.55) sits cleanly between Orbits 04 and 05
const ORBIT_SPECS = [
  {
    orbit: 1,
    radius: 4.65,
    planetRadius: 0.72,
    archetype: 1,
    tiltDeg: 18,
    spinSpeed: 0.48,
    orbitSpeed: 0.135,
    startAngle: -2.45,
    ring: { innerScale: 1.28, outerScale: 1.65, variant: 'solar' },
    moons: [],
  },
  {
    orbit: 2,
    radius: 7.15,
    planetRadius: 0.72,
    archetype: 2,
    tiltDeg: 12,
    spinSpeed: -0.22,
    orbitSpeed: 0.112,
    startAngle: 2.58,
    moons: [],
  },
  {
    orbit: 3,
    radius: 9.4,
    planetRadius: 0.72,
    archetype: 3,
    tiltDeg: 19,
    spinSpeed: 0.34,
    orbitSpeed: 0.094,
    startAngle: -0.68,
    moons: [
      { dist: 1.08, size: 0.105, speed: 0.72, angle: 0.9, incl: 0.14, tone: 0.78 },
    ],
  },
  {
    orbit: 4,
    radius: 11.65,
    planetRadius: 0.72,
    archetype: 4,
    tiltDeg: 9,
    spinSpeed: 0.38,
    orbitSpeed: 0.08,
    startAngle: 3.98,
    moons: [
      { dist: 1.02, size: 0.085, speed: 1.18, angle: 2.4, incl: -0.09, tone: 0.62 },
    ],
  },
  {
    orbit: 5,
    radius: 14.55,
    planetRadius: 0.72,
    archetype: 5,
    tiltDeg: 4,
    spinSpeed: 0.56,
    orbitSpeed: 0.068,
    startAngle: 0.28,
    moons: [
      { dist: 1.08, size: 0.095, speed: 0.62, angle: 0.5, incl: 0.06, tone: 0.84 },
      { dist: 1.32, size: 0.115, speed: 0.38, angle: 3.1, incl: -0.05, tone: 0.72 },
    ],
  },
  {
    orbit: 6,
    radius: 17.3,
    planetRadius: 0.72,
    archetype: 6,
    tiltDeg: 24,
    spinSpeed: 0.4,
    orbitSpeed: 0.058,
    startAngle: -0.34,
    ring: { innerScale: 1.36, outerScale: 2.15 },
    moons: [
      { dist: 1.88, size: 0.095, speed: 0.44, angle: 1.85, incl: 0.11, tone: 0.76 },
    ],
  },
  {
    orbit: 7,
    radius: 20.05,
    planetRadius: 0.72,
    archetype: 7,
    tiltDeg: 78,
    spinSpeed: -0.32,
    orbitSpeed: 0.05,
    startAngle: 3.56,
    moons: [
      { dist: 1.1, size: 0.095, speed: -0.58, angle: 0.35, incl: 0.22, tone: 0.68 },
    ],
  },
  {
    orbit: 8,
    radius: 22.35,
    planetRadius: 0.72,
    archetype: 8,
    tiltDeg: 14,
    spinSpeed: 0.24,
    orbitSpeed: 0.042,
    startAngle: -0.82,
    advisory: true,
    vacant: false,
    moons: [],
  },
];

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutExpo(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const norm = 1 - Math.pow(2, -7.4);
  return (1 - Math.pow(2, -7.4 * t)) / norm;
}

function easeInOutCubic(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutCubic(t) {
  const inv = 1 - clamp(t, 0, 1);
  return 1 - inv * inv * inv;
}

function normalizeAngle(a) {
  const r = a % TWO_PI;
  return r < 0 ? r + TWO_PI : r;
}

function safeSetUniform(material, key, value) {
  const u = material && material.uniforms && material.uniforms[key];
  if (!u) return;
  if (u.value && typeof u.value.copy === 'function' && value && typeof value.copy === 'function') {
    u.value.copy(value);
  } else {
    u.value = value;
  }
}

/**
 * Polar ribbon geometry lying on XZ plane where uv.x encodes angle 0..1 (0..2π)
 * and uv.y encodes radial edge 0..1. Matches planet position (cos(a)*r, 0, sin(a)*r).
 */
function createPolarOrbitRibbonGeometry(radius, halfWidth, segments = 192) {
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices = new Uint16Array(segments * 6);

  const rIn = radius - halfWidth;
  const rOut = radius + halfWidth;

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const angle = u * TWO_PI;
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);

    const vBase = i * 2;
    const pBase = vBase * 3;
    const tBase = vBase * 2;

    positions[pBase] = ca * rIn;
    positions[pBase + 1] = 0;
    positions[pBase + 2] = sa * rIn;

    positions[pBase + 3] = ca * rOut;
    positions[pBase + 4] = 0;
    positions[pBase + 5] = sa * rOut;

    uvs[tBase] = u;
    uvs[tBase + 1] = 0;
    uvs[tBase + 2] = u;
    uvs[tBase + 3] = 1;

    if (i < segments) {
      const idx = i * 6;
      const a = vBase;
      const b = vBase + 1;
      const c = vBase + 2;
      const d = vBase + 3;
      indices[idx] = a;
      indices[idx + 1] = c;
      indices[idx + 2] = b;
      indices[idx + 3] = b;
      indices[idx + 4] = c;
      indices[idx + 5] = d;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}

/** Lightweight analytic solar-lit moon shader (zero Three.js lights or shadow maps). */
function createMoonMaterial(tone = 0.75) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunPos: { value: new THREE.Vector3(0, 0, 0) },
      uTone: { value: tone },
      uOpacity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunPos;
      uniform float uTone;
      uniform float uOpacity;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunPos - vWorldPos);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = dot(N, L);
        float lit = smoothstep(-0.08, 0.75, ndl);
        float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * smoothstep(-0.35, 0.4, ndl);
        vec3 col = mix(vec3(0.035, 0.04, 0.052), vec3(0.76, 0.78, 0.82) * uTone, lit);
        col += vec3(0.55, 0.68, 0.84) * rim * 0.45;
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
    transparent: true,
    depthWrite: true,
  });
}

/** Single-draw instanced asteroid belt shader with solar hemisphere lighting. */
function createAsteroidBeltMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunPos: { value: new THREE.Vector3(0, 0, 0) },
      uOpacity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vColor;
      void main() {
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(0.52, 0.54, 0.58);
        #endif
        mat4 im = instanceMatrix;
        vec4 wp = modelMatrix * im * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * mat3(im) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunPos;
      uniform float uOpacity;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vColor;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunPos - vWorldPos);
        float lit = 0.14 + 0.86 * smoothstep(-0.15, 0.85, dot(N, L));
        vec3 col = vColor * lit;
        gl_FragColor = vec4(col, uOpacity * 0.82);
      }
    `,
    transparent: true,
    depthWrite: true,
  });
}

/** Single-draw starfield & zero-G dust points shader. */
function createPointsFieldMaterial(baseSize, pixelRatio) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1.0 },
      uScale: { value: baseSize * pixelRatio },
      uDriftAmp: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aPhase;
      attribute vec3 aTint;
      uniform float uTime;
      uniform float uScale;
      uniform float uDriftAmp;
      varying float vAlpha;
      varying vec3 vTint;
      void main() {
        vec3 pos = position;
        if (uDriftAmp > 0.0) {
          pos.x += sin(uTime * 0.19 + aPhase) * uDriftAmp;
          pos.y += cos(uTime * 0.14 + aPhase * 1.37) * uDriftAmp * 0.6;
          pos.z += sin(uTime * 0.16 + aPhase * 0.83) * uDriftAmp;
        }
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        float dist = max(-mv.z, 1.0);
        gl_PointSize = clamp(aSize * uScale / dist, 0.8, 12.0);
        float twinkle = 0.84 + 0.16 * sin(uTime * (0.45 + mod(aPhase, 0.8)) + aPhase * 4.0);
        vAlpha = aAlpha * twinkle;
        vTint = aTint;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vAlpha;
      varying vec3 vTint;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        float core = pow(1.0 - d, 2.2);
        gl_FragColor = vec4(vTint, core * vAlpha * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

function createProminenceArcGeometry(radius, latRad, lonRad, spanAngle, archHeight, tubeRadius) {
  const pts = [];
  const baseDir = new THREE.Vector3(
    Math.cos(latRad) * Math.cos(lonRad),
    Math.sin(latRad),
    Math.cos(latRad) * Math.sin(lonRad)
  ).normalize();
  const helper = Math.abs(baseDir.y) > 0.85 ? new THREE.Vector3(1, 0, 0) : WORLD_UP;
  const tangent = new THREE.Vector3().crossVectors(baseDir, helper).normalize();

  const samples = 20;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const s = (t - 0.5) * spanAngle;
    const arch = Math.sin(t * Math.PI);
    const dir = baseDir
      .clone()
      .multiplyScalar(Math.cos(s))
      .addScaledVector(tangent, Math.sin(s))
      .normalize();
    pts.push(dir.multiplyScalar(radius - 0.08 + arch * archHeight));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 28, tubeRadius, 7, false);
}

export function createSolarUniverse(canvasEl, data = {}, callbacks = {}) {
  if (!canvasEl) {
    throw new Error('createSolarUniverse requires a canvas element');
  }

  const executiveOrbits = Array.isArray(data.executiveOrbits) ? data.executiveOrbits : [];
  const operationsTeams = Array.isArray(data.operationsTeams) ? data.operationsTeams : [];
  const totalOperationsCount = Array.isArray(data.allOperations)
    ? data.allOperations.length
    : operationsTeams.reduce((sum, t) => sum + (Array.isArray(t.members) ? t.members.length : 0), 0);

  const getViewportSize = () => {
    const rect = canvasEl.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || window.innerWidth || 1));
    const h = Math.max(1, Math.round(rect.height || window.innerHeight || 1));
    return { w, h };
  };

  let { w: viewW, h: viewH } = getViewportSize();
  let isMobile = viewW < 860 || (window.matchMedia && window.matchMedia('(max-width: 859px)').matches);
  const pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.75 : 2.0);

  // Renderer — zero shadow maps (all shadows analytic in GLSL)
  const renderer = new THREE.WebGLRenderer({
    canvas: canvasEl,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    stencil: false,
  });
  renderer.setClearColor(0x000000, 1);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(viewW, viewH, false);
  renderer.shadowMap.enabled = false;
  if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);

  const camera = new THREE.PerspectiveCamera(isMobile ? 48 : 42, viewW / viewH, 0.1, 400);

  // Groups
  const systemGroup = new THREE.Group();
  const sunGroup = new THREE.Group();
  const sunAtmosphereGroup = new THREE.Group();
  const starfieldGroup = new THREE.Group();
  scene.add(starfieldGroup);
  scene.add(systemGroup);
  scene.add(sunGroup);
  scene.add(sunAtmosphereGroup);

  // Track disposables cleanly
  const geometries = [];
  const materials = [];
  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };
  const trackMat = (m) => {
    materials.push(m);
    return m;
  };

  // --- Crisp Multi-Magnitude White Pinpoint Starfield (1,850 stars) & Foreground Zero-G Dust (65 motes) ---
  const rng = mulberry32(20261222);

  function buildPointsField(count, generator, baseSize, driftAmp) {
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);
    const phases = new Float32Array(count);
    const tints = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const p = generator(i);
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
      sizes[i] = p.size;
      alphas[i] = p.alpha;
      phases[i] = p.phase;
      tints[i * 3] = p.r;
      tints[i * 3 + 1] = p.g;
      tints[i * 3 + 2] = p.b;
    }

    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aTint', new THREE.BufferAttribute(tints, 3));

    const mat = trackMat(createPointsFieldMaterial(baseSize, pixelRatio));
    safeSetUniform(mat, 'uDriftAmp', driftAmp);
    return { mesh: new THREE.Points(geo, mat), mat };
  }

  function buildCrispStarfield(pixelRatioVal) {
    const fineCount = 1900;
    const brightCount = 520;
    const heroCount = 42;
    const totalCount = fineCount + brightCount + heroCount;

    const positions = new Float32Array(totalCount * 3);
    const sizes = new Float32Array(totalCount);
    const brightnesses = new Float32Array(totalCount);
    const phases = new Float32Array(totalCount);
    const sparkles = new Float32Array(totalCount);
    const tints = new Float32Array(totalCount * 3);

    for (let i = 0; i < totalCount; i++) {
      const u = rng();
      const v = rng();
      const theta = u * TWO_PI;
      const phi = Math.acos(2 * v - 1);
      const radius = 95 + rng() * 95;
      const sinPhi = Math.sin(phi);

      positions[i * 3] = radius * sinPhi * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi);
      positions[i * 3 + 2] = radius * sinPhi * Math.sin(theta);

      phases[i] = rng() * TWO_PI * 3;

      const tintRoll = rng();
      let r = 1.0;
      let g = 1.0;
      let b = 1.0;

      if (i < fineCount) {
        sizes[i] = 1.8 + rng() * 1.1;
        brightnesses[i] = 0.45 + rng() * 0.40;
        sparkles[i] = 0.0;
        if (tintRoll < 0.24) {
          r = 0.88;
          g = 0.94;
          b = 1.0;
        } else if (tintRoll < 0.40) {
          r = 1.0;
          g = 0.96;
          b = 0.90;
        }
      } else if (i < fineCount + brightCount) {
        sizes[i] = 3.0 + rng() * 1.4;
        brightnesses[i] = 0.85 + rng() * 0.15;
        sparkles[i] = 0.0;
        if (tintRoll < 0.28) {
          r = 0.89;
          g = 0.95;
          b = 1.0;
        } else if (tintRoll < 0.44) {
          r = 1.0;
          g = 0.96;
          b = 0.90;
        }
      } else {
        sizes[i] = 12.0 + rng() * 6.5;
        brightnesses[i] = 1.0;
        sparkles[i] = 1.0;
        if (tintRoll < 0.38) {
          r = 0.85;
          g = 0.93;
          b = 1.0;
        } else if (tintRoll < 0.62) {
          r = 1.0;
          g = 0.95;
          b = 0.86;
        }
      }

      tints[i * 3] = r;
      tints[i * 3 + 1] = g;
      tints[i * 3 + 2] = b;
    }

    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aBrightness', new THREE.BufferAttribute(brightnesses, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSparkle', new THREE.BufferAttribute(sparkles, 1));
    geo.setAttribute('aTint', new THREE.BufferAttribute(tints, 3));

    const mat = trackMat(createCrispStarfieldMaterial());
    safeSetUniform(mat, 'uPixelRatio', pixelRatioVal);
    safeSetUniform(mat, 'uOpacity', 1.0);
    return { mesh: new THREE.Points(geo, mat), mat };
  }

  const deepStars = buildCrispStarfield(pixelRatio);
  deepStars.mesh.frustumCulled = false;
  starfieldGroup.add(deepStars.mesh);

  const fgDust = buildPointsField(
    65,
    () => {
      const r = 3.8 + rng() * 21.0;
      const a = rng() * TWO_PI;
      return {
        x: Math.cos(a) * r,
        y: (rng() - 0.5) * 14,
        z: Math.sin(a) * r,
        size: 0.9 + rng() * 1.4,
        alpha: 0.08 + rng() * 0.18,
        phase: rng() * TWO_PI * 3,
        r: 0.72,
        g: 0.77,
        b: 0.84,
      };
    },
    115,
    0.55
  );
  starfieldGroup.add(fgDust.mesh);

  // --- Operations Sun (origin, radius 2.6) ---
  const sunGeo = trackGeo(new THREE.SphereGeometry(SUN_RADIUS, 48, 36));
  const sunMat = trackMat(createSunPhotosphereMaterial());
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  sunMesh.name = 'operations-sun';
  sunMesh.userData = { type: 'sun' };
  sunGroup.add(sunMesh);

  // Slightly generous invisible hit sphere for effortless clicking
  const sunHitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
  const sunHitMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(SUN_RADIUS * 1.24, 20, 14)),
    sunHitMat
  );
  sunHitMesh.userData = { type: 'sun' };
  sunGroup.add(sunHitMesh);

  // 3 delicate, tight orange prominence arcs hugging the Sun's limb
  const prominenceConfigs = [
    { lat: 0.22, lon: -0.35, span: 0.42, height: 0.44, tube: 0.042, phase: 0.0 },
    { lat: -0.32, lon: 1.95, span: 0.48, height: 0.50, tube: 0.046, phase: 2.1 },
    { lat: 0.40, lon: 4.15, span: 0.40, height: 0.42, tube: 0.040, phase: 4.2 },
  ];
  const prominenceMats = [];
  for (const cfg of prominenceConfigs) {
    const geo = trackGeo(
      createProminenceArcGeometry(SUN_RADIUS, cfg.lat, cfg.lon, cfg.span, cfg.height, cfg.tube)
    );
    const mat = trackMat(createProminenceMaterial());
    safeSetUniform(mat, 'uPhase', cfg.phase);
    safeSetUniform(mat, 'uOpacity', 0.64);
    prominenceMats.push(mat);
    const arc = new THREE.Mesh(geo, mat);
    arc.renderOrder = 2;
    sunGroup.add(arc);
  }

  // Corona Halo & Horizontal Anamorphic Flare disabled per lookdev (clean molten-orange orb, zero glare)
  const coronaMat = trackMat(createSunCoronaMaterial());
  const coronaMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(15.2, 15.2)), coronaMat);
  coronaMesh.renderOrder = 3;
  coronaMesh.visible = false;
  sunAtmosphereGroup.add(coronaMesh);

  const flareMat = trackMat(createAnamorphicFlareMaterial());
  safeSetUniform(flareMat, 'uIntensity', 0.0);
  const flareMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(25.0, 2.75)), flareMat);
  flareMesh.renderOrder = 4;
  flareMesh.visible = false;
  sunAtmosphereGroup.add(flareMesh);

  // --- Operations Core (25 stars across 5 uneven constellations inside the Sun) ---
  const operationsCore = createOperationsCore(operationsTeams);
  scene.add(operationsCore.group);
  operationsCore.setVisibilityProgress(0);

  // --- Protoplanetary Dust Plane (live radial planet shadows) ---
  const dustPlanetPositions = Array.from({ length: 8 }, () => new THREE.Vector3(9999, 0, 9999));
  const dustPlanetRadii = new Float32Array(8);
  const dustMat = trackMat(createDustPlaneMaterial());
  safeSetUniform(dustMat, 'uOpacity', 0.0);
  if (dustMat.uniforms && dustMat.uniforms.uPlanetPositions) {
    dustMat.uniforms.uPlanetPositions.value = dustPlanetPositions;
  }
  if (dustMat.uniforms && dustMat.uniforms.uPlanetRadii) {
    dustMat.uniforms.uPlanetRadii.value = dustPlanetRadii;
  }
  const dustGeo = trackGeo(new THREE.PlaneGeometry(41, 41));
  dustGeo.rotateX(-Math.PI / 2);
  const dustMesh = new THREE.Mesh(dustGeo, dustMat);
  dustMesh.position.y = -0.06;
  dustMesh.renderOrder = 0;
  dustMesh.visible = false;
  systemGroup.add(dustMesh);

  // --- Fine Sparkling Asteroid Belt (r = 12.60..13.55, single InstancedMesh) ---
  const ASTEROID_COUNT = 340;
  const asteroidGeo = trackGeo(new THREE.IcosahedronGeometry(1, 0));
  const asteroidMat = trackMat(createAsteroidBeltMaterial());
  const asteroidMesh = new THREE.InstancedMesh(asteroidGeo, asteroidMat, ASTEROID_COUNT);
  asteroidMesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  const asteroidDummy = new THREE.Object3D();
  const asteroidColor = new THREE.Color();
  for (let i = 0; i < ASTEROID_COUNT; i++) {
    const r = 12.6 + Math.pow(rng(), 0.92) * 0.95;
    const angle = rng() * TWO_PI;
    const y = (rng() - 0.5) * 0.28;
    asteroidDummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    asteroidDummy.rotation.set(rng() * TWO_PI, rng() * TWO_PI, rng() * TWO_PI);
    const base = 0.015 + Math.pow(rng(), 2.0) * 0.032;
    asteroidDummy.scale.set(
      base * (0.75 + rng() * 0.7),
      base * (0.55 + rng() * 0.65),
      base * (0.75 + rng() * 0.7)
    );
    asteroidDummy.updateMatrix();
    asteroidMesh.setMatrixAt(i, asteroidDummy.matrix);
    const lum = 0.34 + rng() * 0.42;
    const warm = (rng() - 0.5) * 0.04;
    asteroidColor.setRGB(lum + warm, lum, lum - warm * 0.6);
    asteroidMesh.setColorAt(i, asteroidColor);
  }
  asteroidMesh.instanceMatrix.needsUpdate = true;
  if (asteroidMesh.instanceColor) asteroidMesh.instanceColor.needsUpdate = true;
  systemGroup.add(asteroidMesh);

  // --- Shared Moon Geometry ---
  const sharedMoonGeo = trackGeo(new THREE.SphereGeometry(1, 20, 14));
  const planetHitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));

  // --- 8 Executive Planets, Broken Orbit Trails, Rings, Moons & Vacant Dust Halo ---
  const sunOrigin = new THREE.Vector3(0, 0, 0);
  const planets = ORBIT_SPECS.map((spec, idx) => {
    const orbitData =
      executiveOrbits.find((item) => item && item.orbit === spec.orbit) ||
      executiveOrbits[idx] ||
      {
        orbit: spec.orbit,
        id: `exec-0${spec.orbit}`,
        code: `ORB-0${spec.orbit}`,
        role: spec.vacant ? 'Executive Member' : `Orbit 0${spec.orbit}`,
        name: spec.vacant ? 'Position Open' : `Member 0${spec.orbit}`,
        vacant: Boolean(spec.vacant),
      };

    const isVacant = Boolean(spec.vacant || orbitData.vacant);
    const isDashedTrack = Boolean(isVacant || spec.advisory || orbitData.isAdvisor);

    // Broken tapered orbital trail ribbon on XZ plane (refined dashed archival trajectory for Advisory Orbit 08)
    const trailHalfW = isDashedTrack ? 0.058 : 0.05;
    const trailGeo = trackGeo(createPolarOrbitRibbonGeometry(spec.radius, trailHalfW, 192));
    const trailMat = trackMat(createOrbitTrailMaterial(isDashedTrack));
    safeSetUniform(trailMat, 'uVacant', isDashedTrack ? 1.0 : 0.0);
    safeSetUniform(trailMat, 'uPlanetAngle', normalizeAngle(spec.startAngle));
    const trailMesh = new THREE.Mesh(trailGeo, trailMat);
    trailMesh.position.y = -0.015;
    trailMesh.renderOrder = 1;
    systemGroup.add(trailMesh);

    // Planet anchor group moves along the orbit; tiltGroup applies axial obliquity
    const anchorGroup = new THREE.Group();
    const tiltGroup = new THREE.Group();
    tiltGroup.rotation.z = spec.tiltDeg * DEG2RAD;
    anchorGroup.add(tiltGroup);
    systemGroup.add(anchorGroup);

    const sphereGeo = trackGeo(new THREE.SphereGeometry(spec.planetRadius, 48, 36));
    const planetMat = trackMat(
      isVacant ? createVacantOrbitMaterial() : createPlanetMaterial({ archetype: spec.archetype })
    );
    safeSetUniform(planetMat, 'uSunPos', sunOrigin);

    const mesh = new THREE.Mesh(sphereGeo, planetMat);
    mesh.userData = { type: 'exec', orbit: spec.orbit };
    tiltGroup.add(mesh);

    // Generous invisible hit sphere for effortless hover/tap on fast inner planets
    const hitSphere = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(Math.max(spec.planetRadius * 1.65, 1.08), 14, 10)),
      planetHitMat
    );
    hitSphere.userData = { type: 'exec', orbit: spec.orbit };
    anchorGroup.add(hitSphere);

    // Orbit 01 refined solar ring & Orbit 06 translucent Saturn rings (analytic planet shadow)
    let ringMat = null;
    if (spec.ring) {
      const innerR = spec.planetRadius * spec.ring.innerScale;
      const outerR = spec.planetRadius * spec.ring.outerScale;
      const ringGeo = trackGeo(new THREE.RingGeometry(innerR, outerR, 128, 1));
      ringMat = trackMat(
        spec.ring.variant
          ? createRingMaterial(spec.planetRadius, innerR, outerR, { variant: spec.ring.variant })
          : createRingMaterial(spec.planetRadius, innerR, outerR)
      );
      safeSetUniform(ringMat, 'uSunPos', sunOrigin);
      safeSetUniform(ringMat, 'uPlanetRadius', spec.planetRadius);
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.renderOrder = 2;
      tiltGroup.add(ringMesh);
    }

    // Orbit 08 uncoalesced silver dust motes halo
    let vacantHaloMat = null;
    let vacantHaloMesh = null;
    if (isVacant) {
      const halo = buildPointsField(
        135,
        () => {
          const r = spec.planetRadius * (1.1 + rng() * 0.92);
          const a = rng() * TWO_PI;
          const elev = (rng() - 0.5) * 0.85;
          return {
            x: Math.cos(a) * r,
            y: elev * spec.planetRadius,
            z: Math.sin(a) * r,
            size: 0.75 + rng() * 1.45,
            alpha: 0.28 + rng() * 0.52,
            phase: rng() * TWO_PI * 3,
            r: 0.78,
            g: 0.82,
            b: 0.88,
          };
        },
        135,
        0.09
      );
      vacantHaloMesh = halo.mesh;
      vacantHaloMat = halo.mat;
      vacantHaloMesh.visible = false;
      anchorGroup.add(vacantHaloMesh);
    }

    // Orbiting moons
    const moons = spec.moons.map((m) => {
      const moonMat = trackMat(createMoonMaterial(m.tone));
      const moonMesh = new THREE.Mesh(sharedMoonGeo, moonMat);
      moonMesh.scale.setScalar(m.size);
      anchorGroup.add(moonMesh);
      return {
        ...m,
        mesh: moonMesh,
        mat: moonMat,
      };
    });

    const entry = {
      spec,
      data: orbitData,
      isVacant,
      angle: spec.startAngle,
      spinAngle: rng() * TWO_PI,
      dimValue: 1,
      focusValue: 0,
      worldPos: new THREE.Vector3(
        Math.cos(spec.startAngle) * spec.radius,
        0,
        Math.sin(spec.startAngle) * spec.radius
      ),
      anchorGroup,
      tiltGroup,
      mesh,
      hitSphere,
      planetMat,
      trailMat,
      ringMat,
      vacantHaloMat,
      vacantHaloMesh,
      moons,
    };

    anchorGroup.position.copy(entry.worldPos);
    dustPlanetPositions[idx].copy(entry.worldPos);
    dustPlanetRadii[idx] = spec.planetRadius * (isVacant ? 0.5 : 1.0);
    return entry;
  });

  // Collect clickable meshes for raycasting
  const systemHitTargets = [sunHitMesh, ...planets.map((p) => p.hitSphere)];

  // Pre-compile shaders once to eliminate first-zoom stutter
  renderer.compile(scene, camera);

  // --- Interaction & Animation State ---
  let mode = 'system'; // 'system' | 'planet' | 'sun'
  let focusedOrbit = null; // 1..8
  let activeTeamFilter = 'all';
  let focusedMemberId = null;
  let hoveredTarget = null; // { type: 'exec' | 'sun' | 'op', id }
  let paused = false;
  let cinemaMode = false;
  let cinemaElapsed = 0;
  let cinemaBassSmooth = 0;
  let destroyed = false;
  let rafId = 0;
  let elapsed = 0;
  let lastNow = performance.now();

  // Orbital motion & magnetic hover brake
  let orbitalSpeedScale = 1.0;

  // Overview camera orbit offsets (scrubbed via drag with inertia)
  let overviewYawOffset = 0.16;
  let overviewPitchOffset = 0;
  let overviewVelYaw = 0;
  let overviewVelPitch = 0;

  // Focused planet drag orbit (±180° yaw, ±48° pitch)
  let focusYawOffset = 0;
  let focusPitchOffset = 0.12;
  let focusVelYaw = 0;
  let focusVelPitch = 0;

  function getSunAllDist() {
    const aspect = Math.max(0.45, viewW / Math.max(1, viewH));
    const base = isMobile ? 38.0 : 33.5;
    return base / Math.min(1, aspect / 1.42);
  }

  // Sun core drag orbit
  let sunYaw = 0.28;
  let sunPitch = 0.14;
  let sunVelYaw = 0;
  let sunVelPitch = 0;
  let sunZoomDist = getSunAllDist();

  // Sun dive crossfade progress (0 = system, 1 = deep inside Sun Core)
  let sunDiveProgress = 0;
  let sunDiveStart = 0;
  let sunDiveTarget = 0;

  // Camera transition state (100% interruptible)
  let camTrans = null;
  // { kind: 'intro'|'focus'|'clear'|'enterSun'|'exitSun'|'sunSub', t, duration, p0, p1, p2, t0, t1, targetMemberId, targetTeamId }

  // Pointer & drag tracking
  let isPointerDown = false;
  let isDragging = false;
  let downX = 0;
  let downY = 0;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let pointerActive = false;
  const pointerNDC = new THREE.Vector2(-10, -10);
  const pointerClient = { x: 0, y: 0 };
  const raycaster = new THREE.Raycaster();

  // Reusable scratch vectors/quaternions (zero hot-loop GC)
  const _camPos = new THREE.Vector3();
  const _camTarget = new THREE.Vector3();
  const _camForward = new THREE.Vector3();
  const _camRight = new THREE.Vector3();
  const _camUp = new THREE.Vector3();
  const _vA = new THREE.Vector3();
  const _vB = new THREE.Vector3();
  const _vC = new THREE.Vector3();
  const _vD = new THREE.Vector3();
  const _qA = new THREE.Quaternion();
  const _qRoll = new THREE.Quaternion();
  const _zAxis = new THREE.Vector3(0, 0, 1);
  const _proj = new THREE.Vector3();
  const _sunAnchorTmp = new THREE.Vector3();

  // Pre-allocate projected label objects to avoid GC churn
  const labelBuffer = [];
  const ensureLabelSlot = (index) => {
    if (!labelBuffer[index]) {
      labelBuffer[index] = {
        id: '',
        type: 'exec',
        text: '',
        subtext: '',
        x: 0,
        y: 0,
        visible: false,
        active: false,
        dimmed: false,
        vacant: false,
      };
    }
    return labelBuffer[index];
  };

  // --- Camera Pose Solvers (Pitch-Aware: all 8 orbits stay 100% inside viewport even in top-down!) ---
  const OUTER_ORBIT_BOUND = 23.3;

  // Smooth inertial zoom state (1.0 = default framing; <1 = zoomed in deep, >1 = zoomed out)
  let zoomTarget = 1.0;
  let zoomCurrent = 1.0;
  let zoomPortalCooldownUntil = 0;
  const activePointers = new Map();
  let lastPinchDist = 0;

  function getZoomBounds() {
    if (mode === 'planet') return [0.58, 2.15];
    if (mode === 'sun') return [0.52, 1.7];
    return [0.34, 1.9];
  }

  function applyZoomFactor(factor) {
    const now = performance.now();
    // Ignore residual trackpad/wheel inertia immediately after a Sun portal transition
    if (now < zoomPortalCooldownUntil || (camTrans && (camTrans.kind === 'enterSun' || camTrans.kind === 'exitSun'))) {
      return;
    }
    const [minZ, maxZ] = getZoomBounds();
    const next = zoomTarget * factor;

    // Seamless Zoom-Through-the-Sun Portal:
    // Pushing deep past the inner zoom limit in System Overview plunges straight into the Operations Sun!
    if (
      mode === 'system' &&
      !camTrans &&
      factor < 0.99 &&
      zoomTarget <= minZ + 0.02 &&
      next <= minZ
    ) {
      zoomPortalCooldownUntil = now + 1500;
      enterSun('all');
      return;
    }

    // Pulling all the way back out inside ALL·25 Sun Core erupts smoothly back to the Solar System!
    if (
      mode === 'sun' &&
      activeTeamFilter === 'all' &&
      !focusedMemberId &&
      !camTrans &&
      factor > 1.01 &&
      zoomTarget >= maxZ - 0.03 &&
      next >= maxZ
    ) {
      zoomPortalCooldownUntil = now + 1500;
      exitSun();
      return;
    }

    zoomTarget = clamp(next, minZ, maxZ);
    if (camTrans && (camTrans.kind === 'intro' || camTrans.kind === 'clear' || camTrans.kind === 'sunSub')) {
      camTrans = null;
    }
  }

  function zoomIn() {
    applyZoomFactor(0.84);
  }

  function zoomOut() {
    applyZoomFactor(1.19);
  }

  function resetZoom() {
    zoomTarget = 1.0;
  }

  function getOverviewDistance(pitchRad) {
    const tanHalfV = Math.tan((camera.fov * DEG2RAD) * 0.5);
    const aspect = Math.max(0.42, viewW / Math.max(1, viewH));
    const tanHalfH = tanHalfV * aspect;

    // Account for both sin(pitch) vertical expansion AND near-edge perspective + top/bottom HUD safe zone
    const sinP = Math.sin(pitchRad);
    const cosP = Math.cos(pitchRad);
    const topDownT = smoothstep(0.48, 0.92, sinP);
    const hudMargin = 1.22 + (1.52 - 1.22) * topDownT;
    const projHalfH = OUTER_ORBIT_BOUND * (0.20 + 0.80 * sinP);
    const nearPerspectivePad = OUTER_ORBIT_BOUND * cosP * 0.35 * topDownT;
    const distV = (projHalfH * hudMargin) / tanHalfV + nearPerspectivePad;

    // Horizontal fit (capped gently on narrow portrait phones so planets stay tappable)
    const distH = isMobile
      ? Math.min((OUTER_ORBIT_BOUND * 1.05) / tanHalfH, 56.0)
      : (OUTER_ORBIT_BOUND * 1.14) / tanHalfH;

    return Math.max(distV, distH);
  }

  function computeOverviewPose(outPos, outTarget, timeBreath = 0) {
    const basePitch = (isMobile ? 34 : 31) * DEG2RAD;
    const pitch = clamp(basePitch + overviewPitchOffset, 8 * DEG2RAD, 66 * DEG2RAD);
    const breathYaw = cinemaMode ? 0 : Math.sin(timeBreath * 0.17) * (1.8 * DEG2RAD);
    const yaw = overviewYawOffset + breathYaw;
    const breathZoom = cinemaMode ? 1.0 : 1 + Math.sin(timeBreath * 0.23 + 0.9) * 0.035;
    const dist = getOverviewDistance(pitch) * zoomCurrent * breathZoom;

    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const sy = Math.sin(yaw);
    const cy = Math.cos(yaw);

    // Direction from target toward camera
    _vA.set(cp * sy, sp, cp * cy).normalize();

    // Build camera orthonormal basis for NDC-exact Sun framing
    _camRight.crossVectors(WORLD_UP, _vA).normalize();
    _camUp.crossVectors(_vA, _camRight).normalize();

    const halfH = dist * Math.tan((camera.fov * DEG2RAD) * 0.5);
    const halfW = halfH * camera.aspect;

    // Desktop: Sun anchored left-lower (centered slightly on square screens so all 8 orbits fit cleanly)
    // Mobile: centered X, slightly upper (~50% X, 42% Y -> NDC 0.0, +0.16)
    const sunNdcX = 0.0;
    const sunNdcY = isMobile ? 0.10 : 0.0;

    outTarget
      .set(0, 0, 0)
      .addScaledVector(_camRight, -sunNdcX * halfW)
      .addScaledVector(_camUp, -sunNdcY * halfH);

    outPos.copy(outTarget).addScaledVector(_vA, dist);
  }

  function computePlanetFocusPose(planet, outPos, outTarget, sideSign = 1) {
    const pPos = planet.worldPos;
    const r = planet.spec.planetRadius;

    // Crescent/rim-lit phase angle (~85° relative to Sun)
    _vB.copy(sunOrigin).sub(pPos);
    if (_vB.lengthSq() < 1e-5) _vB.set(-1, 0, 0);
    _vB.normalize(); // toSun

    _vC.crossVectors(WORLD_UP, _vB).normalize(); // orbital side vector
    if (sideSign < 0) _vC.negate();

    const phaseAngle = 85 * DEG2RAD + focusYawOffset;
    const cp = Math.cos(focusPitchOffset);
    const sp = Math.sin(focusPitchOffset);

    // Vector from planet to camera
    _vD
      .set(0, 0, 0)
      .addScaledVector(_vB, Math.cos(phaseAngle) * cp)
      .addScaledVector(_vC, Math.sin(phaseAngle) * cp)
      .addScaledVector(WORLD_UP, sp)
      .normalize();

    // Option 2 (80/20 Crisp Dimmed Stage) for all 8 Executive Orbits on desktop:
    // Zoom out and center the entire planet (including rings) cleanly inside the left 20% wing
    const isSplitStage = !isMobile;

    const ringOuterScale = planet.spec.ring ? planet.spec.ring.outerScale : 1.0;
    const tanHalfFov = Math.tan((camera.fov * DEG2RAD) * 0.5);
    let dist;
    let ndcX;
    let ndcY;

    if (isSplitStage) {
      const leftStripPx = Math.max(160, viewW - Math.min(viewW * 0.80, 1180));
      const leftStripFrac = leftStripPx / Math.max(1, viewW);
      const outerR = r * Math.max(1.0, ringOuterScale);
      const stripFill = ringOuterScale > 1.0 ? 0.72 : 0.56;
      const distForStrip =
        outerR / (leftStripFrac * stripFill * tanHalfFov * Math.max(camera.aspect, 0.5));
      const distForHeight = (outerR * 2.0) / (0.30 * 2.0 * tanHalfFov);
      dist = Math.max(distForStrip, distForHeight);
      // Dead-center horizontally inside the visible left strip, vertically aligned with portrait
      ndcX = -1.0 + leftStripFrac;
      ndcY = 0.0;
    } else {
      // Fill ~46% of viewport height (pad ringed Orbits 01 & 06 so rings frame whole)
      const fillRatio =
        planet.spec.orbit === 6
          ? 0.3
          : planet.spec.orbit === 1
            ? 0.34
            : planet.spec.orbit === 8
              ? 0.38
              : 0.46;
      const effectiveRadius =
        planet.spec.orbit === 6 ? r * 1.48 : planet.spec.orbit === 1 ? r * 1.24 : r;
      dist = (effectiveRadius * 2.0) / (fillRatio * 2.0 * tanHalfFov);
      // Guarantee ringed planets fit comfortably inside narrow portrait mobile viewports
      if (ringOuterScale > 1.0) {
        const neededHalfW = r * ringOuterScale * 1.22;
        const minDistForWidth = neededHalfW / (tanHalfFov * Math.max(camera.aspect, 0.35));
        if (minDistForWidth > dist) dist = minDistForWidth;
      }
      ndcX = isMobile ? 0.0 : -0.34;
      ndcY = isMobile ? 0.24 : 0.02;
    }
    dist *= zoomCurrent;

    _camRight.crossVectors(WORLD_UP, _vD).normalize();
    _camUp.crossVectors(_vD, _camRight).normalize();

    const halfH = dist * tanHalfFov;
    const halfW = halfH * camera.aspect;

    outTarget
      .copy(pPos)
      .addScaledVector(_camRight, -ndcX * halfW)
      .addScaledVector(_camUp, -ndcY * halfH);

    outPos.copy(outTarget).addScaledVector(_vD, dist);
  }

  function computeSunCameraPose(outPos, outTarget, centerVec, dist) {
    const pitch = clamp(sunPitch, -58 * DEG2RAD, 58 * DEG2RAD);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    _vA.set(cp * Math.sin(sunYaw), sp, cp * Math.cos(sunYaw)).normalize();
    outTarget.copy(centerVec);
    outPos.copy(outTarget).addScaledVector(_vA, dist);
  }

  function computeSunMemberFocusPose(starPos, outPos, outTarget, zoomMul = 1) {
    const dist = (isMobile ? 7.8 : 11.4) * zoomMul;
    computeSunCameraPose(outPos, outTarget, starPos, dist);
    if (!isMobile) {
      const leftStripPx = Math.max(160, viewW - Math.min(viewW * 0.80, 1180));
      const leftStripFrac = leftStripPx / Math.max(1, viewW);
      const ndcX = -1.0 + leftStripFrac;
      const tanHalfFov = Math.tan((camera.fov * DEG2RAD) * 0.5);
      const halfW = dist * tanHalfFov * camera.aspect;
      _vA.copy(outPos).sub(outTarget).normalize();
      _camRight.crossVectors(WORLD_UP, _vA).normalize();
      outTarget.addScaledVector(_camRight, -ndcX * halfW);
      outPos.copy(outTarget).addScaledVector(_vA, dist);
    }
  }

  // Choose natural side (left or right of Sun line) closest to current camera for Bézier fly-by
  let currentFocusSide = 1;
  function pickBestFocusSide(planet) {
    const p1 = new THREE.Vector3();
    const p2 = new THREE.Vector3();
    const t1 = new THREE.Vector3();
    const t2 = new THREE.Vector3();
    computePlanetFocusPose(planet, p1, t1, 1);
    computePlanetFocusPose(planet, p2, t2, -1);
    return p1.distanceToSquared(camera.position) <= p2.distanceToSquared(camera.position) ? 1 : -1;
  }

  // --- Initial Opening Crane Arrival (3.0s) ---
  function startIntro() {
    mode = 'system';
    focusedOrbit = null;
    focusedMemberId = null;
    overviewYawOffset = 0.16;
    overviewPitchOffset = 0;
    overviewVelYaw = 0;
    overviewVelPitch = 0;
    zoomTarget = 1.0;
    sunDiveStart = sunDiveProgress;
    sunDiveTarget = 0;

    const endPos = new THREE.Vector3();
    const endTarget = new THREE.Vector3();
    computeOverviewPose(endPos, endTarget, 0);

    // Dramatic crescent sweep past the outer edge settling into oblique overview
    const startPos = new THREE.Vector3(
      endPos.x + (isMobile ? 13 : 19),
      endPos.y + (isMobile ? 11 : 8.5),
      endPos.z + (isMobile ? 20 : 17)
    );
    const ctrlPos = new THREE.Vector3(
      (startPos.x + endPos.x) * 0.5 + 6,
      (startPos.y + endPos.y) * 0.5 + 5,
      (startPos.z + endPos.z) * 0.5 - 3
    );
    const startTarget = new THREE.Vector3(7.6, -0.9, 1.1);

    camera.position.copy(startPos);
    _camTarget.copy(startTarget);

    camTrans = {
      kind: 'intro',
      t: 0,
      duration: INTRO_DURATION,
      p0: startPos,
      p1: ctrlPos,
      p2: endPos,
      t0: startTarget,
      t1: endTarget,
    };

    callbacks.onViewChange?.('system');
  }

  // --- Controller Methods ---
  function focusExecutive(orbitNumber) {
    const planet = planets.find((p) => p.spec.orbit === Number(orbitNumber));
    if (!planet) return;

    const wasSun = mode === 'sun';
    mode = 'planet';
    focusedOrbit = planet.spec.orbit;
    focusedMemberId = null;
    operationsCore.setFocusedMember(null);

    focusYawOffset = 0;
    focusPitchOffset = 0.12;
    focusVelYaw = 0;
    focusVelPitch = 0;
    zoomTarget = 1.0;
    zoomCurrent = 1.0;

    currentFocusSide = pickBestFocusSide(planet);

    const p0 = camera.position.clone();
    const t0 = _camTarget.clone();
    const p2 = new THREE.Vector3();
    const t1 = new THREE.Vector3();
    computePlanetFocusPose(planet, p2, t1, currentFocusSide);

    // Arc gracefully above plane and outside Sun exclusion zone
    const p1 = new THREE.Vector3().addVectors(p0, p2).multiplyScalar(0.5);
    const horizDist = Math.hypot(p1.x, p1.z);
    if (horizDist < 5.8) {
      const pushDir = horizDist > 0.01 ? p1.clone().setY(0).normalize() : new THREE.Vector3(0, 0, 1);
      p1.addScaledVector(pushDir, 6.4 - horizDist);
    }
    p1.y = Math.max(p1.y, Math.max(p0.y, p2.y) * 0.65 + 3.2);

    sunDiveStart = sunDiveProgress;
    sunDiveTarget = 0;

    camTrans = {
      kind: 'focus',
      t: 0,
      duration: wasSun ? SUN_EXIT_DURATION + 0.25 : FOCUS_DURATION,
      p0,
      p1,
      p2,
      t0,
      t1,
      orbit: planet.spec.orbit,
    };

    callbacks.onViewChange?.('planet');
    callbacks.onSelectExecutive?.(planet.data);
  }

  function clearFocus() {
    if (mode === 'sun') {
      if (focusedMemberId) {
        setSunTeamFilter(activeTeamFilter);
        return;
      }
      exitSun();
      return;
    }
    const prevMode = mode;
    mode = 'system';
    focusedOrbit = null;
    focusedMemberId = null;
    operationsCore.setFocusedMember(null);
    overviewVelYaw = 0;
    overviewVelPitch = 0;
    zoomTarget = 1.0;

    const p0 = camera.position.clone();
    const t0 = _camTarget.clone();
    const p2 = new THREE.Vector3();
    const t1 = new THREE.Vector3();
    computeOverviewPose(p2, t1, elapsed);
    const p1 = new THREE.Vector3().addVectors(p0, p2).multiplyScalar(0.5);
    p1.y += 2.6;

    sunDiveStart = sunDiveProgress;
    sunDiveTarget = 0;

    camTrans = {
      kind: 'clear',
      t: 0,
      duration: CLEAR_DURATION,
      p0,
      p1,
      p2,
      t0,
      t1,
    };

    if (prevMode !== 'system') {
      callbacks.onViewChange?.('system');
    }
  }

  function enterSun(teamId = 'all') {
    const nextFilter = teamId || 'all';
    mode = 'sun';
    focusedOrbit = null;
    focusedMemberId = null;
    activeTeamFilter = nextFilter;
    operationsCore.setTeamFilter(activeTeamFilter);
    operationsCore.setFocusedMember(null);

    sunVelYaw = 0;
    sunVelPitch = 0;
    zoomTarget = 1.0;
    zoomCurrent = 1.0;
    setHover(null);
    sunZoomDist = nextFilter === 'all' ? getSunAllDist() : isMobile ? 15.8 : 13.8;

    const focusCenter = new THREE.Vector3(0, 0, 0);
    if (nextFilter !== 'all') {
      operationsCore.getTeamFocusPoint(nextFilter, focusCenter);
    }

    const p0 = camera.position.clone();
    const t0 = _camTarget.clone();
    const p2 = new THREE.Vector3();
    const t1 = new THREE.Vector3();
    computeSunCameraPose(p2, t1, focusCenter, sunZoomDist);
    const p1 = new THREE.Vector3().addVectors(p0, p2).multiplyScalar(0.5);
    p1.y = Math.max(p1.y, 2.2);

    sunDiveStart = sunDiveProgress;
    sunDiveTarget = 1;

    camTrans = {
      kind: 'enterSun',
      t: 0,
      duration: SUN_ENTER_DURATION,
      p0,
      p1,
      p2,
      t0,
      t1,
      targetTeamId: nextFilter,
    };

    callbacks.onViewChange?.('sun');
    callbacks.onSelectSun?.();
  }

  function exitSun() {
    mode = 'system';
    focusedOrbit = null;
    focusedMemberId = null;
    operationsCore.setFocusedMember(null);
    overviewVelYaw = 0;
    overviewVelPitch = 0;
    zoomTarget = 1.0;

    const p0 = camera.position.clone();
    const t0 = _camTarget.clone();
    const p2 = new THREE.Vector3();
    const t1 = new THREE.Vector3();
    computeOverviewPose(p2, t1, elapsed);
    const p1 = new THREE.Vector3().addVectors(p0, p2).multiplyScalar(0.5);
    p1.y += 4.2;

    sunDiveStart = sunDiveProgress;
    sunDiveTarget = 0;

    camTrans = {
      kind: 'exitSun',
      t: 0,
      duration: SUN_EXIT_DURATION,
      p0,
      p1,
      p2,
      t0,
      t1,
    };

    callbacks.onViewChange?.('system');
  }

  function setSunTeamFilter(teamId = 'all') {
    activeTeamFilter = teamId || 'all';
    operationsCore.setTeamFilter(activeTeamFilter);
    focusedMemberId = null;
    operationsCore.setFocusedMember(null);

    if (mode !== 'sun') return;

    const center = new THREE.Vector3(0, 0, 0);
    if (activeTeamFilter !== 'all') {
      operationsCore.getTeamFocusPoint(activeTeamFilter, center);
      sunZoomDist = isMobile ? 15.8 : 13.8;
    } else {
      sunZoomDist = getSunAllDist();
    }

    const p0 = camera.position.clone();
    const t0 = _camTarget.clone();
    const p2 = new THREE.Vector3();
    const t1 = new THREE.Vector3();
    computeSunCameraPose(p2, t1, center, sunZoomDist);
    const p1 = new THREE.Vector3().addVectors(p0, p2).multiplyScalar(0.5);

    camTrans = {
      kind: 'sunSub',
      t: 0,
      duration: SUN_SUBFOCUS_DURATION,
      p0,
      p1,
      p2,
      t0,
      t1,
      targetTeamId: activeTeamFilter,
    };
  }

  function focusOperationMember(memberId) {
    if (!memberId) return;
    if (mode !== 'sun') {
      enterSun('all');
    }

    focusedMemberId = memberId;
    operationsCore.setFocusedMember(memberId);

    const starPos = new THREE.Vector3();
    operationsCore.getMemberWorldPos(memberId, starPos);

    const p0 = camera.position.clone();
    const t0 = _camTarget.clone();
    const p2 = new THREE.Vector3();
    const t1 = new THREE.Vector3();
    computeSunMemberFocusPose(starPos, p2, t1, 1);

    const p1 = new THREE.Vector3().addVectors(p0, p2).multiplyScalar(0.5);
    camTrans = {
      kind: 'sunSub',
      t: 0,
      duration: SUN_SUBFOCUS_DURATION,
      p0,
      p1,
      p2,
      t0,
      t1,
      targetMemberId: memberId,
    };

    const starMesh = operationsCore.starMeshes.find(
      (m) => m.userData && m.userData.member && m.userData.member.id === memberId
    );
    if (starMesh && starMesh.userData.member) {
      callbacks.onSelectOperationMember?.(starMesh.userData.member);
    }
  }

  function setCinemaMode(active) {
    const next = Boolean(active);
    if (next === cinemaMode) return cinemaMode;
    cinemaMode = next;

    if (cinemaMode) {
      if (mode !== 'system') {
        mode = 'system';
        focusedOrbit = null;
        focusedMemberId = null;
        operationsCore.setFocusedMember(null);
        sunDiveStart = sunDiveProgress;
        sunDiveTarget = 0;
        callbacks.onViewChange?.('system');
      }
      camTrans = null;
      overviewVelYaw = 0;
      overviewVelPitch = 0;
      cinemaElapsed = 0;
      cinemaBassSmooth = 0;
      setHover(null);
    } else {
      overviewVelYaw = 0;
      overviewVelPitch = 0;
    }

    callbacks.onCinemaChange?.(cinemaMode);
    return cinemaMode;
  }

  function isCinemaMode() {
    return cinemaMode;
  }

  function setPaused(bool) {
    paused = Boolean(bool);
    return paused;
  }

  function togglePause() {
    paused = !paused;
    return paused;
  }

  function replayIntro() {
    startIntro();
  }

  // --- Hit Testing ---
  function pickTarget() {
    if (!pointerActive) return null;
    raycaster.setFromCamera(pointerNDC, camera);

    if (mode === 'sun' && sunDiveProgress > 0.55) {
      const hits = raycaster.intersectObjects(operationsCore.starMeshes, false);
      if (hits.length > 0) {
        const member = hits[0].object.userData?.member;
        if (member) {
          return {
            type: 'op',
            id: member.id,
            item: member,
            x: pointerClient.x,
            y: pointerClient.y,
          };
        }
      }
      return null;
    }

    const hits = raycaster.intersectObjects(systemHitTargets, false);
    if (hits.length === 0) return null;
    const ud = hits[0].object.userData;
    if (ud?.type === 'sun') {
      return {
        type: 'sun',
        id: 'sun',
        item: { id: 'sun', name: 'Operations Body' },
        x: pointerClient.x,
        y: pointerClient.y,
      };
    }
    if (ud?.type === 'exec') {
      const p = planets.find((pl) => pl.spec.orbit === ud.orbit);
      if (p) {
        return {
          type: 'exec',
          id: p.data.id,
          item: p.data,
          orbit: p.spec.orbit,
          x: pointerClient.x,
          y: pointerClient.y,
        };
      }
    }
    return null;
  }

  function setHover(next) {
    const prevKey = hoveredTarget ? `${hoveredTarget.type}:${hoveredTarget.id}` : '';
    const nextKey = next ? `${next.type}:${next.id}` : '';
    if (prevKey !== nextKey) {
      hoveredTarget = next ? { type: next.type, id: next.id } : null;
      canvasEl.style.cursor = next ? 'pointer' : isDragging ? 'grabbing' : 'grab';
      callbacks.onHoverChange?.(
        next ? { type: next.type, item: next.item, x: next.x, y: next.y } : null
      );
    } else if (next) {
      callbacks.onHoverChange?.({ type: next.type, item: next.item, x: next.x, y: next.y });
    }
  }

  // --- Pointer / Wheel Event Handlers ---
  function updatePointerNDC(e) {
    const rect = canvasEl.getBoundingClientRect();
    pointerClient.x = e.clientX;
    pointerClient.y = e.clientY;
    pointerNDC.x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    pointerNDC.y = -((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
    pointerActive = true;
  }

  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvasEl.setPointerCapture?.(e.pointerId);

    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      isPointerDown = false;
      isDragging = true;
      return;
    }

    isPointerDown = true;
    isDragging = false;
    downX = e.clientX;
    downY = e.clientY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    updatePointerNDC(e);
  }

  function onPointerMove(e) {
    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Two-finger pinch-to-zoom on touch screens
    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinchDist > 8 && dist > 8) {
        const ratio = clamp(lastPinchDist / dist, 0.88, 1.14);
        applyZoomFactor(ratio);
      }
      lastPinchDist = dist;
      return;
    }

    updatePointerNDC(e);

    if (isPointerDown) {
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;

      if (!isDragging && Math.hypot(e.clientX - downX, e.clientY - downY) > 5) {
        isDragging = true;
        if (cinemaMode) setCinemaMode(false);
        canvasEl.style.cursor = 'grabbing';
        // Interrupt camera intro/clear immediately if user grabs the scene
        if (camTrans && (camTrans.kind === 'intro' || camTrans.kind === 'clear' || camTrans.kind === 'sunSub')) {
          camTrans = null;
        }
      }

      if (isDragging) {
        const sens = isMobile ? 0.0068 : 0.0052;
        if (mode === 'planet') {
          focusYawOffset = clamp(focusYawOffset - dx * sens, -Math.PI, Math.PI);
          focusPitchOffset = clamp(focusPitchOffset + dy * sens * 0.78, -48 * DEG2RAD, 48 * DEG2RAD);
          focusVelYaw = -dx * sens * 0.55;
          focusVelPitch = dy * sens * 0.42;
          if (camTrans && camTrans.kind === 'focus') camTrans = null;
        } else if (mode === 'sun') {
          sunYaw -= dx * sens;
          sunPitch = clamp(sunPitch + dy * sens * 0.75, -52 * DEG2RAD, 52 * DEG2RAD);
          sunVelYaw = -dx * sens * 0.55;
          sunVelPitch = dy * sens * 0.42;
          if (camTrans && camTrans.kind === 'enterSun') camTrans = null;
        } else {
          overviewYawOffset -= dx * sens;
          overviewPitchOffset = clamp(overviewPitchOffset + dy * sens * 0.75, -13 * DEG2RAD, 45 * DEG2RAD);
          overviewVelYaw = -dx * sens * 0.55;
          overviewVelPitch = dy * sens * 0.42;
        }
        return;
      }
    }

    if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
      setHover(pickTarget());
    }
  }

  function onPointerUp(e) {
    activePointers.delete(e.pointerId);
    canvasEl.releasePointerCapture?.(e.pointerId);
    if (activePointers.size < 2) {
      lastPinchDist = 0;
    }
    if (!isPointerDown) {
      if (activePointers.size === 0) isDragging = false;
      return;
    }
    isPointerDown = false;
    updatePointerNDC(e);

    if (isDragging) {
      isDragging = false;
      canvasEl.style.cursor = hoveredTarget ? 'pointer' : 'grab';
      return;
    }

    if (cinemaMode) {
      setCinemaMode(false);
      return;
    }

    const hit = pickTarget();
    if (!hit) return;

    if (hit.type === 'sun') {
      enterSun('all');
    } else if (hit.type === 'exec') {
      focusExecutive(hit.orbit);
    } else if (hit.type === 'op') {
      focusOperationMember(hit.id);
    }
  }

  function onPointerLeave() {
    pointerActive = false;
    if (!isDragging) setHover(null);
  }

  function onWheel(e) {
    e.preventDefault();
    if (cinemaMode) setCinemaMode(false);
    const raw = Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 120);
    // Smooth exponential scaling for both mouse wheels and MacBook trackpad pinch (ctrlKey)
    const speed = e.ctrlKey ? 0.0068 : 0.00145;
    applyZoomFactor(Math.exp(raw * speed));
  }

  function onDblClick(e) {
    updatePointerNDC(e);
    if (cinemaMode) {
      setCinemaMode(false);
      return;
    }

    const hit = pickTarget();
    if (!hit) {
      resetZoom();
    }
  }

  // --- Resize Observer & Visibility ---
  function handleResize() {
    if (destroyed) return;
    const size = getViewportSize();
    viewW = size.w;
    viewH = size.h;
    isMobile = viewW < 860 || (window.matchMedia && window.matchMedia('(max-width: 859px)').matches);
    const nextDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.75 : 2.0);
    renderer.setPixelRatio(nextDpr);
    renderer.setSize(viewW, viewH, false);
    camera.fov = isMobile ? 48 : 42;
    camera.aspect = viewW / viewH;
    camera.updateProjectionMatrix();
    safeSetUniform(deepStars.mat, 'uPixelRatio', nextDpr);
    safeSetUniform(fgDust.mat, 'uScale', 115 * nextDpr);
  }

  const resizeObserver =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
  if (resizeObserver) {
    resizeObserver.observe(canvasEl.parentElement || canvasEl);
  }
  window.addEventListener('resize', handleResize, { passive: true });

  function onVisibilityChange() {
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else if (!destroyed) {
      lastNow = performance.now();
      if (!rafId) rafId = requestAnimationFrame(tick);
    }
  }
  document.addEventListener('visibilitychange', onVisibilityChange);

  let contextLost = false;
  function onContextLost(e) {
    e.preventDefault();
    contextLost = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    callbacks.onContextLost?.();
  }
  function onContextRestored() {
    contextLost = false;
    renderer.compile(scene, camera);
    lastNow = performance.now();
    if (!destroyed && !document.hidden && !rafId) {
      rafId = requestAnimationFrame(tick);
    }
  }
  canvasEl.addEventListener('webglcontextlost', onContextLost, false);
  canvasEl.addEventListener('webglcontextrestored', onContextRestored, false);

  canvasEl.style.cursor = 'grab';
  canvasEl.style.touchAction = 'none';
  canvasEl.addEventListener('pointerdown', onPointerDown);
  canvasEl.addEventListener('pointermove', onPointerMove);
  canvasEl.addEventListener('pointerup', onPointerUp);
  canvasEl.addEventListener('pointercancel', onPointerUp);
  canvasEl.addEventListener('pointerleave', onPointerLeave);
  canvasEl.addEventListener('wheel', onWheel, { passive: false });
  canvasEl.addEventListener('dblclick', onDblClick);

  // --- Per-Frame Projection Callback ---
  function projectLabels(systemVisibility) {
    if (typeof callbacks.onProjectLabels !== 'function') return;

    const halfW = viewW * 0.5;
    const halfH = viewH * 0.5;
    let count = 0;

    const projectPoint = (worldVec, outSlot) => {
      _proj.copy(worldVec).project(camera);
      const inFront = _proj.z >= -1 && _proj.z <= 1;
      outSlot.x = (_proj.x * halfW) + halfW;
      outSlot.y = (-_proj.y * halfH) + halfH;
      const inBounds = outSlot.x >= -90 && outSlot.x <= viewW + 90 && outSlot.y >= -60 && outSlot.y <= viewH + 60;
      return inFront && inBounds;
    };

    // 1. Sun label
    const sunSlot = ensureLabelSlot(count++);
    sunSlot.id = 'sun';
    sunSlot.type = 'sun';
    sunSlot.text = 'OPERATIONS';
    sunSlot.subtext = totalOperationsCount ? `${totalOperationsCount} Core Members` : 'Core Operations';
    _sunAnchorTmp.set(0, SUN_RADIUS + 0.62, 0);
    sunSlot.visible = systemVisibility > 0.35 && projectPoint(_sunAnchorTmp, sunSlot);
    sunSlot.active = hoveredTarget?.type === 'sun';
    sunSlot.dimmed = mode === 'planet';
    sunSlot.vacant = false;

    // 2. 8 Executive planets
    for (let i = 0; i < planets.length; i++) {
      const p = planets[i];
      const slot = ensureLabelSlot(count++);
      slot.id = p.data.id;
      slot.type = 'exec';
      slot.text = p.data.code || `ORB-0${p.spec.orbit}`;
      slot.subtext = p.isVacant ? 'Open Orbit' : p.data.role || p.data.name || '';
      _sunAnchorTmp.copy(p.worldPos);
      _sunAnchorTmp.y += p.spec.planetRadius + 0.56;
      const showPlanet = systemVisibility > 0.25 && (mode !== 'planet' || focusedOrbit === p.spec.orbit);
      slot.visible = showPlanet && projectPoint(_sunAnchorTmp, slot);
      slot.active = focusedOrbit === p.spec.orbit || hoveredTarget?.id === p.data.id;
      slot.dimmed = mode === 'planet' && focusedOrbit !== p.spec.orbit;
      slot.vacant = p.isVacant;
    }

    // 3. Inside-Sun Operations Teams & Member Stars
    const sunVisible = sunDiveProgress > 0.42;
    const anchors = operationsCore.teamAnchors || [];
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      const slot = ensureLabelSlot(count++);
      slot.id = `team:${a.teamId}`;
      slot.type = 'team';
      slot.text = a.shortName || a.name;
      slot.subtext = `${a.count ?? ''}`;
      a.getWorldPos(_sunAnchorTmp);
      _sunAnchorTmp.y += 0.68;
      const teamFilteredOut = activeTeamFilter !== 'all' && activeTeamFilter !== a.teamId;
      slot.visible = sunVisible && projectPoint(_sunAnchorTmp, slot);
      slot.active = activeTeamFilter === a.teamId;
      slot.dimmed = teamFilteredOut;
      slot.vacant = false;
    }

    const stars = operationsCore.starMeshes || [];
    for (let i = 0; i < stars.length; i++) {
      const m = stars[i];
      const member = m.userData?.member;
      if (!member) continue;
      const slot = ensureLabelSlot(count++);
      slot.id = member.id;
      slot.type = 'op';
      slot.text = member.name;
      slot.subtext = member.role || '';
      m.getWorldPosition(_sunAnchorTmp);
      _sunAnchorTmp.y += 0.28;
      const teamFilteredOut = activeTeamFilter !== 'all' && member.teamId !== activeTeamFilter;
      slot.visible = sunVisible && !teamFilteredOut && projectPoint(_sunAnchorTmp, slot);
      slot.active = focusedMemberId === member.id || hoveredTarget?.id === member.id;
      slot.dimmed = Boolean(focusedMemberId && focusedMemberId !== member.id);
      slot.vacant = false;
    }

    labelBuffer.length = count;
    callbacks.onProjectLabels(labelBuffer);
  }

  // --- Main Render Loop ---
  function tick(now) {
    if (destroyed || contextLost || document.hidden) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(tick);

    const rawDt = (now - lastNow) * 0.001;
    lastNow = now;
    const dt = clamp(rawDt, 0.001, 0.05);
    elapsed += dt;

    // Orbital speed scaling:
    // - 1.0× normally (including hovering over empty space!)
    // - 0.12× magnetic hover brake when directly over/near a planet
    // - 0.06× while focused on a planet (axial spin, moons, rings, Sun stay 100% alive!)
    // - 0.0× when paused
    const targetOrbitalScale = paused
      ? 0.0
      : mode === 'planet'
      ? 0.06
      : hoveredTarget && hoveredTarget.type === 'exec'
      ? 0.12
      : 1.0;
    const brakeRate = targetOrbitalScale < orbitalSpeedScale ? 8.5 : 4.2;
    orbitalSpeedScale += (targetOrbitalScale - orbitalSpeedScale) * (1 - Math.exp(-brakeRate * dt));

    // Apply drag inertia cleanly
    if (!isDragging) {
      const damping = Math.exp(-6.5 * dt);
      overviewYawOffset += overviewVelYaw;
      overviewPitchOffset = clamp(overviewPitchOffset + overviewVelPitch, -13 * DEG2RAD, 45 * DEG2RAD);
      overviewVelYaw *= damping;
      overviewVelPitch *= damping;

      focusYawOffset = clamp(focusYawOffset + focusVelYaw, -Math.PI, Math.PI);
      focusPitchOffset = clamp(focusPitchOffset + focusVelPitch, -48 * DEG2RAD, 48 * DEG2RAD);
      focusVelYaw *= damping;
      focusVelPitch *= damping;

      sunYaw += sunVelYaw;
      sunPitch = clamp(sunPitch + sunVelPitch, -52 * DEG2RAD, 52 * DEG2RAD);
      sunVelYaw *= damping;
      sunVelPitch *= damping;
    }

    // Update Sun Dive transition progress
    if (camTrans && (camTrans.kind === 'enterSun' || camTrans.kind === 'exitSun')) {
      const p = easeInOutCubic(clamp(camTrans.t / camTrans.duration, 0, 1));
      sunDiveProgress = sunDiveStart + (sunDiveTarget - sunDiveStart) * p;
    } else if (sunDiveProgress !== sunDiveTarget) {
      sunDiveProgress += (sunDiveTarget - sunDiveProgress) * (1 - Math.exp(-5.0 * dt));
      if (Math.abs(sunDiveProgress - sunDiveTarget) < 0.002) sunDiveProgress = sunDiveTarget;
    }

    // Visibility weights
    const systemVis = 1 - smoothstep(0.12, 0.72, sunDiveProgress);
    const coreVis = smoothstep(0.26, 0.94, sunDiveProgress);
    const diveSwell = Math.sin(clamp(sunDiveProgress, 0, 1) * Math.PI) * 0.62 + sunDiveProgress * 0.22;

    // Advance planets, moons, rings, vacant halos, trails & dust shadows
    const spinScale = paused ? 0.12 : 1.0;
    for (let i = 0; i < planets.length; i++) {
      const p = planets[i];
      p.angle += p.spec.orbitSpeed * orbitalSpeedScale * dt;
      p.spinAngle += p.spec.spinSpeed * spinScale * dt;

      const x = Math.cos(p.angle) * p.spec.radius;
      const z = Math.sin(p.angle) * p.spec.radius;
      p.worldPos.set(x, 0, z);
      p.anchorGroup.position.copy(p.worldPos);

      // Keep sphere spin uniform synced (shader reads uSpinAngle)
      safeSetUniform(p.planetMat, 'uTime', elapsed);
      safeSetUniform(p.planetMat, 'uSunPos', sunOrigin);
      safeSetUniform(p.planetMat, 'uSpinAngle', p.spinAngle);

      // shaders.js contract: uDim = 1.0 (full brightness) -> 0.0 (dimmed)
      const wantDim = mode === 'planet' && focusedOrbit !== p.spec.orbit ? 0.18 : 1.0;
      const wantFocus = mode === 'planet' && focusedOrbit === p.spec.orbit ? 1.0 : 0.0;
      p.dimValue += (wantDim - p.dimValue) * (1 - Math.exp(-5.5 * dt));
      p.focusValue += (wantFocus - p.focusValue) * (1 - Math.exp(-5.5 * dt));

      const effectiveDim = clamp(p.dimValue * systemVis, 0, 1);
      safeSetUniform(p.planetMat, 'uDim', effectiveDim);
      safeSetUniform(p.planetMat, 'uFocus', p.focusValue);

      // Update broken orbit trail wake angle
      safeSetUniform(p.trailMat, 'uPlanetAngle', normalizeAngle(p.angle));
      safeSetUniform(p.trailMat, 'uTime', elapsed);
      safeSetUniform(p.trailMat, 'uDim', effectiveDim);
      safeSetUniform(p.trailMat, 'uFocus', p.focusValue);

      if (p.ringMat) {
        safeSetUniform(p.ringMat, 'uSunPos', sunOrigin);
        safeSetUniform(p.ringMat, 'uPlanetPos', p.worldPos);
        safeSetUniform(p.ringMat, 'uPlanetRadius', p.spec.planetRadius);
        safeSetUniform(p.ringMat, 'uDim', effectiveDim);
      }
      if (p.vacantHaloMat && p.vacantHaloMesh) {
        safeSetUniform(p.vacantHaloMat, 'uTime', elapsed);
        safeSetUniform(p.vacantHaloMat, 'uOpacity', effectiveDim);
        p.vacantHaloMesh.rotation.y += 0.22 * spinScale * dt;
      }

      // Moons
      for (let j = 0; j < p.moons.length; j++) {
        const m = p.moons[j];
        m.angle += m.speed * spinScale * dt;
        m.mesh.position.set(
          Math.cos(m.angle) * m.dist,
          Math.sin(m.angle * 1.0 + j) * m.incl * m.dist,
          Math.sin(m.angle) * m.dist
        );
        safeSetUniform(m.mat, 'uOpacity', effectiveDim);
      }

      // Feed live shadow caster coordinates into protoplanetary dust plane
      dustPlanetPositions[i].copy(p.worldPos);
      dustPlanetRadii[i] = p.spec.planetRadius * (p.isVacant ? 0.45 : 1.0);
    }

    // Rotate asteroid belt slowly
    asteroidMesh.rotation.y += 0.012 * (paused ? 0.0 : 0.4 + 0.6 * orbitalSpeedScale) * dt;
    safeSetUniform(asteroidMat, 'uOpacity', systemVis);

    // Update dust plane uniforms (disabled for pure #000000 void — zero ash wash)
    safeSetUniform(dustMat, 'uTime', elapsed);
    safeSetUniform(dustMat, 'uOpacity', 0.0);

    // Update Sun photosphere, prominences, corona & flare
    sunGroup.rotation.y += 0.028 * dt;
    safeSetUniform(sunMat, 'uTime', elapsed);
    safeSetUniform(sunMat, 'uDiveBoost', clamp(diveSwell, 0, 1));
    for (let i = 0; i < prominenceMats.length; i++) {
      safeSetUniform(prominenceMats[i], 'uTime', elapsed);
      safeSetUniform(prominenceMats[i], 'uOpacity', 0.72 * (1 - coreVis * 0.78));
    }

    const coronaAlpha = (1 - coreVis * 0.88) * (1 + diveSwell * 0.24);
    safeSetUniform(coronaMat, 'uTime', elapsed);
    safeSetUniform(coronaMat, 'uIntensity', coronaAlpha);
    safeSetUniform(flareMat, 'uTime', elapsed);
    safeSetUniform(flareMat, 'uIntensity', 1.0 * (1 - coreVis * 0.96) * (mode === 'planet' ? 0.55 : 1.0));

    // Toggle groups cleanly when deep inside the Sun or out in the system
    systemGroup.visible = systemVis > 0.01;
    sunGroup.visible = coreVis < 0.985;
    sunAtmosphereGroup.visible = coreVis < 0.96;
    operationsCore.group.visible = coreVis > 0.005;

    // Update Crisp Starfield & Foreground Dust (dim stars smoothly to 0.55 inside Operations Sun Core)
    starfieldGroup.rotation.y += 0.0028 * dt;
    safeSetUniform(deepStars.mat, 'uTime', elapsed);
    safeSetUniform(deepStars.mat, 'uOpacity', 1.0 - coreVis * 0.45);
    safeSetUniform(fgDust.mat, 'uTime', elapsed);
    safeSetUniform(fgDust.mat, 'uOpacity', 0.85 - coreVis * 0.55);

    // Update Operations Core constellations
    operationsCore.setVisibilityProgress(coreVis);
    operationsCore.update(elapsed, dt);

    // --- Camera Solving ---
    // Smooth exponential zoom damping
    zoomCurrent += (zoomTarget - zoomCurrent) * (1 - Math.exp(-10.0 * dt));

    if (camTrans) {
      camTrans.t += dt;
      const rawT = clamp(camTrans.t / camTrans.duration, 0, 1);
      const e =
        camTrans.kind === 'intro'
          ? easeOutExpo(rawT)
          : camTrans.kind === 'focus' || camTrans.kind === 'enterSun'
          ? easeInOutCubic(rawT)
          : easeOutCubic(rawT);

      // Keep moving destination updated for focused planets & overview breathing
      if (camTrans.kind === 'focus' && camTrans.orbit) {
        const p = planets.find((pl) => pl.spec.orbit === camTrans.orbit);
        if (p) computePlanetFocusPose(p, camTrans.p2, camTrans.t1, currentFocusSide);
      } else if (camTrans.kind === 'clear' || camTrans.kind === 'exitSun') {
        computeOverviewPose(camTrans.p2, camTrans.t1, elapsed);
      } else if (camTrans.kind === 'sunSub' && camTrans.targetMemberId) {
        operationsCore.getMemberWorldPos(camTrans.targetMemberId, _vB);
        computeSunMemberFocusPose(_vB, camTrans.p2, camTrans.t1, 1);
      }

      // Quadratic Bézier evaluation
      const inv = 1 - e;
      _camPos
        .set(0, 0, 0)
        .addScaledVector(camTrans.p0, inv * inv)
        .addScaledVector(camTrans.p1, 2 * inv * e)
        .addScaledVector(camTrans.p2, e * e);
      _camTarget.lerpVectors(camTrans.t0, camTrans.t1, e);

      camera.position.copy(_camPos);
      if (rawT >= 1) {
        camTrans = null;
      }
    } else if (mode === 'planet' && focusedOrbit) {
      const p = planets.find((pl) => pl.spec.orbit === focusedOrbit);
      if (p) {
        computePlanetFocusPose(p, _camPos, _vB, currentFocusSide);
        const lerpF = 1 - Math.exp(-9.0 * dt);
        camera.position.lerp(_camPos, lerpF);
        _camTarget.lerp(_vB, lerpF);
      }
    } else if (mode === 'sun') {
      if (focusedMemberId) {
        operationsCore.getMemberWorldPos(focusedMemberId, _vB);
        computeSunMemberFocusPose(_vB, _camPos, _vC, zoomCurrent);
      } else {
        _vB.set(0, 0, 0);
        if (activeTeamFilter !== 'all') {
          operationsCore.getTeamFocusPoint(activeTeamFilter, _vB);
        }
        computeSunCameraPose(_camPos, _vC, _vB, sunZoomDist * zoomCurrent);
      }
      const lerpF = 1 - Math.exp(-7.0 * dt);
      camera.position.lerp(_camPos, lerpF);
      _camTarget.lerp(_vC, lerpF);
    } else {
      if (cinemaMode) {
        cinemaElapsed += dt;
        const tel = callbacks.getAudioTelemetry?.();
        const dur = tel && tel.duration > 10 ? tel.duration : 199.0;
        const t = tel && tel.hasCustom ? tel.currentTime % dur : cinemaElapsed % dur;
        const p = clamp(t / dur, 0, 1);

        const rawBass = tel && tel.enabled ? tel.bassEnergy || 0 : 0;
        cinemaBassSmooth += (rawBass - cinemaBassSmooth) * (1 - Math.exp(-4.2 * dt));

        // 4-Act Day One orbital choreography matching IMG_1226.MOV:
        // Act 1 (0:00-0:48): Low oblique sweep -> Act 2 (0:48-1:49): Push-in + climb ->
        // Act 3 (1:49-2:55): High concentric crest -> Act 4 (2:55-3:19): Exhale pull-back
        let targetPitchDeg;
        let targetZoom;
        let yawRate;

        if (p < 0.24) {
          const k = smoothstep(0.0, 0.24, p);
          targetPitchDeg = 25 + 5 * k;
          targetZoom = 1.05 - 0.09 * k;
          yawRate = 0.082 + 0.018 * k;
        } else if (p < 0.55) {
          const k = smoothstep(0.24, 0.55, p);
          targetPitchDeg = 30 + 16 * k;
          targetZoom = 0.96 - 0.20 * k;
          yawRate = 0.10 + 0.03 * k;
        } else if (p < 0.88) {
          const k = smoothstep(0.55, 0.88, p);
          targetPitchDeg = 46 + 11 * Math.sin(k * Math.PI * 0.82) + Math.sin(t * 0.26) * 2.0;
          targetZoom = 0.76 - 0.04 * Math.sin(k * Math.PI) - cinemaBassSmooth * 0.045;
          yawRate = 0.13 + 0.025 * Math.sin(k * Math.PI);
        } else {
          const k = smoothstep(0.88, 1.0, p);
          targetPitchDeg = 55 - 30 * k;
          targetZoom = 0.75 + 0.30 * k;
          yawRate = 0.115 - 0.03 * k;
        }

        const basePitchDeg = isMobile ? 34 : 31;
        const desiredPitchOffset = (targetPitchDeg - basePitchDeg) * DEG2RAD;
        const cLerp = 1 - Math.exp(-1.65 * dt);
        overviewYawOffset += yawRate * dt;
        overviewPitchOffset += (desiredPitchOffset - overviewPitchOffset) * cLerp;
        zoomTarget += (clamp(targetZoom, 0.68, 1.12) - zoomTarget) * cLerp;
      }

      computeOverviewPose(_camPos, _vB, elapsed);
      const lerpF = 1 - Math.exp(-(cinemaMode ? 3.2 : 6.5) * dt);
      camera.position.lerp(_camPos, lerpF);
      _camTarget.lerp(_vB, lerpF);
    }

    camera.lookAt(_camTarget);

    // Subtle IMAX -5.5° roll cant in oblique overview (eases to 0° in close-up / Sun Core)
    const rollWeight = 1 - smoothstep(0.0, 0.7, sunDiveProgress) - (mode === 'planet' ? 0.65 : 0);
    const targetRoll = -5.5 * DEG2RAD * clamp(rollWeight, 0, 1);
    _qRoll.setFromAxisAngle(_zAxis, targetRoll);
    camera.quaternion.multiply(_qRoll);

    // Billboard corona & anamorphic lens flare cleanly to camera
    coronaMesh.quaternion.copy(camera.quaternion);
    flareMesh.quaternion.copy(camera.quaternion);

    // Keep flare razor-horizontal relative to screen by removing the subtle roll slightly
    _qA.setFromAxisAngle(_zAxis, -targetRoll * 0.65);
    flareMesh.quaternion.multiply(_qA);

    renderer.render(scene, camera);

    // Project sharp DOM labels via translate3d coordinates
    projectLabels(systemVis);
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    resizeObserver?.disconnect();
    window.removeEventListener('resize', handleResize);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    canvasEl.removeEventListener('webglcontextlost', onContextLost);
    canvasEl.removeEventListener('webglcontextrestored', onContextRestored);
    canvasEl.removeEventListener('pointerdown', onPointerDown);
    canvasEl.removeEventListener('pointermove', onPointerMove);
    canvasEl.removeEventListener('pointerup', onPointerUp);
    canvasEl.removeEventListener('pointercancel', onPointerUp);
    canvasEl.removeEventListener('pointerleave', onPointerLeave);
    canvasEl.removeEventListener('wheel', onWheel);
    canvasEl.removeEventListener('dblclick', onDblClick);

    operationsCore.dispose?.();
    for (let i = 0; i < geometries.length; i++) geometries[i].dispose();
    for (let i = 0; i < materials.length; i++) materials[i].dispose();
    renderer.dispose();
  }

  // Launch opening 3.0s arrival choreography
  startIntro();
  rafId = requestAnimationFrame(tick);
  callbacks.onReady?.();

  return {
    focusExecutive,
    clearFocus,
    enterSun,
    exitSun,
    setSunTeamFilter,
    focusOperationMember,
    setPaused,
    togglePause,
    setCinemaMode,
    isCinemaMode,
    replayIntro,
    zoomIn,
    zoomOut,
    resetZoom,
    destroy,
  };
}
