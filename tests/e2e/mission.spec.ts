import { expect, test } from "@playwright/test";

const watch = (page: import("@playwright/test").Page) => {
  const errors: string[] = [];
  page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errors.push(m.text()));
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
};

test("Local Sutli: countdown holds the car, then it drives, restarts and returns to free drive", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/?alive");
  await page.locator("#speed").waitFor();
  await page.keyboard.down("KeyW");
  await page.getByRole("button", { name: "▶ Local Sutli!" }).click();
  await expect(page.locator(".mission-count")).toHaveText("3");
  await page.waitForTimeout(1500);
  expect(Number(await page.locator("#speed").textContent())).toBeLessThan(2);
  await expect.poll(async () => Number(await page.locator("#speed").textContent()), { timeout: 15_000 }).toBeGreaterThan(20);
  await expect(page.locator(".mission-strip .info")).toContainText("1/9");
  await page.keyboard.press("Enter"); // instant restart
  await expect(page.locator(".mission-count")).toHaveText("3");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "▶ Local Sutli!" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("Local Sutli: running out of time shows the failure screen with a retry", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = watch(page);
  await page.goto("/?alive&tier=low");
  await page.getByRole("button", { name: "▶ Local Sutli!" }).click();
  await expect(page.locator(".mission-result h2")).toHaveText("Bhau, local sutli!", { timeout: 130_000 });
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.locator(".mission-count")).toHaveText("3");
  expect(errors).toEqual([]);
});

for (const viewport of [{ width: 874, height: 360 }, { width: 402, height: 720 }]) {
  test(`the race strip stays clear of the touch controls at ${viewport.width}x${viewport.height}`, async ({ browser }) => {
    const page = await browser.newPage({ viewport, hasTouch: true, isMobile: true });
    await page.goto("/?alive");
    const clear = async (selector: string) => {
      await page.locator(selector).waitFor();
      const strip = (await page.locator(selector).boundingBox())!;
      for (const other of [".dial", ".touch .system", ".touch .pedals", ".touch .arrows", ".touch .horn-pad"]) {
        const box = (await page.locator(other).boundingBox())!;
        const apart = strip.x + strip.width <= box.x || box.x + box.width <= strip.x ||
          strip.y + strip.height <= box.y || box.y + box.height <= strip.y;
        expect(apart, `${selector} and ${other}`).toBe(true);
      }
      expect(strip.x >= 0 && strip.x + strip.width <= viewport.width, selector).toBe(true);
    };
    await page.locator(".mission-idle").waitFor();
    await clear(".mission-idle");
    await page.getByRole("button", { name: "▶ Local Sutli!" }).tap();
    await clear(".mission-strip");
    await page.close();
  });
}

test("a reaction is spoken with an Indian voice when the device has one", async ({ page }) => {
  // Stand-in voices: test browsers ship none, and nothing can listen to the output anyway.
  await page.addInitScript(() => {
    const spoken: string[] = [];
    Object.assign(window, { spoken });
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        getVoices: () => [{ lang: "hi-IN", name: "test" }],
        speak: (u: { text: string }) => u.text && spoken.push(u.text),
        cancel() {},
      },
    });
    Object.assign(window, { SpeechSynthesisUtterance: class { constructor(public text: string) {} } });
  });
  const errors = watch(page);
  await page.goto("/?alive");
  await page.locator("#speed").waitFor();
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(1500);
  await page.keyboard.down("KeyA"); // into the shopfronts
  await expect.poll(() => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken), { timeout: 15_000 })
    .toContain("अरे भाऊ, काय करतोय!");
  expect(errors).toEqual([]);
});
