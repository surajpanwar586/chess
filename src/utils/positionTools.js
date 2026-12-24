import { Chess, validateFen } from "chess.js";

export function checkPosition(fen) {
  const check = validateFen(fen);
  if (!check.ok) throw new Error(check.error);
  const [placement, turn, rights, ep] = fen.split(/\s+/);
  const board = new Chess(fen);
  for (const side of ["w", "b"]) {
    const pieces = placement.replace(side === "w" ? /[^A-Z]/g : /[^a-z]/g, "");
    if (pieces.length > 16 || (pieces.match(/p/gi) || []).length > 8) {
      throw new Error("Too many pieces or pawns for one side.");
    }
    const king = board.findPiece({ type: "k", color: side })[0];
    if (side !== turn && board.isAttacked(king, turn)) {
      throw new Error("The side that just moved cannot be in check. Check the turn and king positions.");
    }
  }
  for (const flag of rights.replace("-", "")) {
    const color = flag === flag.toUpperCase() ? "w" : "b";
    const rank = color === "w" ? "1" : "8";
    const rook = board.get((flag.toLowerCase() === "k" ? "h" : "a") + rank);
    const king = board.get("e" + rank);
    if (king?.type !== "k" || king.color !== color || rook?.type !== "r" || rook.color !== color) {
      throw new Error("Castling rights require the matching king and rook on their starting squares.");
    }
  }
  if (ep !== "-") {
    const pawn = board.get(ep[0] + (turn === "w" ? "5" : "4"));
    if (board.get(ep) || pawn?.type !== "p" || pawn.color === turn ||
        board.get(ep[0] + (turn === "w" ? "7" : "2"))) {
      throw new Error("Invalid en passant target.");
    }
  }
  return board;
}

export function snapshot(board) {
  const moves = board.history({ verbose: true });
  return { moves, start: moves[0]?.before ?? board.fen(), pgn: board.pgn() };
}

export function parseStudy(text) {
  const input = text.trim();
  if (!input || input.length > 100000) throw new Error("Paste one game or position (up to 100,000 characters).");
  if (input.split(/\s+/)[0].split("/").length === 8) return snapshot(checkPosition(input));
  if ((input.match(/^\s*\[Event\s/gm) || []).length > 1) throw new Error("Load one game at a time.");
  const board = new Chess();
  try {
    board.loadPgn(input);
  } catch {
    throw new Error("Cannot read this PGN. Check the move order and starting position.");
  }
  const study = snapshot(board);
  if (!study.moves.length && !board.getHeaders().FEN && !input.includes('[Result "*"]')) throw new Error("No moves found. Paste a PGN game or full FEN.");
  checkPosition(study.start);
  return study;
}

export function editorFen(draft) {
  const ranks = [];
  for (let i = 0; i < 64; i += 8) {
    ranks.push(draft.cells.slice(i, i + 8).join("").replace(/\.+/g, run => String(run.length)));
  }
  const rights = [..."KQkq"].filter(flag => draft.rights.includes(flag)).join("");
  return [ranks.join("/"), draft.turn, rights || "-", draft.ep || "-", draft.half, draft.full].join(" ");
}

export function draftFrom(fen) {
  const [placement, turn, rights, ep, half, full] = fen.split(" ");
  const cells = [...placement.replaceAll("/", "").replace(/\d/g, n => ".".repeat(Number(n)))];
  return { cells, turn, rights, ep, half, full };
}
