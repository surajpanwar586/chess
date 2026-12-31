function normalize(text) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function localDate(timestamp) {
  const date = new Date(timestamp);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(n => String(n).padStart(2, "0")).join("-");
}

export function filterArchive(games, { player, opening, result, from, to }) {
  const names = normalize(player).split(" ");
  const line = normalize(opening).split(" ");
  return games.filter(game => {
    if (result && result !== game.result) return false;
    // Partial historical dates match only if the entire known period is in range.
    const date = game.date.split("-?")[0];
    if ((from && date < from.slice(0, date.length)) || (to && date > to.slice(0, date.length))) return false;
    if (date.length < 10 && (from || to)) {
      const first = date + (date.length === 4 ? "-01-01" : "-01");
      const last = date.length === 4 ? date + "-12-31" :
        date + "-" + new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5)), 0)).getUTCDate();
      if ((from && first < from) || (to && last > to)) return false;
    }
    const players = normalize([game.white, game.black, game.aliases].join(" "));
    const book = normalize(game.opening);
    return names.every(word => players.includes(word)) && line.every(word => book.includes(word));
  });
}
