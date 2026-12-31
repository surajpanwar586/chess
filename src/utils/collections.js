import { supabase } from "./supabase";

export async function manage(actor, action, collection = null, value = null, kind = null) {
  const { data, error } = await supabase.rpc("library_manage", {
    p_actor: actor, p_action: action, p_collection: collection, p_value: value, p_kind: kind,
  });
  if (error) throw error;
  return data;
}

export async function readCollection(id, token, signal) {
  const { data, error } = await supabase.rpc("library_read", {
    p_collection: id, p_token: token,
  }).abortSignal(signal);
  if (error) throw error;
  if (!data) return null;
  if (data.items.some(item => item.kind === "master")) {
    const response = await fetch("/master-games.json", { signal });
    if (!response.ok) throw new Error("Master games unavailable");
    const games = new Map((await response.json()).map(game => [game.id, game]));
    for (const item of data.items) {
      if (item.kind === "master") item.data = games.get(item.data);
    }
  }
  return data;
}

export function collectionError(error) {
  if (error.code === "23505") return "A collection with that name already exists.";
  if (error.code === "42501") return "Collection or item unavailable. Check your account.";
  if (error.message === "Collection is full") return "Collection full. Choose another collection.";
  if (error.message === "Collection limit reached") return "Collection limit reached.";
  return "Could not update your library. Try again.";
}
