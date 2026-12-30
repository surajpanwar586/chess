import { rateLimit } from "../_shared/rateLimit.ts";
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import { Chess } from "npm:chess.js@1.4.0";

const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const squarePattern = /^[a-h][1-8]$/;
const fields = "id,white_id,black_id,status,fen,pgn,move_number,result,end_reason";

function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}

function outcome(chess: Chess) {
  if (chess.isCheckmate()) {
    return { result: chess.turn() === "w" ? "0-1" : "1-0", end_reason: "checkmate" };
  }
  // Session 29 uses automatic draws for repetition and the fifty-move rule.
  const reason = chess.isStalemate() ? "stalemate"
    : chess.isInsufficientMaterial() ? "insufficient_material"
    : chess.isThreefoldRepetition() ? "threefold_repetition"
    : chess.isDrawByFiftyMoves() ? "fifty_move_rule" : null;
  return { result: reason ? "1/2-1/2" : null, end_reason: reason };
}

export default {
  fetch: withSupabase({ auth: "user" }, async (req, ctx) => {
    if (req.method !== "POST") return fail(405, "Use POST.");
    const userId = ctx.jwtClaims?.sub;
    if (typeof userId !== "string" || !userId ||
        ctx.jwtClaims?.role !== "authenticated" || ctx.jwtClaims?.is_anonymous === true) {
      return fail(403, "Sign in with your account.");
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return fail(400, "Expected a JSON object.");
    }
    const { gameId, from, to, promotion, expectedMoveNumber } = body;
    if (typeof gameId !== "string" || !idPattern.test(gameId) ||
        typeof from !== "string" || !squarePattern.test(from) ||
        typeof to !== "string" || !squarePattern.test(to) ||
        !Number.isSafeInteger(expectedMoveNumber) || expectedMoveNumber < 0 ||
        (promotion !== undefined && !["q", "r", "b", "n"].includes(promotion))) {
      return fail(400, "Invalid game ID, squares, promotion or move number.");
    }

    try {
      const limited = await rateLimit(() => ctx.supabaseAdmin.rpc("take_edge_request", {
        p_scope: "move", p_user: userId,
      }));
      if (limited) return limited;
      // Read through the participant-only SELECT policy.
      const { data: game, error } = await ctx.supabase.from("games")
        .select(fields).eq("id", gameId).maybeSingle();
      if (error) return fail(500, "Could not read game.");
      if (!game || (game.white_id !== userId && game.black_id !== userId)) {
        return fail(404, "Game unavailable.");
      }
      if (game.status !== "active") return fail(409, "Game is not active.");
      if (game.move_number !== expectedMoveNumber) return fail(409, "Refresh the position.");

      // Replay the history so repetition, castling and en passant are preserved.
      const chess = new Chess();
      if (game.pgn.trim()) chess.loadPgn(game.pgn);
      if (chess.history().length !== game.move_number || chess.fen() !== game.fen ||
          chess.isGameOver()) {
        return fail(409, "Saved position and game history need review.");
      }
      const player = chess.turn() === "w" ? game.white_id : game.black_id;
      if (player !== userId) return fail(403, "It is not your turn.");

      const legal = chess.moves({ verbose: true }).some((move) =>
        move.from === from && move.to === to && move.promotion === promotion
      );
      if (!legal) return fail(422, "Illegal move or missing promotion choice.");
      const played = chess.move({ from, to, promotion });
      const ending = outcome(chess);
      chess.setHeader("Result", ending.result ?? "*");

      // One conditional UPDATE. A competing request cannot claim the same ply.
      const { data: saved, error: writeError } = await ctx.supabaseAdmin.from("games")
        .update({
          fen: chess.fen(),
          pgn: chess.pgn(),
          move_number: game.move_number + 1,
          status: ending.result ? "finished" : "active",
          ...ending,
        })
        .eq("id", game.id)
        .eq("status", "active")
        .eq("move_number", game.move_number)
        .eq("white_id", game.white_id)
        .eq("black_id", game.black_id)
        .select(fields).maybeSingle();
      if (writeError) return fail(500, "Could not save move.");
      if (!saved) return fail(409, "Position changed. Refresh the game.");
      return Response.json({ game: saved, san: played.san });
    } catch {
      return fail(500, "Could not process move. Reload the game before retrying.");
    }
  }),
};
