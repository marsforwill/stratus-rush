import { COLORS } from "../engine/constants.ts";
import { sanitizeArcadeTag } from "../engine/leaderboard.ts";
import type { RunStats } from "../engine/types.ts";

export function renderScoreCardDataUrl(tag: string, stats: RunStats, placement: number | null): string {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const grad = ctx.createLinearGradient(0, 0, 960, 540);
  grad.addColorStop(0, "#050A18");
  grad.addColorStop(0.55, "#0B1B3A");
  grad.addColorStop(1, "#040814");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 960, 540);

  ctx.strokeStyle = COLORS.skyCyan;
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 912, 492);

  ctx.fillStyle = COLORS.skyCyan;
  ctx.font = "800 18px Inter, system-ui, sans-serif";
  ctx.fillText("STRATUS RUSH  •  ESPORTS BOOTH EDITION", 56, 76);

  ctx.fillStyle = COLORS.electricWhite;
  ctx.font = "900 52px Inter, system-ui, sans-serif";
  ctx.fillText("PILOT " + sanitizeArcadeTag(tag), 56, 146);

  ctx.fillStyle = COLORS.goldApex;
  ctx.font = "900 28px Inter, system-ui, sans-serif";
  const badgeText = stats.rank.toUpperCase() + (placement ? "  •  BOOTH #" + placement : "");
  ctx.fillText(badgeText, 56, 192);

  ctx.fillStyle = COLORS.skyBright;
  ctx.font = "900 84px Inter, system-ui, sans-serif";
  ctx.fillText(stats.score.toLocaleString(), 56, 296);

  ctx.fillStyle = "#8AB8D6";
  ctx.font = "700 16px Inter, system-ui, sans-serif";
  ctx.fillText("FINAL SCORE (" + stats.roundDuration + "S MODE)", 56, 326);

  const metrics: Array<[string, string]> = [
    ["MAX COMBO", "x" + stats.maxCombo],
    ["CLUTCH SAVES", String(stats.clutchSaves)],
    ["MICRO-DODGES", String(stats.microDodges)],
    ["ACCURACY", stats.accuracyPct + "%"],
  ];

  metrics.forEach(([label, val], idx) => {
    const bx = 56 + idx * 218;
    ctx.fillStyle = "rgba(0, 174, 239, 0.12)";
    ctx.fillRect(bx, 372, 196, 92);
    ctx.strokeStyle = "rgba(0, 174, 239, 0.4)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, 372, 196, 92);
    ctx.fillStyle = "#8AB8D6";
    ctx.font = "700 13px Inter, system-ui, sans-serif";
    ctx.fillText(label, bx + 16, 402);
    ctx.fillStyle = COLORS.electricWhite;
    ctx.font = "900 32px Inter, system-ui, sans-serif";
    ctx.fillText(val, bx + 16, 444);
  });

  ctx.fillStyle = "#6F94B4";
  ctx.font = "600 14px Inter, system-ui, sans-serif";
  ctx.fillText("Cloud9 x JetBrains: Sky's The Limit 2026  •  Original Booth Mini-Game", 56, 498);

  return canvas.toDataURL("image/png");
}
