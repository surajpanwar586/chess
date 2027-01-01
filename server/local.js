import { create, opened, respond, reply } from "./rooms.js";

// Dev server only. Rooms disappear when Vite restarts.
export function localVariants(server) {
  const rooms = new Map();
  server.middlewares.use("/api/variant", async (req, res) => {
    let data = null;
    if (req.method === "POST" && req.headers["content-type"]?.startsWith("application/json")) {
      let raw = "";
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 4096) break;
      }
      try {
        const input = JSON.parse(raw);
        if (input.id) data = respond(rooms.get(input.id), input);
        else {
          for (const [key, room] of rooms) if (room.until <= Date.now()) rooms.delete(key);
          const room = create(input);
          if (room) {
            const id = crypto.randomUUID();
            rooms.set(id, room);
            data = opened(room, id);
          }
        }
      } catch { data = null; }
    }
    const response = reply(data);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
  });
}
