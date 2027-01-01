import { Label } from "../context/Language";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSettings } from "../context/useSettings";
import { supabase } from "../utils/supabase";
import { dailyLabel, dailyTurn } from "../utils/dailyChess";
import DailyVacation from "../components/DailyVacation";
import DailyTournament from "../components/DailyTournament";
import "./ArenaPage.css";

function MyGames({ userId }) {
  const navigate = useNavigate();
  const [days, choose] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  const reload = useRef(null);

  useEffect(() => {
    let active = true;
    let pending = false;
    async function load() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const { data, error } = await supabase.from("games")
          .select("id,white_id,black_id,status,move_number,daily_days,move_deadline,daily_paused_until,created_at")
          .or("white_id.eq." + userId + ",black_id.eq." + userId)
          .in("status", ["active", "waiting"]).not("daily_days", "is", null)
          .order("move_deadline", { ascending: true, nullsFirst: false })
          .order("created_at", { ascending: false });
        if (error) throw error;
        if (active) {
          const now = Date.now();
          setRows(data.map(game => ({ ...game, paused: Date.parse(game.daily_paused_until) > now })));
          setFailed(false);
        }
      } catch {
        if (active) setFailed(true);
      } finally {
        pending = false;
      }
    }
    reload.current = load;
    load();
    const timer = setInterval(load, 30000);
    window.addEventListener("online", load);
    document.addEventListener("visibilitychange", load);
    return () => {
      active = false;
      reload.current = null;
      clearInterval(timer);
      window.removeEventListener("online", load);
      document.removeEventListener("visibilitychange", load);
    };
  }, [userId]);

  async function create() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { data, error } = await supabase.rpc("create_daily_invite", { p_days: days });
      if (error || typeof data !== "string") throw error;
      if (reload.current) navigate("/play/online/" + data);
    } catch {
      setError("Could not confirm the invitation. Check your games before trying again.");
      reload.current?.();
    } finally {
      setBusy(false);
    }
  }

  return <>
    <DailyTournament />
    <h2>Play a friend</h2>
    <p>Play an unrated game with a friend. You play White. Share the invitation within 24 hours.</p>
    <div className="arena-row">
      <label><Label>Time per move</Label><select value={days} disabled={busy} onChange={e => choose(Number(e.target.value))}>
        {[1,3,7].map(n => <option key={n} value={n}>{dailyLabel(n)}</option>)}
      </select></label>
      <button disabled={busy} onClick={create}>{busy ? "Creating…" : "Create daily game"}</button>
    </div>
    <p>When your friend joins, your first turn starts. Each move gives the other player the full time allowance.
      You can close the site between moves. Missing a deadline loses the game.</p>
    {error && <p role="alert">{error}</p>}
    <DailyVacation onBooked={() => reload.current?.()} />
    <div className="arena-row"><h2><Label>My daily games</Label></h2>
      <button onClick={() => reload.current?.()}><Label>Refresh games</Label></button></div>
    {failed && <p role="alert">Could not refresh games. Check your connection.</p>}
    {!rows && !failed && <p><Label>Loading games…</Label></p>}
    {rows?.length === 0 && <p><Label>No active games or pending invites.</Label></p>}
    {rows?.map(game => {
      const waiting = game.status === "waiting";
      const due = waiting ? Date.parse(game.created_at) + 86400000 : Date.parse(game.move_deadline);
      return <Link className="arena-row arena-card" key={game.id} to={"/play/online/" + game.id}>
        <span><strong>{waiting ? "Waiting for Black" : dailyTurn(game, userId)}</strong>
          <small>{dailyLabel(game.daily_days)} · Game {game.id.slice(0, 8)}</small>
          {game.paused &&
            <small>Clock paused until {new Date(game.daily_paused_until).toLocaleString()}</small>}
          <small>{waiting ? "Invite expires " : "Move due "}{new Date(due).toLocaleString()}</small>
        </span><b>{waiting ? "Open invite →" : "Resume →"}</b>
      </Link>;
    })}
    <p><Link to="/profile/history"><Label>View completed games →</Label></Link></p>
  </>;
}

export default function DailyPage() {
  const { authReady, userId } = useSettings();
  return <section className="page-content arena66">
    <Link to="/play"><Label>← Back to Play</Label></Link>
    <h1><Label>Daily Chess</Label></h1>
    {authReady && userId ? <MyGames key={userId} userId={userId} /> :
      <p><Label>{authReady ? "Sign in to create or resume a game." : "Checking account…"}</Label></p>}
  </section>;
}
