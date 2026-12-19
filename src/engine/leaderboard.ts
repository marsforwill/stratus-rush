import { computeRankTier } from "./constants.ts";
import type { LeaderboardEntry, RunStats } from "./types.ts";

export const LEADERBOARD_STORAGE_KEY = "stratus_rush_booth_leaderboard_v1";
export const BOOTH_STATS_STORAGE_KEY = "stratus_rush_booth_stats_v1";
export const BOOTH_BROADCAST_CHANNEL = "stratus-rush-booth-v1";
export const MAX_LEADERBOARD_ENTRIES = 10;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface BoothSessionStats {
  totalRuns: number;
  highestCombo: number;
  updatedAt: string;
}

export function sanitizeArcadeTag(raw: string): string {
  const cleaned = raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 3);
  return cleaned.length > 0 ? cleaned.padEnd(3, "X") : "C9X";
}

export function getSeededBoothLeaderboard(): LeaderboardEntry[] {
  const baseDate = "2026-12-19T10:00:00.000Z";
  return [
    { id: "seed-1", tag: "SKY", score: 18450, rank: computeRankTier(18450), maxCombo: 8, clutchSaves: 14, microDodges: 9, accuracyPct: 91, roundDuration: 60, timestamp: baseDate },
    { id: "seed-2", tag: "JET", score: 14900, rank: computeRankTier(14900), maxCombo: 7, clutchSaves: 11, microDodges: 7, accuracyPct: 86, roundDuration: 60, timestamp: baseDate },
    { id: "seed-3", tag: "ACE", score: 11250, rank: computeRankTier(11250), maxCombo: 6, clutchSaves: 8, microDodges: 6, accuracyPct: 82, roundDuration: 60, timestamp: baseDate },
    { id: "seed-4", tag: "NVO", score: 8900, rank: computeRankTier(8900), maxCombo: 5, clutchSaves: 6, microDodges: 4, accuracyPct: 77, roundDuration: 60, timestamp: baseDate },
    { id: "seed-5", tag: "CLD", score: 6400, rank: computeRankTier(6400), maxCombo: 4, clutchSaves: 4, microDodges: 3, accuracyPct: 72, roundDuration: 60, timestamp: baseDate },
  ];
}

export function sortLeaderboard(entries: readonly LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.maxCombo !== a.maxCombo) return b.maxCombo - a.maxCombo;
    if (b.clutchSaves !== a.clutchSaves) return b.clutchSaves - a.clutchSaves;
    return a.timestamp.localeCompare(b.timestamp);
  });
}

export function createEntryFromRun(
  tag: string,
  stats: RunStats,
  nowIso = new Date().toISOString(),
  id = "run-" + Date.now() + "-" + Math.floor(Math.random() * 10000)
): LeaderboardEntry {
  return {
    id,
    tag: sanitizeArcadeTag(tag),
    score: Math.max(0, Math.round(stats.score)),
    rank: computeRankTier(stats.score),
    maxCombo: stats.maxCombo,
    clutchSaves: stats.clutchSaves,
    microDodges: stats.microDodges,
    accuracyPct: stats.accuracyPct,
    roundDuration: stats.roundDuration,
    timestamp: nowIso,
  };
}

export function insertLeaderboardEntry(
  entries: readonly LeaderboardEntry[],
  newEntry: LeaderboardEntry,
  maxEntries = MAX_LEADERBOARD_ENTRIES
): { entries: LeaderboardEntry[]; placement: number | null } {
  const sorted = sortLeaderboard([...entries, newEntry]).slice(0, maxEntries);
  const index = sorted.findIndex((e) => e.id === newEntry.id);
  return { entries: sorted, placement: index === -1 ? null : index + 1 };
}

export function loadLeaderboard(storage: StorageLike | null): LeaderboardEntry[] {
  if (!storage) return getSeededBoothLeaderboard();
  try {
    const raw = storage.getItem(LEADERBOARD_STORAGE_KEY);
    if (!raw) {
      const seeded = getSeededBoothLeaderboard();
      storage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return getSeededBoothLeaderboard();
    return sortLeaderboard(parsed as LeaderboardEntry[]).slice(0, MAX_LEADERBOARD_ENTRIES);
  } catch {
    return getSeededBoothLeaderboard();
  }
}

export function saveLeaderboard(
  storage: StorageLike | null,
  entries: readonly LeaderboardEntry[]
): LeaderboardEntry[] {
  const normalized = sortLeaderboard(entries).slice(0, MAX_LEADERBOARD_ENTRIES);
  if (storage) {
    try {
      storage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore quota errors in restricted kiosk modes
    }
  }
  return normalized;
}

export function resetLeaderboard(
  storage: StorageLike | null,
  withSeeds = false
): LeaderboardEntry[] {
  const next = withSeeds ? getSeededBoothLeaderboard() : [];
  saveLeaderboard(storage, next);
  return next;
}

export function loadBoothSessionStats(storage: StorageLike | null): BoothSessionStats {
  const fallback: BoothSessionStats = {
    totalRuns: 5,
    highestCombo: 8,
    updatedAt: new Date().toISOString(),
  };
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(BOOTH_STATS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<BoothSessionStats>;
    return {
      totalRuns: typeof parsed.totalRuns === "number" ? parsed.totalRuns : 0,
      highestCombo: typeof parsed.highestCombo === "number" ? parsed.highestCombo : 1,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : fallback.updatedAt,
    };
  } catch {
    return fallback;
  }
}

export function recordBoothRunStat(
  storage: StorageLike | null,
  stats: RunStats,
  nowIso = new Date().toISOString()
): BoothSessionStats {
  const current = loadBoothSessionStats(storage);
  const updated: BoothSessionStats = {
    totalRuns: current.totalRuns + 1,
    highestCombo: Math.max(current.highestCombo, stats.maxCombo),
    updatedAt: nowIso,
  };
  if (storage) {
    try {
      storage.setItem(BOOTH_STATS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
  }
  return updated;
}

export function exportLeaderboardCsv(entries: readonly LeaderboardEntry[]): string {
  const header = [
    "Placement", "Tag", "Score", "Rank", "MaxCombo",
    "ClutchSaves", "MicroDodges", "AccuracyPct", "RoundDurationSec", "Timestamp",
  ].join(",");
  const sorted = sortLeaderboard(entries);
  const rows = sorted.map((e, i) =>
    [
      i + 1,
      e.tag,
      e.score,
      '"' + e.rank + '"',
      "x" + e.maxCombo,
      e.clutchSaves,
      e.microDodges,
      e.accuracyPct + "%",
      e.roundDuration,
      e.timestamp,
    ].join(",")
  );
  return [header, ...rows].join("\n");
}
