import { Chess } from "chess.js";

const outcomes = ["1-0", "1/2-1/2", "0-1"];

// Ignore clocks. Preserve the side to move, castling and legal en passant.
export function positionKey(fen) {
  return fen.split(" ", 4).join(" ");
}

export function parseRecord({ pgn, result, move_number, fen }) {
  if (!outcomes.includes(result) || !pgn?.trim() || pgn.length > 100000) return null;
  try {
    const game = new Chess();
    game.loadPgn(pgn);
    const moves = game.history({ verbose: true });
    if (!moves.length || (move_number != null && moves.length !== move_number) ||
        (fen && game.fen() !== fen)) return null;
    const declared = game.getHeaders().Result;
    if (declared && declared !== "*" && declared !== result) return null;
    return moves;
  } catch {
    return null;
  }
}

export function addRecord(index, moves, result) {
  const seen = new Set();
  for (const move of moves) {
    const key = positionKey(move.before);
    // A repetition should not give one game extra weight.
    if (seen.has(key)) continue;
    seen.add(key);
    const position = index[key] ??= {};
    const counts = position[move.san] ??= [0, 0, 0];
    counts[outcomes.indexOf(result)]++;
  }
}

export function moveStats(index, fen) {
  return Object.entries(index[positionKey(fen)] || {}).map(([san, counts]) => {
    const total = counts.reduce((sum, n) => sum + n, 0);
    const shares = counts.map(n => 100 * n / total);
    const percentages = shares.map(Math.floor);
    const order = [0, 1, 2].sort((a, b) =>
      (shares[b] - percentages[b]) - (shares[a] - percentages[a]));
    const left = 100 - percentages.reduce((sum, n) => sum + n, 0);
    for (const i of order.slice(0, left)) percentages[i]++;
    return { san, total, percentages, counts };
  }).sort((a, b) => b.total - a.total || a.san.localeCompare(b.san));
}
