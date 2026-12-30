// Chase-camera shots and frame times on the art street. Build first: node tools/capture-street.mjs before|after
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { preview } from "vite";

const stage = process.argv[2] ?? "after";
const out = "docs/screenshots/art";
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 4174, strictPort: true }, logLevel: "error" });
const browser = await chromium.launch({ channel: "msedge", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const results = {};
try {
  for (const [label, options, query] of [
    ["desktop-1080p", { viewport: { width: 1920, height: 1080 } }, "?street"],
    ["mobile-emulated", { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }, "?street&tier=mobile"],
  ]) {
    const page = await browser.newPage(options);
    const errors = [];
    page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    const started = Date.now();
    page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
    await page.goto(`http://localhost:4174/${query}`);
    await page.locator("#speed").waitFor();
    const loadMs = Date.now() - started;
    await page.waitForTimeout(1500);
    const desktop = label.startsWith("desktop");
    const shot = (name) => desktop && page.screenshot({ path: `${out}/${stage}-${name}.png` });
    await shot("1-start");
    await page.evaluate(() => {
      window.__frames = [];
      let last = performance.now();
      const tick = (now) => { window.__frames.push(now - last); last = now; requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    await page.keyboard.down("KeyW");
    await page.waitForTimeout(2600);
    await shot("2-street");
    await page.waitForTimeout(3000);
    await shot("3-moving");
    await page.waitForTimeout(3000);
    await page.keyboard.up("KeyW");
    await page.waitForTimeout(1500);
    const frames = await page.evaluate(() => window.__frames.slice(5));
    const sorted = [...frames].sort((a, b) => b - a);
    const slow = sorted.slice(0, Math.max(1, Math.floor(frames.length / 100)));
    const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
    results[label] = {
      loadMs, avgFps: +(1000 / mean(frames)).toFixed(1), low1Fps: +(1000 / mean(slow)).toFixed(1),
      worstMs: +sorted[0].toFixed(1), perf: await page.locator("#app").getAttribute("data-perf"), errors,
    };
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise((done) => server.httpServer.close(done));
}
console.log(JSON.stringify(results, null, 1));
