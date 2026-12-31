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

/** Records the length of every clip started, and every gain target (the engine duck is 0.3). */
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
      if (value === 0.3) heard.levels.push(value);
      return target.call(this, value, ...rest);
    };
  });
  const errors: string[] = [];
  page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errors.push(m.text()));
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}
const heard = (page: Page) => page.evaluate(() => (window as unknown as { heard: Heard }).heard);

const crash = async (page: Page) => {
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(1500);
  await page.keyboard.down("KeyA"); // into the shopfronts
  await expect(page.locator(".subtitle b")).toHaveText("Arey bhau, kay kartoy!", { timeout: 15_000 });
};

test("with no recordings, a moment shows its subtitle and plays nothing", async ({ page }) => {
  const errors = await listen(page);
  await page.goto("/?alive");
  await page.locator("#speed").waitFor();
  await expect(page.locator(".meme-panel")).toHaveCount(0); // developer mode only
  await crash(page);
  expect((await heard(page)).clips).toEqual([]);
  expect(errors).toEqual([]);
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
  await page.getByRole("button", { name: "▶", exact: true }).click();
  await expect.poll(async () => (await heard(page)).clips.length).toBe(1);
  expect((await heard(page)).levels.length).toBeGreaterThan(0); // engine turned down

  await page.reload();
  await page.locator("#speed").waitFor();
  await crash(page);
  await expect.poll(async () => (await heard(page)).clips).toEqual([1.5]);

  await page.getByText("Meme audio").click();
  await page.getByLabel("Event").selectOption("crash");
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.locator(".meme-panel li")).toHaveText("No clips: subtitles only.");
  // The deliberately broken file is the only thing allowed to complain.
  expect(errors.filter((e) => !/decode/i.test(e))).toEqual([]);
});
