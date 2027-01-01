import { DurableObject } from "cloudflare:workers";
import { create, opened, respond, reply } from "./rooms.js";
import { advanceVote } from "./vote.js";

export class VariantRoom extends DurableObject {
  async open(input) {
    const room = create(input);
    if (!room) return null;
    await this.ctx.storage.setAlarm(room.until);
    await this.ctx.storage.put("room", room);
    return opened(room, this.ctx.id.toString());
  }
  async update(input) {
    return this.ctx.storage.transaction(async storage => {
      const room = await storage.get("room");
      const previous=room?.deadline;
      const result = respond(room, input);
      if (result && (result.token || input.action || previous!==room.deadline)) {
        await storage.put("room", room);
        if (previous!==room.deadline) await storage.setAlarm(Math.min(room.deadline||room.until,room.until));
      }
      return result;
    });
  }
  async alarm() {
    const storage=this.ctx.storage;
    const room=await storage.get("room");
    if (!room || Date.now()>=room.until) return storage.deleteAll();
    if (room.mode==="vote") {
      advanceVote(room,Date.now());
      await storage.put("room",room);
    }
    await storage.setAlarm(Math.min(room.deadline||room.until,room.until));
  }
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/api/variant") return env.ASSETS.fetch(request);
    if (request.method !== "POST" || !request.headers.get("content-type")?.startsWith("application/json")) return reply(null);
    const input = await request.json().catch(() => null);
    if (!input) return reply(null);
    const rooms = env.VARIANT_ROOMS;
    if (!input.id) return reply(await rooms.get(rooms.newUniqueId()).open(input));
    let id;
    try { id = rooms.idFromString(input.id); } catch { return reply(null); }
    return reply(await rooms.get(id).update(input));
  },
};
