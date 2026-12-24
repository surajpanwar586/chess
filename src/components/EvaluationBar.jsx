import { useEffect, useState } from "react";
import { Chess } from "chess.js";
import { StockfishEngine } from "../utils/stockfishEngine";
import "./EvaluationBar.css";

function readScore(line, sign) {
  const match = line.match(/\bscore (cp|mate) (-?\d+)\b/);
  if (!match || /upperbound|lowerbound/.test(line)) return null;
  const score = sign * Number(match[2]);
  if (match[1] === "mate") {
    return { label: (score > 0 ? "White" : "Black") + " mates in " + Math.abs(score),
      white: score > 0 ? 100 : 0 };
  }
  return {
    label: (score > 0 ? "+" : "") + (score / 100).toFixed(2),
    white: 50 + 48 * Math.tanh(score / 500),
  };
}

function variation(fen, line, score) {
  const pv = line.split(/\s+pv\s+/)[1];
  if (!pv) return null;
  const board = new Chess(fen);
  const moves = [];
  let arrow;
  for (const uci of pv.trim().split(/\s+/).slice(0, 6)) {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) break;
    const number = board.moveNumber();
    const prefix = board.turn() === "w" ? number + ". " : moves.length ? "" : number + "... ";
    try {
      const move = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      arrow ??= { startSquare: move.from, endSquare: move.to, color: "#169861" };
      moves.push(prefix + move.san);
    } catch {
      break;
    }
  }
  return arrow ? { ...score, arrow, text: moves.join(" ") } : null;
}

// Mounted with a new key for each analysis position.
export default function EvaluationBar({ fen, orientation, gameOver, onSuggestion }) {
  const [evaluation, setEvaluation] = useState(null);
  const whiteTurn = fen.split(" ")[1] === "w";

  useEffect(() => {
    if (gameOver) return;
    let engine;
    const count = Math.min(3, new Chess(fen).moves().length);
    let depth = -1;
    let lines = [];
    let closed = false;
    const fail = () => {
      if (closed) return;
      onSuggestion(null);
      setEvaluation({ label: "Engine unavailable", white: 50 });
    };
    const timer = setTimeout(() => {
      try {
        engine = new StockfishEngine();
        engine.worker.addEventListener("error", fail);
        engine.subscribe((line) => {
          if (closed) return;
          if (line === "readyok") {
            engine.send("setoption name MultiPV value 3");
            engine.calculateBestMove(fen, 14);
            return;
          }
          const score = readScore(line, whiteTurn ? 1 : -1);
          const rank = Number(line.match(/\bmultipv (\d+)/)?.[1] ?? 1);
          const current = Number(line.match(/\bdepth (\d+)/)?.[1]);
          if (!score || !Number.isFinite(current) || current < depth ||
              rank < 1 || rank > count) return;
          if (current > depth) {
            depth = current;
            lines = [];
          }
          const entry = variation(fen, line, score);
          if (!entry) return;
          lines[rank - 1] = entry;
          // Publish a complete set so scores and moves stay together.
          if (lines.filter(Boolean).length === count) {
            setEvaluation({ ...lines[0], lines: [...lines] });
            onSuggestion({ fen, arrow: lines[0].arrow });
          }
        });
      } catch {
        fail();
      }
    }, 150);
    return () => {
      closed = true;
      clearTimeout(timer);
      engine?.destroy();
    };
  }, [fen, gameOver, whiteTurn, onSuggestion]);

  let result = evaluation ?? { label: "Evaluating…", white: 50 };
  if (gameOver) {
    result = new Chess(fen).isCheckmate()
      ? { label: whiteTurn ? "Black wins" : "White wins", white: whiteTurn ? 0 : 100 }
      : { label: "Draw", white: 50 };
  }
  const flipped = orientation === "black";
  return (
    <div className="analysis-eval" role="group" aria-label="Stockfish evaluation">
      <div>
        <span>{flipped ? "Black" : "White"}</span>
        <strong>Stockfish · {result.label}</strong>
        <span>{flipped ? "White" : "Black"}</span>
      </div>
      <div className="analysis-eval-track" aria-hidden="true">
        <div style={{ width: result.white + "%", marginLeft: flipped ? "auto" : 0 }} />
      </div>
      {result.lines && (
        <ol className="analysis-lines" aria-label="Best lines">
          {result.lines.map((item, index) => (
            <li key={index}><strong>{item.label}</strong> {item.text}</li>
          ))}
        </ol>
      )}
    </div>
  );
}
