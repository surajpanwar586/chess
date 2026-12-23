import { supabase } from "./supabase";

export async function submitOnlineMove(gameId, expectedMoveNumber, move) {
  const { from, to, promotion } = move;
  const { data, error } = await supabase.functions.invoke("make-move", {
    body: { gameId, expectedMoveNumber, from, to, promotion },
  });
  if (error) {
    const details = error.context instanceof Response
      ? await error.context.json().catch(() => null) : null;
    throw new Error(details?.error || "Move could not be confirmed.");
  }
  const saved = data?.game;
  if (saved?.id !== gameId || saved.move_number !== expectedMoveNumber + 1 ||
      !saved.fen || !["active", "finished"].includes(saved.status)) {
    throw new Error("Unexpected move response.");
  }
  return saved;
}
