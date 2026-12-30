// Runs `?bench` in Edge on this PC: node tools/bench.mjs <label> [query] [seconds]. Build first.
// The "phone" run is a phone-sized window on the PC's GPU. It is a simulation, never a phone measurement.
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { preview } from "vite";

const [label = "run", query = "street", seconds = "30"] = process.argv.slice(2);
const out = "docs/screenshots/alive";
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 4174, strictPort: true }, logLevel: "error" });
const browser = await chromium.launch({ channel: "msedge", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const results = { label, query, note: "Headless Edge on the PC. 'phoneSizedOnPc' is simulated, not a real device." };
const errors = [];
try {
  for (const [name, options, tier] of [
    ["desktop1080p", { viewport: { width: 1920, height: 1080 } }, "high"],
    ["phoneSizedOnPc", { viewport: { width: 874, height: 402 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }, "mobile"],
  ]) {
    const page = await browser.newPage(options);
    page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`http://localhost:4174/?${query}&tier=${tier}&bench=${seconds}`);
    await page.waitForFunction(() => JSON.parse(document.querySelector("#app").dataset.bench ?? "{}").done, null,
      { timeout: (Number(seconds) + 90) * 1000 });
    const { userAgent: _, ...result } = JSON.parse(await page.locator("#app").getAttribute("data-bench"));
    results[name] = result;
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise((done) => server.httpServer.close(done));
}
results.errors = errors;
writeFileSync(`${out}/bench-${label}.json`, `${JSON.stringify(results, null, 1)}\n`);
console.log(JSON.stringify(results, null, 1));
