import { expect, test, type CDPSession, type Page } from "@playwright/test";

/** Real multi-finger input: each finger keeps its own id, as on a phone. */
function fingers(page: Page, client: CDPSession) {
  const down = new Map<number, { x: number; y: number; id: number }>();
  const centre = async (name: string) => {
    const box = (await page.getByRole("button", { name, exact: true }).boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const send = (
    type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel", touchPoints = [...down.values()],
  ) => client.send("Input.dispatchTouchEvent", { type, touchPoints });
  return {
    async press(id: number, name: string) {
      down.set(id, { ...(await centre(name)), id });
      await send("touchStart");
    },
    /** Slide in small steps, as a thumb does. */
    async slide(id: number, name: string) {
      const from = down.get(id)!, to = await centre(name);
      for (let i = 1; i <= 8; i++) {
        down.set(id, { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8, id });
        await send("touchMove");
      }
    },
    /** A touchEnd names the finger being lifted. */
    async lift(id: number) {
      const point = down.get(id)!;
      down.delete(id);
      await send("touchEnd", [point]);
    },
    async cancel() {
      down.clear();
      await send("touchCancel");
    },
  };
}

const open = async (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.locator(".touch").waitFor();
  const client = await page.context().newCDPSession(page);
  const active = () => page.locator(".touch").getAttribute("data-active");
  const speed = async () => Number(await page.locator("#speed").textContent());
  return { errors, client, active, speed, touch: fingers(page, client) };
};

// iPhone 16 Pro in CSS pixels; landscape is shorter than the screen because of the browser toolbar.
const PORTRAIT = { width: 402, height: 720 };
const LANDSCAPE = { width: 874, height: 360 };

test.use({ hasTouch: true, isMobile: true, viewport: LANDSCAPE });

for (const viewport of [LANDSCAPE, PORTRAIT]) {
  test(`controls fit without overlapping at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await open(page);
    const boxes = [];
    for (const name of ["Pause", "Camera", "Reset to road (hold)", "Horn", "Steer left", "Steer right", "Drift", "Nitro", "Reverse", "Brake", "Accelerate"]) {
      const box = (await page.getByRole("button", { name, exact: true }).boundingBox())!;
      expect(Math.min(box.width, box.height), name).toBeGreaterThanOrEqual(44);
      boxes.push({ name, ...box });
    }
    boxes.push({ name: "dashboard", ...(await page.locator(".dial").boundingBox())! });
    for (const [i, a] of boxes.entries()) {
      expect(a.x >= 0 && a.y >= 0 && a.x + a.width <= viewport.width && a.y + a.height <= viewport.height, a.name).toBe(true);
      for (const b of boxes.slice(i + 1)) {
        const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
        expect(apart, `${a.name} and ${b.name}`).toBe(true);
      }
    }
  });
}

test("two thumbs: steer while accelerating, then slide between pedals", async ({ page }) => {
  const s = await open(page);
  await s.touch.press(1, "Accelerate");
  await s.touch.press(2, "Steer left");
  await expect.poll(s.active).toBe("left gas");
  await expect.poll(s.speed, { timeout: 15_000 }).toBeGreaterThan(20);
  await s.touch.lift(2);
  await expect.poll(s.active).toBe("gas");

  await s.touch.slide(1, "Nitro");
  await expect.poll(s.active).toBe("nitro");
  await expect.poll(() => page.locator("#nitro").evaluate((m: HTMLMeterElement) => m.value)).toBeLessThan(0.9);
  await s.touch.slide(1, "Accelerate");
  await expect.poll(s.active).toBe("gas");

  await s.touch.press(2, "Steer right");
  await s.touch.slide(1, "Drift");
  await expect.poll(s.active).toBe("right drift");
  await s.touch.slide(1, "Accelerate");
  await expect.poll(s.active).toBe("right gas");
  expect(s.errors).toEqual([]);
});

test("brakes to a stop, then reverses", async ({ page }) => {
  const s = await open(page);
  await s.touch.press(1, "Accelerate");
  await expect.poll(s.speed, { timeout: 15_000 }).toBeGreaterThan(25);
  await s.touch.slide(1, "Brake");
  await expect(page.locator("#gear")).toHaveText("R", { timeout: 15_000 });
  await expect.poll(s.speed).toBeGreaterThan(5);
});

test("the reverse button backs up from a standstill", async ({ page }) => {
  const s = await open(page);
  await s.touch.press(1, "Reverse");
  await expect(page.locator("#gear")).toHaveText("R", { timeout: 15_000 });
  await expect.poll(s.speed, { timeout: 15_000 }).toBeGreaterThan(5);
  expect(s.errors).toEqual([]);
});

test("drops every input on a cancelled touch and on rotation", async ({ page }) => {
  const s = await open(page);
  await s.touch.press(1, "Accelerate");
  await s.touch.press(2, "Steer left");
  await s.touch.cancel();
  await expect.poll(s.active).toBe("");

  await s.touch.press(1, "Accelerate");
  await page.setViewportSize(PORTRAIT);
  await expect.poll(s.active).toBe("");
  await s.touch.cancel();

  await s.touch.press(1, "Brake");
  await page.evaluate(() => dispatchEvent(new Event("blur")));
  await expect.poll(s.active).toBe("");
});

test("pause menu stops the car and holds the settings", async ({ page }) => {
  const s = await open(page);
  await s.touch.press(1, "Accelerate");
  await expect.poll(s.speed, { timeout: 15_000 }).toBeGreaterThan(15);
  await s.touch.lift(1);
  await page.getByRole("button", { name: "Pause" }).tap();
  const frozen = await s.speed();
  await page.waitForTimeout(800);
  expect(await s.speed()).toBe(frozen);

  await page.getByRole("button", { name: "Steering: arrows" }).tap();
  await page.getByRole("button", { name: "Auto acceleration: off" }).tap();
  await page.getByRole("button", { name: "Sound: on" }).tap();
  await expect(page.getByRole("button", { name: "Sound: off" })).toBeVisible();
  await page.getByRole("button", { name: "Resume" }).tap();
  await expect(page.getByRole("button", { name: "Steering slider" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Steer left" })).toBeHidden();
  await expect.poll(s.speed, { timeout: 15_000 }).toBeGreaterThan(frozen + 10);

  await page.reload();
  await expect(page.getByRole("button", { name: "Steering slider" })).toBeVisible();
  expect(s.errors).toEqual([]);
});
