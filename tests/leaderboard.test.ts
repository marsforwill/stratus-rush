import { describe, expect, it } from "vitest";
import { computeRankTier } from "../src/engine/constants.ts";
import {
  createEntryFromRun,
  exportLeaderboardCsv,
  insertLeaderboardEntry,
  loadBoothSessionStats,
  loadLeaderboard,
  recordBoothRunStat,
  resetLeaderboard,
  sanitizeArcadeTag,
  saveLeaderboard,
  sortLeaderboard,
  type StorageLike,
} from "../src/engine/leaderboard.ts";
import type { LeaderboardEntry, RunStats } from "../src/engine/types.ts";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => { map.set(k, v); },
    removeItem: (k) => { map.delete(k); },
  };
}

const sampleRun: RunStats = {
  score: 16250,
  maxCombo: 7,
  shardsCollected: 28,
  shardsSpawned: 32,
  accuracyPct: 88,
  clutchSaves: 9,
  microDodges: 6,
  overdrivesUsed: 3,
  survivalTime: 60,
  roundDuration: 60,
  completedFullRound: true,
  rank: computeRankTier(16250),
};

describe("Booth Leaderboard & persistence", () => {
  it("sanitizes 3-letter arcade tags cleanly", () => {
    expect(sanitizeArcadeTag("c9!")).toBe("C9X");
    expect(sanitizeArcadeTag("   ")).toBe("C9X");
    expect(sanitizeArcadeTag("cloud9")).toBe("CLO");
    expect(sanitizeArcadeTag("sky")).toBe("SKY");
  });

  it("computes accurate rank tiers across thresholds", () => {
    expect(computeRankTier(1500)).toBe("Bronze");
    expect(computeRankTier(4200)).toBe("Silver");
    expect(computeRankTier(9000)).toBe("Gold");
    expect(computeRankTier(15000)).toBe("Stratus");
    expect(computeRankTier(23000)).toBe("Cloud9 Legend");
  });

  it("sorts by score, then maxCombo, then clutchSaves, and clamps to top 10", () => {
    const entries: LeaderboardEntry[] = Array.from({ length: 10 }, (_, idx) =>
      createEntryFromRun("P" + idx, { ...sampleRun, score: 5000 + idx * 1000 }, "2026-12-19T12:00:00Z", "e-" + idx)
    );
    const topEntry = createEntryFromRun("MRS", { ...sampleRun, score: 25000 }, "2026-12-19T12:01:00Z", "hero");
    const res = insertLeaderboardEntry(entries, topEntry);
    expect(res.entries.length).toBe(10);
    expect(res.placement).toBe(1);
    expect(res.entries[0]?.tag).toBe("MRS");

    // Tie-breaker test
    const a = createEntryFromRun("AAA", { ...sampleRun, score: 10000, maxCombo: 4 }, "2026-12-19T12:00:00Z", "a");
    const b = createEntryFromRun("BBB", { ...sampleRun, score: 10000, maxCombo: 7 }, "2026-12-19T12:05:00Z", "b");
    const sorted = sortLeaderboard([a, b]);
    expect(sorted[0]?.tag).toBe("BBB");
  });

  it("persists to storage, supports clear/reset, tracks booth stats, and exports CSV", () => {
    const storage = createMemoryStorage();
    const initial = loadLeaderboard(storage);
    expect(initial.length).toBe(5);

    const entry = createEntryFromRun("M99", sampleRun, "2026-12-19T15:00:00.000Z", "id-99");
    const { entries } = insertLeaderboardEntry(initial, entry);
    saveLeaderboard(storage, entries);
    expect(loadLeaderboard(storage).some((e) => e.tag === "M99")).toBe(true);

    const csv = exportLeaderboardCsv(entries);
    expect(csv.split("\n")[0]).toContain("Placement,Tag,Score,Rank");
    expect(csv).toContain("M99,16250");

    const cleared = resetLeaderboard(storage, false);
    expect(cleared.length).toBe(0);
    expect(loadLeaderboard(storage).length).toBe(0);

    const beforeStats = loadBoothSessionStats(storage);
    const afterStats = recordBoothRunStat(storage, { ...sampleRun, maxCombo: 8 });
    expect(afterStats.totalRuns).toBe(beforeStats.totalRuns + 1);
    expect(afterStats.highestCombo).toBe(8);
  });
});
