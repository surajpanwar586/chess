import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { reviewGame } from "../utils/reviewGame";
import { supabase } from "../utils/supabase";

const filters = { open: "Flagged", pending: "To scan", clear: "No flags", reviewed: "Reviewed" };

function Game({ row, userId, reload }) {
  const stop = useRef(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => () => stop.current?.(), []);

  async function save(name, args, message) {
    try {
      const { error, data } = await supabase.rpc(name, { p_game: row.id, ...args });
      if (error) throw error;
      reload(message || (data || row.flagged ? "Saved to Flagged." : "Saved to No flags."));
    } catch {
      setStatus("Could not save. Refresh and check your access.");
      setBusy(false);
    }
  }

  function scan() {
    setBusy(true);
    setStatus("Starting Stockfish…");
    function failed() {
      setBusy(false);
      setStatus("Scan incomplete. Check the PGN and engine, then retry.");
    }
    try {
      const game = new Chess();
      game.loadPgn(row.pgn);
      const moves = game.history({ verbose: true });
      if (moves.length !== row.move_number || moves[0].before !== new Chess().fen()) return failed();
      const counts = [0,0,0,0];
      let index = 0;
      stop.current = reviewGame(moves, grade => {
        const move = moves[index++];
        if (index > 10 && new Chess(move.before).moves().length > 1) {
          const offset = move.color === "w" ? 0 : 2;
          counts[offset+1]++;
          if (grade.label === "Best") counts[offset]++;
        }
        setStatus("Scanning " + index + " / " + moves.length);
        if (index === moves.length) {
          void save("fair_play_scan", { p_counts: counts });
        }
      }, failed);
    } catch {
      failed();
    }
  }

  function review(event) {
    event.preventDefault();
    const note = new FormData(event.currentTarget).get("note").trim();
    if (note.length < 3) return setStatus("Enter at least three characters.");
    setBusy(true);
    void save("fair_play_review", { p_note: note }, "Saved to Reviewed.");
  }

  return <article>
    <h2>{row.white_name} vs {row.black_name}</h2>
    <small>{new Date(row.updated_at).toLocaleString()} · {row.move_number} half-moves · {row.id}</small>
    <small>White · {row.white_id} · Black · {row.black_id}</small>
    {row.timing?.map(t => <p key={t.side}><strong>{t.side} timing</strong> · {t.samples} moves · mean {t.mean} ms · standard deviation {t.spread} ms {t.flag && "· Unusually regular"}</p>)}
    {!row.timing?.length && <p>Insufficient timing data</p>}
    {row.engine?.map(e => <p key={e.side}><strong>{e.side} engine matches</strong> · {e.matches}/{e.samples} {e.flag && "· High match rate"}</p>)}
    {row.scanned_by && <small>Scanned by {row.scanned_by} · {new Date(row.scanned_at).toLocaleString()}</small>}
    {row.pgn && <details><summary>View game moves</summary><p>{row.pgn}</p></details>}
    {!row.engine && row.pgn && !row.reviewed_at && <button disabled={busy} onClick={scan}>Scan with Stockfish</button>}
    {row.reviewed_at ? <><p>{row.review_note}</p><small>Reviewed by {row.reviewed_by} · {new Date(row.reviewed_at).toLocaleString()}</small></>
      : row.flagged && (row.engine || !row.pgn) && (
        [row.white_id,row.black_id].includes(userId) ? <p>Another moderator must review your game.</p> :
        <form onSubmit={review}>
          <label>Review notes<textarea name="note" required minLength={3} maxLength={500} /></label>
          <button disabled={busy}>Mark reviewed</button>
        </form>
      )}
    {status && <p role="status">{status}</p>}
  </article>;
}

export default function FairPlay({ userId }) {
  const [query, change] = useState({ tab: "open", page: 0 });
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const { tab, page } = query;
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const result = await supabase.rpc("fair_play_list", { p_tab: tab, p_page: page });
        if (result.error || !Array.isArray(result.data)) throw result.error;
        if (active) setRows(result.data);
      } catch (err) {
        if (active) setError(err?.code === "42501" ? "Moderator access required." : "Could not load games.");
      }
    }
    load();
    return () => { active = false; };
  }, [query, tab, page]);

  function show(next, number, message) {
    setRows(null);
    setError("");
    change({ tab: next, page: number, message });
  }

  return <>
    <h2>Fair play review</h2>
    <p>These signals need human review. They never trigger a ban. Network delays, simple positions and familiar openings can affect results.</p>
    <details><summary>How flags work</summary>
      <p>Finished games only, excluding Daily Chess. We skip the first 10 half-moves and require 15 samples per player for each signal. Timing flags require a mean of at least 2 seconds and a standard deviation at most 12% of the mean.</p>
      <p>Stockfish runs in your browser at depth 12. A match rate of 90% or more raises a flag. Forced moves are excluded from engine counts. Stay on this page during the scan.</p>
    </details>
    <div className="mod-actions">{Object.entries(filters).map(([key,label]) =>
      <button key={key} aria-pressed={tab === key} onClick={() => show(key,0)}>{label}</button>)}</div>
    {query.message && <p role="status">{query.message}</p>}
    {error ? <p role="alert">{error}</p> : !rows ? <p>Loading…</p> :
      rows.length === 0 && <p>No games on this page. Eligible games need at least 39 half-moves.</p>}
    {rows?.map(row => <Game key={row.id} row={row} userId={userId}
      reload={message => show(tab,0,message)} />)}
    {rows && (page > 0 || rows.length === 10) && <div className="mod-actions">
      <button disabled={!page} onClick={() => show(tab,page-1)}>Previous</button>
      <span>Page {page+1}</span>
      <button disabled={rows.length < 10} onClick={() => show(tab,page+1)}>Next</button>
    </div>}
  </>;
}
