import { build } from "vite";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
await build({
  define: { "import.meta.env.VITE_NATIVE_APP": "true" },
  build: { outDir: "mobile/www", emptyOutDir: true },
});
