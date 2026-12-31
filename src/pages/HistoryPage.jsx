import { Label } from "../context/Language";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import OpeningName from "../components/OpeningName";
import GameReview from "../components/GameReview";
import { Chessboard } from "react-chessboard";
import { useSettings } from "../context/useSettings";
import { boardThemes } from "../utils/boardThemes";
import { createCustomPieces } from "../utils/pieceThemes";
import { pageSize, readHistory, replayMoves } from "../utils/gameHistory";
import { downloadPGN } from "../utils/pgnExport";
import SaveToLibrary from "../components/SaveToLibrary";

const root = "/profile/history";
const modes = ["Rated", "Casual"];
const outcomes = ["Win", "Loss", "Draw"];
const dates = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function Replay({ game, inLibrary = false }) {
  const { settings } = useSettings();
  const moves = useMemo(() => replayMoves(game), [game]);
  const [ply, setPly] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const theme = boardThemes[settings?.boardTheme] || boardThemes.green;
  const last = moves?.length || 0;
  const move = moves?.[ply - 1];
  const position = move?.after || moves?.[0]?.before || game.fen;

  useEffect(() => {
    function key(event) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key === "ArrowRight") setPly((p) => Math.min(p + 1, last));
      if (event.key === "ArrowLeft") setPly((p) => Math.max(p - 1, 0));
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [last]);

  return (
    <>
      <h1><Label>Game replay</Label></h1>
      {moves && <OpeningName moves={moves} ply={ply} />}
      {game.white ? <>
        <h2><bdi>{game.white}</bdi> vs <bdi>{game.black}</bdi></h2>
        <p>{game.date.split("-?")[0]} · {game.opening || "Unclassified"}</p>
      </> : <>
        <h2>{game.outcome} vs <bdi>{game.opponent}</bdi></h2>
        <p>{game.rated ? "Rated" : "Casual"} · {game.control} · You played {game.side} · {dates.format(new Date(game.created_at))}</p>
      </>}
      <div className="gh-replay">
        <div>
          <div inert={true} className="gh-board">
            <Chessboard options={{
              id: "history-board", position, allowDragging: false,
              allowDrawingArrows: false, showAnimations: false,
              boardOrientation: (game.side === "Black") !== flipped ? "black" : "white",
              pieces: createCustomPieces(settings?.pieceTheme || "cburnett"),
              darkSquareStyle: { backgroundColor: theme.dark },
              lightSquareStyle: { backgroundColor: theme.light },
              squareStyles: move ? {
                [move.from]: { backgroundColor: "#f7ce5477" },
                [move.to]: { backgroundColor: "#f7ce5499" },
              } : {},
            }} />
          </div>
          <div className="gh-tools">
            <button disabled={!ply} onClick={() => setPly(0)}><Label>First</Label></button>
            <button disabled={!ply} onClick={() => setPly(ply - 1)}><Label>Previous</Label></button>
            <button disabled={ply === last} onClick={() => setPly(ply + 1)}><Label>Next</Label></button>
            <button disabled={ply === last} onClick={() => setPly(last)}><Label>Last</Label></button>
          </div>
        </div>
        <div className="gh-detail">
          <strong>{game.result}{game.end_reason && " · " + game.end_reason.replaceAll("_", " ")}</strong>
          <p role="status">{!moves ? "Move history unavailable. Showing the saved final position."
            : !last ? "Game ended before the first move."
            : move ? `${ply} / ${last} · ${move.san}` : "Starting position"}</p>
          {last > 0 && <GameReview key={game.id} moves={moves} ply={ply} onSelect={setPly} />}
          <div className="gh-moves">
            {moves?.map((m, i) => (
              <button key={i} aria-current={ply === i + 1 ? "step" : undefined}
                onClick={() => setPly(i + 1)}>
                {i % 2 === 0 && (i / 2 + 1) + ". "}{m.san}
              </button>
            ))}
          </div>
          <div className="gh-tools">
            <button onClick={() => setFlipped(!flipped)}><Label>Flip board</Label></button>
            {last > 0 && <Link className="history-entry" to="/analysis" state={{ pgn: game.pgn, ply }}><Label>Analysis board</Label></Link>}
            {game.pgn?.trim() && <button onClick={() => downloadPGN(game.pgn)}><Label>Download PGN</Label></button>}
            {!inLibrary && last > 0 && <SaveToLibrary source={String(game.id)}
              kind={String(game.id).startsWith("master-") ? "master" : "game"} />}
          </div>
        </div>
      </div>
    </>
  );
}

function Results({ userId, gameId, mode, outcome, page, suffix, turnPage }) {
  const [rows, setRows] = useState(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    readHistory({ userId, gameId, mode, outcome, page }, signal)
      .then((data) => { if (!signal.aborted) setRows(data); })
      .catch(() => { if (!signal.aborted) setRows(false); });
    return () => controller.abort();
  }, [userId, gameId, mode, outcome, page, retry]);

  if (rows === null) return <p role="status"><Label>Loading games…</Label></p>;
  if (!rows) return <p role="alert">Unable to load games. <button onClick={() => {
    setRows(null);
    setRetry(retry + 1);
  }}><Label>Retry</Label></button></p>;
  if (gameId) return rows.length ? <Replay game={rows[0]} /> : <p>Game unavailable.</p>;

  return (
    <>
      {!rows.length && <p>No completed online games found for this selection.</p>}
      {rows.slice(0, pageSize).map((g) => (
        <Link className="gh-game" key={g.id} to={root + "/" + g.id + suffix}>
          <span className={"gh-result gh-" + g.outcome}>{g.outcome}</span>
          <span><strong>vs <bdi>{g.opponent}</bdi></strong>
            <small>You played {g.side} · {g.end_reason?.replaceAll("_", " ")}</small>
          </span>
          <span>{g.control} · {g.rated ? "Rated" : "Casual"}
            <small>{dates.format(new Date(g.created_at))}</small>
          </span>
          <span className="gh-open"><Label>Replay →</Label></span>
        </Link>
      ))}
      {(page > 1 || rows.length > pageSize) && (
        <div className="gh-tools">
          <button disabled={page === 1} onClick={() => turnPage(page - 1)}><Label>Newer</Label></button>
          Page {page}
          <button disabled={rows.length <= pageSize} onClick={() => turnPage(page + 1)}><Label>Older</Label></button>
        </div>
      )}
    </>
  );
}

export default function HistoryPage() {
  const { authReady, userId } = useSettings();
  const { gameId } = useParams();
  const [params, setParams] = useSearchParams();
  const mode = modes.find((v) => v === params.get("mode")) || "";
  const outcome = outcomes.find((v) => v === params.get("result")) || "";
  const page = Math.min(1000000, Math.max(1, parseInt(params.get("page"), 10) || 1));
  const suffix = params.toString() ? "?" + params.toString() : "";

  function change(key, value) {
    const next = new URLSearchParams(params);
    next.delete("page");
    if (value) next.set(key, String(value));
    else next.delete(key);
    setParams(next);
  }

  return (
    <section className="page-content gh-page">
      <Link to={gameId ? root + suffix : "/profile"}>{gameId ? "← Game history" : "← Profile"}</Link>
      {!authReady ? <p><Label>Checking account…</Label></p> : !userId ? <p><Label>Sign in to see your game history.</Label></p> : (
        <>
          {!gameId && (
            <>
              <h1><Label>Game history</Label></h1>
              <Link className="history-entry" to="/archive?mine=1"><Label>Search game archive</Label></Link>
              <div className="gh-tools">
                <select aria-label="Game mode" value={mode} onChange={(e) => change("mode", e.target.value)}>
                  <option value=""><Label>All modes</Label></option>
                  {modes.map((v) => <option key={v}>{v}</option>)}
                </select>
                <select aria-label="Game result" value={outcome} onChange={(e) => change("result", e.target.value)}>
                  <option value=""><Label>All results</Label></option>
                  {outcomes.map((v) => <option key={v}>{v}</option>)}
                </select>
                {(mode || outcome) && <button onClick={() => setParams({})}><Label>Clear filters</Label></button>}
              </div>
            </>
          )}
          <Results key={[userId, gameId, mode, outcome, page].join(":")}
            userId={userId} gameId={gameId} mode={mode} outcome={outcome}
            page={page} suffix={suffix} turnPage={(n) => change("page", n)} />
        </>
      )}
    </section>
  );
}
