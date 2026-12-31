import { loadBook, identifyOpening } from "./openingBook";
import { parseRecord } from "./explorer";

self.onmessage = async ({ data }) => {
  const book = await loadBook();
  if (!book) return self.postMessage(null);
  const openings = data.map(game => {
    const moves = parseRecord(game);
    return moves ? identifyOpening(book, moves)?.join(" · ") || "" : "";
  });
  self.postMessage(openings);
};
