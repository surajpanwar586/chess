import { Chess } from "chess.js";

export function solve(row: {fen: string; moves: string}, history: string[], move: string) {
  const line = row.moves.split(" ");
  if (history.length % 2 || history.length >= line.length ||
      history.some((m, i) => m !== line[i])) return { error: "Invalid puzzle position." };
  const board = new Chess(row.fen);
  for (const step of history) board.move(step);
  try {
    const played = board.move(move);
    if (played.lan !== move) return { correct: false };
  } catch {
    return { correct: false };
  }
  // A different legal mating move also solves a mate-in-one.
  if (move !== line[history.length] && !(line.length === 1 && board.isCheckmate())) {
    return { correct: false };
  }
  const reply = line[history.length + 1];
  if (reply) board.move(reply);
  return { correct: true, reply: reply || null, solved: !reply };
}
