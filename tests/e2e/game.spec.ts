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

test("builds the budget stress scene", async ({ page }) => {
  await page.goto("/?stress");
  await expect(page.locator(".stress")).toContainText("average", { timeout: 30_000 });
});

test("compares two saved presets without naming them until revealed", async ({ page }) => {
  await page.goto("/");
  await page.locator("#speed").waitFor();
  await page.keyboard.press("F1");
  for (const name of ["soft", "stiff"]) {
    await page.getByPlaceholder("Preset name").fill(name);
    await page.getByRole("button", { name: "Save" }).click();
  }
  await page.getByRole("button", { name: "Blind test" }).click();
  await expect(page.locator(".panel p")).toHaveText("Driving X");
  await page.getByRole("button", { name: "Y", exact: true }).click();
  await expect(page.locator(".panel p")).toHaveText("Driving Y");
  await page.getByRole("button", { name: "Reveal" }).click();
  await expect(page.locator(".panel p")).toHaveText(/^X = (soft|stiff), Y = (soft|stiff)$/);
});
