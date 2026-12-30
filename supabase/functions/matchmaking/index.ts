import { rateLimit } from "../_shared/rateLimit.ts";
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const presets = new Map<string, [number, number]>([
  ["1+0", [60, 0]], ["2+1", [120, 1]],
  ["3+0", [180, 0]], ["3+2", [180, 2]], ["5+0", [300, 0]],
  ["10+0", [600, 0]], ["15+10", [900, 10]], ["30+0", [1800, 0]],
]);

function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}

export default {
  fetch: withSupabase({ auth: "user" }, async (req, ctx) => {
    if (req.method !== "POST") return fail(405, "Use POST.");

    // The verified session is the only source of player identity.
    const userId = ctx.jwtClaims?.sub;
    if (typeof userId !== "string" || !uuid.test(userId) ||
        ctx.jwtClaims?.role !== "authenticated" ||
        ctx.jwtClaims?.is_anonymous === true) {
      return fail(403, "Sign in with your account.");
    }

    const body = await req.json().catch(() => null);
    const action = body?.action;
    if (action !== "start" && action !== "poll" && action !== "cancel") {
      return fail(400, "Use start, poll or cancel.");
    }
    const starting = action === "start";
    const allowed = starting ? ["action", "timeControl", "rated"] : ["action", "ticketId"];
    if (Object.keys(body).some((key) => !allowed.includes(key))) {
      return fail(400, "Unexpected matchmaking field.");
    }

    if (starting && body.rated !== undefined && typeof body.rated !== "boolean") {
      return fail(400, "Rated must be true or false.");
    }

    const preset = starting && typeof body.timeControl === "string"
      ? presets.get(body.timeControl) : undefined;
    if (starting && !preset) return fail(400, "Choose a supported time control.");
    if (!starting && (typeof body.ticketId !== "string" || !uuid.test(body.ticketId))) {
      return fail(400, "A valid search ticket is required.");
    }

    try {
      const limited = await rateLimit(() => ctx.supabaseAdmin.rpc("take_edge_request", {
        p_scope: "search-" + action, p_user: userId,
      }));
      if (limited) return limited;
      const { data, error } = await ctx.supabaseAdmin.rpc("matchmaking_step_v2", {
        p_user_id: userId,
        p_rated: starting && body.rated === true,
        p_action: action,
        p_ticket_id: starting ? null : body.ticketId,
        p_initial_seconds: preset?.[0] ?? null,
        p_increment_seconds: preset?.[1] ?? null,
      });
      if (error || !data) {
        console.error("Matchmaking RPC failed", error?.code);
        return fail(503, "Matchmaking unavailable. Please retry.");
      }
      // A pre-selector client cannot display a resumed rated ticket correctly.
      if (starting && body.rated === undefined && data.rated && data.status === "already_waiting") {
        return fail(409, "A rated search is open. Refresh the client to manage it.");
      }
      return Response.json(data, { headers: { "Cache-Control": "no-store" } });
    } catch {
      return fail(503, "Matchmaking unavailable. Please retry.");
    }
  }),
};
