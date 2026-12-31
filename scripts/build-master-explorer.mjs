import { readFileSync, writeFileSync } from "node:fs";
import { addRecord, parseRecord } from "../src/utils/explorer.js";
import { identifyOpening } from "../src/utils/openingBook.js";

// Download the two CC0 PGNs listed in public/CREDITS.md, then pass both paths.
const paths = process.argv.slice(2);
if (paths.length !== 2) throw new Error("Expected the Tal and Fischer PGN paths");
const index = {};
const book = JSON.parse(readFileSync("public/openings.json", "utf8"));
const archive = [];
const seen = new Set();
let duplicates = 0, skipped = 0;
for (const path of paths) {
  const text = readFileSync(path, "utf8").replace(/\r\n?/g, "\n")
    .replace(/^vent "/gm, '[Event "'); // Broken Curacao Candidates header in Tal file.
  for (const block of text.trim().split(/\n\s*\n(?=\[)/)) {
    const result = block.match(/^\[Result "([^"]+)"\]/m)?.[1];
    const moves = parseRecord({ pgn: block, result });
    if (!moves) { skipped++; continue; }
    const signature = moves[0].before + " " + moves.map(move => move.san).join(" ");
    if (seen.has(signature)) { duplicates++; continue; }
    seen.add(signature);
    addRecord(index, moves, result);
    // Keep factual tags and main-line moves only. Discard notes and analysis.
    const tags = Object.fromEntries([...block.matchAll(/^\[(White|Black|Date|Event|Round|Site) "([^"]*)"\]/gm)]
      .map(([, key, value]) => [key, value]));
    const headers = Object.entries({ ...tags, Result: result })
      .map(([key, value]) => `[${key} "${value}"]`).join("\n");
    const line = moves.map((move, i) => (i % 2 ? "" : (i / 2 + 1) + ". ") + move.san).join(" ");
    archive.push({
      id: "master-" + archive.length, white: tags.White, black: tags.Black,
      date: tags.Date.replaceAll(".", "-"), result,
      opening: identifyOpening(book, moves)?.join(" · ") || "",
      move_number: moves.length, fen: moves.at(-1).after,
      pgn: headers + "\n\n" + line + " " + result,
    });
  }
}
if (!seen.size) throw new Error("No valid games");
writeFileSync("public/master-games.json", "[\n" + archive.map(game => JSON.stringify(game)).join(",\n") + "\n]\n");
writeFileSync("public/master-explorer.json", JSON.stringify(index, null, 0).replaceAll('},"', '},\n"') + "\n");
console.log({ games: seen.size, duplicates, skipped, positions: Object.keys(index).length });
