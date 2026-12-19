import {
  ARENA_HEIGHT, ARENA_PADDING, ARENA_WIDTH, COLORS, COMBO_MAX, COMBO_WINDOW_SEC,
  DEFAULT_BOOTH_CONFIG, GRAZE_MARGIN, OVERDRIVE_BLAST_RADIUS, OVERDRIVE_CHARGE_PER_APEX,
  OVERDRIVE_CHARGE_PER_GRAZE, OVERDRIVE_CHARGE_PER_SHARD, OVERDRIVE_COOLDOWN_SEC,
  OVERDRIVE_DURATION_SEC, OVERDRIVE_INITIAL_CHARGE, OVERDRIVE_PASSIVE_CHARGE_PER_SEC,
  OVERDRIVE_TIME_SCALE, PLAYER_INVULN_DURATION, PLAYER_MAX_SHIELDS, PLAYER_MAX_SPEED,
  PLAYER_POINTER_GAIN, PLAYER_RADIUS, computeRankTier,
} from "./constants.ts";
import { createRng, type Rng } from "./rng.ts";
import type {
  BoothConfig, FloatingPopup, GameMode, GamePhase, GameSnapshot, HazardOrb,
  InputState, LaserSweep, Particle, PlayerState, RoundDuration, RunStats,
  ShardEntity, ShockwaveRing, SoundEvent,
} from "./types.ts";

export function createEmptyInput(): InputState {
  return {
    up: false, down: false, left: false, right: false,
    pointerActive: false, pointerX: ARENA_WIDTH / 2, pointerY: ARENA_HEIGHT / 2,
    overdrivePressed: false,
  };
}

export function determinePhase(elapsed: number, roundDuration: RoundDuration): GamePhase {
  const ratio = elapsed / roundDuration;
  if (ratio >= 2 / 3) return "clutch";
  if (ratio >= 1 / 3) return "crossfire";
  return "warmup";
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export class StratusEngine {
  public mode: GameMode = "attract";
  public phase: GamePhase = "warmup";
  public config: BoothConfig;
  public elapsed = 0;
  public score = 0;
  public combo = 1;
  public comboTimer = 0;
  public maxCombo = 1;
  public shardsCollected = 0;
  public shardsSpawned = 0;
  public clutchSaves = 0;
  public microDodges = 0;
  public overdrivesUsed = 0;
  public timeScale = 1;
  public shakeIntensity = 0;
  public gameoverIdleTimer = 0;
  public lastRunStats: RunStats | null = null;
  public highScoreThreshold = 0;

  public player: PlayerState;
  public shards: ShardEntity[] = [];
  public hazards: HazardOrb[] = [];
  public lasers: LaserSweep[] = [];
  public shockwaves: ShockwaveRing[] = [];
  public particles: Particle[] = [];
  public popups: FloatingPopup[] = [];

  private rng: Rng;
  private nextEntityId = 1;
  private shardSpawnTimer = 0;
  private hazardSpawnTimer = 0;
  private laserSpawnTimer = 0;
  private lastCountdownTick = 6;
  private pendingEvents: SoundEvent[] = [];

  constructor(options?: { seed?: number; config?: Partial<BoothConfig>; highScoreThreshold?: number }) {
    this.rng = createRng(options?.seed ?? 20260909);
    this.config = { ...DEFAULT_BOOTH_CONFIG, ...options?.config };
    this.highScoreThreshold = options?.highScoreThreshold ?? 0;
    this.player = this.createFreshPlayer();
    this.seedAttractArena();
  }

  private createFreshPlayer(): PlayerState {
    return {
      x: ARENA_WIDTH / 2,
      y: ARENA_HEIGHT / 2,
      vx: 0,
      vy: 0,
      radius: PLAYER_RADIUS,
      angle: -Math.PI / 2,
      shields: PLAYER_MAX_SHIELDS,
      maxShields: PLAYER_MAX_SHIELDS,
      invulnTimer: 0,
      overdriveCharge: OVERDRIVE_INITIAL_CHARGE,
      overdriveActiveTimer: 0,
      overdriveCooldown: 0,
      trail: [],
    };
  }

  private seedAttractArena(): void {
    this.shards = [];
    this.hazards = [];
    this.lasers = [];
    this.shockwaves = [];
    this.particles = [];
    this.popups = [];
    for (let i = 0; i < 4; i++) this.spawnShard(false);
    for (let i = 0; i < 4; i++) this.spawnHazard("crossfire");
  }

  public setConfig(patch: Partial<BoothConfig>): void {
    this.config = { ...this.config, ...patch };
  }

  public setHighScoreThreshold(score: number): void {
    this.highScoreThreshold = Math.max(0, score);
  }

  public startNewRun(): void {
    this.mode = "playing";
    this.phase = "warmup";
    this.elapsed = 0;
    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.maxCombo = 1;
    this.shardsCollected = 0;
    this.shardsSpawned = 0;
    this.clutchSaves = 0;
    this.microDodges = 0;
    this.overdrivesUsed = 0;
    this.timeScale = 1;
    this.shakeIntensity = 0;
    this.gameoverIdleTimer = 0;
    this.lastRunStats = null;
    this.lastCountdownTick = 6;
    this.pendingEvents = [];

    this.player = this.createFreshPlayer();
    this.shards = [];
    this.hazards = [];
    this.lasers = [];
    this.shockwaves = [];
    this.particles = [];
    this.popups = [];

    this.shardSpawnTimer = 0.25;
    this.hazardSpawnTimer = 0.7;
    this.laserSpawnTimer = 5.5;

    for (let i = 0; i < 3; i++) this.spawnShard(false);
  }

  public forceEndRun(): void {
    if (this.mode === "playing") {
      this.finishRun(false);
    }
  }

  public returnToAttract(): void {
    this.mode = "attract";
    this.phase = "crossfire";
    this.elapsed = 0;
    this.gameoverIdleTimer = 0;
    this.timeScale = 1;
    this.shakeIntensity = 0;
    this.player = this.createFreshPlayer();
    this.seedAttractArena();
  }

  public drainEvents(): SoundEvent[] {
    if (this.pendingEvents.length === 0) return [];
    const copy = this.pendingEvents;
    this.pendingEvents = [];
    return copy;
  }

  public triggerOverdrive(): boolean {
    if (this.mode !== "playing" && this.mode !== "attract") return false;
    if (this.player.overdriveCharge < 100 || this.player.overdriveCooldown > 0) {
      return false;
    }

    this.player.overdriveCharge = 0;
    this.player.overdriveActiveTimer = OVERDRIVE_DURATION_SEC;
    this.player.overdriveCooldown = OVERDRIVE_COOLDOWN_SEC;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, OVERDRIVE_DURATION_SEC);
    this.timeScale = OVERDRIVE_TIME_SCALE;
    this.shakeIntensity = Math.max(this.shakeIntensity, 14);
    this.overdrivesUsed += 1;

    this.shockwaves.push({
      x: this.player.x,
      y: this.player.y,
      radius: this.player.radius,
      maxRadius: OVERDRIVE_BLAST_RADIUS,
      alpha: 1,
    });

    const blastSq = OVERDRIVE_BLAST_RADIUS * OVERDRIVE_BLAST_RADIUS;
    const phaseMultiplier = this.phase === "clutch" ? 2 : 1;
    let cleared = 0;

    this.hazards = this.hazards.filter((h) => {
      if (distSq(h.x, h.y, this.player.x, this.player.y) <= blastSq) {
        cleared += 1;
        this.spawnBurst(h.x, h.y, COLORS.skyBright, 12);
        return false;
      }
      return true;
    });

    this.lasers = this.lasers.filter((l) => {
      const dist =
        l.orientation === "horizontal"
          ? Math.abs(l.pos - this.player.y)
          : Math.abs(l.pos - this.player.x);
      if (dist <= OVERDRIVE_BLAST_RADIUS * 0.85) {
        cleared += 1;
        return false;
      }
      return true;
    });

    if (cleared > 0) {
      this.clutchSaves += cleared;
      const bonus = cleared * 150 * this.combo * phaseMultiplier;
      if (this.mode === "playing") {
        this.score += bonus;
      }
      this.addPopup(this.player.x, this.player.y - 34, "CLUTCH CLEAR +" + bonus + "!", COLORS.skyBright, 1.35);
    } else {
      this.addPopup(this.player.x, this.player.y - 34, "CLUTCH OVERDRIVE!", COLORS.skyCyan, 1.25);
    }

    this.spawnBurst(this.player.x, this.player.y, COLORS.skyCyan, 24);
    if (this.mode === "playing") {
      this.pendingEvents.push({ type: "overdrive", cleared });
    }
    return true;
  }

  public step(rawDt: number, input: InputState): void {
    const dt = clamp(rawDt, 0, 0.05);
    if (dt <= 0) return;

    if (this.mode === "gameover") {
      this.gameoverIdleTimer += dt;
      this.updateVisualFx(dt);
      if (this.config.kioskAutoReset && this.gameoverIdleTimer >= this.config.autoResetSeconds) {
        this.returnToAttract();
      }
      return;
    }

    if (this.mode === "attract") {
      this.stepAttract(dt);
      return;
    }

    this.elapsed += dt;
    const prevPhase = this.phase;
    this.phase = determinePhase(this.elapsed, this.config.roundDuration);
    if (this.phase !== prevPhase) {
      this.pendingEvents.push({ type: "phase", phase: this.phase });
      const label = this.phase === "clutch" ? "CLUTCH TIME - 2X SCORE!" : "PHASE 2 - CROSSFIRE";
      this.addPopup(ARENA_WIDTH / 2, ARENA_HEIGHT * 0.28, label, COLORS.goldApex, 1.45);
      this.shakeIntensity = Math.max(this.shakeIntensity, 8);
    }

    const timeRemaining = Math.max(0, this.config.roundDuration - this.elapsed);
    const wholeSecLeft = Math.ceil(timeRemaining);
    if (wholeSecLeft <= 5 && wholeSecLeft >= 1 && wholeSecLeft < this.lastCountdownTick) {
      this.lastCountdownTick = wholeSecLeft;
      this.pendingEvents.push({ type: "countdown", secondsLeft: wholeSecLeft });
    }

    if (this.elapsed >= this.config.roundDuration) {
      this.finishRun(true);
      return;
    }

    if (input.overdrivePressed) {
      this.triggerOverdrive();
    }

    if (this.player.overdriveActiveTimer > 0) {
      this.player.overdriveActiveTimer = Math.max(0, this.player.overdriveActiveTimer - dt);
      this.timeScale = this.player.overdriveActiveTimer > 0 ? OVERDRIVE_TIME_SCALE : 1;
    } else {
      this.timeScale = 1;
    }

    if (this.player.overdriveCooldown > 0) {
      this.player.overdriveCooldown = Math.max(0, this.player.overdriveCooldown - dt);
    }
    if (this.player.invulnTimer > 0) {
      this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);
    }

    this.player.overdriveCharge = clamp(
      this.player.overdriveCharge + OVERDRIVE_PASSIVE_CHARGE_PER_SEC * dt,
      0,
      100
    );

    if (this.combo > 1) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
        this.comboTimer = 0;
      }
    }

    const worldDt = dt * this.timeScale;
    this.updatePlayerMovement(dt, input);
    this.updateSpawners(worldDt);
    this.updateShards(worldDt, true);
    this.updateHazards(worldDt, true);
    this.updateLasers(worldDt, true);
    this.updateVisualFx(dt);
  }

  private stepAttract(dt: number): void {
    this.elapsed += dt;
    const aiInput = this.computeAutopilotInput();
    if (this.player.overdriveCharge >= 100 && this.hazards.length >= 6) {
      this.triggerOverdrive();
    }

    if (this.player.overdriveActiveTimer > 0) {
      this.player.overdriveActiveTimer = Math.max(0, this.player.overdriveActiveTimer - dt);
      this.timeScale = this.player.overdriveActiveTimer > 0 ? OVERDRIVE_TIME_SCALE : 1;
    } else {
      this.timeScale = 1;
    }
    if (this.player.overdriveCooldown > 0) {
      this.player.overdriveCooldown = Math.max(0, this.player.overdriveCooldown - dt);
    }
    this.player.overdriveCharge = clamp(
      this.player.overdriveCharge + OVERDRIVE_PASSIVE_CHARGE_PER_SEC * 2 * dt,
      0,
      100
    );

    const worldDt = dt * this.timeScale;
    this.updatePlayerMovement(dt, aiInput);
    this.updateSpawners(worldDt);
    this.updateShards(worldDt, false);
    this.updateHazards(worldDt, false);
    this.updateLasers(worldDt, false);
    this.updateVisualFx(dt);
  }

  private computeAutopilotInput(): InputState {
    const input = createEmptyInput();
    let targetX = ARENA_WIDTH / 2 + Math.cos(this.elapsed * 0.8) * 260;
    let targetY = ARENA_HEIGHT / 2 + Math.sin(this.elapsed * 1.1) * 160;

    let bestDist = Infinity;
    for (const s of this.shards) {
      const d = distSq(this.player.x, this.player.y, s.x, s.y);
      if (d < bestDist) {
        bestDist = d;
        targetX = s.x;
        targetY = s.y;
      }
    }

    let repelX = 0;
    let repelY = 0;
    for (const h of this.hazards) {
      const dx = this.player.x - h.x;
      const dy = this.player.y - h.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 180 * 180 && d2 > 1) {
        const inv = 22000 / d2;
        repelX += dx * inv;
        repelY += dy * inv;
      }
    }

    input.pointerActive = true;
    input.pointerX = clamp(targetX + repelX, ARENA_PADDING * 2, ARENA_WIDTH - ARENA_PADDING * 2);
    input.pointerY = clamp(targetY + repelY, ARENA_PADDING * 2, ARENA_HEIGHT - ARENA_PADDING * 2);
    return input;
  }

  private updatePlayerMovement(dt: number, input: InputState): void {
    let targetVx = 0;
    let targetVy = 0;

    const keyX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const keyY = (input.down ? 1 : 0) - (input.up ? 1 : 0);

    if (keyX !== 0 || keyY !== 0) {
      const len = Math.hypot(keyX, keyY);
      targetVx = (keyX / len) * PLAYER_MAX_SPEED;
      targetVy = (keyY / len) * PLAYER_MAX_SPEED;
    } else if (input.pointerActive) {
      const dx = input.pointerX - this.player.x;
      const dy = input.pointerY - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 4) {
        const speed = Math.min(PLAYER_MAX_SPEED * 1.15, dist * PLAYER_POINTER_GAIN);
        targetVx = (dx / dist) * speed;
        targetVy = (dy / dist) * speed;
      }
    }

    const lerp = clamp(dt * 18, 0, 1);
    this.player.vx += (targetVx - this.player.vx) * lerp;
    this.player.vy += (targetVy - this.player.vy) * lerp;

    this.player.x = clamp(
      this.player.x + this.player.vx * dt,
      ARENA_PADDING + this.player.radius,
      ARENA_WIDTH - ARENA_PADDING - this.player.radius
    );
    this.player.y = clamp(
      this.player.y + this.player.vy * dt,
      ARENA_PADDING + this.player.radius,
      ARENA_HEIGHT - ARENA_PADDING - this.player.radius
    );

    if (Math.hypot(this.player.vx, this.player.vy) > 25) {
      this.player.angle = Math.atan2(this.player.vy, this.player.vx);
    }

    this.player.trail.push({ x: this.player.x, y: this.player.y, alpha: 0.7 });
    if (this.player.trail.length > 14) this.player.trail.shift();
    for (const pt of this.player.trail) {
      pt.alpha = Math.max(0, pt.alpha - dt * 3.8);
    }
  }

  private updateSpawners(dt: number): void {
    const phase = this.mode === "attract" ? "crossfire" : this.phase;

    this.shardSpawnTimer -= dt;
    const shardInterval = phase === "clutch" ? 0.72 : phase === "crossfire" ? 0.92 : 1.1;
    const maxShards = phase === "clutch" ? 7 : 5;
    if (this.shardSpawnTimer <= 0 && this.shards.length < maxShards) {
      const isApex = phase !== "warmup" && this.rng.next() < (phase === "clutch" ? 0.28 : 0.16);
      this.spawnShard(isApex);
      this.shardSpawnTimer = shardInterval;
    }

    this.hazardSpawnTimer -= dt;
    const hazardInterval = phase === "clutch" ? 0.56 : phase === "crossfire" ? 0.84 : 1.25;
    const maxHazards = phase === "clutch" ? 15 : phase === "crossfire" ? 11 : 7;
    if (this.hazardSpawnTimer <= 0 && this.hazards.length < maxHazards) {
      this.spawnHazard(phase);
      this.hazardSpawnTimer = hazardInterval;
    }

    if (phase !== "warmup") {
      this.laserSpawnTimer -= dt;
      const laserInterval = phase === "clutch" ? 2.8 : 4.6;
      const maxLasers = phase === "clutch" ? 2 : 1;
      if (this.laserSpawnTimer <= 0 && this.lasers.length < maxLasers) {
        this.spawnLaser(phase);
        this.laserSpawnTimer = laserInterval;
      }
    }
  }

  public spawnShard(apex: boolean): ShardEntity {
    const margin = 90;
    let x = this.rng.range(margin, ARENA_WIDTH - margin);
    let y = this.rng.range(margin, ARENA_HEIGHT - margin);
    if (distSq(x, y, this.player.x, this.player.y) < 130 * 130) {
      x = ARENA_WIDTH - x;
      y = ARENA_HEIGHT - y;
    }

    const shard: ShardEntity = {
      id: this.nextEntityId++,
      kind: apex ? "apex" : "sky",
      x, y,
      vx: this.rng.range(-22, 22),
      vy: this.rng.range(-22, 22),
      radius: apex ? 15 : 13,
      value: apex ? 300 : 120,
      age: 0,
      maxAge: apex ? 6.5 : 8.5,
      pulse: this.rng.range(0, Math.PI * 2),
    };
    this.shards.push(shard);
    if (this.mode === "playing") this.shardsSpawned += 1;
    return shard;
  }

  public spawnHazard(phase: GamePhase): HazardOrb {
    const edge = this.rng.int(0, 3);
    let x = 0;
    let y = 0;
    if (edge === 0) {
      x = this.rng.range(60, ARENA_WIDTH - 60); y = -24;
    } else if (edge === 1) {
      x = ARENA_WIDTH + 24; y = this.rng.range(60, ARENA_HEIGHT - 60);
    } else if (edge === 2) {
      x = this.rng.range(60, ARENA_WIDTH - 60); y = ARENA_HEIGHT + 24;
    } else {
      x = -24; y = this.rng.range(60, ARENA_HEIGHT - 60);
    }

    const aimPlayer = this.rng.next() < (phase === "clutch" ? 0.65 : 0.45);
    const tx = aimPlayer ? this.player.x + this.rng.range(-130, 130) : this.rng.range(240, ARENA_WIDTH - 240);
    const ty = aimPlayer ? this.player.y + this.rng.range(-110, 110) : this.rng.range(160, ARENA_HEIGHT - 160);

    const angle = Math.atan2(ty - y, tx - x);
    const speed =
      phase === "clutch" ? this.rng.range(250, 355) :
      phase === "crossfire" ? this.rng.range(195, 285) :
      this.rng.range(145, 215);

    const orb: HazardOrb = {
      id: this.nextEntityId++,
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: this.rng.range(14, 21),
      age: 0,
      grazed: false,
      spin: this.rng.range(0, Math.PI * 2),
    };
    this.hazards.push(orb);
    return orb;
  }

  public spawnLaser(phase: GamePhase): LaserSweep {
    const orientation = this.rng.next() < 0.5 ? "horizontal" : "vertical";
    const pos =
      orientation === "horizontal"
        ? clamp(this.player.y + this.rng.range(-70, 70), 90, ARENA_HEIGHT - 90)
        : clamp(this.player.x + this.rng.range(-90, 90), 110, ARENA_WIDTH - 110);

    const laser: LaserSweep = {
      id: this.nextEntityId++,
      orientation, pos,
      thickness: phase === "clutch" ? 24 : 20,
      stage: "telegraph",
      timer: 0,
      telegraphDuration: phase === "clutch" ? 0.95 : 1.2,
      activeDuration: 0.45,
      fadeDuration: 0.25,
      grazed: false,
    };
    this.lasers.push(laser);
    if (this.mode === "playing") this.pendingEvents.push({ type: "laser_warn" });
    return laser;
  }

  private updateShards(dt: number, scoringEnabled: boolean): void {
    const pickupRadiusBonus = 8;
    const phaseMultiplier = this.phase === "clutch" ? 2 : 1;

    this.shards = this.shards.filter((s) => {
      s.age += dt;
      s.pulse += dt * 5;
      s.x = clamp(s.x + s.vx * dt, ARENA_PADDING + 24, ARENA_WIDTH - ARENA_PADDING - 24);
      s.y = clamp(s.y + s.vy * dt, ARENA_PADDING + 24, ARENA_HEIGHT - ARENA_PADDING - 24);
      if (s.age >= s.maxAge) return false;

      const hitDist = this.player.radius + s.radius + pickupRadiusBonus;
      if (distSq(this.player.x, this.player.y, s.x, s.y) <= hitDist * hitDist) {
        if (scoringEnabled) {
          this.shardsCollected += 1;
          this.combo = Math.min(COMBO_MAX, this.combo + 1);
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.comboTimer = COMBO_WINDOW_SEC;

          const gained = s.value * this.combo * phaseMultiplier;
          this.score += gained;
          const chargeGain = s.kind === "apex" ? OVERDRIVE_CHARGE_PER_APEX : OVERDRIVE_CHARGE_PER_SHARD;
          this.player.overdriveCharge = clamp(this.player.overdriveCharge + chargeGain, 0, 100);

          this.addPopup(
            s.x, s.y - 12,
            "+" + gained + " x" + this.combo,
            s.kind === "apex" ? COLORS.goldApex : COLORS.skyBright,
            s.kind === "apex" ? 1.25 : 1.0
          );
          this.pendingEvents.push({ type: "pickup", combo: this.combo, apex: s.kind === "apex" });
        }
        this.spawnBurst(s.x, s.y, s.kind === "apex" ? COLORS.goldApex : COLORS.skyCyan, 10);
        return false;
      }
      return true;
    });
  }

  private updateHazards(dt: number, damageEnabled: boolean): void {
    const phaseMultiplier = this.phase === "clutch" ? 2 : 1;

    this.hazards = this.hazards.filter((h) => {
      h.age += dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.spin += dt * 4.5;

      if (h.x < -80 || h.x > ARENA_WIDTH + 80 || h.y < -80 || h.y > ARENA_HEIGHT + 80) {
        return false;
      }

      const d2 = distSq(this.player.x, this.player.y, h.x, h.y);
      const hitDist = this.player.radius + h.radius - 3;

      if (d2 <= hitDist * hitDist) {
        if (damageEnabled && this.player.invulnTimer <= 0) {
          this.applyPlayerHit();
          this.spawnBurst(h.x, h.y, COLORS.coralHazard, 16);
          return false;
        }
        return true;
      }

      if (damageEnabled && !h.grazed && this.player.invulnTimer <= 0) {
        const grazeDist = hitDist + GRAZE_MARGIN;
        if (d2 <= grazeDist * grazeDist) {
          h.grazed = true;
          this.microDodges += 1;
          const grazePts = 75 * this.combo * phaseMultiplier;
          this.score += grazePts;
          this.player.overdriveCharge = clamp(this.player.overdriveCharge + OVERDRIVE_CHARGE_PER_GRAZE, 0, 100);
          this.addPopup(this.player.x, this.player.y - 24, "GRAZE +" + grazePts, COLORS.emeraldSuccess, 0.92);
          this.pendingEvents.push({ type: "graze" });
        }
      }

      return true;
    });
  }

  private updateLasers(dt: number, damageEnabled: boolean): void {
    const phaseMultiplier = this.phase === "clutch" ? 2 : 1;

    this.lasers = this.lasers.filter((l) => {
      l.timer += dt;

      if (l.stage === "telegraph" && l.timer >= l.telegraphDuration) {
        l.stage = "active";
        l.timer = 0;
        if (damageEnabled) {
          this.pendingEvents.push({ type: "laser_fire" });
          this.shakeIntensity = Math.max(this.shakeIntensity, 5);
        }
      } else if (l.stage === "active") {
        const dist =
          l.orientation === "horizontal"
            ? Math.abs(this.player.y - l.pos)
            : Math.abs(this.player.x - l.pos);
        const hitDist = l.thickness / 2 + this.player.radius - 3;

        if (damageEnabled && dist <= hitDist && this.player.invulnTimer <= 0) {
          this.applyPlayerHit();
        } else if (damageEnabled && !l.grazed && this.player.invulnTimer <= 0 && dist <= hitDist + GRAZE_MARGIN) {
          l.grazed = true;
          this.microDodges += 1;
          const grazePts = 100 * this.combo * phaseMultiplier;
          this.score += grazePts;
          this.player.overdriveCharge = clamp(this.player.overdriveCharge + OVERDRIVE_CHARGE_PER_GRAZE, 0, 100);
          this.addPopup(this.player.x, this.player.y - 26, "LASER DODGE +" + grazePts, COLORS.emeraldSuccess, 0.95);
          this.pendingEvents.push({ type: "graze" });
        }

        if (l.timer >= l.activeDuration) {
          l.stage = "fade";
          l.timer = 0;
        }
      } else if (l.stage === "fade" && l.timer >= l.fadeDuration) {
        return false;
      }

      return true;
    });
  }

  private applyPlayerHit(): void {
    this.player.shields = Math.max(0, this.player.shields - 1);
    this.player.invulnTimer = PLAYER_INVULN_DURATION;
    this.combo = 1;
    this.comboTimer = 0;
    this.shakeIntensity = Math.max(this.shakeIntensity, 16);

    this.spawnBurst(this.player.x, this.player.y, COLORS.coralHazard, 20);
    this.addPopup(
      this.player.x, this.player.y - 28,
      this.player.shields > 0 ? "SHIELD HIT!" : "HULL BREACH!",
      COLORS.coralHazard, 1.2
    );
    this.pendingEvents.push({ type: "hit", remainingShields: this.player.shields });

    if (this.player.shields <= 0) {
      this.finishRun(false);
    }
  }

  private finishRun(completedFullRound: boolean): void {
    this.mode = "gameover";
    this.timeScale = 1;
    this.gameoverIdleTimer = 0;

    if (completedFullRound) {
      const survivalBonus = 1000 + this.player.shields * 400;
      this.score += survivalBonus;
    }

    const accuracyPct =
      this.shardsSpawned > 0
        ? Math.min(100, Math.round((this.shardsCollected / this.shardsSpawned) * 100))
        : 0;

    this.lastRunStats = {
      score: Math.round(this.score),
      maxCombo: this.maxCombo,
      shardsCollected: this.shardsCollected,
      shardsSpawned: this.shardsSpawned,
      accuracyPct,
      clutchSaves: this.clutchSaves,
      microDodges: this.microDodges,
      overdrivesUsed: this.overdrivesUsed,
      survivalTime: Number(Math.min(this.elapsed, this.config.roundDuration).toFixed(1)),
      roundDuration: this.config.roundDuration,
      completedFullRound,
      rank: computeRankTier(this.score),
    };

    const isHighScore = this.score > this.highScoreThreshold;
    this.pendingEvents.push({ type: "gameover", isHighScore });
  }

  private updateVisualFx(dt: number): void {
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 36);

    this.shockwaves = this.shockwaves.filter((w) => {
      w.radius += dt * 760;
      w.alpha = Math.max(0, 1 - w.radius / w.maxRadius);
      return w.radius < w.maxRadius;
    });

    this.particles = this.particles.filter((p) => {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.alpha = Math.max(0, 1 - p.life / p.maxLife);
      return p.life < p.maxLife;
    });

    this.popups = this.popups.filter((pop) => {
      pop.life += dt;
      pop.y -= dt * 42;
      return pop.life < pop.maxLife;
    });
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    if (this.particles.length > 180) return;
    for (let i = 0; i < count; i++) {
      const angle = this.rng.range(0, Math.PI * 2);
      const speed = this.rng.range(60, 290);
      const maxLife = this.rng.range(0.25, 0.58);
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: this.rng.range(2.5, 5.5),
        color, alpha: 1, life: 0, maxLife,
      });
    }
  }

  private addPopup(x: number, y: number, text: string, color: string, scale = 1): void {
    if (this.popups.length > 24) this.popups.shift();
    this.popups.push({ id: this.nextEntityId++, x, y, text, color, scale, life: 0, maxLife: 0.9 });
  }

  public getSnapshot(): GameSnapshot {
    return {
      mode: this.mode,
      phase: this.phase,
      elapsed: this.elapsed,
      timeRemaining: Math.max(0, this.config.roundDuration - this.elapsed),
      roundDuration: this.config.roundDuration,
      score: Math.round(this.score),
      combo: this.combo,
      comboTimer: this.comboTimer,
      maxCombo: this.maxCombo,
      shardsCollected: this.shardsCollected,
      shardsSpawned: this.shardsSpawned,
      clutchSaves: this.clutchSaves,
      microDodges: this.microDodges,
      overdrivesUsed: this.overdrivesUsed,
      timeScale: this.timeScale,
      shakeIntensity: this.shakeIntensity,
      player: this.player,
      shards: this.shards,
      hazards: this.hazards,
      lasers: this.lasers,
      shockwaves: this.shockwaves,
      particles: this.particles,
      popups: this.popups,
      gameoverIdleTimer: this.gameoverIdleTimer,
      lastRunStats: this.lastRunStats,
    };
  }
}
