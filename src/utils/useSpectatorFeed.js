import { useEffect, useState } from "react";
import { supabase } from "./supabase";

let serial = 0;
const table = "spectator_games";
const summary = "id,white_name,black_name,status,move_number,initial_time_seconds,increment_seconds,updated_at";
const detail = summary + ",fen,state_version,white_remaining_ms,black_remaining_ms,last_move_at,result,end_reason";

// Only the public snapshot is read here. Spectators never join the player room.
export function useSpectatorFeed(id, limit) {
  const [rows, setRows] = useState(null);
  const [connection, setConnection] = useState("Loading");

  useEffect(() => {
    let stopped = false;
    let subscribed = false;
    let version = -1;
    let request = 0;
    let channel;
    let timer;
    let controller;

    function accept(game) {
      if (game.id !== id || game.state_version < version) return;
      version = game.state_version;
      setRows([game]);
    }

    async function refresh() {
      clearTimeout(timer);
      controller?.abort();
      const ticket = ++request;
      if (stopped) return;
      if (!navigator.onLine) {
        setConnection("Offline");
        return;
      }
      controller = new AbortController();
      const before = version;
      try {
        const query = id
          ? supabase.from(table).select(detail).eq("id", id)
          : supabase.from(table).select(summary).eq("status", "active")
            .order("updated_at", { ascending: false }).order("id").limit(limit + 1);
        const { data, error } = await query.abortSignal(controller.signal);
        if (stopped || ticket !== request) return;
        if (error) throw error;
        if (!id) setRows(data);
        else if (data.length) accept(data[0]);
        else if (before === version) setRows([]);
        setConnection(!id ? "Updated" : subscribed ? "Live" : "Refreshing");
      } catch {
        if (!stopped && ticket === request) setConnection("Retrying");
      } finally {
        if (!stopped && ticket === request) {
          timer = setTimeout(refresh, !id ? 10000 : subscribed ? 20000 : 3000);
        }
      }
    }

    function wake() {
      if (!document.hidden) void refresh();
    }

    if (id) {
      channel = supabase.channel("spectator-" + id + "-" + ++serial)
        .on("postgres_changes", {
          event: "UPDATE", schema: "public", table, filter: "id=eq." + id,
        }, ({ new: game }) => {
          if (stopped) return;
          if (game?.fen && Number.isSafeInteger(game.state_version)) accept(game);
          else void refresh();
        }).subscribe((status) => {
          if (stopped) return;
          subscribed = status === "SUBSCRIBED";
          void refresh();
        });
    }
    void refresh();
    window.addEventListener("offline", wake);
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller?.abort();
      if (channel) void supabase.removeChannel(channel);
      window.removeEventListener("offline", wake);
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [id, limit]);

  return { rows, connection };
}
