// Drives the built game in Edge at 1080p, records frame times and saves screenshots.
// Run `npm run build` first, then `node tools/measure.mjs [--headed]`.
import { chromium } from "@playwright/test";
import { preview } from "vite";

const headed = process.argv.includes("--headed");
const prefix = process.argv.find((a) => a.startsWith("--prefix="))?.slice(9) ?? "phase1";
const server = await preview({ preview: { port: 4174, strictPort: true }, logLevel: "error" });
const browser = await chromium.launch({
  channel: "msedge", headless: !headed, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"],
});
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  const started = Date.now();
  await page.goto("http://localhost:4174/");
  await page.locator("#speed").waitFor();
  const loadMs = Date.now() - started;
  const gpu = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "unknown";
  });

  const shot = (name) => page.screenshot({ path: `docs/screenshots/${prefix}-${name}.png` });
  const hold = async (keys, ms) => {
    for (const k of keys) await page.keyboard.down(k);
    await page.waitForTimeout(ms);
    for (const k of keys) await page.keyboard.up(k);
  };

  await page.waitForTimeout(1000);
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(3500);
  await page.keyboard.down("ShiftLeft");
  await page.waitForTimeout(1200);
  await shot("nitro");
  await page.keyboard.up("ShiftLeft");
  await page.waitForTimeout(1500);
  await page.keyboard.down("KeyA");
  await page.keyboard.down("Space");
  await page.waitForTimeout(500);
  await page.keyboard.up("Space");
  await page.waitForTimeout(1100);
  await shot("drift");
  for (const k of ["KeyW", "KeyA"]) await page.keyboard.up(k);

  // 60 s of circles and straights while timing every frame.
  await page.evaluate(() => {
    window.__frames = [];
    let last = performance.now();
    const tick = (now) => {
      window.__frames.push(now - last);
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  for (let i = 0; i < 10; i++) {
    await hold(["KeyW", i % 2 ? "KeyA" : "KeyD"], 4000);
    await hold(["KeyW"], 1000);
    await hold(["KeyS"], 1000);
  }
  const frames = await page.evaluate(() => window.__frames.slice(1));
  const perf = await page.locator("#app").getAttribute("data-perf");

  await page.keyboard.press("F1");
  await page.waitForTimeout(700);
  await shot("tuning-panel");
  await page.keyboard.press("F1");
  await page.keyboard.press("KeyC");
  await hold(["KeyW"], 2500);
  await shot("hood-view");

  // Phone-sized touch view, then the mobile budget scene.
  const phone = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  phone.on("pageerror", (e) => errors.push(e.message));
  await phone.goto("http://localhost:4174/");
  await phone.getByRole("button", { name: "Accelerate" }).hover();
  await phone.mouse.down();
  await phone.waitForTimeout(3000);
  await phone.screenshot({ path: "docs/screenshots/phase1-touch.png" });
  await phone.mouse.up();
  await phone.goto("http://localhost:4174/?stress");
  await phone.waitForTimeout(25_000);
  await phone.screenshot({ path: "docs/screenshots/phase1-stress.png" });
  const stress = await phone.locator(".stress").textContent();

  const sorted = [...frames].sort((a, b) => b - a);
  const worst1 = sorted.slice(0, Math.max(1, Math.floor(sorted.length / 100)));
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  console.log(JSON.stringify({
    mode: headed ? "headed" : "headless", gpu, loadMs, frames: frames.length,
    avgFps: +(1000 / mean(frames)).toFixed(1), low1Fps: +(1000 / mean(worst1)).toFixed(1),
    worstMs: +sorted[0].toFixed(1), perf, stress, errors,
  }, null, 2));
} finally {
  await browser.close();
  await server.close();
}
