/**
 * SPECANCIENS — Operations Solar Core (3D Living Constellations)
 *
 * Pure ES module building the incandescent obsidian-amber solar chamber
 * revealed inside the Operations Sun, arranging all 25 members across
 * 5 uneven, depth-layered 3D constellations:
 *   - Events (7)    : Sweeping dominant primary arc
 *   - Technology (6): Structured geometric cluster set slightly deeper
 *   - Design (5)    : Sculptural curved foreground arc
 *   - Outreach (5)  : Open outward bridge constellation
 *   - Logistics (2) : Celebrated binary-star pair orbiting a shared barycenter
 */

import * as THREE from '../vendor/three.module.min.js';

const TEAM_PALETTES = {
  projects: {
    core: 0xe8f2ff,
    tint: 0x7cb8e8,
    link: 0x6ea0cc,
    pulse: 0xcce8ff,
  },
  events: {
    core: 0xffd2b8,
    tint: 0xe64818,
    link: 0xc9421c,
    pulse: 0xff8a5c,
  },
  media: {
    core: 0xffd0c4,
    tint: 0xd93424,
    link: 0xbd3628,
    pulse: 0xff8270,
  },
  podcast: {
    core: 0xffdac0,
    tint: 0xd45820,
    link: 0xb84e20,
    pulse: 0xff945c,
  },
  pr: {
    core: 0xfff0e6,
    tint: 0xf06224,
    link: 0xd95624,
    pulse: 0xfff0e6,
  },
  default: {
    core: 0xffd6be,
    tint: 0xd9481c,
    link: 0xc4441e,
    pulse: 0xff9266,
  },
};

/**
 * Hand-sculpted 3D star coordinates (world units around the central solar
 * aperture at (0, 0, 0), spanning radius ~6.8 to 13.4 with sculptural Z depth).
 */
const CONSTELLATION_BLUEPRINTS = {
  // Sweeping dominant upper-left crescent crown (Projects — 7 members)
  projects: {
    positions: [
      [-6.1, 6.2, 1.3],   // Team Lead apex (Farheen Nisha)
      [-9.3, 4.9, 0.4],
      [-11.2, 2.2, -0.8],
      [-4.2, 7.9, 0.3],
      [-1.5, 8.8, -0.9],
      [-7.7, 2.7, 1.5],
      [-4.6, 4.3, -1.4],
    ],
    edges: [
      [0, 1, 0.62],
      [1, 2, 0.56],
      [0, 3, 0.62],
      [3, 4, 0.54],
      [0, 5, 0.52],
      [5, 2, 0.4],
      [0, 6, 0.34],
      [6, 3, 0.28],
      [6, 5, 0.26],
    ],
    pulsePath: [2, 1, 0, 3, 4, 3, 0, 5],
    coreAnchorIndex: 6,
    labelOffset: [-0.8, 2.5, 0.4],
    breathFreq: 0.42,
    breathAmp: 0.14,
  },

  // Structured geometric lattice set deeper on the right (Events — 7 members)
  events: {
    positions: [
      [6.4, 4.5, -1.3],   // Team Lead (Bindhu Madhavi)
      [9.4, 6.1, -2.0],
      [11.7, 3.6, -1.2],
      [10.2, 0.7, -2.5],
      [7.1, 1.2, -0.6],
      [8.9, 3.4, -2.8],
      [12.4, 1.3, -1.8],  // Devender
    ],
    edges: [
      [0, 1, 0.6],
      [1, 2, 0.56],
      [2, 3, 0.56],
      [3, 4, 0.56],
      [4, 0, 0.58],
      [0, 5, 0.36],
      [2, 5, 0.3],
      [4, 5, 0.28],
      [1, 5, 0.26],
      [2, 6, 0.44],
      [3, 6, 0.48],
      [5, 6, 0.3],
    ],
    pulsePath: [0, 1, 2, 6, 3, 4, 5],
    coreAnchorIndex: 4,
    labelOffset: [1.1, 2.3, 0.5],
    breathFreq: 0.36,
    breathAmp: 0.11,
  },

  // Sculptural curved foreground arc on the lower-left (Media — 4 members)
  media: {
    positions: [
      [-6.5, -3.4, 2.1],  // Team Lead (Bhandari Indru)
      [-10.2, -2.8, 1.1],
      [-9.8, -6.4, 2.2],
      [-5.6, -6.2, 1.5],
    ],
    edges: [
      [1, 0, 0.58],
      [0, 3, 0.6],
      [3, 2, 0.56],
      [2, 1, 0.46],
      [0, 2, 0.28],
    ],
    pulsePath: [1, 0, 3, 2],
    coreAnchorIndex: 0,
    labelOffset: [-1.0, -2.1, 0.6],
    breathFreq: 0.47,
    breathAmp: 0.15,
  },

  // Open bridge constellation reaching outward on the lower-right (Podcast — 4 members)
  podcast: {
    positions: [
      [5.8, -3.4, 0.4],   // Team Lead (Pinreddy Karthik Reddy)
      [9.4, -3.0, -1.0],
      [10.4, -6.4, 0.3],
      [6.4, -6.8, 1.1],
    ],
    edges: [
      [0, 1, 0.6],
      [1, 2, 0.56],
      [2, 3, 0.52],
      [3, 0, 0.56],
      [1, 3, 0.26],
    ],
    pulsePath: [0, 1, 2, 3],
    coreAnchorIndex: 0,
    labelOffset: [1.2, -2.1, 0.4],
    breathFreq: 0.39,
    breathAmp: 0.13,
  },

  // Sculptural guiding triad at the lower center (Public Relations — 3 members)
  pr: {
    positions: [
      [0.2, -5.2, 2.4],   // Team Lead apex (Chavva Sreenija)
      [-2.1, -7.8, 2.1],  // Chinmayee
      [2.5, -7.6, 2.8],   // Vedanth Kulkarni
    ],
    edges: [
      [0, 1, 0.64],
      [0, 2, 0.64],
      [1, 2, 0.48],
    ],
    pulsePath: [1, 0, 2],
    coreAnchorIndex: 0,
    labelOffset: [0.0, -2.3, 0.4],
    breathFreq: 0.46,
    breathAmp: 0.11,
  },

  // Legacy binary blueprint fallback (kept for safety if a 2-person team is ever added)
  logistics: {
    barycenter: [0.2, -6.7, 2.7],
    orbitRadius: 1.38,
    orbitTiltX: 0.44,
    orbitTiltZ: -0.22,
    orbitSpeed: 0.42,
    haloRadius: 2.08,
    labelOffset: [0.0, -2.85, 0.3],
    breathFreq: 0.5,
    breathAmp: 0.08,
  },
};

const TEAM_FALLBACK_CENTERS = [
  [-6.8, 5.2, 0.2],
  [8.6, 3.4, -1.6],
  [-7.8, -4.8, 1.8],
  [7.8, -4.8, -0.3],
  [0.2, -6.7, 2.7],
];

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildFallbackPositions(count, center) {
  const pts = [];
  const baseRadius = Math.max(1.4, Math.min(3.2, count * 0.48));
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : (i / count) * Math.PI * 2;
    pts.push([
      center[0] + Math.cos(t) * baseRadius,
      center[1] + Math.sin(t) * baseRadius * 0.78,
      center[2] + Math.sin(t * 2) * 0.9,
    ]);
  }
  return pts;
}

function createStarCoreMaterial(coreHex, tintHex) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uCoreColor: { value: new THREE.Color(coreHex) },
      uTintColor: { value: new THREE.Color(tintHex) },
      uBrightness: { value: 1.0 },
      uVisibility: { value: 0.0 },
      uFocus: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCoreColor;
      uniform vec3 uTintColor;
      uniform float uBrightness;
      uniform float uVisibility;
      uniform float uFocus;

      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        float ndv = clamp(dot(normalize(vNormalView), normalize(vViewDir)), 0.0, 1.0);
        // Sculpted jewel-like ember core with saturated rim (never a bloated flat white circle)
        float nucleus = smoothstep(0.62, 0.96, ndv);
        float rim = pow(ndv, 1.65);
        float softEdge = smoothstep(0.06, 0.52, ndv);

        vec3 col = mix(uTintColor * 0.92, uCoreColor, nucleus * 0.82 + uFocus * 0.16);
        col *= mix(0.28, 1.18 + uFocus * 0.30, uBrightness);

        float alpha = softEdge * mix(0.24, 1.0, uBrightness) * uVisibility;
        alpha = clamp(alpha + rim * 0.14 * uBrightness * uVisibility, 0.0, 1.0);

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createHaloPointsMaterial(pixelRatio) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uPixelRatio: { value: pixelRatio },
      uVisibility: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute vec3 aColor;
      attribute float aAlpha;
      attribute float aSpike;

      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vAlpha;
      varying float vSpike;

      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        vSpike = aSpike;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float dist = max(-mvPos.z, 1.0);
        gl_PointSize = aSize * uPixelRatio * (34.0 / dist);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uVisibility;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSpike;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float r = length(uv) * 2.0;
        if (r > 1.0) discard;

        // Soft incandescent corona falloff
        float core = exp(-r * r * 11.5);
        float halo = pow(max(0.0, 1.0 - r), 2.35) * 0.58;

        // Delicate 4-point astronomical diffraction spikes for leads / binary / focused
        float sx = exp(-abs(uv.y) * 28.0) * exp(-abs(uv.x) * 4.4);
        float sy = exp(-abs(uv.x) * 28.0) * exp(-abs(uv.y) * 4.4);
        float spikes = (sx + sy) * 0.42 * vSpike;

        float intensity = (core + halo + spikes) * vAlpha * uVisibility;
        gl_FragColor = vec4(vColor * intensity, intensity);
      }
    `,
  });
}

function createLineMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uVisibility: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aAlpha;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uVisibility;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float a = vAlpha * uVisibility;
        if (a <= 0.002) discard;
        gl_FragColor = vec4(vColor, a);
      }
    `,
  });
}

function createDustMaterial(pixelRatio) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uPixelRatio: { value: pixelRatio },
      uVisibility: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 aColor;

      uniform float uPixelRatio;
      uniform float uTime;

      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vColor = aColor;
        vec3 p = position;
        p.x += sin(uTime * 0.14 + aPhase * 1.7) * 0.35;
        p.y += cos(uTime * 0.11 + aPhase * 1.3) * 0.28;
        p.z += sin(uTime * 0.09 + aPhase * 2.1) * 0.3;

        vTwinkle = 0.55 + 0.45 * sin(uTime * 0.85 + aPhase * 3.1);

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        float dist = max(-mvPos.z, 1.0);
        gl_PointSize = aSize * uPixelRatio * (30.0 / dist);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uVisibility;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float r = length(uv) * 2.0;
        if (r > 1.0) discard;
        float g = pow(max(0.0, 1.0 - r), 2.6);
        float a = g * vTwinkle * 0.48 * uVisibility;
        gl_FragColor = vec4(vColor * a, a);
      }
    `,
  });
}

function createPulseMaterial(pixelRatio) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uPixelRatio: { value: pixelRatio },
      uVisibility: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute vec3 aColor;
      attribute float aAlpha;

      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float dist = max(-mvPos.z, 1.0);
        gl_PointSize = aSize * uPixelRatio * (34.0 / dist);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uVisibility;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float r = length(uv) * 2.0;
        if (r > 1.0) discard;
        float core = exp(-r * r * 14.0);
        float trail = pow(max(0.0, 1.0 - r), 2.8) * 0.65;
        float a = (core + trail) * vAlpha * uVisibility;
        gl_FragColor = vec4(vColor * a, a);
      }
    `,
  });
}

function appendArcSegments(posOut, colOut, alphaOut, {
  radius,
  segments = 96,
  startAngle = 0,
  endAngle = Math.PI * 2,
  rotX = 0,
  rotY = 0,
  rotZ = 0,
  color,
  baseAlpha,
  fadeEnds = false,
  ticksEvery = 0,
  tickLength = 0.28,
}) {
  const euler = new THREE.Euler(rotX, rotY, rotZ, 'XYZ');
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Color(color);

  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const ang0 = startAngle + (endAngle - startAngle) * t0;
    const ang1 = startAngle + (endAngle - startAngle) * t1;

    a.set(Math.cos(ang0) * radius, Math.sin(ang0) * radius, 0).applyEuler(euler);
    b.set(Math.cos(ang1) * radius, Math.sin(ang1) * radius, 0).applyEuler(euler);

    const w0 = fadeEnds ? Math.sin(t0 * Math.PI) : 1.0;
    const w1 = fadeEnds ? Math.sin(t1 * Math.PI) : 1.0;

    posOut.push(a.x, a.y, a.z, b.x, b.y, b.z);
    colOut.push(c.r, c.g, c.b, c.r, c.g, c.b);
    alphaOut.push(baseAlpha * w0, baseAlpha * w1);

    if (ticksEvery > 0 && i % ticksEvery === 0) {
      const inner = a.clone().multiplyScalar((radius - tickLength) / radius);
      posOut.push(inner.x, inner.y, inner.z, a.x, a.y, a.z);
      colOut.push(c.r, c.g, c.b, c.r, c.g, c.b);
      alphaOut.push(baseAlpha * w0 * 0.35, baseAlpha * w0 * 1.15);
    }
  }
}

export function createOperationsCore(operationsTeams = []) {
  const pixelRatio =
    typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;

  const group = new THREE.Group();
  group.name = 'OperationsSolarCore';
  group.visible = false;

  const disposables = [];
  const starMeshes = [];
  const starEntries = []; // { mesh, member, teamId, teamIndex, memberIndex, basePos, currentPos, phase, isLead, isBinary, haloIndex, material, baseScale, currentBrightness, currentFocus }
  const starById = new Map();
  const teamStates = [];
  const teamById = new Map();
  const teamAnchors = [];
  const allEdges = []; // { aIdx, bIdx, teamIndex, baseAlpha, color, isCoreTether, staticPosA }
  const pulseTracks = []; // { teamIndex, pathIndices, speed, offset, color, isBinary }

  // Shared sphere geometry for all interactive member star cores
  const sharedStarGeo = new THREE.SphereGeometry(1, 20, 14);
  disposables.push(sharedStarGeo);

  // Build logistics binary orbit orientation helper
  const logisticsBlueprint = CONSTELLATION_BLUEPRINTS.logistics;
  const binaryCenter = new THREE.Vector3(...logisticsBlueprint.barycenter);
  const binaryQuat = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(logisticsBlueprint.orbitTiltX, 0, logisticsBlueprint.orbitTiltZ, 'XYZ')
  );
  const tmpOrbitVec = new THREE.Vector3();
  const tmpVecA = new THREE.Vector3();
  const tmpVecB = new THREE.Vector3();

  // Populate constellations
  let totalStars = 0;
  operationsTeams.forEach((team, tIdx) => {
    const teamId = team.id;
    const palette = TEAM_PALETTES[teamId] || TEAM_PALETTES.default;
    const members = Array.isArray(team.members) ? team.members : [];
    const bp = CONSTELLATION_BLUEPRINTS[teamId];
    const isBinaryTeam = teamId === 'logistics' && members.length === 2;

    const teamState = {
      teamId,
      name: team.name || teamId,
      shortName: team.shortName || team.name || teamId,
      count: members.length,
      palette,
      index: tIdx,
      isBinaryTeam,
      currentFactor: 1.0,
      targetFactor: 1.0,
      centroid: new THREE.Vector3(),
      anchorLocal: new THREE.Vector3(),
      breathFreq: bp?.breathFreq ?? 0.4 + tIdx * 0.04,
      breathAmp: bp?.breathAmp ?? 0.12,
      phaseOffset: tIdx * 1.27,
      memberIndices: [],
      linkColor: new THREE.Color(palette.link),
      tintColor: new THREE.Color(palette.tint),
      coreColor: new THREE.Color(palette.core),
      pulseColor: new THREE.Color(palette.pulse),
    };

    const fallbackCenter = TEAM_FALLBACK_CENTERS[tIdx % TEAM_FALLBACK_CENTERS.length];
    let positions = [];

    if (isBinaryTeam) {
      for (let mIdx = 0; mIdx < 2; mIdx++) {
        const ang = mIdx * Math.PI;
        tmpOrbitVec
          .set(Math.cos(ang) * logisticsBlueprint.orbitRadius, Math.sin(ang) * logisticsBlueprint.orbitRadius, 0)
          .applyQuaternion(binaryQuat)
          .add(binaryCenter);
        positions.push([tmpOrbitVec.x, tmpOrbitVec.y, tmpOrbitVec.z]);
      }
      teamState.centroid.copy(binaryCenter);
    } else if (bp?.positions && bp.positions.length >= members.length) {
      positions = bp.positions.slice(0, members.length);
    } else {
      positions = buildFallbackPositions(members.length, fallbackCenter);
    }

    // Create star meshes
    members.forEach((member, mIdx) => {
      const p = positions[mIdx];
      const basePos = new THREE.Vector3(p[0], p[1], p[2]);
      const isLead = !isBinaryTeam && mIdx === 0;
      const baseScale = isBinaryTeam ? 0.35 : isLead ? 0.40 : 0.28;
      const phase = tIdx * 1.9 + mIdx * 0.87 + (member.glyphSeed ? (member.glyphSeed % 97) * 0.04 : 0);

      const mat = createStarCoreMaterial(palette.core, palette.tint);
      disposables.push(mat);

      const mesh = new THREE.Mesh(sharedStarGeo, mat);
      mesh.position.copy(basePos);
      mesh.scale.setScalar(baseScale);
      mesh.name = `star-${member.id}`;
      mesh.userData = {
        type: 'op',
        member,
        teamId,
        basePos: basePos.clone(),
        phase,
      };

      const entry = {
        mesh,
        member,
        teamId,
        teamIndex: tIdx,
        memberIndex: mIdx,
        basePos,
        currentPos: basePos.clone(),
        phase,
        isLead,
        isBinary: isBinaryTeam,
        haloIndex: totalStars,
        material: mat,
        baseScale,
        currentScale: baseScale,
        currentBrightness: 1.0,
        currentFocus: 0.0,
        targetFocus: 0.0,
      };

      group.add(mesh);
      starMeshes.push(mesh);
      starEntries.push(entry);
      starById.set(member.id, entry);
      teamState.memberIndices.push(totalStars);

      if (!isBinaryTeam) {
        teamState.centroid.add(basePos);
      }
      totalStars++;
    });

    if (!isBinaryTeam && members.length > 0) {
      teamState.centroid.divideScalar(members.length);
    }

    const labelOffset = bp?.labelOffset ?? [0, 2.2, 0.3];
    teamState.anchorLocal.copy(teamState.centroid).add(
      new THREE.Vector3(labelOffset[0], labelOffset[1], labelOffset[2])
    );

    // Constellation edges
    if (isBinaryTeam) {
      const [aIdx, bIdx] = teamState.memberIndices;
      // Celebrated luminous binary bridge
      allEdges.push({
        aIdx,
        bIdx,
        teamIndex: tIdx,
        baseAlpha: 0.86,
        color: teamState.linkColor,
        isCoreTether: false,
      });
      // Delicate whisper tether from binary barycenter toward solar aperture
      allEdges.push({
        aIdx: -1,
        bIdx: -1,
        staticPosA: binaryCenter.clone(),
        staticPosB: new THREE.Vector3(0, -1.9, 0.7),
        teamIndex: tIdx,
        baseAlpha: 0.14,
        color: teamState.linkColor,
        isCoreTether: true,
      });
      pulseTracks.push({
        teamIndex: tIdx,
        pathIndices: [aIdx, bIdx],
        speed: 0.58,
        offset: 0.0,
        color: teamState.pulseColor,
        isBinary: true,
      });
    } else if (bp?.edges && bp.edges.length > 0) {
      bp.edges.forEach(([localA, localB, alpha]) => {
        if (localA < members.length && localB < members.length) {
          allEdges.push({
            aIdx: teamState.memberIndices[localA],
            bIdx: teamState.memberIndices[localB],
            teamIndex: tIdx,
            baseAlpha: alpha,
            color: teamState.linkColor,
            isCoreTether: false,
          });
        }
      });

      // Single faint radial tether linking innermost star to the solar aperture rim
      const coreLocalIdx = Math.min(bp.coreAnchorIndex ?? 0, members.length - 1);
      const anchorStarIdx = teamState.memberIndices[coreLocalIdx];
      if (anchorStarIdx !== undefined) {
        const dir = starEntries[anchorStarIdx].basePos.clone().normalize().multiplyScalar(2.45);
        allEdges.push({
          aIdx: anchorStarIdx,
          bIdx: -1,
          staticPosB: dir,
          teamIndex: tIdx,
          baseAlpha: 0.11,
          color: teamState.linkColor,
          isCoreTether: true,
        });
      }

      const validPath = (bp.pulsePath || [])
        .filter((i) => i < members.length)
        .map((i) => teamState.memberIndices[i]);
      pulseTracks.push({
        teamIndex: tIdx,
        pathIndices: validPath.length >= 2 ? validPath : teamState.memberIndices.slice(),
        speed: 0.24 + (tIdx % 3) * 0.045,
        offset: tIdx * 0.23,
        color: teamState.pulseColor,
        isBinary: false,
      });
    } else if (members.length >= 2) {
      for (let i = 0; i < members.length - 1; i++) {
        allEdges.push({
          aIdx: teamState.memberIndices[i],
          bIdx: teamState.memberIndices[i + 1],
          teamIndex: tIdx,
          baseAlpha: 0.48,
          color: teamState.linkColor,
          isCoreTether: false,
        });
      }
      pulseTracks.push({
        teamIndex: tIdx,
        pathIndices: teamState.memberIndices.slice(),
        speed: 0.28,
        offset: tIdx * 0.2,
        color: teamState.pulseColor,
        isBinary: false,
      });
    }

    teamStates.push(teamState);
    teamById.set(teamId, teamState);

    teamAnchors.push({
      teamId: teamState.teamId,
      name: teamState.name,
      shortName: teamState.shortName,
      count: teamState.count,
      getWorldPos(targetVec3) {
        const out = targetVec3 || new THREE.Vector3();
        out.copy(teamState.anchorLocal);
        out.y += Math.sin(currentTime * teamState.breathFreq + teamState.phaseOffset) * (teamState.breathAmp * 0.65);
        group.updateWorldMatrix(true, false);
        return out.applyMatrix4(group.matrixWorld);
      },
    });
  });

  // ---------------------------------------------------------------------------
  // 1. Single Additive Halo Pass (25 member stars + central solar aperture + binary barycenter)
  // ---------------------------------------------------------------------------
  const hasLogistics = teamById.has('logistics') && teamById.get('logistics').isBinaryTeam;
  const apertureHaloIdx = totalStars;
  const barycenterHaloIdx = hasLogistics ? totalStars + 1 : -1;
  const haloCount = totalStars + 1 + (hasLogistics ? 1 : 0);

  const haloPositions = new Float32Array(haloCount * 3);
  const haloSizes = new Float32Array(haloCount);
  const haloColors = new Float32Array(haloCount * 3);
  const haloAlphas = new Float32Array(haloCount);
  const haloSpikes = new Float32Array(haloCount);

  starEntries.forEach((entry, idx) => {
    const tState = teamStates[entry.teamIndex];
    haloPositions[idx * 3] = entry.basePos.x;
    haloPositions[idx * 3 + 1] = entry.basePos.y;
    haloPositions[idx * 3 + 2] = entry.basePos.z;
    haloSizes[idx] = entry.isBinary ? 2.8 : entry.isLead ? 3.2 : 2.15;
    haloColors[idx * 3] = tState.tintColor.r;
    haloColors[idx * 3 + 1] = tState.tintColor.g;
    haloColors[idx * 3 + 2] = tState.tintColor.b;
    haloAlphas[idx] = entry.isBinary ? 0.92 : entry.isLead ? 0.88 : 0.72;
    haloSpikes[idx] = entry.isBinary ? 0.85 : entry.isLead ? 0.95 : 0.12;
  });

  // Central radiant vermilion-ember solar aperture (matches exterior obsidian-flame Sun)
  haloPositions[apertureHaloIdx * 3] = 0;
  haloPositions[apertureHaloIdx * 3 + 1] = 0;
  haloPositions[apertureHaloIdx * 3 + 2] = -0.6;
  haloSizes[apertureHaloIdx] = 16.0;
  const apertureColor = new THREE.Color(0xc8300a);
  haloColors[apertureHaloIdx * 3] = apertureColor.r;
  haloColors[apertureHaloIdx * 3 + 1] = apertureColor.g;
  haloColors[apertureHaloIdx * 3 + 2] = apertureColor.b;
  haloAlphas[apertureHaloIdx] = 0.40;
  haloSpikes[apertureHaloIdx] = 0.22;

  // Shared luminous barycenter for Logistics binary pair
  if (barycenterHaloIdx !== -1) {
    haloPositions[barycenterHaloIdx * 3] = binaryCenter.x;
    haloPositions[barycenterHaloIdx * 3 + 1] = binaryCenter.y;
    haloPositions[barycenterHaloIdx * 3 + 2] = binaryCenter.z;
    haloSizes[barycenterHaloIdx] = 4.6;
    const bcColor = new THREE.Color(0xe65824);
    haloColors[barycenterHaloIdx * 3] = bcColor.r;
    haloColors[barycenterHaloIdx * 3 + 1] = bcColor.g;
    haloColors[barycenterHaloIdx * 3 + 2] = bcColor.b;
    haloAlphas[barycenterHaloIdx] = 0.42;
    haloSpikes[barycenterHaloIdx] = 0.25;
  }

  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPositions, 3));
  haloGeo.setAttribute('aSize', new THREE.BufferAttribute(haloSizes, 1));
  haloGeo.setAttribute('aColor', new THREE.BufferAttribute(haloColors, 3));
  haloGeo.setAttribute('aAlpha', new THREE.BufferAttribute(haloAlphas, 1));
  haloGeo.setAttribute('aSpike', new THREE.BufferAttribute(haloSpikes, 1));
  const haloMat = createHaloPointsMaterial(pixelRatio);
  const haloPoints = new THREE.Points(haloGeo, haloMat);
  haloPoints.name = 'StarCoronaHalos';
  haloPoints.frustumCulled = false;
  group.add(haloPoints);
  disposables.push(haloGeo, haloMat);

  // ---------------------------------------------------------------------------
  // 2. Single LineSegments for All Constellation Tether Filaments
  // ---------------------------------------------------------------------------
  const lineVertexCount = allEdges.length * 2;
  const linePositions = new Float32Array(lineVertexCount * 3);
  const lineColors = new Float32Array(lineVertexCount * 3);
  const lineAlphas = new Float32Array(lineVertexCount);

  allEdges.forEach((edge, i) => {
    const v0 = i * 2;
    const v1 = v0 + 1;
    lineColors[v0 * 3] = edge.color.r;
    lineColors[v0 * 3 + 1] = edge.color.g;
    lineColors[v0 * 3 + 2] = edge.color.b;
    lineColors[v1 * 3] = edge.color.r;
    lineColors[v1 * 3 + 1] = edge.color.g;
    lineColors[v1 * 3 + 2] = edge.color.b;

    const pA = edge.aIdx >= 0 ? starEntries[edge.aIdx].basePos : edge.staticPosA;
    const pB = edge.bIdx >= 0 ? starEntries[edge.bIdx].basePos : edge.staticPosB;
    linePositions[v0 * 3] = pA.x;
    linePositions[v0 * 3 + 1] = pA.y;
    linePositions[v0 * 3 + 2] = pA.z;
    linePositions[v1 * 3] = pB.x;
    linePositions[v1 * 3 + 1] = pB.y;
    linePositions[v1 * 3 + 2] = pB.z;

    lineAlphas[v0] = edge.baseAlpha;
    lineAlphas[v1] = edge.isCoreTether ? edge.baseAlpha * 0.25 : edge.baseAlpha;
  });

  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  lineGeo.setAttribute('aColor', new THREE.BufferAttribute(lineColors, 3));
  lineGeo.setAttribute('aAlpha', new THREE.BufferAttribute(lineAlphas, 1));
  const lineMat = createLineMaterial();
  const filamentLines = new THREE.LineSegments(lineGeo, lineMat);
  filamentLines.name = 'ConstellationFilaments';
  filamentLines.frustumCulled = false;
  group.add(filamentLines);
  disposables.push(lineGeo, lineMat);

  // ---------------------------------------------------------------------------
  // 3. Traveling Photon Pulses (5 luminous motes, 1 per team gliding along links)
  // ---------------------------------------------------------------------------
  const pulseCount = pulseTracks.length;
  const pulsePositions = new Float32Array(pulseCount * 3);
  const pulseSizes = new Float32Array(pulseCount);
  const pulseColors = new Float32Array(pulseCount * 3);
  const pulseAlphas = new Float32Array(pulseCount);

  pulseTracks.forEach((track, i) => {
    pulseSizes[i] = track.isBinary ? 2.15 : 1.75;
    pulseColors[i * 3] = track.color.r;
    pulseColors[i * 3 + 1] = track.color.g;
    pulseColors[i * 3 + 2] = track.color.b;
    pulseAlphas[i] = 0.9;
  });

  const pulseGeo = new THREE.BufferGeometry();
  pulseGeo.setAttribute('position', new THREE.BufferAttribute(pulsePositions, 3));
  pulseGeo.setAttribute('aSize', new THREE.BufferAttribute(pulseSizes, 1));
  pulseGeo.setAttribute('aColor', new THREE.BufferAttribute(pulseColors, 3));
  pulseGeo.setAttribute('aAlpha', new THREE.BufferAttribute(pulseAlphas, 1));
  const pulseMat = createPulseMaterial(pixelRatio);
  const pulsePoints = new THREE.Points(pulseGeo, pulseMat);
  pulsePoints.name = 'TravelingPhotonPulses';
  pulsePoints.frustumCulled = false;
  group.add(pulsePoints);
  disposables.push(pulseGeo, pulseMat);

  // ---------------------------------------------------------------------------
  // 4. Warm Obsidian-Amber Solar Chamber Dust Cloud (~180 drifting motes)
  // ---------------------------------------------------------------------------
  const dustCount = 180;
  const dustRng = seededRandom(84217);
  const dustPositions = new Float32Array(dustCount * 3);
  const dustSizes = new Float32Array(dustCount);
  const dustPhases = new Float32Array(dustCount);
  const dustColors = new Float32Array(dustCount * 3);
  const warmDustPalette = [
    new THREE.Color(0xe04818),
    new THREE.Color(0xb82e0c),
    new THREE.Color(0xf07846),
    new THREE.Color(0xd8c8be),
  ];

  for (let i = 0; i < dustCount; i++) {
    const theta = dustRng() * Math.PI * 2;
    const phi = Math.acos(2 * dustRng() - 1);
    const r = 3.2 + Math.pow(dustRng(), 0.72) * 14.8;
    dustPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta) * 1.12;
    dustPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.92;
    dustPositions[i * 3 + 2] = r * Math.cos(phi) * 0.65 - 0.8;

    dustSizes[i] = 0.48 + dustRng() * 0.95;
    dustPhases[i] = dustRng() * Math.PI * 2;

    const c = warmDustPalette[Math.floor(dustRng() * warmDustPalette.length)];
    dustColors[i * 3] = c.r;
    dustColors[i * 3 + 1] = c.g;
    dustColors[i * 3 + 2] = c.b;
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSizes, 1));
  dustGeo.setAttribute('aPhase', new THREE.BufferAttribute(dustPhases, 1));
  dustGeo.setAttribute('aColor', new THREE.BufferAttribute(dustColors, 3));
  const dustMat = createDustMaterial(pixelRatio);
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.name = 'SolarChamberDust';
  dustPoints.frustumCulled = false;
  group.add(dustPoints);
  disposables.push(dustGeo, dustMat);

  // ---------------------------------------------------------------------------
  // 5. Faint Sweeping Curved Hairline Corona Rings (single LineSegments)
  // ---------------------------------------------------------------------------
  const ringPos = [];
  const ringCol = [];
  const ringAlpha = [];

  // Outer grand equatorial frame with delicate degree ticks
  appendArcSegments(ringPos, ringCol, ringAlpha, {
    radius: 13.8,
    segments: 120,
    startAngle: -0.35,
    endAngle: Math.PI * 1.82,
    rotX: 0.24,
    rotY: -0.14,
    rotZ: 0.08,
    color: 0xb83c18,
    baseAlpha: 0.16,
    fadeEnds: true,
    ticksEvery: 10,
    tickLength: 0.34,
  });

  // Mid sweeping counter-tilted solar meridian arc
  appendArcSegments(ringPos, ringCol, ringAlpha, {
    radius: 11.4,
    segments: 96,
    startAngle: 0.3,
    endAngle: Math.PI * 1.55,
    rotX: -0.58,
    rotY: 0.32,
    rotZ: -0.18,
    color: 0xd46a44,
    baseAlpha: 0.10,
    fadeEnds: true,
  });

  // Inner luminous solar aperture iris ring
  appendArcSegments(ringPos, ringCol, ringAlpha, {
    radius: 2.55,
    segments: 72,
    startAngle: 0,
    endAngle: Math.PI * 2,
    rotX: 0.08,
    rotY: -0.05,
    rotZ: 0,
    color: 0xd9481a,
    baseAlpha: 0.30,
    fadeEnds: false,
    ticksEvery: 12,
    tickLength: 0.18,
  });

  const chamberRingGeo = new THREE.BufferGeometry();
  chamberRingGeo.setAttribute('position', new THREE.Float32BufferAttribute(ringPos, 3));
  chamberRingGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(ringCol, 3));
  chamberRingGeo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(ringAlpha, 1));
  const chamberRingMat = createLineMaterial();
  const chamberRings = new THREE.LineSegments(chamberRingGeo, chamberRingMat);
  chamberRings.name = 'SolarCoronaRings';
  group.add(chamberRings);
  disposables.push(chamberRingGeo, chamberRingMat);

  // ---------------------------------------------------------------------------
  // 6. Delicate Hairline Orbit Halo Framing the Logistics Binary-Star Pair
  // ---------------------------------------------------------------------------
  let binaryHaloMesh = null;
  let binaryHaloMat = null;
  if (hasLogistics) {
    const bPos = [];
    const bCol = [];
    const bAlpha = [];
    // Primary full hairline ring
    appendArcSegments(bPos, bCol, bAlpha, {
      radius: logisticsBlueprint.haloRadius,
      segments: 72,
      startAngle: 0,
      endAngle: Math.PI * 2,
      color: 0xe05824,
      baseAlpha: 0.40,
      ticksEvery: 18,
      tickLength: 0.2,
    });
    // Inner orbital track matching the binary stars' exact path
    appendArcSegments(bPos, bCol, bAlpha, {
      radius: logisticsBlueprint.orbitRadius,
      segments: 56,
      startAngle: 0,
      endAngle: Math.PI * 2,
      color: 0xa83816,
      baseAlpha: 0.26,
    });

    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
    bGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(bCol, 3));
    bGeo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(bAlpha, 1));
    binaryHaloMat = createLineMaterial();
    binaryHaloMesh = new THREE.LineSegments(bGeo, binaryHaloMat);
    binaryHaloMesh.name = 'LogisticsBinaryHalo';
    binaryHaloMesh.position.copy(binaryCenter);
    binaryHaloMesh.quaternion.copy(binaryQuat);
    group.add(binaryHaloMesh);
    disposables.push(bGeo, binaryHaloMat);
  }

  // ---------------------------------------------------------------------------
  // 7. Rotating Astronomical Reticle Ring for Focused Member Star
  // ---------------------------------------------------------------------------
  const retPos = [];
  const retCol = [];
  const retAlpha = [];
  appendArcSegments(retPos, retCol, retAlpha, {
    radius: 0.94,
    segments: 48,
    startAngle: 0.22,
    endAngle: Math.PI * 0.85,
    color: 0xffd8c2,
    baseAlpha: 0.88,
  });
  appendArcSegments(retPos, retCol, retAlpha, {
    radius: 0.94,
    segments: 48,
    startAngle: Math.PI * 1.22,
    endAngle: Math.PI * 1.85,
    color: 0xffd8c2,
    baseAlpha: 0.88,
  });
  // Crisp cross-hair ticks
  const tickR0 = 0.72;
  const tickR1 = 1.18;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    retPos.push(
      Math.cos(a) * tickR0, Math.sin(a) * tickR0, 0,
      Math.cos(a) * tickR1, Math.sin(a) * tickR1, 0
    );
    retCol.push(1, 0.95, 0.82, 1, 0.95, 0.82);
    retAlpha.push(0.45, 0.92);
  }
  const reticleGeo = new THREE.BufferGeometry();
  reticleGeo.setAttribute('position', new THREE.Float32BufferAttribute(retPos, 3));
  reticleGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(retCol, 3));
  reticleGeo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(retAlpha, 1));
  const reticleMat = createLineMaterial();
  const focusReticle = new THREE.LineSegments(reticleGeo, reticleMat);
  focusReticle.name = 'FocusedMemberReticle';
  focusReticle.visible = false;
  group.add(focusReticle);
  disposables.push(reticleGeo, reticleMat);

  // ---------------------------------------------------------------------------
  // Internal State & Control Methods
  // ---------------------------------------------------------------------------
  let activeFilter = 'all';
  let focusedMemberId = null;
  let visibilityProgress = 0;
  let currentTime = 0;
  const spinQuat = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1);

  function setTeamFilter(teamId) {
    const next = teamId && teamById.has(teamId) ? teamId : 'all';
    activeFilter = next;
    teamStates.forEach((tState) => {
      if (activeFilter === 'all') {
        tState.targetFactor = 1.0;
      } else {
        tState.targetFactor = tState.teamId === activeFilter ? 1.18 : 0.22;
      }
    });
  }

  function setFocusedMember(memberId) {
    focusedMemberId = memberId && starById.has(memberId) ? memberId : null;
    starEntries.forEach((entry) => {
      entry.targetFocus = entry.member.id === focusedMemberId ? 1.0 : 0.0;
    });
    focusReticle.visible = focusedMemberId !== null;
  }

  function setVisibilityProgress(progress) {
    visibilityProgress = clamp01(progress);
    const visible = visibilityProgress > 0.005;
    group.visible = visible;
    if (!visible) return;

    const ease = 1 - Math.pow(1 - visibilityProgress, 3);
    const fade = smoothstep(0.0, 0.86, visibilityProgress);

    const bloomScale = 0.62 + 0.38 * ease;
    group.scale.setScalar(bloomScale);
    group.rotation.z = (1 - ease) * -0.075;

    haloMat.uniforms.uVisibility.value = fade;
    lineMat.uniforms.uVisibility.value = fade;
    pulseMat.uniforms.uVisibility.value = fade;
    dustMat.uniforms.uVisibility.value = fade;
    chamberRingMat.uniforms.uVisibility.value = fade;
    reticleMat.uniforms.uVisibility.value = fade;
    if (binaryHaloMat) {
      binaryHaloMat.uniforms.uVisibility.value = fade;
    }
    starEntries.forEach((entry) => {
      entry.material.uniforms.uVisibility.value = fade;
    });
  }

  function getMemberWorldPos(memberId, targetVec3) {
    const entry = starById.get(memberId);
    if (!entry) return null;
    const out = targetVec3 || new THREE.Vector3();
    group.updateWorldMatrix(true, false);
    return out.copy(entry.currentPos).applyMatrix4(group.matrixWorld);
  }

  function getTeamFocusPoint(teamId, targetVec3) {
    const out = targetVec3 || new THREE.Vector3();
    if (!teamId || teamId === 'all' || !teamById.has(teamId)) {
      return out.set(0, 0, 0);
    }
    const tState = teamById.get(teamId);
    out.copy(tState.centroid);
    if (group.parent) {
      group.parent.updateWorldMatrix(true, false);
      out.add(group.position).applyMatrix4(group.parent.matrixWorld);
    } else {
      out.add(group.position);
    }
    return out;
  }

  function update(time = 0, dt = 0.016) {
    currentTime = time;
    if (!group.visible && visibilityProgress <= 0.005) return;

    const safeDt = Math.min(Math.max(dt, 0.001), 0.1);
    const lerpRate = 1 - Math.exp(-safeDt * 6.5);

    haloMat.uniforms.uTime.value = time;
    dustMat.uniforms.uTime.value = time;

    // Gentle chamber corona ring drift
    chamberRings.rotation.y = Math.sin(time * 0.09) * 0.08;
    chamberRings.rotation.z = time * 0.018;

    // Smooth team filter factors
    teamStates.forEach((tState) => {
      tState.currentFactor += (tState.targetFactor - tState.currentFactor) * lerpRate;
    });

    // Update Logistics binary halo gentle counter-spin & brightness
    if (binaryHaloMesh && binaryHaloMat) {
      const logState = teamById.get('logistics');
      const logFactor = logState ? logState.currentFactor : 1.0;
      spinQuat.setFromAxisAngle(zAxis, -time * 0.12);
      binaryHaloMesh.quaternion.copy(binaryQuat).multiply(spinQuat);
      binaryHaloMat.uniforms.uVisibility.value =
        smoothstep(0.0, 0.86, visibilityProgress) * (0.28 + 0.72 * clamp01(logFactor));
    }

    // Update all 25 member stars (breathing + Logistics binary orbit)
    const haloPosAttr = haloGeo.attributes.position;
    const haloSizeAttr = haloGeo.attributes.aSize;
    const haloAlphaAttr = haloGeo.attributes.aAlpha;
    const haloSpikeAttr = haloGeo.attributes.aSpike;

    for (let i = 0; i < starEntries.length; i++) {
      const entry = starEntries[i];
      const tState = teamStates[entry.teamIndex];
      const factor = tState.currentFactor;
      const isFocused = entry.member.id === focusedMemberId;

      entry.currentFocus += (entry.targetFocus - entry.currentFocus) * lerpRate;
      const targetBright = isFocused
        ? 1.35
        : activeFilter === 'all'
          ? 1.0
          : tState.teamId === activeFilter
            ? 1.18
            : 0.22;
      entry.currentBrightness += (targetBright - entry.currentBrightness) * lerpRate;

      if (entry.isBinary) {
        const ang = entry.memberIndex * Math.PI + time * logisticsBlueprint.orbitSpeed;
        tmpOrbitVec
          .set(
            Math.cos(ang) * logisticsBlueprint.orbitRadius,
            Math.sin(ang) * logisticsBlueprint.orbitRadius,
            Math.sin(time * 0.7 + entry.memberIndex * Math.PI) * 0.14
          )
          .applyQuaternion(binaryQuat)
          .add(binaryCenter);
        entry.currentPos.copy(tmpOrbitVec);
      } else {
        const breathY = Math.sin(time * tState.breathFreq + tState.phaseOffset) * tState.breathAmp;
        const microX = Math.sin(time * 0.55 + entry.phase) * 0.085;
        const microY = Math.cos(time * 0.48 + entry.phase * 1.15) * 0.075;
        const microZ = Math.sin(time * 0.37 + entry.phase * 0.8) * 0.11;
        entry.currentPos.set(
          entry.basePos.x + microX,
          entry.basePos.y + breathY + microY,
          entry.basePos.z + microZ
        );
      }

      entry.mesh.position.copy(entry.currentPos);

      const scaleTarget =
        entry.baseScale *
        (0.86 + 0.18 * clamp01(factor)) *
        (1.0 + entry.currentFocus * 0.28 + Math.sin(time * 1.3 + entry.phase) * 0.025);
      entry.currentScale += (scaleTarget - entry.currentScale) * lerpRate;
      entry.mesh.scale.setScalar(entry.currentScale);

      entry.material.uniforms.uBrightness.value = entry.currentBrightness;
      entry.material.uniforms.uFocus.value = entry.currentFocus;

      // Sync additive halo point
      const hIdx = entry.haloIndex;
      haloPosAttr.setXYZ(hIdx, entry.currentPos.x, entry.currentPos.y, entry.currentPos.z);
      const pulse = 1.0 + Math.sin(time * 1.65 + entry.phase) * 0.07;
      const baseHalo = entry.isBinary ? 4.4 : entry.isLead ? 4.9 : 3.45;
      haloSizeAttr.setX(hIdx, baseHalo * pulse * (0.76 + 0.28 * clamp01(factor) + entry.currentFocus * 0.38));
      const baseAlpha = entry.isBinary ? 0.92 : entry.isLead ? 0.88 : 0.72;
      haloAlphaAttr.setX(hIdx, baseAlpha * entry.currentBrightness);
      const baseSpike = entry.isBinary ? 0.85 : entry.isLead ? 0.95 : 0.12;
      haloSpikeAttr.setX(hIdx, Math.min(1.4, baseSpike + entry.currentFocus * 0.9));
    }

    // Subtle aperture breath
    haloSizeAttr.setX(apertureHaloIdx, 17.5 + Math.sin(time * 0.45) * 1.15);
    haloAlphaAttr.setX(apertureHaloIdx, 0.32 + Math.sin(time * 0.55) * 0.04);

    // Logistics shared barycenter gentle shimmer synced with team filter
    if (barycenterHaloIdx !== -1) {
      const logState = teamById.get('logistics');
      const logF = logState ? logState.currentFactor : 1.0;
      haloSizeAttr.setX(barycenterHaloIdx, (5.1 + Math.sin(time * 1.1) * 0.45) * (0.75 + 0.25 * logF));
      haloAlphaAttr.setX(barycenterHaloIdx, 0.42 * clamp01(logF));
    }

    haloPosAttr.needsUpdate = true;
    haloSizeAttr.needsUpdate = true;
    haloAlphaAttr.needsUpdate = true;
    haloSpikeAttr.needsUpdate = true;

    // Update constellation tether filaments
    const lPosAttr = lineGeo.attributes.position;
    const lAlphaAttr = lineGeo.attributes.aAlpha;
    for (let i = 0; i < allEdges.length; i++) {
      const edge = allEdges[i];
      const tState = teamStates[edge.teamIndex];
      const v0 = i * 2;
      const v1 = v0 + 1;

      const pA = edge.aIdx >= 0 ? starEntries[edge.aIdx].currentPos : edge.staticPosA;
      const pB = edge.bIdx >= 0 ? starEntries[edge.bIdx].currentPos : edge.staticPosB;
      lPosAttr.setXYZ(v0, pA.x, pA.y, pA.z);
      lPosAttr.setXYZ(v1, pB.x, pB.y, pB.z);

      const dim = clamp01(tState.currentFactor);
      const alphaScale = edge.isCoreTether ? 0.18 + 0.82 * dim : dim;
      lAlphaAttr.setX(v0, edge.baseAlpha * alphaScale);
      lAlphaAttr.setX(v1, (edge.isCoreTether ? edge.baseAlpha * 0.25 : edge.baseAlpha) * alphaScale);
    }
    lPosAttr.needsUpdate = true;
    lAlphaAttr.needsUpdate = true;

    // Update traveling photon pulses (1 per team)
    const pPosAttr = pulseGeo.attributes.position;
    const pAlphaAttr = pulseGeo.attributes.aAlpha;
    const pSizeAttr = pulseGeo.attributes.aSize;
    for (let i = 0; i < pulseTracks.length; i++) {
      const track = pulseTracks[i];
      const tState = teamStates[track.teamIndex];
      const path = track.pathIndices;
      if (path.length < 2) continue;

      let u;
      let segIdx;
      if (track.isBinary) {
        // Ping-pong smoothly across the binary bridge
        const wave = 0.5 - 0.5 * Math.cos(time * Math.PI * track.speed);
        tmpVecA.copy(starEntries[path[0]].currentPos);
        tmpVecB.copy(starEntries[path[1]].currentPos);
        tmpVecA.lerp(tmpVecB, wave);
        u = wave;
      } else {
        const segCount = path.length;
        const cycle = (time * track.speed + track.offset) % segCount;
        segIdx = Math.floor(cycle);
        u = cycle - segIdx;
        const aIdx = path[segIdx];
        const bIdx = path[(segIdx + 1) % path.length];
        tmpVecA.copy(starEntries[aIdx].currentPos).lerp(starEntries[bIdx].currentPos, u);
      }

      pPosAttr.setXYZ(i, tmpVecA.x, tmpVecA.y, tmpVecA.z);
      const nearEnd = Math.sin(u * Math.PI);
      const factor = clamp01(tState.currentFactor);
      pAlphaAttr.setX(i, (0.38 + 0.62 * nearEnd) * (0.2 + 0.8 * factor));
      pSizeAttr.setX(i, (track.isBinary ? 2.15 : 1.75) * (0.85 + 0.35 * nearEnd));
    }
    pPosAttr.needsUpdate = true;
    pAlphaAttr.needsUpdate = true;
    pSizeAttr.needsUpdate = true;

    // Update focused member rotating reticle ring
    if (focusedMemberId) {
      const focusedEntry = starById.get(focusedMemberId);
      if (focusedEntry) {
        focusReticle.visible = true;
        focusReticle.position.copy(focusedEntry.currentPos);
        focusReticle.rotation.z = time * 0.62;
        focusReticle.rotation.x = Math.sin(time * 0.45) * 0.16;
        const rPulse = 1.0 + Math.sin(time * 2.2) * 0.06;
        focusReticle.scale.setScalar(rPulse * (focusedEntry.isBinary ? 1.12 : 1.0));
      }
    } else {
      focusReticle.visible = false;
    }
  }

  function dispose() {
    disposables.forEach((item) => {
      if (item && typeof item.dispose === 'function') {
        item.dispose();
      }
    });
    group.clear();
  }

  return {
    group,
    starMeshes,
    teamAnchors,
    getMemberWorldPos,
    getTeamFocusPoint,
    setTeamFilter,
    setFocusedMember,
    setVisibilityProgress,
    update,
    dispose,
  };
}
