// Puts matching before/after captures side by side. Run after the two capture tools: node tools/compare.mjs
import { chromium } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const dir = "docs/screenshots/art";
const out = `${dir}/compare`;
mkdirSync(out, { recursive: true });
const names = ["1-start", "2-street", "3-moving", "hatchback-front", "hatchback-rear", "rickshaw", "stall", "kit"];
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage();
for (const name of names) {
  const files = ["before", "after"].map((stage) => `${dir}/${stage}-${name}.png`);
  if (!files.every(existsSync)) continue;
  const data = await page.evaluate(async (sources) => {
    const images = await Promise.all(sources.map(async (source) => {
      const image = new Image();
      image.src = `data:image/png;base64,${source}`;
      await image.decode();
      return image;
    }));
    const width = 960, height = Math.round((width * images[0].height) / images[0].width);
    const canvas = Object.assign(document.createElement("canvas"), { width: width * 2 + 8, height });
    const paint = canvas.getContext("2d");
    images.forEach((image, i) => {
      const x = i * (width + 8);
      paint.drawImage(image, x, 0, width, height);
      paint.fillStyle = "rgba(0,0,0,0.75)";
      paint.fillRect(x + width - 150, 12, 138, 44);
      paint.fillStyle = "#fff";
      paint.font = "bold 24px sans-serif";
      paint.fillText(i ? "AFTER" : "BEFORE", x + width - 128, 43);
    });
    return canvas.toDataURL("image/jpeg", 0.9);
  }, files.map((file) => readFileSync(file).toString("base64")));
  writeFileSync(`${out}/${name}.jpg`, Buffer.from(data.split(",")[1], "base64"));
}
await browser.close();
