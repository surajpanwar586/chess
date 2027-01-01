import { useEffect } from "react";
import { supabase } from "./supabase";

// Only a foreground visit or fresh activity counts. An idle tab cannot earn days.
export function useDailyVisit(userId) {
  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    let next = 0;
    let pending = false;
    async function visit() {
      if (pending || document.hidden || !navigator.onLine || Date.now() < next) return;
      pending = true;
      next = Date.now() + 60000;
      try {
        const {data,error} = await supabase.rpc("record_daily_visit").abortSignal(controller.signal);
        if (!error && typeof data === "string") {
          next = Date.parse(data + "T00:00:00+05:30") + 86400000;
        }
      } catch {
        // Retry on later activity without interrupting play.
      } finally { pending = false; }
    }
    const options = {signal:controller.signal};
    document.addEventListener("visibilitychange",visit,options);
    window.addEventListener("online",visit,options);
    window.addEventListener("pointerdown",visit,options);
    window.addEventListener("keydown",visit,options);
    visit();
    return () => controller.abort();
  },[userId]);
}
