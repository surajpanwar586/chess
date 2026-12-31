// Generated from the CC0 Lichess collection by scripts/build-openings.mjs.
let pending;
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
