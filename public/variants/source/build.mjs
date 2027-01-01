// Run node public/variants/source/build.mjs from the project root with Vite 8.
import { build } from "vite";
await build({
  configFile: false,
  publicDir: false,
  build: {
    outDir: "public/variants",
    emptyOutDir: false,
    minify: false,
    lib: {
      entry: "public/variants/source/engine.ts",
      formats: ["es"],
      fileName: () => "engine.js",
    },
  },
});
