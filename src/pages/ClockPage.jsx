import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./ClockPage.css";

const controls = ["1+0", "3+0", "3+2", "5+0", "5+3", "10+0", "15+10", "30+0"];

function initial(control) {
  const [minutes, seconds] = control.split("+").map(Number);
  const base = minutes * 60000;
  return { control, increment: seconds * 1000, White: base, Black: base,
    turn: "White", phase: "ready", since: 0 };
}

function update(game, now) {
  if (game.phase !== "running") return game;
  const left = Math.max(0, game[game.turn] - Math.max(0, now - game.since));
  return { ...game, [game.turn]: left, since: now, phase: left ? "running" : "expired" };
}

function display(ms) {
  if (ms < 10000) return (Math.ceil(ms / 100) / 10).toFixed(1);
  const seconds = Math.ceil(ms / 1000);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

export default function ClockPage() {
  const [game, setGame] = useState(() => initial("5+0"));
  const { phase, turn, control } = game;
  const running = phase === "running";
  const expired = phase === "expired";
  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const now = Date.now();
      setGame(g => update(g, now));
    };
    const timer = setInterval(tick, 100);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [running]);

  function press(side) {
    const now = Date.now();
    setGame(previous => {
      const g = update(previous, now);
      if (g.phase === "expired") return g;
      if (!side) return { ...g, phase: g.phase === "running" ? "paused" : "running", since: now };
      if (g.phase !== "running" || side !== g.turn) return g;
      return { ...g, [side]: g[side] + g.increment, turn: side === "White" ? "Black" : "White" };
    });
  }

  function face(side) {
    const active = running && turn === side;
    const flagged = expired && turn === side;
    return (
      <button className={"clock-face " + side} disabled={!active} aria-label={side + " clock"}
        data-flagged={flagged} onClick={() => press(side)}>
        <span>{side}</span>
        <strong>{display(game[side])}</strong>
        <span>{flagged ? "Time up" : active ? "Tap after your move" :
          phase === "paused" ? "Paused" : phase === "ready" && side === "White" ? "White starts" : ""}</span>
      </button>
    );
  }
  return (
    <main className="table-clock" aria-label="Chess Clock">
      {face("Black")}
      <div className="clock-controls">
        <Link to={import.meta.env.VITE_NATIVE_APP ? "/" : "/play"} aria-label="Back to Play"
          onClick={e => { if ((running || phase === "paused") && !window.confirm("Leave and discard this game?")) e.preventDefault(); }}>← Play</Link>
        <select aria-label="Minutes plus increment in seconds" value={control} disabled={phase !== "ready"}
          onChange={e => setGame(initial(e.target.value))}>
          {controls.map(c => <option key={c}>{c}</option>)}
        </select>
        <button disabled={expired} onClick={() => press()}>{running ? "Pause" : phase === "paused" ? "Resume" : expired ? "Ended" : "Start"}</button>
        <button disabled={running || phase === "ready"} onClick={() => setGame(initial(control))}>Reset</button>
      </div>
      {face("White")}
    </main>
  );
}
