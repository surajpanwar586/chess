import { Chess } from "chess.js";

const files = "abcdefgh";
const home = colour => colour === "w" ? "1" : "8";

// Scharnagl numbering. Keep standard castling flags off in chess.js.
export function start960(number) {
  if (!Number.isInteger(number) || number < 0 || number > 959) throw new RangeError("Use 0–959");
  let n = number;
  const row = Array(8).fill("");
  const free = () => row.flatMap((p, i) => p ? [] : [i]);
  row[2 * (n % 4) + 1] = "B";
  n = Math.floor(n / 4);
  row[2 * (n % 4)] = "B";
  n = Math.floor(n / 4);
  row[free()[n % 6]] = "Q";
  n = Math.floor(n / 6);
  const empty = free();
  for (let i = 0; i < 4; i++) {
    if (n < 4 - i) {
      row[empty[i]] = row[empty[i + 1 + n]] = "N";
      break;
    }
    n -= 4 - i;
  }
  const [left, king, right] = free();
  row[left] = row[right] = "R";
  row[king] = "K";
  const rank = row.join("");
  return {
    fen: rank.toLowerCase() + "/pppppppp/8/8/8/8/PPPPPPPP/" + rank + " w - - 0 1",
    rights: [left, right].flatMap(i => [files[i] + "1", files[i] + "8"]),
    san: "",
  };
}

function path(a, b) {
  return files.slice(Math.min(a,b), Math.max(a,b) + 1).split("");
}

export function castles960(state) {
  const board = new Chess(state.fen);
  const side = board.turn();
  const enemy = side === "w" ? "b" : "w";
  const rank = home(side);
  const king = board.findPiece({ type: "k", color: side })[0];
  if (king?.[1] !== rank || board.inCheck()) return [];
  const k = files.indexOf(king[0]);
  const options = [];
  for (const rook of state.rights) {
    const piece = board.get(rook);
    if (rook[1] !== rank || piece?.type !== "r" || piece.color !== side) continue;
    const r = files.indexOf(rook[0]);
    const short = r > k;
    const end = short ? 6 : 2;
    const rookEnd = short ? 5 : 3;
    const transit = path(k, end);
    const clear = [...transit, ...path(r, rookEnd)];
    if (clear.some(f => f !== king[0] && f !== rook[0] && board.get(f + rank))) continue;

    // Check transit with the king lifted, then recheck after the rook moves.
    const test = new Chess(state.fen);
    test.remove(king);
    if (transit.some(f => test.isAttacked(f + rank, enemy))) continue;
    test.remove(rook);
    test.put({ type: "r", color: side }, files[rookEnd] + rank);
    test.put({ type: "k", color: side }, files[end] + rank);
    if (test.inCheck()) continue;
    const parts = state.fen.split(" ");
    const fen = [test.fen().split(" ")[0], enemy, "-", "-", Number(parts[4]) + 1,
      Number(parts[5]) + (side === "b" ? 1 : 0)].join(" ");
    const next = new Chess(fen);
    const suffix = next.isCheckmate() ? "#" : next.inCheck() ? "+" : "";
    options.push({ king, rook, short, fen, san: (short ? "O-O" : "O-O-O") + suffix,
      rights: state.rights.filter(square => square[1] !== rank) });
  }
  return options;
}

export function move960(state, from, to, promotion = "q") {
  const castle = castles960(state).find(c => c.king === from && c.rook === to);
  if (castle) return castle;
  const board = new Chess(state.fen);
  let move;
  try {
    move = board.move({ from, to, promotion });
  } catch {
    return null;
  }
  const rights = state.rights.filter(s => s !== from && s !== to &&
    !(move.piece === "k" && s[1] === home(move.color)));
  return { fen: board.fen(), san: move.san, rights };
}

function key(state) {
  return state.fen.split(" ").slice(0, 4).join(" ") + "/" + state.rights.join("");
}

export function result960(history) {
  const state = history.at(-1);
  const board = new Chess(state.fen);
  if (board.isCheckmate()) return board.turn() === "w" ? "Black wins by checkmate" : "White wins by checkmate";
  if (board.isStalemate() && !castles960(state).length) return "Draw by stalemate";
  if (board.isInsufficientMaterial()) return "Draw by insufficient material";
  if (board.isDrawByFiftyMoves()) return "Draw by fifty-move rule";
  const current = key(state);
  if (history.filter(s => key(s) === current).length >= 3) return "Draw by repetition";
  return "";
}
