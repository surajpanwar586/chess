import { rateLimit } from "../_shared/rateLimit.ts";
import { timed } from "./timed.ts";
import { withSupabase } from "@supabase/server";
import { solve } from "./solve.ts";

const validId = (v: unknown) => typeof v === "string" && /^[a-zA-Z0-9]{5}$/.test(v);
const validMove = (v: unknown) => typeof v === "string" && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(v);
const fail = (error: string, status = 400) => Response.json({ error }, { status });
const themes = new Set(["fork", "pin", "skewer", "discoveredAttack", "doubleCheck",
  "hangingPiece", "sacrifice", "mate", "mateIn1", "mateIn2", "endgame", "promotion"]);

// Only verified accounts can record results. Guests can load the shared daily puzzle.
export default {
  fetch: withSupabase({ auth: "none" }, async (req, ctx) => {
    if (req.method !== "POST") return fail("Use POST.", 405);
    const body = await req.json().catch(() => null);
    try {
      let userId: string | null = null;
      if (body?.account != null) {
        const token = req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
        if (!token || typeof body.account !== "string") return fail("Sign in again.", 401);
        const { data, error } = await ctx.supabaseAdmin.auth.getUser(token);
        if (error || !data.user || data.user.is_anonymous ||
            data.user.id !== body.account) return fail("Account changed. Reload puzzles.", 401);
        userId = data.user.id;
      }
      const limited = await rateLimit(() => ctx.supabaseAdmin.rpc("take_edge_request", {
        p_scope: "puzzles", p_user: userId,
      }));
      if (limited) return limited;
      if (typeof body?.action === "string" && body.action.startsWith("timed")) {
        if (!userId) return fail("Sign in to play timed puzzles.", 401);
        return await timed(body, async (action, minutes, revision) => {
          const result = await ctx.supabaseAdmin.rpc("timed_puzzle_step", {
            p_user_id: userId, p_action: action, p_minutes: minutes, p_revision: revision,
          });
          if (result.error || !result.data) throw new Error("Timed request failed");
          return result.data;
        });
      }
      const daily = (id: string | null, day: string | null) =>
        ctx.supabaseAdmin.rpc("daily_puzzle_state", {
          p_user_id: userId, p_completed_id: id, p_day: day,
        });
      if (body?.action === "daily") {
        const { data, error } = await daily(null, null);
        if (error || !data) return fail("Daily puzzle unavailable.", 503);
        return Response.json(data);
      }
      if (body?.action === "next") {
        const { band, recent, theme = null } = body;
        if ((band !== null && (!Number.isInteger(band) || band < 0 || band > 4)) ||
            (theme !== null && !themes.has(theme)) || !Array.isArray(recent) ||
            recent.length > 20 || !recent.every(validId)) return fail("Invalid selection.");
        const pick = (ids: string[]) => ctx.supabaseAdmin.rpc("pick_training_puzzle", {
          p_user_id: userId, p_band: band, p_theme: theme, p_recent: ids,
        });
        let result = await pick(recent);
        if (!result.error && !result.data && recent.length) result = await pick([]);
        if (result.error) return fail("Selection failed.", 503);
        return Response.json(result.data ?? { empty: true });
      }
      if ((body?.action !== "move" && body?.action !== "dailyMove") || !validId(body.id) || !validMove(body.move) ||
          !Array.isArray(body.history) || body.history.length > 128 ||
          !body.history.every(validMove)) return fail("Invalid move request.");
      const { data, error } = await ctx.supabaseAdmin.from("puzzles")
        .select("fen,moves").eq("id", body.id).single();
      if (error || !data) return fail("Puzzle unavailable.", 404);
      const result = solve(data, body.history, body.move);
      if ("error" in result) return fail(result.error);
      if (body.action === "dailyMove") {
        if (typeof body.day !== "string" || body.day.length !== 10) return fail("Invalid day.");
        const { data: state, error: dailyError } = await daily(
          result.solved ? body.id : null, body.day,
        );
        if (dailyError || !state) return fail("Daily puzzle unavailable.", 503);
        if (state.expired || state.day !== body.day || state.id !== body.id) {
          return Response.json({ expired: true });
        }
        return Response.json({ ...result, daily: state });
      }
      if (userId && (!result.correct || result.solved)) {
        const outcome = await ctx.supabaseAdmin.rpc("record_puzzle_result", {
          p_user_id: userId, p_puzzle_id: body.id, p_correct: result.correct,
        });
        if (outcome.error || !outcome.data) return fail("Rating update failed.", 503);
        return Response.json({ ...result, outcome: outcome.data });
      }
      return Response.json(result);
    } catch {
      return fail("Puzzle service unavailable.", 503);
    }
  }),
};
