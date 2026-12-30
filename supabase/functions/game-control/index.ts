import { rateLimit } from "../_shared/rateLimit.ts";
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import { Chess } from "npm:chess.js@1.4.0";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const fields = "id,white_id,black_id,status,fen,pgn,move_number,result,end_reason,draw_offered_by,rematch_offered_by,rematch_game_id,state_version";
const actions = new Set([
  "resign", "abort", "offer_draw", "accept_draw", "decline_draw",
  "offer_rematch", "accept_rematch", "decline_rematch",
]);

function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}

function conflict() {
  return fail(409, "Game changed or action unavailable. Refresh the position.");
}

export default {
  fetch: withSupabase({ auth: "user" }, async (req, ctx) => {
    if (req.method !== "POST") return fail(405, "Use POST.");
    const actor = ctx.jwtClaims?.sub;
    if (typeof actor !== "string" || !actor || ctx.jwtClaims?.role !== "authenticated" ||
        ctx.jwtClaims?.is_anonymous === true) return fail(403, "Sign in with your account.");

    const body = await req.json().catch(() => null);
    const { gameId, action, expectedStateVersion: version } = body ?? {};
    if (typeof gameId !== "string" || !uuid.test(gameId) || !actions.has(action) ||
        !Number.isSafeInteger(version) || version < 0) {
      return fail(400, "Invalid game, action or state version.");
    }

    try {
      const limited = await rateLimit(() => ctx.supabaseAdmin.rpc("take_edge_request", {
        p_scope: "control", p_user: actor,
      }));
      if (limited) return limited;
      const { data: game, error } = await ctx.supabase.from("games")
        .select(fields).eq("id", gameId).maybeSingle();
      if (error) return fail(500, "Could not read game.");
      if (!game || (game.white_id !== actor && game.black_id !== actor)) {
        return fail(404, "Game unavailable.");
      }
      if (game.state_version !== version) return conflict();

      const white = game.white_id === actor;
      const opponent = white ? game.black_id : game.white_id;
      const patch: Record<string, string | null> = {};
      if (action === "abort") {
        if (!["waiting", "active"].includes(game.status) || game.move_number !== 0) {
          return conflict();
        }
        patch.status = "aborted";
        patch.end_reason = "aborted";
        patch.result = null;
      } else if (action.endsWith("_rematch")) {
        if (!opponent || !["finished", "aborted"].includes(game.status) ||
            game.rematch_game_id) return conflict();
        if (action === "offer_rematch") {
          if (game.rematch_offered_by) return conflict();
          patch.rematch_offered_by = actor;
        } else {
          if (game.rematch_offered_by !== opponent) return conflict();
          if (action === "accept_rematch") {
            const { data: rematchId, error: problem } = await ctx.supabaseAdmin.rpc(
              "accept_game_rematch",
              { p_game_id: game.id, p_actor: actor, p_version: version },
            );
            if (problem) return fail(500, "Could not create rematch.");
            if (!rematchId) return conflict();
            return Response.json({ rematchGameId: rematchId });
          }
          patch.rematch_offered_by = null;
        }
      } else {
        if (game.status !== "active" || !opponent) return conflict();
        if (action === "offer_draw") {
          if (game.draw_offered_by) return conflict();
          patch.draw_offered_by = actor;
        } else if (action === "decline_draw") {
          if (game.draw_offered_by !== opponent) return conflict();
          patch.draw_offered_by = null;
        } else {
          const draw = action === "accept_draw";
          if (draw && game.draw_offered_by !== opponent) return conflict();
          if (!draw && action !== "resign") return conflict();
          const chess = new Chess();
          if (game.pgn.trim()) chess.loadPgn(game.pgn);
          if (chess.fen() !== game.fen || chess.history().length !== game.move_number ||
              chess.isGameOver()) return conflict();
          patch.status = "finished";
          patch.result = draw ? "1/2-1/2" : white ? "0-1" : "1-0";
          patch.end_reason = draw ? "draw_agreement" : "resignation";
          patch.draw_offered_by = null;
          chess.setHeader("Result", patch.result);
          patch.pgn = chess.pgn();
        }
      }

      // The Session 31 trigger increments state_version on every update.
      const { data: saved, error: writeError } = await ctx.supabaseAdmin.from("games")
        .update(patch).eq("id", game.id).eq("state_version", version)
        .eq("status", game.status).eq(white ? "white_id" : "black_id", actor)
        .select(fields).maybeSingle();
      if (writeError) return fail(500, "Could not save control.");
      if (!saved) return conflict();
      return Response.json({ game: saved });
    } catch {
      return fail(500, "Could not process game action. Reload before retrying.");
    }
  }),
};
