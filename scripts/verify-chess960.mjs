import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { start960, castles960, move960 } from "../src/utils/chess960.js";

const starts = new Set();
let count = 0;
for (let id = 0; id < 960; id++) {
  const state = start960(id);
  starts.add(state.fen);
  const row = state.fen.split("/")[0];
  assert(row.indexOf("r") < row.indexOf("k") && row.lastIndexOf("r") > row.indexOf("k"));
  assert.equal((row.lastIndexOf("b") - row.indexOf("b")) % 2, 1);
  // Isolate each original king/rook pair on an unobstructed board.
  for (const rook of state.rights) {
    const rank = rook[1];
    const color = rank === "1" ? "w" : "b";
    const board = new Chess();
    board.clear();
    const king = "abcdefgh"[row.indexOf("k")] + rank;
    board.put({ type: "k", color }, king);
    board.put({ type: "r", color }, rook);
    board.put({ type: "k", color: color === "w" ? "b" : "w" },
      (rook[0] === "e" ? "d" : "e") + (rank === "1" ? "8" : "1"));
    const fen = board.fen().replace(" w ", " " + color + " ");
    const castle = castles960({ fen, rights: [rook] })[0];
    assert(castle, fen);
    const after = new Chess(castle.fen);
    assert.equal(after.get((king < rook ? "g" : "c") + rank)?.type, "k");
    assert.equal(after.get((king < rook ? "f" : "d") + rank)?.type, "r");
    assert.notEqual(after.turn(), color);
    assert.equal(castle.rights.length, 0);
    count++;
  }
}
assert.equal(starts.size, 960);
assert.equal(castles960(start960(3))[0].san, "O-O");
assert.equal(castles960(start960(74))[0].san, "O-O-O");
// Exposed king after rook moves, attacked transit, blocked path, and check.
for (const fen of [
  "4k3/8/8/8/8/8/8/rRK5 w - - 0 1",
  "4kr2/8/8/8/8/8/8/4K2R w - - 0 1",
  "4k3/8/8/8/8/8/8/4KN1R w - - 0 1",
  "k3r3/8/8/8/8/8/8/4K2R w - - 0 1",
]) assert.equal(castles960({ fen, rights: ["b1", "h1"] }).length, 0);
const open = { fen: "4k3/8/8/8/8/8/8/R3K2R w - - 0 1", rights: ["a1", "h1"] };
assert.deepEqual(move960(open, "h1", "h2").rights, ["a1"]);
assert.deepEqual(move960(open, "e1", "f1").rights, []);
console.log(starts.size, "unique starts and", count, "clear-path castling checks passed.");
