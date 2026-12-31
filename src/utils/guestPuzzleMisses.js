import { Chess } from "chess.js";

const storageKey = "chess.guestPuzzleMisses.v1";

export function guestMisses() {
  const rows = JSON.parse(localStorage.getItem(storageKey) || "[]");
  if (!Array.isArray(rows)) return [];
  return rows.slice(0,100).filter(row => {
    try {
      new Chess(row.fen);
      return typeof row.fen === "string" && typeof row.id === "string" && Number.isInteger(row.rating);
    } catch { return false; }
  });
}

export function rememberMiss({ id, fen, rating }) {
  try {
    const rows = guestMisses().filter(p => p.id !== id);
    localStorage.setItem(storageKey, JSON.stringify([{ id, fen, rating }, ...rows].slice(0,100)));
  } catch { /* Storage may be disabled. The board remains playable. */ }
}
