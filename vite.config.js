import react from "@vitejs/plugin-react";
import { localVariants } from "./server/local.js";
import { localMembership } from "./server/testMembership.js";
import { defineConfig } from "vite";
import { metadata, pages } from "./src/utils/metadata.js";

// Give crawlers and link previews the correct head before JavaScript starts.
function routeDocuments() {
  return {
    name: "chess-route-documents",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      const index = bundle["index.html"];
      if (!index) this.error("Missing home document");
      const template = String(index.source);
      for (const path of Object.keys(pages)) {
        const { title, description } = metadata(path);
        const source = template
          .replace(/<title>.*?<\/title>/, "<title>" + title + "</title>")
          .replace(/<meta name="description" content="[^"]*"/,
            '<meta name="description" content="' + description + '"');
        if (path === "/") index.source = source;
        else this.emitFile({ type: "asset", fileName: path.slice(1) + ".html", source });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), routeDocuments(), {name:"test-membership",configureServer:localMembership}, {
    name: "variant-rooms", configureServer: localVariants, configurePreviewServer: localVariants,
  }],
  build: {
    rolldownOptions: {
      output: {
        // Keep the backend SDK cacheable across application updates.
        codeSplitting: { groups: [{ name: "supabase", test: /node_modules[\\/]@supabase[\\/]/ }] },
      },
    },
  },
});
