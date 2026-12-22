/**
 * SPECANCIENS — Procedural Monochrome Eclipse Portrait Renderer
 *
 * Renders either:
 * - A monochrome silver-halide `<img>` when `member.photo` is provided (with automatic
 *   fallback to the procedural plate if the image fails to load), OR
 * - A deterministic high-DPI `<canvas>` eclipse/astrolabe portrait seeded from `glyphSeed`.
 */

const BG_DARK = '#0b0b0e';
const IVORY = '#f4f1ea';
const SILVER = '#b8b4ac';

/** Deterministic PRNG (Mulberry32) */
function createRng(seed) {
  let state = (Math.abs(Math.floor(seed || 1)) + 0x6d2b79f5) >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash fallback if glyphSeed is missing */
function resolveSeed(member) {
  if (typeof member?.glyphSeed === 'number' && Number.isFinite(member.glyphSeed)) {
    return member.glyphSeed;
  }
  const str = `${member?.id || ''}:${member?.name || 'spec'}`;
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Extract subtle 1–2 character monogram from member name */
function getInitials(member) {
  if (!member?.name || member.vacant) return '';
  const cleaned = member.name
    .replace(/\./g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (cleaned.length === 0) return '';
  if (cleaned.length === 1) return cleaned[0].slice(0, 2).toUpperCase();
  return `${cleaned[0][0]}${cleaned[cleaned.length - 1][0]}`.toUpperCase();
}

/** Format coordinate stamp (`ORB·01` or `SUN·01`) */
function getCoordinateStamp(member, options) {
  if (options?.coordinate) return String(options.coordinate);
  if (typeof member?.code === 'string' && member.code.trim()) {
    return member.code.replace('-', '·').toUpperCase();
  }
  if (typeof member?.orbit === 'number') {
    return `ORB·${String(member.orbit).padStart(2, '0')}`;
  }
  if (typeof options?.index === 'number') {
    return `SUN·${String(options.index + 1).padStart(2, '0')}`;
  }
  const idMatch = typeof member?.id === 'string' ? member.id.match(/(\d+)$/) : null;
  if (idMatch) {
    const prefix = member.id.startsWith('exec') ? 'ORB' : 'SUN';
    return `${prefix}·${idMatch[1].padStart(2, '0')}`;
  }
  return 'SUN·00';
}

/** Secondary subtle metadata stamp for bottom-left */
function getFooterStamp(member) {
  if (member?.vacant) return 'UNOCCUPIED';
  if (member?.branch) return String(member.branch).toUpperCase();
  if (member?.batch) return String(member.batch).toUpperCase();
  if (member?.year) return String(member.year).toUpperCase();
  return 'SPECANCIENS';
}

/** Measure logical canvas size from container or options */
function resolveDimensions(containerEl, options) {
  const rect = containerEl.getBoundingClientRect?.() || { width: 0, height: 0 };
  const aspect =
    typeof options?.aspectRatio === 'number' && options.aspectRatio > 0
      ? options.aspectRatio
      : 4 / 5;

  let width = options?.width || Math.round(rect.width);
  let height = options?.height || Math.round(rect.height);

  if (width <= 0 && height <= 0) {
    width = 320;
    height = Math.round(width / aspect);
  } else if (width <= 0) {
    width = Math.round(height * aspect);
  } else if (height <= 0) {
    height = Math.round(width / aspect);
  }

  return {
    width: Math.max(120, width),
    height: Math.max(120, height),
  };
}

/** Subtle seeded silver-halide film grain */
function paintFilmGrain(ctx, width, height, rng, alpha = 0.04) {
  const grainCanvas = document.createElement('canvas');
  const gSize = 128;
  grainCanvas.width = gSize;
  grainCanvas.height = gSize;
  const gCtx = grainCanvas.getContext('2d');
  if (!gCtx) return;

  const img = gCtx.createImageData(gSize, gSize);
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const v = Math.floor(110 + rng() * 145);
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = Math.min(255, v - 2);
    data[i + 3] = Math.floor(rng() * 255 * alpha);
  }
  gCtx.putImageData(img, 0, 0);

  const pattern = ctx.createPattern(grainCanvas, 'repeat');
  if (pattern) {
    ctx.save();
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

/** Swiss corner registration marks + delicate outer plate border */
function paintPlateFrame(ctx, w, h, pad) {
  ctx.save();
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.12)';
  ctx.lineWidth = 0.75;
  ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

  // Subtle corner crop ticks
  const tick = Math.min(8, Math.max(5, Math.min(w, h) * 0.025));
  const corners = [
    [pad, pad, 1, 1],
    [w - pad, pad, -1, 1],
    [pad, h - pad, 1, -1],
    [w - pad, h - pad, -1, -1],
  ];
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.34)';
  ctx.lineWidth = 0.9;
  for (const [x, y, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x - dx * 2, y);
    ctx.lineTo(x + dx * tick, y);
    ctx.moveTo(x, y - dy * 2);
    ctx.lineTo(x, y + dy * tick);
    ctx.stroke();
  }
  ctx.restore();
}

/** Astrolabe degree tick ring */
function paintAstrolabeTicks(ctx, cx, cy, outerR, rng, isVacant) {
  ctx.save();
  const baseAlpha = isVacant ? 0.16 : 0.22;
  const count = 72; // every 5 degrees
  const phaseOffset = rng() * Math.PI * 2;

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + phaseOffset;
    const isCardinal = i % 18 === 0;
    const isMajor = i % 9 === 0;
    const isMid = i % 3 === 0;

    const len = isCardinal ? outerR * 0.095 : isMajor ? outerR * 0.068 : isMid ? outerR * 0.042 : outerR * 0.022;
    const alpha = isCardinal ? baseAlpha * 2.1 : isMajor ? baseAlpha * 1.45 : isMid ? baseAlpha : baseAlpha * 0.55;

    const r1 = outerR - len;
    const r2 = outerR;
    ctx.strokeStyle = `rgba(244, 241, 234, ${Math.min(0.58, alpha)})`;
    ctx.lineWidth = isCardinal ? 0.95 : 0.65;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
    ctx.lineTo(cx + Math.cos(angle) * r2, cy + Math.sin(angle) * r2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Concentric Swiss hairline orbital arcs */
function paintOrbitalArcs(ctx, cx, cy, r, rng, isVacant) {
  ctx.save();
  const rings = isVacant
    ? [
        { scale: 1.46, alpha: 0.08, dash: [2, 5] },
        { scale: 1.24, alpha: 0.13, dash: [] },
      ]
    : [
        { scale: 1.56, alpha: 0.075, dash: [] },
        { scale: 1.38, alpha: 0.12, dash: [] },
        { scale: 1.22, alpha: 0.16, dash: [1, 4] },
      ];

  for (const ring of rings) {
    const start = rng() * Math.PI * 2;
    const sweep = ring.dash.length ? Math.PI * (1.1 + rng() * 0.7) : Math.PI * (0.65 + rng() * 1.15);
    ctx.beginPath();
    ctx.setLineDash(ring.dash);
    ctx.strokeStyle = `rgba(244, 241, 234, ${ring.alpha})`;
    ctx.lineWidth = 0.7;
    ctx.arc(cx, cy, r * ring.scale, start, start + sweep);
    ctx.stroke();
  }

  // Secondary thin opposite arc for balance
  const start2 = rng() * Math.PI * 2;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.strokeStyle = `rgba(184, 180, 172, ${isVacant ? 0.09 : 0.14})`;
  ctx.lineWidth = 0.6;
  ctx.arc(cx, cy, r * 1.66, start2, start2 + Math.PI * (0.28 + rng() * 0.35));
  ctx.stroke();

  // Small orbital node dot on one outer arc (only for active members)
  if (!isVacant) {
    const nodeAngle = rng() * Math.PI * 2;
    const nodeR = r * 1.38;
    const nx = cx + Math.cos(nodeAngle) * nodeR;
    const ny = cy + Math.sin(nodeAngle) * nodeR;
    ctx.fillStyle = 'rgba(244, 241, 234, 0.72)';
    ctx.beginPath();
    ctx.arc(nx, ny, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 241, 234, 0.25)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.arc(nx, ny, 4.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Paint surreal hollow dashed eclipse ring for vacant Orbit 8 */
function paintVacantEclipse(ctx, cx, cy, discR, outerR, rng) {
  ctx.save();

  // Faint waiting corona halo
  const halo = ctx.createRadialGradient(cx, cy, discR * 0.85, cx, cy, outerR * 1.12);
  halo.addColorStop(0, 'rgba(244, 241, 234, 0.055)');
  halo.addColorStop(0.5, 'rgba(244, 241, 234, 0.018)');
  halo.addColorStop(1, 'rgba(11, 11, 14, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR * 1.12, 0, Math.PI * 2);
  ctx.fill();

  // Crossed astrolabe hairlines
  const arm = outerR * 0.94;
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.16)';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(cx - arm, cy);
  ctx.lineTo(cx - discR * 0.22, cy);
  ctx.moveTo(cx + discR * 0.22, cy);
  ctx.lineTo(cx + arm, cy);
  ctx.moveTo(cx, cy - arm);
  ctx.lineTo(cx, cy - discR * 0.22);
  ctx.moveTo(cx, cy + discR * 0.22);
  ctx.lineTo(cx, cy + arm);
  ctx.stroke();

  // Subtle diagonal secondary hairlines
  const dArm = discR * 1.16;
  const rot = Math.PI / 4;
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.075)';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(rot) * dArm, cy - Math.sin(rot) * dArm);
  ctx.lineTo(cx - Math.cos(rot) * discR * 0.55, cy - Math.sin(rot) * discR * 0.55);
  ctx.moveTo(cx + Math.cos(rot) * discR * 0.55, cy + Math.sin(rot) * discR * 0.55);
  ctx.lineTo(cx + Math.cos(rot) * dArm, cy + Math.sin(rot) * dArm);
  ctx.moveTo(cx - Math.cos(rot) * dArm, cy + Math.sin(rot) * dArm);
  ctx.lineTo(cx - Math.cos(rot) * discR * 0.55, cy + Math.sin(rot) * discR * 0.55);
  ctx.moveTo(cx + Math.cos(rot) * discR * 0.55, cy - Math.sin(rot) * discR * 0.55);
  ctx.lineTo(cx + Math.cos(rot) * dArm, cy - Math.sin(rot) * dArm);
  ctx.stroke();

  // Primary hollow dashed eclipse ring
  ctx.setLineDash([5, 6]);
  ctx.lineDashOffset = rng() * 11;
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.62)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(cx, cy, discR, 0, Math.PI * 2);
  ctx.stroke();

  // Faint inner counter-dashed ring
  ctx.setLineDash([1.5, 4.5]);
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.25)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(cx, cy, discR * 0.82, 0, Math.PI * 2);
  ctx.stroke();

  // Tiny hollow open center reticle
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.46)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(3.5, discR * 0.11), 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

/** Paint luminous monochrome solar/lunar eclipse for active members */
function paintActiveEclipse(ctx, cx, cy, discR, outerR, rng, initials) {
  const angle = rng() * Math.PI * 2;
  // Blend between dramatic crescent, near-total diamond ring, and annular alignment
  const modeRoll = rng();
  let offsetFrac;
  if (modeRoll < 0.24) {
    // Near-totality / subtle annular corona
    offsetFrac = 0.04 + rng() * 0.09;
  } else if (modeRoll < 0.68) {
    // Classic sculptural eclipse crescent
    offsetFrac = 0.16 + rng() * 0.19;
  } else {
    // Expressive deep crescent phase
    offsetFrac = 0.36 + rng() * 0.2;
  }

  const occluderX = cx + Math.cos(angle) * (discR * offsetFrac);
  const occluderY = cy + Math.sin(angle) * (discR * offsetFrac);
  const occluderR = discR * (modeRoll < 0.24 ? 0.96 + rng() * 0.03 : 0.94 + rng() * 0.08);
  const brightAngle = angle + Math.PI; // opposite side catches the strongest ivory limb

  ctx.save();

  // 1. Wide soft atmospheric corona glow
  const corona = ctx.createRadialGradient(cx, cy, discR * 0.72, cx, cy, outerR * 1.18);
  corona.addColorStop(0, 'rgba(244, 241, 234, 0.34)');
  corona.addColorStop(0.24, 'rgba(244, 241, 234, 0.14)');
  corona.addColorStop(0.55, 'rgba(184, 180, 172, 0.045)');
  corona.addColorStop(1, 'rgba(11, 11, 14, 0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR * 1.18, 0, Math.PI * 2);
  ctx.fill();

  // 2. Anisotropic coronal streamers radiating delicately from bright limb
  const rayCount = 26;
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < rayCount; i++) {
    const a = (i / rayCount) * Math.PI * 2 + (rng() - 0.5) * 0.12;
    const align = 0.5 + 0.5 * Math.cos(a - brightAngle);
    const len = discR * (1.16 + Math.pow(align, 2.2) * (0.48 + rng() * 0.26) + rng() * 0.12);
    const alpha = 0.03 + Math.pow(align, 2.8) * 0.11;
    ctx.strokeStyle = `rgba(244, 241, 234, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 0.55 + rng() * 0.9;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * discR * 0.94, Math.sin(a) * discR * 0.94);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Soft directional flare bloom anchored on the bright limb cusp
  const limbX = cx + Math.cos(brightAngle) * discR * 0.97;
  const limbY = cy + Math.sin(brightAngle) * discR * 0.97;
  const flare = ctx.createRadialGradient(limbX, limbY, 0, limbX, limbY, discR * 0.92);
  flare.addColorStop(0, 'rgba(244, 241, 234, 0.52)');
  flare.addColorStop(0.28, 'rgba(244, 241, 234, 0.14)');
  flare.addColorStop(1, 'rgba(244, 241, 234, 0)');
  ctx.fillStyle = flare;
  ctx.beginPath();
  ctx.arc(limbX, limbY, discR * 0.92, 0, Math.PI * 2);
  ctx.fill();

  // 4. Luminous ivory solar disc
  const solarGrad = ctx.createRadialGradient(limbX, limbY, discR * 0.08, cx, cy, discR * 1.04);
  solarGrad.addColorStop(0, IVORY);
  solarGrad.addColorStop(0.62, '#dcd8cf');
  solarGrad.addColorStop(1, SILVER);
  ctx.fillStyle = solarGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, discR, 0, Math.PI * 2);
  ctx.fill();

  // 5. Crisp eclipse edge sheen (fine inner rim glow)
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.85)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(cx, cy, discR, 0, Math.PI * 2);
  ctx.stroke();

  // 6. Deep obsidian occluding shadow disc (carving the eclipse phase)
  const shadowGrad = ctx.createRadialGradient(
    occluderX + Math.cos(brightAngle) * occluderR * 0.25,
    occluderY + Math.sin(brightAngle) * occluderR * 0.25,
    occluderR * 0.1,
    occluderX,
    occluderY,
    occluderR * 1.03
  );
  shadowGrad.addColorStop(0, '#09090c');
  shadowGrad.addColorStop(0.84, '#0c0c10');
  shadowGrad.addColorStop(1, '#141418');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.arc(occluderX, occluderY, occluderR, 0, Math.PI * 2);
  ctx.fill();

  // Very fine hairline contour around the dark disc so dark limbs read cleanly against obsidian
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.09)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.arc(occluderX, occluderY, occluderR, 0, Math.PI * 2);
  ctx.stroke();

  // 7. Diamond-ring glint on the brightest cusp
  const glintR = Math.max(1.2, discR * 0.032);
  ctx.fillStyle = 'rgba(255, 253, 248, 0.92)';
  ctx.beginPath();
  ctx.arc(limbX, limbY, glintR, 0, Math.PI * 2);
  ctx.fill();

  // Delicate cross-diffraction hair on the diamond glint
  const spike = discR * 0.24;
  ctx.strokeStyle = 'rgba(255, 253, 248, 0.42)';
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  ctx.moveTo(limbX - spike, limbY);
  ctx.lineTo(limbX + spike, limbY);
  ctx.moveTo(limbX, limbY - spike * 0.72);
  ctx.lineTo(limbX, limbY + spike * 0.72);
  ctx.stroke();

  // 8. Subtle engraved initials centered quietly inside the eclipse shadow
  if (initials) {
    const fontSize = Math.max(10, Math.round(discR * 0.27));
    ctx.save();
    ctx.font = `400 ${fontSize}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(244, 241, 234, 0.62)';
    const spaced = initials.split('').join(' ');
    const tx = occluderX * 0.55 + cx * 0.45;
    const ty = occluderY * 0.55 + cy * 0.45;
    ctx.fillText(spaced, tx, ty + 0.5);

    // Subtle hairline dash beneath the monogram
    const lineW = fontSize * 0.75;
    ctx.strokeStyle = 'rgba(244, 241, 234, 0.24)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(tx - lineW, ty + fontSize * 0.78);
    ctx.lineTo(tx + lineW, ty + fontSize * 0.78);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
  return Math.round(((angle * 180) / Math.PI + 360) % 360);
}

/** Monospace coordinate stamps around plate corners */
function paintStamps(ctx, w, h, pad, coordStamp, azimuthDeg, footerStamp, isVacant) {
  ctx.save();
  const monoSize = Math.max(9, Math.min(11, Math.round(Math.min(w, h) * 0.036)));
  ctx.font = `500 ${monoSize}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
  ctx.textBaseline = 'top';

  const innerPadX = pad + Math.round(monoSize * 1.15);
  const topY = pad + Math.round(monoSize * 0.95);
  const botY = h - pad - Math.round(monoSize * 1.85);

  // Top-left coordinate stamp (ORB·01 / SUN·01)
  ctx.textAlign = 'left';
  ctx.fillStyle = isVacant ? 'rgba(244, 241, 234, 0.58)' : 'rgba(244, 241, 234, 0.72)';
  ctx.fillText(coordStamp, innerPadX, topY);

  // Top-right azimuth angle
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(184, 180, 172, 0.48)';
  const rightText = isVacant ? '— — °' : `${String(azimuthDeg).padStart(3, '0')}°`;
  ctx.fillText(rightText, w - innerPadX, topY);

  // Subtle horizontal divider above footer
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.09)';
  ctx.lineWidth = 0.6;
  const lineY = botY - Math.round(monoSize * 0.72);
  ctx.beginPath();
  ctx.moveTo(innerPadX, lineY);
  ctx.lineTo(w - innerPadX, lineY);
  ctx.stroke();

  // Bottom-left stamp (UNOCCUPIED / batch / year)
  ctx.textAlign = 'left';
  ctx.fillStyle = isVacant ? 'rgba(244, 241, 234, 0.68)' : 'rgba(184, 180, 172, 0.54)';
  ctx.fillText(footerStamp, innerPadX, botY);

  // Bottom-right status marker (open circle for vacant, solid dot for active)
  const dotX = w - innerPadX - 3;
  const dotY = botY + monoSize * 0.48;
  ctx.beginPath();
  ctx.arc(dotX, dotY, 2.3, 0, Math.PI * 2);
  if (isVacant) {
    ctx.strokeStyle = 'rgba(244, 241, 234, 0.55)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(244, 241, 234, 0.58)';
    ctx.fill();
  }

  ctx.restore();
}

/** Paint the full procedural eclipse plate onto a high-DPI canvas */
function buildEclipseCanvas(containerEl, member, options) {
  const { width: w, height: h } = resolveDimensions(containerEl, options);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute(
    'aria-label',
    member?.vacant
      ? 'Unoccupied executive orbit placeholder eclipse'
      : `${member?.name || 'Member'} — monochrome eclipse portrait`
  );

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.scale(dpr, dpr);

  const seed = resolveSeed(member);
  const rng = createRng(seed);
  const isVacant = Boolean(member?.vacant);
  const minDim = Math.min(w, h);
  const pad = Math.max(8, Math.round(minDim * 0.042));

  // Eclipse focal point slightly above geometric center for editorial balance
  const cx = w * 0.5;
  const cy = h * 0.485;
  const discR = minDim * (isVacant ? 0.23 : 0.215);
  const outerR = minDim * 0.375;

  // Base obsidian silver-halide plate background
  ctx.fillStyle = BG_DARK;
  ctx.fillRect(0, 0, w, h);

  const bgGrad = ctx.createRadialGradient(cx, cy, discR * 0.2, cx, cy, Math.max(w, h) * 0.72);
  bgGrad.addColorStop(0, isVacant ? '#141418' : '#18181e');
  bgGrad.addColorStop(0.55, '#0e0e12');
  bgGrad.addColorStop(1, '#070709');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical axis hairline running behind the eclipse plate
  ctx.save();
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.05)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(cx, pad);
  ctx.lineTo(cx, h - pad);
  ctx.stroke();
  ctx.restore();

  // Concentric Swiss arcs & degree markings
  paintOrbitalArcs(ctx, cx, cy, discR, rng, isVacant);
  paintAstrolabeTicks(ctx, cx, cy, outerR, rng, isVacant);

  // Center eclipse artwork
  let azimuthDeg = 0;
  if (isVacant) {
    paintVacantEclipse(ctx, cx, cy, discR, outerR, rng);
  } else {
    const initials = getInitials(member);
    azimuthDeg = paintActiveEclipse(ctx, cx, cy, discR, outerR, rng, initials);
  }

  // Fine monochrome film grain overlay
  paintFilmGrain(ctx, w, h, rng, isVacant ? 0.045 : 0.052);

  // Swiss plate frame & corner ticks
  paintPlateFrame(ctx, w, h, pad);

  // Corner monospace coordinate stamps
  const coordStamp = getCoordinateStamp(member, options);
  const footerStamp = getFooterStamp(member);
  paintStamps(ctx, w, h, pad, coordStamp, azimuthDeg, footerStamp, isVacant);

  return canvas;
}

/**
 * Renders a member portrait into `containerEl`.
 *
 * @param {HTMLElement} containerEl
 * @param {Object} member
 * @param {Object} [options]
 * @param {number} [options.width]
 * @param {number} [options.height]
 * @param {number} [options.aspectRatio=0.8]
 * @param {number} [options.index] - Optional 0-based index for `SUN·XX` stamp
 * @param {string} [options.coordinate] - Optional explicit coordinate stamp override
 * @returns {HTMLElement|null}
 */
export function renderEclipsePortrait(containerEl, member, options = {}) {
  if (!containerEl) return null;

  containerEl.innerHTML = '';

  const photoUrl = typeof member?.photo === 'string' ? member.photo.trim() : '';
  if (photoUrl) {
    const crop = member?.photoCrop || {};
    const img = document.createElement('img');
    img.src = photoUrl;
    img.alt = member?.role ? `${member.name} — ${member.role}` : member?.name || 'Team member';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'cover';
    img.style.objectPosition = `${crop.posX || '50%'} ${crop.posY || '16%'}`;
    img.style.display = 'block';
    img.style.backgroundColor = '#000000';
    img.style.filter = crop.filter || 'grayscale(100%) contrast(1.08) brightness(0.96)';
    if (crop.scale && crop.scale !== 1) {
      img.style.transformOrigin = `${crop.posX || '50%'} ${crop.originY || '22%'}`;
      img.style.transform = `scale(${crop.scale})`;
    }

    img.addEventListener(
      'error',
      () => {
        if (img.parentNode === containerEl) {
          containerEl.innerHTML = '';
          containerEl.appendChild(buildEclipseCanvas(containerEl, member, options));
        }
      },
      { once: true }
    );

    containerEl.appendChild(img);
    return img;
  }

  const canvas = buildEclipseCanvas(containerEl, member, options);
  containerEl.appendChild(canvas);
  return canvas;
}
