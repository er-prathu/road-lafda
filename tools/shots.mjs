// Fixed chase-camera screenshots: node tools/shots.mjs <label> <query> <pose>... Build first.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { preview } from "vite";

const [label, query, ...poses] = process.argv.slice(2);
const out = "docs/screenshots/alive";
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 4175, strictPort: true }, logLevel: "error" });
const browser = await chromium.launch({ channel: "msedge", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on("pageerror", (e) => console.log("page error:", e.message));
  page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && console.log(m.text()));
  for (const pose of poses) {
    await page.goto(`http://localhost:4175/?${query}&tier=high&pose=${pose}`);
    await page.locator("#speed").waitFor();
    await page.waitForTimeout(1800);
    await page.screenshot({ path: `${out}/${label}-${pose.replaceAll(",", "_")}.png` });
  }
} finally {
  await browser.close();
  await new Promise((done) => server.httpServer.close(done));
}
