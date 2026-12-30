import { expect, test } from "@playwright/test";

test("the art street loads and can be driven", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errors.push(m.text()));
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/?street");
  await page.locator("#speed").waitFor();
  await page.keyboard.down("KeyW");
  await expect.poll(async () => Number(await page.locator("#speed").textContent()), { timeout: 15_000 })
    .toBeGreaterThan(20);
  expect(errors).toEqual([]);
});
