import { Label } from "../context/Language";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useSettings } from "../context/useSettings";
import { supabase } from "../utils/supabase";
import OnlinePage from "./OnlinePage";
import "./ArenaPage.css";

const base = "/community/swiss";

function stage(event) {
  if (event.finished) return "Finished";
  return event.round_no ? "Round " + event.round_no + " of " + event.rounds : "Registration open";
}

function Directory({ rows, send, busy }) {
  const [rounds, select] = useState(3);
  return <>
    <h1><Label>Swiss tournaments</Label></h1>
    <p>Play a different opponent each round. Registration closes when the host starts.</p>
    <form onSubmit={event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      send("create", {
        p_title: form.get("title").trim().replace(/\s+/g, " "),
        p_rounds: rounds, p_seconds: Number(form.get("seconds")),
      });
    }}>
      <label>Tournament name<input name="title" required minLength={3} maxLength={60}
        placeholder="Jodhpur Swiss" /></label>
      <label>Rounds<select value={rounds} onChange={e => select(Number(e.target.value))}>
        <option value="1">1 round</option><option value="3">3 rounds</option>
      </select></label>
      <label>Game clock<select name="seconds" defaultValue="60">
        {[60,180,300].map(n => <option key={n} value={n}>{n / 60}+0</option>)}
      </select></label>
      <button disabled={busy}>Create tournament</button>
    </form>
    <p>You join as host. Choose {rounds + 1} to 32 players. Games are unrated.</p>
    <div className="arena-row"><h2>Tournaments</h2>
      <button disabled={busy} onClick={() => send("list")}>Refresh list</button></div>
    {!rows && <p>Loading tournaments…</p>}
    {rows?.length === 0 && <p>No Swiss tournaments yet.</p>}
    {rows?.map(row => <Link key={row.id} className="arena-row arena-card" to={base + "/" + row.id}>
      <span><strong>{row.title}</strong>{row.joined && " · Joined"}
        <small>{row.seconds_per_player / 60}+0 · {row.rounds} {row.rounds === 1 ? "round" : "rounds"} · {row.players} players</small>
      </span><b>{stage(row)} →</b>
    </Link>)}
  </>;
}

function Results({ room, userId }) {
  const names = new Map(room.standings.map(row => [row.player, row.name]));
  const winners = room.standings.filter(row => row.place === 1);
  return <>
    <h2>{room.finished ? "Final standings" : room.round_no ? "Live standings" : "Registered players"}</h2>
    {room.finished && <p><b>{winners.length === 1 ? "Winner" : "Joint winners"} · {winners.map(w => w.name).join(", ")}</b></p>}
    <table aria-label="Swiss standings">
      <thead><tr><th>#</th><th><Label>Player</Label></th><th>Pts</th><th>BH</th><th>Wins</th></tr></thead>
      <tbody>{room.standings.map(row => <tr key={row.player} className={row.player === userId ? "arena-me" : ""}>
        <td>{room.round_no ? row.place : "–"}</td><td>{row.name}{row.player === userId && " (you)"}</td>
        <td>{row.points}</td><td>{row.buchholz}</td><td>{row.wins}</td>
      </tr>)}</tbody>
    </table>
    <p>Win or bye 1 · Draw ½ · Loss or aborted game 0.
      Ties use Buchholz (BH), the sum of opponents’ points, then wins.</p>
    {Array.from({ length: room.round_no }, (_, i) => room.round_no - i).map(round =>
      <details key={round} open={round === room.round_no}>
        <summary>Round {round} pairings</summary>
        {room.boards.filter(b => b.round === round).map(b =>
          <div className="arena-row arena-card" key={b.board}>
            <span>{names.get(b.white)}{b.black && " vs " + names.get(b.black)}</span>
            <b>{b.result || (b.black ? b.status : "Bye · +1")}</b>
          </div>)}
      </details>)}
  </>;
}

function Tournament({ userId, eventId, gameId }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const request = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    let pending = false;
    let queued;
    let done = false;
    async function load(action, args) {
      if (!active || (!action && (done || document.hidden))) return;
      if (pending) {
        if (action) queued = [action, args];
        return;
      }
      pending = true;
      if (action) {
        setBusy(true);
        setError("");
      }
      try {
        const result = eventId || action === "create"
          ? await supabase.rpc("swiss_step", { p_event: eventId || null, p_action: action || "tick", ...args })
          : await supabase.rpc("swiss_list");
        if (!active) return;
        if (result.error || !result.data) throw result.error;
        const value = result.data;
        setOffline(false);
        if (action === "create") return navigate(base + "/" + value.id);
        if (value.cancelled) return navigate(base, { replace: true });
        done = value.finished;
        setData(value);
        if (eventId && (value.game_id || null) !== (gameId || null)) {
          navigate(base + "/" + eventId + (value.game_id ? "/" + value.game_id : ""), { replace: true });
        }
      } catch (err) {
        if (active && !action) setOffline(true);
        if (active && action) setError(err?.code === "23505" ? "You already host an unfinished tournament."
          : "Could not confirm the action. Refresh and check the tournament before retrying.");
      } finally {
        pending = false;
        if (active && action) setBusy(false);
        if (queued && active) {
          const next = queued;
          queued = null;
          load(...next);
        }
      }
    }
    request.current = load;
    const poll = () => load();
    poll();
    const timer = setInterval(poll, eventId ? 3000 : 10000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      active = false;
      request.current = null;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [eventId, gameId, navigate]);

  function send(action, args) {
    if (action === "create" && args.p_title.length < 3) {
      setError("Use at least three characters for the tournament name.");
      return;
    }
    if (!busy) request.current?.(action, args);
  }

  const room = eventId ? data : null;
  const playing = gameId && room?.game_id === gameId;
  const bye = room?.boards.some(b => b.round === room.round_no && !b.black && b.white === userId);
  return <>
    <section className="page-content arena66">
      {eventId ? <Link to={base}>← All Swiss tournaments</Link> : <Link to="/community">← Community</Link>}
      {offline && <p role="alert">Tournament unavailable. Retrying… If it was cancelled, return to the list.</p>}
      {error && <p role="alert">{error}</p>}
      {!eventId && <Directory rows={data} send={send} busy={busy} />}
      {eventId && !room && !offline && <p>Loading tournament…</p>}
      {room && <>
        <div className="arena-row arena-card">
          <span><strong>{room.title}</strong><small>{room.seconds_per_player / 60}+0 · Casual · {room.standings.length} players</small></span>
          <b>{stage(room)}</b>
        </div>
        {room.round_no === 0 && <>
          <p>{room.rounds === 1 ? "1 round" : "3 rounds"} · Minimum {room.rounds + 1} players.
            Keep the lobby open. Games open automatically when the host starts.</p>
          <div className="arena-row">
            {room.host ? <>
              <button disabled={busy || room.standings.length <= room.rounds} onClick={() => send("start")}>Start tournament</button>
              <button disabled={busy} onClick={() => {
                if (window.confirm("Cancel this tournament for everyone?")) send("cancel");
              }}>Cancel tournament</button>
            </> : <button disabled={busy || (!room.joined && room.standings.length >= 32)}
              onClick={() => send(room.joined ? "leave" : "join")}>
              {room.joined ? "Leave tournament" : "Join tournament"}
            </button>}
          </div>
        </>}
        {room.joined && room.round_no > 0 && !room.finished && !room.game_id &&
          <p role="status">{bye && "You have a bye (+1). "}Waiting for the remaining games to finish.</p>}
        {playing ? <details><summary>View standings and pairings</summary><Results room={room} userId={userId} /></details>
          : <Results room={room} userId={userId} />}
      </>}
    </section>
    {playing && <OnlinePage key={gameId} />}
  </>;
}

export default function SwissPage() {
  const { authReady, userId } = useSettings();
  const { eventId, gameId } = useParams();
  if (!authReady || !userId) return <section className="page-content arena66">
    <Link to="/community">← Community</Link><h1><Label>Swiss tournaments</Label></h1>
    <p><Label>{authReady ? "Sign in to join a Swiss tournament." : "Checking account…"}</Label></p>
  </section>;
  return <Tournament key={userId + (eventId || "")} userId={userId} eventId={eventId} gameId={gameId} />;
}
