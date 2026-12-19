import { ARENA_HEIGHT, ARENA_PADDING, ARENA_WIDTH, COLORS } from "../engine/constants.ts";
import type { GameSnapshot } from "../engine/types.ts";

export function renderArena(ctx: CanvasRenderingContext2D, snap: GameSnapshot, nowMs: number): void {
  ctx.save();

  // Subtle screen shake on impact / overdrive
  if (snap.shakeIntensity > 0.2) {
    const sx = (Math.sin(nowMs * 0.09) * snap.shakeIntensity) * 0.65;
    const sy = (Math.cos(nowMs * 0.11) * snap.shakeIntensity) * 0.65;
    ctx.translate(sx, sy);
  }

  // Deep midnight navy background with subtle atmospheric sky-cyan radial glow
  const bgGrad = ctx.createRadialGradient(
    ARENA_WIDTH * 0.5, ARENA_HEIGHT * 0.48, 40,
    ARENA_WIDTH * 0.5, ARENA_HEIGHT * 0.5, ARENA_WIDTH * 0.72
  );
  if (snap.phase === "clutch" && snap.mode === "playing") {
    bgGrad.addColorStop(0, "#102145");
    bgGrad.addColorStop(0.6, "#081228");
    bgGrad.addColorStop(1, "#040814");
  } else {
    bgGrad.addColorStop(0, "#0C1B36");
    bgGrad.addColorStop(0.58, "#071022");
    bgGrad.addColorStop(1, COLORS.bgDeep);
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(-30, -30, ARENA_WIDTH + 60, ARENA_HEIGHT + 60);

  // Animated esports grid
  const gridStep = 64;
  const drift = (nowMs * 0.025) % gridStep;
  ctx.strokeStyle = snap.phase === "clutch" && snap.mode === "playing"
    ? "rgba(0, 174, 239, 0.18)"
    : COLORS.bgGrid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = drift; x < ARENA_WIDTH; x += gridStep) {
    ctx.moveTo(x, ARENA_PADDING);
    ctx.lineTo(x, ARENA_HEIGHT - ARENA_PADDING);
  }
  for (let y = drift; y < ARENA_HEIGHT; y += gridStep) {
    ctx.moveTo(ARENA_PADDING, y);
    ctx.lineTo(ARENA_WIDTH - ARENA_PADDING, y);
  }
  ctx.stroke();

  // Arena frame with glowing corners
  const borderColor = snap.player.overdriveActiveTimer > 0
    ? COLORS.skyBright
    : snap.phase === "clutch" && snap.mode === "playing"
      ? COLORS.goldApex
      : COLORS.skyCyan;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = snap.phase === "clutch" && snap.mode === "playing" ? 3 : 2;
  ctx.globalAlpha = 0.65;
  ctx.strokeRect(
    ARENA_PADDING,
    ARENA_PADDING,
    ARENA_WIDTH - ARENA_PADDING * 2,
    ARENA_HEIGHT - ARENA_PADDING * 2
  );
  ctx.globalAlpha = 1;

  // Overdrive time-dilation tint
  if (snap.player.overdriveActiveTimer > 0) {
    ctx.fillStyle = "rgba(0, 174, 239, 0.09)";
    ctx.fillRect(ARENA_PADDING, ARENA_PADDING, ARENA_WIDTH - ARENA_PADDING * 2, ARENA_HEIGHT - ARENA_PADDING * 2);
  }

  // Shockwaves
  for (const wave of snap.shockwaves) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
    ctx.strokeStyle = COLORS.skyBright;
    ctx.lineWidth = 6 * wave.alpha + 2;
    ctx.globalAlpha = wave.alpha * 0.9;
    ctx.stroke();
    ctx.restore();
  }

  // Telegraphed & active laser sweeps
  for (const l of snap.lasers) {
    ctx.save();
    if (l.stage === "telegraph") {
      const ratio = l.timer / l.telegraphDuration;
      const pulse = 0.35 + 0.55 * Math.abs(Math.sin(nowMs * 0.025));
      ctx.strokeStyle = COLORS.coralHazard;
      ctx.globalAlpha = pulse;
      ctx.lineWidth = 2 + ratio * 3;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      if (l.orientation === "horizontal") {
        ctx.moveTo(ARENA_PADDING, l.pos);
        ctx.lineTo(ARENA_WIDTH - ARENA_PADDING, l.pos);
      } else {
        ctx.moveTo(l.pos, ARENA_PADDING);
        ctx.lineTo(l.pos, ARENA_HEIGHT - ARENA_PADDING);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const alpha = l.stage === "fade" ? Math.max(0, 1 - l.timer / l.fadeDuration) : 1;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = COLORS.coralGlow;
      if (l.orientation === "horizontal") {
        ctx.fillRect(ARENA_PADDING, l.pos - l.thickness, ARENA_WIDTH - ARENA_PADDING * 2, l.thickness * 2);
        ctx.fillStyle = COLORS.coralHazard;
        ctx.fillRect(ARENA_PADDING, l.pos - l.thickness * 0.48, ARENA_WIDTH - ARENA_PADDING * 2, l.thickness * 0.96);
        ctx.fillStyle = COLORS.electricWhite;
        ctx.fillRect(ARENA_PADDING, l.pos - 3, ARENA_WIDTH - ARENA_PADDING * 2, 6);
      } else {
        ctx.fillRect(l.pos - l.thickness, ARENA_PADDING, l.thickness * 2, ARENA_HEIGHT - ARENA_PADDING * 2);
        ctx.fillStyle = COLORS.coralHazard;
        ctx.fillRect(l.pos - l.thickness * 0.48, ARENA_PADDING, l.thickness * 0.96, ARENA_HEIGHT - ARENA_PADDING * 2);
        ctx.fillStyle = COLORS.electricWhite;
        ctx.fillRect(l.pos - 3, ARENA_PADDING, 6, ARENA_HEIGHT - ARENA_PADDING * 2);
      }
    }
    ctx.restore();
  }

  // Collectible Sky Shards & Gold Apex Shards
  for (const s of snap.shards) {
    const bob = 1 + Math.sin(s.pulse) * 0.14;
    const r = s.radius * bob;
    const primary = s.kind === "apex" ? COLORS.goldApex : COLORS.skyCyan;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.age * 2.2);
    ctx.shadowColor = primary;
    ctx.shadowBlur = 18;
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.25);
    ctx.lineTo(r * 0.9, 0);
    ctx.lineTo(0, r * 1.25);
    ctx.lineTo(-r * 0.9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.electricWhite;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Storm Hazard Orbs
  for (const h of snap.hazards) {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.spin);
    ctx.shadowColor = COLORS.coralHazard;
    ctx.shadowBlur = 16;
    ctx.strokeStyle = COLORS.coralHazard;
    ctx.lineWidth = 2.5;
    ctx.fillStyle = "rgba(255, 77, 109, 0.25)";
    ctx.beginPath();
    const spikes = 6;
    for (let i = 0; i < spikes * 2; i++) {
      const rad = i % 2 === 0 ? h.radius * 1.15 : h.radius * 0.68;
      const ang = (i * Math.PI) / spikes;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#FFCBD5";
    ctx.beginPath();
    ctx.arc(0, 0, h.radius * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Player Stratus Core trail
  const p = snap.player;
  for (let i = 0; i < p.trail.length; i++) {
    const pt = p.trail[i]!;
    const frac = (i + 1) / p.trail.length;
    ctx.save();
    ctx.globalAlpha = pt.alpha * frac * 0.55;
    ctx.fillStyle = p.overdriveActiveTimer > 0 ? COLORS.electricWhite : COLORS.skyCyan;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, p.radius * frac * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Player Stratus Core Striker
  const blinkHidden = p.invulnTimer > 0 && Math.floor(nowMs / 70) % 2 === 0 && p.overdriveActiveTimer <= 0;
  if (!blinkHidden) {
    ctx.save();
    ctx.translate(p.x, p.y);

    // Ready Overdrive halo
    if (p.overdriveCharge >= 100) {
      ctx.strokeStyle = COLORS.skyBright;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(nowMs * 0.012);
      ctx.beginPath();
      ctx.arc(0, 0, p.radius + 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Shield arc segments
    for (let s = 0; s < p.shields; s++) {
      const startAng = -Math.PI / 2 + s * ((Math.PI * 2) / p.maxShields) + 0.14;
      const endAng = startAng + ((Math.PI * 2) / p.maxShields) - 0.28;
      ctx.strokeStyle = COLORS.skyCyan;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius + 6, startAng, endAng);
      ctx.stroke();
    }

    ctx.rotate(p.angle);
    ctx.shadowColor = COLORS.skyCyan;
    ctx.shadowBlur = 20;
    ctx.fillStyle = COLORS.electricWhite;
    ctx.beginPath();
    ctx.moveTo(p.radius * 1.35, 0);
    ctx.lineTo(-p.radius * 0.9, -p.radius * 0.92);
    ctx.lineTo(-p.radius * 0.42, 0);
    ctx.lineTo(-p.radius * 0.9, p.radius * 0.92);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = COLORS.skyCyan;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Particles
  for (const pt of snap.particles) {
    ctx.save();
    ctx.globalAlpha = pt.alpha;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Floating score popups
  for (const pop of snap.popups) {
    const alpha = Math.max(0, 1 - pop.life / pop.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = "800 " + Math.round(18 * pop.scale) + "px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#040814";
    ctx.fillText(pop.text, pop.x + 1.5, pop.y + 1.5);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }

  // Minimal Esports HUD during active play
  if (snap.mode === "playing") {
    renderPlayingHud(ctx, snap, nowMs);
  }

  ctx.restore();
}

function renderPlayingHud(ctx: CanvasRenderingContext2D, snap: GameSnapshot, nowMs: number): void {
  ctx.save();

  // Top-left Score + Combo pill
  ctx.fillStyle = "rgba(6, 11, 24, 0.78)";
  roundRect(ctx, 48, 48, 250, 74, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(0, 174, 239, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = "#8AB8D6";
  ctx.font = "700 12px Inter, system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("SCORE", 66, 70);

  ctx.fillStyle = COLORS.electricWhite;
  ctx.font = "900 30px Inter, system-ui, sans-serif";
  ctx.fillText(snap.score.toLocaleString(), 66, 106);

  // Combo badge
  const comboColor = snap.combo >= 6 ? COLORS.goldApex : snap.combo >= 3 ? COLORS.skyBright : COLORS.skyCyan;
  ctx.fillStyle = comboColor;
  ctx.font = "900 24px Inter, system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("x" + snap.combo, 282, 92);
  if (snap.combo > 1) {
    const ratio = Math.max(0, snap.comboTimer / 4.2);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(218, 102, 64, 5);
    ctx.fillStyle = comboColor;
    ctx.fillRect(218, 102, 64 * ratio, 5);
  }

  // Top-center Timer & Phase pill
  const timerText = snap.timeRemaining.toFixed(1) + "s";
  const phaseLabel =
    snap.phase === "clutch" ? "CLUTCH TIME • 2X" :
    snap.phase === "crossfire" ? "PHASE 2 • CROSSFIRE" :
    "PHASE 1 • WARMUP";
  ctx.fillStyle = "rgba(6, 11, 24, 0.82)";
  roundRect(ctx, ARENA_WIDTH / 2 - 122, 48, 244, 74, 14);
  ctx.fill();
  ctx.strokeStyle = snap.phase === "clutch" ? COLORS.goldApex : "rgba(0, 174, 239, 0.45)";
  ctx.lineWidth = snap.phase === "clutch" ? 2 : 1.5;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = snap.phase === "clutch" ? COLORS.goldApex : COLORS.skyBright;
  ctx.font = "800 11px Inter, system-ui, sans-serif";
  ctx.fillText(phaseLabel, ARENA_WIDTH / 2, 70);

  ctx.fillStyle = snap.timeRemaining <= 5 ? COLORS.coralHazard : COLORS.electricWhite;
  ctx.font = "900 32px Inter, system-ui, sans-serif";
  ctx.fillText(timerText, ARENA_WIDTH / 2, 107);

  // Top-right Shields + Overdrive Bar
  ctx.fillStyle = "rgba(6, 11, 24, 0.78)";
  roundRect(ctx, ARENA_WIDTH - 318, 48, 270, 74, 14);
  ctx.fill();
  ctx.strokeStyle = snap.player.overdriveCharge >= 100 ? COLORS.skyBright : "rgba(0, 174, 239, 0.45)";
  ctx.lineWidth = snap.player.overdriveCharge >= 100 ? 2 : 1.5;
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#8AB8D6";
  ctx.font = "700 11px Inter, system-ui, sans-serif";
  ctx.fillText("SHIELDS", ARENA_WIDTH - 300, 69);

  for (let i = 0; i < snap.player.maxShields; i++) {
    const filled = i < snap.player.shields;
    ctx.fillStyle = filled ? COLORS.skyCyan : "rgba(255,255,255,0.14)";
    roundRect(ctx, ARENA_WIDTH - 236 + i * 28, 58, 22, 12, 4);
    ctx.fill();
  }

  const ready = snap.player.overdriveCharge >= 100;
  const odLabel = ready ? "OVERDRIVE READY [SPACE]" : "CLUTCH OVERDRIVE";
  ctx.fillStyle = ready && Math.floor(nowMs / 260) % 2 === 0 ? COLORS.skyBright : "#C8E8FF";
  ctx.font = "800 11px Inter, system-ui, sans-serif";
  ctx.fillText(odLabel, ARENA_WIDTH - 300, 94);

  ctx.fillStyle = "rgba(255,255,255,0.12)";
  roundRect(ctx, ARENA_WIDTH - 300, 101, 234, 11, 5);
  ctx.fill();

  ctx.fillStyle = ready ? COLORS.skyBright : COLORS.skyCyan;
  roundRect(ctx, ARENA_WIDTH - 300, 101, 234 * (snap.player.overdriveCharge / 100), 11, 5);
  ctx.fill();

  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
