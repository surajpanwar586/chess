import { Label } from "../context/Language";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import { StockfishEngine } from "../utils/stockfishEngine";
import { useSettings } from "../context/useSettings";
import { boardThemes } from "../utils/boardThemes";
import { createCustomPieces } from "../utils/pieceThemes";
import "./LearnExtras.css";
import VideoLessons from "./VideoLessons";
import {videoLessons} from "../utils/videoLessons";

const drills = [
  {
    id: "queen", title: "King and queen vs king",
    fen: videoLessons.find(l=>l.id==="queen").fen,
    goal: "Drive the king to an edge and deliver checkmate.",
    tip: "Use your queen to fence off a rank or file. Leave Black a legal move while your king approaches.",
    article: "Make a smaller box",
    text: [
      "Try Qd7. The queen covers the seventh rank, so the black king cannot leave the eighth. A quiet move has taken away more space than many checks would.",
      "Once the king reaches the edge, stop shrinking the box. Bring your own king close enough to protect the queen. Before each move, find a legal reply for Black. If there is none and the king is not in check, the game is drawn by stalemate."
    ],
  },
  {
    id: "rook", title: "King and rook vs king",
    fen: videoLessons.find(l=>l.id==="rook").fen,
    goal: "Use your king and rook together to give mate.",
    tip: "Try Ra5 to cut off the fifth rank. Keep the rook out of reach, then bring your king closer.",
    article: "Use the rook as a fence",
    text: [
      "A rook on a5 controls the fifth rank from a safe distance. Black must stay on the sixth rank or move farther back. Your king can now approach behind the rook’s line.",
      "When the kings face each other with one square between them, your king guards the route back. A rook check from the side can then force the defender toward the edge. If the defender attacks your rook, slide it to the far side of the same rank."
    ],
  },
  {
    id: "pawn", title: "King and pawn vs king",
    fen: videoLessons.find(l=>l.id==="pawn").fen,
    goal: "Promote your pawn, then finish with checkmate.",
    tip: "Push c7 to c8 and choose a queen. Promotion is only the first step.",
    article: "Look beyond promotion",
    text: [
      "Count the moves to the last rank and see whether the opposing king can reach the promotion square. Here the pawn needs one move and the king on f7 is too far away.",
      "A queen is usually the easiest piece to win with. Check for stalemate before you choose it. In this position Black can still move after c8=Q. Use your new queen to cut off space and your king to support the final check."
    ],
  },
];

export function LearnMenu({ view }) {
  return <nav className="learn-menu" aria-label="Learning sections">
    {["Lessons", "Videos", "Practice", "Articles"].map(label => {
      const id = label.toLowerCase();
      return <Link key={id} aria-current={view === id ? "page" : undefined}
        to={id === "lessons" ? "/learn" : "/learn?view=" + id}><Label>{label}</Label></Link>;
    })}
      <Link to="/learn/glossary">Glossary</Link>
      <Link to="/learn/classroom">Coaches &amp; Classroom</Link>
  </nav>;
}

function outcome(board) {
  if (board.isCheckmate()) return board.turn() === "b" ? "Checkmate! You win." : "Checkmate. Stockfish wins.";
  if (board.isStalemate()) return "Draw by stalemate.";
  if (board.isInsufficientMaterial()) return "Draw by insufficient material.";
  if (board.isThreefoldRepetition()) return "Draw by repetition.";
  return board.isDraw() ? "Draw by the fifty-move rule." : "";
}

function TrainingBoard({ drill }) {
  const { settings } = useSettings();
  const theme = boardThemes[settings?.boardTheme] || boardThemes.green;
  const [moves, setMoves] = useState([]);
  const [selected, select] = useState(null);
  const [promotion, promote] = useState(null);
  const [tip, hint] = useState(false);
  const [engine, setEngine] = useState(null);
  const [failed, fail] = useState(false);
  const [retry, restart] = useState(0);
  const board = new Chess(drill.fen);
  for (const m of moves) board.move(m);
  const result = outcome(board);
  const thinking = !result && board.turn() === "b";
  const locked = Boolean(result || thinking || promotion || failed);
  const fen = board.fen();

  useEffect(() => {
    let worker;
    const timeout = setTimeout(() => fail(true), 30000);
    try {
      worker = new StockfishEngine();
      worker.subscribe(line => {
        if (line === "readyok") {
          clearTimeout(timeout);
          setEngine(worker);
        }
      });
    } catch {
      clearTimeout(timeout);
      const task = setTimeout(() => fail(true), 0);
      return () => clearTimeout(task);
    }
    return () => { clearTimeout(timeout); worker.destroy(); };
  }, [retry]);

  useEffect(() => {
    if (!thinking || !engine || failed) return;
    const timeout = setTimeout(() => fail(true), 20000);
    const off = engine.subscribe(line => {
      if (!line.startsWith("bestmove ")) return;
      clearTimeout(timeout);
      const uci = line.split(/\s+/)[1];
      const reply = new Chess(fen).moves({ verbose: true }).find(m => m.lan === uci);
      if (!reply) fail(true);
      else setMoves(previous => [...previous, reply.san]);
    });
    engine.calculateBestMove(fen, 12);
    return () => { clearTimeout(timeout); off(); };
  }, [engine, thinking, fen, failed]);

  function play(move) {
    promote(null);
    select(null);
    setMoves([...moves, move.san]);
  }

  function attempt(from, to) {
    if (locked || !from || !to) return;
    const options = board.moves({ square: from, verbose: true }).filter(m => m.to === to);
    if (options.length > 1) promote(options);
    else if (options.length) play(options[0]);
    else select(null);
  }

  const styles = {};
  if (selected) {
    styles[selected] = { backgroundColor: "#e7bc54" };
    if (settings?.showLegalMoves !== false) {
      for (const move of board.moves({ square: selected, verbose: true })) {
        styles[move.to] = { backgroundImage: move.captured
          ? "radial-gradient(circle,transparent 58%,rgba(0,0,0,.3) 60%)"
          : "radial-gradient(#14263866 20%,transparent 22%)" };
      }
    }
  }
  return <div className="lesson-grid">
    <div className="lesson-board">
      <Chessboard options={{
        id: "practice-board", position: fen, boardOrientation: "white",
        pieces: createCustomPieces(settings?.pieceTheme || "cburnett"),
        darkSquareStyle: { backgroundColor: theme.dark },
        lightSquareStyle: { backgroundColor: theme.light },
        squareStyles: styles, allowDragging: !locked,
        onPieceDrop: ({ sourceSquare, targetSquare }) => {
          attempt(sourceSquare, targetSquare);
          return false;
        },
        onSquareClick: ({ square }) => {
          if (locked) return;
          if (board.get(square)?.color === "w") select(square === selected ? null : square);
          else if (selected) attempt(selected, square);
        },
      }} />
    </div>
    <article>
      <small>You play White · Stockfish plays Black</small>
      <h2>{drill.title}</h2>
      <p>{drill.goal}</p>
      <strong role="status">{result || (failed ? "Stockfish unavailable." :
        promotion ? "Choose a piece" : thinking ? (engine ? "Stockfish is thinking…" : "Loading Stockfish…") :
        board.isCheck() ? "You are in check" : "White to move")}</strong>
      {failed && <button onClick={() => {
        setEngine(null); fail(false); restart(retry + 1);
      }}>Retry engine</button>}
      {promotion && <div>{promotion.map(m => <button key={m.lan} onClick={() => play(m)}>
        {{ q: "Queen", r: "Rook", b: "Bishop", n: "Knight" }[m.promotion]}
      </button>)}<button onClick={() => promote(null)}><Label>Cancel</Label></button></div>}
      {moves.length > 0 && <p>Last move · {moves.at(-1)}</p>}
      {tip && <p>{drill.tip}</p>}
      <button onClick={() => hint(!tip)}>{tip ? "Hide tip" : "Show tip"}</button>
      <button disabled={!moves.length || thinking} onClick={() => {
        setMoves(moves.slice(0, moves.length % 2 ? -1 : -2));
        select(null); promote(null);
      }}><Label>Undo</Label></button>
    </article>
  </div>;
}

function Practice() {
  const [params, setParams] = useSearchParams();
  const [round, reset] = useState(0);
  const drill = drills.find(d => d.id === params.get("drill")) || drills[0];
  return <>
    <label><Label>Endgame</Label> <select value={drill.id}
      onChange={e => setParams({ view: "practice", drill: e.target.value })}>
      {drills.map(d => <option key={d.id} value={d.id}>{d.title}</option>)}
    </select></label>
    <button onClick={() => reset(round + 1)}><Label>Restart</Label></button>
    <TrainingBoard key={drill.id + round} drill={drill} />
  </>;
}

export function LearnExtras({ view }) {
  return <section className="page-content learn-page">
    <h1><Label>Learn Chess</Label></h1>
    <LearnMenu view={view} />
    {view === "videos" ? <VideoLessons/> : view === "practice" ? <Practice /> : <div className="learn-reading">
      <details open>
        <summary>Opening choices after 1.e4</summary>
        <p>White has taken space and opened a diagonal for the bishop on f1. Black can choose which part of the center to challenge.</p>
        <p>With 1...e5, Black mirrors White and attacks d4. With 1...c5, the Sicilian Defense, Black attacks d4 from the side. With 1...e6, the French Defense, Black prepares to play d5. Try each reply in the lessons and look at which central squares the pawns control.</p>
        <Link to="/learn">Explore opening lessons</Link>
      </details>
      {drills.map(d => <details key={d.id}>
        <summary>{d.article}</summary>
        {d.text.map(p => <p key={p}>{p}</p>)}
        <Link to={"/learn?view=practice&drill=" + d.id}>Practice this endgame</Link>
      </details>)}
    </div>}
  </section>;
}
