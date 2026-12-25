import { useEffect } from "react";
import { supabase } from "./supabase";

export function useFriendPresence(userId) {
  useEffect(() => {
    if (!userId) return;
    let pending = false;
    async function pulse() {
      if (pending || document.hidden || !navigator.onLine) return;
      pending = true;
      try {
        await supabase.rpc("friend_heartbeat");
      } catch {
        // Presence is best effort. A later pulse retries after a lost connection.
      } finally {
        pending = false;
      }
    }
    pulse();
    const timer = setInterval(pulse, 40000);
    document.addEventListener("visibilitychange", pulse);
    window.addEventListener("online", pulse);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", pulse);
      window.removeEventListener("online", pulse);
    };
  }, [userId]);
}
