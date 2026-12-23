import { useEffect, useState } from "react";
import { supabase } from "../utils/supabase";

const labels = {
  checking: "Checking opponent connection…",
  online: "Opponent connected",
  away: "Opponent disconnected",
  back: "Opponent reconnected",
  unknown: "Opponent status unavailable",
};

export default function OpponentPresence({ gameId, color }) {
  const [status, setStatus] = useState("checking");

  useEffect(() => {
    const prefix = "game-presence:" + gameId + ":";
    let stopped = false;
    let generation = 0;
    let channels = [];
    let absence, restored, retry, initial;
    let wasAway = false;
    let wait = 3000;

    function release() {
      generation++;
      clearTimeout(absence);
      clearTimeout(restored);
      clearTimeout(initial);
      clearTimeout(retry);
      absence = restored = null;
      for (const channel of channels) {
        void supabase.removeChannel(channel).catch(() => {});
      }
      channels = [];
    }

    function start() {
      if (stopped) return;
      release();
      const current = generation;
      const valid = () => !stopped && current === generation;
      let tracked = false;
      let synced = false;
      let peerReady = false;

      function failed() {
        if (!valid()) return;
        release();
        wasAway = false;
        setStatus("unknown");
        retry = setTimeout(start, wait);
        wait = Math.min(wait * 2, 30000);
      }

      try {
        const mine = supabase.channel(prefix + color, {
          config: { private: true, presence: { enabled: true } },
        });
        channels.push(mine);
        const peer = supabase.channel(prefix + (color === "white" ? "black" : "white"), {
          config: { private: true, presence: { enabled: true } },
        });
        channels.push(peer);

        // Count all sessions on the opponent's protected topic, including extra tabs.
        function update() {
          if (!valid() || !synced || !tracked || !peerReady) return;
          clearTimeout(initial);
          wait = 3000;
          const present = Object.values(peer.presenceState()).some((list) => list.length > 0);
          if (present) {
            clearTimeout(absence);
            absence = null;
            if (wasAway) {
              wasAway = false;
              setStatus("back");
              restored = setTimeout(() => {
                restored = null;
                if (valid()) setStatus("online");
              }, 3000);
            } else if (!restored) setStatus("online");
          } else if (!absence && !wasAway) {
            // Allow a brief refresh without flashing a disconnection.
            absence = setTimeout(() => {
              if (!valid()) return;
              absence = null;
              clearTimeout(restored);
              restored = null;
              wasAway = true;
              setStatus("away");
            }, 4000);
          }
        }

        initial = setTimeout(failed, 15000);
        peer.on("presence", { event: "sync" }, () => {
          synced = true;
          update();
        }).subscribe((state) => {
          if (!valid()) return;
          if (state !== "SUBSCRIBED") return failed();
          peerReady = true;
          update();
        });

        if (!valid()) return;
        mine.subscribe(async (state) => {
          if (!valid()) return;
          if (state !== "SUBSCRIBED") return failed();
          try {
            const result = await mine.track({ connected: true });
            if (!valid()) return;
            if (result !== "ok") return failed();
            tracked = true;
            update();
          } catch {
            failed();
          }
        });
      } catch {
        failed();
      }
    }

    // Defer subscription so StrictMode's first cleanup creates no duplicate topics.
    retry = setTimeout(start, 0);
    return () => {
      stopped = true;
      release();
    };
  }, [gameId, color]);

  return (
    <small className={"opponent-presence " + status} role="status">
      {labels[status]}
    </small>
  );
}
