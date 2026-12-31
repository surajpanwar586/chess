// Generated from the CC0 Lichess collection by scripts/build-openings.mjs.
let pending;
export function identifyOpening(book, moves, ply = moves.length) {
  if (!book) return null;
  for (let i = Math.min(ply, book.maxPly, moves.length) - 1; i >= 0; i--) {
    const match = book.positions[moves[i].after.split(" ", 4).join(" ")];
    if (match) return match;
  }
  return null;
}

export function loadBook() {
  if (!pending) {
    pending = fetch("/openings.json")
      .then((response) => {
        if (!response.ok) throw new Error("Opening data unavailable");
        return response.json();
      })
      .then((data) => {
        if (!data?.positions || !Number.isInteger(data.maxPly)) throw new Error("Invalid book");
        return data;
      })
      .catch(() => {
        pending = null;
        return null;
      });
  }
  return pending;
}
