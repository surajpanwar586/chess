import { Chess } from "chess.js";

const value = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const gain = move => (value[move.captured] || 0) +
  (move.promotion ? value[move.promotion] - 1 : 0);

// Preview legal replies on a copy. Credit a direct recapture on the same square.
export function coachWarning(fen, candidate) {
  const trial = new Chess(fen);
  const played = trial.move(candidate);
  if (trial.isGameOver()) return null;
  let worst = null;
  for (const reply of trial.moves({ verbose: true })) {
    if (reply.san.endsWith("#")) return { played, reply, mate: true };
    if (!reply.captured || gain(reply) - gain(played) < 2) continue;
    const after = new Chess(reply.after);
    if (after.isDraw()) continue;
    const recovery = after.moves({ verbose: true })
      .filter(move => move.captured && move.to === reply.to)
      .reduce((best, move) => Math.max(best, gain(move)), 0);
    const loss = gain(reply) - gain(played) - recovery;
    if (loss >= 2 && (!worst || loss > worst.loss)) worst = { played, reply, loss };
  }
  return worst;
}
