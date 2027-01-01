import { Label } from "../context/Language";
import { useGameHeartbeat } from "../utils/useGameHeartbeat";
import { useServerOffset } from "../utils/useServerOffset";
import OnlineClock from "../components/OnlineClock";
import { queuePremove, resolvePremove } from "../utils/onlinePremove";
import OpponentPresence from "../components/OpponentPresence";
import OnlineControls from "../components/OnlineControls";
import { submitGameControl } from "../utils/gameControl";
import DailyDeadline from "../components/DailyDeadline";
import GameChat from "../components/GameChat";
import ReportPlayer from "../components/ReportPlayer";
import OpeningName from "../components/OpeningName";
import { Chess } from "chess.js";
import { submitOnlineMove } from "../utils/onlineMove";
import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Chessboard } from "react-chessboard";
import { useSettings } from "../context/useSettings";
import { createGameInvite, joinGameInvite } from "../utils/gameInvite";
import { watchGame } from "../utils/watchGame";
import { boardThemes } from "../utils/boardThemes";
import { createCustomPieces } from "../utils/pieceThemes";
import TimeControlPicker from "../components/TimeControlPicker";
import MatchSearch from "../components/MatchSearch";
import { useMatchmaking } from "../utils/useMatchmaking";
import "./OnlinePage.css";
import EmailSignIn from "../components/EmailSignIn";
import "./PlayComfort.css";

export default function OnlinePage() {
  const { gameId } = useParams();
  const { authReady, userId } = useSettings();
  return (
    <section className="page-content">
      <Link to="/play"><Label>← Back to Play</Label></Link>
      <h1><Label>Play Online</Label></h1>
      {!authReady ? <p role="status"><Label>Checking account…</Label></p> :
        !userId ? (
          <>
            <p><Label>Sign in with Google above to continue in this tab.</Label></p>
            <EmailSignIn />
          </>
        ) : gameId ? (
          <Room key={userId + gameId} gameId={gameId} userId={userId} />
        ) : <CreateInvite key={userId} />}
    </section>
  );
}

function CreateInvite() {
  const { start, cancel, search, notice } = useMatchmaking();
  const [rated, setRated] = useState(false);
  const [timeControl, setTimeControl] = useState("10+0");
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  async function create() {
    if (busy || search) return;
    setBusy(true);
    setError("");
    try {
      const game = await createGameInvite(timeControl);
      if (active.current) navigate("/play/online/" + game.gameId);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="friend-panel">
      {search ? (
        <MatchSearch search={search} onCancel={cancel} />
      ) : (
        <>
          <fieldset className="time-picker" disabled={busy}>
            <legend><Label>Matchmaking mode</Label></legend>
            <div className="time-choices" style={{ gridTemplateColumns: "1fr 1fr" }}>
              {[false, true].map((mode) => (
                <label key={String(mode)}>
                  <input type="radio" name="online-mode" checked={rated === mode}
                    onChange={() => setRated(mode)} />
                  <span>{mode ? "Rated" : "Casual"}</span>
                </label>
              ))}
            </div>
            <small>{rated ? "This game affects your rating." : "Your rating stays unchanged."}</small>
          </fieldset>
          <TimeControlPicker value={timeControl} onChange={setTimeControl} disabled={busy} />
          <button type="button" disabled={busy} onClick={() => {
            setError("");
            start(timeControl, rated);
          }}>
            Find Opponent
          </button>
          <div className="friend-invite">
            <strong><Label>Play a Friend · Casual only</Label></strong>
            <p><Label>You play White. Share the link with one friend to invite them as Black.</Label></p>
            <button type="button" onClick={create} disabled={busy}>
              {busy ? "Creating…" : "Create Game"}
            </button>
          </div>
        </>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

function gameEndMessage(game) {
  if (game.status === "aborted") {
    if (game.end_reason === "invite_expired") {
      return "Invitation expired after 24 hours.";
    }
    if (game.end_reason === "opening_abandoned") {
      return "Game aborted due to inactivity before both players moved. No winner.";
    }
    return "Game aborted";
  }

  if (game.status !== "finished") return "";

  const result = game.result === "1-0" ? "White wins" :
    game.result === "0-1" ? "Black wins" : "Draw";

  if (game.end_reason === "daily_timeout") return result + " on time · Daily Chess";
  if (game.end_reason === "timeout") {
    return result + " on time";
  }
  if (game.end_reason === "timeout_insufficient_material") {
    return "Draw on time · Insufficient mating material";
  }
  return result + " · " + game.end_reason.replaceAll("_", " ");
}

export function Room({ gameId, userId, onBoardUpdate, visible = true }) {
  const simul = Boolean(onBoardUpdate);
  const matchmaking = useMatchmaking();
  const queenKey = "chess-online-auto-queen:" + userId;
  const [autoQueen, setAutoQueen] = useState(() => {
    try {
      return localStorage.getItem(queenKey) === "true";
    } catch {
      return false;
    }
  });

  function toggleQueen(event) {
    const checked = event.target.checked;
    setAutoQueen(checked);
    try {
      localStorage.setItem(queenKey, String(checked));
    } catch {
      // The setting still works in this room when browser storage is blocked.
    }
  }

  const { settings } = useSettings();
  const [game, setGame] = useState(null);
  const serverOffset = useServerOffset(
  game?.status === "active"
);
useGameHeartbeat(
  game?.status === "active" ? game.id : null
);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [attempt, setAttempt] = useState(0);
  const theme = boardThemes[settings.boardTheme] || boardThemes.green;
  const url = window.location.origin + "/play/online/" + gameId;
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);

  const chess = useMemo(() => game ? new Chess(game.fen) : null, [game]);
  const [selection, setSelection] = useState(null);
  const [choice, setChoice] = useState(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [warning, setWarning] = useState("");

  const [preview, setPreview] = useState(null);
  const [connection, setConnection] = useState("syncing");
  const watcher = useRef(null);
  const ended = game?.status === "finished" || game?.status === "aborted";

  const [sending, setSending] = useState(false);
  const navigate = useNavigate();
  const previousRematch = useRef(undefined);
  const rematchId = game?.rematch_game_id;

  useEffect(() => {
    // Only follow a newly accepted offer. A historical game may already
    // have a linked successor when the room first opens.
    if (rematchId === undefined) return;
    const wasUnlinked = previousRematch.current === null;
    previousRematch.current = rematchId;
    if (!simul && wasUnlinked && rematchId && rematchId !== gameId) {
      navigate("/play/online/" + rematchId, { replace: true });
    }
  }, [gameId, rematchId, navigate, simul]);

  useEffect(() => {
    onBoardUpdate?.(gameId, { game, connection, error, busy, sending, serverOffset });
  }, [gameId, game, connection, error, busy, sending, serverOffset, onBoardUpdate]);

  function accept(next) {
    // Offers and replies change state_version even when no piece moves.
    setGame((prev) => {
      if (prev && next.state_version <= prev.state_version) return prev;
      // Some move and control responses omit this immutable field.
      return { ...next, rated: next.rated ?? prev?.rated, pgn: next.pgn ?? prev?.pgn };
    });
  }

  const [queued, setQueued] = useState(null);

    const handlePremove = useEffectEvent(() => {
    if (!queued) return;

    if (
      !game ||
      error ||
      connection !== "live" ||
      !navigator.onLine
    ) {
      setQueued(null);
      return;
    }

    const side = game.white_id === userId ? "w" : "b";

    const next = resolvePremove(
      queued,
      game,
      chess,
      side
    );

    if (next === "waiting") return;

    setQueued(null);

    if (next && !pending.current) {
      void play(next);
    } else {
      setWarning("Premove cancelled.");
    }
  });

  useEffect(() => {
    if (!queued) return;

    let cancelled = false;

    queueMicrotask(() => {
      if (!cancelled) {
        handlePremove();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [queued, game, connection, error]);

  async function control(action) {
    if (!connected || pending.current || busy || sending) return;
    if (action === "resign" && !window.confirm("Resign and give your opponent the win?")) return;
    if (action === "abort" && !window.confirm("Abort this game without a result?")) return;
    pending.current = true;
    setQueued(null);
    setSending(true);
    setWarning("");
    setSelection(null);
    setChoice(null);
    try {
      const saved = await submitGameControl(game, action);
      if (saved && !game.daily_days) accept(saved);
      else await watcher.current?.refresh();
    } catch (err) {
      setWarning(err.message);
      await watcher.current?.refresh();
    } finally {
      pending.current = false;
      setSending(false);
    }
  }

  async function play(move) {
    if (!myTurn || pending.current || !connected) return;
    const projected = new Chess(game.fen);
    const { from, to, promotion } = move;
    projected.move({ from, to, promotion });
    setPreview({ ply: game.move_number, fen: projected.fen() });
    pending.current = true;
    setBusy(true);
    setSelection(null);
    setChoice(null);
    setWarning("");
    try {
      const saved = await submitOnlineMove(game.id, game.move_number, move);
      // The Session 29 move endpoint omits state_version. Read the complete row
      // so an intervening offer or game ending cannot be lost.
      if (!game.daily_days && Number.isSafeInteger(saved.state_version)) accept(saved);
      else await watcher.current?.refresh();
    } catch (err) {
      setWarning(err.message);
      setConnection((state) => state === "offline" ? state : "syncing");
      watcher.current?.refresh();
    } finally {
      setPreview(null);
      pending.current = false;
      setBusy(false);
    }
  }

  useEffect(() => {
    // Keep listening after the result so both players can arrange a rematch.
    let active = true;
    let joining = false;
    function resumeJoin() {
      if (!active || joining || watcher.current) return;
      setError("");
      void start();
    }
    async function start() {
      if (!navigator.onLine) {
        setConnection("offline");
        return;
      }
      joining = true;
      setConnection("syncing");
      try {
        // A simul host already owns these invitations. Restoring a board must never claim a seat.
        if (!simul) await joinGameInvite(gameId);
        if (!active) return;
        watcher.current = watchGame(gameId, userId, accept, setConnection, setError);
      } catch (err) {
        if (!active) return;
        if (!navigator.onLine) setConnection("offline");
        else setError(err.message);
      } finally {
        joining = false;
      }
    }
    window.addEventListener("online", resumeJoin);
    start();
    return () => {
      window.removeEventListener("online", resumeJoin);
      active = false;
      watcher.current?.stop();
      watcher.current = null;
    };
  }, [gameId, userId, attempt, simul]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Link copied.");
    } catch {
      setNotice("Select the link above and copy it manually.");
    }
  }

  if (!visible) return game?.status === "active" && connection === "live" && !error
    ? <div hidden><OpponentPresence gameId={game.id} color={game.white_id === userId ? "white" : "black"} /></div>
    : null;
  if (error) return (
    <div className="friend-panel">
      <p role="alert">{error}</p>
      <button type="button" onClick={() => {
        setError("");
        setGame(null);
        setConnection("syncing");
        setAttempt((n) => n + 1);
      }}><Label>Retry</Label></button>
    </div>
  );
  if (!game) return <p role="status">{connection === "offline"
    ? "Offline. Waiting for your connection…" : "Opening game…"}</p>;

  const white = game.white_id === userId;
  const color = white ? "w" : "b";
  const myTurn = game.status === "active" && chess.turn() === color;
  const selected = selection?.ply === game.move_number ? selection.square : null;
  const promotion = myTurn && choice?.ply === game.move_number ? choice : null;
  const connected = connection === "live" || connection === "fallback";
  const enabled = connected && myTurn && !busy && !sending && !promotion;
  const planning = connection === "live"
    && game.status === "active"
    && !myTurn && !busy && !sending;

  const showPreview = !ended && preview?.ply === game.move_number;
  const squareStyles = {};
  if (planning && queued) {
    for (const sq of [queued.from, queued.to]) {
      squareStyles[sq] = {
        backgroundColor: "#e66a79"
      };
    }
  }

  if (planning && selected) {
    squareStyles[selected] = {
      backgroundColor: "#e7bd52"
    };
  }

  if (selected && enabled) {
    squareStyles[selected] = { backgroundColor: "#e7bd52" };
    if (settings.showLegalMoves) {
      for (const move of chess.moves({ square: selected, verbose: true })) {
        squareStyles[move.to] = move.captured
          ? { boxShadow: "inset 0 0 0 5px #10223e88" }
          : { backgroundImage: "radial-gradient(#10223e88 23%, transparent 25%)" };
      }
    }
  }

  function choose(from, to) {
    if (!(enabled || planning) || !to || pending.current) return;
    setWarning("");
    if (chess.get(to)?.color === color) {
      setSelection(selected === to ? null : { square: to, ply: game.move_number });
      return;
    }
    if (!from) return;
    if (planning) {
      const plan = queuePremove(
        game, chess, color, from, to, "q"
      );

      setSelection(null);
      setQueued(plan);

      if (!plan) setWarning("Invalid premove.");

      return;
    }

    const move = chess.moves({ square: from, verbose: true }).find((m) => m.to === to);
    if (!move) {
      setSelection(null);
      setWarning("Illegal move. Choose another square.");
    } else if (move.promotion && autoQueen) {
      play({ from, to, promotion: "q" });
    } else if (move.promotion) {
      setChoice({ from, to, ply: game.move_number });
    } else {
      play(move);
    }
  }

  const turn = myTurn ? "Your turn" : "Opponent’s turn";
  return (
    <div className="friend-room">
      <div className="friend-panel">
        <strong>You play {white ? "White" : "Black"}</strong>
        <OpeningName fen={game.fen} pgn={game.pgn} ply={game.move_number} />
        {game.daily_days && <DailyDeadline game={game} userId={userId} offset={serverOffset} />}
        {!game.daily_days && Number.isInteger(game.initial_time_seconds) && Number.isInteger(game.increment_seconds) && (
          <small>
            {game.rated ? "Rated" : "Casual"} · {game.initial_time_seconds / 60}+{game.increment_seconds}
          </small>
        )}
        {game.status === "active" && connection === "live" && (
          <OpponentPresence gameId={game.id} color={white ? "white" : "black"} />
        )}
        {connection !== "live" && (
          <small role="status">{connection === "offline" ? "Offline. Moves paused."
            : connection === "fallback" ? "Live connection unavailable. Checking every 5 seconds."
            : "Updating position…"}</small>
        )}
        {game.status === "waiting" ? (
          <>
            <p role="status"><Label>Waiting for your friend…</Label></p>
            <label>Invitation link
              <input readOnly value={url} onFocus={(e) => e.target.select()} />
            </label>
            <button type="button" onClick={copy}><Label>Copy Invitation Link</Label></button>
            {notice && <span role="status">{notice}</span>}
            {local && <small>This link works on this computer only.</small>}
          </>
        ) : (
          <>
            <p role="status">
              {game.status === "active"
                ? busy
                  ? "Saving move…"
                  : turn + (chess.inCheck() ? " · Check" : "")
                : gameEndMessage(game)}
            </p>
            {planning && queued && (
              <button
                type="button"
                onClick={() => {
                  setQueued(null);
                  setSelection(null);
                }}
              >
                Cancel premove {queued.from} → {queued.to}
                {queued.promotion ? "=Q" : ""}
              </button>
            )}

            {promotion && (
              <div className="friend-promotion" role="group" aria-label="Promote pawn">
                <strong>Promote pawn</strong>
                {Object.entries({ q: "Queen", r: "Rook", b: "Bishop", n: "Knight" })
                  .map(([piece, name]) => (
                    <button key={piece} type="button"
                      disabled={!connected} onClick={() => play({ ...promotion, promotion: piece })}>
                      {name}
                    </button>
                  ))}
                <button type="button" onClick={() => setChoice(null)}><Label>Cancel</Label></button>
              </div>
            )}
          </>
        )}
        {game.status === "active" && !promotion && (
          <label className="queen-choice">
            <input type="checkbox" checked={autoQueen} onChange={toggleQueen} />
            Auto-queen on my turn
          </label>
        )}
        {!promotion && !(simul && ended) && (matchmaking.search ? (
          <MatchSearch search={matchmaking.search} onCancel={matchmaking.cancel} />
        ) : (
          <>
            <OnlineControls game={game} userId={userId}
              disabled={!connected || busy || sending} onAction={control} />
            {ended && !game.daily_days && !game.rematch_game_id && !game.rematch_offered_by && (
              <button type="button" disabled={busy || sending}
                onClick={() => matchmaking.start(
                  game.initial_time_seconds / 60 + "+" + game.increment_seconds, game.rated === true
                )}>
                {game.rated ? "New Opponent · Rated" : "New Opponent"}
              </button>
            )}
          </>
        ))}
        {matchmaking.notice && <p role="status">{matchmaking.notice}</p>}
        {sending && <small role="status">Sending…</small>}
        {(game.status === "active" || game.status === "finished") && (
          <GameChat key={game.id+userId} gameId={game.id} userId={userId}
            opponentId={white ? game.black_id : game.white_id} />
        )}
        {game.white_id && game.black_id && <ReportPlayer player={white ? game.black_id : game.white_id}
          name={white ? "Black" : "White"} gameId={game.id} />}
        {warning && <p role="alert">{warning}</p>}
      </div>
      <div className="friend-board">
  <OnlineClock
  game={game}
  side={white ? "black" : "white"}
  mine={false}
  offset={serverOffset}
/>

  <Chessboard options={{
          id: "online-preview",
          showAnimations: !showPreview,
          position: showPreview ? preview.fen : game.fen,
          boardOrientation: white ? "white" : "black",
          allowDragging: enabled || planning,
          canDragPiece: ({ square }) => (enabled || planning) && chess.get(square)?.color === color,
          onSquareClick: ({ square }) => choose(selected, square),
          onPieceDrop: ({ sourceSquare, targetSquare }) => {
            choose(sourceSquare, targetSquare);
            return false;
          },
          squareStyles,
          pieces: createCustomPieces(settings.pieceTheme),
          darkSquareStyle: { backgroundColor: theme.dark },
          lightSquareStyle: { backgroundColor: theme.light },
        }} />

        <OnlineClock
  game={game}
  side={white ? "white" : "black"}
  mine={true}
  offset={serverOffset}
/>
      </div>
    </div>
  );
}
