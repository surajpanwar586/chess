import { Label } from "../context/Language";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useSettings } from "../context/useSettings";
import { supabase } from "../utils/supabase";
import OnlinePage from "./OnlinePage";
import "./ArenaPage.css";

const base = "/community/arena";

function clock(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

function Directory() {
  const navigate = useNavigate();
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [offline, setOffline] = useState(false);
  const [version, refresh] = useState(0);
  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    let active = true;
    let pending = false;
    async function load() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const { data, error } = await supabase.rpc("arena_list");
        if (error) throw error;
        if (active) {
          setRows(data);
          setOffline(false);
        }
      } catch {
        if (active) setOffline(true);
      } finally {
        pending = false;
      }
    }
    load();
    const timer = setInterval(load, 10000);
    document.addEventListener("visibilitychange", load);
    return () => {
      active = false;
      alive.current = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [version]);

  async function create(event) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const title = form.get("title").trim().replace(/\s+/g, " ");
    if (title.length < 3) return setNotice("Enter at least three characters.");
    setBusy(true);
    setNotice("");
    try {
      const { data, error } = await supabase.rpc("arena_step", {
        p_action: "create", p_title: title, p_minutes: Number(form.get("minutes")),
        p_seconds: Number(form.get("seconds")),
      });
      if (error) throw error;
      if (alive.current) navigate(base + "/" + data.id);
    } catch (err) {
      if (alive.current) setNotice(err?.message === "You already host an arena"
        ? "You already host an arena. Open it below or wait for it to finish."
        : "Could not confirm creation. Refresh the list before trying again.");
    } finally {
      if (alive.current) setBusy(false);
    }
  }

  return <section className="page-content arena66">
    <Link to="/community">← Community</Link>
    <h1><Label>Arena tournaments</Label></h1>
    <p>Casual games · Win 2 points · Draw 1 · Loss 0</p>
    <form onSubmit={create}>
      <label>Arena name<input name="title" placeholder="Jodhpur Blitz" maxLength={60} required /></label>
      <label>Duration<select name="minutes" defaultValue="10">
        {[5,10,15,30,60].map(n => <option key={n} value={n}>{n} min</option>)}
      </select></label>
      <label>Game clock<select name="seconds">
        {[60,180,300].map(n => <option key={n} value={n}>{n / 60}+0</option>)}
      </select></label>
      <button disabled={busy}>{busy ? "Creating…" : "Create arena"}</button>
    </form>
    <p>You join automatically. Play starts one minute after creation. Players can also join during play.</p>
    {notice && <p role="alert">{notice}</p>}
    <div className="arena-row"><h2>Tournaments</h2>
      <button disabled={busy} onClick={() => refresh(v => v + 1)}>Refresh list</button></div>
    {offline && <p role="alert">Could not load the list. Retrying…</p>}
    {!rows && !offline && <p>Loading…</p>}
    {rows?.length === 0 && <p>No tournaments yet. Create the first one above.</p>}
    {rows?.map(row => {
      const now = Date.parse(row.server_time);
      const status = now >= Date.parse(row.ends_at) ? "Finished"
        : now < Date.parse(row.starts_at) ? "Starting soon" : "Live";
      return <Link className="arena-row arena-card" key={row.id} to={base + "/" + row.id}>
        <span><strong>{row.title}</strong>{row.joined && " · Joined"}
          <small>{row.seconds_per_player / 60}+0 · {row.players} players · {new Date(row.starts_at).toLocaleString()}</small>
        </span><b>{status} →</b>
      </Link>;
    })}
  </section>;
}

function Lobby({ id, userId, gameId }) {
  const navigate = useNavigate();
  const [room, setRoom] = useState(null);
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const request = useRef(null);

  useEffect(() => {
    let active = true;
    let pending = false;
    let queued = null;
    let current = null;
    let offset = 0;
    let returning = 0;
    let routeGame = gameId;
    const path = base + "/" + id;
    async function sync(action) {
      if (!active || (!action && document.hidden)) return;
      if (pending) {
        if (action) queued = action;
        return;
      }
      pending = true;
      if (action) setBusy(true);
      const canPair = current?.ready && !routeGame && Date.now() + offset < Date.parse(current.ends_at);
      try {
        const { data, error } = await supabase.rpc("arena_step", {
          p_action: action || (canPair ? "tick" : "view"), p_arena: id,
        });
        if (!active) return;
        if (error || !data) throw error;
        current = data;
        offset = Date.parse(data.server_time) - Date.now();
        setNow(Date.now() + offset);
        setRoom(data);
        setNotice("");
        if (data.game_id && data.game_id !== routeGame) {
          routeGame = data.game_id;
          navigate(path + "/" + routeGame, { replace: true });
        } else if (!data.game_id && routeGame && !returning) {
          returning = window.setTimeout(() => {
            if (active && !current.game_id) navigate(path, { replace: true });
          }, 5000);
        }
      } catch (err) {
        if (active && err?.message === "Arena unavailable") {
          current = null;
          setRoom(null);
          setNotice("Arena unavailable. Club events require current membership.");
          return;
        }
        if (active) setNotice(action ? "Could not confirm the change. Check your status before retrying."
          : "Could not refresh this arena. Retrying…");
      } finally {
        pending = false;
        if (active && action) setBusy(false);
        if (active && queued) {
          const next = queued;
          queued = null;
          sync(next);
        }
      }
    }
    request.current = sync;
    const poll = () => {
      if (!current || current.game_id || Date.now() + offset < Date.parse(current.ends_at) ||
        Date.parse(current.server_time) < Date.parse(current.ends_at)) sync();
    };
    poll();
    const timer = setInterval(poll, 3000);
    const ticker = setInterval(() => setNow(Date.now() + offset), 1000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      active = false;
      request.current = null;
      clearTimeout(returning);
      clearInterval(timer);
      clearInterval(ticker);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [id, navigate, gameId]);

  const start = Date.parse(room?.starts_at);
  const end = Date.parse(room?.ends_at);
  const finished = now >= end;
  const waiting = now < start;
  const top = room?.standings[0]?.points;
  const winners = room?.standings.filter(r => r.points === top && r.played > 0) || [];
  const playing = gameId && room?.game_id === gameId;
  return <>
    <section className="page-content arena66">
      <Link to={base}>← All arenas</Link>
      {notice && <p role="alert">{notice}</p>}
      {!room && !notice && <p>Loading arena…</p>}
      {room && <>
        <div className="arena-row arena-card">
          <span><strong>{room.title}</strong><small>{room.seconds_per_player / 60}+0 · Casual · {room.standings.length} players</small></span>
          <b>{finished ? "Finished" : waiting ? "Starts in " + clock(start - now) : "Time left " + clock(end - now)}</b>
        </div>
        {room.teams ? <section aria-label="Team scores">
          <h2>{finished ? "Final team scores" : "Team scores"}</h2>
          {room.teams.map((team,i)=><div className="arena-row arena-card" key={i}>
            <strong>{team.name}{team.mine && " (your club)"}</strong><b>{team.points} {team.points===1?"pt":"pts"}</b>
          </div>)}
        </section> : room.club_event && <p>Members only</p>}
        {finished && !room.teams && <h2>{!winners.length ? "No scored games" :
          (winners.length === 1 ? "Winner · " : "Joint winners · ") + winners.map(w => w.name).join(", ")}</h2>}
        {playing && finished && <p>This game can continue but no longer counts toward the arena.</p>}
        {gameId && !room.game_id && <p role="status">Returning to the standings…</p>}
        {!gameId && !finished && !room.game_id && <>
          <p role="status">{room.ready ? "Ready for automatic pairing. Keep this tab visible. Pause before leaving."
            : room.joined ? "Pairing paused." : "Join to play. You can also watch the standings."}</p>
          <button disabled={busy} onClick={() => request.current?.(room.ready ? "pause" : "join")}>
            {room.ready ? "Pause pairing" : room.joined ? "Resume pairing" : "Join arena"}
          </button>
        </>}
        {!playing && <p>Win 2 · Draw 1 · Loss 0. Only games finished before the deadline count.</p>}
        <details open={!playing}>
          <summary>{finished ? "Final standings" : "Live standings"}</summary>
          <table><thead><tr><th><Label>Rank</Label></th><th><Label>Player</Label></th><th><Label>Games</Label></th><th>Pts</th></tr></thead>
            <tbody>{room.standings.map(row => <tr key={row.user_id} className={row.user_id === userId ? "arena-me" : ""}>
              <td>{room.standings.findIndex(r => r.points === row.points) + 1}</td>
              <td>{row.name}{row.user_id === userId && " (you)"}{row.playing && !finished && " · Playing"}</td>
              <td>{row.played}</td><td>{row.points}</td>
            </tr>)}</tbody>
          </table>
        </details>
      </>}
    </section>
    {playing && <OnlinePage key={gameId} />}
  </>;
}

export default function ArenaPage() {
  const { arenaId, gameId } = useParams();
  const { authReady, userId } = useSettings();
  if (!authReady || !userId) return <section className="page-content"><Link to="/community">← Community</Link>
    <h1><Label>Arena tournaments</Label></h1><p><Label>{authReady ? "Sign in to play arena tournaments." : "Checking account…"}</Label></p></section>;
  return arenaId ? <Lobby key={userId + arenaId} id={arenaId} gameId={gameId} userId={userId} />
    : <Directory key={userId} />;
}
