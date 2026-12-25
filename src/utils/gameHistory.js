import { Chess } from "chess.js";
import { supabase } from "./supabase";

export const pageSize = 12;
const fields = "id,white_id,black_id,created_at,rated,daily_days,initial_time_seconds,increment_seconds,result,end_reason,move_number";
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function readHistory({ userId, gameId, mode, outcome, page }, signal) {
  if (gameId && !uuid.test(gameId)) return [];
  let query = supabase.from("games")
    .select(gameId ? fields + ",fen,pgn" : fields)
    .eq("status", "finished");

  if (gameId || !["Win", "Loss"].includes(outcome)) {
    query = query.or(`white_id.eq.${userId},black_id.eq.${userId}`);
    if (!gameId && outcome === "Draw") query = query.eq("result", "1/2-1/2");
  } else {
    const win = outcome === "Win";
    query = query.or(
      `and(white_id.eq.${userId},result.eq.${win ? "1-0" : "0-1"}),` +
      `and(black_id.eq.${userId},result.eq.${win ? "0-1" : "1-0"})`
    );
  }
  if (gameId) {
    query = query.eq("id", gameId);
  } else {
    if (mode) query = query.eq("rated", mode === "Rated");
    const start = (page - 1) * pageSize;
    query = query.order("created_at", { ascending: false })
      .order("id").range(start, start + pageSize);
  }

  const { data, error } = await query.abortSignal(signal);
  if (error) throw error;
  if (!data.length) return [];
  const opponent = (g) => g.white_id === userId ? g.black_id : g.white_id;
  const ids = [...new Set(data.map(opponent).filter(Boolean))];
  const names = new Map();
  if (ids.length) {
    const profiles = await supabase.from("profiles").select("id,display_name,username")
      .in("id", ids).abortSignal(signal);
    for (const profile of profiles.data || []) {
      names.set(profile.id, profile.display_name?.trim() || profile.username);
    }
  }

  return data.map((g) => {
    const white = g.white_id === userId;
    const won = g.result === (white ? "1-0" : "0-1");
    return {
      ...g,
      side: white ? "White" : "Black",
      opponent: names.get(opponent(g)) || "Player",
      outcome: g.result === "1/2-1/2" ? "Draw" : won ? "Win" : "Loss",
      control: g.daily_days ? "Daily · " + g.daily_days + (g.daily_days === 1 ? " day" : " days") : g.initial_time_seconds / 60 + "+" + g.increment_seconds,
    };
  });
}

// Use a separate chess instance. Never submit a move or overwrite a saved game.
export function replayMoves(game) {
  try {
    const chess = new Chess();
    if (game.pgn?.trim()) chess.loadPgn(game.pgn);
    const moves = chess.history({ verbose: true });
    if (moves.length !== game.move_number || chess.fen() !== game.fen) return null;
    return moves;
  } catch {
    return null;
  }
}
