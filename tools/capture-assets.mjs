// The same camera angles for every asset, in the viewer. Build first: node tools/capture-assets.mjs before|after
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { preview } from "vite";

const stage = process.argv[2] ?? "after";
const out = "docs/screenshots/art";
mkdirSync(out, { recursive: true });
// name, angle in radians (0 looks at the nose or front), zoom
const views = [
  ["hatchback-front", "veh-hatchback", 0.7, 1.35], ["hatchback-rear", "veh-hatchback", 3.6, 1.35],
  ["rickshaw", "veh-rickshaw", 0.9, 1.3], ["stall", "env-vadapav", 0.5, 1.35], ["kit", "bld-kit", 0.3, 1.25],
];
const server = await preview({ preview: { port: 4174, strictPort: true }, logLevel: "error" });
const browser = await chromium.launch({ channel: "msedge", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
  page.on("pageerror", (e) => console.log("error:", e.message));
  for (const [file, asset, angle, zoom] of views) {
    await page.goto(`http://localhost:4174/viewer.html?still&asset=${asset}&angle=${angle}&zoom=${zoom}`);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/${stage}-${file}.png` });
  }
} finally {
  await browser.close();
  await new Promise((done) => server.httpServer.close(done));
}
