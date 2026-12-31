// Stockfish 19 Lite reports a native UCI_Elo range of 1320–3190.
// Below that range, sample only legal principal variations from Stockfish.
// Wider pools and less weight on the first line make early levels more forgiving.
export function practiceSearch(rating) {
  if (rating < 1320) {
    const fraction = Math.max(0, (1320 - rating) / 1070);
    return {
      lines: 2 + Math.round(fraction * 14),
      depth: 3 + Math.round((1 - fraction) * 3),
      mistakeRate: 0.15 + 0.80 * fraction,
    };
  }
  return {
    elo: rating <= 3190 ? rating : null,
    time: Math.round(500 + (rating - 1320) * 1.4),
  };
}

export function recordVariation(variations, message) {
  const line = message.match(/^info depth (\d+) .*?\bmultipv (\d+) .*?\bpv ([a-h][1-8][a-h][1-8][qrbn]?)\b/);
  if (!line) return;
  const [, depth, rank, move] = line;
  if (Number(depth) > variations.depth) {
    variations.depth = Number(depth);
    variations.moves.clear();
  }
  if (Number(depth) === variations.depth) variations.moves.set(Number(rank), move);
}

export function choosePracticeMove(search, variations, best, random = Math.random) {
  if (!search.lines || random() >= search.mistakeRate) return best;
  const alternatives = [...new Set(variations.moves.values())].filter(move => move !== best);
  return alternatives.length ? alternatives[Math.floor(random() * alternatives.length)] : best;
}
