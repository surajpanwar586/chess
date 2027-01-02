import { createServer } from "vite";

// Isolate the test server from the editor and close it in this process.
export default async function startTestServer(config) {
  const url = new URL(config.projects[0].use.baseURL);
  const server = await createServer({
    cacheDir: "node_modules/.vite-test-" + url.port,
    server: { host: "127.0.0.1", port: Number(url.port), strictPort: true },
  });
  try {
    await server.listen();
  } catch (error) {
    await server.close();
    throw error;
  }
  return async () => { await server.close(); };
}
