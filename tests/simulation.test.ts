import { describe, expect, it } from "vitest";
import {
  ARENA_HEIGHT, ARENA_PADDING, ARENA_WIDTH, COMBO_MAX, COMBO_WINDOW_SEC,
  OVERDRIVE_BLAST_RADIUS, OVERDRIVE_TIME_SCALE, PLAYER_MAX_SHIELDS, PLAYER_RADIUS,
} from "../src/engine/constants.ts";
import { StratusEngine, createEmptyInput, determinePhase } from "../src/engine/simulation.ts";

describe("StratusEngine core simulation", () => {
  it("starts in attract mode and autopilot moves smoothly inside arena", () => {
    const engine = new StratusEngine({ seed: 42 });
    expect(engine.mode).toBe("attract");
    const startX = engine.player.x;
    const startY = engine.player.y;
    const input = createEmptyInput();
    for (let i = 0; i < 60; i++) engine.step(1 / 60, input);
    expect(engine.mode).toBe("attract");
    expect(Math.hypot(engine.player.x - startX, engine.player.y - startY)).toBeGreaterThan(10);
    expect(engine.player.x).toBeGreaterThanOrEqual(ARENA_PADDING + PLAYER_RADIUS);
    expect(engine.player.x).toBeLessThanOrEqual(ARENA_WIDTH - ARENA_PADDING - PLAYER_RADIUS);
    expect(engine.player.y).toBeLessThanOrEqual(ARENA_HEIGHT - ARENA_PADDING - PLAYER_RADIUS);
  });

  it("clamps player keyboard movement within arena boundaries", () => {
    const engine = new StratusEngine({ seed: 7 });
    engine.startNewRun();
    engine.hazards = [];
    const input = createEmptyInput();
    input.left = true;
    input.up = true;
    for (let i = 0; i < 240; i++) engine.step(1 / 60, input);
    expect(engine.player.x).toBeCloseTo(ARENA_PADDING + PLAYER_RADIUS, 1);
    expect(engine.player.y).toBeCloseTo(ARENA_PADDING + PLAYER_RADIUS, 1);
  });

  it("steers smoothly toward pointer/touch coordinates", () => {
    const engine = new StratusEngine({ seed: 11 });
    engine.startNewRun();
    engine.hazards = [];
    const input = createEmptyInput();
    input.pointerActive = true;
    input.pointerX = 960;
    input.pointerY = 520;
    for (let i = 0; i < 90; i++) engine.step(1 / 60, input);
    expect(Math.hypot(engine.player.x - 960, engine.player.y - 520)).toBeLessThan(15);
  });

  it("escalates combo up to x8 on shard pickups and decays after combo window", () => {
    const engine = new StratusEngine({ seed: 99 });
    engine.startNewRun();
    engine.hazards = [];
    engine.shards = [];
    const input = createEmptyInput();

    for (let i = 0; i < 10; i++) {
      const s = engine.spawnShard(false);
      s.x = engine.player.x;
      s.y = engine.player.y;
      engine.step(0.016, input);
    }
    expect(engine.combo).toBe(COMBO_MAX);
    expect(engine.maxCombo).toBe(COMBO_MAX);
    expect(engine.shardsCollected).toBe(10);
    expect(engine.score).toBeGreaterThan(5000);

    // Advance past COMBO_WINDOW_SEC without collecting
    engine.shards = [];
    engine.hazards = [];
    const steps = Math.ceil((COMBO_WINDOW_SEC + 0.5) / 0.05);
    for (let i = 0; i < steps; i++) {
      engine.hazards = [];
      engine.shards = [];
      engine.step(0.05, input);
    }
    expect(engine.combo).toBe(1);
  });

  it("transitions phases accurately and doubles shard points during Clutch Time", () => {
    expect(determinePhase(0, 60)).toBe("warmup");
    expect(determinePhase(19.9, 60)).toBe("warmup");
    expect(determinePhase(20, 60)).toBe("crossfire");
    expect(determinePhase(39.9, 60)).toBe("crossfire");
    expect(determinePhase(40, 60)).toBe("clutch");

    const engine = new StratusEngine({ seed: 101 });
    engine.startNewRun();
    engine.elapsed = 41;
    engine.phase = "clutch";
    engine.shards = [];
    engine.hazards = [];
    const s = engine.spawnShard(false); // value 120
    s.x = engine.player.x;
    s.y = engine.player.y;
    engine.step(0.016, createEmptyInput());
    // First pickup -> combo becomes 2, Clutch Time multiplier = 2 => 120 * 2 * 2 = 480
    expect(engine.score).toBe(480);
  });

  it("activates Clutch Overdrive at 100% charge, clears nearby hazards, slows time, and enforces cooldown", () => {
    const engine = new StratusEngine({ seed: 202 });
    engine.startNewRun();
    engine.player.overdriveCharge = 80;
    expect(engine.triggerOverdrive()).toBe(false);

    engine.player.overdriveCharge = 100;
    engine.hazards = [
      { id: 1, x: engine.player.x + 80, y: engine.player.y, vx: 0, vy: 0, radius: 16, age: 0, grazed: false, spin: 0 },
      { id: 2, x: engine.player.x - 120, y: engine.player.y, vx: 0, vy: 0, radius: 16, age: 0, grazed: false, spin: 0 },
      { id: 3, x: engine.player.x + OVERDRIVE_BLAST_RADIUS + 200, y: engine.player.y, vx: 0, vy: 0, radius: 16, age: 0, grazed: false, spin: 0 },
    ];

    expect(engine.triggerOverdrive()).toBe(true);
    expect(engine.player.overdriveCharge).toBe(0);
    expect(engine.timeScale).toBe(OVERDRIVE_TIME_SCALE);
    expect(engine.clutchSaves).toBe(2);
    expect(engine.hazards.length).toBe(1);
    expect(engine.score).toBe(300); // 2 * 150 * combo(1) * phase(1)
    expect(engine.overdrivesUsed).toBe(1);

    // Cannot immediately re-trigger even if charge refilled while on cooldown
    engine.player.overdriveCharge = 100;
    expect(engine.triggerOverdrive()).toBe(false);
  });

  it("detects near-miss micro-dodges (graze) and awards points + overdrive charge", () => {
    const engine = new StratusEngine({ seed: 303 });
    engine.startNewRun();
    engine.player.overdriveCharge = 50;
    engine.hazards = [
      { id: 9, x: engine.player.x + 42, y: engine.player.y, vx: 0, vy: 0, radius: 16, age: 0, grazed: false, spin: 0 },
    ];
    engine.step(0.016, createEmptyInput());
    expect(engine.microDodges).toBe(1);
    expect(engine.score).toBe(75);
    expect(engine.player.overdriveCharge).toBeGreaterThan(59);
  });

  it("consumes shields on hazard collision, resets combo, and ends run on 0 shields", () => {
    const engine = new StratusEngine({ seed: 404 });
    engine.startNewRun();
    engine.combo = 5;
    const input = createEmptyInput();

    for (let hit = 1; hit <= PLAYER_MAX_SHIELDS; hit++) {
      engine.player.invulnTimer = 0;
      engine.hazards = [
        { id: hit, x: engine.player.x, y: engine.player.y, vx: 0, vy: 0, radius: 18, age: 0, grazed: false, spin: 0 },
      ];
      engine.step(0.016, input);
      expect(engine.player.shields).toBe(PLAYER_MAX_SHIELDS - hit);
      expect(engine.combo).toBe(1);
    }

    expect(engine.mode).toBe("gameover");
    expect(engine.lastRunStats).not.toBeNull();
    expect(engine.lastRunStats?.completedFullRound).toBe(false);
  });

  it("completes 60s round with survival bonus and auto-resets to attract mode when idle", () => {
    const engine = new StratusEngine({
      seed: 505,
      config: { roundDuration: 60, kioskAutoReset: true, autoResetSeconds: 10 },
    });
    engine.startNewRun();
    engine.elapsed = 59.98;
    engine.step(0.04, createEmptyInput());

    expect(engine.mode).toBe("gameover");
    expect(engine.lastRunStats?.completedFullRound).toBe(true);
    // Survival bonus: 1000 + 3 * 400 = 2200
    expect(engine.lastRunStats?.score).toBe(2200);

    // Idle for 10.5 seconds -> automatically returns to attract mode for next booth player
    for (let i = 0; i < 210; i++) engine.step(0.05, createEmptyInput());
    expect(engine.mode).toBe("attract");
  });

  it("resets cleanly across 10 consecutive booth sessions with zero state leakage", () => {
    const engine = new StratusEngine({ seed: 606 });
    const input = createEmptyInput();
    for (let session = 0; session < 10; session++) {
      engine.startNewRun();
      expect(engine.score).toBe(0);
      expect(engine.combo).toBe(1);
      expect(engine.player.shields).toBe(PLAYER_MAX_SHIELDS);
      expect(engine.hazards.length).toBe(0);
      expect(engine.lasers.length).toBe(0);
      expect(engine.particles.length).toBe(0);
      for (let f = 0; f < 120; f++) engine.step(1 / 60, input);
    }
    expect(engine.particles.length).toBeLessThanOrEqual(200);
  });
});
