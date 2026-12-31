import { useState } from "react";

const cache = new Map();
let busy = false;
let retryAt = 0;

function verdict(category, turn) {
  const us = turn === "w" ? "White" : "Black";
  const them = turn === "w" ? "Black" : "White";
  switch (category) {
    case "win": return us + " wins with perfect play";
    case "loss": return them + " wins with perfect play";
    case "draw": return "Draw with perfect play";
    case "cursed-win": case "blessed-loss":
      return "Draw under the 50-move rule";
    case "maybe-win": case "syzygy-win": case "maybe-loss": case "syzygy-loss":
      return (category.endsWith("win") ? us : them) + " may win. The 50-move rule can affect the result.";
    default: return null;
  }
}

export default function Tablebase({ position, play }) {
  const fen = position.fen();
  const [result, setResult] = useState(() => cache.get(fen));
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  if (position.board().flat().filter(Boolean).length > 7) return null;
  const local = position.isCheckmate() ? (position.turn() === "w" ? "Black" : "White") + " wins by checkmate"
    : position.isDraw() ? "Draw" : fen.split(" ")[2] !== "-" ? "Unavailable while castling rights remain." : null;

  async function check() {
    if (busy) return setMessage("Another position is being checked. Try again shortly.");
    if (Date.now() < retryAt) return setMessage("Please wait " + Math.ceil((retryAt - Date.now()) / 1000) + " seconds before retrying.");
    busy = true;
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("https://tablebase.lichess.ovh/standard?fen=" + encodeURIComponent(fen), {
        credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(12000),
      });
      if (response.status === 429) {
        retryAt = Date.now() + 1000 * Math.max(60, Number(response.headers.get("Retry-After")) || 0);
        return setMessage("Too many requests. Wait at least one minute.");
      }
      if (!response.ok) throw new Error();
      const data = await response.json();
      const outcome = verdict(data.category, position.turn());
      if (!outcome) return setMessage("No tablebase result for this position.");
      const best = position.moves({ verbose: true }).find(move => move.lan === data.moves?.[0]?.uci);
      const value = { outcome, san: best?.san };
      if (cache.size >= 100) cache.delete(cache.keys().next().value);
      cache.set(fen, value);
      setResult(value);
    } catch {
      setMessage("Tablebase unavailable. Check your connection and try again.");
    } finally {
      busy = false;
      setLoading(false);
    }
  }

  return <section aria-label="Endgame tablebase">
    <h2>Endgame tablebase</h2>
    <p aria-live="polite">{local || result?.outcome || message || "Send this position to Lichess to check the result with perfect play."}</p>
    <div className="study-actions">
      {!local && !result && <button className="study-primary" disabled={loading} onClick={check}>
        {loading ? "Checking…" : "Check tablebase"}
      </button>}
      {result?.san && <button onClick={() => play(result.san)}>Try {result.san}</button>}
    </div>
  </section>;
}
