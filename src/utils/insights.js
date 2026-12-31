const times = ["00:00–05:59", "06:00–11:59", "12:00–17:59", "18:00–23:59"];
const phases = ["No moves", "Opening", "Middlegame", "Endgame", "Unclassified"];
const material = { q: 9, r: 5, b: 3, n: 3 };

export function finalPhase(game) {
  if (game.move_number === 0) return "No moves";
  if (!game.fen || !Number.isInteger(game.move_number)) return "Unclassified";
  if (game.move_number <= 20) return "Opening";
  const pieces = game.fen.split(" ")[0].toLowerCase();
  const points = [...pieces].reduce((sum, piece) => sum + (material[piece] || 0), 0);
  return points <= 26 ? "Endgame" : "Middlegame";
}

function openingFamily(opening) {
  return opening?.replace(/^[A-E]\d{2}\s*·\s*/, "").split(":")[0].trim() || "Unclassified";
}

function record(label) {
  return { label, wins: 0, draws: 0, losses: 0, games: [] };
}

export function insights(games) {
  const overall = record("Games");
  const groups = {
    Opening: new Map(), Colour: new Map(), "Time of day": new Map(), "Game phase": new Map(),
  };
  const seen = new Set();
  for (const game of games) {
    if (seen.has(game.id)) continue;
    seen.add(game.id);
    const won = game.result === (game.side === "White" ? "1-0" : "0-1");
    const outcome = game.result === "1/2-1/2" ? "draws" : won ? "wins" : "losses";
    const entry = { id: game.id, side: game.side, date: game.date, opponent: game.opponent,
      outcome: { wins: "Win", draws: "Draw", losses: "Loss" }[outcome] };
    overall[outcome]++;
    overall.games.push(entry);
    const hour = new Date(game.created_at).getHours();
    const labels = {
      Opening: openingFamily(game.opening),
      Colour: game.side,
      "Time of day": times[Math.floor(hour / 6)] || "Unclassified",
      "Game phase": finalPhase(game),
    };
    for (const [key, label] of Object.entries(labels)) {
      const map = groups[key];
      if (!map.has(label)) map.set(label, record(label));
      const group = map.get(label);
      group[outcome]++;
      group.games.push(entry);
    }
  }
  const ordered = (map, order) => order.map(label => map.get(label)).filter(Boolean);
  return {
    overall,
    breakdowns: {
      Opening: [...groups.Opening.values()].sort((a, b) =>
        b.games.length - a.games.length || a.label.localeCompare(b.label)),
      Colour: ordered(groups.Colour, ["White", "Black"]),
      "Time of day": ordered(groups["Time of day"], [...times, "Unclassified"]),
      "Game phase": ordered(groups["Game phase"], phases),
    },
  };
}
