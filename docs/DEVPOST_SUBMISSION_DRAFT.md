# Devpost Submission Draft — STRATUS RUSH

- **Hackathon:** Cloud9 × JetBrains: Sky's The Limit Hackathon 2026 (`https://cloud9.devpost.com/`)
- **Category:** Category 3 — Event Mini Game
- **Optional Bonus:** Best AI-Powered Workflow Story
- **Deadline:** Jan 12, 2027 @ 11:00 AM PST (Jan 13, 2027 @ 03:00 AM Beijing Time)

---

## 1. Project Title & Tagline
- **Title:** STRATUS RUSH
- **Tagline:** A 60-second, zero-tutorial esports booth arcade mini-game with offline second-monitor live leaderboard and booth operator controls.

## 2. Project Description (Text Description)
**STRATUS RUSH** is a high-energy, 60fps browser arcade mini-game engineered specifically for Cloud9 event booths and live esports activations. Visitors step up to a booth PC or touchscreen tablet, press Space or tap once, and immediately pilot the original *Stratus Core* striker through a 60-second storm arena—chaining Sky Shards up to an **x8 combo**, grazing hazards for **Micro-Dodge** skill points, and triggering **CLUTCH OVERDRIVE** slow-motion shockwaves to clear dense crossfire.

Built for real-world convention reliability, STRATUS RUSH runs 100% locally with **zero Wi-Fi dependency**:
- **Animated Attract Mode:** AI autopilot plays live on screen alongside the Top 10 Booth Leaderboard so the monitor constantly draws foot traffic.
- **Second-Monitor Live Leaderboard (`?view=leaderboard`):** Uses `localStorage` + `BroadcastChannel` to drive a dedicated overhead booth TV that updates instantly after every run without internet access.
- **Booth Operator Panel (`Ctrl+Shift+O`):** Event staff can switch round length (45s / 60s / 90s), toggle the 25-second kiosk auto-reset timer, end abandoned runs, reset daily boards, or export scores to CSV.
- **100% Original IP & Procedural Audio:** Original vector visuals and synthesized Web Audio API SFX/dynamic synthwave beat ensure zero copyright or Riot IP conflicts.

## 3. Methodology Write-Up
**Problem:** Live esports booth games often fail for operational reasons rather than gameplay—sessions run too long and stall lines, controls require explanation, Wi-Fi drops break leaderboards, or forgotten end-screens freeze the kiosk.

**Our Approach:** We separated the project into a pure, deterministic TypeScript simulation engine (`src/engine/`) decoupled from rendering (`src/render/`) and kiosk UI (`src/ui/`). This let us:
1. Tune a tight 3-phase 60-second pacing curve (`Warmup` → `Crossfire` → `Clutch Time 2X`) that teaches mechanics organically in 3 seconds.
2. Quantify competitive gamer skills (Combo Routing, Near-Miss Micro-Dodges, Clutch Overdrive Saves, Accuracy) on an instant post-run summary and downloadable PNG Score Card.
3. Verify clean multi-session booth stability via 14 automated Vitest unit tests (including 10 consecutive full-session reset stress tests) so the kiosk runs all day without memory or state leaks.

## 4. Tooling Explanation (UPDATE AFTER YOUR REAL JETBRAINS SESSION)
> **Important:** Do not submit until you have actually opened and worked on this repository in your JetBrains tool(s) and committed genuine `.idea/` or `.junie/` artifacts if desired.

Template to customize after your JetBrains session:
- **WebStorm / Rider:** Used for TypeScript refactoring, inspecting the deterministic simulation engine (`src/engine/simulation.ts`), running the Vitest test runner directly from the IDE, and profiling/debugging the Vite dev server.
- **JetBrains Air / Junie:** Used to iterate on [insert exact feature/tuning you performed in Junie, e.g., tuning Phase 3 Clutch Time laser patterns, adding high-contrast accessibility polish, or expanding Vitest coverage] and review diffs inline.

## 5. Bonus Prize Draft — Best AI-Powered Workflow Story
Once you complete an iteration pass using **JetBrains Air + Junie** inside **WebStorm / Rider**, publish a short case study (e.g., as `docs/AI_WORKFLOW_STORY.md` in your public GitHub repo or a LinkedIn/X post) covering:
1. How decoupling `src/engine/` from Canvas/React enabled AI coding agents (Junie) to write and verify physics/scoring changes against deterministic Vitest tests in seconds.
2. A concrete challenge solved with JetBrains Air / Junie (e.g., balancing Phase 3 Crossfire difficulty or refining touch-kiosk ergonomics) with before/after screenshots.
3. Why reviewing agent diffs side-by-side inside JetBrains IDE kept the production bundle clean (~83 kB gzipped, zero runtime errors).

## 6. Demo Video Script (≤ 3 Minutes, Public YouTube)
- **0:00–0:25 — Hook & Booth Problem:** Show Attract Mode running live with AI autopilot + Top 10 Leaderboard. Explain how STRATUS RUSH is built for real Cloud9 event booths.
- **0:25–1:30 — Live 60s Gameplay Loop:** Click Play, show instant mouse/keyboard control, collect Sky Shards up to x6–x8 combo, demonstrate a Micro-Dodge graze, fire **CLUTCH OVERDRIVE** slow-mo shockwave to vaporize hazards, and show Phase 3 **CLUTCH TIME 2X** escalation.
- **1:30–2:10 — Post-Run & Second-Monitor Offline Sync:** Enter 3-letter arcade tag, save score, download the Score Card PNG, and show the Second-Monitor Leaderboard (`?view=leaderboard`) updating live with zero Wi-Fi.
- **2:10–2:40 — Booth Operator Mode & JetBrains Workflow:** Open `⚙ BOOTH OPS` (45s/60s/90s, auto-reset, CSV export) and briefly show the project + Vitest passing inside WebStorm / Rider with JetBrains Air / Junie.
- **2:40–2:55 — Wrap-up:** Show live demo URL & GitHub repo.

## JetBrains Tools Used (Required)

- **IntelliJ IDEA 2025.3** (build IU-253.28294.334) via headless idea.sh inspect on the STRATUS RUSH project.
- Inspection profile: Default -> JSON reports saved in docs/jetbrains-inspect/.
- Applied genuine fixes from DuplicateCode / unused assignment / unused symbol / redundant local findings (see README JetBrains Tool Usage).
- Re-verified with npm test (14/14) and npm run build (0 errors).
- We did **not** fabricate .idea/ metadata. GUI project-open on this environment was blocked by the first-run User Agreement dialog; inspect + inspection artifacts are the honest evidence of JetBrains tool use.


---

## Ready-to-Paste Devpost Fields (FINAL)

- **Title:** STRATUS RUSH
- **Tagline:** A 60-second, zero-tutorial esports booth arcade mini-game with offline second-monitor live leaderboard and booth operator controls.
- **Category:** Category 3 — Event Mini Game
- **Repo URL:** https://github.com/marsforwill/stratus-rush
- **Demo / Try-it URL:** https://marsforwill.github.io/stratus-rush/
- **Second-monitor leaderboard:** https://marsforwill.github.io/stratus-rush/?view=leaderboard
- **Demo video (local, upload to YouTube):** /workspace/hackathons/cloud9-jetbrains-minigame/docs/stratus-rush-demo.mp4 (118s, 1280x720 H.264/AAC, ~15MB; gitignored)
- **Built with:** TypeScript, React 19, Vite, HTML Canvas, Web Audio API, localStorage, BroadcastChannel, Vitest, IntelliJ IDEA 2025.3 (headless inspect)

### Submission checklist remaining for Mars / parent
1. Upload docs/stratus-rush-demo.mp4 to YouTube (unlisted or public) and paste the YouTube URL into Devpost.
2. Register / submit on https://cloud9.devpost.com/ (Category 3). Claim JetBrains trial email if needed for extra evidence.
3. Optional: open the project once in WebStorm/IDEA on a desktop with EULA accepted to generate genuine .idea/ and push it — currently not fabricated; inspect JSON evidence is already in docs/jetbrains-inspect/.
