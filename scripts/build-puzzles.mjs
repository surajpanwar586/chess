// Run from the chess repository. The CC0 archive and output stay in its parent.
import { createReadStream } from "node:fs";
import { access, open, rename, rm, stat, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { pipeline } from "node:stream/promises";
import * as zlib from "node:zlib";
import { Chess } from "chess.js";

const source = "https://database.lichess.org/lichess_db_puzzle.csv.zst";
const archive = resolve("../lichess_db_puzzle.csv.zst");
const output = resolve("../chess-puzzles-10000.csv");
const bands = ["Under 1000", "1000–1399", "1400–1799", "1800–2199", "2200+"];
const pools = bands.map(() => []);
const quota = 2000;
const headers = ["id", "fen", "moves", "rating", "popularity", "plays", "themes"];
const order = (a, b) => b.score - a.score || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

const csvHeader = "PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes";
const fresh = resolve("../lichess-puzzles-recovered.csv.zst");

async function format(path) {
  const file = await open(path, "r");
  try {
    const bytes = Buffer.alloc(256);
    const { bytesRead } = await file.read(bytes, 0, bytes.length, 0);
    const prefix = bytes.toString("utf8", 0, bytesRead).replace(/^\uFEFF/, "").trimStart();
    const magic = bytes.toString("hex", 0, 4);
    if (magic === "28b52ffd" || /^5[0-9a-f]2a4d18$/.test(magic)) return "zstd";
    if (prefix.startsWith(csvHeader)) return "csv";
    if (magic.startsWith("1f8b")) return "gzip";
    if (!bytesRead) throw new Error("Empty file.");
    if (prefix.startsWith("<")) throw new Error("Received a web page instead of puzzle data.");
    throw new Error("Unrecognized file format. First four bytes: " + magic);
  } finally {
    await file.close();
  }
}

async function scan(path) {
  const type = await format(path);
  console.log("Reading", path, type, (await stat(path)).size, "bytes");
  const streams = [createReadStream(path)];
  if (type === "zstd") streams.push(zlib.createZstdDecompress({
    params: { [zlib.constants.ZSTD_d_windowLogMax]: 29 },
  }));
  if (type === "gzip") streams.push(zlib.createGunzip());
  for (const pool of pools) pool.length = 0;
  let count = 0;
  let hasHeader = false;
  function consume(line) {
    if (!hasHeader) {
      if (line.replace(/^\uFEFF/, "").split(",", 8).join(",") !== csvHeader) {
        throw new Error("Unexpected Lichess CSV header.");
      }
      hasHeader = true;
      return;
    }
    if (++count % 1000000 === 0) console.log(count, "rows scanned");
    const [id, fen, moves, r, , p, n, themes] = line.split(",", 8);
    if (!/^[A-Za-z0-9]{5}$/.test(id) || !/^[a-zA-Z0-9 ]+$/.test(themes || "") ||
        !/^\d+$/.test(r) || !/^\d+$/.test(p) || !/^\d+$/.test(n)) return;
    const rating = Number(r), popularity = Number(p), plays = Number(n);
    if (rating < 1 || rating > 5000 || popularity < 75 || popularity > 100 || plays < 50) return;
    const index = rating < 1000 ? 0 : rating < 1400 ? 1 : rating < 1800 ? 2 : rating < 2200 ? 3 : 4;
    const pool = pools[index];
    pool.push({ id, fen, moves, rating, popularity, plays, themes,
      score: popularity + 4 * Math.log10(plays) });
    if (pool.length >= 8000) pool.sort(order).length = 4000;
  }
  // A single pipeline propagates errors, including errors at the end of a frame.
  await pipeline(...streams, async function readRows(chunks) {
    let tail = "";
    const decoder = new TextDecoder();
    for await (const chunk of chunks) {
      const rows = (tail + decoder.decode(chunk, { stream: true })).split("\n");
      tail = rows.pop();
      if (tail.length > 100000) throw new Error("Invalid CSV row length.");
      for (const row of rows) consume(row.trimEnd());
    }
    tail += decoder.decode();
    if (tail.trim()) consume(tail.trimEnd());
  });
  if (type === "zstd" && streams[1].bytesWritten !== (await stat(path)).size) {
    throw new Error("The Zstandard decoder stopped before the end of the archive.");
  }
  if (!hasHeader || count < quota * bands.length) throw new Error("Incomplete CSV.");
  console.log("Source rows:", count);
}

async function readSource() {
  const custom = process.argv[2];
  if (custom) return scan(resolve(custom));
  for (const path of [fresh, archive, resolve("../lichess_db_puzzle.csv")]) {
    try {
      await scan(path);
      return;
    } catch (err) {
      if (err.code === "ENOENT") continue;
      console.warn("Skipping", path, "-", err.message);
      if (err.code === "EACCES" || err.code === "EPERM") throw err;
    }
  }
  console.log("Downloading a separate copy from Lichess. Keep this terminal open.");
  const temp = fresh + "." + process.pid + ".part";
  try {
    execFileSync("curl", ["--fail", "--location", "--retry", "2", "--connect-timeout", "30",
      "--proto", "=https", "--output", temp, source], { stdio: "inherit" });
    await scan(temp);
    // Never overwrite an existing user download.
    let target = fresh;
    try {
      await access(fresh);
      target = fresh + "." + Date.now() + ".zst";
    } catch (err) {
      if (err.code !== "ENOENT") throw err;
    }
    await rename(temp, target);
    console.log("Saved", target);
  } finally {
    await rm(temp, { force: true });
  }
}

// The first UCI move is the opponent's setup. Save the resulting FEN
// and only the remaining solution moves, beginning with the solver's turn.
function prepare(row) {
  try {
    const chess = new Chess(row.fen);
    const sequence = row.moves.split(" ");
    if (sequence.length < 2 || sequence.length % 2 !== 0) return null;
    let fen;
    for (const uci of sequence) {
      if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return null;
      const move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      if (move.lan !== uci) return null;
      fen ??= chess.fen();
    }
    return { ...row, fen, moves: sequence.slice(1).join(" ") };
  } catch {
    return null;
  }
}

async function main() {
  await access("src/App.jsx");
  if (!zlib.createZstdDecompress) throw new Error("Use Node 22.15+ on the 22.x line, or Node 24+.");
  await readSource();
  const ids = new Set(), positions = new Set();
  const csv = [headers.join(",")];
  for (const [index, pool] of pools.entries()) {
    let selected = 0;
    for (const row of pool.sort(order)) {
      if (ids.has(row.id)) continue;
      const puzzle = prepare(row);
      if (!puzzle) continue;
      const key = puzzle.fen.split(" ", 4).join(" ");
      if (positions.has(key)) continue;
      ids.add(row.id);
      positions.add(key);
      csv.push(headers.map(field => puzzle[field]).join(","));
      if (++selected === quota) break;
    }
    console.log(bands[index], selected);
    if (selected !== quota) throw new Error("Insufficient valid puzzles in " + bands[index] + ". Output not updated.");
  }
  await writeFile(output + ".tmp", csv.join("\n") + "\n");
  await rename(output + ".tmp", output);
  console.log("Validated", ids.size, "unique puzzles.", (await stat(output)).size, "bytes");
  console.log("Created", output);
}

main().catch(err => {
  console.error(err.message, err.cause?.message || "");
  process.exitCode = 1;
});
