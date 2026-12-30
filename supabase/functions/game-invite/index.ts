import { rateLimit } from "../_shared/rateLimit.ts";
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const fields = "id, white_id, black_id, status";

// Only the server chooses the stored number of seconds for each preset.
const presets = new Map<string, [number, number]>([
  ["1+0", [60, 0]], ["2+1", [120, 1]],
  ["3+0", [180, 0]], ["3+2", [180, 2]], ["5+0", [300, 0]],
  ["10+0", [600, 0]], ["15+10", [900, 10]], ["30+0", [1800, 0]],
]);

function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}

type Game = {
  id: string;
  white_id: string | null;
  black_id: string | null;
  status: string;
};

function reply(game: Game, userId: string, status = 200) {
  const color = game.white_id === userId ? "white" :
    game.black_id === userId ? "black" : null;
  if (!color) return fail(409, "Invitation unavailable.");
  return Response.json({
    gameId: game.id,
    invitePath: `/play/online/${game.id}`,
    color,
    status: game.status,
  }, { status });
}

export default {
  fetch: withSupabase({ auth: "user" }, async (req, ctx) => {
    if (req.method !== "POST") return fail(405, "Use POST.");
    const userId = ctx.jwtClaims?.sub;
    if (typeof userId !== "string" || !userId ||
        ctx.jwtClaims?.role !== "authenticated" ||
        ctx.jwtClaims?.is_anonymous === true) {
      return fail(403, "Sign in with your account.");
    }

    const body = await req.json().catch(() => null);
    if (!body || !["create", "join"].includes(body.action)) {
      return fail(400, "Use create or join.");
    }

    try {
      const limited = await rateLimit(() => ctx.supabaseAdmin.rpc("take_edge_request", {
        p_scope: body.action === "create" ? "invite-create" : "invite-join", p_user: userId,
      }));
      if (limited) return limited;
      if (body.action === "create") {
        // Older clients omit timeControl and retain the 10+0 default.
        const key = body.timeControl === undefined ? "10+0" : body.timeControl;
        const preset = typeof key === "string" ? presets.get(key) : undefined;
        if (!preset) return fail(400, "Choose a supported time control.");
        const [initial, increment] = preset;
        const { data, error } = await ctx.supabaseAdmin.from("games")
          .insert({
            white_id: userId,
            initial_time_seconds: initial,
            increment_seconds: increment,
          }).select(fields).single();
        if (error || !data) return fail(500, "Could not create game.");
        return reply(data, userId, 201);
      }

      const id = body.gameId;
      if (typeof id !== "string" || !uuid.test(id)) {
        return fail(400, "Invalid game ID.");
      }

      // Claim Black only if the game is still open and the caller isn't White.
      // Keeping these conditions in the UPDATE prevents two successful claims.
      const { data, error } = await ctx.supabaseAdmin.from("games")
        .update({ black_id: userId, status: "active" })
        .eq("id", id).eq("status", "waiting")
        .is("black_id", null).neq("white_id", userId)
        .select(fields).maybeSingle();
      if (error) return fail(500, "Could not join game.");
      if (data) return reply(data, userId);

      // Reloads and repeated joins are safe. Use participant RLS for the read.
      const existing = await ctx.supabase.from("games")
        .select(fields).eq("id", id).maybeSingle();
      if (existing.error) return fail(500, "Could not load game.");
      if (!existing.data) return fail(409, "Invitation unavailable.");
      return reply(existing.data, userId);
    } catch {
      return fail(500, "Game service unavailable.");
    }
  }),
};
