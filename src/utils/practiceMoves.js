import { bots } from "./bots";

const preferences = {
  knight: move => move.piece === "n",
  pawn: move => move.piece === "p",
  center: move => /^[de][45]$/.test(move.to),
  check: move => move.san.endsWith("+"),
};

// A null result delegates to the existing Stockfish search.
export function choosePracticeMove(game, botId, random = Math.random) {
  const prefers = preferences[bots.find(bot => bot.id === botId)?.style];
  if (!prefers && botId !== "beginner" && botId !== "novice" && botId !== "intermediate") {
    return null;
  }
  // Medium mixes short engine searches with occasional human-like oversights.
  if (botId === "intermediate" && random() < 0.7) return null;

  const moves = game.moves({ verbose: true });
  if (!moves.length) return null;
  const pick = (options) => options[Math.floor(random() * options.length)];
  if (prefers) {
    const mate = moves.find(move => move.san.endsWith("#"));
    const choices = moves.filter(prefers);
    return mate || pick(choices.length ? choices : moves);
  }

  if (botId === "beginner") {
    // Give new players time to develop. Always allow the only legal escape.
    const gentle = moves.filter((m) => !m.captured && !m.promotion && !/[+#]/.test(m.san));
    if (gentle.length && random() < 0.85) return pick(gentle);
    const nonMating = moves.filter((m) => !m.san.endsWith("#"));
    return pick(nonMating.length ? nonMating : moves);
  }

  // Novice notices some captures but never searches for combinations.
  const captures = moves.filter((m) => m.captured || m.promotion === "q");
  return pick(captures.length && random() < 0.45 ? captures : moves);
}
