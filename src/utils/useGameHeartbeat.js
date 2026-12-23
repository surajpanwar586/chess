import { useEffect } from "react";
import { supabase } from "./supabase";

export function useGameHeartbeat(gameId) {
  useEffect(() => {
    if (!gameId) return;

    let request = null;

    async function send() {
      if (!navigator.onLine || request) return;

      const controller = new AbortController();

      request = controller;

      const timeout = setTimeout(
        () => controller.abort(),
        10000
      );

      try {
        const { error } = await supabase
          .rpc("record_game_heartbeat", {
            p_game_id: gameId,
          })
          .abortSignal(controller.signal);

        if (error && !controller.signal.aborted) {
          console.warn("Heartbeat failed", error.code);
        }
      } catch {
        if (!controller.signal.aborted) {
          console.warn("Heartbeat unavailable");
        }
      } finally {
        clearTimeout(timeout);
        request = null;
      }
    }

    function visible() {
      if (!document.hidden) void send();
    }

    const first = setTimeout(send, 0);
    const timer = setInterval(send, 15000);

    window.addEventListener("online", send);

    document.addEventListener(
      "visibilitychange",
      visible
    );

    return () => {
      clearTimeout(first);
      clearInterval(timer);

      window.removeEventListener("online", send);

      document.removeEventListener(
        "visibilitychange",
        visible
      );

      request?.abort();
    };
  }, [gameId]);
}