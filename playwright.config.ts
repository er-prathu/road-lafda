import { defineConfig } from "@playwright/test";

// Uses the Edge already installed on Windows, so no browser download is needed.
export default defineConfig({
  testDir: "tests/e2e",
  use: { baseURL: "http://localhost:4173", channel: "msedge", viewport: { width: 1280, height: 720 } },
  webServer: { command: "npm run build && npm run preview", url: "http://localhost:4173", reuseExistingServer: false },
});
