import type { GamePhase, SoundEvent } from "../engine/types.ts";

const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private beatTimer: number | null = null;
  private beatStep = 0;
  private beatPhase: GamePhase = "warmup";
  private playingBeat = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.stopBeat();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === "undefined") return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
  }

  public startBeat(phase: GamePhase): void {
    this.beatPhase = phase;
    if (this.muted || typeof window === "undefined") return;
    if (this.playingBeat) return;
    this.playingBeat = true;
    this.scheduleNextBeat();
  }

  public setBeatPhase(phase: GamePhase): void {
    this.beatPhase = phase;
  }

  public stopBeat(): void {
    this.playingBeat = false;
    if (this.beatTimer !== null && typeof window !== "undefined") {
      window.clearTimeout(this.beatTimer);
      this.beatTimer = null;
    }
  }

  private scheduleNextBeat(): void {
    if (!this.playingBeat || this.muted) return;
    const bpm = this.beatPhase === "clutch" ? 152 : this.beatPhase === "crossfire" ? 132 : 118;
    const stepMs = Math.round((60000 / bpm) / 2);
    this.playBeatPulse(this.beatStep);
    this.beatStep = (this.beatStep + 1) % 8;
    this.beatTimer = window.setTimeout(() => this.scheduleNextBeat(), stepMs);
  }

  private playBeatPulse(step: number): void {
    if (!this.ctx || this.muted || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    if (step % 2 === 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      const bassNotes = [55, 55, 65.41, 73.42];
      const freq = bassNotes[(step / 2) % bassNotes.length] ?? 55;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.09);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (this.beatPhase === "clutch") {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(0.015, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.045);
    }
  }

  public playEvents(events: readonly SoundEvent[]): void {
    if (this.muted || events.length === 0) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== "running") return;
    for (const ev of events) {
      this.playSingle(ev);
    }
  }

  private playSingle(ev: SoundEvent): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    switch (ev.type) {
      case "pickup": {
        const idx = Math.min(PENTATONIC_HZ.length - 1, Math.max(0, ev.combo - 1));
        const freq = PENTATONIC_HZ[idx] ?? 523.25;
        this.tone(freq, freq * (ev.apex ? 1.5 : 1.25), 0.12, ev.apex ? "triangle" : "sine", 0.11, now);
        if (ev.apex) this.tone(freq * 1.5, freq * 2, 0.14, "sine", 0.08, now + 0.05);
        break;
      }
      case "graze": {
        this.tone(920, 1480, 0.07, "sine", 0.06, now);
        break;
      }
      case "overdrive": {
        this.tone(180, 48, 0.38, "sawtooth", 0.18, now);
        this.tone(440, 1320, 0.28, "triangle", 0.11, now + 0.04);
        break;
      }
      case "hit": {
        this.tone(190, 52, 0.24, "sawtooth", 0.18, now);
        this.tone(110, 40, 0.28, "square", 0.1, now + 0.02);
        break;
      }
      case "laser_warn": {
        this.tone(740, 980, 0.09, "square", 0.05, now);
        break;
      }
      case "laser_fire": {
        this.tone(520, 140, 0.18, "sawtooth", 0.1, now);
        break;
      }
      case "phase": {
        this.setBeatPhase(ev.phase);
        this.tone(392, 587.33, 0.16, "triangle", 0.12, now);
        this.tone(587.33, 783.99, 0.22, "triangle", 0.12, now + 0.12);
        break;
      }
      case "countdown": {
        const pitch = ev.secondsLeft === 1 ? 1046.5 : 783.99;
        this.tone(pitch, pitch, 0.08, "sine", 0.09, now);
        break;
      }
      case "gameover": {
        this.stopBeat();
        if (ev.isHighScore) {
          this.tone(523.25, 523.25, 0.12, "triangle", 0.13, now);
          this.tone(659.25, 659.25, 0.12, "triangle", 0.13, now + 0.11);
          this.tone(783.99, 783.99, 0.14, "triangle", 0.13, now + 0.22);
          this.tone(1046.5, 1046.5, 0.3, "triangle", 0.15, now + 0.34);
        } else {
          this.tone(440, 330, 0.18, "triangle", 0.11, now);
          this.tone(330, 220, 0.28, "triangle", 0.11, now + 0.16);
        }
        break;
      }
    }
  }

  private tone(
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    startTime: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }
}
