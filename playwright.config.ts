import { defineConfig } from "@playwright/test";

// Uses the Edge already installed on Windows, so no browser download is needed.
// Set E2E_PORT when something else (such as your own preview) already holds 4173.
const port = Number(process.env["E2E_PORT"] ?? 4173);
const url = `http://localhost:${port}`;

export default defineConfig({
  testDir: "tests/e2e",
  use: { baseURL: url, channel: "msedge", viewport: { width: 1280, height: 720 } },
  webServer: { command: `npm run build && npm run preview -- --port ${port} --bypass-lock`, url, reuseExistingServer: false },
});
