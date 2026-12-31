import { supabase } from "./supabase";
import { localDate } from "./archive";

export async function loadArchive(userId, signal, update) {
  if (!userId) {
    const response = await fetch("/master-games.json", { signal });
    if (!response.ok) throw new Error("Archive unavailable");
    const games = await response.json();
    return games.sort((a, b) => b.date.replaceAll("?", "0").localeCompare(a.date.replaceAll("?", "0")));
  }

  const worker = new Worker(new URL("./archiveWorker.js", import.meta.url), { type: "module" });
  const games = new Map();
  const profiles = new Map();
  const size = 50;
  try {
    for (let offset = 0; !signal.aborted; offset += size) {
      const { data, error } = await supabase.from("games")
        .select("id,white_id,black_id,created_at,result,move_number,fen,pgn,end_reason")
        .eq("status", "finished").or(`white_id.eq.${userId},black_id.eq.${userId}`)
        .order("created_at", { ascending: false }).order("id")
        .range(offset, offset + size - 1).abortSignal(signal);
      if (error) throw error;
      if (!data.length) break;
      const ids = [...new Set(data.flatMap(g => [g.white_id, g.black_id]))]
        .filter(id => id && !profiles.has(id));
      if (ids.length) {
        const response = await supabase.from("profiles").select("id,display_name,username")
          .in("id", ids).abortSignal(signal);
        if (response.error) throw response.error;
        for (const profile of response.data) profiles.set(profile.id, profile);
      }
      signal.throwIfAborted();
      const openings = await new Promise((resolve, reject) => {
        const cancel = () => reject(signal.reason);
        signal.addEventListener("abort", cancel, { once: true });
        worker.onerror = reject;
        worker.onmessage = event => {
          signal.removeEventListener("abort", cancel);
          if (event.data) resolve(event.data);
          else reject(new Error("Opening book unavailable"));
        };
        worker.postMessage(data);
      });
      const name = id => profiles.get(id)?.display_name?.trim() || profiles.get(id)?.username ||
        (id === userId ? "You" : "Player");
      data.forEach((game, i) => {
        const white = game.white_id === userId;
        games.set(game.id, {
          ...game, opening: openings[i], date: localDate(game.created_at),
          side: white ? "White" : "Black",
          opponent: name(white ? game.black_id : game.white_id),
          white: name(game.white_id), black: name(game.black_id),
          aliases: [profiles.get(game.white_id)?.username, profiles.get(game.black_id)?.username].join(" "),
        });
      });
      if (data.length < size) break;
      update([...games.values()]);
    }
    return [...games.values()];
  } finally {
    worker.terminate();
  }
}
