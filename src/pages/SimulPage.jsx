import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { Room } from "./OnlinePage";
import { useSettings } from "../context/useSettings";
import { createGameInvite } from "../utils/gameInvite";
import OnlineClock from "../components/OnlineClock";
import EmailSignIn from "../components/EmailSignIn";
import "./SimulPage.css";

const limit = 3;
const validId = id => typeof id === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id);

function restore(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    return Array.isArray(saved) ? [...new Set(saved.filter(validId))].slice(0, limit) : [];
  } catch {
    return [];
  }
}

function status(board) {
  if (board?.error) return "Unavailable";
  if (board?.connection === "offline") return "Offline";
  const game = board?.game;
  if (!game || board.connection === "syncing") return "Connecting";
  if (board.busy || board.sending) return "Saving";
  if (game.status === "waiting") return "Invite player";
  if (game.status === "aborted") return "Aborted";
  if (game.status === "finished") return game.result === "1-0" ? "Won" : game.result === "0-1" ? "Lost" : "Draw";
  return game.move_number % 2 ? "Their turn" : "Your turn";
}

function Host({ userId }) {
  const key = "chess-simul:v1:" + userId;
  const [ids, setIds] = useState(() => restore(key));
  const [selected, select] = useState(ids[0]);
  const [boards, setBoards] = useState({});
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [storageError, setStorageError] = useState(false);
  const [time, setTime] = useState("30+0");
  const report = useCallback((id, board) => {
    setBoards(old => ({ ...old, [id]: board }));
  }, []);

  function save(next, current) {
    setIds(next);
    select(current);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }

  async function add() {
    if (creating || ids.length >= limit) return;
    setCreating(true);
    setError("");
    try {
      const invite = await createGameInvite(time);
      if (!validId(invite.gameId) || invite.color !== "white" || ids.includes(invite.gameId)) {
        throw new Error("Could not confirm a new White seat.");
      }
      save([...ids, invite.gameId], invite.gameId);
    } catch (err) {
      setError(err.message || "Could not open a board. Try again.");
    } finally {
      setCreating(false);
    }
  }

  const current = boards[selected];
  const index = ids.indexOf(selected);
  const next = [...ids.slice(index + 1), ...ids.slice(0, index)]
    .find(id => status(boards[id]) === "Your turn");

  return <>
    <p>Play White against up to three people. Add a board and send its invitation link to one opponent.
      Each casual game has its own clock. Switching boards does not pause play.</p>
    <div className="simul-tools">
      {ids.length < limit && <>
        <label>New board time
          <select value={time} disabled={creating} onChange={e => setTime(e.target.value)}>
            <option>30+0</option><option>15+10</option><option>10+0</option>
          </select>
        </label>
        <button disabled={creating} onClick={add}>{creating ? "Creating…" : "Add board"}</button>
      </>}
      {ids.length > 1 && <button disabled={!next} onClick={() => select(next)}>Next turn</button>}
      {(current?.error || ["finished", "aborted"].includes(current?.game?.status)) &&
        <button disabled={creating} onClick={() => {
          if (current.error && !window.confirm("Remove this board from this browser? Any active game will continue.")) return;
          const remaining = ids.filter(id => id !== selected);
          save(remaining, remaining[0]);
        }}>Remove board</button>}
    </div>
    {error && <p role="alert">{error}</p>}
    {storageError && <p role="alert">This browser could not save the board list. Keep this tab open.</p>}
    {ids.length > 0 && <nav aria-label="Simul boards" className="simul-boards">
      {ids.map((id, i) => {
        const board = boards[id];
        const label = status(board);
        return <button key={id} aria-pressed={id === selected} onClick={() => select(id)}>
          <strong>Board {i + 1}</strong>
          <span className={label === "Your turn" ? "ready" : ""}>{label}</span>
          {board?.game?.status === "active" &&
            <OnlineClock game={board.game} side="white" mine offset={board.serverOffset} />}
        </button>;
      })}
    </nav>}
    {ids.map(id => <Room key={id} gameId={id} userId={userId} visible={selected === id} onBoardUpdate={report} />)}
    <small>The board list is saved for this account in this browser. Opponents open their links in Play Online.</small>
  </>;
}

export default function SimulPage() {
  const { authReady, userId } = useSettings();
  return <section className="page-content simul">
    <Link to="/community">← Community</Link>
    <h1>Simultaneous Chess</h1>
    {!authReady ? <p>Checking account.</p> : userId ? <Host key={userId} userId={userId} /> :
      <><p>Sign in to host up to three games at once.</p><EmailSignIn /></>}
  </section>;
}
