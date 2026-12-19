export type GameMode = "attract" | "playing" | "gameover";
export type GamePhase = "warmup" | "crossfire" | "clutch";
export type RoundDuration = 45 | 60 | 90;
export type RankTier = "Bronze" | "Silver" | "Gold" | "Stratus" | "Cloud9 Legend";

export interface Vec2 {
  x: number;
  y: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  shields: number;
  maxShields: number;
  invulnTimer: number;
  overdriveCharge: number;
  overdriveActiveTimer: number;
  overdriveCooldown: number;
  trail: Array<{ x: number; y: number; alpha: number }>;
}

export type ShardKind = "sky" | "apex";

export interface ShardEntity {
  id: number;
  kind: ShardKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  value: number;
  age: number;
  maxAge: number;
  pulse: number;
}

export interface HazardOrb {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  age: number;
  grazed: boolean;
  spin: number;
}

export type LaserOrientation = "horizontal" | "vertical";
export type LaserStage = "telegraph" | "active" | "fade";

export interface LaserSweep {
  id: number;
  orientation: LaserOrientation;
  pos: number;
  thickness: number;
  stage: LaserStage;
  timer: number;
  telegraphDuration: number;
  activeDuration: number;
  fadeDuration: number;
  grazed: boolean;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface FloatingPopup {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  pointerActive: boolean;
  pointerX: number;
  pointerY: number;
  overdrivePressed: boolean;
}

export interface RunStats {
  score: number;
  maxCombo: number;
  shardsCollected: number;
  shardsSpawned: number;
  accuracyPct: number;
  clutchSaves: number;
  microDodges: number;
  overdrivesUsed: number;
  survivalTime: number;
  roundDuration: RoundDuration;
  completedFullRound: boolean;
  rank: RankTier;
}

export type SoundEvent =
  | { type: "pickup"; combo: number; apex: boolean }
  | { type: "graze" }
  | { type: "overdrive"; cleared: number }
  | { type: "hit"; remainingShields: number }
  | { type: "laser_warn" }
  | { type: "laser_fire" }
  | { type: "phase"; phase: GamePhase }
  | { type: "countdown"; secondsLeft: number }
  | { type: "gameover"; isHighScore: boolean };

export interface LeaderboardEntry {
  id: string;
  tag: string;
  score: number;
  rank: RankTier;
  maxCombo: number;
  clutchSaves: number;
  microDodges: number;
  accuracyPct: number;
  roundDuration: RoundDuration;
  timestamp: string;
}

export interface BoothConfig {
  roundDuration: RoundDuration;
  kioskAutoReset: boolean;
  autoResetSeconds: number;
}

export interface GameSnapshot {
  mode: GameMode;
  phase: GamePhase;
  elapsed: number;
  timeRemaining: number;
  roundDuration: RoundDuration;
  score: number;
  combo: number;
  comboTimer: number;
  maxCombo: number;
  shardsCollected: number;
  shardsSpawned: number;
  clutchSaves: number;
  microDodges: number;
  overdrivesUsed: number;
  timeScale: number;
  shakeIntensity: number;
  player: PlayerState;
  shards: ShardEntity[];
  hazards: HazardOrb[];
  lasers: LaserSweep[];
  shockwaves: ShockwaveRing[];
  particles: Particle[];
  popups: FloatingPopup[];
  gameoverIdleTimer: number;
  lastRunStats: RunStats | null;
}
