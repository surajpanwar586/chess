import { useEffect, useState } from "react";
import { supabase } from "./supabase";

export function useServerOffset(active) {
  const [offset, setOffset] = useState(null);

  useEffect(() => {
    if (!active) return;

    let stopped = false;
    let timer;
    let version = 0;

    async function sync() {
      clearTimeout(timer);

      const ticket = ++version;

      if (document.hidden || !navigator.onLine) return;

      const start = performance.now();

      try {
        const { data, error } = await supabase.rpc(
          "game_server_time_ms"
        );

        const end = performance.now();

        if (stopped || ticket !== version) return;

        if (
          error ||
          !Number.isSafeInteger(data) ||
          end - start > 2000
        ) {
          throw new Error("Invalid time sample");
        }

        setOffset(data - (start + end) / 2);

        timer = setTimeout(sync, 60000);
      } catch {
        if (!stopped && ticket === version) {
          timer = setTimeout(sync, 5000);
        }
      }
    }

    timer = setTimeout(sync, 0);

    window.addEventListener("online", sync);
    window.addEventListener("pageshow", sync);

    document.addEventListener(
      "visibilitychange",
      sync
    );

    return () => {
      stopped = true;
      clearTimeout(timer);

      window.removeEventListener("online", sync);
      window.removeEventListener("pageshow", sync);

      document.removeEventListener(
        "visibilitychange",
        sync
      );
    };
  }, [active]);

  return offset;
}