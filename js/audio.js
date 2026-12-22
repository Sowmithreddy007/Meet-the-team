/**
 * SPECANCIENS — Celestial Audio Engine
 *
 * Dual-mode Web Audio engine:
 * 1. Drop-in custom score: probes `./audio/theme.mp3` once on first user enable.
 *    If present and playable (HTTP 200 and non-HTML), streams it looped through
 *    a Web Audio GainNode with smooth fade-in/out.
 * 2. Built-in procedural score (fallback): Interstellar-inspired cathedral
 *    pipe-organ pad + crystalline celesta/piano arpeggio figure in A minor / D minor
 *    fed through a generated stereo hall reverb impulse.
 *
 * Zero console errors if `./audio/theme.mp3` is absent.
 */

const PRESET_GAINS = {
  subtle: 0.24,
  normal: 0.50,
  high: 0.80,
};

const CHORD_DURATION_SEC = 12.48; // 16 slow contemplative beats @ 780ms

/**
 * Day One-inspired slow contemplative progression (Fmaj7 -> G6 -> Am9 -> Em7)
 * Built around the iconic weightless 2-note alternating piano pulse over
 * breathing cathedral pipe-organ swells. Frequencies in Hz.
 */
const PROGRESSION = [
  {
    name: 'Fmaj7',
    organ: [43.65, 87.31, 130.81, 220.0, 261.63, 329.63],
    arp: [440.0, 659.25, 440.0, 659.25, 440.0, 659.25, 440.0, 659.25],
    filterBase: 310,
  },
  {
    name: 'G6',
    organ: [49.0, 98.0, 146.83, 246.94, 293.66, 329.63],
    arp: [493.88, 659.25, 493.88, 659.25, 493.88, 659.25, 493.88, 659.25],
    filterBase: 380,
  },
  {
    name: 'Am9',
    organ: [55.0, 110.0, 164.81, 220.0, 261.63, 329.63],
    arp: [523.25, 659.25, 523.25, 659.25, 523.25, 659.25, 523.25, 659.25],
    filterBase: 450,
  },
  {
    name: 'Em7',
    organ: [41.2, 82.41, 164.81, 246.94, 293.66, 329.63],
    arp: [493.88, 659.25, 587.33, 659.25, 493.88, 659.25, 440.0, 659.25],
    filterBase: 350,
  },
];

/** Orbit chime scale (A minor / Dorian harmonic extension for 8 orbits) */
const ORBIT_CHIME_FREQS = [
  440.0,  // 01 — President (A4)
  493.88, // 02 — Vice President (B4)
  523.25, // 03 — General Secretary (C5)
  587.33, // 04 — Joint Secretary (D5)
  659.25, // 05 — Treasurer (E5)
  739.99, // 06 — Joint Treasurer (F#5)
  783.99, // 07 — Executive Member (G5)
  880.0,  // 08 — Executive Member / Vacant (A5)
];

const CUSTOM_TRACK_URL = './audio/theme.mp3';

function createHallImpulse(ctx, durationSec = 3.8, decay = 2.6) {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const impulse = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const channelData = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const env = Math.pow(1 - t, decay) * (1 - Math.exp(-i / (sampleRate * 0.018)));
      const white = Math.random() * 2 - 1;
      // Gentle one-pole lowpass so hall tail stays warm & velvety
      lp = lp * 0.72 + white * 0.28;
      channelData[i] = lp * env;
    }
  }
  return impulse;
}

export function createCelestialAudio(options = {}) {
  const onStateChange = typeof options.onStateChange === 'function' ? options.onStateChange : null;

  let ctx = null;
  let masterGain = null;
  let compressor = null;
  let analyser = null;
  let analyserBins = null;
  let reverbBus = null;
  let reverbSend = null;
  let sfxBus = null;
  let scoreBus = null;
  let customTrackGain = null;
  let customAudioEl = null;
  let customMediaSource = null;

  let enabled = false;
  let preset = 'normal';
  let sourceMode = 'pending'; // 'pending' | 'custom' | 'procedural'
  let probePromise = null;
  let hasStartedProcedural = false;

  // Procedural scheduler state
  let chordIndex = 0;
  let arpStep = 0;
  let chordTimer = null;
  let arpTimer = null;
  let breathingLfo = null;
  let activePadNodes = [];
  let lastHoverTickAt = 0;

  function emitState() {
    if (onStateChange) onStateChange(getState());
  }

  function getState() {
    return {
      enabled,
      preset,
      volume: PRESET_GAINS[preset] ?? PRESET_GAINS.normal,
      source: sourceMode,
    };
  }

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    ctx = new AudioCtx();

    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 24;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.012;
    compressor.release.value = 0.25;

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;

    // Shared stereo cathedral hall reverb
    reverbBus = ctx.createConvolver();
    reverbBus.buffer = createHallImpulse(ctx, 4.6, 2.4);

    reverbSend = ctx.createGain();
    reverbSend.gain.value = 0.52;

    const reverbWet = ctx.createGain();
    reverbWet.gain.value = 0.64;

    const reverbDamp = ctx.createBiquadFilter();
    reverbDamp.type = 'lowpass';
    reverbDamp.frequency.value = 2400;

    scoreBus = ctx.createGain();
    scoreBus.gain.value = 0.9;

    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.95;

    customTrackGain = ctx.createGain();
    customTrackGain.gain.value = 0.0001;

    // Routing graph
    scoreBus.connect(masterGain);
    scoreBus.connect(reverbSend);

    sfxBus.connect(masterGain);
    sfxBus.connect(reverbSend);

    reverbSend.connect(reverbBus);
    reverbBus.connect(reverbDamp);
    reverbDamp.connect(reverbWet);
    reverbWet.connect(masterGain);

    customTrackGain.connect(masterGain);

    masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    // Lightweight read-only analyser for Cinema Mode bass/organ energy telemetry
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.86;
    analyserBins = new Uint8Array(analyser.frequencyBinCount);
    masterGain.connect(analyser);

    return ctx;
  }

  async function probeCustomTrack() {
    if (probePromise) return probePromise;
    probePromise = (async () => {
      try {
        const res = await fetch(CUSTOM_TRACK_URL, { method: 'HEAD', cache: 'no-cache' });
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        const isAudioLike =
          res.ok &&
          !contentType.includes('text/html') &&
          !contentType.includes('application/json');
        if (!isAudioLike) {
          sourceMode = 'procedural';
          return false;
        }
        sourceMode = 'custom';
        return true;
      } catch {
        sourceMode = 'procedural';
        return false;
      }
    })();
    return probePromise;
  }

  async function startCustomTrack({ allowFallback = true } = {}) {
    const audioCtx = ensureContext();
    if (!audioCtx) return false;
    try {
      if (!customAudioEl) {
        customAudioEl = document.createElement('audio');
        customAudioEl.src = CUSTOM_TRACK_URL;
        customAudioEl.loop = true;
        customAudioEl.preload = 'auto';
        customAudioEl.crossOrigin = 'anonymous';
        customAudioEl.playsInline = true;
        customMediaSource = audioCtx.createMediaElementSource(customAudioEl);
        customMediaSource.connect(customTrackGain);
      }

      if (enabled) {
        await customAudioEl.play();
        const now = audioCtx.currentTime;
        customTrackGain.gain.cancelScheduledValues(now);
        customTrackGain.gain.setValueAtTime(Math.max(customTrackGain.gain.value, 0.0001), now);
        customTrackGain.gain.exponentialRampToValueAtTime(0.92, now + 1.8);
      }
      return true;
    } catch (err) {
      // Never downgrade to procedural synth when the browser merely blocked unmuted autoplay
      if (allowFallback && err?.name !== 'NotAllowedError') {
        sourceMode = 'procedural';
      }
      return false;
    }
  }

  function stopCustomTrack() {
    if (!customAudioEl || !ctx) return;
    const now = ctx.currentTime;
    customTrackGain.gain.cancelScheduledValues(now);
    customTrackGain.gain.setValueAtTime(Math.max(customTrackGain.gain.value, 0.0001), now);
    customTrackGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    window.setTimeout(() => {
      if (!enabled && customAudioEl) {
        customAudioEl.pause();
      }
    }, 620);
  }

  function triggerOrganChord(chord, cycleIndex = 0) {
    if (!ctx || !scoreBus || !enabled) return;
    const now = ctx.currentTime;
    const fadeIn = 3.2;
    const sustainEnd = now + CHORD_DURATION_SEC;
    const fadeOut = 3.8;

    // Gentle 4-cycle cathedral swell arc: opens intimate -> blooms monumental -> recedes smoothly
    const swellPhase = cycleIndex % 4;
    const swellMul = swellPhase === 0 ? 0.65 : swellPhase === 1 ? 0.92 : swellPhase === 2 ? 1.18 : 0.85;
    const targetGain = 0.19 * swellMul;

    const chordGain = ctx.createGain();
    chordGain.gain.setValueAtTime(0.0001, now);
    chordGain.gain.exponentialRampToValueAtTime(targetGain, now + fadeIn);
    chordGain.gain.setValueAtTime(targetGain, Math.max(now + fadeIn + 0.2, sustainEnd - 0.8));
    chordGain.gain.exponentialRampToValueAtTime(0.0001, sustainEnd + fadeOut);

    const chordFilter = ctx.createBiquadFilter();
    chordFilter.type = 'lowpass';
    chordFilter.frequency.setValueAtTime(chord.filterBase * 0.68 * swellMul, now);
    chordFilter.frequency.linearRampToValueAtTime(
      chord.filterBase * 1.55 * swellMul,
      now + CHORD_DURATION_SEC * 0.58
    );
    chordFilter.frequency.linearRampToValueAtTime(chord.filterBase * 0.8 * swellMul, sustainEnd + fadeOut);
    chordFilter.Q.value = 1.05;

    // Gentle cathedral breathing modulation
    if (!breathingLfo) {
      breathingLfo = ctx.createOscillator();
      breathingLfo.type = 'sine';
      breathingLfo.frequency.value = 0.085;
      breathingLfo.start(now);
    }
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 65;
    breathingLfo.connect(lfoDepth);
    lfoDepth.connect(chordFilter.frequency);

    const oscs = [];
    chord.organ.forEach((freq, idx) => {
      // Primary pipe-organ rank (warm low-passed sawtooth)
      const saw = ctx.createOscillator();
      saw.type = idx === 0 ? 'triangle' : 'sawtooth';
      saw.frequency.value = freq;
      saw.detune.value = (idx % 2 === 0 ? -1 : 1) * (3.2 + idx * 0.6);

      const rankGain = ctx.createGain();
      rankGain.gain.value = idx === 0 ? 0.34 : idx === 1 ? 0.22 : 0.12;

      saw.connect(rankGain);
      rankGain.connect(chordFilter);
      saw.start(now);
      saw.stop(sustainEnd + fadeOut + 0.25);
      oscs.push(saw);

      // Subtle detuned companion for cathedral chorus breadth
      if (idx >= 1 && idx <= 3) {
        const tri = ctx.createOscillator();
        tri.type = 'triangle';
        tri.frequency.value = freq;
        tri.detune.value = (idx % 2 === 0 ? 1 : -1) * 5.2;

        const triGain = ctx.createGain();
        triGain.gain.value = 0.095;

        tri.connect(triGain);
        triGain.connect(chordFilter);
        tri.start(now);
        tri.stop(sustainEnd + fadeOut + 0.25);
        oscs.push(tri);
      }
    });

    chordFilter.connect(chordGain);
    chordGain.connect(scoreBus);

    const entry = { chordGain, lfoDepth, oscs };
    activePadNodes.push(entry);

    window.setTimeout(() => {
      try {
        lfoDepth.disconnect();
        chordGain.disconnect();
      } catch {
        // Node already garbage-collected
      }
      const pos = activePadNodes.indexOf(entry);
      if (pos !== -1) activePadNodes.splice(pos, 1);
    }, (CHORD_DURATION_SEC + fadeOut + 0.6) * 1000);
  }

  function triggerCelestaNote(freq, stepIdx) {
    if (!ctx || !scoreBus || !enabled) return;
    const now = ctx.currentTime;

    // Weightless felt-piano breathing accent (Day One 2-note contemplative pulse)
    const accent = stepIdx % 2 === 0 ? 0.96 : 0.74;
    const peak = 0.088 * accent;

    const noteGain = ctx.createGain();
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(peak, now + 0.022);
    noteGain.gain.exponentialRampToValueAtTime(peak * 0.28, now + 0.85);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.85);

    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.frequency.setValueAtTime(freq * 3.4, now);
    toneFilter.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 1.15), now + 2.1);

    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = Math.sin(stepIdx * 0.6) * 0.24;
    }

    // Warm felt-piano fundamental (sine + soft triangle body)
    const fundamental = ctx.createOscillator();
    fundamental.type = 'sine';
    fundamental.frequency.value = freq;

    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.value = freq;
    const bodyGain = ctx.createGain();
    bodyGain.gain.value = 0.34;

    // Subtle octave shimmer on attack
    const overtone = ctx.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.value = freq * 2;
    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.18, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.008, now + 0.72);

    fundamental.connect(toneFilter);
    body.connect(bodyGain);
    bodyGain.connect(toneFilter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(toneFilter);

    toneFilter.connect(noteGain);
    if (panner) {
      noteGain.connect(panner);
      panner.connect(scoreBus);
    } else {
      noteGain.connect(scoreBus);
    }

    fundamental.start(now);
    body.start(now);
    overtone.start(now);
    fundamental.stop(now + 3.0);
    body.stop(now + 3.0);
    overtone.stop(now + 3.0);
  }

  function startProceduralScore() {
    if (!ctx || !enabled) return;
    stopProceduralTimers();
    hasStartedProcedural = true;

    const currentChord = PROGRESSION[chordIndex % PROGRESSION.length];
    triggerOrganChord(currentChord, Math.floor(chordIndex / PROGRESSION.length));

    chordTimer = window.setInterval(() => {
      if (!enabled || sourceMode !== 'procedural') return;
      chordIndex += 1;
      triggerOrganChord(
        PROGRESSION[chordIndex % PROGRESSION.length],
        Math.floor(chordIndex / PROGRESSION.length)
      );
    }, CHORD_DURATION_SEC * 1000);

    // Slow, weightless Day One contemplative piano pulse (780ms per note)
    arpTimer = window.setInterval(() => {
      if (!enabled || sourceMode !== 'procedural') return;
      const chord = PROGRESSION[chordIndex % PROGRESSION.length];
      const freq = chord.arp[arpStep % chord.arp.length];
      triggerCelestaNote(freq, arpStep);
      arpStep += 1;
    }, 780);
  }

  function stopProceduralTimers() {
    if (chordTimer !== null) {
      window.clearInterval(chordTimer);
      chordTimer = null;
    }
    if (arpTimer !== null) {
      window.clearInterval(arpTimer);
      arpTimer = null;
    }
  }

  function fadeMaster(targetGain, durationSec = 0.75) {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const safeTarget = Math.max(0.0001, targetGain);
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.0001), now);
    masterGain.gain.exponentialRampToValueAtTime(safeTarget, now + durationSec);
  }

  function enable() {
    const audioCtx = ensureContext();
    if (!audioCtx) return getState();

    enabled = true;
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    const target = PRESET_GAINS[preset] ?? PRESET_GAINS.normal;
    fadeMaster(target, 1.0);

    if (sourceMode === 'procedural') {
      startProceduralScore();
      emitState();
      return getState();
    }

    // Start custom MP3 synchronously inside the user gesture (critical for Safari & mobile WebViews);
    // seamlessly fall back to the built-in procedural score if missing or unplayable.
    sourceMode = 'custom';
    startCustomTrack().then((started) => {
      if (!started && enabled) {
        sourceMode = 'procedural';
        startProceduralScore();
      }
      emitState();
    });

    emitState();
    return getState();
  }

  function disable() {
    enabled = false;
    stopProceduralTimers();
    if (sourceMode === 'custom') {
      stopCustomTrack();
    }
    if (ctx && masterGain) {
      fadeMaster(0.0001, 0.55);
      window.setTimeout(() => {
        if (!enabled && ctx && ctx.state === 'running') {
          ctx.suspend().catch(() => {});
        }
      }, 640);
    }
    emitState();
    return getState();
  }

  async function tryAutoplay() {
    if (enabled) return true;
    const audioCtx = ensureContext();
    if (!audioCtx) return false;

    enabled = true;
    sourceMode = 'custom';
    try {
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      if (audioCtx.state !== 'running') {
        enabled = false;
        emitState();
        return false;
      }
      const target = PRESET_GAINS[preset] ?? PRESET_GAINS.normal;
      fadeMaster(target, 1.4);
      const started = await startCustomTrack({ allowFallback: false });
      if (!started) {
        enabled = false;
        fadeMaster(0.0001, 0.05);
        emitState();
        return false;
      }
      emitState();
      return true;
    } catch {
      enabled = false;
      emitState();
      return false;
    }
  }

  function toggle(forceState) {
    const shouldEnable = typeof forceState === 'boolean' ? forceState : !enabled;
    return shouldEnable ? enable() : disable();
  }

  function setPreset(nextPreset) {
    if (!Object.prototype.hasOwnProperty.call(PRESET_GAINS, nextPreset)) {
      return getState();
    }
    preset = nextPreset;
    if (enabled && ctx) {
      fadeMaster(PRESET_GAINS[preset], 0.35);
    }
    emitState();
    return getState();
  }

  function playOrbitChime(orbitIndex = 0) {
    if (!enabled || !ctx || !sfxBus || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const idx = Math.max(0, Math.min(ORBIT_CHIME_FREQS.length - 1, Number(orbitIndex) || 0));
    const baseFreq = ORBIT_CHIME_FREQS[idx];

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.setValueAtTime(baseFreq, now);

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(baseFreq * 1.5, now);
    oscB.detune.value = 3.5;

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.28, now);
    overGain.gain.exponentialRampToValueAtTime(0.01, now + 0.9);

    oscA.connect(gain);
    oscB.connect(overGain);
    overGain.connect(gain);
    gain.connect(sfxBus);

    oscA.start(now);
    oscB.start(now);
    oscA.stop(now + 2.5);
    oscB.stop(now + 2.5);
  }

  function playSunDive(entering = true) {
    if (!enabled || !ctx || !sfxBus || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const dur = entering ? 1.9 : 1.35;

    // Deep gravitational sub-bass sweep
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(entering ? 96 : 40, now);
    sub.frequency.exponentialRampToValueAtTime(entering ? 34 : 112, now + dur * 0.85);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.exponentialRampToValueAtTime(entering ? 0.28 : 0.19, now + 0.22);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    sub.connect(subGain);
    subGain.connect(sfxBus);

    sub.start(now);
    sub.stop(now + dur + 0.1);

    // Warm resonant corona swell (filtered noise breath)
    const bufferLen = Math.floor(ctx.sampleRate * dur);
    const noiseBuf = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufferLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.6;
    filter.frequency.setValueAtTime(entering ? 620 : 210, now);
    filter.frequency.exponentialRampToValueAtTime(entering ? 160 : 760, now + dur * 0.9);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.linearRampToValueAtTime(entering ? 0.12 : 0.085, now + dur * 0.35);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(sfxBus);

    noise.start(now);
    noise.stop(now + dur + 0.05);

    // Subtle fifth harmonic bloom when entering the core
    if (entering) {
      [220, 329.63].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + 0.18 + i * 0.08);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now + 0.18 + i * 0.08);
        g.gain.exponentialRampToValueAtTime(0.055, now + 0.72 + i * 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
        osc.connect(g);
        g.connect(sfxBus);
        osc.start(now + 0.18 + i * 0.08);
        osc.stop(now + 2.7);
      });
    }
  }

  function playHoverTick() {
    if (!enabled || !ctx || !sfxBus || ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - lastHoverTickAt < 72) return;
    lastHoverTickAt = nowMs;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1480, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.026);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.026, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

    osc.connect(g);
    g.connect(sfxBus);

    osc.start(now);
    osc.stop(now + 0.04);
  }

  function getPlaybackTelemetry() {
    let bassEnergy = 0;
    if (enabled && analyser && analyserBins && ctx && ctx.state === 'running') {
      analyser.getByteFrequencyData(analyserBins);
      let sum = 0;
      const count = 8; // Low-frequency organ/bass bins (~170Hz–1.4kHz)
      for (let i = 1; i <= count; i++) {
        sum += analyserBins[i];
      }
      bassEnergy = Math.min(1, sum / (count * 255));
    }

    const hasCustomPlaying =
      sourceMode === 'custom' &&
      customAudioEl &&
      Number.isFinite(customAudioEl.currentTime) &&
      Number.isFinite(customAudioEl.duration) &&
      customAudioEl.duration > 10;

    return {
      enabled,
      currentTime: hasCustomPlaying ? customAudioEl.currentTime : 0,
      duration: hasCustomPlaying ? customAudioEl.duration : 199.0,
      hasCustom: Boolean(hasCustomPlaying),
      bassEnergy,
    };
  }

  return {
    toggle,
    tryAutoplay,
    setPreset,
    getState,
    getPlaybackTelemetry,
    playOrbitChime,
    playSunDive,
    playHoverTick,
  };
}
