import { Label } from "../context/Language";
import { useLanguage } from "../context/useLanguage";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Chessboard } from "react-chessboard";
import { useSettings } from "../context/useSettings";
import { useSpectatorFeed } from "../utils/useSpectatorFeed";
import { useServerOffset } from "../utils/useServerOffset";
import { boardThemes } from "../utils/boardThemes";
import { createCustomPieces } from "../utils/pieceThemes";
import "./WatchPage.css";

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
// The public spectator feed only exposes the configured seconds.
const control = (g) => [86400, 259200, 604800].includes(g.initial_time_seconds) && g.increment_seconds === 0
  ? "Daily · " + g.initial_time_seconds / 86400 + (g.initial_time_seconds === 86400 ? " day" : " days")
  : g.initial_time_seconds / 60 + "+" + g.increment_seconds;
const turn = (g) => g.fen.split(" ")[1] === "w" ? "white" : "black";

function Directory() {
  const { t } = useLanguage();
  const [limit, setLimit] = useState(20);
  const { rows, connection } = useSpectatorFeed(null, limit);
  return (
    <>
      <h1><Label>Watch live games</Label></h1>
      <Link className="watch-events" to="/watch/events">Events &amp; Streamers →</Link>
      <Link className="watch-events" to="/watch/engines">Engine Matches →</Link>
      <p role="status">{connection === "Updated"
        ? t("Choose a game to follow both players. The list refreshes every 10 seconds.")
        : t(connection) + "…"}</p>
      {rows?.length === 0 && <p><Label>No games in progress. New games will appear here.</Label></p>}
      <div className="watch-list">
        {rows?.slice(0, limit).map((g) => (
          <Link key={g.id} className="watch-card" to={"/watch/" + g.id}>
            <span className="watch-meta">
              <b>{control(g)}</b>
              <span>Move {Math.floor(g.move_number / 2) + 1}</span>
            </span>
            <strong>♔ <bdi>{g.white_name}</bdi></strong>
            <strong>♚ <bdi>{g.black_name}</bdi></strong>
            <span className="watch-open"><Label>Watch game →</Label></span>
          </Link>
        ))}
      </div>
      {rows?.length > limit && (
        <button type="button" onClick={() => setLimit(limit + 20)}><Label>Show more games</Label></button>
      )}
    </>
  );
}

function Player({ game, side, offset }) {
  const [tick, setTick] = useState(() => performance.now());
  const base = game[side + "_remaining_ms"];
  const stamp = Date.parse(game.last_move_at);
  const active = game.status === "active" && turn(game) === side;
  const running = active && game.move_number >= 2 && Number.isFinite(stamp);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setTick(performance.now()), 250);
    return () => clearInterval(timer);
  }, [running]);
  const now = tick + (offset ?? performance.timeOrigin);
  const elapsed = running ? Math.max(0, now - stamp) : 0;
  const seconds = Math.max(0, Math.ceil((base - elapsed) / 1000));
  const display = String(Math.floor(seconds / 60)).padStart(2, "0") +
    ":" + String(seconds % 60).padStart(2, "0");
  return (
    <div className={"watch-side" + (active ? " on-turn" : "")}>
      <span>{side === "white" ? "White" : "Black"}</span>
      <strong><bdi>{game[side + "_name"]}</bdi></strong>
      <time role="timer" aria-label={side + " clock"}>
        {Number.isFinite(base) ? display : "—"}
      </time>
    </div>
  );
}

function Board({ game, connection }) {
  const { settings, userId } = useSettings();
  const active = game.status === "active";
  const offset = useServerOffset(Boolean(userId) && active);
  const theme = boardThemes[settings?.boardTheme] || boardThemes.green;
  const result = game.status === "aborted" ? "Aborted" :
    game.result === "1-0" ? "White wins" : game.result === "0-1" ? "Black wins" : "Draw";
  return (
    <div className="watch-table">
      <h1><Label>{active ? "Watching live" : "Game over"}</Label></h1>
      <p className="watch-meta" role="status">
        <b>{control(game)} · {active ? (turn(game) === "white" ? "White" : "Black") + " to move"
          : result + " · " + (game.end_reason || "finished").replaceAll("_", " ")}</b>
        {active && <span><Label>{connection}</Label></span>}
      </p>
      <Player game={game} side="black" offset={offset} />
      <div className="watch-position" role="img" aria-label="Read-only chess position">
        <div inert={true} aria-hidden="true">
          <Chessboard options={{
            id: "spectator-board", position: game.fen, boardOrientation: "white",
            allowDragging: false, allowDrawingArrows: false, showAnimations: false,
            pieces: createCustomPieces(settings?.pieceTheme || "cburnett"),
            darkSquareStyle: { backgroundColor: theme.dark },
            lightSquareStyle: { backgroundColor: theme.light },
          }} />
        </div>
      </div>
      <Player game={game} side="white" offset={offset} />
      <small>Spectator view · Read only{active && !Number.isFinite(offset)
        ? " · Clocks use device time" : ""}</small>
    </div>
  );
}

function Spectate({ id }) {
  const { rows, connection } = useSpectatorFeed(id);
  if (!rows) return <p role="status"><Label>{connection}</Label>…</p>;
  if (!rows.length) return <p>This game is unavailable or its viewing window has ended.</p>;
  return <Board game={rows[0]} connection={connection} />;
}

export default function WatchPage() {
  const { gameId } = useParams();
  const [params]=useSearchParams();
  return (
    <section className="page-content watch-page">
      {!gameId ? <Directory /> : (
        <>
          <Link className="watch-back" to="/watch"><Label>← All live games</Label></Link>
          {params.get("from")==="events" && <Link className="watch-events" to="/watch/events">← Event boards</Link>}
          {uuid.test(gameId)
            ? <Spectate key={gameId} id={gameId.toLowerCase()} />
            : <p>Invalid game link.</p>}
        </>
      )}
    </section>
  );
}
