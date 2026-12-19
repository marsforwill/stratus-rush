import { useEffect, useState } from "react";
import {
  BOOTH_BROADCAST_CHANNEL,
  loadBoothSessionStats,
  loadLeaderboard,
  type BoothSessionStats,
} from "../engine/leaderboard.ts";
import type { LeaderboardEntry } from "../engine/types.ts";

export function LeaderboardDisplay() {
  const [entries, setEntries] = useState<LeaderboardEntry[]>(() =>
    loadLeaderboard(window.localStorage)
  );
  const [stats, setStats] = useState<BoothSessionStats>(() =>
    loadBoothSessionStats(window.localStorage)
  );

  useEffect(() => {
    const refresh = () => {
      setEntries(loadLeaderboard(window.localStorage));
      setStats(loadBoothSessionStats(window.localStorage));
    };

    const onStorage = () => refresh();
    window.addEventListener("storage", onStorage);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(BOOTH_BROADCAST_CHANNEL);
      channel.onmessage = () => refresh();
    }

    const poll = window.setInterval(refresh, 3000);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.clearInterval(poll);
      channel?.close();
    };
  }, []);

  return (
    <div className="second-monitor">
      <header className="sm-header">
        <div>
          <div className="eyebrow">STRATUS RUSH • LIVE BOOTH LEADERBOARD (OFFLINE SYNC)</div>
          <h1 className="title-xl" style={{ marginBottom: 0 }}>TOP 10 PILOTS</h1>
        </div>
        <div className="sm-metrics">
          <div className="sm-metric">
            <label>BOOTH RUNS TODAY</label>
            <strong>{stats.totalRuns}</strong>
          </div>
          <div className="sm-metric">
            <label>BEST COMBO</label>
            <strong>x{stats.highestCombo}</strong>
          </div>
          <div className="sm-metric">
            <label>STATUS</label>
            <strong style={{ color: "var(--emerald)" }}>LIVE</strong>
          </div>
        </div>
      </header>

      <div className="sm-table">
        {entries.length === 0 ? (
          <div className="hero-card" style={{ textAlign: "center", padding: 48 }}>
            <h2>NO SCORES RECORDED YET</h2>
            <p className="subtitle" style={{ marginTop: 10 }}>Step up to the booth kiosk and set the first record!</p>
          </div>
        ) : (
          entries.slice(0, 10).map((e, i) => (
            <div key={e.id} className={"sm-row" + (i === 0 ? " top1" : "")}>
              <span className="lb-rank">#{i + 1}</span>
              <span className="lb-tag">{e.tag}</span>
              <span style={{ color: i === 0 ? "var(--gold)" : "var(--muted)", fontSize: 15, fontWeight: 800 }}>
                {e.rank.toUpperCase()}
              </span>
              <span className="lb-meta">MAX x{e.maxCombo}</span>
              <span className="lb-meta">{e.clutchSaves} SAVES</span>
              <span className="lb-score" style={{ textAlign: "right", fontSize: 26 }}>
                {e.score.toLocaleString()}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
