import type { BoothConfig, RankTier } from "./types.ts";

export const ARENA_WIDTH = 1280;
export const ARENA_HEIGHT = 720;
export const ARENA_PADDING = 36;

export const COLORS = {
  bgDeep: "#060B18",
  bgGrid: "rgba(0, 174, 239, 0.11)",
  skyCyan: "#00AEEF",
  skyBright: "#6CE5FF",
  electricWhite: "#F4FBFF",
  coralHazard: "#FF4D6D",
  coralGlow: "rgba(255, 77, 109, 0.35)",
  goldApex: "#FFD166",
  emeraldSuccess: "#2EE59D",
  clutchPurple: "#9B6BFF",
} as const;

export const PLAYER_RADIUS = 16;
export const PLAYER_MAX_SPEED = 560;
export const PLAYER_POINTER_GAIN = 11.5;
export const PLAYER_MAX_SHIELDS = 3;
export const PLAYER_INVULN_DURATION = 1.35;

export const COMBO_MAX = 8;
export const COMBO_WINDOW_SEC = 4.2;

export const OVERDRIVE_INITIAL_CHARGE = 50;
export const OVERDRIVE_CHARGE_PER_SHARD = 14;
export const OVERDRIVE_CHARGE_PER_APEX = 24;
export const OVERDRIVE_CHARGE_PER_GRAZE = 10;
export const OVERDRIVE_PASSIVE_CHARGE_PER_SEC = 3.5;
export const OVERDRIVE_DURATION_SEC = 1.65;
export const OVERDRIVE_COOLDOWN_SEC = 2.0;
export const OVERDRIVE_BLAST_RADIUS = 340;
export const OVERDRIVE_TIME_SCALE = 0.32;

export const GRAZE_MARGIN = 34;

export const DEFAULT_BOOTH_CONFIG: BoothConfig = {
  roundDuration: 60,
  kioskAutoReset: true,
  autoResetSeconds: 25,
};

export function computeRankTier(score: number): RankTier {
  if (score >= 22000) return "Cloud9 Legend";
  if (score >= 14500) return "Stratus";
  if (score >= 8500) return "Gold";
  if (score >= 4000) return "Silver";
  return "Bronze";
}
