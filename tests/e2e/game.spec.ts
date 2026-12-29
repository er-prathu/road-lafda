import { expect, test } from "@playwright/test";

test("drives the car with the keyboard and opens the tuning panel", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator("#speed")).toHaveText("0");

  await page.keyboard.down("KeyW");
  await expect.poll(async () => Number(await page.locator("#speed").textContent()), { timeout: 10_000 })
    .toBeGreaterThan(30);
  await page.keyboard.up("KeyW");

  await page.keyboard.down("KeyS");
  await expect(page.locator("#gear")).toHaveText("R", { timeout: 15_000 });
  await page.keyboard.up("KeyS");

  await page.keyboard.press("F1");
  await expect(page.locator(".panel")).toBeVisible();
  await expect(page.locator(".panel pre")).toContainText("fps");
  expect(errors).toEqual([]);
});
