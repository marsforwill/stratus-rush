import { useCallback, useEffect, useRef, useState } from "react";
import { SoundEngine } from "../audio/sound.ts";
import { ARENA_HEIGHT, ARENA_WIDTH, DEFAULT_BOOTH_CONFIG } from "../engine/constants.ts";
import {
  BOOTH_BROADCAST_CHANNEL,
  createEntryFromRun,
  exportLeaderboardCsv,
  insertLeaderboardEntry,
  loadLeaderboard,
  recordBoothRunStat,
  resetLeaderboard,
  sanitizeArcadeTag,
  saveLeaderboard,
} from "../engine/leaderboard.ts";
import { StratusEngine, createEmptyInput } from "../engine/simulation.ts";
import type { BoothConfig, GameMode, LeaderboardEntry, RoundDuration, RunStats } from "../engine/types.ts";
import { renderArena } from "../render/canvasRenderer.ts";
import { renderScoreCardDataUrl } from "../render/scoreCard.ts";

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<StratusEngine | null>(null);
  const inputRef = useRef(createEmptyInput());
  const soundRef = useRef(new SoundEngine());
  const channelRef = useRef<BroadcastChannel | null>(null);

  const [mode, setMode] = useState<GameMode>("attract");
  const [muted, setMuted] = useState(() => soundRef.current.isMuted());
  const [overdriveReady, setOverdriveReady] = useState(false);
  const [config, setConfig] = useState<BoothConfig>(DEFAULT_BOOTH_CONFIG);
  const [operatorOpen, setOperatorOpen] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() =>
    loadLeaderboard(window.localStorage)
  );
  const [lastStats, setLastStats] = useState<RunStats | null>(null);
  const [autoResetLeft, setAutoResetLeft] = useState<number>(DEFAULT_BOOTH_CONFIG.autoResetSeconds);
  const [tagInput, setTagInput] = useState("C9X");
  const [scoreSaved, setScoreSaved] = useState(false);
  const [savedPlacement, setSavedPlacement] = useState<number | null>(null);

  const broadcastSync = useCallback(() => {
    channelRef.current?.postMessage({ type: "leaderboard_updated", at: Date.now() });
  }, []);

  // Initialize engine and BroadcastChannel once
  useEffect(() => {
    const topScore = leaderboard[0]?.score ?? 0;
    engineRef.current = new StratusEngine({
      seed: Date.now() & 0xffffffff,
      config: DEFAULT_BOOTH_CONFIG,
      highScoreThreshold: topScore,
    });
    if (typeof BroadcastChannel !== "undefined") {
      channelRef.current = new BroadcastChannel(BOOTH_BROADCAST_CHANNEL);
    }
    return () => {
      soundRef.current.stopBeat();
      channelRef.current?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startGame = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    soundRef.current.unlock();
    engine.setConfig(config);
    engine.setHighScoreThreshold(leaderboard[0]?.score ?? 0);
    engine.startNewRun();
    setMode("playing");
    setLastStats(null);
    setScoreSaved(false);
    setSavedPlacement(null);
    setOperatorOpen(false);
    soundRef.current.startBeat("warmup");
  }, [config, leaderboard]);

  const triggerTouchOverdrive = useCallback(() => {
    const engine = engineRef.current;
    if (!engine || engine.mode !== "playing") return;
    soundRef.current.unlock();
    engine.triggerOverdrive();
  }, []);

  // Main 60fps simulation & render loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let prevMode: GameMode = "attract";

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const engine = engineRef.current;
      const canvas = canvasRef.current;
      if (engine && canvas) {
        engine.step(dt, inputRef.current);
        inputRef.current.overdrivePressed = false;

        const events = engine.drainEvents();
        if (events.length > 0) {
          soundRef.current.playEvents(events);
        }

        const snap = engine.getSnapshot();
        if (snap.mode !== prevMode) {
          prevMode = snap.mode;
          setMode(snap.mode);
          if (snap.mode === "gameover" && snap.lastRunStats) {
            setLastStats(snap.lastRunStats);
            recordBoothRunStat(window.localStorage, snap.lastRunStats);
            broadcastSync();
          }
          if (snap.mode === "attract") {
            soundRef.current.stopBeat();
          }
        }

        if (snap.mode === "playing") {
          const ready = snap.player.overdriveCharge >= 100;
          setOverdriveReady((prev) => (prev === ready ? prev : ready));
        } else if (snap.mode === "gameover" && engine.config.kioskAutoReset) {
          const left = Math.max(0, Math.ceil(engine.config.autoResetSeconds - snap.gameoverIdleTimer));
          setAutoResetLeft((prev) => (prev === left ? prev : left));
        }

        const ctx = canvas.getContext("2d");
        if (ctx) {
          renderArena(ctx, snap, now);
        }
      }
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [broadcastSync]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "o") {
        e.preventDefault();
        setOperatorOpen((v) => !v);
        return;
      }
      const tagActive = document.activeElement?.tagName === "INPUT";
      if (tagActive) return;

      const k = e.key.toLowerCase();
      if (k === "m") {
        setMuted(soundRef.current.toggleMute());
        return;
      }
      if (k === "w" || e.key === "ArrowUp") inputRef.current.up = true;
      if (k === "s" || e.key === "ArrowDown") inputRef.current.down = true;
      if (k === "a" || e.key === "ArrowLeft") inputRef.current.left = true;
      if (k === "d" || e.key === "ArrowRight") inputRef.current.right = true;

      if (e.code === "Space") {
        e.preventDefault();
        if (engineRef.current?.mode === "attract") {
          startGame();
        } else if (engineRef.current?.mode === "playing") {
          inputRef.current.overdrivePressed = true;
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "w" || e.key === "ArrowUp") inputRef.current.up = false;
      if (k === "s" || e.key === "ArrowDown") inputRef.current.down = false;
      if (k === "a" || e.key === "ArrowLeft") inputRef.current.left = false;
      if (k === "d" || e.key === "ArrowRight") inputRef.current.right = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [startGame]);

  const updatePointerFromEvent = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = ARENA_WIDTH / rect.width;
    const scaleY = ARENA_HEIGHT / rect.height;
    inputRef.current.pointerActive = true;
    inputRef.current.pointerX = (clientX - rect.left) * scaleX;
    inputRef.current.pointerY = (clientY - rect.top) * scaleY;
  };

  const handleSaveScore = () => {
    if (!lastStats || scoreSaved) return;
    const entry = createEntryFromRun(tagInput, lastStats);
    const { entries, placement } = insertLeaderboardEntry(leaderboard, entry);
    const saved = saveLeaderboard(window.localStorage, entries);
    setLeaderboard(saved);
    setScoreSaved(true);
    setSavedPlacement(placement);
    setTagInput(sanitizeArcadeTag(tagInput));
    broadcastSync();
  };

  const handleDownloadScoreCard = () => {
    if (!lastStats) return;
    const dataUrl = renderScoreCardDataUrl(tagInput, lastStats, savedPlacement);
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = "stratus-rush-" + sanitizeArcadeTag(tagInput) + "-" + lastStats.score + ".png";
    a.click();
  };

  const handleConfigChange = (patch: Partial<BoothConfig>) => {
    const next = { ...config, ...patch };
    setConfig(next);
    engineRef.current?.setConfig(next);
  };

  const handleExportCsv = () => {
    const csv = exportLeaderboardCsv(leaderboard);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "stratus-rush-booth-scores.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetBoard = (withSeeds: boolean) => {
    const next = resetLeaderboard(window.localStorage, withSeeds);
    setLeaderboard(next);
    broadcastSync();
  };

  return (
    <div className="kiosk-shell">
      <div className="arena-frame">
        <canvas
          ref={canvasRef}
          width={ARENA_WIDTH}
          height={ARENA_HEIGHT}
          className="arena-canvas"
          onPointerDown={(e) => {
            soundRef.current.unlock();
            updatePointerFromEvent(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pointerType === "mouse" || e.pointerType === "touch") {
              updatePointerFromEvent(e.clientX, e.clientY);
            }
          }}
          onPointerLeave={() => {
            inputRef.current.pointerActive = false;
          }}
        />

        {/* Touch / Kiosk Overdrive trigger button during gameplay */}
        {mode === "playing" && (
          <button
            type="button"
            className={"overdrive-touch-btn" + (overdriveReady ? " ready" : "")}
            onClick={triggerTouchOverdrive}
          >
            {overdriveReady ? "⚡ CLUTCH OVERDRIVE" : "OVERDRIVE CHARGING"}
          </button>
        )}

        {/* Subtle corner booth controls */}
        <div className="corner-controls">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setMuted(soundRef.current.toggleMute())}
          >
            {muted ? "🔇 MUTED" : "🔊 SFX ON"}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setOperatorOpen((v) => !v)}
            title="Booth Operator Mode (Ctrl+Shift+O)"
          >
            ⚙ BOOTH OPS
          </button>
        </div>

        {/* ATTRACT MODE OVERLAY */}
        {mode === "attract" && !operatorOpen && (
          <div className="overlay-layer">
            <div className="attract-grid">
              <section className="hero-card">
                <div className="eyebrow">ESPORTS BOOTH ARCADE • {config.roundDuration}S BLITZ</div>
                <h1 className="title-xl">STRATUS RUSH</h1>
                <p className="subtitle">
                  Pilot the Stratus Core through escalating storm waves. Chain Sky Shards up to 
                  <strong> x8 combo</strong>, graze hazards for micro-dodge points, and unleash 
                  <strong> CLUTCH OVERDRIVE</strong> to vaporize crossfire in slow-motion.
                </p>
                <button type="button" className="cta-primary" onClick={startGame}>
                  PRESS SPACE OR TAP TO PLAY
                </button>
                <div className="controls-strip">
                  <div className="control-pill">
                    <strong>MOVE</strong>
                    <span>Mouse / Touch Drag or WASD</span>
                  </div>
                  <div className="control-pill">
                    <strong>CLUTCH OVERDRIVE</strong>
                    <span>Spacebar or Tap Button</span>
                  </div>
                  <div className="control-pill">
                    <strong>CLUTCH TIME</strong>
                    <span>Final 20s = 2X Score!</span>
                  </div>
                </div>
              </section>

              <aside className="board-card">
                <div className="board-header">
                  <h2>TOP 10 BOOTH LEADERBOARD</h2>
                  <span className="live-dot">OFFLINE READY</span>
                </div>
                <ol className="lb-list">
                  {leaderboard.slice(0, 7).map((entry, idx) => (
                    <li key={entry.id} className={"lb-row" + (idx === 0 ? " top1" : "")}>
                      <span className="lb-rank">#{idx + 1}</span>
                      <span className="lb-tag">{entry.tag}</span>
                      <span className="lb-meta">{entry.rank} • x{entry.maxCombo}</span>
                      <span className="lb-score">{entry.score.toLocaleString()}</span>
                    </li>
                  ))}
                </ol>
              </aside>
            </div>
          </div>
        )}

        {/* GAME OVER + SCORE ENTRY OVERLAY */}
        {mode === "gameover" && lastStats && !operatorOpen && (
          <div className="overlay-layer">
            <div className="gameover-card">
              <div className="go-header">
                <div>
                  <div className="eyebrow">
                    {lastStats.completedFullRound ? "FULL RUN SURVIVED • COMPLETION BONUS!" : "RUN COMPLETE"}
                  </div>
                  <div className="score-big">{lastStats.score.toLocaleString()}</div>
                </div>
                <div className="rank-pill">{lastStats.rank}</div>
              </div>

              <div className="stats-grid">
                <div className="stat-box">
                  <label>MAX COMBO</label>
                  <strong>x{lastStats.maxCombo}</strong>
                </div>
                <div className="stat-box">
                  <label>CLUTCH SAVES</label>
                  <strong>{lastStats.clutchSaves}</strong>
                </div>
                <div className="stat-box">
                  <label>MICRO-DODGES</label>
                  <strong>{lastStats.microDodges}</strong>
                </div>
                <div className="stat-box">
                  <label>ACCURACY</label>
                  <strong>{lastStats.accuracyPct}%</strong>
                </div>
              </div>

              <div className="tag-entry-row">
                <input
                  type="text"
                  maxLength={3}
                  className="tag-input"
                  value={tagInput}
                  disabled={scoreSaved}
                  onChange={(e) => setTagInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                  aria-label="3-letter arcade tag"
                />
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleSaveScore}
                  disabled={scoreSaved}
                >
                  {scoreSaved
                    ? (savedPlacement ? "SAVED — BOOTH #" + savedPlacement + "!" : "SCORE LOGGED")
                    : "SAVE TO LEADERBOARD"}
                </button>
                <button type="button" className="btn-secondary" onClick={handleDownloadScoreCard}>
                  DOWNLOAD SCORE CARD PNG
                </button>
              </div>

              <div className="action-row">
                <button type="button" className="cta-primary" style={{ flex: 1 }} onClick={startGame}>
                  PLAY AGAIN
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    engineRef.current?.returnToAttract();
                    setMode("attract");
                  }}
                >
                  ATTRACT SCREEN
                </button>
              </div>

              {config.kioskAutoReset && (
                <div className="auto-reset-bar">
                  <span>Kiosk throughput mode active</span>
                  <span>Returning to Attract Mode in {autoResetLeft}s</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* BOOTH OPERATOR PANEL */}
        {operatorOpen && (
          <div className="overlay-layer">
            <div className="operator-modal">
              <div className="board-header">
                <h2>BOOTH OPERATOR CONTROLS</h2>
                <button type="button" className="icon-btn" onClick={() => setOperatorOpen(false)}>
                  CLOSE
                </button>
              </div>

              <div className="op-row">
                <span>Round Duration</span>
                <div className="pill-group">
                  {([45, 60, 90] as RoundDuration[]).map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      className={"pill-btn" + (config.roundDuration === sec ? " active" : "")}
                      onClick={() => handleConfigChange({ roundDuration: sec })}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>

              <div className="op-row">
                <span>Kiosk Auto-Reset (Game Over → Attract)</span>
                <div className="pill-group">
                  <button
                    type="button"
                    className={"pill-btn" + (config.kioskAutoReset ? " active" : "")}
                    onClick={() => handleConfigChange({ kioskAutoReset: true })}
                  >
                    ON ({config.autoResetSeconds}s)
                  </button>
                  <button
                    type="button"
                    className={"pill-btn" + (!config.kioskAutoReset ? " active" : "")}
                    onClick={() => handleConfigChange({ kioskAutoReset: false })}
                  >
                    OFF
                  </button>
                </div>
              </div>

              <div className="op-row">
                <span>Second-Monitor Live Leaderboard</span>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => window.open("?view=leaderboard", "_blank", "noopener")}
                >
                  OPEN MONITOR VIEW
                </button>
              </div>

              <div className="op-row">
                <span>Active Run Control</span>
                <button
                  type="button"
                  className="btn-secondary"
                  data-testid="op-end-run"
                  onClick={() => {
                    engineRef.current?.forceEndRun();
                    setOperatorOpen(false);
                  }}
                >
                  END CURRENT RUN
                </button>
              </div>

              <div className="op-row">
                <span>Export Booth Scores</span>
                <button type="button" className="btn-secondary" onClick={handleExportCsv}>
                  EXPORT CSV
                </button>
              </div>

              <div className="op-row" style={{ borderBottom: "none" }}>
                <span>Reset Leaderboard</span>
                <div className="pill-group">
                  <button type="button" className="btn-danger" onClick={() => handleResetBoard(false)}>
                    CLEAR ALL
                  </button>
                  <button type="button" className="btn-secondary" onClick={() => handleResetBoard(true)}>
                    RESTORE SEEDS
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
