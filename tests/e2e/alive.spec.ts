import { expect, test } from "@playwright/test";

const watch = (page: import("@playwright/test").Page) => {
  const errors: string[] = [];
  page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errors.push(m.text()));
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
};

test("the living junction loads, drives and reacts to the horn", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/?alive&perf");
  await page.locator("#speed").waitFor();
  await expect(page.locator(".perf")).toContainText("draw calls");
  // A rickshaw is somewhere ahead within range at the start; keep sounding until one answers.
  await page.keyboard.down("KeyW");
  await expect.poll(async () => {
    await page.keyboard.down("KeyH");
    await page.waitForTimeout(150);
    await page.keyboard.up("KeyH");
    return page.locator(".subtitle").isVisible();
  }, { timeout: 30_000, intervals: [1500] }).toBe(true);
  await expect.poll(async () => Number(await page.locator("#speed").textContent()), { timeout: 15_000 }).toBeGreaterThan(10);
  expect(errors).toEqual([]);
});

test("benchmark mode reports every view", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watch(page);
  await page.goto("/?alive&bench=4&tier=mobile"); // the phone caps
  await expect.poll(async () => JSON.parse(await page.locator("#app").getAttribute("data-bench") ?? "{}").done ?? false,
    { timeout: 90_000 }).toBe(true);
  const result = JSON.parse((await page.locator("#app").getAttribute("data-bench"))!);
  expect(result.views).toBe(40);
  expect(result.worstTriangles).toBeLessThan(450_000);
  expect(result.worstCalls).toBeLessThan(300);
  expect(errors).toEqual([]);
});
