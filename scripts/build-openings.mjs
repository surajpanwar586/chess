// Run from the chess project: node scripts/build-openings.mjs ../chess-openings
// Opening names and lines: https://github.com/lichess-org/chess-openings (CC0-1.0).
import { Chess } from "chess.js";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const source = resolve(process.argv[2] || join(root, "../chess-openings"));
const target = join(root, "public", "openings.json");
const positions = new Map();
let total = 0;
let maxPly = 0;

// Keep the side to move, castling rights and legal en passant square.
// Ignore the halfmove and fullmove counters so transpositions match.
function key(game) {
  return game.fen().split(" ", 4).join(" ");
}

for (const letter of "abcde") {
  const file = letter + ".tsv";
  const lines = readFileSync(join(source, file), "utf8")
    .replace(/^\uFEFF/, "").split(/\r?\n/);
  if (lines[0].trim() !== "eco\tname\tpgn") throw Error("Unexpected header in " + file);
  const before = total;
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const [eco, name, pgn] = lines[i].split("\t").map((v) => v.trim());
    try {
      if (!/^[A-E][0-9]{2}$/.test(eco) || !name || !pgn) throw Error("Incomplete entry");
      const game = new Chess();
      game.loadPgn(pgn);
      const ply = (game.moveNumber() - 1) * 2 + Number(game.turn() === "b");
      if (ply < 1) throw Error("No moves");
      maxPly = Math.max(maxPly, ply);
      const fen = key(game);
      // Prefer the shortest named route to a shared position, then file order.
      if (!positions.has(fen) || ply < positions.get(fen).ply) {
        positions.set(fen, { eco, name, ply });
      }
      total++;
    } catch (error) {
      throw Error(file + " line " + (i + 1) + ": " + error.message);
    }
  }
  if (total === before) throw Error("No openings in " + file);
  console.log(file, total - before, "entries");
}

const probe = new Chess();
probe.move("e4");
probe.move("c5");
const match = positions.get(key(probe));
if (match?.name !== "Sicilian Defense") {
  throw Error("Sicilian Defense check failed. Existing output was left untouched.");
}
const data = {
  source: "https://github.com/lichess-org/chess-openings",
  license: "CC0-1.0",
  maxPly,
  positions: Object.fromEntries(Array.from(positions, ([fen, v]) => [fen, [v.eco, v.name]])),
};
const json = JSON.stringify(data) + "\n";
mkdirSync(join(root, "public"), { recursive: true });
const temp = target + "." + process.pid + ".tmp";
writeFileSync(temp, json, { flag: "wx" });
renameSync(temp, target);
console.log("Entries:", total, "| Unique positions:", positions.size, "| Max ply:", maxPly);
console.log("1. e4 c5 ->", match.eco, match.name);
console.log("Created public/openings.json (" + Buffer.byteLength(json) + " bytes)");
