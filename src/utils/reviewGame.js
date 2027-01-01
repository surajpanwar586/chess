import { Chess } from "chess.js";
import { StockfishEngine } from "./stockfishEngine";

// Heuristic estimates from White's perspective, not measured win rates.
function parseChance(line, turn) {
  const score = line.match(/\bscore (cp|mate) (-?\d+)\b/);
  if (!score || /upperbound|lowerbound/.test(line)) return null;
  const value = Number(score[2]) * (turn === "w" ? 1 : -1);
  if (score[1] === "mate") return value > 0 ? 100 : 0;
  return 100 / (1 + Math.exp(-value / 275));
}

export function gradeMove(move, before, after) {
  const loss = Math.max(0, (before.chance - after.chance) * (move.color === "w" ? 1 : -1));
  const label = move.lan === before.best ? "Best" :
    loss >= 20 ? "Blunder" : loss >= 10 ? "Mistake" :
    loss >= 5 ? "Inaccuracy" : "Good";
  return { label, loss, color: move.color, initialChance: before.chance, chance: after.chance, san: move.san, best: before.best };
}

// One worker per review. Reuse each evaluation for the following move.
export function reviewGame(moves, report, fail) {
  const board = new Chess(moves[0].before);
  const engine = new StockfishEngine();
  let closed = false;
  let timer;
  let index = 0;
  let chance = null;
  let previous;

  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    engine.destroy();
  }

  function error() {
    if (closed) return;
    close();
    fail();
  }

  function arm() {
    clearTimeout(timer);
    timer = setTimeout(error, 30000);
  }

  function accept(current) {
    if (index) report(gradeMove(moves[index - 1], previous, current));
    if (index === moves.length) return close();
    previous = current;
    board.move(moves[index++].san);
    if (board.isGameOver()) {
      if (index !== moves.length) return error();
      const final = board.isCheckmate() ? (board.turn() === "w" ? 0 : 100) : 50;
      return accept({ chance: final });
    }
    search();
  }

  function search() {
    chance = null;
    arm();
    if (!engine.calculateBestMove(board.fen(), 12)) error();
  }

  engine.worker.addEventListener("error", error);
  arm();
  engine.subscribe(line => {
    if (closed) return;
    try {
      if (line === "readyok") return search();
      if (line.startsWith("info ")) {
        chance = parseChance(line, board.turn()) ?? chance;
      }
      if (line.startsWith("bestmove ")) {
        if (chance === null) return error();
        accept({ chance, best: line.split(/\s+/)[1] });
      }
    } catch {
      error();
    }
  });
  return close;
}
