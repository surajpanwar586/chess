import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { dailyLabel, dailyTurn } from "../utils/dailyChess";

function Remaining({ stamp, offset, resumes }) {
  const [tick, setTick] = useState(() => performance.now());
  useEffect(() => {
    const update = () => setTick(performance.now());
    const timer = setInterval(update, 1000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  if (!Number.isFinite(offset)) return <small>Checking server time…</small>;
  const now = offset + tick;
  const paused = resumes > now;
  const seconds = Math.ceil((stamp - (paused ? resumes : now)) / 1000);
  if (seconds <= 0) return <small>Deadline reached. Waiting for the server result…</small>;
  const two = n => String(Math.floor(n) % 60).padStart(2, "0");
  return <>
    {paused && <b>Vacation · Clock paused until {new Date(resumes).toLocaleString()}</b>}
    <strong role="timer">{Math.floor(seconds / 86400)}d {Math.floor(seconds / 3600) % 24}h {two(seconds / 60)}m {two(seconds)}s left</strong>
  </>;
}

export default function DailyDeadline({ game, userId, offset }) {
  const stamp = Date.parse(game.move_deadline);
  return <>
    <Link to="/play/daily">← My daily games</Link>
    <strong>Daily Chess · {dailyLabel(game.daily_days)}</strong>
    {game.status === "waiting" && <small>White’s deadline starts when Black joins.</small>}
    {game.status === "active" && Number.isFinite(stamp) && <>
      <b>{dailyTurn(game, userId)}</b>
      <Remaining key={stamp} stamp={stamp} offset={offset} resumes={Date.parse(game.daily_paused_until)} />
      <small>Move by <time dateTime={game.move_deadline}>{new Date(stamp).toLocaleString()}</time> (local time)</small>
    </>}
  </>;
}
