# STRATUS RUSH — Esports Booth Arcade Mini-Game

**STRATUS RUSH** is a fast-paced, 60-second browser arcade mini-game built specifically for **Cloud9 × JetBrains: Sky's The Limit Hackathon 2026 — Category 3: Event Mini Game**.

Designed from the ground up for **live convention booths, kiosks, and touchscreens**, STRATUS RUSH delivers instant zero-tutorial gameplay, high replayability to keep booth lines moving, an offline-first local leaderboard with a dedicated **Second-Monitor Live Display**, and full **Booth Operator Controls** for event staff.

---

## Screenshots

### Attract Mode & Live Booth Leaderboard
![Attract Mode](docs/screenshot-attract.png)

### Active Gameplay (60fps Canvas Arena)
![Active Gameplay](docs/screenshot-gameplay.png)

### Post-Run Breakdown, Arcade Tag & Shareable Score Card
![Game Over](docs/screenshot-gameover.png)

### Second-Monitor Live Leaderboard (`?view=leaderboard`)
![Second Monitor Leaderboard](docs/screenshot-second-monitor.png)

---

## Why It Works at a Cloud9 Event Booth

- **Fast 60-Second Loop (Configurable 45s / 60s / 90s):** Keeps booth queues moving while giving every fan an escalating adrenaline rush across three distinct phases:
  - **Phase 1 — Warmup (0–20s):** Instant intuition; collect cyan Sky Shards and dodge incoming Storm Orbs.
  - **Phase 2 — Crossfire (20–40s):** Faster Storm Orbs, telegraphed Laser Sweeps, and high-value Gold Apex Shards.
  - **Phase 3 — CLUTCH TIME (40–60s):** **2× Double Points**, faster synthwave beat, and intense crossfire.
- **Showcases Real Competitive Gamer Skills:**
  - **Combo Routing (up to x8):** Chain shard pickups before the combo bar decays.
  - **Micro-Dodging (Graze Detection):** Skimming close to Storm Orbs or active Lasers awards `GRAZE` bonus points and accelerates Overdrive charge.
  - **Clutch Overdrive Timing:** At 100% charge, trigger brief slow-motion + an expanding sky-cyan shockwave that vaporizes nearby hazards for massive `CLUTCH CLEAR` points.
- **Zero-Friction Controls:** Playable immediately with **Mouse / Touch Drag** (ideal for booth tablets/touchscreens) or **WASD / Arrow Keys + Spacebar**.
- **100% Offline-First Live Leaderboard + Second-Monitor Mode:** Stores scores locally in `localStorage` and syncs instantaneously across windows via `BroadcastChannel` (zero Wi-Fi required). Open `?view=leaderboard` on a secondary TV/monitor at the booth to drive live fan competition.
- **Booth Attract Mode & Auto-Reset:** When idle on the Game Over screen (default 25s), the kiosk automatically returns to an animated live AI-piloted Attract Screen so the booth monitor never looks static.
- **Shareable Score Card PNG:** Players can download a branded 960×540 PNG Score Card with their 3-letter arcade tag, rank badge (`Bronze` → `Cloud9 Legend`), score, and skill metrics.
- **100% Original IP & Procedural Web Audio:** All visuals, geometric assets, names, and Web Audio API sound effects/synthwave beats are 100% original with zero third-party or Riot Games copyrighted assets.

---

## Controls

| Action | Desktop Keyboard | Mouse / Touchscreen Kiosk |
| :--- | :--- | :--- |
| **Start / Play Again** | `Space` | Tap `PRESS SPACE OR TAP TO PLAY` |
| **Pilot Stratus Core** | `WASD` or `Arrow Keys` | Click & Drag / Touch Drag anywhere |
| **Clutch Overdrive** | `Space` (at 100% charge) | Tap glowing `⚡ CLUTCH OVERDRIVE` button |
| **Mute / Unmute SFX** | `M` | Click `🔊 SFX ON` (bottom-left) |
| **Booth Operator Panel** | `Ctrl + Shift + O` | Click `⚙ BOOTH OPS` (bottom-left) |

---

## Booth Operator Guide (Event Staff)

Click `⚙ BOOTH OPS` in the bottom-left corner (or press `Ctrl+Shift+O`) to access event controls:
- **Round Duration:** Switch between `45s` (high-throughput line), `60s` (default), or `90s` (extended challenge).
- **Kiosk Auto-Reset:** Toggle automatic Game Over → Attract Mode return (`ON (25s)` / `OFF`).
- **Second-Monitor Live Leaderboard:** Launches `?view=leaderboard` in a dedicated window for a booth TV/monitor (syncs offline with zero internet).
- **Active Run Control:** Cleanly end an abandoned mid-round run if a visitor walks away.
- **Export Booth Scores CSV:** Download all recorded top booth scores for daily prize giveaways.
- **Reset Leaderboard:** Clear all scores for a fresh convention day or restore demo seed scores.

---

## Architecture

```text
src/
├── engine/                  # Pure deterministic simulation (zero DOM deps, 100% Vitest-tested)
│   ├── types.ts             # Strictly-typed entities, phases, run stats, booth config
│   ├── constants.ts         # Palette, tuning parameters, rank tier thresholds
│   ├── rng.ts               # Seedable Mulberry32 PRNG for deterministic unit tests
│   ├── simulation.ts        # StratusEngine: physics, collisions, phases, Overdrive, autopilot
│   └── leaderboard.ts       # Offline-first leaderboard sorting, persistence, CSV export
├── audio/
│   └── sound.ts             # Procedural Web Audio API synthesizer + phase-reactive beat
├── render/
│   ├── canvasRenderer.ts    # 60fps HTML5 Canvas 2D renderer & in-canvas esports HUD
│   └── scoreCard.ts         # Offscreen 960x540 PNG Score Card exporter
└── ui/
    ├── App.tsx              # Kiosk shell, overlays, touch controls, Booth Operator panel
    ├── LeaderboardDisplay.tsx # Dedicated ?view=leaderboard second-monitor display
    └── styles.css           # Responsive 16:9 esports kiosk styling
tests/
├── simulation.test.ts       # 10 unit tests covering game loop, combos, Overdrive, resets
└── leaderboard.test.ts      # 4 unit tests covering sorting, sanitization, CSV & persistence
```

---

## Local Setup & Commands

```bash
npm install
npm run dev        # Start local dev server (http://localhost:5173)
npm test           # Run Vitest unit test suite (14 tests)
npm run build      # TypeScript strict check + Vite production build
npm run preview    # Preview production bundle locally
```


## JetBrains Tool Usage (Hackathon Requirement)

The project was reviewed and improved with **IntelliJ IDEA 2025.3** (build IU-253.28294.334, JetBrains Runtime JDK 21.0.8):

- **Inspection:** IntelliJ IDEA's command-line code inspection (`inspect`) was run on the project with the Default inspection profile, producing JSON reports.
- **Evidence:** the raw inspection reports are committed under [`docs/jetbrains-inspect/`](docs/jetbrains-inspect/) (DuplicateCode, JSUnusedAssignment, UnnecessaryLocalVariableJS, JSUnusedGlobalSymbols, VulnerableLibrariesLocal, Grazie, and others).
- **Code changes applied from those findings:**
  - Deduplicated the play/attract overdrive timer logic into `tickOverdriveTimers` (`src/engine/simulation.ts`) after a DuplicateCode finding on lines ~290 / ~334.
  - Removed redundant `let x = 0; let y = 0` initializers in `spawnHazard` (JSUnusedAssignment).
  - Inlined redundant `borderColor` / laser alpha locals in `src/render/canvasRenderer.ts`.
  - Wired `SoundEngine.isMuted()` into the React mute UI's initial state so the API is actually used.
  - Reused the `Vec2` interface for player trail points in `src/engine/types.ts`.
- **Verification after the changes:** `npm test` → 14/14 passed; `npm run build` → TypeScript + Vite production build clean.
- **Project configuration:** no `.idea/` project folder is committed. Rather than hand-writing IDE configuration files, JetBrains tool usage is documented through the inspection run, the committed inspection reports, and the code changes listed above.


## License

MIT License — see [`LICENSE`](LICENSE).
