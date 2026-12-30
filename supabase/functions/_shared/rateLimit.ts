type Check = () => PromiseLike<{ data: unknown; error: unknown }>;

export async function rateLimit(check: Check): Promise<Response | null> {
  try {
    const { data, error } = await check();
    if (!error && data === 0) return null;
    if (!error && typeof data === "number" && Number.isSafeInteger(data) && data > 0) {
      return Response.json({ error: "Too many requests. Please wait and retry.", retryAfter: data }, {
        status: 429, headers: { "Retry-After": String(data), "Cache-Control": "no-store" },
      });
    }
  } catch {
    // Keep database and transport errors private.
  }
  return Response.json({ error: "Request check unavailable. Please retry shortly." }, { status: 503 });
}
