import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./ui/styles.css";
import { App } from "./ui/App.tsx";
import { LeaderboardDisplay } from "./ui/LeaderboardDisplay.tsx";

const params = new URLSearchParams(window.location.search);
const isSecondMonitor = params.get("view") === "leaderboard";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {isSecondMonitor ? <LeaderboardDisplay /> : <App />}
  </StrictMode>
);
