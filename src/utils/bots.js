// The last preset disables UCI_LimitStrength. Its internal value is not a displayed rating.
const presets = [
  ["beginner", "Beginner", 400, "beginner", "#16845f"],
  ["novice", "Novice", 800, "novice", "#0284c7"],
  ["intermediate", "Intermediate", 1200, "intermediate", "#4f46e5"],
  ["advanced", "Hard", 1600, "advanced", "#b96013"],
  ["expert", "Expert", 2000, "expert", "#b44257"],
  ["sf-2400", "Master", 2400, "master", "#7c3aed"],
  ["sf-2800", "Grandmaster", 2800, "master", "#a21caf"],
  ["master", "Stockfish", 3200, "master", "#b98918"],
];

export const bots = presets.map(([id, name, rating, base, color], index) => ({
  id, name, rating, base, color, level: index + 1,
  strength: rating === 3200 ? "Maximum" : String(rating),
}));

// Resume old saves without exposing the retired opponents in the picker.
const previousIds = new Map([
  ["golu", 400], ["tara", 400], ["meera", 800], ["veer", 800],
  ["badal", 1200], ["nira", 1200], ["arav", 1200], ["tulsi", 1600],
  ["agni", 1600], ["zoya", 1800], ["dhruv", 2000], ["shakti", 2200],
  ["sf-2200", 2200], ["sf-2300", 2300], ["sf-2500", 2500],
  ["sf-2600", 2600], ["sf-2700", 2700], ["sf-2900", 2900],
]);

export function savedOpponent(id) {
  const rating = previousIds.get(id);
  if (!rating) return bots.find(bot => bot.id === id);
  return bots.reduce((closest, bot) =>
    Math.abs(bot.rating - rating) < Math.abs(closest.rating - rating) ? bot : closest);
}
