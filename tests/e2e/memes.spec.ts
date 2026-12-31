import { expect, test, type Page } from "@playwright/test";

/** A short test tone as a WAV file, made here: no recording is shipped or needed. */
function wav(seconds: number): Buffer {
  const rate = 8000, samples = Math.round(rate * seconds);
  const out = Buffer.alloc(44 + samples * 2);
  out.write("RIFF", 0);
  out.writeUInt32LE(36 + samples * 2, 4);
  out.write("WAVEfmt ", 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(rate, 24);
  out.writeUInt32LE(rate * 2, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write("data", 36);
  out.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) out.writeInt16LE(Math.round(Math.sin(i / 3) * 8000), 44 + i * 2);
  return out;
}

interface Heard { clips: number[]; levels: number[] }

/** Records the length of every clip started, and each time the engine is turned down by 30%. */
async function listen(page: Page) {
  await page.addInitScript(() => {
    const heard = { clips: [] as number[], levels: [] as number[] };
    Object.assign(window, { heard });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && !this.loop && this.buffer.duration > 1) heard.clips.push(this.buffer.duration);
      return start.apply(this, args);
    };
    const target = AudioParam.prototype.setTargetAtTime;
    AudioParam.prototype.setTargetAtTime = function (value, ...rest) {
      if (value === 0.7) heard.levels.push(value);
      return target.call(this, value, ...rest);
    };
  });
  const errors: string[] = [];
  page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errors.push(m.text()));
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}
const heard = (page: Page) => page.evaluate(() => (window as unknown as { heard: Heard }).heard);

/** Event, its recorded line and the clip's length in seconds. */
const SHIPPED = [
  ["crash", "Arey bhau, kay kartoy!", 1.75], ["nearMiss", "Thodkyat vachla!", 1.48], ["perfectDrift", "Hawa aahe bhavachi!", 1.82],
  ["success", "Ek number!", 1.26], ["failed", "Bhau, local sutli!", 1.69], ["honkBack", "Horn mere paas bhi hai!", 1.71],
  ["giveWay", "Ja baba ja, tujha hi road aahe!", 2.34], ["suddenStop", "Achanak brake! Passenger dikha kya?", 2.02],
  ["cutIn", "Indicator diya, matlab permission mil gayi?", 2.49], ["dodged", "अरे! डोळे उघडे ठेव!", 2.11],
] as const;

/** Fires one event through the game's own reaction path. */
async function fire(page: Page, event: string) {
  await page.getByLabel("Event").selectOption(event);
  await page.getByRole("button", { name: "Trigger as in game" }).click();
}
const openPanel = async (page: Page, decoded: number) => {
  await page.goto("/?alive&dev");
  await page.locator("#speed").waitFor();
  const loaded = page.waitForFunction((n) => (window as unknown as { decoded: number }).decoded >= n, decoded);
  await page.getByText("Meme audio").click(); // the first tap starts the audio, and decoding
  await loaded;
};
/** Counts decoded clips, so a test fires only once they are ready. */
const countDecodes = (page: Page) => page.addInitScript(() => {
  Object.assign(window, { decoded: 0 });
  const decode = AudioContext.prototype.decodeAudioData;
  AudioContext.prototype.decodeAudioData = async function (data: ArrayBuffer) {
    const buffer = await decode.call(this, data);
    (window as unknown as { decoded: number }).decoded++;
    return buffer;
  };
});

for (const [event, line, seconds] of SHIPPED) {
  test(`${event} shows its line and plays its recording at once`, async ({ page }) => {
    const errors = await listen(page);
    await countDecodes(page);
    await openPanel(page, 10);
    await fire(page, event);
    // nearMiss speaks most of the time, not always; a silent try costs no cooldown.
    for (let i = 0; event === "nearMiss" && i < 8 && !(await heard(page)).clips.length; i++) await fire(page, event);
    // No waiting: playback starts in the same click, as the clip is already decoded.
    const clips = (await heard(page)).clips;
    expect(clips.map((c) => Number(c.toFixed(2)))).toEqual([seconds]);
    await expect(page.locator(".subtitle b")).toHaveText(line);
    expect((await heard(page)).levels.length).toBe(1);
    expect(errors).toEqual([]);
  });
}

test("normal play needs no panel: a crash speaks, and the next moments wait their turn", async ({ page }) => {
  const errors = await listen(page);
  await page.goto("/?alive");
  await page.locator("#speed").waitFor();
  await expect(page.locator(".meme-panel")).toHaveCount(0); // developer mode only
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(1500);
  await page.keyboard.down("KeyA");
  await expect.poll(async () => (await heard(page)).clips.length, { timeout: 15_000 }).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("mute, meme switch and restart silence dialogue; a result cuts through the cooldown", async ({ page }) => {
  const errors = await listen(page);
  await countDecodes(page);
  await openPanel(page, 10);
  const count = async () => (await heard(page)).clips.length;
  await page.keyboard.press("KeyM");
  await fire(page, "crash");
  await expect(page.locator(".subtitle b")).toHaveText("Arey bhau, kay kartoy!"); // text stays
  expect(await count()).toBe(0);
  await page.keyboard.press("KeyM");
  await page.keyboard.press("KeyJ"); // meme sounds off
  await page.waitForTimeout(4200);
  await fire(page, "dodged");
  expect(await count()).toBe(0);
  await page.keyboard.press("KeyJ");
  await page.waitForTimeout(4200);
  await fire(page, "cutIn");
  expect(await count()).toBe(1);
  await fire(page, "success"); // inside the 8 s cooldown
  expect(await count()).toBe(2);
  await page.getByRole("button", { name: "▶ Local Sutli!" }).click();
  await expect(page.locator(".subtitle")).toBeHidden(); // restart cuts the line off
  await fire(page, "honkBack"); // still cooling down: text only
  expect(await count()).toBe(2);
  expect(errors).toEqual([]);
});

test("pause stops the line, on a touch screen", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 874, height: 360 }, hasTouch: true, isMobile: true });
  const errors = await listen(page);
  await countDecodes(page);
  await openPanel(page, 10);
  await fire(page, "cutIn");
  await expect(page.locator(".subtitle")).toBeVisible();
  await page.locator(".meme-panel summary").click();
  await page.locator(".touch .system button").first().tap();
  await expect(page.locator(".subtitle")).toBeHidden();
  expect(errors).toEqual([]);
  await page.close();
});

test("a missing recording leaves that line as text", async ({ page }) => {
  const errors = await listen(page);
  await countDecodes(page);
  await page.route("**/audio/memes/crash.05.mp3", (route) => route.fulfill({ status: 404 }));
  await openPanel(page, 9);
  await fire(page, "crash");
  await expect(page.locator(".subtitle b")).toHaveText("Arey bhau, kay kartoy!");
  expect((await heard(page)).clips).toEqual([]);
  expect(errors.some((e) => e.includes("crash.05.mp3 could not be loaded"))).toBe(true);
});

test("developer panel imports, previews and keeps a clip, which then plays in the game", async ({ page }) => {
  const errors = await listen(page);
  await page.goto("/?alive&dev");
  await page.getByText("Meme audio").click();
  await page.getByLabel("Event").selectOption("crash");
  await page.getByLabel("Import MP3 or WAV").setInputFiles([
    { name: "my-crash.wav", mimeType: "audio/wav", buffer: wav(1.5) },
    { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("no") },
    { name: "broken.mp3", mimeType: "audio/mpeg", buffer: Buffer.from("not audio") },
  ]);
  await expect(page.locator(".meme-panel [role=status]")).toHaveText("Not added: notes.txt, broken.mp3");
  const row = page.locator(".meme-panel li").filter({ hasText: "my-crash.wav" });
  await row.getByRole("button", { name: "▶" }).click();
  await expect.poll(async () => (await heard(page)).clips.length).toBe(1);
  expect((await heard(page)).levels.length).toBeGreaterThan(0); // engine turned down

  await page.reload();
  await page.locator("#speed").waitFor();
  await page.getByText("Meme audio").click();
  await page.getByLabel("Event").selectOption("crash");
  await expect(row).toHaveCount(1); // kept across a reload

  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.locator(".meme-panel li")).toHaveCount(1); // the shipped clip stays
  // The deliberately broken file is the only thing allowed to complain.
  expect(errors.filter((e) => !/decode/i.test(e))).toEqual([]);
});
