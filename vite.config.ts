import { defineConfig } from "vitest/config";

export default defineConfig({
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  build: {
    rolldownOptions: { input: { game: "index.html", map: "map.html", viewer: "viewer.html" } },
    // Rapier's embedded WASM is one large chunk by design (see docs/TECH_STACK.md).
    chunkSizeWarningLimit: 5000,
  },
  test: { include: ["tests/unit/**/*.test.ts", "tests/sim/**/*.test.ts"] },
});
