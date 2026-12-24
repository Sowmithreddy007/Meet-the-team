# Architecture — SPECANCIENS Solar System v2

## File Map

| Path | Lines | Responsibility |
| :--- | ---: | :--- |
| `index.html` | 324 | Document shell, Google Fonts (`Jost` + `IBM Plex Mono`), canvas, pooled `#world-labels`, top bar (`INDEX · CINEMA · PAUSE · SOUND`), dossier drawer, directory `<dialog>`, `#cinema-hud`, WebGL fallback notice. |
| `styles.css` | 2,010 | Design tokens (`#000000` void, `#f4f1ea` ivory, `#e65524` solar vermilion, `#7dd3fc` optical cyan), zero `backdrop-filter: blur()` over WebGL, 80/20 Spotlight Stage rules (`>= 860px`), Cinema Mode HUD, mobile (`<= 520px`) parity layout. |
| `js/app.js` | 1,688 | Application controller: DOM wiring, dossier rendering, dual-role bridge navigation, 6s sound-nudge auto-fade, default-ON autoplay unlock, Cinema Mode toggle, URL deep-link sync (`?orbit=`, `?core=`, `?member=`), keyboard shortcuts. |
| `js/universe.js` | 2,320 | Three.js r170 3D engine: pitch-aware overview camera, inertial drag/zoom/pinch, zoom-through-Sun portal with 1.5s cooldown, 80/20 left-wing camera framing for both planets and Operations stars, 4-act Cinema Mode choreography synced to audio telemetry, raycasting. |
| `js/shaders.js` | 1,681 | 11 procedural GLSL shader factories: obsidian-vermilion Sun photosphere + prominence arcs, 8 matte planetary archetypes, rings with Cassini/Encke gaps & analytic planet shadow, crisp white pinpoint starfield + diamond hero stars, luminous silver elliptical orbit trails. |
| `js/sun-core.js` | 1,405 | Inner Operations Core 3D constellations for all 5 teams (`projects: 7`, `events: 7`, `media: 4`, `podcast: 4`, `pr: 3`) with ember/sapphire star shaders and team focus anchors. |
| `js/audio.js` | 742 | Dual-mode Web Audio engine: synchronous-start `audio/theme.mp3` streaming (`tryAutoplay()` + `toggle()`), `AnalyserNode` low-frequency energy telemetry (`getPlaybackTelemetry()`), `Subtle / Normal / High` presets, procedural *Day One*-inspired fallback score, orbit chimes, Sun-dive swell. |
| `js/portraits.js` | 662 | Renders real monochrome silver-halide portraits (with per-member `photoCrop` normalization) or procedural monochrome eclipse silhouettes for Operations members without photos. |
| `js/team-data.js` | 508 | Structured roster for all 8 Executive orbits and 25 Operations members, including branch codes, designations, bios, social URLs, and bidirectional dual-role bridge fields (`linkedOperationId` / `linkedExecutiveOrbit`). |
| `vendor/three.module.min.js` | — | Vendored Three.js r170 (`~692 KB`) for zero CDN dependency and offline/KVM4 reliability. |
| `assets/portraits/` | — | 8 staged Executive portraits (`exec-01-shireesh.jpg` … `exec-08-maniteja.webp`). |
| `audio/theme.mp3` | — | *Day One* background score (`~7.6 MB`), streamed via HTTP byte ranges. |
| `netlify.toml` | — | Static publish config, `Cache-Control` rules, and `audio/mpeg` + `Accept-Ranges: bytes` headers. |

## Key Engineering Decisions

### 1. Zero Blur Over WebGL
No `backdrop-filter: blur()` or CSS `blur()` over `#universe-canvas`. The 80/20 Spotlight Stage achieves depth purely through **photographic exposure dimming** (`brightness(0.48) saturate(0.86)`, lifting to `0.72` on hover over the left 20% strip) and crisp `#000000` framing.

### 2. Unified 80/20 Spotlight Framing
On desktop (`>= 860px`), clicking any planet or Operations star opens the same `.dossier.is-split-stage` layout (`width: min(80vw, 1180px)`):
- `universe.js` calculates `leftStripPx = Math.max(160, viewW - Math.min(viewW * 0.80, 1180))` and shifts `ndcX = -1.0 + leftStripFrac` so the subject is **dead-center in the visible left 20% corridor** regardless of viewport width.
- Ringed planets (`01`, `06`) factor `ring.outerScale` into camera distance so rings never clip either edge.
- Inside the Sun, clicking the left 20% `← BACK TO CORE` strip calls `setSunTeamFilter(activeTeamFilter)` (staying inside Operations Core rather than ejecting to the solar system).

### 3. Collision-Free Orbital Geometry
- Unified `planetRadius: 0.72` across all 8 Executive orbits (`radii: 4.65, 7.15, 9.4, 11.65, 14.55, 17.3, 20.05, 22.35`).
- Asteroid belt sits strictly between Orbits `04` and `05` (`12.60..13.55`).
- `getOverviewDistance(pitchRad)` scales HUD margin dynamically (`1.22×` oblique → `1.52×` top-down) so outer orbits never clip even at `66°` pitch.

### 4. Cinema Mode (`4-Act Day One Arc`)
Driven by `audio.getPlaybackTelemetry()` (`currentTime / duration` + smoothed low-frequency `bassEnergy`):
- **Act 1 (`0%–24%`):** Low oblique sweep (`25° → 30°`, zoom `1.05× → 0.96×`).
- **Act 2 (`24%–55%`):** Push-in + pitch climb (`30° → 46°`, zoom `0.96× → 0.76×`).
- **Act 3 (`55%–88%`):** High concentric crest (`46° → 57°`, bass-driven zoom micro-breath).
- **Act 4 (`88%–100%`):** Exhale pull-back (`55° → 25°`, zoom `0.75× → 1.05×`).
- Any click, drag, scroll, `Esc`, or `EXIT CINEMA` immediately exits Cinema Mode without fighting the user.

### 5. Audio Strategy
- `tryAutoplay()` attempts immediate playback on load with `allowFallback: false` (so a browser's `NotAllowedError` never silently downgrades to the procedural synth).
- If blocked, the first `pointerdown` / `keydown` / `touchstart` anywhere on the page calls `handleSoundToggle(true)` to unlock and fade in `audio/theme.mp3`.
- The `"Try with sound — it breathes."` nudge auto-fades after **6 seconds** if unclicked.
