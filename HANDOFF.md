# Project Handoff — SPECANCIENS Solar System v2

Last updated: **23 December 2026**

## Snapshot

- **Production URL:** https://meet-the-team-sa.netlify.app/ (QA passed on Desktop `1440×900` & Mobile `390×844`, `0` console/network errors)
- **GitHub Repo:** https://github.com/Sowmithreddy007/Meet-the-team (`main`)
- **Latest Commit:** `ec86a83` — `Deploy SPECANCIENS Solar System Meet the Team (v2)`
- **Working Directory:** `/Users/sowmithgachula/Desktop/MTT/solar-v2`
- **Untouched Prior Projects (Do Not Modify):**
  - `/Users/sowmithgachula/Desktop/MTT/Meet the Team.html` & `Meet the Team - Portraits.html`
  - `/Users/sowmithgachula/Desktop/MTT/solar-prototype/` (V1 2.5D Canvas monochrome eclipse prototype)

## Current Cache-Bust Versions

When editing CSS or JS modules, bump the corresponding `?v=NN` query parameter in `index.html` and `js/app.js`:

- `styles.css?v=38`
- `js/app.js?v=42`
- `js/audio.js?v=39`
- `js/universe.js?v=41`
- `js/team-data.js?v=42`
- `js/portraits.js?v=26`
- `js/shaders.js?v=26`
- `js/sun-core.js?v=41`

## Locked Design & Taste Rules (Do Not Regress)

- **Background:** Pure `#000000` ink-black void + crisp white pinpoint stars. No misty/ashy fog, no nebula sky-dome.
- **Sun:** Obsidian-black core with sweeping vermilion-orange flame islands and tight orange prominence arcs. No yellow blowout, no circular glare halo, no horizontal cyan streak.
- **Planets:** Matte photorealistic shading (no plastic gloss on non-ocean surfaces), unified size (`0.72`), delicate solar ring on Orbit `01`, translucent Saturn rings on Orbit `06`, Neptune storm/cirrus on Orbit `07`, Moonlit Platinum-Silver Advisor on Orbit `08`.
- **Typography:** `Jost` (Light `300` thesis, Medium `500` names) + `IBM Plex Mono` (HUD/telemetry/specs). Never revert to `Inter Tight` or `Space Mono`.
- **80/20 Stage:** Zero CSS `blur()` over WebGL — keep the left 20% planet/star tack-sharp, zoomed out, centered, and softly dimmed (`brightness(0.48)`).
- **Top Bar:** Keep minimal at 4 controls: `INDEX · CINEMA · PAUSE · SOUND`.

## Verified Roster Rules (`js/team-data.js`)

- **Executive Body (8):** All 8 real portraits staged in `assets/portraits/`.
  - `01` Shireesh Rammurthy (President)
  - `02` Syed Imran (Vice President)
  - `03` Thakur Akshay Singh (General Secretary)
  - `04` Sowmith Reddy (Joint Secretary)
  - `05` Yash Mittal (Treasurer)
  - `06` Farheen Nisha (Joint Treasurer **+** Projects Team Lead — bidirectional bridge)
  - `07` Akshitha T (Executive Member)
  - `08` Maniteja O (Advisor — outer dashed orbit)
- **Operations Body (25, 5 teams):**
  - Projects (`7`), Events (`7`), Media (`4`), Podcast (`4`), Public Relations (`3`).
  - Verified corrections: `Chavva Sreenija` = Public Relations `Team Lead` (`ECE`); `Pindigadda Manish` = `CSM` `Senior Associate` (fixed spreadsheet typo `CCSM`); `Pamishetty Stevenson` = `CSM` `Senior Associate`.

## Known Caveats

1. **Netlify Floating Badge:** Netlify's injected *"Powered by Netlify"* pill in the bottom-right currently overlaps `NEXT →` on desktop dossiers and orbits `04`–`08` on mobile (`390×844`). Disable it in Netlify site settings or wait until moving to the custom domain / KVM4 VPS.
2. **Audio Copyright (Public Launch):** `audio/theme.mp3` is currently the user-supplied *Day One* track. Before promoting on the public `specanciens.com` domain, decide whether to keep it, replace it with a licensed/royalty-free ambient piano-organ track, or switch to the built-in procedural Web Audio score.
3. **Uncommitted Docs:** This handoff pass adds `README.md`, `ARCHITECTURE.md`, and `HANDOFF.md`. Commit and push to `origin/main` when ready.

## Next Steps (Backlog)

- [x] **Operations Body portraits (`24/25` staged, `~1.43 MB` optimized):** All 23 new Drive portraits (including `Charan Teja`, `Pamishetty Stevenson`, `Bindhu`, `Pranay`, `Anushka` HEIF→JPG, `Chinmayee`, `Akhil Kumar`, and `Devender` (`EEE`)) cropped to uniform head-and-shoulders framing and wired in `js/team-data.js`. Only **Shyam Kamal** (`Media`) remains on the eclipse silhouette.
- [ ] **Missing social links:** Add Farheen Nisha's LinkedIn/Instagram and any Operations members' socials in `js/team-data.js`.
- [ ] **Real-device mobile QA:** Test on physical iOS Safari & Android Chrome (plus Instagram/WhatsApp in-app WebViews) for touch zoom, pinch, autoplay unlock, and FPS.
- [ ] **KVM4 VPS deployment:** Serve `solar-v2/` via Caddy on the KVM4 VPS (zero Node backend needed) and link from `specanciens.com`.
- [ ] **Dead-code cleanup (optional):** Remove disabled `coronaMesh` / `flareMesh` / `dustMesh` scaffolding in `js/universe.js` once visual polish is frozen.
- [ ] **Term/Epoch archiving (later):** JSON-driven historical terms once the current roster is finalized.
