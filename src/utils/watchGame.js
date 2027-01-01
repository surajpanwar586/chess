import { supabase } from "./supabase";

const fields = [
  "id",
  "white_id",
  "black_id",
  "status",
  "rated",
  "fen",
  "pgn",
  "daily_days",
  "move_deadline",
  "daily_paused_until",
  "move_number",
  "result",
  "end_reason",
  "draw_offered_by",
  "rematch_offered_by",
  "rematch_game_id",
  "state_version",
  "initial_time_seconds",
  "increment_seconds",
  "white_remaining_ms",
  "black_remaining_ms",
  "last_move_at",
].join(",");
let serial = 0;

// Called after the invitation has been claimed. Only the database supplies updates.
export function watchGame(gameId, userId, onGame, onStatus, onError) {
  const id = gameId.toLowerCase();
  let stopped = false;
  let channel;
  let timer;
  let online = navigator.onLine;
  let subscribed = false;
  let revision = 0;
  let failures = 0;

  function valid(row) {
    return row?.id === id && (row.white_id === userId || row.black_id === userId)
      && Number.isSafeInteger(row.state_version)
      && Number.isInteger(row.move_number) && typeof row.fen === "string";
  }

  function schedule() {
    if (!stopped && online && !timer) {
      timer = setTimeout(() => {
        timer = null;
        if (!subscribed && channel?.state === "closed") resume();
        else refresh();
      }, 5000);
    }
  }

  async function refresh() {
    if (stopped || !online) return;
    const ticket = ++revision;
    clearTimeout(timer);
    timer = null;
    try {
      const { data, error } = await supabase.from("games")
        .select(fields).eq("id", id).single();
      if (stopped || ticket !== revision) return;
      if (error || !valid(data)) throw new Error("Game unavailable.");
      failures = 0;
      onGame(data);
      onStatus(subscribed ? "live" : "fallback");
      if (!subscribed) schedule();
    } catch {
      if (stopped || ticket !== revision) return;
      onStatus("syncing");
      if (++failures >= 3) {
        stop();
        onError("Could not reload the game. Check your connection and retry.");
      } else schedule();
    }
  }

  function connect() {
    if (stopped || !online) return;
    // A unique topic keeps a late unsubscribe from removing a new connection.
    const current = supabase.channel("game-" + id + "-" + (++serial));
    channel = current;
    current.on("postgres_changes", {
      event: "UPDATE", schema: "public", table: "games", filter: "id=eq." + id,
    }, ({ new: row }) => {
      if (stopped || channel !== current) return;
      if (valid(row)) onGame(row);
      else refresh();
    }).subscribe((status) => {
      if (stopped || current !== channel) return;
      if (status === "SUBSCRIBED") {
        subscribed = true;
        // Catch moves committed between the initial read and subscription.
        refresh();
      } else if (["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(status)) {
        subscribed = false;
        onStatus("fallback");
        schedule();
      }
    });
  }

  function disconnect() {
    const old = channel;
    channel = null;
    subscribed = false;
    if (old) void supabase.removeChannel(old);
  }

  function offline() {
    online = false;
    ++revision;
    clearTimeout(timer);
    timer = null;
    disconnect();
    onStatus("offline");
  }

  function resume() {
    if (stopped || !navigator.onLine) return;
    online = true;
    if (!subscribed) {
      disconnect();
      connect();
    }
    refresh();
  }

  function visible() {
    if (document.visibilityState === "visible") resume();
  }

  function stop() {
    stopped = true;
    clearTimeout(timer);
    timer = null;
    window.removeEventListener("offline", offline);
    window.removeEventListener("online", resume);
    document.removeEventListener("visibilitychange", visible);
    disconnect();
  }

  window.addEventListener("offline", offline);
  window.addEventListener("online", resume);
  document.addEventListener("visibilitychange", visible);
  if (online) {
    connect();
    refresh();
  } else offline();
  return { refresh, stop };
}
