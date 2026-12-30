import { expect, test, type Page } from "@playwright/test";

test("the game loads the built hatchback without falling back", async ({ page }) => {
  const messages: string[] = [];
  page.on("console", (m) => (m.type() === "warning" || m.type() === "error") && messages.push(m.text()));
  const model = page.waitForResponse((r) => r.url().endsWith("veh-hatchback.glb"));
  await page.goto("/");
  expect((await model).status()).toBe(200);
  await page.locator("#speed").waitFor();
  expect(messages.filter((m) => /placeholder|GLTF|three/i.test(m))).toEqual([]);
});

test("still drives when the model file is missing", async ({ page }) => {
  await page.route("**/veh-hatchback.glb", (route) => route.fulfill({ status: 404 }));
  await page.goto("/");
  await page.locator("#speed").waitFor();
  await page.keyboard.down("KeyW");
  await expect.poll(async () => Number(await page.locator("#speed").textContent()), { timeout: 15_000 })
    .toBeGreaterThan(20);
});

test("the asset viewer loads every model", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/viewer.html");
  for (const name of ["veh-hatchback", "veh-rickshaw", "env-vadapav", "bld-kit"]) {
    await page.getByLabel("Asset").selectOption(name);
    await expect(page.locator("output")).toContainText(new RegExp(`${name}: [1-9]\\d* triangles`));
  }
  expect(errors).toEqual([]);
});

/** Pixels that differ clearly: glass and reflections can shift by a few levels between identical frames. */
async function changed(page: Page, a: Buffer, b: Buffer): Promise<number> {
  return page.evaluate(async (sources) => {
    const [x, y] = await Promise.all(sources.map(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, image.width, image.height).data;
    }));
    let count = 0;
    for (let i = 0; i < x!.length; i += 4) if (Math.abs(x![i]! - y![i]!) > 12) count++;
    return count;
  }, [a.toString("base64"), b.toString("base64")]);
}

test("the viewer's wheels steer and spin", async ({ page }) => {
  await page.goto("/viewer.html");
  await expect(page.locator("output")).toContainText("triangles");
  await page.getByLabel("turn").uncheck();
  await page.waitForTimeout(500); // let textures upload and the last turning frame pass
  const canvas = page.locator("canvas");
  const still = await canvas.screenshot();
  expect(await changed(page, still, await canvas.screenshot())).toBeLessThan(50);
  await page.getByLabel("wheels").check();
  await page.waitForTimeout(700);
  const moving = await canvas.screenshot({ path: "test-results/viewer-wheels.png" });
  expect(await changed(page, still, moving)).toBeGreaterThan(300);
});
