import { supabase } from "./supabase";

export async function submitGameControl(game, action) {
  const { data, error } = await supabase.functions.invoke("game-control", {
    body: { gameId: game.id, action, expectedStateVersion: game.state_version },
  });
  if (error) {
    const details = error.context instanceof Response
      ? await error.context.json().catch(() => null) : null;
    throw new Error(details?.error || "Action could not be confirmed. Checking game…");
  }
  if (action === "accept_rematch" && data?.rematchGameId) {
    // The linked game ID is also sent to both players through Realtime.
    return null;
  }
  if (data?.game?.id !== game.id || !Number.isSafeInteger(data.game.state_version)
    || data.game.state_version <= game.state_version) {
    throw new Error("Unexpected game response. Checking game…");
  }
  // Reload the complete game when clock fields are missing.
  if (
    data.game.white_remaining_ms === undefined ||
    data.game.black_remaining_ms === undefined ||
    data.game.last_move_at === undefined
  ) {
    return null;
  }

  return data.game;
}
