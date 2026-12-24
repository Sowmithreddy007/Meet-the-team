# SPECANCIENS — Meet the Team (Solar System v2)

Interactive 3D solar system showcasing the **SPECANCIENS** Alumni Association leadership and student Operations Core (St. Peter's Engineering College, Hyderabad).

- **Live Preview (Netlify):** https://meet-the-team-sa.netlify.app/
- **Repository:** https://github.com/Sowmithreddy007/Meet-the-team
- **Stack:** Zero-build static ES modules + vendored Three.js r170 (`vendor/three.module.min.js`) + custom procedural GLSL shaders + Web Audio API. Total bundle: `~9.3 MB` (including `audio/theme.mp3` and all Executive portraits).

## Core Concept

The site deliberately inverts traditional org-chart hierarchy:

- **The Sun = Operations Body (25 students, 5 teams)** — Projects (`7`), Events (`7`), Media (`4`), Podcast (`4`), and Public Relations (`3`). The gravitational heart of the association.
- **8 Orbiting Planets = Executive Body (8 seats)** — Traditional orbital order (`01`–`08`), including **Joint Treasurer** (`06` Farheen Nisha, dual-bridged to Projects Team Lead) and **Advisor** (`08` Maniteja O, outer dashed advisory orbit).

## Key Features

- **Pure `#000000` Ink-Black Void + Crisp Starfield:** Zero nebula/fog wash; obsidian-vermilion flame Sun and 8 matte photorealistic planetary archetypes (solar ring on `01`, Saturn translucent rings on `06`, Neptune vortex on `07`, moonlit platinum-silver Advisor on `08`).
- **80/20 Spotlight Stage (All 33 Members):** Clicking any Executive planet (`01`–`08`) or Operations constellation star zooms the celestial body out cleanly into the left 20% wing (tack-sharp, dimmed, click-to-exit) while showcasing the portrait, role, bio, 3-column specs, social links, and cross-body bridges in an `#000000` right editorial stage.
- **Seamless Zoom-Through-Sun Portal:** Scrolling deep past the inner system dives directly into the 3D Operations Core constellation view; scrolling out returns smoothly to the solar system.
- **Cinema Mode (`C`):** Replaces `REPLAY` in the 4-button top bar (`INDEX · CINEMA · PAUSE · SOUND`). Automatically enables *Day One*, fades out all UI chrome, and drives a 4-act camera arc synced to `audio/theme.mp3`'s real playback timeline and low-frequency energy.
- **Audio Engine (Default ON):** Streams `audio/theme.mp3` with `Subtle / Normal / High` volume presets, seamless autoplay + first-gesture unlock on stricter browsers, and a procedural Web Audio felt-piano/organ fallback if the MP3 is absent.
- **Shareable Deep Links:** `?orbit=01`, `?core=events`, `?member=op-proj-01` + one-click `COPY LINK`.
- **Keyboard Shortcuts:** `1`–`8` (Executive orbits), `←`/`→` (prev/next dossier), `Space` (pause/play), `C` (Cinema Mode), `R` (replay intro arrival), `+`/`-`/`0` (zoom/reset), `Esc` (step out one layer).

## Local Development

Zero build step required. Serve the directory with any static HTTP server:

```bash
python3 -m http.server 8766 --directory .
```

Then open `http://localhost:8766/`.

## Deployment

- **Netlify (Active):** Configured via `netlify.toml` (publish `.`, empty build command, immutable caching on `/assets/*`, `/vendor/*`, `/audio/*`, and byte-range headers for `audio/mpeg` streaming on Safari/iOS). Every push to `main` auto-deploys.
- **KVM4 VPS / Caddy (Planned):** Drop the repo directory onto the server and point Caddy's `root` at it — zero Node runtime or backend required.
