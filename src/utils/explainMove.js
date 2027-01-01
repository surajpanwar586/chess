import { Chess } from "chess.js";
import { coachWarning } from "./coach.js";

const pieces = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

// Only describe a missed fork when Stockfish recommends the alternative.
function knightFork(move, best) {
  if (!best || best === move.lan) return null;
  const board = new Chess(move.before);
  const choice = board.moves({ verbose: true }).find(m => m.lan === best);
  if (choice?.piece !== "n" || !choice.san.endsWith("+")) return null;
  const next = new Chess(choice.after);
  if (next.moves({ verbose: true }).some(m => m.to === choice.to)) return null;
  for (const type of ["q", "r"]) {
    for (const square of next.findPiece({ color: next.turn(), type })) {
      if (next.attackers(square, move.color).includes(choice.to)) {
        return choice.san + " checks the king and attacks the " + pieces[type] + " on " + square + " at the same time. This is a knight fork.";
      }
    }
  }
  return null;
}

export function explainMove(move, best) {
  if (!move) return null;
  const opponent = move.color === "w" ? "Black" : "White";
  const warning = coachWarning(move.before, move.san);
  if (warning?.mate) return opponent + " can checkmate immediately with " + warning.reply.san + ".";
  if (warning) {
    const { reply } = warning;
    const target = pieces[reply.captured] + " on " + reply.to;
    const canRecapture = new Chess(reply.after).moves({ verbose: true })
      .some(m => m.captured && m.to === reply.to);
    if (!canRecapture) {
      return "The " + target + " is hanging. " + opponent + " can play " + reply.san + " and the capturing piece cannot be taken back immediately.";
    }
    return opponent + " can play " + reply.san + " to take the " + target + ". Even after an immediate recapture, " + opponent + " gains material.";
  }
  return knightFork(move, best);
}
