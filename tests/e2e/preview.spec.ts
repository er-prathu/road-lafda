import { expect, test } from "@playwright/test";

test("loads the real map and supports zoom, pan and road inspection", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/map.html");
  const canvas = page.locator("canvas");
  await expect(page.locator("#stats")).toContainText("Passed");
  await expect(page.locator(".attribution")).toContainText("OpenStreetMap contributors");
  await expect(canvas).toHaveAttribute("data-view", /./);
  const initial = (await canvas.getAttribute("data-view"))!;

  const box = (await canvas.boundingBox())!;
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.wheel(0, -500);
  await expect(canvas).not.toHaveAttribute("data-view", initial);
  const zoomed = (await canvas.getAttribute("data-view"))!;
  await page.mouse.down();
  await page.mouse.move(cx + 120, cy + 60, { steps: 4 });
  await page.mouse.up();
  await expect(canvas).not.toHaveAttribute("data-view", zoomed);

  // The start marker sits on a road, so clicking the centre after "Start" selects it.
  await page.getByRole("button", { name: "Start" }).click();
  await expect(canvas).toHaveAttribute("data-view", /,4\.000$/);
  await canvas.click();
  await expect(page.locator("#selection")).toContainText("OSM way");
  await expect(page.locator("#selection")).toContainText("Reachable both ways");

  await page.getByLabel("Connectivity check").check();
  expect(errors).toEqual([]);
});

test("says so when map data is missing instead of showing anything else", async ({ page }) => {
  await page.route("**/graph.json", (route) => route.fulfill({ status: 404 }));
  await page.goto("/map.html");
  await expect(page.locator(".error")).toContainText("could not be loaded");
  await expect(page.locator("canvas")).toHaveCount(0);
});
